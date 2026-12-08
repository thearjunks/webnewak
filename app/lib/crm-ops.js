import {cleanText as text,fail,kuwaitTime,storeDb as db} from "./support-store.js";
import {crmTables,iso,since,PAGE,conversationRow,JOURNEYS} from "./crm-store.js";
import {DEPARTMENTS,getSettings,isManager,listAgents,supportUsers,heartbeat,ROLES} from "./crm-core.js";
import {table as leadTable,LEAD_STATUSES} from "./lead-forms.js";
import {searchKnowledge} from "./ai-knowledge.js";
import {humanConversation} from "./human-conversation.js";

/* AK-home3 CRM: follow-ups, canned replies, customer profiles, AI suggestions and summaries, inbox counters, reports. */
const audit=(actor,action,detail)=>db().prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor.name,action,null,detail,iso());
const one=(s,...a)=>crmTables().prepare(s).get(...a),all=(s,...a)=>crmTables().prepare(s).all(...a);

/* ---------- follow-ups & callbacks ---------- */
const fuRow=f=>({id:f.id,leadId:f.leadId,convId:f.convId,owner:f.owner,kind:f.kind,note:f.note,dueAt:f.dueAt,dueAtKuwait:kuwaitTime(f.dueAt),done:Boolean(f.done),doneAt:f.doneAt,outcome:f.outcome,overdue:!f.done&&f.dueAt<iso(),leadName:f.leadName||""});
export function createFollowup(body,actor){
 const due=new Date(String(body.dueAt||""));if(Number.isNaN(+due))throw fail("Choose a date and time.");
 const leadId=String(body.leadId||"");if(leadId&&!/^LEAD-\d{4}-\d{6}$/.test(leadId))throw fail("Lead not found.",404);
 const kind=["callback","follow-up","reminder"].includes(body.kind)?body.kind:"callback",note=text(body.note,300);
 const owner=isManager(actor)&&body.owner?text(body.owner,60):actor.name;
 const id=crmTables().prepare("INSERT INTO crm_followups(leadId,convId,owner,kind,note,dueAt,createdBy,createdAt) VALUES(?,?,?,?,?,?,?,?)").run(leadId,String(body.convId||"").slice(0,16),owner,kind,note,due.toISOString(),actor.name,iso()).lastInsertRowid;
 audit(actor,"crm_followup",`${kind} ${leadId||"-"} due ${due.toISOString()}`);return fuRow(one("SELECT * FROM crm_followups WHERE id=?",id));
}
export function listFollowups({state="open",owner=""}={},actor){
 const where=[],args=[];
 if(state==="open")where.push("f.done=0");else if(state==="done")where.push("f.done=1");else if(state==="due"){where.push("f.done=0 AND f.dueAt<=?");args.push(iso());}
 if(!isManager(actor)){where.push("f.owner=?");args.push(actor.name);}else if(owner){where.push("f.owner=?");args.push(owner);}
 return {rows:all(`SELECT f.*,(SELECT name FROM consultant_leads l WHERE l.id=f.leadId) AS leadName FROM crm_followups f ${where.length?"WHERE "+where.join(" AND "):""} ORDER BY f.done,f.dueAt LIMIT 200`,...args).map(fuRow)};
}
export function completeFollowup(id,body,actor){
 const f=one("SELECT * FROM crm_followups WHERE id=?",Number(id));if(!f)throw fail("Follow-up not found.",404);
 if(!isManager(actor)&&f.owner!==actor.name)throw fail("This follow-up belongs to someone else.",403);
 const outcome=text(body.outcome,300);
 crmTables().prepare("UPDATE crm_followups SET done=1,doneAt=?,outcome=? WHERE id=?").run(iso(),outcome,f.id);
 if(f.leadId&&outcome)crmTables().prepare("INSERT INTO crm_lead_notes(leadId,author,text,createdAt) VALUES(?,?,?,?)").run(f.leadId,actor.displayName||actor.name,`${f.kind} done: ${outcome}`,iso());
 return fuRow(one("SELECT * FROM crm_followups WHERE id=?",f.id));
}

/* ---------- canned responses ---------- */
export function listCanned(dept=""){return {rows:all("SELECT id,title,text,department,lang,createdBy FROM crm_canned WHERE ?='' OR department IN ('',?) ORDER BY title",dept,dept)};}
export function saveCanned(body,actor){
 if(!isManager(actor))throw fail("Only managers and administrators can edit canned responses.",403);
 const title=text(body.title,60),msg=text(body.text,1000);if(!title||!msg)throw fail("Add a title and the reply text.");
 const dept=DEPARTMENTS.includes(body.department)?body.department:"",lang=body.lang==="ar"?"ar":"en";
 if(body.delete&&body.id){crmTables().prepare("DELETE FROM crm_canned WHERE id=?").run(Number(body.id));return listCanned();}
 if(body.id)crmTables().prepare("UPDATE crm_canned SET title=?,text=?,department=?,lang=? WHERE id=?").run(title,msg,dept,lang,Number(body.id));
 else crmTables().prepare("INSERT INTO crm_canned(title,text,department,lang,createdBy,createdAt) VALUES(?,?,?,?,?,?)").run(title,msg,dept,lang,actor.name,iso());
 audit(actor,"crm_canned",title);return listCanned();
}
export function deleteCanned(id,actor){if(!isManager(actor))throw fail("Only managers and administrators can edit canned responses.",403);crmTables().prepare("DELETE FROM crm_canned WHERE id=?").run(Number(id));return listCanned();}

/* ---------- AI help for the agent: suggested replies and a summary ---------- */
const recentMessages=(h,n)=>all("SELECT role,text FROM crm_messages WHERE sessionHash=? AND role IN ('customer','bot','agent') ORDER BY id DESC LIMIT ?",h,n).reverse();
export function summarize(id){
 const c=conversationRow(id),msgs=all("SELECT role,text FROM crm_messages WHERE sessionHash=? AND role='customer' ORDER BY id",c.sessionHash),notes=all("SELECT text FROM crm_messages WHERE sessionHash=? AND role='note' ORDER BY id DESC LIMIT 1",c.sessionHash);
 if(!msgs.length)return "No customer messages yet.";
 const first=msgs[0].text.slice(0,140),last=msgs.at(-1).text.slice(0,140);
 return [`${c.customerName||"A guest customer"} chatted about ${c.journey.toLowerCase()} (${c.lang==="ar"?"Arabic":"English"}).`,
  `First message: “${first}”.${msgs.length>1?` Latest: “${last}”.`:""}`,
  `${c.customerMsgs} customer, ${c.botMsgs} AI and ${c.agentMsgs} agent messages; ${c.unanswered} question${c.unanswered===1?"":"s"} the AI could not answer.`,
  c.handovers?`Handed to ${c.department||"a person"}${c.assignee?` (${c.assignee})`:""}: ${c.handoverReason||"customer request"}.`:"Handled by the AI so far.",
  c.leadId?`Lead ${c.leadId} was created.`:"",notes[0]?`Latest note: ${notes[0].text}`:""].filter(Boolean).join(" ");
}
/* Suggested replies the agent can review before sending: the AI's grounded answer when the model is reachable, otherwise
   verified catalogue / knowledge matches, plus matching canned replies. Nothing is sent automatically. */
export async function suggestReplies(id){
 const c=conversationRow(id),history=recentMessages(c.sessionHash,10),lastQ=[...history].reverse().find(m=>m.role==="customer")?.text||"",lang=c.lang==="ar"?"ar":"en",out=[];
 if(lastQ){
  try{const r=await humanConversation({query:lastQ,history:history.slice(0,-1).map(m=>({role:m.role==="customer"?"user":"assistant",text:m.text})),lang,context:{status:"unknown"}});
   if(r.answer&&!r.noAnswer)out.push({kind:"AI",text:r.answer,sources:(r.sources||[]).slice(0,3).map(s=>({title:s.title,url:s.url}))});}catch{}
  if(!out.length){try{const src=await searchKnowledge(lastQ,lang,4);
   for(const s of src.slice(0,3)){const d=s.details||{},facts=[d.price,d.data&&`${d.data} data`,d.minutes&&`${d.minutes} local minutes`,d.validity].filter(Boolean).join(", ");
    out.push({kind:"Knowledge",text:`${s.title}${facts?`: ${facts}`:""}. More details: https://www.stc.com.kw${s.url}`,sources:[{title:s.title,url:s.url}]});}}catch{}}
  const words=new Set(lastQ.toLowerCase().split(/\W+/).filter(w=>w.length>3));
  for(const r of all("SELECT id,title,text FROM crm_canned WHERE lang=? AND department IN ('',?)",lang,c.department||"")){if(r.title.toLowerCase().split(/\W+/).some(w=>words.has(w))||r.text.toLowerCase().split(/\W+/).some(w=>words.has(w)&&w.length>5))out.push({kind:"Canned",text:r.text,title:r.title});if(out.length>=5)break;}
 }
 return {question:lastQ,suggestions:out,summary:summarize(id)};
}

/* ---------- customers (profiles from leads + chats) ---------- */
export function listCustomers({q="",page=1}={}){
 crmTables();const t=leadTable(),like=`%${String(q).replace(/[%_]/g,"").slice(0,60)}%`,p=Math.max(1,Number(page)||1);
 const where=q?"WHERE l.mobile LIKE ? OR l.name LIKE ? OR l.email LIKE ?":"",args=q?[like,like,like]:[];
 const total=t.prepare(`SELECT count(DISTINCT CASE WHEN l.mobile<>'' THEN l.mobile ELSE l.id END) AS n FROM consultant_leads l ${where}`).get(...args).n;
 const rows=t.prepare(`SELECT l.mobile,max(l.name) AS name,max(l.email) AS email,count(*) AS leads,max(l.createdAt) AS last,min(l.createdAt) AS first,sum(l.status='Converted') AS converted,(SELECT count(*) FROM crm_conversations c WHERE c.sessionHash IN (SELECT sessionId FROM consultant_leads x WHERE x.mobile=l.mobile)) AS chats FROM consultant_leads l ${where} GROUP BY CASE WHEN l.mobile<>'' THEN l.mobile ELSE l.id END ORDER BY last DESC LIMIT ${PAGE} OFFSET ${(p-1)*PAGE}`).all(...args).map(r=>({...r,converted:r.converted>0,lastKuwait:kuwaitTime(r.last),firstKuwait:kuwaitTime(r.first)}));
 return {total,page:p,pageSize:PAGE,rows};
}
export function customerDetail(mobile){
 if(!/^[4569]\d{7}$/.test(String(mobile)))throw fail("Customer not found.",404);
 const t=leadTable(),leads=t.prepare("SELECT id,formId,name,email,status,answers,createdAt,sessionId FROM consultant_leads WHERE mobile=? ORDER BY createdAt DESC").all(mobile);
 if(!leads.length)throw fail("Customer not found.",404);
 const chats=all("SELECT substr(c.sessionHash,1,16) AS id,c.journey,c.status,c.startedAt,c.customerMsgs,c.agentMsgs,c.department,c.assignee FROM crm_conversations c WHERE c.sessionHash IN (SELECT sessionId FROM consultant_leads WHERE mobile=?) ORDER BY c.startedAt DESC",mobile).map(c=>({...c,startedAtKuwait:kuwaitTime(c.startedAt)}));
 const notes=all("SELECT n.leadId,n.author,n.text,n.createdAt FROM crm_lead_notes n WHERE n.leadId IN (SELECT id FROM consultant_leads WHERE mobile=?) ORDER BY n.id DESC LIMIT 30",mobile).map(n=>({...n,createdAtKuwait:kuwaitTime(n.createdAt)}));
 const follow=all("SELECT * FROM crm_followups WHERE leadId IN (SELECT id FROM consultant_leads WHERE mobile=?) ORDER BY done,dueAt",mobile).map(fuRow);
 return {customer:{mobile,name:leads[0].name,email:leads.find(l=>l.email)?.email||"",converted:leads.some(l=>l.status==="Converted"),firstSeen:kuwaitTime(leads.at(-1).createdAt)},
  leads:leads.map(l=>({id:l.id,formId:l.formId,status:l.status,createdAtKuwait:kuwaitTime(l.createdAt),requirements:JSON.parse(l.answers).map(a=>a.value).join(" · ")})),chats,notes,followups:follow,
  interests:[...new Set(chats.map(c=>c.journey).filter(j=>j&&j!=="General"))]};
}

/* ---------- inbox counters for the navigation badges (also the agent's heartbeat) ---------- */
export function inbox(actor,status){
 crmTables();heartbeat(actor,status);const now=iso();
 const waiting=one("SELECT count(*) AS n FROM crm_conversations WHERE archived=0 AND status='Waiting for agent'").n,
  unassigned=one("SELECT count(*) AS n FROM crm_conversations WHERE archived=0 AND status='Waiting for agent' AND assignee=''").n,
  mine=one("SELECT count(*) AS n,coalesce(sum(unread),0) AS unread FROM crm_conversations WHERE archived=0 AND assignee=? AND status IN ('Waiting for agent','With agent','On hold')",actor.name),
  due=one("SELECT count(*) AS n FROM crm_followups WHERE done=0 AND dueAt<=? AND (?=1 OR owner=?)",now,isManager(actor)?1:0,actor.name).n,
  newLeads=leadTable().prepare("SELECT count(*) AS n FROM consultant_leads l LEFT JOIN crm_lead_meta m ON m.leadId=l.id WHERE l.status='New' AND (coalesce(m.assignee,'')='' OR m.assignee=?)").get(actor.name).n;
 return {waiting,unassigned,mine:mine.n,unread:mine.unread,followupsDue:due,newLeads,agentsOnline:listAgents().filter(a=>a.effectiveStatus==="online").length,serverTime:now};
}

/* ---------- agents: availability, assignments, performance ---------- */
export function agentsOverview(days=30){
 const from=since(days),s=getSettings();
 const stats=Object.fromEntries(all("SELECT assignee,count(*) AS chats,sum(agentMsgs) AS msgs,sum(CASE WHEN status IN ('Waiting for agent','With agent','On hold') THEN 1 ELSE 0 END) AS openChats,sum(CASE WHEN status='Completed' THEN 1 ELSE 0 END) AS resolved,avg(CASE WHEN firstAgentAt<>'' AND handoverAt<>'' THEN (julianday(firstAgentAt)-julianday(handoverAt))*86400 END) AS firstResp FROM crm_conversations WHERE assignee<>'' AND startedAt>=? GROUP BY assignee",from).map(r=>[r.assignee,r]));
 const leads=Object.fromEntries(all("SELECT m.assignee,count(*) AS leads,sum(l.status='Converted') AS won,sum(l.status='New') AS fresh FROM crm_lead_meta m JOIN consultant_leads l ON l.id=m.leadId WHERE m.assignee<>'' AND l.createdAt>=? GROUP BY m.assignee",from).map(r=>[r.assignee,r]));
 const rows=[...listAgents(),...supportUsers()].map(a=>{const st=stats[a.name]||{},ld=leads[a.name]||{};return {...a,chats:st.chats||0,openChats:st.openChats||0,resolved:st.resolved||0,messages:st.msgs||0,firstResponseSec:st.firstResp?Math.round(st.firstResp):null,leads:ld.leads||0,converted:ld.won||0,newLeads:ld.fresh||0};});
 return {rows,departments:DEPARTMENTS,roles:ROLES,slaFirstResponseSec:s.firstResponseMin*60};
}

/* ---------- reports ---------- */
export function reports(days=30){
 const from=since(days),s=getSettings(),E="CASE WHEN status='Active' AND lastAt<'"+new Date(Date.now()-30*60000).toISOString()+"' THEN 'Completed' ELSE status END";
 const total=one("SELECT count(*) AS n FROM crm_conversations WHERE startedAt>=?",from).n;
 const aiOnly=one(`SELECT count(*) AS n FROM crm_conversations WHERE startedAt>=? AND agentMsgs=0 AND handovers=0 AND (${E})='Completed'`,from).n;
 const human=one(`SELECT count(*) AS n,sum(CASE WHEN (${E})='Completed' THEN 1 ELSE 0 END) AS done FROM crm_conversations WHERE startedAt>=? AND agentMsgs>0`,from);
 const handed=one("SELECT count(*) AS n FROM crm_conversations WHERE startedAt>=? AND handovers>0",from).n;
 const resp=all("SELECT (julianday(firstAgentAt)-julianday(handoverAt))*86400 AS s FROM crm_conversations WHERE startedAt>=? AND firstAgentAt<>'' AND handoverAt<>'' AND firstAgentAt>=handoverAt",from).map(r=>r.s);
 const res=all("SELECT (julianday(resolvedAt)-julianday(handoverAt))*86400 AS s FROM crm_conversations WHERE startedAt>=? AND resolvedAt<>'' AND handoverAt<>'' AND resolvedAt>=handoverAt",from).map(r=>r.s);
 const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null,pct=(a,b)=>b?Math.round(a/b*1000)/10:0;
 const buckets=[["Under 1 min",60],["1–5 min",300],["5–15 min",900],["Over 15 min",Infinity]].map(([label,max],i,arr)=>({label,n:resp.filter(x=>x<max&&x>=(i?arr[i-1][1]:0)).length}));
 const leads=leadTable().prepare("SELECT status,count(*) AS n FROM consultant_leads WHERE createdAt>=? GROUP BY status").all(from),leadTotal=leads.reduce((a,r)=>a+r.n,0),won=leads.find(r=>r.status==="Converted")?.n||0;
 const csat=one("SELECT count(*) AS n,avg(CAST(rating AS REAL)) AS avg FROM feedback WHERE messageId LIKE 'chat:%' AND rating IN ('1','2','3','4','5') AND createdAt>=?",from);
 return {period:{days:Number(days)||30},
  totals:{conversations:total,handedOver:handed,handoverRate:pct(handed,total),aiResolved:aiOnly,aiResolutionRate:pct(aiOnly,total),humanHandled:human.n||0,humanResolved:human.done||0},
  response:{firstResponseAvgSec:avg(resp),resolutionAvgSec:avg(res),samples:resp.length,slaFirstResponsePct:pct(resp.filter(x=>x<=s.firstResponseMin*60).length,resp.length),slaResolutionPct:pct(res.filter(x=>x<=s.resolutionMin*60).length,res.length),targets:{firstResponseMin:s.firstResponseMin,resolutionMin:s.resolutionMin},buckets},
  sales:{leads:leadTotal,converted:won,conversionRate:pct(won,leadTotal),byStatus:leads,qualified:leads.find(r=>r.status==="Qualified")?.n||0},
  csat:{responses:csat.n||0,average:csat.avg?Math.round(csat.avg*10)/10:null},
  perDay:all("SELECT substr(datetime(startedAt,'+3 hours'),1,10) AS day,count(*) AS chats,sum(handovers>0) AS handovers,sum(agentMsgs>0) AS human FROM crm_conversations WHERE startedAt>=? GROUP BY day ORDER BY day",from),
  byDepartment:all("SELECT department AS name,count(*) AS n,sum(CASE WHEN status='Waiting for agent' THEN 1 ELSE 0 END) AS waiting FROM crm_conversations WHERE startedAt>=? AND department<>'' GROUP BY department",from),
  agents:agentsOverview(days).rows.filter(a=>a.chats||a.leads||a.kind==="agent")};
}
/* ---------- audit trail ---------- */
export function auditTrail({limit=150}={}){
 return {rows:db().prepare("SELECT actor,action,detail,createdAt FROM audit WHERE action LIKE 'crm\\_%' ESCAPE '\\' OR action IN ('Sign in','lead_status','consultant_config') ORDER BY createdAt DESC LIMIT ?").all(Math.min(500,Number(limit)||150)).map(r=>({...r,createdAtKuwait:kuwaitTime(r.createdAt)}))};
}
export {LEAD_STATUSES,JOURNEYS};

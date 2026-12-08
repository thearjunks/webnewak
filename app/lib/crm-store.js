import {cleanText as text,fail,hashValue as hash,kuwaitTime,storeDb as db} from "./support-store.js";
import {LEAD_STATUSES,table as leadTable} from "./lead-forms.js";
import {coreTables,getSettings,isManager,pickAgent} from "./crm-core.js";

/*
 AK-home3 CRM (backend). Everything the admin CRM shows is read from these tables, nothing is held in the browser:
 - crm_conversations: one row per chat: hashed session id, customer name + masked number (if signed in), language, journey,
   status, mode (bot | agent), department, assignee, priority, tags, counters, handovers, SLA timestamps, linked lead.
 - crm_messages: every message in order. Roles: customer | bot | agent | system (customer-visible notices) | note (internal,
   never sent to the customer).
 - crm_lead_meta / crm_lead_notes / crm_followups / crm_canned: telesales follow-up (crm-ops.js).
 Chat bubbles are written by the server for AI answers (/api/human-chat); guided journeys that run in the browser report
 theirs to /api/consultant/log (customer + bot roles only). Digit runs of 9+ are redacted. Nothing is deleted automatically.
 Handover: the customer asks, the AI fails `unansweredThreshold` times in a row, frustration is detected, or a lead is
 created → department routing + auto-assignment to the least-busy online agent (or the waiting queue). While a person has
 the chat (mode "agent") the AI stays silent; release hands it back. ponytail: no stc CRM sync; add an adapter when known.
*/
export const STATUSES=["Active","Waiting for agent","With agent","On hold","Completed","Abandoned"];
export const PRIORITIES=["low","normal","high","urgent"];
const IDLE_MIN=30,PAGE=30;
const iso=()=>new Date().toISOString();
const since=days=>new Date(Date.now()-Math.max(1,Math.min(365,Number(days)||30))*86400000).toISOString();
const idleCut=()=>new Date(Date.now()-IDLE_MIN*60000).toISOString();
// a chat nobody touched for 30 minutes counts as completed unless it was abandoned / is waiting on a person
const EFF=()=>`CASE WHEN c.status='Active' AND c.lastAt<'${idleCut()}' THEN 'Completed' ELSE c.status END`;
const sid=v=>{const s=String(v||"");if(!/^[A-Za-z0-9_-]{8,128}$/.test(s))throw fail("A valid conversation reference is required.");return hash(s);};
const publicId=h=>h.slice(0,16);
const COLS={department:"TEXT NOT NULL DEFAULT ''",priority:"TEXT NOT NULL DEFAULT 'normal'",tags:"TEXT NOT NULL DEFAULT '[]'",archived:"INTEGER NOT NULL DEFAULT 0",handoverAt:"TEXT NOT NULL DEFAULT ''",handoverReason:"TEXT NOT NULL DEFAULT ''",firstAgentAt:"TEXT NOT NULL DEFAULT ''",lastAgentAt:"TEXT NOT NULL DEFAULT ''",resolvedAt:"TEXT NOT NULL DEFAULT ''",agentTypingAt:"TEXT NOT NULL DEFAULT ''",customerTypingAt:"TEXT NOT NULL DEFAULT ''",unread:"INTEGER NOT NULL DEFAULT 0",offered:"INTEGER NOT NULL DEFAULT 0",failStreak:"INTEGER NOT NULL DEFAULT 0"};
let migrated=false;
function tables(){
 coreTables();
 db().exec(`CREATE TABLE IF NOT EXISTS crm_conversations(sessionHash TEXT PRIMARY KEY,lang TEXT NOT NULL,customerName TEXT NOT NULL DEFAULT '',customerMobile TEXT NOT NULL DEFAULT '',journey TEXT NOT NULL DEFAULT 'General',status TEXT NOT NULL DEFAULT 'Active',mode TEXT NOT NULL DEFAULT 'bot',assignee TEXT NOT NULL DEFAULT '',startedAt TEXT NOT NULL,lastAt TEXT NOT NULL,customerMsgs INTEGER NOT NULL DEFAULT 0,botMsgs INTEGER NOT NULL DEFAULT 0,agentMsgs INTEGER NOT NULL DEFAULT 0,answered INTEGER NOT NULL DEFAULT 0,unanswered INTEGER NOT NULL DEFAULT 0,handovers INTEGER NOT NULL DEFAULT 0,leadId TEXT NOT NULL DEFAULT '');
  CREATE INDEX IF NOT EXISTS crm_conv_started ON crm_conversations(startedAt);
  CREATE TABLE IF NOT EXISTS crm_messages(id INTEGER PRIMARY KEY AUTOINCREMENT,sessionHash TEXT NOT NULL,role TEXT NOT NULL,text TEXT NOT NULL,norm TEXT NOT NULL DEFAULT '',journey TEXT NOT NULL DEFAULT '',answered INTEGER,author TEXT NOT NULL DEFAULT '',createdAt TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS crm_msg_conv ON crm_messages(sessionHash,id);CREATE INDEX IF NOT EXISTS crm_msg_time ON crm_messages(createdAt);
  CREATE TABLE IF NOT EXISTS crm_lead_meta(leadId TEXT PRIMARY KEY,assignee TEXT NOT NULL DEFAULT '',updatedAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS crm_lead_notes(id INTEGER PRIMARY KEY AUTOINCREMENT,leadId TEXT NOT NULL,author TEXT NOT NULL,text TEXT NOT NULL,createdAt TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS crm_note_lead ON crm_lead_notes(leadId,id);
  CREATE TABLE IF NOT EXISTS crm_followups(id INTEGER PRIMARY KEY AUTOINCREMENT,leadId TEXT NOT NULL DEFAULT '',convId TEXT NOT NULL DEFAULT '',owner TEXT NOT NULL,kind TEXT NOT NULL DEFAULT 'callback',note TEXT NOT NULL DEFAULT '',dueAt TEXT NOT NULL,done INTEGER NOT NULL DEFAULT 0,doneAt TEXT NOT NULL DEFAULT '',outcome TEXT NOT NULL DEFAULT '',createdBy TEXT NOT NULL,createdAt TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS crm_fu_due ON crm_followups(done,dueAt);
  CREATE TABLE IF NOT EXISTS crm_canned(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,text TEXT NOT NULL,department TEXT NOT NULL DEFAULT '',lang TEXT NOT NULL DEFAULT 'en',createdBy TEXT NOT NULL,createdAt TEXT NOT NULL);`);
 if(!migrated){const have=new Set(db().prepare("PRAGMA table_info(crm_conversations)").all().map(c=>c.name));for(const [k,v] of Object.entries(COLS))if(!have.has(k))db().exec(`ALTER TABLE crm_conversations ADD COLUMN ${k} ${v}`);migrated=true;}
 return db();
}
export {tables as crmTables,iso,since,sid,publicId,PAGE,EFF};

/* ---------- journeys ---------- */
export const JOURNEYS=[
 ["Order tracking",/track|order status|my order|delivery|where is my|تتبع|طلبي|توصيل/],
 ["Recharge & bills",/recharge|top.?up|bill|balance|payment|pay |شحن|فاتورة|رصيد|سداد|دفع/],
 ["Roaming",/roam|travell?ing|abroad|تجوال|سفر/],
 ["Switch to stc",/switch to|port in|port my|transfer my number|انتقال|نقل الرقم|تحويل رقم/],
 ["New line, SIM & eSIM",/esim|sim card|new line|new number|شريحة|خط جديد|رقم جديد/],
 ["Home internet",/home internet|5g home|fib(?:er|re)|router|wi-?fi|إنترنت منزلي|انترنت منزلي|فايبر|راوتر|انترنت للبيت|إنترنت للبيت/],
 ["Device purchase",/phone|iphone|samsung|galaxy|pixel|device|smartphone|handset|watch|ipad|tablet|laptop|جوال|هاتف|تلفون|ايفون|آيفون|سامسونج|جهاز/],
 ["Mobile plans",/plan|postpaid|prepaid|bundle|data|باقة|باقات|بيانات|فوترة|مسبق/],
 ["Offers & vouchers",/offer|promo|discount|voucher|gift card|qitaf|عرض|عروض|خصم|قسيمة|قطاف/],
 ["Account & Civil ID",/civil id|account|log ?in|sign ?in|password|otp|الرقم المدني|حساب|تسجيل دخول/],
 ["Support & complaints",/agent|human|complain|problem|issue|not working|support|contact|help me|شكوى|مشكلة|خدمة العملاء|موظف/]
];
export function classify(...parts){const s=parts.filter(Boolean).join(" ").toLowerCase().replace(/_/g," ");for(const [name,re] of JOURNEYS)if(re.test(s))return name;return "General";}
const redact=v=>text(v,1500).replace(/\b\d{9,19}\b/g,m=>`${"•".repeat(m.length-4)}${m.slice(-4)}`);
const norm=v=>String(v||"").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim().slice(0,200);
const mask=m=>m?`${m.slice(0,2)}•• ••${m.slice(-2)}`:"";
const SALES_JOURNEYS=["Device purchase","Mobile plans","Home internet","New line, SIM & eSIM","Roaming","Switch to stc","Offers & vouchers"];
const TECH=/not working|no signal|no network|slow internet|outage|can'?t connect|cannot connect|error|router|disconnected|لا يعمل|ما يشتغل|بطيء|انقطاع|ضعيف/i;
const departmentFor=(journey,recent)=>TECH.test(recent)?"Technical Support":SALES_JOURNEYS.includes(journey)?"Sales":"Customer Support";
const SYS={
 handover:{en:"The chat was passed to our team. A person will join shortly.",ar:"تم تحويل المحادثة إلى فريقنا وسينضم إليك أحد الموظفين قريباً."},
 joined:{en:"An stc team member has joined the chat.",ar:"انضم أحد موظفي stc إلى المحادثة."},
 released:{en:"You are back with the stc digital consultant.",ar:"عدت الآن إلى المستشار الرقمي من stc."},
 closed:{en:"This chat was closed by our team. Thank you for contacting stc.",ar:"أغلق فريقنا هذه المحادثة. شكراً لتواصلك مع stc."},
 hold:{en:"Please hold on for a moment. We'll be right back with you.",ar:"يرجى الانتظار قليلاً، سنعود إليك حالاً."},
 transfer:{en:"We're transferring you to the right team. Thank you for your patience.",ar:"نقوم بتحويلك إلى الفريق المناسب. شكراً لصبرك."}
};
const L=v=>v==="ar"?"ar":"en";

/* ---------- writing ---------- */
function ensure(h,{lang,customer}={}){
 const t=tables(),now=iso();
 t.prepare("INSERT OR IGNORE INTO crm_conversations(sessionHash,lang,startedAt,lastAt) VALUES(?,?,?,?)").run(h,L(lang),now,now);
 if(customer?.mobile||customer?.name)t.prepare("UPDATE crm_conversations SET customerName=CASE WHEN ?<>'' THEN ? ELSE customerName END,customerMobile=CASE WHEN ?<>'' THEN ? ELSE customerMobile END WHERE sessionHash=?").run(text(customer.name,80),text(customer.name,80),mask(customer.mobile),mask(customer.mobile),h);
 return t;
}
function add(h,role,body,{journey="",answered=null,author=""}={}){
 const t=tables(),now=iso(),clean=redact(body);if(!clean)return 0;
 const id=t.prepare("INSERT INTO crm_messages(sessionHash,role,text,norm,journey,answered,author,createdAt) VALUES(?,?,?,?,?,?,?,?)").run(h,role,clean,role==="customer"?norm(clean):"",journey,answered==null?null:answered?1:0,text(author,60),now).lastInsertRowid;
 if(role==="note")return Number(id);
 const col={customer:"customerMsgs",bot:"botMsgs",agent:"agentMsgs"}[role],sets=["lastAt=?"],args=[now];
 if(col)sets.push(`${col}=${col}+1`);
 if(role==="customer")sets.push("unread=unread+1");
 if(role==="agent"){sets.push("unread=0","agentTypingAt=''","lastAgentAt=?","firstAgentAt=CASE WHEN firstAgentAt='' THEN ? ELSE firstAgentAt END");args.push(now,now);}
 t.prepare(`UPDATE crm_conversations SET ${sets.join(",")} WHERE sessionHash=?`).run(...args,h);
 return Number(id);
}
function setJourney(h){ // the chat's journey = the most frequent classified customer message
 const t=tables(),r=t.prepare("SELECT journey,count(*) AS n FROM crm_messages WHERE sessionHash=? AND role='customer' AND journey NOT IN ('','General') GROUP BY journey ORDER BY n DESC,max(id) DESC LIMIT 1").get(h);
 t.prepare("UPDATE crm_conversations SET journey=? WHERE sessionHash=?").run(r?.journey||"General",h);
}
function mark(h,answered){tables().prepare(`UPDATE crm_conversations SET ${answered?"answered=answered+1":"unanswered=unanswered+1"} WHERE sessionHash=?`).run(h);}
/* Route a chat to a person: department by topic, priority by mood, agent = least busy online agent in that department. */
function handover(h,lang,{reason="customer request",priority=""}={}){
 const t=tables(),c=t.prepare("SELECT * FROM crm_conversations WHERE sessionHash=?").get(h);
 if(!c||c.mode==="agent"||c.status==="Waiting for agent")return null;
 const s=getSettings(),recent=t.prepare("SELECT text FROM crm_messages WHERE sessionHash=? AND role='customer' ORDER BY id DESC LIMIT 4").all(h).map(r=>r.text).join(" ");
 const department=departmentFor(c.journey,recent),agent=s.autoAssign?pickAgent(department):"",lg=L(lang||c.lang);
 t.prepare("UPDATE crm_conversations SET status='Waiting for agent',handovers=handovers+1,department=?,assignee=?,handoverAt=?,handoverReason=?,priority=CASE WHEN ?<>'' THEN ? ELSE priority END,offered=1 WHERE sessionHash=?").run(department,agent,iso(),reason,priority,priority,h);
 add(h,"system",agent?SYS.handover[lg]:s.queueText[lg]);
 add(h,"note",`Routed to ${department}${agent?` · assigned to ${agent}`:" · no agent online, waiting queue"} (${reason}).`);
 return {department,agent};
}
export function agentMode(sessionId){try{const r=tables().prepare("SELECT mode FROM crm_conversations WHERE sessionHash=?").get(sid(sessionId));return r?.mode==="agent";}catch{return false;}}

/* A customer message while a person has the chat (the AI stays silent). */
export function logCustomer(sessionId,{query,lang,customer}){const h=sid(sessionId);ensure(h,{lang,customer});add(h,"customer",query,{journey:classify(query)});setJourney(h);return h;}
/* An AI exchange. Returns {offer} when the AI has failed too often and should offer a human agent. */
export function logExchange(sessionId,{query,lang,customer,result}){
 const h=sid(sessionId),lg=L(result?.lang||lang),t=ensure(h,{lang:lg,customer}),s=getSettings();
 const answered=!(result.noAnswer||result.escalate||result.display==="support");
 const journey=classify(query,result.signals?.primaryIntent);
 const c=t.prepare("SELECT mode FROM crm_conversations WHERE sessionHash=?").get(h);
 if(c?.mode!=="agent")t.prepare("UPDATE crm_conversations SET lang=? WHERE sessionHash=?").run(lg,h);
 add(h,"customer",query,{journey,answered});add(h,"bot",result.answer||"",{journey,answered});
 mark(h,answered);setJourney(h);
 t.prepare("UPDATE crm_conversations SET failStreak=CASE WHEN ? THEN 0 ELSE failStreak+1 END WHERE sessionHash=?").run(answered?1:0,h);
 const cur=t.prepare("SELECT failStreak,offered,mode,status FROM crm_conversations WHERE sessionHash=?").get(h);
 const mood=result.signals?.sentiment;
 if(result.escalate)handover(h,lg,{reason:"customer asked for a person"});
 else if(s.frustrationEscalate&&["frustrated","dissatisfied"].includes(mood))handover(h,lg,{reason:"customer frustration detected",priority:"high"});
 else if(cur.failStreak>=s.unansweredThreshold&&!cur.offered&&cur.mode!=="agent"&&cur.status==="Active"){
  t.prepare("UPDATE crm_conversations SET offered=1 WHERE sessionHash=?").run(h);add(h,"note",`The assistant could not answer ${cur.failStreak} times in a row and offered a human agent.`);return {offer:s.offerText[lg]};}
 return {};
}
/* The customer pressed "Chat with a human agent". */
export function requestHuman(sessionId,{lang,customer}={}){
 const h=sid(sessionId);ensure(h,{lang,customer});const r=handover(h,lang,{reason:"customer pressed Chat with a human agent"});
 const c=tables().prepare("SELECT status,department,assignee FROM crm_conversations WHERE sessionHash=?").get(h);
 return {status:c.status,department:c.department,assigned:Boolean(c.assignee),queued:!c.assignee,alreadyWaiting:!r};
}
/* Messages from the guided journeys that run in the browser (devices, payments, tracking, forms). */
export function logClient(body){
 const h=sid(body.sessionId),lang=L(body.lang);ensure(h,{lang});
 for(const m of (Array.isArray(body.messages)?body.messages:[]).slice(0,20)){
  const role=m.role==="customer"?"customer":m.role==="bot"?"bot":"";if(!role)continue;
  const journey=classify(m.text,m.hint);
  add(h,role,m.text,{journey,answered:role==="customer"?true:null});if(role==="customer")mark(h,true);
 }
 setJourney(h);return {ok:true};
}
export function crmEvent(sessionId,event){
 try{
  const h=sid(sessionId),t=ensure(h);
  if(event==="conversation_completed")t.prepare("UPDATE crm_conversations SET status='Completed',resolvedAt=? WHERE sessionHash=? AND status='Active'").run(iso(),h);
  else if(event==="conversation_abandoned")t.prepare("UPDATE crm_conversations SET status='Abandoned' WHERE sessionHash=? AND status='Active'").run(h);
  else if(event==="human_agent_requested"||event==="ticket_created")handover(h,"en",{reason:"customer asked for a person"});
 }catch{}
}
/* A lead was submitted: link it to the chat, route it to Sales and assign it to the least busy online telesales agent. */
export function linkLead(sessionHash,leadId,formId){
 try{const t=tables(),s=getSettings(),agent=s.salesAssign?pickAgent("Sales"):"";
  if(agent)t.prepare("INSERT INTO crm_lead_meta VALUES(?,?,?) ON CONFLICT(leadId) DO UPDATE SET assignee=excluded.assignee,updatedAt=excluded.updatedAt").run(leadId,agent,iso());
  if(!t.prepare("SELECT 1 FROM crm_conversations WHERE sessionHash=?").get(sessionHash))return;
  t.prepare("UPDATE crm_conversations SET leadId=?,department=CASE WHEN department='' THEN 'Sales' ELSE department END WHERE sessionHash=?").run(leadId,sessionHash);
  add(sessionHash,"note",`Lead ${leadId} created (${formId}) and routed to the telesales team${agent?`, assigned to ${agent}`:""}.`);}catch{}
}
export function customerTyping(sessionId){const h=sid(sessionId);tables().prepare("UPDATE crm_conversations SET customerTypingAt=? WHERE sessionHash=?").run(iso(),h);return {ok:true};}

/* ---------- customer side: agent replies ---------- */
const recent=v=>v&&Date.now()-Date.parse(v)<6000;
export function pollConversation(sessionId,after=0){
 const h=sid(sessionId),t=tables(),c=t.prepare("SELECT mode,status,lang,agentTypingAt FROM crm_conversations WHERE sessionHash=?").get(h);
 if(!c)return {mode:"bot",status:"Active",messages:[]};
 const messages=t.prepare("SELECT id,role,text,author,createdAt FROM crm_messages WHERE sessionHash=? AND id>? AND role IN ('agent','system') ORDER BY id LIMIT 30").all(h,Math.max(0,Number(after)||0));
 return {mode:c.mode,status:c.status,agentTyping:Boolean(c.mode==="agent"&&recent(c.agentTypingAt)),messages};
}

/* ---------- sweeps: disconnected agents, idle chats ---------- */
let lastSweep=0;
export function sweep(){
 if(Date.now()-lastSweep<15000)return;lastSweep=Date.now();
 const t=tables(),s=getSettings(),now=iso(),stale=new Date(Date.now()-3*60000).toISOString(),idle=new Date(Date.now()-s.agentIdleMin*60000).toISOString();
 // a person has the chat but has been silent too long, or their dashboard went offline: hand it back to the AI
 for(const c of t.prepare("SELECT c.sessionHash,c.lang,c.assignee,c.lastAgentAt,c.handoverAt,c.startedAt,(SELECT lastSeen FROM crm_agents a WHERE a.name=c.assignee) AS seen FROM crm_conversations c WHERE c.mode='agent' AND c.status='With agent'").all()){
  const quiet=(c.lastAgentAt||c.handoverAt||c.startedAt)<idle,gone=c.seen!==null&&c.seen!==undefined&&c.seen<stale;
  if(quiet||gone){t.prepare("UPDATE crm_conversations SET mode='bot',status='Active',assignee='' WHERE sessionHash=?").run(c.sessionHash);add(c.sessionHash,"system",SYS.released[L(c.lang)]);add(c.sessionHash,"note",gone?`Agent ${c.assignee} went offline: chat returned to the AI.`:`No agent reply for ${s.agentIdleMin} min: chat returned to the AI.`);}
 }
 // assigned but never accepted and the agent is gone: send it back to the queue / another agent
 for(const c of t.prepare("SELECT c.sessionHash,c.department,c.assignee,(SELECT lastSeen FROM crm_agents a WHERE a.name=c.assignee) AS seen FROM crm_conversations c WHERE c.status='Waiting for agent' AND c.assignee<>''").all()){
  if(c.seen!==null&&c.seen!==undefined&&c.seen<stale){const next=pickAgent(c.department);t.prepare("UPDATE crm_conversations SET assignee=? WHERE sessionHash=?").run(next,c.sessionHash);add(c.sessionHash,"note",`Agent ${c.assignee} is offline: ${next?`reassigned to ${next}`:"back in the waiting queue"}.`);}
 }
 // chats nobody finished: idle for 30 min while Active are shown as Completed (see EFF); abandoned stays explicit
 void now;
}

/* ---------- admin: conversations ---------- */
const row=r=>({id:publicId(r.sessionHash),lang:r.lang,customer:r.customerName||"",mobile:r.customerMobile||"",journey:r.journey,status:r.eff||r.status,mode:r.mode,assignee:r.assignee,department:r.department,priority:r.priority,tags:JSON.parse(r.tags||"[]"),archived:Boolean(r.archived),unread:r.unread,handoverAt:r.handoverAt,handoverReason:r.handoverReason,startedAt:r.startedAt,startedAtKuwait:kuwaitTime(r.startedAt),lastAt:r.lastAt,lastAtKuwait:kuwaitTime(r.lastAt),customerMsgs:r.customerMsgs,botMsgs:r.botMsgs,agentMsgs:r.agentMsgs,answered:r.answered,unanswered:r.unanswered,handovers:r.handovers,leadId:r.leadId,preview:r.preview||"",customerTyping:Boolean(r.mode==="agent"&&recent(r.customerTypingAt)),waitingSec:r.status==="Waiting for agent"&&r.handoverAt?Math.round((Date.now()-Date.parse(r.handoverAt))/1000):0});
const VIEWS={
 all:"c.archived=0",
 active:"c.archived=0 AND c.status IN ('Active','Waiting for agent','With agent','On hold') AND NOT (c.status='Active' AND c.lastAt<'IDLE')",
 ai:"c.archived=0 AND c.mode='bot' AND c.status='Active' AND c.lastAt>='IDLE'",
 human:"c.archived=0 AND (c.mode='agent' OR c.agentMsgs>0 OR c.status IN ('With agent','On hold'))",
 waiting:"c.archived=0 AND c.status='Waiting for agent'",
 unassigned:"c.archived=0 AND c.status='Waiting for agent' AND c.assignee=''",
 resolved:"c.archived=0 AND (c.status='Completed' OR (c.status='Active' AND c.lastAt<'IDLE'))",
 archived:"c.archived=1"
};
export function listConversations({view="all",q="",status="",journey="",department="",assignee="",priority="",days=30,page=1,leads=""}={},actor){
 const t=tables();sweep();
 const where=[(VIEWS[view]||VIEWS.all).replaceAll("IDLE",idleCut()),"c.startedAt>=?"],args=[since(days)];
 if(view==="mine"){where[0]="c.archived=0 AND c.assignee=? AND c.status IN ('Waiting for agent','With agent','On hold')";args.unshift(actor?.name||"");}
 if(status){where.push(`(${EFF()})=?`);args.push(status);}
 if(journey){where.push("c.journey=?");args.push(journey);}
 if(department){where.push("c.department=?");args.push(department);}
 if(assignee){where.push("c.assignee=?");args.push(assignee);}
 if(priority){where.push("c.priority=?");args.push(priority);}
 if(leads==="1")where.push("c.leadId<>''");
 if(q){const like=`%${String(q).replace(/[%_]/g,"").slice(0,80)}%`;where.push("(c.customerName LIKE ? OR c.customerMobile LIKE ? OR c.leadId LIKE ? OR substr(c.sessionHash,1,16) LIKE ? OR c.sessionHash IN (SELECT sessionHash FROM crm_messages WHERE role<>'note' AND text LIKE ?))");args.push(like,like,like,like,like);}
 const total=t.prepare(`SELECT count(*) AS n FROM crm_conversations c WHERE ${where.join(" AND ")}`).get(...args).n,p=Math.max(1,Number(page)||1);
 const order=view==="waiting"||view==="unassigned"?"CASE c.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END,c.handoverAt":"c.lastAt DESC";
 const rows=t.prepare(`SELECT c.*,(${EFF()}) AS eff,(SELECT text FROM crm_messages m WHERE m.sessionHash=c.sessionHash AND m.role NOT IN ('system','note') ORDER BY id DESC LIMIT 1) AS preview FROM crm_conversations c WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT ${PAGE} OFFSET ${(p-1)*PAGE}`).all(...args).map(row);
 return {total,page:p,pageSize:PAGE,rows,statuses:STATUSES,priorities:PRIORITIES,journeys:JOURNEYS.map(j=>j[0]).concat("General")};
}
function byPublic(id){const v=String(id||"");if(!/^[a-f0-9]{16}$/.test(v))throw fail("Conversation not found.",404);const r=tables().prepare("SELECT c.*,("+EFF()+") AS eff FROM crm_conversations c WHERE substr(c.sessionHash,1,16)=?").get(v);if(!r)throw fail("Conversation not found.",404);return r;}
export const conversationRow=byPublic;
export function conversationDetail(id,after=0){
 const c=byPublic(id),t=tables();
 const messages=t.prepare("SELECT id,role,text,journey,answered,author,createdAt FROM crm_messages WHERE sessionHash=? AND id>? ORDER BY id").all(c.sessionHash,Math.max(0,Number(after)||0)).map(m=>({...m,answered:m.answered==null?null:Boolean(m.answered),createdAtKuwait:kuwaitTime(m.createdAt)}));
 const lead=c.leadId?leadTable().prepare("SELECT id,formId,status,name,mobile,email FROM consultant_leads WHERE id=?").get(c.leadId):null;
 const fb=t.prepare("SELECT rating,comment,createdAt FROM feedback WHERE sessionId=? AND messageId LIKE 'chat:%' ORDER BY createdAt DESC LIMIT 1").get(c.sessionHash);
 const previous=lead?.mobile?t.prepare("SELECT substr(c.sessionHash,1,16) AS id,c.journey,c.startedAt,c.status FROM crm_conversations c JOIN consultant_leads l ON l.sessionId=c.sessionHash WHERE l.mobile=? AND c.sessionHash<>? ORDER BY c.startedAt DESC LIMIT 5").all(lead.mobile,c.sessionHash):[];
 return {conversation:row(c),messages,lead,previous,rating:fb?{rating:fb.rating,comment:fb.comment}:null};
}
/* Agents act on chats they handle; managers and admins on any chat. Everyone signed in can read and add internal notes. */
const mayAct=(c,actor)=>isManager(actor)||c.assignee===actor.name;
export function conversationAction(id,body,actor){
 const c=byPublic(id),t=tables(),h=c.sessionHash,name=text(actor.displayName||actor.name,60),lg=L(c.lang),now=iso();
 const audit=a=>db().prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor.name,"crm_chat",null,`${publicId(h)} ${a}`,now);
 const set=(sql,...a)=>t.prepare(`UPDATE crm_conversations SET ${sql} WHERE sessionHash=?`).run(...a,h);
 const need=()=>{if(!mayAct(c,actor))throw fail(c.assignee?`${c.assignee} is handling this chat.`:"Take over the chat first.",403);};
 switch(body.action){
  case "take":case "accept":
   if(c.mode==="agent"&&c.assignee&&c.assignee!==actor.name&&!isManager(actor))throw fail(`${c.assignee} is already handling this chat.`,409);
   if(c.assignee&&c.assignee!==actor.name&&c.mode!=="agent"&&!isManager(actor)&&actor.department!==c.department)throw fail(`This chat is assigned to ${c.assignee}.`,403);
   set("mode='agent',status='With agent',assignee=?,unread=0,lastAgentAt=?",actor.name,now);if(c.mode!=="agent"||c.assignee!==actor.name)add(h,"system",SYS.joined[lg],{author:name});audit("take over");break;
  case "reply":{if(c.mode!=="agent")throw fail("Take over the chat before replying.",409);need();if(c.status==="On hold")set("status='With agent'");const msg=text(body.text,1000);if(!msg)throw fail("Type a reply first.");add(h,"agent",msg,{author:name});break;}
  case "note":{const msg=text(body.text,1000);if(!msg)throw fail("Write a note first.");add(h,"note",msg,{author:name});audit("internal note");break;}
  case "typing":if(c.mode==="agent"&&mayAct(c,actor))set("agentTypingAt=?",now);return {ok:true};
  case "seen":set("unread=0");return {ok:true};
  case "hold":need();set("status='On hold'");add(h,"system",SYS.hold[lg]);audit("on hold");break;
  case "resume":need();set("status='With agent'");audit("resumed");break;
  case "release":need();set("mode='bot',status='Active',assignee=''");add(h,"system",SYS.released[lg]);audit("returned to AI");break;
  case "resolve":case "close":need();set("mode='bot',status='Completed',resolvedAt=?",now);add(h,"system",SYS.closed[lg]);audit("resolved");break;
  case "reopen":if(!mayAct(c,actor)&&!isManager(actor))throw fail("Only the handling agent or a manager can reopen.",403);set("status='Active',resolvedAt='',archived=0");audit("reopened");break;
  case "archive":set("archived=?",body.archived===false?0:1);audit(body.archived===false?"restored":"archived");break;
  case "tags":{const tags=[...new Set((Array.isArray(body.tags)?body.tags:[]).map(x=>text(x,24).toLowerCase()).filter(Boolean))].slice(0,8);set("tags=?",JSON.stringify(tags));audit("tags");break;}
  case "priority":if(!PRIORITIES.includes(body.priority))throw fail("Choose a valid priority.");set("priority=?",body.priority);audit(`priority ${body.priority}`);break;
  case "transfer":{
   need();const dept=body.department&&["Sales","Customer Support","Technical Support"].includes(body.department)?body.department:c.department,target=text(body.agent,60);
   let agent=target;if(target){const a=t.prepare("SELECT department,active FROM crm_agents WHERE name=?").get(target);if(!a||!a.active)throw fail("That agent is not available.");}else agent=getSettings().autoAssign?pickAgent(dept):"";
   set("mode='bot',status='Waiting for agent',department=?,assignee=?,handoverAt=?,handovers=handovers+1",dept,agent,now);add(h,"system",SYS.transfer[lg]);add(h,"note",`${name} transferred the chat to ${dept}${agent?` · ${agent}`:" · waiting queue"}.`);audit(`transfer → ${dept}${agent?` / ${agent}`:""}`);break;}
  default:throw fail("Unknown action.");
 }
 return conversationDetail(id);
}

/* ---------- admin: dashboard ---------- */
export function crmDashboard({days=30}={}){
 const t=tables(),from=since(days),n=Math.max(1,Math.min(365,Number(days)||30)),E=EFF(),idle=idleCut();
 const one=(s,...a)=>t.prepare(s).get(...a),all=(s,...a)=>t.prepare(s).all(...a);
 const c=one(`SELECT count(*) AS total,sum(CASE WHEN (${E})='Completed' THEN 1 ELSE 0 END) AS completed,sum(CASE WHEN c.status='Active' AND c.lastAt>='${idle}' THEN 1 ELSE 0 END) AS active,sum(CASE WHEN c.status='Abandoned' THEN 1 ELSE 0 END) AS abandoned,sum(CASE WHEN c.status='Waiting for agent' THEN 1 ELSE 0 END) AS waiting,sum(CASE WHEN c.status='With agent' THEN 1 ELSE 0 END) AS withAgent,sum(CASE WHEN c.agentMsgs=0 AND c.handovers=0 THEN 1 ELSE 0 END) AS botOnly,sum(CASE WHEN c.handovers>0 THEN 1 ELSE 0 END) AS handedOver,sum(CASE WHEN c.agentMsgs>0 THEN 1 ELSE 0 END) AS agentReplied,sum(c.handovers) AS handovers,sum(CASE WHEN c.leadId<>'' THEN 1 ELSE 0 END) AS withLead,sum(c.customerMsgs) AS customerMsgs,sum(c.botMsgs) AS botMsgs,sum(c.agentMsgs) AS agentMsgs,sum(c.answered) AS answered,sum(c.unanswered) AS unanswered FROM crm_conversations c WHERE c.startedAt>=?`,from);
 const sum=k=>c[k]||0,rate=(a,b)=>b?Math.round(a/b*1000)/10:0;
 const questions=all("SELECT norm,min(text) AS sample,count(*) AS n,sum(CASE WHEN answered=1 THEN 1 ELSE 0 END) AS answered,sum(CASE WHEN answered=0 THEN 1 ELSE 0 END) AS unanswered,max(createdAt) AS last FROM crm_messages WHERE role='customer' AND createdAt>=? AND length(norm)>3 GROUP BY norm ORDER BY n DESC,last DESC LIMIT 15",from);
 const unansweredQs=all("SELECT norm,min(text) AS sample,count(*) AS n,max(createdAt) AS last FROM crm_messages WHERE role='customer' AND answered=0 AND createdAt>=? AND length(norm)>3 GROUP BY norm ORDER BY n DESC,last DESC LIMIT 10",from);
 const journeys=all("SELECT c.journey AS name,count(*) AS conversations,sum(c.customerMsgs+c.botMsgs+c.agentMsgs) AS messages,sum(CASE WHEN c.leadId<>'' THEN 1 ELSE 0 END) AS leads,sum(CASE WHEN c.handovers>0 THEN 1 ELSE 0 END) AS handovers,sum(c.unanswered) AS unanswered FROM crm_conversations c WHERE c.startedAt>=? GROUP BY c.journey ORDER BY conversations DESC",from);
 const daily=all("SELECT substr(datetime(startedAt,'+3 hours'),1,10) AS day,count(*) AS n FROM crm_conversations WHERE startedAt>=? GROUP BY day ORDER BY day",from);
 const leads=leadTable().prepare("SELECT status,count(*) AS n FROM consultant_leads WHERE createdAt>=? GROUP BY status").all(from),leadTotal=leads.reduce((s,r)=>s+r.n,0);
 const leadsByForm=leadTable().prepare("SELECT formId AS name,count(*) AS n FROM consultant_leads WHERE createdAt>=? GROUP BY formId ORDER BY n DESC").all(from);
 return {period:{days:n,from,fromKuwait:kuwaitTime(from)},
  kpis:{total:sum("total"),completed:sum("completed"),active:sum("active"),abandoned:sum("abandoned"),waiting:sum("waiting"),withAgent:sum("withAgent"),
   chatbotOnly:sum("botOnly"),handedOver:sum("handedOver"),agentReplied:sum("agentReplied"),handovers:sum("handovers"),handoverRate:rate(sum("handedOver"),sum("total")),
   customerMessages:sum("customerMsgs"),botMessages:sum("botMsgs"),agentMessages:sum("agentMsgs"),answered:sum("answered"),unanswered:sum("unanswered"),answerRate:rate(sum("answered"),sum("answered")+sum("unanswered")),
   leads:leadTotal,newLeads:leads.find(r=>r.status==="New")?.n||0,leadConversion:rate(sum("withLead"),sum("total"))},
  questions,unansweredQs,journeys,daily,leadsByStatus:leads,leadsByForm,leadStatuses:LEAD_STATUSES};
}

/* ---------- admin: leads (full contact details for the telesales team) ---------- */
const leadScore=r=>{
 if(r.status==="Converted")return 100;if(r.status==="Closed")return 0;
 const ans=JSON.parse(r.answers).map(a=>a.value).join(" ").length;
 let n=10+(r.mobile?10:0)+(r.email?15:0)+(ans>=20?15:0)+(ans>=60?5:0)+(r.hasChat?10:0)+(SALES_JOURNEYS.includes(r.journey)?20:0)+(r.handovers>0?10:0)+(r.status==="Contacted"?10:0)+(r.status==="Qualified"?20:0)+(r.pending>0?5:0);
 return Math.min(99,n);
};
const leadRow=r=>{const score=leadScore(r);return {id:r.id,formId:r.formId,lang:r.lang,team:r.team,campaign:r.campaign,name:r.name,mobile:r.mobile,email:r.email,answers:JSON.parse(r.answers),status:r.status,assignee:r.assignee||"",journey:r.journey||"",score,heat:score>=70?"Hot":score>=40?"Warm":"Cold",pending:r.pending||0,createdAt:r.createdAt,createdAtKuwait:kuwaitTime(r.createdAt),conversationId:r.sessionId&&r.hasChat?publicId(r.sessionId):""};};
const LEAD_SQL="SELECT l.id,l.formId,l.lang,l.team,l.campaign,l.name,l.mobile,l.email,l.answers,l.status,l.createdAt,l.sessionId,m.assignee,(SELECT 1 FROM crm_conversations c WHERE c.sessionHash=l.sessionId) AS hasChat,(SELECT journey FROM crm_conversations c WHERE c.sessionHash=l.sessionId) AS journey,(SELECT handovers FROM crm_conversations c WHERE c.sessionHash=l.sessionId) AS handovers,(SELECT count(*) FROM crm_followups f WHERE f.leadId=l.id AND f.done=0) AS pending FROM consultant_leads l LEFT JOIN crm_lead_meta m ON m.leadId=l.id";
export function listLeads({q="",status="",assignee="",view="",days=30,page=1}={},csv=false,actor=null){
 tables();const t=leadTable(),where=["l.createdAt>=?"],args=[since(days)];
 if(actor&&!isManager(actor)){where.push("(coalesce(m.assignee,'')='' OR m.assignee=?)");args.push(actor.name);} // telesales agents work their own leads and the unassigned pool
 if(view==="new")where.push("l.status='New'");else if(view==="qualified")where.push("l.status='Qualified'");else if(view==="followups")where.push("(SELECT count(*) FROM crm_followups f WHERE f.leadId=l.id AND f.done=0)>0");else if(view==="unassigned")where.push("coalesce(m.assignee,'')=''");else if(view==="mine"){where.push("m.assignee=?");args.push(actor?.name||"");}
 if(status){where.push("l.status=?");args.push(status);}
 if(assignee==="none")where.push("coalesce(m.assignee,'')=''");else if(assignee){where.push("m.assignee=?");args.push(assignee);}
 if(q){const like=`%${String(q).replace(/[%_]/g,"").slice(0,80)}%`;where.push("(l.id LIKE ? OR l.name LIKE ? OR l.mobile LIKE ? OR l.email LIKE ? OR l.answers LIKE ?)");args.push(like,like,like,like,like);}
 const w=where.join(" AND "),p=Math.max(1,Number(page)||1);
 const total=t.prepare(`SELECT count(*) AS n FROM consultant_leads l LEFT JOIN crm_lead_meta m ON m.leadId=l.id WHERE ${w}`).get(...args).n;
 const rows=t.prepare(`${LEAD_SQL} WHERE ${w} ORDER BY l.createdAt DESC ${csv?"LIMIT 5000":`LIMIT ${PAGE} OFFSET ${(p-1)*PAGE}`}`).all(...args).map(leadRow);
 const counts=Object.fromEntries(LEAD_STATUSES.map(s=>[s,0]));for(const r of t.prepare("SELECT status,count(*) AS n FROM consultant_leads WHERE createdAt>=? GROUP BY status").all(since(days)))counts[r.status]=r.n;
 if(view==="hot")rows.sort((a,b)=>b.score-a.score);
 return {total,page:p,pageSize:PAGE,rows,statuses:LEAD_STATUSES,counts};
}
export function leadCsv(filters,actor){
 const cell=v=>`"${String(v??"").replace(/"/g,'""').replace(/^[=+\-@]/,"'$&")}"`;
 const {rows}=listLeads(filters,true,actor);
 return ["Reference,Created (Kuwait),Form,Team,Name,Mobile,Email,Comments / details,Status,Score,Owner,Chat"].concat(rows.map(r=>[r.id,r.createdAtKuwait,r.formId,r.team,r.name,r.mobile,r.email,r.answers.map(a=>`${a.label}: ${a.value}`).join(" | "),r.status,r.score,r.assignee,r.conversationId].map(cell).join(","))).join("\r\n");
}
function leadById(id){if(!/^LEAD-\d{4}-\d{6}$/.test(String(id)))throw fail("Lead not found.",404);tables();const r=leadTable().prepare(`${LEAD_SQL} WHERE l.id=?`).get(id);if(!r)throw fail("Lead not found.",404);return r;}
export function leadDetail(id){
 const r=leadById(id);
 const t=tables();return {lead:leadRow(r),notes:t.prepare("SELECT author,text,createdAt FROM crm_lead_notes WHERE leadId=? ORDER BY id DESC").all(id).map(n=>({...n,createdAtKuwait:kuwaitTime(n.createdAt)})),followups:t.prepare("SELECT id,owner,kind,note,dueAt,done,doneAt,outcome FROM crm_followups WHERE leadId=? ORDER BY done,dueAt").all(id).map(f=>({...f,done:Boolean(f.done),dueAtKuwait:kuwaitTime(f.dueAt)})),statuses:LEAD_STATUSES};
}
export function leadAction(id,body,actor){
 const r=leadById(id),t=tables(),now=iso(),name=text(actor.displayName||actor.name,60);
 if(!isManager(actor)&&actor.role!=="sales")throw fail("Only telesales agents and managers can work on leads.",403);
 if(!isManager(actor)&&r.assignee&&r.assignee!==actor.name)throw fail(`This lead is assigned to ${r.assignee}.`,403);
 const audit=d=>db().prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor.name,"crm_lead",null,`${id} ${d}`,now);
 const note=n=>t.prepare("INSERT INTO crm_lead_notes(leadId,author,text,createdAt) VALUES(?,?,?,?)").run(id,name,n,now);
 if(body.status!==undefined){if(!LEAD_STATUSES.includes(body.status))throw fail("Choose a valid status.");leadTable().prepare("UPDATE consultant_leads SET status=? WHERE id=?").run(body.status,id);audit(`status → ${body.status}`);}
 if(body.assignee!==undefined){
  const a=body.assignee===""?"":body.assignee==="me"?actor.name:text(body.assignee,60);
  if(!isManager(actor)&&a&&a!==actor.name)throw fail("Only managers can assign a lead to someone else.",403);
  if(a&&a!==actor.name&&!t.prepare("SELECT 1 FROM crm_agents WHERE name=? AND active=1").get(a)&&!db().prepare("SELECT 1 FROM users WHERE name=? AND active=1").get(a))throw fail("That person is not a CRM user.");
  t.prepare("INSERT INTO crm_lead_meta VALUES(?,?,?) ON CONFLICT(leadId) DO UPDATE SET assignee=excluded.assignee,updatedAt=excluded.updatedAt").run(id,a,now);audit(`owner → ${a||"unassigned"}`);}
 if(body.note!==undefined){const n=text(body.note,1000);if(!n)throw fail("Write a note first.");note(n);audit("note added");}
 if(body.outcome!==undefined){ // sales outcome: updates the status and leaves a note
  const o={won:["Converted","Sale closed: lead converted to a customer."],lost:["Closed","Sales outcome: lost."],no_answer:["Contacted","Sales outcome: no answer, will retry."],interested:["Qualified","Sales outcome: customer is interested, qualified."]}[body.outcome];
  if(!o)throw fail("Choose a valid outcome.");leadTable().prepare("UPDATE consultant_leads SET status=? WHERE id=?").run(o[0],id);note(`${o[1]}${body.detail?` ${text(body.detail,300)}`:""}`);audit(`outcome ${body.outcome}`);}
 return leadDetail(id);
}

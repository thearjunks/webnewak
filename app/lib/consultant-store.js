import fs from "node:fs";
import path from "node:path";
import {DatabaseSync} from "node:sqlite";
import {cleanText as text,fail,hashValue as hash,kuwaitTime,storeDb as db} from "./support-store.js";
import {humanPageCoverage} from "./human-page-search.js";
import {leadsDashboard} from "./lead-forms.js";
import {crmEvent} from "./crm-store.js";

/*
 AK-home3 digital consultant: operational data for the admin dashboard.
 - consultant_signals: what the planner understood per answer (intent, sentiment, stage, display). No message text.
 - consultant_funnel: journey events sent by the chat (opened, product selected, checkout…). Allow-listed names,
   a hashed session id and a short category only: no mobile numbers, OTPs, Civil IDs or free text.
 - consultant_config: greeting / starter settings an admin can change (audited).
 Message text, outcomes and latency already live in the shared `events` table (support-store recordAiEvent).
*/
export const FUNNEL=["consultant_opened","conversation_started","greeting_displayed","message_submitted","product_viewed","product_recommended","product_selected","plan_viewed","plan_selected","offer_clicked","comparison_viewed","device_colour_selected","device_capacity_selected","customer_type_selected","authentication_initiated","authentication_completed","eligibility_checked","add_to_cart","checkout_initiated","purchase_completed","payment_failed","conversation_abandoned","human_agent_requested","ticket_created","conversation_completed","customer_feedback_submitted","conversation_resumed","language_switched","lead_form_started","lead_form_submitted","lead_form_success","lead_form_failed"];
const SALES_STEPS=["product_viewed","product_selected","customer_type_selected","authentication_completed","add_to_cart","checkout_initiated","purchase_completed"];
export const DEFAULT_CONFIG={
 starters:{en:[
  {label:"Find my perfect smartphone",prompt:"I need a new phone"},
  {label:"Recommend a mobile plan",prompt:"Help me choose the right mobile plan"},
  {label:"Explore the latest offers",prompt:"What are the latest offers?"},
  {label:"Find the right home internet",prompt:"I need home internet"},
  {label:"Help me with roaming",prompt:"I'm travelling soon and need roaming"},
  {label:"Compare products and plans",prompt:"Help me compare plans"},
  {label:"Manage my existing services",prompt:"Recharge or pay my bill"},
  {label:"Get customer support",prompt:"I need help from customer support"}],
 ar:[
  {label:"ابحث عن هاتفي المثالي",prompt:"أبي تلفون جديد"},
  {label:"اقترح لي باقة",prompt:"ساعدني أختار الباقة المناسبة"},
  {label:"أحدث العروض",prompt:"ما هي أحدث العروض؟"},
  {label:"إنترنت منزلي مناسب",prompt:"أحتاج إنترنت للبيت"},
  {label:"ساعدني في التجوال",prompt:"مسافر قريباً وأحتاج تجوال"},
  {label:"قارن الأجهزة والباقات",prompt:"ساعدني أقارن الباقات"},
  {label:"إدارة خدماتي",prompt:"أبي أشحن أو أدفع فاتورتي"},
  {label:"خدمة العملاء",prompt:"أحتاج مساعدة من خدمة العملاء"}]},
 intro:{en:"I'm your stc digital consultant. Whether you're looking for a new device, the right mobile plan, faster home internet or help with your existing services, I'm here to help you find the right solution.",
  ar:"أنا مستشارك الرقمي من stc. سواء كنت تبحث عن جهاز جديد أو الباقة المناسبة أو إنترنت منزلي أسرع أو مساعدة في خدماتك الحالية، أنا هنا لأساعدك في الوصول إلى الحل المناسب."}
};
function tables(){
 db().exec(`CREATE TABLE IF NOT EXISTS consultant_signals(id TEXT PRIMARY KEY,sessionId TEXT NOT NULL,intent TEXT NOT NULL,sentiment TEXT NOT NULL,stage TEXT NOT NULL,display TEXT NOT NULL,lang TEXT NOT NULL,createdAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS consultant_funnel(id INTEGER PRIMARY KEY AUTOINCREMENT,sessionId TEXT NOT NULL,event TEXT NOT NULL,category TEXT NOT NULL,createdAt TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS consultant_funnel_event ON consultant_funnel(event,createdAt);
  CREATE TABLE IF NOT EXISTS consultant_config(key TEXT PRIMARY KEY,value TEXT NOT NULL,updatedAt TEXT NOT NULL,updatedBy TEXT NOT NULL);`);
 return db();
}
const word=v=>String(v||"").toLowerCase().replace(/[^a-z_]/g,"").slice(0,40);
export function recordSignals(messageId,sessionId,result){
 const s=result?.signals;if(!s)return;
 tables().prepare("INSERT OR IGNORE INTO consultant_signals VALUES(?,?,?,?,?,?,?,?)").run(text(messageId,64),hash(text(sessionId,128)),word(s.primaryIntent)||"general",word(s.sentiment)||"neutral",word(s.stage)||"interest",word(result.display)||"conversation",result.lang==="ar"?"ar":"en",new Date().toISOString());
}
export function recordFunnel(body){
 const sessionId=text(body.sessionId,128),event=String(body.event||"");
 if(!/^[A-Za-z0-9_-]{8,128}$/.test(sessionId))throw fail("A valid conversation reference is required.");
 if(!FUNNEL.includes(event))throw fail("Unknown event.");
 // category is a product family or step name; anything that looks like a number or contact detail is dropped
 const category=text(body.category,60).replace(/[^\w\s.-]/g,"").replace(/\d{5,}/g,"").slice(0,60);
 tables().prepare("INSERT INTO consultant_funnel(sessionId,event,category,createdAt) VALUES(?,?,?,?)").run(hash(sessionId),event,category,new Date().toISOString());
 crmEvent(sessionId,event,category);
 return {ok:true};
}
export function consultantConfig(){
 const rows=tables().prepare("SELECT key,value FROM consultant_config").all();
 const saved=Object.fromEntries(rows.map(r=>[r.key,JSON.parse(r.value)]));
 return {starters:saved.starters||DEFAULT_CONFIG.starters,intro:saved.intro||DEFAULT_CONFIG.intro};
}
/* Admin only. Starters: up to 8 per language, short label + prompt. Intro: one paragraph per language. */
export function updateConsultantConfig(body,actor){
 if(actor?.role!=="admin")throw fail("Only administrators can change the consultant settings.",403);
 const out={};
 if(body.starters){const clean=lang=>(Array.isArray(body.starters[lang])?body.starters[lang]:[]).slice(0,8).map(s=>({label:text(s.label,60),prompt:text(s.prompt,200)})).filter(s=>s.label&&s.prompt);
  const starters={en:clean("en"),ar:clean("ar")};if(!starters.en.length||!starters.ar.length)throw fail("Add at least one conversation starter in each language.");out.starters=starters;}
 if(body.intro){const intro={en:text(body.intro.en,500),ar:text(body.intro.ar,500)};if(!intro.en||!intro.ar)throw fail("The introduction is needed in English and Arabic.");out.intro=intro;}
 if(!Object.keys(out).length)throw fail("Nothing to update.");
 const now=new Date().toISOString(),put=tables().prepare("INSERT INTO consultant_config VALUES(?,?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updatedAt=excluded.updatedAt,updatedBy=excluded.updatedBy");
 for(const [k,v] of Object.entries(out))put.run(k,JSON.stringify(v),now,actor.id);
 db().prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor.id,"consultant_config",null,`Updated ${Object.keys(out).join(", ")}`,now);
 return consultantConfig();
}
export function resetConsultantConfig(actor){
 if(actor?.role!=="admin")throw fail("Only administrators can change the consultant settings.",403);
 tables().prepare("DELETE FROM consultant_config").run();
 db().prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor.id,"consultant_config",null,"Reset to defaults",new Date().toISOString());
 return consultantConfig();
}

function knowledgeStatus(){
 const file=path.join(process.cwd(),"data","ai","human-knowledge.sqlite");
 const out={indexed:0,byLanguage:{},byKind:{},builtAt:"",model:"",changes:null,history:[]};
 try{const k=new DatabaseSync(file,{readOnly:true});
  out.indexed=k.prepare("SELECT count(*) AS n FROM documents").get().n;
  for(const r of k.prepare("SELECT lang,count(*) AS n FROM documents GROUP BY lang").all())out.byLanguage[r.lang]=r.n;
  for(const r of k.prepare("SELECT kind,count(*) AS n FROM documents GROUP BY kind ORDER BY n DESC").all())out.byKind[r.kind]=r.n;
  const meta=Object.fromEntries(k.prepare("SELECT key,value FROM metadata").all().map(r=>[r.key,r.value]));
  out.builtAt=meta.builtAt||"";out.model=meta.model||"";out.changes=meta.changes?JSON.parse(meta.changes):null;
  out.duplicateTitles=k.prepare("SELECT count(*) AS n FROM (SELECT title,lang FROM documents WHERE title<>'' GROUP BY title,lang,url HAVING count(*)>1)").get().n;
  out.emptyText=k.prepare("SELECT count(*) AS n FROM documents WHERE trim(coalesce(excerpt,''))=''").get().n;
  k.close();
 }catch(error){out.error="The knowledge index could not be read. Run npm run ai:knowledge-build.";}
 try{out.history=JSON.parse(fs.readFileSync(path.join(process.cwd(),"data","ai","knowledge-sync-history.json"),"utf8")).slice(0,10);}catch{}
 if(out.builtAt)out.ageDays=Math.floor((Date.now()-Date.parse(out.builtAt))/86400000);
 return out;
}
const since=days=>new Date(Date.now()-days*86400000).toISOString();
export async function consultantDashboard({days=30}={}){
 tables();const from=since(Math.max(1,Math.min(365,Number(days)||30)));
 const q=(sql,...v)=>db().prepare(sql).all(...v),one=(sql,...v)=>db().prepare(sql).get(...v);
 const chat=one("SELECT count(*) AS messages,count(DISTINCT sessionId) AS conversations,sum(CASE WHEN outcome='unresolved' THEN 1 ELSE 0 END) AS unanswered,sum(CASE WHEN outcome='failed' THEN 1 ELSE 0 END) AS failed,sum(CASE WHEN outcome='clarification' THEN 1 ELSE 0 END) AS clarifications,avg(latencyMs) AS latency,sum(CASE WHEN lang='ar' THEN 1 ELSE 0 END) AS arabic FROM events WHERE channel='chat' AND createdAt>=?",from);
 const funnelRows=q("SELECT event,count(*) AS n,count(DISTINCT sessionId) AS sessions FROM consultant_funnel WHERE createdAt>=? GROUP BY event",from);
 const funnel=Object.fromEntries(FUNNEL.map(e=>[e,{events:0,sessions:0}]));for(const r of funnelRows)funnel[r.event]={events:r.n,sessions:r.sessions};
 const opened=funnel.consultant_opened.sessions||chat.conversations||0;
 const completed=one("SELECT count(*) AS n,sum(CASE WHEN status<>'Awaiting payment' THEN 1 ELSE 0 END) AS paid,sum(CASE WHEN status<>'Awaiting payment' THEN amountDue ELSE 0 END) AS dueToday FROM orders WHERE createdAt>=?",from);
 const signals=k=>q(`SELECT ${k} AS name,count(*) AS n FROM consultant_signals WHERE createdAt>=? GROUP BY ${k} ORDER BY n DESC`,from);
 const feedback=one("SELECT count(*) AS n,avg(CASE WHEN rating IN ('1','2','3','4','5') THEN CAST(rating AS REAL) END) AS csat,sum(CASE WHEN rating='up' THEN 1 ELSE 0 END) AS up,sum(CASE WHEN rating='down' THEN 1 ELSE 0 END) AS down FROM feedback WHERE createdAt>=?",from);
 const unanswered=q("SELECT query,count(*) AS n,max(createdAt) AS last FROM events WHERE channel='chat' AND outcome='unresolved' AND createdAt>=? GROUP BY query ORDER BY n DESC,last DESC LIMIT 15",from);
 const lowRated=q("SELECT query,comment,rating,createdAt FROM feedback WHERE rating IN ('down','1','2') AND createdAt>=? ORDER BY createdAt DESC LIMIT 10",from);
 const tickets=one("SELECT count(*) AS n,sum(CASE WHEN status IN ('Open','In Progress') THEN 1 ELSE 0 END) AS open FROM tickets WHERE createdAt>=?",from);
 const products=q("SELECT category AS name,count(*) AS n FROM consultant_funnel WHERE event='product_selected' AND createdAt>=? AND category<>'' GROUP BY category ORDER BY n DESC LIMIT 10",from);
 const knowledge=knowledgeStatus();
 let coverage=null;try{coverage=await humanPageCoverage();}catch{}
 const rate=(a,b)=>b?Math.round(a/b*1000)/10:0;
 const kpis={conversations:chat.conversations||0,aiFailures:chat.failed||0,messages:chat.messages||0,averageResponseMs:Math.round(chat.latency||0),unansweredRate:rate(chat.unanswered||0,chat.messages||0),
  escalationRate:rate(funnel.human_agent_requested.sessions,opened),abandonmentRate:rate(funnel.conversation_abandoned.sessions,opened),
  conversationToPurchase:rate(funnel.purchase_completed.sessions,opened),checkoutCompletion:rate(funnel.purchase_completed.sessions,funnel.checkout_initiated.sessions),
  recommendationAcceptance:rate(funnel.product_selected.sessions,funnel.product_recommended.sessions||funnel.product_viewed.sessions),csat:feedback.csat?Math.round(feedback.csat*10)/10:null,
  assistedOrders:completed.paid||0,assistedDueToday:Math.round((completed.dueToday||0)*1000)/1000,arabicShare:rate(chat.arabic||0,chat.messages||0)};
 // improvement suggestions are derived from the data; an administrator reviews and acts on them (nothing changes automatically)
 const suggestions=[];
 if(chat.failed)suggestions.push({area:"AI service",text:`${chat.failed} chat requests failed. Check the service response before changing credentials or content.`});
 if(unanswered.length)suggestions.push({area:"Knowledge",text:`${chat.unanswered} messages had no verified answer. Review "${unanswered[0].query.slice(0,80)}" first (${unanswered[0].n}×) and add or correct the content it needs.`});
 if(knowledge.ageDays>14)suggestions.push({area:"Knowledge",text:`The knowledge index is ${knowledge.ageDays} days old. Re-run the content sync (npm run ai:knowledge-build).`});
 if(knowledge.emptyText)suggestions.push({area:"Knowledge",text:`${knowledge.emptyText} indexed records have no text. Check their extraction.`});
 if(kpis.abandonmentRate>40)suggestions.push({area:"Experience",text:`${kpis.abandonmentRate}% of conversations were abandoned. Review where they stop in the funnel below.`});
 const dropAt=SALES_STEPS.map((e,i)=>i?{from:SALES_STEPS[i-1],to:e,drop:funnel[SALES_STEPS[i-1]].sessions-funnel[e].sessions}:null).filter(Boolean).sort((a,b)=>b.drop-a.drop)[0];
 if(dropAt?.drop>0)suggestions.push({area:"Sales",text:`The biggest drop is between ${dropAt.from.replaceAll("_"," ")} and ${dropAt.to.replaceAll("_"," ")} (${dropAt.drop} sessions).`});
 const frustrated=signals("sentiment").find(r=>r.name==="frustrated"||r.name==="dissatisfied");
 if(frustrated?.n)suggestions.push({area:"Service",text:`${frustrated.n} messages showed frustration or dissatisfaction. Read the low-rated conversations and escalations.`});
 if(lowRated.length)suggestions.push({area:"Quality",text:`${lowRated.length} low ratings were recorded. Review whether each rating concerns an answer or the whole conversation.`});
 const leads=leadsDashboard(from),leadRows=q("SELECT category AS formId,event,count(*) AS n FROM consultant_funnel WHERE event LIKE 'lead_form_%' AND createdAt>=? GROUP BY category,event",from);
 const leadFunnel={};for(const r of leadRows){(leadFunnel[r.formId]||={started:0,submitted:0,success:0,failed:0})[r.event.replace("lead_form_","")]=r.n;}
 kpis.leads=leads.total;kpis.leadCompletion=rate(funnel.lead_form_success.sessions,funnel.lead_form_started.sessions);
 if(funnel.lead_form_failed.events)suggestions.push({area:"Leads",text:`${funnel.lead_form_failed.events} lead form submissions failed validation or saving. Check the forms with failures below.`});
 return {period:{days:Number(days)||30,from,fromKuwait:kuwaitTime(from)},kpis,funnel,leads:{...leads,funnel:leadFunnel},salesSteps:SALES_STEPS,signals:{intent:signals("intent"),sentiment:signals("sentiment"),stage:signals("stage"),display:signals("display")},
  unanswered,lowRated,tickets:{created:tickets.n||0,open:tickets.open||0},products,orders:{created:completed.n||0,paid:completed.paid||0},
  knowledge:{...knowledge,coverage},config:consultantConfig(),
  ai:{model:process.env.AI_MODEL||"gpt-6.1-sol",configured:Boolean(process.env.OPENAI_API_KEY),embeddings:process.env.HUMAN_EMBEDDING_PROVIDER==="openai"?"OpenAI text-embedding-3-small":"Local word + trigram vectors",
   integrations:{otp:"Preview (code 1234)",payment:"Preview gateway",crm:"Not connected",stock:"Catalogue snapshot",orders:"Local order store",ticketing:"Local ticket store"}},
  suggestions};
}

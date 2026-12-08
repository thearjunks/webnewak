import fs from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {civilIdValid} from "./civil-id.js";
import {linkLead} from "./crm-store.js";
import {cleanText as text,fail,hashValue as hash,kuwaitTime,sealValue as seal,storeDb as db,storeTransaction as transaction} from "./support-store.js";

/*
 stc website lead forms (CMS component StcCwsGenericForm) for the AK-home3 consultant.
 The definitions come from the captured website (data/catalogue/pages.json): form id, campaign, sales team,
 fields (text, number, email, CivilID, dropdown), mandatory flags, dropdown options and the success / failure text.
 The chat renders the same form and validates it again here before saving.
 ponytail: the stc CWS lead / trouble-ticket API isn't connected, so leads are stored in the local support database
 (consultant_leads) for the sales team and shown in /en/AK-home3/admin. The Civil ID is encrypted at rest.
*/
let cache=null;
const words=s=>String(s||"").replace(/[_-]+/g," ").replace(/([a-z])([A-Z0-9])/g,"$1 $2").replace(/\s+/g," ").trim();
function find(o,out=[]){if(Array.isArray(o))o.forEach(v=>find(v,out));else if(o&&typeof o==="object"){if(o.type==="StcCwsGenericForm"&&o.content?.formId&&Array.isArray(o.content.form))out.push(o.content);Object.values(o).forEach(v=>find(v,out));}return out;}
const KIND={text:"text",number:"tel",email:"email",CivilID:"civil",dropdown:"select"};
const fieldId=name=>String(name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"_").replace(/^_|_$/g,"").slice(0,40)||"field";
function shape(page,c){
 const used=new Set();
 const fields=c.form.map(f=>{let id=fieldId(f.fieldName);while(used.has(id))id+="_2";used.add(id);
  const kind=KIND[f.fieldType]||"text",name=String(f.fieldName||"").replace(/ /g," ").trim();
  // contact number → mobile field (8-digit Kuwait number); name/email/civil from the type
  const role=kind==="civil"?"civilId":kind==="email"?"email":kind==="tel"||/contact|mobile|phone|رقم/i.test(name)&&kind!=="select"?"mobile":/^name$|الاسم/i.test(name)?"name":"answer";
  return {id,label:name.replace(/:$/,""),kind,role,required:String(f.isMandatory)==="true",placeholder:String(f.placeHolder||"").replace(/ /g," "),message:String(f.validationMsg||"").trim(),options:(f.selectList||[]).map(o=>String(o.label||o.value||"").trim()).filter(Boolean)};});
 const lang=page.path.split("/")[1]==="ar"?"ar":"en";
 const title=String(c.title||"").trim()||String(page.title||"").replace(/\s*\|.*$/,"").trim();
 const nice=v=>v.replace(/\b(cpe|zte|5g|u\d+)\b/gi,m=>m.toUpperCase()).replace(/\bwifi\b/gi,"WiFi").replace(/\bpro\b/g,"Pro").replace(/\bs\b/g,"S").replace(/\s+form$/i,"").replace(/^\p{Ll}/u,m=>m.toUpperCase());
 const router=words(c.formId).replace(/\bnew\b/i,"").trim(),label=page.path.endsWith("latest-routers")?(lang==="ar"?`راوتر ${nice(router)}`:nice(`${router} router`)):nice(title);
 return {id:c.formId,lang,page:page.path,title,label,campaign:c.campaignName||c.formId,team:c.troubleTicketTeam||c.campaignInfo?.troubleTicketTeam||"",
  button:c.buttonLabel||(lang==="ar"?"إرسال":"Submit"),description:String(c.formDescription||"").trim(),otp:Boolean(c.isOTPVerification),fields,
  success:{title:String(c.onSuccess?.title||"").trim(),text:String(c.onSuccess?.description||"").trim(),reference:c.onSuccess?.displayTrackingNumber!==false},
  failure:{title:String(c.onFailure?.title||"").trim(),text:String(c.onFailure?.description||"").trim()}};
}
export async function leadForms(lang){
 if(!cache){
  const pages=JSON.parse(await fs.readFile(path.join(process.cwd(),"data","catalogue","pages.json"),"utf8"));
  const all=new Map();
  for(const page of pages){if(!/^\/(en|ar)\//.test(page.path||""))continue;for(const c of find([page.components,page.cmsInformation])){const f=shape(page,c);const key=`${f.lang}:${f.id}`;if(!all.has(key)&&f.fields.length)all.set(key,f);}}
  cache=[...all.values(),...TELESALES];
 }
 return lang?cache.filter(f=>f.lang===(lang==="ar"?"ar":"en")):cache;
}
/* The chat's own general lead form: any query where the customer needs more help or an offer → Telesales. */
const TELESALES=["en","ar"].map(lang=>{const ar=lang==="ar";return {id:"telesales",lang,page:`/${lang}/AK-home3`,title:ar?"تواصل مع فريق المبيعات":"Talk to our telesales team",label:ar?"فريق المبيعات الهاتفية":"Telesales team",campaign:"ak-home3-chat",team:"Telesales",button:ar?"إرسال":"Submit",description:"",otp:false,generic:true,
 fields:[{id:"name",label:ar?"الاسم الكامل":"Full name",kind:"text",role:"name",required:true,placeholder:ar?"أدخل اسمك":"Enter your full name",message:ar?"يرجى إدخال الاسم":"Please enter your name",options:[]},
  {id:"mobile",label:ar?"رقم التواصل":"Contact number",kind:"tel",role:"mobile",required:true,placeholder:"5XXX XXXX",message:ar?"يرجى إدخال رقم التواصل":"Please enter your contact number",options:[]},
  {id:"email",label:ar?"البريد الإلكتروني":"Email",kind:"email",role:"email",required:true,placeholder:"name@example.com",message:ar?"يرجى إدخال البريد الإلكتروني":"Please enter your email address",options:[]},
  {id:"comments",label:ar?"ملاحظات / متطلبات":"Comments / requirements",kind:"textarea",role:"answer",required:false,placeholder:ar?"أخبرنا بما تحتاجه":"Tell us what you need",message:"",options:[]}],
 success:{title:ar?"شكراً لك!":"Thank you!",text:ar?"استلمنا طلبك وسيتواصل معك فريق المبيعات الهاتفية قريباً بأفضل عرض مناسب لك.":"We've received your request. Our telesales team will contact you shortly with the best offer for you.",reference:true},
 failure:{title:ar?"عذراً!":"Sorry!",text:ar?"تعذر إرسال طلبك. حاول مرة أخرى.":"We couldn't send your request. Please try again."}};});
export const LEAD_STATUSES=["New","Contacted","Qualified","Converted","Closed"];
export function table(){db().exec("CREATE TABLE IF NOT EXISTS consultant_leads(id TEXT PRIMARY KEY,requestId TEXT NOT NULL UNIQUE,formId TEXT NOT NULL,lang TEXT NOT NULL,page TEXT NOT NULL,campaign TEXT NOT NULL,team TEXT NOT NULL,name TEXT NOT NULL,mobile TEXT NOT NULL,email TEXT NOT NULL,civilId TEXT NOT NULL,civilLast4 TEXT NOT NULL,answers TEXT NOT NULL,sessionId TEXT NOT NULL,status TEXT NOT NULL,createdAt TEXT NOT NULL)");return db();}
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/* Validate against the form definition (the browser is never trusted), then save once per requestId. */
export async function submitLead(body){
 const lang=body.lang==="ar"?"ar":"en",form=(await leadForms(lang)).find(f=>f.id===String(body.formId||""));
 if(!form)throw fail(lang==="ar"?"هذا النموذج غير متاح.":"This form isn't available.",404);
 const requestId=String(body.requestId||"");if(!/^[A-Za-z0-9_-]{16,128}$/.test(requestId))throw fail("Please reload the form and try again.");
 const values=body.values&&typeof body.values==="object"?body.values:{},errors={},clean={};
 for(const f of form.fields){
  let v=text(values[f.id],f.kind==="textarea"?1000:200).trim();
  if(f.kind==="tel")v=v.replace(/\D/g,"").replace(/^(?:00)?965(?=\d{8}$)/,"");
  if(f.kind==="civil")v=v.replace(/\D/g,"");
  if(!v){if(f.required)errors[f.id]=f.message||(lang==="ar"?"هذا الحقل مطلوب":"This field is required");continue;}
  if(f.role==="name"&&v.length<2)errors[f.id]=f.message||"Please enter your name";
  if(f.kind==="tel"&&!/^[4569]\d{7}$/.test(v))errors[f.id]=lang==="ar"?"أدخل رقم كويتي من 8 أرقام":"Enter an 8-digit Kuwait mobile number";
  if(f.kind==="email"&&!EMAIL.test(v))errors[f.id]=lang==="ar"?"أدخل بريداً إلكترونياً صحيحاً":"Enter a valid email address";
  if(f.kind==="civil"&&!civilIdValid(v))errors[f.id]=lang==="ar"?"أدخل رقماً مدنياً صحيحاً من 12 رقماً":"Enter a valid 12-digit Civil ID";
  if(f.kind==="select"&&!f.options.includes(v))errors[f.id]=f.message||(lang==="ar"?"اختر من القائمة":"Choose an option from the list");
  clean[f.id]=v;
 }
 if(Object.keys(errors).length)throw Object.assign(fail(lang==="ar"?"يرجى مراجعة الحقول المظللة.":"Please check the highlighted fields."),{fields:errors});
 const pick=role=>form.fields.find(f=>f.role===role&&clean[f.id])?.id;
 const answers=form.fields.filter(f=>f.role==="answer"&&clean[f.id]).map(f=>({label:f.label,value:clean[f.id]}));
 const civil=clean[pick("civilId")]||"";
 return transaction(()=>{
  const t=table(),existing=t.prepare("SELECT id,formId FROM consultant_leads WHERE requestId=?").get(requestId);
  if(existing)return {reference:existing.id,form:form.id,success:form.success,duplicate:true};
  const year=String(new Date().getFullYear()),n=t.prepare("SELECT count(*) AS n FROM consultant_leads WHERE id LIKE ?").get(`LEAD-${year}-%`).n+1;
  const id=`LEAD-${year}-${String(n).padStart(6,"0")}`;
  t.prepare("INSERT INTO consultant_leads VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,requestId,form.id,lang,form.page,text(form.campaign,80),text(form.team,80),
   text(clean[pick("name")]||"",120),clean[pick("mobile")]||"",text(clean[pick("email")]||"",160),civil?seal(civil):"",civil.slice(-4),JSON.stringify(answers),hash(text(body.sessionId,128)||randomUUID()),"New",new Date().toISOString());
  if(body.sessionId)linkLead(hash(text(body.sessionId,128)),id,form.id);
  return {reference:id,form:form.id,success:form.success};
 });
}
/* Admin view: counts per form and the latest leads with masked contact details (no Civil ID). */
export function leadsDashboard(from){
 const t=table();
 const byForm=t.prepare("SELECT formId,lang,count(*) AS n,max(createdAt) AS last FROM consultant_leads WHERE createdAt>=? GROUP BY formId,lang ORDER BY n DESC").all(from);
 const recent=t.prepare("SELECT id,formId,lang,campaign,team,name,mobile,email,civilLast4,answers,status,createdAt FROM consultant_leads WHERE createdAt>=? ORDER BY createdAt DESC LIMIT 50").all(from).map(r=>({...r,mobile:r.mobile?`${r.mobile.slice(0,2)}•• ••${r.mobile.slice(-2)}`:"",email:r.email?r.email.replace(/^(.).*(@.*)$/,"$1•••$2"):"",answers:JSON.parse(r.answers),createdAtKuwait:kuwaitTime(r.createdAt)}));
 const open=t.prepare("SELECT count(*) AS n FROM consultant_leads WHERE status='New'").get().n;
 return {total:byForm.reduce((s,r)=>s+r.n,0),open,byForm,recent,statuses:LEAD_STATUSES};
}

/* Telesales / sales team updates a lead's status (support or admin session; audited). */
export function updateLead(id,body,actor){
 if(!/^LEAD-\d{4}-\d{6}$/.test(String(id)))throw fail("Lead not found.",404);
 const status=String(body.status||"");if(!LEAD_STATUSES.includes(status))throw fail("Choose a valid status.");
 const r=table().prepare("UPDATE consultant_leads SET status=? WHERE id=?").run(status,id);if(!r.changes)throw fail("Lead not found.",404);
 db().prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor.id,"lead_status",null,`${id} → ${status}`,new Date().toISOString());
 return {id,status};
}

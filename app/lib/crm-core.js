import {randomBytes,scryptSync,timingSafeEqual} from "node:crypto";
import {cleanText as text,cookieToken as supportCookie,fail,hashValue as hash,storeDb as db,supportSession} from "./support-store.js";

/*
 AK-home3 CRM core: agent accounts, sessions, presence, permissions, settings. AK-home3 only.
 - Agents live in `crm_agents` (own table, own cookie). They do NOT touch the shared /admin/ai users.
 - Existing stc AI support users (admin / support) can still sign in to the CRM: admin → admin, support → manager.
 - Passwords: scrypt + salt, constant-time compare. Agent passwords accept 5+ characters by request of the product
   owner for this local copy; the shared support login keeps its 14-character rule. ponytail: raise AGENT_MIN_PASSWORD
   (and add lockout / MFA) before this is exposed beyond a local machine.
*/
export const AGENT_MIN_PASSWORD=5;
export const DEPARTMENTS=["Sales","Customer Support","Technical Support"];
export const ROLES={admin:"Administrator",manager:"Manager",sales:"Telesales agent",support:"Customer support agent",technical:"Technical support agent"};
const DEPT_OF={sales:"Sales",support:"Customer Support",technical:"Technical Support"};
export const AGENT_STATUSES=["online","busy","away","offline"];
export const AGENT_COOKIE="ak_crm_session";
const SESSION_MS=8*3600*1000;
export const DEFAULT_SETTINGS={unansweredThreshold:2,autoAssign:true,frustrationEscalate:true,salesAssign:true,agentIdleMin:10,firstResponseMin:5,resolutionMin:60,
 offerText:{en:"I couldn't resolve this for you yet. Would you like to chat with one of our team members?",ar:"لم أتمكن من حل هذا الأمر بعد. هل ترغب بالتحدث مع أحد موظفينا؟"},
 queueText:{en:"All our agents are busy right now. You're in the queue and someone will join as soon as possible. I'm still here to help meanwhile.",ar:"جميع موظفينا مشغولون حالياً. أنت في قائمة الانتظار وسينضم إليك أحدهم في أقرب وقت. أنا هنا لمساعدتك في الأثناء."}};

export function coreTables(){
 db().exec(`CREATE TABLE IF NOT EXISTS crm_agents(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE,displayName TEXT NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL,department TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,status TEXT NOT NULL DEFAULT 'offline',lastSeen TEXT NOT NULL DEFAULT '',createdAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS crm_agent_sessions(token TEXT PRIMARY KEY,agentId TEXT NOT NULL,expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS crm_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updatedAt TEXT NOT NULL,updatedBy TEXT NOT NULL);`);
 return db();
}
const pwHash=p=>{const salt=randomBytes(16).toString("hex");return `${salt}:${scryptSync(p,salt,64).toString("hex")}`;};
const pwOK=(p,stored)=>{const [salt,digest]=String(stored).split(":");if(!salt||!digest)return false;const e=Buffer.from(digest,"hex"),a=scryptSync(p,salt,64);return e.length===a.length&&timingSafeEqual(e,a);};
const DUMMY=pwHash(randomBytes(16).toString("hex"));
const audit=(actor,action,detail)=>db().prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor,action,null,detail,new Date().toISOString());

/* ---------- agents ---------- */
export function createAgent({name,password,role="sales",displayName,reset=false},by="system"){
 coreTables();
 const n=text(name,60);if(!/^[\p{L}\p{N}_.@-]{3,60}$/u.test(n))throw fail("Username: 3–60 letters, numbers or . _ @ -.");
 if(typeof password!=="string"||password.length<AGENT_MIN_PASSWORD||password.length>200)throw fail(`Password must be at least ${AGENT_MIN_PASSWORD} characters.`);
 if(!DEPT_OF[role]&&role!=="manager")throw fail("Choose a valid role.");
 const department=DEPT_OF[role]||"Sales",id=randomBytes(8).toString("hex"),old=db().prepare("SELECT id FROM crm_agents WHERE name=?").get(n);
 if(old&&!reset)throw fail("That username already exists.",409);
 if(old){db().prepare("UPDATE crm_agents SET password=?,role=?,department=?,displayName=?,active=1 WHERE id=?").run(pwHash(password),role,department,text(displayName||n,80),old.id);db().prepare("DELETE FROM crm_agent_sessions WHERE agentId=?").run(old.id);audit(by,"crm_agent",`reset ${n} (${role})`);return {id:old.id,name:n,role,department};}
 db().prepare("INSERT INTO crm_agents(id,name,displayName,password,role,department,createdAt) VALUES(?,?,?,?,?,?,?)").run(id,n,text(displayName||n,80),pwHash(password),role,department,new Date().toISOString());
 audit(by,"crm_agent",`created ${n} (${role})`);return {id,name:n,role,department};
}
export function updateAgent(id,body,by){
 coreTables();const a=db().prepare("SELECT * FROM crm_agents WHERE id=?").get(String(id));if(!a)throw fail("Agent not found.",404);
 if(body.active!==undefined){db().prepare("UPDATE crm_agents SET active=?,status=CASE WHEN ?=0 THEN 'offline' ELSE status END WHERE id=?").run(body.active?1:0,body.active?1:0,a.id);if(!body.active)db().prepare("DELETE FROM crm_agent_sessions WHERE agentId=?").run(a.id);audit(by,"crm_agent",`${a.name} ${body.active?"enabled":"disabled"}`);}
 if(body.role){if(!DEPT_OF[body.role]&&body.role!=="manager")throw fail("Choose a valid role.");db().prepare("UPDATE crm_agents SET role=?,department=? WHERE id=?").run(body.role,DEPT_OF[body.role]||"Sales",a.id);audit(by,"crm_agent",`${a.name} role → ${body.role}`);}
 if(body.password){if(String(body.password).length<AGENT_MIN_PASSWORD)throw fail(`Password must be at least ${AGENT_MIN_PASSWORD} characters.`);db().prepare("UPDATE crm_agents SET password=? WHERE id=?").run(pwHash(String(body.password)),a.id);db().prepare("DELETE FROM crm_agent_sessions WHERE agentId=?").run(a.id);audit(by,"crm_agent",`${a.name} password reset`);}
 return listAgents().find(x=>x.id===a.id);
}
const freshCut=()=>new Date(Date.now()-2*60000).toISOString();
export function listAgents(){
 coreTables();
 return db().prepare("SELECT id,name,displayName,role,department,active,status,lastSeen,createdAt FROM crm_agents ORDER BY department,name").all().map(a=>({...a,active:Boolean(a.active),roleLabel:ROLES[a.role],effectiveStatus:a.active&&a.lastSeen>=freshCut()?a.status:"offline",kind:"agent"}));
}
export function supportUsers(){return db().prepare("SELECT id,name,role FROM users WHERE active=1 ORDER BY name").all().map(u=>({id:u.id,name:u.name,displayName:u.name,role:u.role==="admin"?"admin":"manager",roleLabel:u.role==="admin"?ROLES.admin:ROLES.manager,department:"All",active:true,effectiveStatus:"online",kind:"support"}));}
export function loginAgent(name,password){
 coreTables();const a=db().prepare("SELECT * FROM crm_agents WHERE name=? AND active=1").get(text(name,60));
 if(!pwOK(String(password||"").slice(0,200),a?.password||DUMMY)||!a)throw fail("Invalid username or password.",401);
 const token=randomBytes(32).toString("hex");db().prepare("DELETE FROM crm_agent_sessions WHERE expires<?").run(Date.now());
 db().prepare("INSERT INTO crm_agent_sessions VALUES(?,?,?)").run(hash(token),a.id,Date.now()+SESSION_MS);
 db().prepare("UPDATE crm_agents SET status='online',lastSeen=? WHERE id=?").run(new Date().toISOString(),a.id);audit(a.name,"Sign in","CRM agent");
 return {token,user:actorOf(a)};
}
export function logoutAgent(token){coreTables();const s=db().prepare("SELECT agentId FROM crm_agent_sessions WHERE token=?").get(hash(token||""));if(s)db().prepare("UPDATE crm_agents SET status='offline' WHERE id=?").run(s.agentId);db().prepare("DELETE FROM crm_agent_sessions WHERE token=?").run(hash(token||""));}
const actorOf=a=>({id:a.id,name:a.name,displayName:a.displayName||a.name,role:a.role,department:a.department,kind:"agent"});
export const agentCookie=(request,token,clear=false)=>`${AGENT_COOKIE}=${token}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${clear?0:SESSION_MS/1000}${new URL(request.url).protocol==="https:"?"; Secure":""}`;
export const agentToken=request=>request.headers.get("cookie")?.split(";").map(v=>v.trim()).find(v=>v.startsWith(AGENT_COOKIE+"="))?.slice(AGENT_COOKIE.length+1)||"";
function agentSession(token){
 if(!/^[a-f0-9]{64}$/.test(token||""))return null;coreTables();
 const a=db().prepare("SELECT a.* FROM crm_agent_sessions s JOIN crm_agents a ON a.id=s.agentId WHERE s.token=? AND s.expires>? AND a.active=1").get(hash(token),Date.now());
 return a?actorOf(a):null;
}
/* Who is calling the CRM: an agent (own cookie) or an existing stc AI support user (admin → admin, support → manager). */
export function crmActor(request){
 const a=agentSession(agentToken(request));if(a)return a;
 const u=supportSession(supportCookie(request));
 return u?{id:u.id,name:u.name,displayName:u.name,role:u.role==="admin"?"admin":"manager",department:"All",kind:"support"}:null;
}
export function requireCrm(request){const a=crmActor(request);if(!a)throw fail("Sign in to the CRM.",401);return a;}
export const isManager=a=>a.role==="admin"||a.role==="manager";
export function requireManager(a){if(!isManager(a))throw fail("Only managers and administrators can do this.",403);return a;}
export function requireAdmin(a){if(a.role!=="admin")throw fail("Only administrators can do this.",403);return a;}
export function heartbeat(actor,status){
 if(actor.kind!=="agent")return;coreTables();
 const s=AGENT_STATUSES.includes(status)?status:null;
 db().prepare(`UPDATE crm_agents SET lastSeen=?${s?",status=?":""} WHERE id=?`).run(...[new Date().toISOString(),...(s?[s]:[]),actor.id]);
}
/* Staff the chat can be routed to: online agents of the department with the fewest open chats. */
export function pickAgent(department){
 coreTables();const cut=freshCut();
 const rows=db().prepare(`SELECT a.name,a.displayName,(SELECT count(*) FROM crm_conversations c WHERE c.assignee=a.name AND c.status IN ('Waiting for agent','With agent','On hold') ) AS load FROM crm_agents a WHERE a.active=1 AND a.status='online' AND a.lastSeen>=? AND a.department=? ORDER BY load,a.name LIMIT 1`).get(cut,department);
 return rows?.name||"";
}
/* ---------- settings ---------- */
export function getSettings(){
 coreTables();const saved=Object.fromEntries(db().prepare("SELECT key,value FROM crm_settings").all().map(r=>[r.key,JSON.parse(r.value)]));
 return {...DEFAULT_SETTINGS,...saved};
}
export function updateSettings(body,actor){
 requireAdmin(actor);coreTables();const out={};
 const num=(k,min,max)=>{if(body[k]!==undefined){const v=Number(body[k]);if(!Number.isFinite(v)||v<min||v>max)throw fail(`${k} must be between ${min} and ${max}.`);out[k]=Math.round(v);}};
 num("unansweredThreshold",1,10);num("agentIdleMin",1,240);num("firstResponseMin",1,240);num("resolutionMin",1,2880);
 for(const k of ["autoAssign","frustrationEscalate","salesAssign"])if(body[k]!==undefined)out[k]=Boolean(body[k]);
 for(const k of ["offerText","queueText"])if(body[k]){const en=text(body[k].en,300),ar=text(body[k].ar,300);if(!en||!ar)throw fail("Provide the text in English and Arabic.");out[k]={en,ar};}
 if(!Object.keys(out).length)throw fail("Nothing to update.");
 const now=new Date().toISOString(),put=db().prepare("INSERT INTO crm_settings VALUES(?,?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updatedAt=excluded.updatedAt,updatedBy=excluded.updatedBy");
 for(const [k,v] of Object.entries(out))put.run(k,JSON.stringify(v),now,actor.name);
 audit(actor.name,"crm_settings",`Updated ${Object.keys(out).join(", ")}`);return getSettings();
}

// Private operational data is deliberately separate from the public AI catalogue.
// Adapted from the original AI app's SQLite, scrypt and hashed-session patterns.
import {DatabaseSync} from "node:sqlite";
import path from "node:path";
import {createCipheriv,createDecipheriv,createHash,randomBytes,randomUUID,scryptSync,timingSafeEqual} from "node:crypto";
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";

export const STATUSES=["Open","In Progress","Resolved","Closed"];
export const SESSION_COOKIE="ak_support_session";
const SESSION_MS=8*60*60*1000;
// This directory is provisioned at runtime; never bundle customer records or credentials.
export const privateDirectory=()=>process.env.AK_DATA_DIR?path.resolve(/*turbopackIgnore: true*/process.env.AK_DATA_DIR):path.join(process.cwd(),"private","ak");
const hash=value=>createHash("sha256").update(String(value)).digest("hex");
export function fail(message,status=400){return Object.assign(new Error(message),{status});}
export function kuwaitTime(value){return new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuwait",dateStyle:"medium",timeStyle:"medium"}).format(new Date(value))+" (Asia/Kuwait)";}

function db(){
 const file=path.join(privateDirectory(),"support.sqlite");
 const stores=globalThis.__akSupportStores ||=new Map();
 if(stores.has(file))return stores.get(file);
 mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
 const store=new DatabaseSync(file);
 store.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE,password TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('admin','support')),active INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,userId TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS counters(year TEXT PRIMARY KEY,value INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS tickets(id TEXT PRIMARY KEY,requestId TEXT NOT NULL UNIQUE,payloadHash TEXT NOT NULL,name TEXT NOT NULL,mobile TEXT NOT NULL,email TEXT NOT NULL,query TEXT NOT NULL,comments TEXT NOT NULL,history TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL,status TEXT NOT NULL,assignee TEXT REFERENCES users(id));
 CREATE INDEX IF NOT EXISTS tickets_created ON tickets(createdAt);
 CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,sessionId TEXT NOT NULL,channel TEXT NOT NULL,query TEXT NOT NULL,lang TEXT NOT NULL,createdAt TEXT NOT NULL,outcome TEXT NOT NULL,kind TEXT NOT NULL,sourceCount INTEGER NOT NULL,latencyMs INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS events_created ON events(createdAt);
 CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,messageId TEXT NOT NULL,sessionId TEXT NOT NULL,rating TEXT NOT NULL,query TEXT NOT NULL,comment TEXT NOT NULL,createdAt TEXT NOT NULL,UNIQUE(messageId,sessionId));
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor TEXT NOT NULL,action TEXT NOT NULL,ticketId TEXT,detail TEXT NOT NULL,createdAt TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS stock_alerts(id TEXT PRIMARY KEY,requestId TEXT NOT NULL UNIQUE,payloadHash TEXT NOT NULL,name TEXT NOT NULL,mobile TEXT NOT NULL,email TEXT NOT NULL,civilId TEXT NOT NULL,civilLast4 TEXT NOT NULL,route TEXT NOT NULL,device TEXT NOT NULL,capacity TEXT NOT NULL,colour TEXT NOT NULL,status TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS stock_alerts_created ON stock_alerts(createdAt);
 CREATE INDEX IF NOT EXISTS stock_alerts_variant ON stock_alerts(route,capacity,colour,status);
 CREATE TABLE IF NOT EXISTS customer_sessions(token TEXT PRIMARY KEY,kind TEXT NOT NULL,mobile TEXT NOT NULL,name TEXT NOT NULL,preferred TEXT NOT NULL,civilLast4 TEXT NOT NULL,email TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS otp_requests(mobile TEXT PRIMARY KEY,attempts INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS civil_auth(id TEXT PRIMARY KEY,civilId TEXT NOT NULL,civilLast4 TEXT NOT NULL,name TEXT NOT NULL,mobile TEXT NOT NULL,email TEXT NOT NULL,status TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,requestId TEXT NOT NULL UNIQUE,session TEXT NOT NULL,mobile TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL,payload TEXT NOT NULL,amountDue REAL NOT NULL,monthly REAL NOT NULL,status TEXT NOT NULL,payment TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL,paidAt TEXT);
 CREATE INDEX IF NOT EXISTS orders_mobile ON orders(mobile);`);
 stores.set(file,store);return store;
}
export function closeSupportStore(){for(const store of globalThis.__akSupportStores?.values()||[])store.close();globalThis.__akSupportStores=new Map();}
function transaction(fn){const store=db();store.exec("BEGIN IMMEDIATE");try{const result=fn(store);store.exec("COMMIT");return result;}catch(error){store.exec("ROLLBACK");throw error;}}
const text=(value,max)=>typeof value==="string"?value.trim().slice(0,max):"";
export function cleanHistory(value){return Array.isArray(value)?value.slice(-12).filter(item=>item&&["user","assistant"].includes(item.role)).map(item=>({role:item.role,text:text(item.text||item.content,1200),sourceIds:Array.isArray(item.sourceIds)?item.sourceIds.filter(id=>typeof id==="string"&&id.length<=240&&/^(?:page:\/(?:en|ar)\/|plan:|device:|voucher:|partner:|ai:(?:en|ar):(?:devices|vouchers):|qitaf:(?:en|ar):)[^\s<>\x00-\x1f]+$/u.test(id)).slice(0,12):[]})).filter(item=>item.text):[];}
export function validateSupport(body){
 const name=text(body.name,101),mobile=text(body.mobile,26).replace(/[\s()-]/g,""),email=text(body.email,255),query=text(body.query,2001),comments=text(body.comments,3001),requestId=text(body.requestId,129);
 if(name.length<2||name.length>100||/[<>\x00-\x1f]/.test(name))throw fail("Enter your full name (2–100 characters).");
 if(!/^\+?\d{8,15}$/.test(mobile))throw fail("Enter a valid contact number (8–15 digits).");
 if(email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254))throw fail("Enter a valid email address, or leave it blank.");
 if(query.length<3||query.length>2000)throw fail("Enter your query (3–2,000 characters).");
 if(comments.length>3000)throw fail("Additional information must be 3,000 characters or fewer.");
 if(!/^[A-Za-z0-9_-]{16,128}$/.test(requestId))throw fail("A valid request reference is required. Please retry from the support form.");
 return {name,mobile,email,query,comments,requestId,history:cleanHistory(body.history)};
}
const receipt=row=>({id:row.id,status:row.status,createdAt:row.createdAt,createdAtKuwait:kuwaitTime(row.createdAt)});
export function createSupportTicket(body,{receiptOwner}={}){
 const value=validateSupport(body),payloadHash=hash(JSON.stringify(value));
 return transaction(store=>{
  const existing=store.prepare("SELECT id,status,createdAt,payloadHash FROM tickets WHERE requestId=?").get(value.requestId);
  if(existing){if(existing.payloadHash!==payloadHash)throw fail("This request reference was already used. Start a new request for changed information.",409);return {ticket:receipt(existing),replayed:true};}
  const at=new Date().toISOString(),year=new Intl.DateTimeFormat("en",{timeZone:"Asia/Kuwait",year:"numeric"}).format(new Date(at));
  store.prepare("INSERT INTO counters(year,value) VALUES(?,1) ON CONFLICT(year) DO UPDATE SET value=value+1").run(year);
  const serial=store.prepare("SELECT value FROM counters WHERE year=?").get(year).value,id=`AK-${year}-${String(serial).padStart(6,"0")}`;
  store.prepare("INSERT INTO tickets(id,requestId,payloadHash,name,mobile,email,query,comments,history,createdAt,updatedAt,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(id,value.requestId,payloadHash,value.name,value.mobile,value.email,value.query,value.comments,JSON.stringify(value.history),at,at,"Open");
  if(receiptOwner){
   store.exec("CREATE TABLE IF NOT EXISTS ticket_receipts(ticketId TEXT PRIMARY KEY,owner TEXT NOT NULL,createdAt INTEGER NOT NULL)");
   store.prepare("INSERT INTO ticket_receipts(ticketId,owner,createdAt) VALUES(?,?,?)").run(id,receiptOwner,Date.now());
  }
  return {ticket:receipt({id,status:"Open",createdAt:at}),replayed:false};
 });
}
function passwordHash(password){const salt=randomBytes(16).toString("hex");return `${salt}:${scryptSync(password,salt,64).toString("hex")}`;}
const dummyPassword=passwordHash(randomBytes(32).toString("hex"));
function passwordOK(password,stored){const [salt,digest]=stored.split(":");const expected=Buffer.from(digest,"hex");const actual=scryptSync(password,salt,64);return expected.length===actual.length&&timingSafeEqual(expected,actual);}
export function configureSupportUser({name,password,role="admin",reset=false}){
 if(!/^[\p{L}\p{N}_.@ -]{3,80}$/u.test(name||""))throw fail("Choose a username of 3–80 letters, numbers or . _ @ -.");
 if(typeof password!=="string"||password.length<14||password.length>200)throw fail("Use a password of 14–200 characters.");
 if(!["admin","support"].includes(role))throw fail("Role must be admin or support.");
 return transaction(store=>{const existing=store.prepare("SELECT id FROM users WHERE name=?").get(name);if(existing&&!reset)throw fail("User already exists. Pass --reset to replace their password.",409);
  const id=existing?.id||randomUUID();
  store.prepare("INSERT INTO users(id,name,password,role) VALUES(?,?,?,?) ON CONFLICT(name) DO UPDATE SET password=excluded.password,role=excluded.role,active=1").run(id,name,passwordHash(password),role);
  store.prepare("DELETE FROM sessions WHERE userId=?").run(id);
  store.prepare("INSERT INTO audit(actor,action,detail,createdAt) VALUES(?,?,?,?)").run("local administrator",existing?"Reset support access":"Create support access",`${name} (${role})`,new Date().toISOString());
  return {id,name,role};
 });
}
export function supportConfigured(){return Boolean(db().prepare("SELECT id FROM users WHERE active=1 LIMIT 1").get());}
const publicUser=user=>({id:user.id,name:user.name,role:user.role});
export function loginSupport(name,password){
 const user=db().prepare("SELECT * FROM users WHERE name=? AND active=1").get(text(name,80));
 const valid=typeof password==="string"&&password.length<=200&&passwordOK(password,user?.password||dummyPassword);
 if(!valid||!user)throw fail("Invalid username or password.",401);
 const token=randomBytes(32).toString("hex"),expires=Date.now()+SESSION_MS;
 db().prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
 db().prepare("INSERT INTO sessions(token,userId,expires) VALUES(?,?,?)").run(hash(token),user.id,expires);
 db().prepare("INSERT INTO audit(actor,action,detail,createdAt) VALUES(?,?,?,?)").run(user.name,"Sign in","Support dashboard",new Date().toISOString());
 return {token,user:publicUser(user),expires};
}
export function cookieToken(request){return request.headers.get("cookie")?.split(";").map(value=>value.trim()).find(value=>value.startsWith(SESSION_COOKIE+"="))?.slice(SESSION_COOKIE.length+1)||"";}
export function supportSession(token){if(!/^[a-f0-9]{64}$/.test(token||""))return null;const user=db().prepare("SELECT u.id,u.name,u.role FROM users u JOIN sessions s ON s.userId=u.id WHERE s.token=? AND s.expires>? AND u.active=1").get(hash(token),Date.now());return user?publicUser(user):null;}
export function requireSupport(request){const user=supportSession(cookieToken(request));if(!user)throw fail("Sign in to the authorized support dashboard.",401);return user;}
export function logoutSupport(token){db().prepare("DELETE FROM sessions WHERE token=?").run(hash(token||""));}
function requestOrigin(request){
 const url=new URL(request.url),host=request.headers.get("host")||url.host;
 const protocol=process.env.AK_TRUST_PROXY==="1"&&request.headers.get("x-forwarded-proto")==="https"?"https:":url.protocol;
 // Next can normalize the internal request URL to localhost. The browser's
 // Origin must match the actual HTTP Host, never an untrusted forwarded host.
 if(!/^[A-Za-z0-9.\[\]:-]+$/.test(host))throw fail("Invalid request host.",403);
 return new URL(`${protocol}//${host}`).origin;
}
export function sessionCookie(token,request,clear=false){return `${SESSION_COOKIE}=${token}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${clear?0:SESSION_MS/1000}${requestOrigin(request).startsWith("https:")?"; Secure":""}`;}

// Do not persist contact details accidentally typed into analytics queries.
export function redactQuery(value){return text(value,2000).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[email]").replace(/\+?\d[\d ()-]{6,}\d/g,"[number]").replace(/\b(?:sk-|Bearer\s+)[A-Za-z0-9_-]{12,}/gi,"[secret]");}
export function recordAiEvent({id=randomUUID(),sessionId,channel,query,lang,result,latencyMs,failed=false}){
 const outcome=failed?"failed":result?.noAnswer?"unresolved":result?.restricted||result?.layout==="restricted"?"restricted":result?.clarification||result?.layout==="clarification"?"clarification":"answered";
 const sources=result?.sources||[],kind=result?.intent?.type||result?.intent||sources[0]?.kind||"general";
 db().prepare("INSERT INTO events(id,sessionId,channel,query,lang,createdAt,outcome,kind,sourceCount,latencyMs) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id,hash(text(sessionId,128)||id),channel==="chat"?"chat":"search",redactQuery(query),lang==="ar"?"ar":"en",new Date().toISOString(),outcome,typeof kind==="string"?kind.slice(0,80):"general",sources.length,Math.max(0,Math.round(latencyMs||0)));
 return id;
}
export function saveAiFeedback(body){
 const messageId=text(body.messageId,129),sessionId=text(body.sessionId,129),rating=String(body.rating),comment=text(body.comment,2001);
 if(!/^[A-Za-z0-9_-]{8,128}$/.test(messageId)||!/^[A-Za-z0-9_-]{8,128}$/.test(sessionId))throw fail("A valid conversation and answer reference are required.");
 if(!["up","down","1","2","3","4","5"].includes(rating))throw fail("Choose an answer rating.");
 if(comment.length>2000)throw fail("Feedback must be 2,000 characters or fewer.");
 const sessionHash=hash(sessionId);
 const event=db().prepare("SELECT id FROM events WHERE id=? AND sessionId=?").get(messageId,sessionHash);
 if(!event)throw fail("Feedback must belong to an answer in your conversation.",404);
 db().prepare("INSERT INTO feedback(id,messageId,sessionId,rating,query,comment,createdAt) VALUES(?,?,?,?,?,?,?) ON CONFLICT(messageId,sessionId) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,createdAt=excluded.createdAt").run(randomUUID(),messageId,sessionHash,rating,redactQuery(body.query),redactQuery(comment),new Date().toISOString());
 return {ok:true};
}
export function rateLimit(request,scope,max=60,windowMs=60000){
 // ponytail: a shared bucket when no trusted proxy is configured; use a verified
 // edge limiter and AK_TRUST_PROXY=1 only behind a proxy that replaces this header.
 const address=process.env.AK_TRUST_PROXY==="1"?(request.headers.get("x-forwarded-for")||"shared").split(",")[0].trim():"shared";
 const key=hash(`${scope}:${address}`),now=Date.now();
 const row=db().prepare("INSERT INTO limits(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count,expires").get(key,now+windowMs,now,now);
 db().prepare("DELETE FROM limits WHERE expires<?").run(now-windowMs);
 if(row.count>max)throw Object.assign(fail("Too many requests. Please try again shortly.",429),{retryAfter:Math.max(1,Math.ceil((row.expires-now)/1000))});
}
export function assertSameOrigin(request){
 const origin=request.headers.get("origin");let valid=false;
 try{valid=Boolean(origin)&&new URL(origin).origin===requestOrigin(request);}catch{}
 if(!valid)throw fail("A same-origin request is required.",403);
 const site=request.headers.get("sec-fetch-site");if(site&&!["same-origin","none"].includes(site))throw fail("Cross-site requests are not allowed.",403);
}
export async function readJson(request,maxBytes=32768){
 assertSameOrigin(request);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get("content-type")||""))throw fail("Send JSON content.",415);
 if(Number(request.headers.get("content-length"))>maxBytes)throw fail("The request is too large.",413);
 const reader=request.body?.getReader();if(!reader)throw fail("A JSON request body is required.");
 let length=0;const chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>maxBytes){await reader.cancel();throw fail("The request is too large.",413);}chunks.push(value);}
 try{const body=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!body||Array.isArray(body)||typeof body!=="object")throw Error();return body;}catch{throw fail("Enter a valid JSON object.");}
}
export function jsonResponse(body,status=200,headers={}){return Response.json(body,{status,headers:{"Cache-Control":"no-store, private","X-Content-Type-Options":"nosniff",...headers}});}
export function apiError(error){const status=Number.isInteger(error?.status)?error.status:500;return jsonResponse({error:status<500?error.message:"The request could not be saved or completed. Please retry."},status,error?.retryAfter?{"Retry-After":String(error.retryAfter)}:{});}

export function supportDashboard({status="",search="",assignee="",page=1}={}){
 const clauses=[],values=[];if(STATUSES.includes(status)){clauses.push("t.status=?");values.push(status);}if(assignee){clauses.push(assignee==="unassigned"?"t.assignee IS NULL":"t.assignee=?");if(assignee!=="unassigned")values.push(assignee);}
 if(search){clauses.push("(t.id LIKE ? OR t.name LIKE ? OR t.mobile LIKE ? OR t.query LIKE ?)");for(let i=0;i<4;i++)values.push(`%${text(search,150).replace(/[\\%_]/g," ")}%`);}
 const where=clauses.length?"WHERE "+clauses.join(" AND "):"",currentPage=Math.max(1,Math.min(10000,Number(page)||1));
 const total=db().prepare(`SELECT count(*) AS count FROM tickets t ${where}`).get(...values).count;
 const tickets=db().prepare(`SELECT t.id,t.name,t.mobile,t.email,t.query,t.comments,t.history,t.createdAt,t.updatedAt,t.status,t.assignee,u.name AS assigneeName FROM tickets t LEFT JOIN users u ON u.id=t.assignee ${where} ORDER BY t.createdAt DESC LIMIT 30 OFFSET ?`).all(...values,(currentPage-1)*30).map(row=>({...row,history:JSON.parse(row.history),createdAtKuwait:kuwaitTime(row.createdAt)}));
 const totals=db().prepare("SELECT count(*) AS requests,sum(CASE WHEN channel='search' THEN 1 ELSE 0 END) AS searches,count(DISTINCT CASE WHEN channel='chat' THEN sessionId END) AS conversations,sum(CASE WHEN outcome='unresolved' THEN 1 ELSE 0 END) AS unresolved,sum(CASE WHEN outcome='failed' THEN 1 ELSE 0 END) AS failed,min(createdAt) AS since,avg(latencyMs) AS averageLatencyMs FROM events").get();
 const ticketStats=db().prepare("SELECT count(*) AS tickets,sum(CASE WHEN status='Open' THEN 1 ELSE 0 END) AS openTickets FROM tickets").get();
 const feedback=db().prepare("SELECT count(*) AS total,sum(CASE WHEN rating IN ('up','3','4','5') THEN 1 ELSE 0 END) AS positive FROM feedback").get();
 const topQueries=db().prepare("SELECT query,count(*) AS count FROM events GROUP BY query ORDER BY count DESC,max(createdAt) DESC LIMIT 12").all();
 const gaps=db().prepare("SELECT query,outcome,count(*) AS count,max(createdAt) AS lastSeen FROM events WHERE outcome IN ('unresolved','failed') GROUP BY query,outcome ORDER BY count DESC,lastSeen DESC LIMIT 20").all();
 const recentFeedback=db().prepare("SELECT f.messageId,f.rating,f.query,f.comment,f.createdAt FROM feedback f ORDER BY f.createdAt DESC LIMIT 20").all();
 const agents=db().prepare("SELECT id,name,role FROM users WHERE active=1 ORDER BY name").all();
 return {tickets,total,page:currentPage,pageSize:30,agents,statuses:STATUSES,metrics:{...totals,...ticketStats,feedback},topQueries,gaps,recentFeedback};
}
export function updateSupportTicket(id,body,actor){
 if(!/^AK-\d{4}-\d{6,}$/.test(id||""))throw fail("Invalid ticket reference.");
 if(!STATUSES.includes(body.status))throw fail("Choose a valid ticket status.");
 const assignee=body.assignee||null;if(assignee&&!db().prepare("SELECT id FROM users WHERE id=? AND active=1").get(assignee))throw fail("Assign this request to an authorized support agent.");
 return transaction(store=>{const previous=store.prepare("SELECT id,status,assignee FROM tickets WHERE id=?").get(id);if(!previous)throw fail("Ticket not found.",404);
  store.prepare("UPDATE tickets SET status=?,assignee=?,updatedAt=? WHERE id=?").run(body.status,assignee,new Date().toISOString(),id);
  store.prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor.name,"Update support request",id,JSON.stringify({before:{status:previous.status,assignee:previous.assignee},after:{status:body.status,assignee}}),new Date().toISOString());return {ok:true};
 });
}


/* ---------- Out-of-stock "notify me" requests ----------
 Civil ID numbers are encrypted at rest (AES-256-GCM). The key comes from AK_PII_KEY (32 bytes, base64) or is
 generated once into private/ak/pii.key (owner-only). Staff see only the last 4 digits; an admin can reveal the
 full number, and every reveal is audited. Nothing here sends SMS/email: staff contact customers from the dashboard. */
export const ALERT_STATUSES=["Registered","Back in stock","Notified","Closed"];
function piiKey(){
 if(process.env.AK_PII_KEY){const key=Buffer.from(process.env.AK_PII_KEY,"base64");if(key.length!==32)throw fail("AK_PII_KEY must be 32 bytes, base64 encoded.",500);return key;}
 const file=path.join(privateDirectory(),"pii.key");
 if(!existsSync(file)){mkdirSync(path.dirname(file),{recursive:true,mode:0o700});writeFileSync(file,randomBytes(32).toString("base64"),{mode:0o600,flag:"wx"});}
 return Buffer.from(readFileSync(file,"utf8").trim(),"base64");
}
function seal(value){const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",piiKey(),iv);const data=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);return ["v1",iv,cipher.getAuthTag(),data].map(x=>typeof x==="string"?x:x.toString("base64")).join(":");}
function unseal(value){const [v,iv,tag,data]=String(value).split(":");if(v!=="v1")throw fail("Unsupported protected value.",500);const decipher=createDecipheriv("aes-256-gcm",piiKey(),Buffer.from(iv,"base64"));decipher.setAuthTag(Buffer.from(tag,"base64"));return Buffer.concat([decipher.update(Buffer.from(data,"base64")),decipher.final()]).toString("utf8");}
export {civilIdValid} from "./civil-id.js";
import {civilIdValid} from "./civil-id.js";
const kuwaitMobile=v=>{const d=String(v||"").replace(/\D/g,"").replace(/^965(?=\d{8}$)/,"");return /^[4569]\d{7}$/.test(d)?d:"";};
export function validateStockAlert(body,variant){
 const name=text(body.name,101),mobile=kuwaitMobile(body.mobile),email=text(body.email,255),civilId=String(body.civilId||"").replace(/\s/g,""),requestId=text(body.requestId,129);
 if(name.length<4||name.split(/\s+/).length<2||name.length>100||/[<>\x00-\x1f]/.test(name))throw fail("Enter your full name (first and last name).");
 if(!mobile)throw fail("Enter an 8-digit Kuwait mobile number.");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)||email.length>254)throw fail("Enter a valid email address.");
 if(!civilIdValid(civilId))throw fail("Enter a valid 12-digit Civil ID number.");
 if(body.consent!==true)throw fail("Please agree to be contacted about this device.");
 if(!/^[A-Za-z0-9_-]{16,128}$/.test(requestId))throw fail("A valid request reference is required. Please retry from the form.");
 if(!variant)throw fail("Choose a device, storage and colour from the catalogue.");
 return {name,mobile:`+965${mobile}`,email,civilId,requestId,route:variant.device.route,device:variant.device.title,capacity:variant.capacity.label,colour:variant.colour.name};
}
const alertReceipt=row=>({id:row.id,status:row.status,device:row.device,capacity:row.capacity,colour:row.colour,createdAt:row.createdAt,createdAtKuwait:kuwaitTime(row.createdAt)});
const alertEvent=(store,actor,id,detail)=>store.prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor,"Stock alert",id,JSON.stringify(detail),new Date().toISOString());
export function createStockAlert(body,variant){
 const value=validateStockAlert(body,variant),{civilId,...rest}=value,payloadHash=hash(JSON.stringify(value));
 return transaction(store=>{
  const existing=store.prepare("SELECT * FROM stock_alerts WHERE requestId=?").get(value.requestId);
  if(existing){if(existing.payloadHash!==payloadHash)throw fail("This request reference was already used. Start a new request for changed information.",409);return {alert:alertReceipt(existing),replayed:true};}
  // already waiting for the same device, storage and colour on this number: give back the same reference
  const open=store.prepare("SELECT * FROM stock_alerts WHERE mobile=? AND route=? AND capacity=? AND colour=? AND status IN ('Registered','Back in stock') ORDER BY createdAt DESC LIMIT 1").get(value.mobile,value.route,value.capacity,value.colour);
  if(open)return {alert:alertReceipt(open),replayed:true,duplicate:true};
  const at=new Date().toISOString(),year=new Intl.DateTimeFormat("en",{timeZone:"Asia/Kuwait",year:"numeric"}).format(new Date(at)),counter=`NM-${year}`;
  store.prepare("INSERT INTO counters(year,value) VALUES(?,1) ON CONFLICT(year) DO UPDATE SET value=value+1").run(counter);
  const id=`NM-${year}-${String(store.prepare("SELECT value FROM counters WHERE year=?").get(counter).value).padStart(6,"0")}`;
  store.prepare("INSERT INTO stock_alerts(id,requestId,payloadHash,name,mobile,email,civilId,civilLast4,route,device,capacity,colour,status,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
   .run(id,rest.requestId,payloadHash,rest.name,rest.mobile,rest.email,seal(civilId),civilId.slice(-4),rest.route,rest.device,rest.capacity,rest.colour,"Registered",at,at);
  alertEvent(store,"customer",id,{status:"Registered"});
  return {alert:alertReceipt({id,status:"Registered",device:rest.device,capacity:rest.capacity,colour:rest.colour,createdAt:at}),replayed:false};
 });
}
/* Move waiting requests to "Back in stock" when the captured stock shows the colour/storage available again. */
export function syncStockAlerts(isBuyable){
 const waiting=db().prepare("SELECT id,route,capacity,colour FROM stock_alerts WHERE status='Registered'").all(),changed=[];
 for(const row of waiting)if(isBuyable(row))changed.push(row.id);
 if(changed.length)transaction(store=>{const at=new Date().toISOString();for(const id of changed){store.prepare("UPDATE stock_alerts SET status='Back in stock',updatedAt=? WHERE id=? AND status='Registered'").run(at,id);alertEvent(store,"stock check",id,{status:"Back in stock"});}});
 return changed.length;
}
const alertHistory=id=>db().prepare("SELECT detail,createdAt FROM audit WHERE action='Stock alert' AND ticketId=? ORDER BY id").all(id).map(r=>{let d={};try{d=JSON.parse(r.detail);}catch{}return d.status?{status:d.status,at:r.createdAt,atKuwait:kuwaitTime(r.createdAt)}:null;}).filter(Boolean);
/* Public status check: needs the reference AND the registered mobile number; returns no personal details. */
export function stockAlertStatus(body){
 const id=text(body.reference,40).toUpperCase(),mobile=kuwaitMobile(body.mobile);
 if(!/^NM-\d{4}-\d{6,}$/.test(id)||!mobile)throw fail("Enter your reference (for example NM-2026-000001) and the mobile number you registered with.");
 const row=db().prepare("SELECT * FROM stock_alerts WHERE id=? AND mobile=?").get(id,`+965${mobile}`);
 if(!row)throw fail("We couldn't find a request with that reference and mobile number.",404);
 return {...alertReceipt(row),updatedAt:row.updatedAt,updatedAtKuwait:kuwaitTime(row.updatedAt),history:alertHistory(id)};
}
export function stockAlertsDashboard({status="",search=""}={}){
 const clauses=[],values=[];if(ALERT_STATUSES.includes(status)){clauses.push("status=?");values.push(status);}
 if(search){clauses.push("(id LIKE ? OR name LIKE ? OR mobile LIKE ? OR device LIKE ?)");for(let i=0;i<4;i++)values.push(`%${text(search,150).replace(/[\\%_]/g," ")}%`);}
 const where=clauses.length?"WHERE "+clauses.join(" AND "):"";
 const alerts=db().prepare(`SELECT id,name,mobile,email,civilLast4,route,device,capacity,colour,status,createdAt,updatedAt FROM stock_alerts ${where} ORDER BY createdAt DESC LIMIT 200`).all(...values).map(r=>({...r,civilMasked:`•••• •••• ${r.civilLast4}`}));
 const counts=Object.fromEntries(db().prepare("SELECT status,count(*) AS n FROM stock_alerts GROUP BY status").all().map(r=>[r.status,r.n]));
 return {alerts,counts,statuses:ALERT_STATUSES};
}
export function updateStockAlert(id,body,actor){
 if(!/^NM-\d{4}-\d{6,}$/.test(id||""))throw fail("Invalid request reference.");
 if(!ALERT_STATUSES.includes(body.status))throw fail("Choose a valid status.");
 return transaction(store=>{const row=store.prepare("SELECT status FROM stock_alerts WHERE id=?").get(id);if(!row)throw fail("Request not found.",404);
  if(row.status!==body.status){store.prepare("UPDATE stock_alerts SET status=?,updatedAt=? WHERE id=?").run(body.status,new Date().toISOString(),id);alertEvent(store,actor.name,id,{status:body.status,from:row.status});}
  return {ok:true};});
}
export function revealCivilId(id,actor){
 if(actor.role!=="admin")throw fail("Only administrators can view full Civil ID numbers.",403);
 const row=db().prepare("SELECT civilId FROM stock_alerts WHERE id=?").get(text(id,40));if(!row)throw fail("Request not found.",404);
 db().prepare("INSERT INTO audit(actor,action,ticketId,detail,createdAt) VALUES(?,?,?,?,?)").run(actor.name,"Reveal Civil ID",id,"Full Civil ID viewed",new Date().toISOString());
 return {civilId:unseal(row.civilId)};
}

// Shared with the shop store (accounts, orders); same database, transactions and protection helpers.
export {db as storeDb,transaction as storeTransaction,hash as hashValue,seal as sealValue,text as cleanText};

/* End-of-chat feedback for the guided assistant (no single AI answer to attach it to). */
export function saveConversationFeedback(body){
 const sessionId=text(body.sessionId,129),rating=String(body.rating),comment=text(body.comment,2001);
 if(!/^[A-Za-z0-9_-]{8,128}$/.test(sessionId))throw fail("A valid conversation reference is required.");
 if(!["1","2","3","4","5"].includes(rating))throw fail("Choose a rating from 1 to 5.");
 if(comment.length>2000)throw fail("Feedback must be 2,000 characters or fewer.");
 db().prepare("INSERT INTO feedback(id,messageId,sessionId,rating,query,comment,createdAt) VALUES(?,?,?,?,?,?,?) ON CONFLICT(messageId,sessionId) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,createdAt=excluded.createdAt").run(randomUUID(),`chat:${hash(sessionId).slice(0,24)}`,hash(sessionId),rating,"Whole conversation (guided chat)",redactQuery(comment),new Date().toISOString());
 return {ok:true};
}

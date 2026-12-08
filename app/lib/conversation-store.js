import {randomBytes} from "node:crypto";
import {storeDb,storeTransaction,hashValue,fail} from "./support-store.js";

export const CONVERSATION_COOKIE="stc_conversation_owner";
export const CONVERSATION_TTL=5*60*1000;
function tables(){
 const db=storeDb();
 db.exec(`CREATE TABLE IF NOT EXISTS discovery_sessions(owner TEXT NOT NULL,id TEXT NOT NULL,state TEXT NOT NULL,version INTEGER NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(owner,id));
 CREATE TABLE IF NOT EXISTS ticket_receipts(ticketId TEXT PRIMARY KEY,owner TEXT NOT NULL,createdAt INTEGER NOT NULL);`);
 return db;
}
export function conversationOwner(request){
 const value=request.headers.get("cookie")?.split(";").map(v=>v.trim()).find(v=>v.startsWith(CONVERSATION_COOKIE+"="))?.slice(CONVERSATION_COOKIE.length+1);
 const token=/^[a-f0-9]{64}$/.test(value||"")?value:randomBytes(32).toString("hex");
 return {id:hashValue(token),cookie:value===token?null:`${CONVERSATION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400${new URL(request.url).protocol==="https:"?"; Secure":""}`};
}
export function readConversation(owner,id,now=Date.now()){
 if(!/^[A-Za-z0-9_-]{16,128}$/.test(id||""))throw fail("Start a new conversation and try again.");
 const db=tables();db.prepare("DELETE FROM discovery_sessions WHERE expires<=?").run(now);
 const row=db.prepare("SELECT state,version FROM discovery_sessions WHERE owner=? AND id=?").get(owner,id);
 return row?{...JSON.parse(row.state),version:row.version}:{activeDomain:null,journeys:{},version:0};
}
export function saveConversation(owner,id,state,expectedVersion,now=Date.now()){
 tables();return storeTransaction(db=>{
  const row=db.prepare("SELECT version FROM discovery_sessions WHERE owner=? AND id=?").get(owner,id);
  if((row?.version||0)!==expectedVersion)throw fail("The conversation changed. Please try your message again.",409);
  const version=expectedVersion+1;
  db.prepare("INSERT INTO discovery_sessions(owner,id,state,version,expires) VALUES(?,?,?,?,?) ON CONFLICT(owner,id) DO UPDATE SET state=excluded.state,version=excluded.version,expires=excluded.expires")
   .run(owner,id,JSON.stringify(state),version,now+CONVERSATION_TTL);
  db.prepare("DELETE FROM discovery_sessions WHERE owner=? AND id NOT IN (SELECT id FROM discovery_sessions WHERE owner=? ORDER BY expires DESC LIMIT 8)").run(owner,owner);
  return version;
 });
}
export function ownTicketReceipt(owner,ticketId){tables().prepare("INSERT OR IGNORE INTO ticket_receipts(ticketId,owner,createdAt) VALUES(?,?,?)").run(ticketId,owner,Date.now());}
export function trackTicketReceipt(owner,reference){
 if(!/^AK-\d{4}-\d{6,}$/.test(reference||""))throw fail("Enter the support ticket reference from your receipt.");
 const row=tables().prepare("SELECT t.id,t.status,t.createdAt,t.updatedAt FROM tickets t JOIN ticket_receipts r ON r.ticketId=t.id WHERE t.id=? AND r.owner=?").get(reference,owner);
 if(!row)throw fail("This receipt is unavailable in this browser. Please contact support with your reference.",404);
 return {...row};
}

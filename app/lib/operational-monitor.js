import fs from "node:fs/promises";
import path from "node:path";
import {createHash,randomUUID} from "node:crypto";

const safe=value=>String(value??"").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[email]").replace(/\+?\d[\d ()-]{6,}\d/g,"[number]").replace(/\b(?:sk-|Bearer\s+)[A-Za-z0-9_-]{12,}/gi,"[secret]").slice(0,500);
const clean=detail=>Object.fromEntries(Object.entries(detail||{}).slice(0,30).map(([key,value])=>[safe(key),typeof value==="number"||typeof value==="boolean"?value:safe(value)]));

export async function recordOperationalEvent(type,detail={}){
 const event={id:randomUUID(),type:safe(type),at:new Date().toISOString(),detail:clean(detail)};
 const folder=path.join(process.cwd(),"data","operations"),file=path.join(folder,"events.ndjson");
 await fs.mkdir(folder,{recursive:true});
 await fs.appendFile(file,`${JSON.stringify(event)}\n`,{encoding:"utf8",mode:0o600});
 const webhook=String(process.env.MONITORING_WEBHOOK_URL||"").trim();
 if(webhook){
  try{const url=new URL(webhook);if(url.protocol!=="https:")throw new Error("Monitoring endpoint must use HTTPS.");await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...event,installation:createHash("sha256").update(process.cwd()).digest("hex").slice(0,16)}),signal:AbortSignal.timeout(5000)});}catch{/* Local evidence is retained even if the remote monitor is unavailable. */}
 }
 return event.id;
}

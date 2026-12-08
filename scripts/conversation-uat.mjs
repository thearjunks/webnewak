import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import fs from "node:fs/promises";

const base="http://127.0.0.1:3400",results=[];
function client(){
 let cookie="";const sessionId=randomUUID();
 return {sessionId,async post(path,body,origin=base){
  const response=await fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json",Origin:origin,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
  const set=response.headers.get("set-cookie");if(set)cookie=set.split(";")[0];
  return {status:response.status,data:await response.json()};
 },async say(query,action){return this.post("/api/ai",{query,sessionId,lang:"en",action});}};
}
async function check(name,run){const start=performance.now();try{await run();results.push({name,status:"passed",durationMs:Math.round(performance.now()-start)});}catch(error){results.push({name,status:"failed",reason:error.message,durationMs:Math.round(performance.now()-start)});}}
const user=client();let selectedId;
await check("Prepaid needs discovery",async()=>{const r=await user.say("I want a prepaid line");assert.equal(r.status,200);assert.equal(r.data.conversation.domain,"prepaid");assert.equal(r.data.layout,"clarification");assert.equal(r.data.followups.length,4);});
await check("Preference follow-up",async()=>{const r=await user.say("More internet");assert.match(r.data.answer,/How much internet/);});
await check("300 GB ranking and labelled alternatives",async()=>{const r=await user.say("300 GB");assert.equal(r.status,200);assert.equal(r.data.conversation.preferences.dataGb,300);assert.ok(r.data.sources.every(s=>s.category==="prepaid"));assert.ok(r.data.sources.some(s=>s.match==="below_requested_data"));selectedId=r.data.sources[0].id;});
await check("Validated product selection",async()=>{const r=await user.say("Select plan",{type:"select",productId:selectedId});assert.equal(r.status,200);assert.equal(r.data.conversation.step,"selected");});
await check("Unverified checkout blocked without creating an order",async()=>{const r=await user.say("Continue",{type:"continue"});assert.equal(r.data.conversation.step,"blocked");assert.ok(r.data.blockedBy.includes("approved_checkout"));assert.equal(r.data.order,undefined);});
await check("Topic switch preserves prepaid preferences",async()=>{const r=await user.say("Actually show iPhones");assert.equal(r.data.conversation.domain,"devices");assert.ok(r.data.conversation.pausedDomains.some(d=>d.id==="prepaid"));});
await check("Resume paused journey",async()=>{const r=await user.say("Resume prepaid",{type:"resume",domain:"prepaid"});assert.equal(r.data.conversation.preferences.dataGb,300);});
await check("Cross-browser state and product actions denied",async()=>{const other=client();const r=await other.post("/api/ai",{query:"Select",sessionId:user.sessionId,action:{type:"select",productId:selectedId}});assert.equal(r.status,409);});
await check("Forged executable action rejected",async()=>{const r=await user.say("Run tool",{type:"execute",code:"alert(1)"});assert.equal(r.status,400);});
await check("Cross-origin request rejected",async()=>{const r=await user.post("/api/ai",{query:"show plans",sessionId:user.sessionId},"https://untrusted.example");assert.equal(r.status,403);});
await check("Sensitive input redirected to secure form",async()=>{const r=await user.say("OTP: 1234");assert.equal(r.status,200);assert.match(r.data.answer,/dedicated verification/);assert.doesNotMatch(JSON.stringify(r.data),/1234/);});
for(const [name,q] of [["Postpaid voice","show all postpaid plans"],["Postpaid internet","show all postpaid internet plans"],["Youth","show all youth plans"],["Tamayouz","show all tamayouz plans"],["Home internet","show all home internet plans"],["Fiber","show all fiber plans"],["Aman","show all aman plans"],["Devices","show all devices"],["Zeed","show all zeed devices"],["Vouchers","show all vouchers"],["Qitaf","show all qitaf partners"],["Roaming","show all roaming Turkey prepaid 7 days"]])await check(`${name} catalogue discovery`,async()=>{const r=await client().say(q);assert.equal(r.status,200);assert.ok(r.data.sources.length>0);assert.equal(r.data.evidence.live,false);});
await check("Traveller eSIM not substituted with local SIM products",async()=>{const r=await client().say("show all traveler esim");assert.equal(r.data.layout,"unavailable");assert.equal(r.data.sources.length,0);assert.ok(r.data.blockedBy.includes("esim_fulfilment"));});
await check("Arabic guided discovery and follow-up",async()=>{const c=client();const a=await c.post("/api/ai",{query:"أريد خط مسبق الدفع",lang:"ar",sessionId:c.sessionId});assert.equal(a.data.conversation.domain,"prepaid");const b=await c.post("/api/ai",{query:"٣٠٠ GB",lang:"ar",sessionId:c.sessionId});assert.ok(b.data.sources.length>0);assert.ok(b.data.sources.every(s=>s.url.startsWith("/ar/")));});
await check("Ticket tracking does not disclose unknown or unowned records",async()=>{const r=await user.post("/api/support/track",{reference:"AK-2026-999999"});assert.equal(r.status,404);assert.equal(r.data.ticket,undefined);});
await check("Order tracking uses dedicated UI",async()=>{const r=await user.say("Track my order");assert.equal(r.data.uiComponent,"order_tracking");assert.equal(r.data.order,undefined);});
await check("Support escalation does not promise a connected agent",async()=>{const r=await user.say("Speak to a human agent");assert.equal(r.data.noAnswer,true);assert.match(r.data.answer,/has not been connected/);});
await check("Single-digit budget answers work",async()=>{const c=client();await c.say("Show me devices");const r=await c.say("5");assert.equal(r.status,200);assert.equal(r.data.conversation.preferences.budget,5);});
await check("Changing requirements opens discovery again",async()=>{const c=client();await c.say("prepaid 300 GB");const r=await c.say("Change requirements");assert.equal(r.data.layout,"clarification");});
await check("Cheaper follow-up reorders actual prices",async()=>{const c=client();await c.say("prepaid 300 GB");const r=await c.say("Show cheaper options");assert.equal(r.data.sources[0].title,"go 5");assert.equal(r.data.sources[0].match,"below_requested_data");});
await check("Empty and overlength questions are rejected",async()=>{for(const query of ["   ","a".repeat(501)]){const r=await client().say(query);assert.equal(r.status,400);}});
await check("Greeting uses current Kuwait time",async()=>{const r=await client().say("Hello");const hour=Number(new Intl.DateTimeFormat("en-GB",{hour:"numeric",hourCycle:"h23",timeZone:"Asia/Kuwait"}).format(new Date()));assert.ok(r.data.answer.startsWith(hour>=5&&hour<12?"Good morning":hour>=12&&hour<17?"Good afternoon":"Good evening"));});
await check("Arabic greeting is professional",async()=>{const c=client();const r=await c.post("/api/ai",{query:"مرحبا",lang:"ar",sessionId:c.sessionId});assert.equal(r.status,200);assert.match(r.data.answer,/صباح الخير|مساء الخير/);});
await check("Search suggestions return usable titles",async()=>{const r=await fetch(base+"/api/ai?q=prepaid&lang=en");assert.equal(r.status,200);const body=await r.json();assert.ok(body.suggestions.length);assert.ok(body.suggestions.every(s=>typeof s==="string"&&s.length));});
const report={testedAt:new Date().toISOString(),scope:"Local HTTP integration UAT; no real identity, payments, fulfilment or external tickets",total:results.length,passed:results.filter(r=>r.status==="passed").length,failed:results.filter(r=>r.status==="failed").length,results};
await fs.writeFile("reports/conversation-http-uat.json",JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));if(report.failed)process.exitCode=1;

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.AK_DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),"consultant-"));
const {recordFunnel,recordSignals,consultantConfig,updateConsultantConfig,consultantDashboard,DEFAULT_CONFIG}=await import("../app/lib/consultant-store.js");
const {recordAiEvent}=await import("../app/lib/support-store.js");
const sid="session-1234567890";
test("funnel accepts only allow-listed events and strips numbers from categories",()=>{
 assert.deepEqual(recordFunnel({sessionId:sid,event:"product_selected",category:"iPhone 18 Pro 51745295"}),{ok:true});
 assert.throws(()=>recordFunnel({sessionId:sid,event:"otp_value",category:"1234"}),/Unknown event/);
 assert.throws(()=>recordFunnel({sessionId:"bad",event:"consultant_opened"}),/conversation reference/);
});
test("config: defaults, admin-only changes, both languages required",()=>{
 assert.equal(consultantConfig().starters.en.length,DEFAULT_CONFIG.starters.en.length);
 assert.throws(()=>updateConsultantConfig({intro:{en:"x",ar:"y"}},{id:"u1",role:"support"}),/administrators/);
 assert.throws(()=>updateConsultantConfig({starters:{en:[{label:"A",prompt:"B"}],ar:[]}},{id:"u1",role:"admin"}),/each language/);
});
test("dashboard reports KPIs, funnel and suggestions without message text from the funnel",async()=>{
 recordFunnel({sessionId:sid,event:"consultant_opened"});recordFunnel({sessionId:sid,event:"product_viewed"});
 const id=recordAiEvent({sessionId:sid,channel:"chat",query:"what is the zz plan",lang:"en",result:{noAnswer:true},latencyMs:900});
 recordSignals(id,sid,{signals:{primaryIntent:"price",sentiment:"frustrated",stage:"interest"},display:"support",lang:"en"});
 const d=await consultantDashboard({days:7});
 assert.equal(d.kpis.conversations,1);assert.equal(d.funnel.product_selected.sessions,1);assert.equal(d.unanswered[0].query,"what is the zz plan");
 assert.ok(d.signals.sentiment.some(r=>r.name==="frustrated"));assert.ok(d.suggestions.some(s=>s.area==="Knowledge"));assert.ok(d.knowledge.indexed>0);
});

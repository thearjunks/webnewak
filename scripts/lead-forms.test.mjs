import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.AK_DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),"leads-"));
const {leadForms,submitLead,leadsDashboard}=await import("../app/lib/lead-forms.js");
const {matchLeadForm,formForSources}=await import("../app/components/human-chat/consultant-ui.js");
const {civilIdValid}=await import("../app/lib/civil-id.js");
const en=await leadForms("en"),ar=await leadForms("ar");
test("every website generic form is available in English and Arabic",()=>{
 assert.ok(en.length>=15&&ar.length>=12);
 for(const f of [...en,...ar]){assert.ok(f.id&&f.page&&f.fields.length);assert.ok(f.fields.some(x=>x.role==="mobile"));}
 assert.ok(en.find(f=>f.id==="family-plans").fields.find(x=>x.kind==="select").options.includes("KD 69 plan"));
});
test("chat messages find the right form; ties ask which one",()=>{
 assert.equal(matchLeadForm("I'm interested in the family plan",en).form.id,"family-plans");
 assert.equal(matchLeadForm("please call me about baity fiber",en).form.id,"baity-fiber-form");
 assert.equal(matchLeadForm("register my interest in the smart tv offers",en).form.id,"Smart-tv-offers-2025");
 assert.ok(matchLeadForm("I'm interested in your routers",en).choices.length>1);
 assert.equal(matchLeadForm("what is the family plan?",en),null); // a question, not a lead request
 assert.ok(matchLeadForm("مهتم بعرض الألياف",ar));
 assert.equal(formForSources([{url:"https://www.stc.com.kw/en/family-plan"}],en).id,"family-plans");
});
const civil=["295062102433","290010112345","285010101234"].find(civilIdValid)||"";
test("submissions are validated against the form and saved once",async()=>{
 const f=en.find(x=>x.id==="family-plans"),v=role=>f.fields.find(x=>x.role===role).id,sel=f.fields.find(x=>x.kind==="select").id;
 await assert.rejects(submitLead({formId:f.id,lang:"en",requestId:"r".repeat(20),values:{[v("name")]:"Sara",[v("mobile")]:"123",[v("email")]:"x",[sel]:"KD 1 plan"}}),e=>e.fields&&Object.keys(e.fields).length===3);
 const values={[v("name")]:"Sara Ahmad",[v("mobile")]:"+965 9988 7766",[v("email")]:"sara@example.com",[sel]:"KD 69 plan",...(civil?{[v("civilId")]:civil}:{})};
 const a=await submitLead({formId:f.id,lang:"en",requestId:"req-lead-000000000001",sessionId:"session-1234567890",values});
 const b=await submitLead({formId:f.id,lang:"en",requestId:"req-lead-000000000001",sessionId:"session-1234567890",values});
 assert.match(a.reference,/^LEAD-\d{4}-000001$/);assert.equal(b.reference,a.reference);assert.equal(b.duplicate,true);
 const d=leadsDashboard("2000-01-01");assert.equal(d.total,1);assert.equal(d.recent[0].mobile,"99•• ••66");assert.equal(d.recent[0].answers[0].value,"KD 69 plan");assert.ok(!("civilId" in d.recent[0]));
});
const {updateLead}=await import("../app/lib/lead-forms.js");
test("the general telesales form collects name, number, email and comments and routes to Telesales",async()=>{
 const f=en.find(x=>x.id==="telesales");assert.deepEqual(f.fields.map(x=>x.id),["name","mobile","email","comments"]);assert.equal(f.team,"Telesales");
 const r=await submitLead({formId:"telesales",lang:"en",requestId:"req-telesales-0000000001",sessionId:"session-1234567890",values:{name:"Omar Ali",mobile:"65001122",email:"omar@example.com",comments:"Need the best family offer for 4 lines"}});
 const d=leadsDashboard("2000-01-01"),row=d.recent.find(x=>x.id===r.reference);assert.equal(row.team,"Telesales");assert.equal(row.status,"New");assert.equal(row.answers[0].value,"Need the best family offer for 4 lines");
 assert.deepEqual(updateLead(r.reference,{status:"Contacted"},{id:"u1"}),{id:r.reference,status:"Contacted"});assert.throws(()=>updateLead(r.reference,{status:"Deleted"},{id:"u1"}),/valid status/);
});

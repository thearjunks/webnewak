import test from "node:test";
import assert from "node:assert/strict";
import {fetchCmsContent,fetchCustomerEligibility,handoffSupportTicket,integrationCapabilities} from "../app/lib/stc-integrations.js";

const names=["STC_CMS_API_URL","STC_CMS_API_TOKEN","STC_PRODUCT_API_URL","STC_PRODUCT_API_TOKEN","STC_ACCOUNT_API_URL","STC_ACCOUNT_API_TOKEN","STC_ELIGIBILITY_API_URL","STC_ELIGIBILITY_API_TOKEN","STC_CRM_API_URL","STC_CRM_API_TOKEN"];
const snapshot=Object.fromEntries(names.map(name=>[name,process.env[name]])),originalFetch=global.fetch;
test.afterEach(()=>{for(const name of names)snapshot[name]===undefined?delete process.env[name]:process.env[name]=snapshot[name];global.fetch=originalFetch;});

test("integration adapters stay disabled until both endpoint and token exist",()=>{
 for(const name of names)delete process.env[name];
 assert.deepEqual(integrationCapabilities(),{cms:false,products:false,account:false,eligibility:false,crm:false});
});

test("CMS adapter sends locale server-side with bearer authentication",async()=>{
 process.env.STC_CMS_API_URL="https://cms.example.test/content";process.env.STC_CMS_API_TOKEN="server-token";
 global.fetch=async(url,options)=>{assert.equal(url.toString(),"https://cms.example.test/content?locale=ar&modifiedSince=2026-11-01");assert.equal(options.headers.Authorization,"Bearer server-token");return new Response(JSON.stringify({items:[]}),{headers:{"Content-Type":"application/json"}});};
 assert.deepEqual(await fetchCmsContent({locale:"ar",modifiedSince:"2026-11-01"}),{items:[]});
});

test("eligibility and CRM adapters use POST and preserve idempotency",async()=>{
 process.env.STC_ELIGIBILITY_API_URL="https://account.example.test/eligibility";process.env.STC_ELIGIBILITY_API_TOKEN="eligibility-token";process.env.STC_CRM_API_URL="https://crm.example.test/cases";process.env.STC_CRM_API_TOKEN="crm-token";
 const requests=[];global.fetch=async(url,options)=>{requests.push({url:String(url),options});const crm=String(url).includes("crm");return new Response(JSON.stringify(crm?{caseId:"CRM-42"}:{eligible:true}),{headers:{"Content-Type":"application/json"}});};
 assert.deepEqual(await fetchCustomerEligibility({customerRef:"opaque-1",offerId:"offer-2",consentId:"consent-3"}),{eligible:true});
 const handoff=await handoffSupportTicket({ticket:{id:"AK-2026-000001",status:"Open",createdAt:"2026-11-05T00:00:00Z"},request:{name:"Test Customer",mobile:"50000000",email:"test@example.test",query:"Help",comments:"More"}});
 assert.deepEqual(handoff,{status:"submitted",externalCaseId:"CRM-42"});assert.equal(requests[1].options.headers["Idempotency-Key"],"AK-2026-000001");
});

test("production adapters reject insecure upstream endpoints",async()=>{
 process.env.STC_CMS_API_URL="http://cms.example.test/content";process.env.STC_CMS_API_TOKEN="token";
 await assert.rejects(()=>fetchCmsContent(),/must use HTTPS/);
});

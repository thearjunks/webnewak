import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {isPlan,normalizePlan,parseSource,sanitize} from "./plan-data.mjs";

test("preserves roaming activation, fair usage terms and source spelling",()=>{
 const raw={bundleEquipId:"roam-1",title:"GCC",value:"3",currency:"KD",serviceType:"PREPAID",activateCode:"GCC1",smsNumber:"102",benifits:[{label:"Validity",value:"1 day"}],seeMoreText:"Speed reduces to 512Kbps after the daily cap."};
 assert.ok(isPlan(raw));
 const p=normalizePlan(raw);
 assert.equal(p.sourceId,"roam-1");assert.equal(p.validity,"1 day");assert.equal(p.activation.smsNumber,"102");
 assert.equal(p.terms,raw.seeMoreText);assert.deepEqual(p.raw,raw);
});
test("keeps base-plan and device rental amounts separate",()=>{
 const p=normalizePlan({id:"offer",name:"FULL 5G",commitment:[{parentPlanPrice:12,deviceRent:2,currency:"KWD",period:24}],benifits:[{label:"Internet",value:"2 TB"}]});
 assert.deepEqual(p.price.options,[{basePlanPrice:12,deviceRental:2,currency:"KWD",commitmentMonths:24,device:undefined}]);
 assert.equal(p.benefits[0].value,"2 TB");
});
test("retains source prepaid amount and discount without inventing a net price",()=>{
 const raw={data:{equipId:"PREBUN",title:"go 6"},amount:{sellingPrice:36,currency:"KD",discountPercentage:30},validity:{value:6,unit:"MONTH"},benefits:[],details:[{name:"stc-to-stc mins",value:"unlimited"}]};
 assert.ok(isPlan(raw));const p=normalizePlan(raw);
 assert.deepEqual(p.price,raw.amount);assert.equal(p.benefits[0].value,"unlimited");
});
test("extracts public page content without copying application credentials",()=>{
 const html='<script>window.__PRELOADED_STATE__ = {"content":{"page":{"title":"باقات"}},"authToken":"private"};</script>';
 const roots=parseSource(html);
 assert.equal(roots[0].value.page.title,"باقات");
 assert.ok(!JSON.stringify(roots).includes("private"));
 assert.deepEqual(sanitize({label:"Plan",accessToken:"x",nested:{authorization:"secret",price:12}}),{label:"Plan",nested:{price:12}});
});
test("catalogue contains bilingual core plans, add-ons and source provenance",async()=>{
 const {plans}=JSON.parse(await fs.readFile("data/catalogue/plans.json","utf8"));
 for(const lang of ["en","ar"]){
  for(const slug of ["prepaid-plans","postpaid-plans","home-internet-Fiber-plans","roaming-bundles","gnl"]){
   assert.ok(plans.some(p=>p.language===lang&&p.sources.some(s=>new URL(s.url).pathname===`/${lang}/${slug}`)),`${lang}/${slug}`);
  }
  assert.ok(plans.some(p=>p.language===lang&&p.planType==="add-on"&&/510/.test(p.fullText)));
 }
 for(const p of plans){assert.ok(p.title);assert.ok(p.sources.length);assert.ok(p.sources.every(s=>new URL(s.url).hostname==="www.stc.com.kw"));}
});

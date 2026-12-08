import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {exclusionReason} from "./scope.mjs";
const routes=JSON.parse(await fs.readFile("data/routes.json","utf8"));
test("news and disclosure details are excluded while their index pages remain in scope",()=>{
 for(const route of ["/en/news/example","/ar/news/example","/en/disclosure/example","/ar/disclosure/example"])
  assert.ok(exclusionReason(route),route);
 for(const route of ["/en/newsroom","/ar/newsroom","/en/ir-disclosure","/ar/ir-disclosure"])
  assert.equal(exclusionReason(route),null,route);
 for(const route of routes)assert.equal(exclusionReason(route.path),null,route.path);
});
test("every captured route has its English/Arabic counterpart",()=>{
 for(const {path:p} of routes)assert.ok(routes.some(r=>r.path===p.replace(/^\/(en|ar)/,(_,l)=>l==="en"?"/ar":"/en")),p);
});
test("bilingual Help Center and Knowledge Base routes are available",()=>{
 for(const lang of ["en","ar"])for(const slug of ["helpcenter","knowledge-base"])
  assert.ok(routes.some(route=>route.path===`/${lang}/${slug}`),`missing /${lang}/${slug}`);
});
test("all bilingual roaming plan families are available",()=>{
 for(const lang of ["en","ar"])for(const slug of ["roaming-bundles","roaming-bundles-global","roaming-bundles-turkey"])
  assert.ok(routes.some(route=>route.path===`/${lang}/${slug}`),`missing /${lang}/${slug}`);
});
test("youth postpaid Explore more destinations stay local and bilingual",async()=>{
 for(const lang of ["en","ar"]){
  for(const slug of ["youth-postpaid-plans","5g-advanced","youth-partners","youth-referral"])
   assert.ok(routes.some(route=>route.path===`/${lang}/${slug}`),`missing /${lang}/${slug}`);
  const postpaid=JSON.parse(await fs.readFile(`data/${lang}--youth-postpaid-plans.json`,"utf8"));
  for(const slug of ["5g-advanced","youth-partners","youth-referral"])
   assert.ok(postpaid.actionLinks.some(link=>link.href===`/${lang}/${slug}`),`missing local ${lang}/${slug} card target`);
  const partners=JSON.parse(await fs.readFile(`data/${lang}--youth-partners.json`,"utf8"));
  const referral=JSON.parse(await fs.readFile(`data/${lang}--youth-referral.json`,"utf8"));
  assert.equal(partners.youthExperience.kind,"partners");
  assert.match(partners.youthExperience.video.src,/youtube\.com\/embed\//);
  assert.equal(referral.youthExperience.kind,"referral");
  assert.equal(referral.youthExperience.form.fields.length,3);
  assert.equal(referral.youthExperience.faqs.length,9);
  for(const asset of Object.values(partners.youthExperience.hero))await fs.access(path.join("public",asset));
  for(const asset of [...Object.values(referral.youthExperience.hero),referral.youthExperience.faqIcon])await fs.access(path.join("public",asset));
 }
});
test("all referenced local images and fonts exist; captures contain no scripts or credentials",async()=>{
 for(const entry of await fs.readdir("data",{withFileTypes:true})){
  if(!entry.isFile()||!/^((en|ar)(--.+)?)\.json$/.test(entry.name))continue;
  const filename=entry.name;
  const data=JSON.parse(await fs.readFile("data/"+filename,"utf8"));
  for(const c of data.desktop?[data.desktop,data.mobile]:[data]){
   const html=[c.header,c.footer,...c.sections].join("\n");
   assert.ok(!/<script|authToken|BOOMR|gtm\.js|__next_f/.test(html),filename);
   for(const match of html.matchAll(/(?:src|srcset)="(\/[^"]+)"/g)){
    for(const item of match[1].split(",")){const asset=item.trim().split(/\s+/)[0];await fs.access(path.join("public",decodeURIComponent(asset))).catch(async()=>await fs.access(path.join("public",asset)));}
   }
   for(const css of c.cssPaths)await fs.access("public"+css);
  }
 }
});
test("homepage preserves both language variants, eight sections and five device categories",async()=>{
 for(const lang of ["en","ar"]){
  const data=JSON.parse(await fs.readFile(`data/${lang}.json`,"utf8"));
  assert.equal(data.desktop.lang,lang);
  assert.equal(data.desktop.dir,lang==="ar"?"rtl":"ltr");
  assert.equal(data.desktop.sections.length,8);
  assert.equal(data.mobile.sections.length,8);
  assert.equal(data.deviceTabs.length,5);
  assert.equal(data.nav.mainNav.length,6);
  assert.ok(data.vouchers.items.some(v=>v.category==="Gaming"));
 }
});

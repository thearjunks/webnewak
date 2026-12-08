import test from "node:test";
import assert from "node:assert/strict";
import {roamingDataOptions,roamingDurations,roamingForData,roamingForDuration} from "../app/lib/roaming-duration.js";
import fs from "node:fs/promises";
import {answerFromKnowledge,searchKnowledge} from "../app/lib/ai-knowledge.js";

test("homepage voice requires explicit opt-in before wake listening",async()=>{
 const source=await fs.readFile("app/components/AkVoice.js","utf8");
 assert.match(source,/KEY_WAKE="akv-wake-opt-in"/);
 assert.match(source,/const wake=read\(KEY_WAKE\)===\"1\"/);
 assert.match(source,/setSpeakOn\(read\(KEY_SPEAK\)===\"1\"\)/);
 assert.match(source,/if\(wake&&Rec\(\)\)\{setWakeOn\(true\);setActive\(true\);\}/);
 assert.match(source,/s\.onWake\(e\.results\[i\]\.isFinal\?m\.rest:""\)/);
 assert.doesNotMatch(source,/assistant_voice_intro/);
});

test("refresh keeps the saved conversation but leaves the chat minimized and silent",async()=>{
 const source=await fs.readFile("app/components/AiExperience.js","utf8");
 assert.match(source,/sessionStorage\.setItem\("stc-ak-chat-open","0"\)/);
 assert.doesNotMatch(source,/setOpen\(sessionStorage\.getItem\("stc-ak-chat-open"\)===\"1\"\)/);
});

test("chat deep links can open an existing or fresh conversation",async()=>{
 const source=await fs.readFile("app/components/AiExperience.js","utf8");
 assert.match(source,/params\.get\("chat"\)/);
 assert.match(source,/deepLink===\"new\"\)sessionRef\.current\?\.reset\(\)/);
 assert.match(source,/deepLink===\"open\"\|\|deepLink===\"new\"/);
 assert.match(source,/params\.get\("ask"\)\|\|params\.get\("q"\)/);
});

test("3D assistant loading state never renders the retired character",async()=>{
 const source=await fs.readFile("app/components/AkBot3D.js","utf8");
 assert.doesNotMatch(source,/import AkBot from/);
 assert.doesNotMatch(source,/ak3d-scene/);
 assert.match(source,/import\("\.\/stcai-scene"\)/);
 assert.match(source,/\/akbot\/head\.webp/);
 assert.match(source,/\/akbot\/front\.webp/);
});

test("structured bilingual FAQ catalogue covers all published segments",async()=>{
 const [en,ar]=await Promise.all(["en","ar"].map(lang=>fs.readFile(`data/ai/faqs-${lang}.json`,"utf8").then(JSON.parse)));
 assert.equal(en.reduce((sum,item)=>sum+item.faqs.length,0),151);
 assert.equal(ar.reduce((sum,item)=>sum+item.faqs.length,0),140);
 assert.ok(en.some(item=>item.featured&&item.faqs.some(faq=>/select a network/i.test(faq.question))));
 assert.ok(ar.some(item=>item.title==="qitaf"&&item.faqs.length>=13));
});

test("AK answers exact FAQ questions from the bilingual Knowledge Base",async()=>{
 const en=await answerFromKnowledge({query:"How can I select a network for roaming?",lang:"en",model:false});
 assert.match(en.answer,/automatically select an operator/i);
 assert.equal(en.sources[0].url.startsWith("/en/knowledge-base"),true);
 const ar=await answerFromKnowledge({query:"كيف يمكنني التأكد من أن باقة التجوال لدي قد تم تفعيلها؟",lang:"ar",model:false});
 assert.match(ar.answer,/تطبيق mystc/);
 assert.equal(ar.sources[0].url.startsWith("/ar/knowledge-base"),true);
});

test("go 6 resolves to the matching prepaid records",async()=>{
 const rows=await searchKnowledge("What does go 6 include?","en",4);
 assert.ok(rows.length>0);
 assert.ok(rows.every(row=>row.title.toLowerCase().includes("go 6")));
});

test("Arabic VAS questions prefer Arabic website routes",async()=>{
 const rows=await searchKnowledge("خدمات الترفيه","ar",5);
 assert.ok(rows.length>0);
 assert.ok(rows.every(row=>row.url.startsWith("/ar/")));
});

test("device query prefers matching device content",async()=>{
 const rows=await searchKnowledge("iPhone devices and prices","en",5);
 assert.ok(rows.some(row=>/iphone/i.test(row.title+" "+row.excerpt)));
 assert.ok(rows.every(row=>row.id.startsWith("ai:en:devices:")));
});

test("latest device sources contain only active device catalogue records",async()=>{
 const rows=await searchKnowledge("the latest device from stc","en",8);
 assert.equal(rows.length,8);
 assert.ok(rows.every(row=>row.id.startsWith("ai:en:devices:")));
 assert.ok(rows.every(row=>!/^400(?: Pro)?$/.test(row.title)));
});

test("plan questions return structured plan sources only",async()=>{
 const rows=await searchKnowledge("best prepaid plans","en",6);
 assert.ok(rows.length>0);
 assert.ok(rows.every(row=>row.kind==="plan"));
 assert.ok(rows.every(row=>row.details?.price));
});

test("guided smartphone queries exclude watches and other device categories",async()=>{
 const rows=await searchKnowledge("latest Samsung Smartphones devices","en",8);
 assert.ok(rows.length>0);
 assert.ok(rows.every(row=>row.category==="SMARTPHONE"));
 assert.ok(rows.every(row=>row.details?.brand==="Samsung"));
});

test("guided plan queries apply plan type and budget",async()=>{
 const rows=await searchKnowledge("Prepaid plans Under KD 10 More data","en",8);
 assert.ok(rows.length>0);
 assert.ok(rows.every(row=>/prepaid/i.test(row.category)));
 assert.ok(rows.every(row=>Number((row.details.price.match(/\d+(?:\.\d+)?/)||[])[0])<10));
});

test("Qitaf partner questions return all six categories and partner names",async()=>{
 const result=await answerFromKnowledge({query:"stc qitaf partners",lang:"en"});
 assert.equal(result.sources.length,6);
 assert.equal(result.sources[0].details.partners[0].name,"Fun Zone Park");
 assert.ok(result.sources.some(source=>source.title==="Food and Beverages"));
});

test("named Qitaf partners include verified offer details and login activation guidance",async()=>{
 const deliveroo=await answerFromKnowledge({query:"What Qitaf offers does Deliveroo have?",lang:"en"});
 assert.equal(deliveroo.layout,"partners");
 assert.match(deliveroo.answer,/Log in to check your points and activate/i);
 const partner=deliveroo.sources.flatMap(source=>source.details.partners).find(item=>item.name==="Deliveroo");
 assert.deepEqual(partner.offers.map(offer=>[offer.title,offer.points]),[["Voucher KD 2",50],["New user KD 3",20]]);
 const shaheed=await answerFromKnowledge({query:"AL SHAHEED ADVENTURES Qitaf offer",lang:"en"});
 const rewards=shaheed.sources.flatMap(source=>source.details.partners).find(item=>item.name==="AL SHAHEED ADVENTURES").offers;
 assert.equal(rewards.length,5);assert.ok(rewards.every(offer=>offer.points===5));
 const ui=await fs.readFile(new URL("../app/components/AiResults.js",import.meta.url),"utf8");
 assert.match(ui,/Log in to check points/);assert.match(ui,/Check points & activate/);assert.match(ui,/View terms/);
 const pay=await fs.readFile(new URL("../app/components/AkPay.js",import.meta.url),"utf8");
 assert.match(pay,/EXACT_ONLY=new Set\(\["bill","bills","dues"\]\)/);
});

test("unmatched questions open the support-request path",async()=>{
 const result=await answerFromKnowledge({query:"zxqv completely unknown request 984731",lang:"en"});
 assert.equal(result.noAnswer,true);
 assert.equal(result.sources.length,0);
});

test("sitemap is never returned as an AI search source",async()=>{
 for(const lang of ["en","ar"]){
  const rows=await searchKnowledge(lang==="ar"?"خريطة الموقع أجهزة باقات":"sitemap devices plans",lang,20);
  assert.ok(rows.every(row=>!/^\/(?:en|ar)\/sitemap(?:\/|$)/i.test(row.url)));
 }
});

test("voucher searches return only live voucher cards with denominations",async()=>{
 const broad=await searchKnowledge("stc vouchers and gift cards","en",8);
 assert.equal(broad.length,8);
 assert.ok(broad.every(row=>row.kind==="voucher"&&row.url.startsWith("/en/voucher?brandId=")));
 assert.ok(broad.every(row=>row.details?.regions?.some(region=>region.offers?.length)));
 const named=await searchKnowledge("iTunes $25 voucher","en",5);
 assert.equal(named[0].title,"iTunes");
 assert.ok(named[0].details.regions.flatMap(region=>region.offers).some(offer=>offer.label==="$25"));
 const arabic=await searchKnowledge("بطاقات إلكترونية","ar",6);
 assert.ok(arabic.every(row=>row.kind==="voucher"&&row.url.startsWith("/ar/voucher?brandId=")));
});

test("guided roaming filters by travel days and then data requirement",async()=>{
 const bundles=[{id:"1",validity:"3 days",data:"5GB",price:6},{id:"2",validity:"7 days",data:"15GB",price:9},{id:"3",validity:"7 days",data:"3 GB per day",price:12},{id:"4",validity:"14 days",data:"30GB",price:15}];
 assert.deepEqual(roamingDurations(bundles),[3,7,14]);
 const duration=roamingForDuration(bundles,5);assert.deepEqual(duration.map(item=>item.id),["2","3"]);assert.deepEqual(roamingDataOptions(duration),[15,21]);assert.deepEqual(roamingForData(duration,20).map(item=>item.id),["3"]);
 const source=await fs.readFile(new URL("../app/components/AkGuide.js",import.meta.url),"utf8");
 assert.match(source,/How many days will you be travelling\?/);assert.match(source,/How many GB of roaming data do you need\?/);assert.match(source,/case "rdays":askRoamData/);assert.match(source,/case "rdata":roamResults/);
});

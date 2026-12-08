import fs from "node:fs/promises";
import crypto from "node:crypto";
import {parseSource,walk,sanitize,isPlan,normalizePlan} from "./plan-data.mjs";
import {exclusionReason} from "./scope.mjs";
const out="data/catalogue";
await fs.mkdir(out,{recursive:true});
const plans=new Map(),documents=[],coverage=[],apiFiles=await fs.readdir("reference/plans");
const candidates=JSON.parse(await fs.readFile("reference/plans/candidates.json","utf8"));
const hash=x=>crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0,16);
function extract(root,source,kind){
 let count=0;
 walk(root,(value,path)=>{
  if(!isPlan(value))return;
  const p=normalizePlan(value),key=source.language+"-"+hash(p.raw);
  if(!plans.has(key))plans.set(key,{id:key,language:source.language,...p,sources:[]});
  const record=plans.get(key),origin={url:source.url,kind,field:path};
  if(!record.sources.some(s=>s.url===origin.url&&s.kind===kind))record.sources.push(origin);
  count++;
 });
 return count;
}
for(const file of await fs.readdir("reference/source")){
 const path="/"+file.replace(/\.html$/,"").replaceAll("--","/"),url="https://www.stc.com.kw"+path;
 if(exclusionReason(url))continue;
 const html=await fs.readFile("reference/source/"+file,"utf8"),title=html.match(/<title[^>]*>(.*?)<\/title>/s)?.[1]||"";
 const source={url,language:path.match(/\/(en|ar)(\/|$)/)?.[1]||"unknown"};
 const roots=parseSource(html);let count=0;
 const components=[];
 for(const {kind,value}of roots){
  count+=extract(value,source,kind);
  walk(value,(v)=>{if(v.type&&/^Stc/.test(v.type)&&/plan|bundle|tariff|faq|html|table|tab|offer|pricing/i.test(v.type))components.push(sanitize(v));});
 }
 // Keep page-level conditions and all tab data, even if no price was published.
 if(count||candidates.some(c=>c.path===path)){
  const uniqueComponents=[...new Map(components.map(c=>[hash(c),c])).values()];
  documents.push({path,url,language:source.language,title,components:uniqueComponents});
 }
 coverage.push({path,url,title,embeddedPlanRecords:count,sourceStatus:/404|Page Not Found|Access Denied/i.test(title)?"unavailable":"saved-source",browserStatus:"not-reviewed"});
}
for(const file of apiFiles.filter(f=>f.endsWith(".json")&&!["candidates.json"].includes(f))){
 if(!file.endsWith(".capture.json")&&!/^(en|ar)--/.test(file))continue;
 const payload=JSON.parse(await fs.readFile("reference/plans/"+file,"utf8"));
 const path=payload.path||"/"+file.replace(/(?:\.capture)?\.json$/,"").replaceAll("--","/");
 const source={url:"https://www.stc.com.kw"+path,language:path.match(/\/(en|ar)(\/|$)/)?.[1]||"unknown"};
 const responses=Array.isArray(payload)?payload:payload.responses||[];
 for(const response of responses)extract(response.data,source,"public-api");
 let cov=coverage.find(c=>c.path===path);
 if(!cov){cov={path,url:source.url,sourceStatus:"browser-only"};coverage.push(cov);}
 if(!Array.isArray(payload))Object.assign(cov,{browserStatus:payload.status,capturedAt:payload.capturedAt,textCharacters:payload.text?.length||0,publicResponses:responses.length});
 let doc=documents.find(d=>d.path===path);
 if(!doc){doc={path,url:source.url,language:source.language,title:payload.title};documents.push(doc);}
 if(doc&&!Array.isArray(payload))Object.assign(doc,{pageText:payload.text,publicData:responses.filter(r=>!/header|footer/i.test(r.url)).map(r=>({url:r.url,data:sanitize(r.data)}))});
}
let productReads=0,variantReads=0,cmsReads=0;
const expectedVariants=new Map(),answeredVariants=new Set();
for(const file of await fs.readdir("reference/plans/products").catch(()=>[])){
 const product=JSON.parse(await fs.readFile("reference/plans/products/"+file,"utf8"));
 const source={url:product.source,language:product.path.split("/")[1]};
 for(const r of product.responses)extract(r.data,source,"public-product-api");
 let cov=coverage.find(c=>c.path===product.path);
 if(!cov){cov={path:product.path,url:source.url,sourceStatus:"browser-only"};coverage.push(cov);}
 cov.publicDataStatus=product.status;cov.productVariants=product.variants.length;cov.capturedAt=product.capturedAt;
 let doc=documents.find(d=>d.path===product.path);
 if(!doc){doc={path:product.path,url:source.url,language:source.language};documents.push(doc);}
 doc.productInformation=sanitize(product.responses[0].data);doc.productVariants=product.variants;
 for(const v of product.variants){const key=source.language+"|"+v.itemCode;if(!expectedVariants.has(key))expectedVariants.set(key,{language:source.language,itemCode:v.itemCode,sources:[]});expectedVariants.get(key).sources.push(product.source);}
 productReads++;
}
for(const file of await fs.readdir("reference/plans/device-offers").catch(()=>[])){
 const result=JSON.parse(await fs.readFile("reference/plans/device-offers/"+file,"utf8"));
 answeredVariants.add(result.locale+"|"+result.itemCode);
 for(const s of result.sources){
  const source={url:"https://www.stc.com.kw"+s.path,language:result.locale};
  extract(result.offers,source,"public-device-offer-api");
  const doc=documents.find(d=>d.path===s.path);
  if(doc){doc.deviceOfferVariants??=[];doc.deviceOfferVariants.push({itemCode:result.itemCode,device:s,capturedAt:result.capturedAt,offers:result.offers});}
 }
 variantReads++;
}
for(const file of await fs.readdir("reference/plans/cms").catch(()=>[])){
 const record=JSON.parse(await fs.readFile("reference/plans/cms/"+file,"utf8"));
 const source={url:record.source,language:record.path.match(/\/(en|ar)(\/|$)/)?.[1]};
 for(const r of record.responses)extract(r.data,source,"public-cms-api");
 let cov=coverage.find(c=>c.path===record.path);
 if(!cov){cov={path:record.path,url:source.url,sourceStatus:"browser-only"};coverage.push(cov);}
 cov.publicDataStatus=record.status;cov.capturedAt=record.capturedAt;
 let doc=documents.find(d=>d.path===record.path);
 if(!doc){doc={path:record.path,url:source.url,language:source.language};documents.push(doc);}
 doc.cmsInformation=record.responses.map(r=>sanitize(r.data));cmsReads++;
}
const htmlPlans=JSON.parse(await fs.readFile("reference/plans/html-plans.json","utf8"));
for(const row of htmlPlans){
 const language=row.path.match(/\/(en|ar)(\/|$)/)?.[1],id=language+"-html-"+hash({...row,path:undefined});
 const sourceId=row.links.map(l=>{try{return new URL(l.href,"https://www.stc.com.kw").searchParams.get("id");}catch{return null;}}).find(Boolean)||null;
 if(!plans.has(id))plans.set(id,{id,language,title:row.title,sourceId,planType:row.flow||"add-on",price:row.priceText?{display:row.priceText}:null,validity:row.validityText||null,benefits:row.benefitsText.map(value=>({value})),terms:null,fullText:row.fullText,raw:row,sources:[]});
 plans.get(id).sources.push({url:"https://www.stc.com.kw"+row.path,kind:"html-card"});
}
for(const section of JSON.parse(await fs.readFile("reference/plans/html-page-text.json","utf8"))){
 let doc=documents.find(d=>d.path===section.path);
 if(!doc){doc={path:section.path,url:"https://www.stc.com.kw"+section.path,language:section.path.match(/\/(en|ar)(\/|$)/)?.[1]};documents.push(doc);}
 doc.additionalPageText=section.sections;
}
const readable=JSON.parse(await fs.readFile("reference/plans/page-readable-text.json","utf8").catch(()=>"{}"));
for(const doc of documents)if(readable[doc.path])doc.allPageText=readable[doc.path];
const list=[...plans.values()].sort((a,b)=>a.language.localeCompare(b.language)||a.title.localeCompare(b.title));
for(const p of list)for(const s of p.sources){const c=coverage.find(c=>c.url===s.url);s.pageStatus=c?.publicDataStatus||c?.browserStatus||"saved-source";s.capturedAt=c?.capturedAt||null;}
const pending=candidates.filter(p=>!coverage.some(c=>c.path===p.path&&(["captured","unavailable"].includes(c.publicDataStatus)||["captured","unavailable"].includes(c.browserStatus))));
const variantCoverage=[...expectedVariants.entries()].map(([key,v])=>({...v,status:answeredVariants.has(key)?"read":"pending"}));
const pendingVariants=variantCoverage.filter(v=>v.status==="pending").length;
const report={generatedAt:new Date().toISOString(),status:pending.length||pendingVariants?"partial-review-in-progress":"snapshot-reviewed",scope:"English and Arabic public plans and add-ons; news/disclosure details excluded",sourcePagesScanned:coverage.filter(c=>c.sourceStatus!=="browser-only").length,planRecords:list.length,english:list.filter(p=>p.language==="en").length,arabic:list.filter(p=>p.language==="ar").length,pagesWithPlans:new Set(list.flatMap(p=>p.sources.map(s=>s.url))).size,distinctPublishedIds:new Set(list.map(p=>p.sourceId).filter(Boolean)).size,browserReviewed:coverage.filter(p=>p.browserStatus==="captured").length,productPagesRead:productReads,cmsPagesRead:cmsReads,deviceVariantsRead:variantReads,pendingDeviceVariants:pendingVariants,unavailablePages:coverage.filter(p=>p.publicDataStatus==="unavailable"||p.browserStatus==="unavailable").length,candidatePages:candidates.length,pendingPages:pending.map(p=>p.path),notes:["Records retain source wording, conditions, raw prices and discount fields. No discounted price is inferred.","Different source representations are retained; record count is not a count of unique commercial plans.","Saved source availability does not prove an offer is currently orderable."]};
await fs.writeFile(out+"/plans.json",JSON.stringify({report,plans:list},null,2));
await fs.writeFile(out+"/pages.json",JSON.stringify(documents,null,2));
await fs.writeFile(out+"/coverage.json",JSON.stringify(coverage,null,2));
await fs.writeFile(out+"/device-variant-coverage.json",JSON.stringify(variantCoverage,null,2));
const csv=v=>'"'+String(v??"").replaceAll('"','""')+'"';
const fields=["language","title","sourceId","planType","price","validity","benefits","terms","fullText","sources","raw"];
await fs.writeFile(out+"/plans.csv","\uFEFF"+[fields.join(","),...list.map(p=>fields.map(k=>csv(typeof p[k]==="object"?JSON.stringify(p[k]):p[k])).join(","))].join("\r\n"));
await fs.writeFile(out+"/report.json",JSON.stringify(report,null,2));
await fs.mkdir("public/catalogue",{recursive:true});
for(const file of ["plans.json","plans.csv","pages.json","coverage.json","device-variant-coverage.json","report.json"])await fs.copyFile(out+"/"+file,"public/catalogue/"+file);
console.log({...report,pendingPages:report.pendingPages.length});

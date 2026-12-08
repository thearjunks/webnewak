export function parseSource(html){
 const roots=[];
 const legacy=html.match(/window\.__PRELOADED_STATE__\s*=\s*(.*?)<\/script>/s);
 if(legacy)try{roots.push({kind:"legacy-content",value:JSON.parse(legacy[1].replace(/;\s*$/,"")).content});}catch{}
 const stream=[...html.matchAll(/self\.__next_f\.push\((.*?)\)<\/script>/gs)].map(m=>{try{const v=JSON.parse(m[1]);return v[0]===1?v[1]:"";}catch{return "";}}).join("");
 for(const line of stream.split("\n"))try{roots.push({kind:"page-component",value:JSON.parse(line.slice(line.indexOf(":")+1))});}catch{}
 return roots;
}
export function walk(value,visit,path=""){
 if(!value||typeof value!=="object")return;
 visit(value,path);
 for(const [key,child]of Object.entries(value))walk(child,visit,path+"."+key);
}
export function sanitize(value){
 if(Array.isArray(value))return value.map(sanitize);
 if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).filter(([k])=>!/token|authorization|cookie|password|secret|customer|subscriber|civilId|msisdn/i.test(k)).map(([k,v])=>[k,sanitize(v)]));
 return value;
}
export function isPlan(value){
 if(Array.isArray(value))return false;
 const named=typeof (value.title||value.name||value.data?.title)==="string";
 return !!(value.bundleEquipId||(value.type==="StcPlanCard")||(named&&(
  value.data?.equipId&&value.amount||
  value.variant==="StcCwsBundleOvervew"||
  value.price&&value.properties||
  value.amount&&value.benefits||
  value.planDetails||
  value.id&&value.commitment&&value.name||
  value.equipId&&(value.benefits||value.details)||
  value.planId&&(value.price||value.monthlyFee)
 )));
}
export function normalizePlan(raw){
 const p=sanitize(raw),meta=p.data||p;
 const benefits=[...(p.planDetails||[]),...(p.benefits||p.benifits||[]),...(p.details||[]),...(p.properties||[]).flatMap(x=>x.propertyItems||[])];
 const unique=[...new Map(benefits.map(b=>[JSON.stringify(b),b])).values()];
 const validity=p.validity||unique.find(b=>/validity|صلاحية|مدة/i.test(b.name||b.label||""))?.value||null;
 const price=p.amount||p.price||(p.startingPriceValue!==undefined?{value:p.startingPriceValue,currency:p.startingPriceCurrency,period:p.startingPriceType}:p.currency?{value:p.value,currency:p.currency}:p.commitment?.length?{options:p.commitment.map(c=>({basePlanPrice:c.parentPlanPrice,deviceRental:c.deviceRent,currency:c.currency,commitmentMonths:c.period,device:c.name}))}:null);
 return {sourceId:meta.equipId||p.bundleEquipId||p.id||p.planId||p.offerId||null,title:meta.title||p.name,
  subtitle:meta.subTitle||p.description||null,planType:meta.planType||p.serviceType||p.overViewText||null,
  price,validity,benefits:unique,terms:p.seeMoreText||p.termsAndConditions||p.terms||null,
  activation:{code:p.activateCode||p.activationCodeValue||null,smsNumber:p.smsNumber||null},
  raw:p};
}

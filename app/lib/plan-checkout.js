import {plansFor} from "../components/akh/planPricing.js";

const FAMILY_OF={prepaid:"prepaid",postpaid:"postpaid","postpaid-internet":"internet",internet:"internet",youth:"youth",vip:"vip"};
/* Find the catalogue plan behind an AI result or a guided-flow plan. Prepaid bundles of 3/6/12 months are published as
   their own items, so they are matched by name and price and mapped to the 1-month plan + duration. */
export function resolvePlan(hub,{family,id,title,price}){
 const f=FAMILY_OF[family]||family;if(!f)return null;
 const clean=String(id||"").replace(/^plan:/,""),num=Number(String(price??"").replace(/[^\d.]/g,""));
 if(f==="prepaid"){
  for(const m of [1,3,6,12]){const hit=(hub.durations?.[m]||[]).find(p=>p.id===clean||(p.title===title&&(!num||Number(p.price)===num||Number(p.original)===num)));
   if(hit){const base=plansFor(hub,"prepaid").find(p=>p.title===hit.title);if(base)return {family:f,planId:base.id,months:m,title:hit.title};}}
  const base=plansFor(hub,"prepaid").find(p=>p.id===clean||p.title===title);return base?{family:f,planId:base.id,months:1,title:base.title}:null;
 }
 const p=plansFor(hub,f).find(x=>x.id===clean||x.sourceId===clean||x.title===title);
 return p?{family:f,planId:p.id,months:1,title:p.title}:null;
}


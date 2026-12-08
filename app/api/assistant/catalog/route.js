import {load} from "../../../components/akh/loaders";

/* Product data for the guided stc AI assistant: the same captured stc plans, vouchers and roaming bundles the AK pages use. */
export const runtime="nodejs";
const tidy=v=>String(v??"").replace(/\s+/g," ").trim();
const gb=value=>{const s=String(value||"");if(/unlimited/i.test(s))return 99999;const tb=s.match(/(\d+(?:\.\d+)?)\s*TB/i);if(tb)return Number(tb[1])*1000;const g=s.match(/(\d+(?:\.\d+)?)\s*GB/i);return g?Number(g[1]):0;};
const mins=value=>{const s=String(value||"");if(/unlimited/i.test(s))return 99999;const n=s.match(/^\s*(\d[\d,]*)\s*$/);return n?Number(n[1].replace(/,/g,"")):0;};
const pick=(list,re)=>(list||[]).find(d=>re.test(d.label||""))?.value||"";
let cache=null;
async function build(){
 const [{plansHub:hub},voucher,{roaming}]=await Promise.all([load.plansHub(),load.voucher(),load.roaming()]);
 const plan=(p,family)=>{const d=[...(p.details||p.benefits||[]),...(p.extra||[])];const data=pick(d,/internet/i),local=pick(d,/^local mins?|^local minutes/i);
  return {id:p.id,sourceId:p.sourceId||p.id,family,title:tidy(p.title),price:Number(p.price),validity:pick(d,/validity|commitment/i)||tidy(p.subtitle),dataText:tidy(data),data:gb(data),minsText:tidy(local),mins:mins(local),stcMins:tidy(pick(d,/stc-to-stc/i)),
   benefits:d.filter(x=>!/price|renewal/i.test(x.label)).map(x=>({label:tidy(x.label),value:tidy(x.value)})),services:(p.services||[]).map(s=>({name:s.name,icon:s.icon}))};};
 const prepaid=(hub.durations?.[1]||[]).map(p=>plan(p,"prepaid"));
 const postpaid=(hub.plans.postpaid||[]).map(p=>plan(p,"postpaid"));
 const vouchers=(voucher.items||[]).map(v=>({id:v.id,title:tidy(v.title),category:v.category,logo:v.logo||v.card,card:v.card,
  regions:(v.regions||[]).map(r=>({id:r.id,name:tidy(r.name),values:r.values.map(x=>({id:x.id,label:tidy(x.label),amount:x.amount}))})).filter(r=>r.values.length)})).filter(v=>v.regions.length);
 const bundles=(roaming.bundles||[]).map(b=>({id:b.id,title:b.title,zone:b.zoneLabel,type:b.type,price:b.price,data:b.data,validity:b.validity,activate:b.activate,countries:b.countries}));
 return {prepaid,postpaid,vouchers,roaming:{countries:roaming.countries,bundles}};
}
export async function GET(){
 try{cache ||= await build();return Response.json(cache,{headers:{"Cache-Control":"public, max-age=600"}});}
 catch(error){cache=null;return Response.json({error:"Product data is unavailable right now."},{status:503});}
}

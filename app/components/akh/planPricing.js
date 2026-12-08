/*
 Customize Your Plan: pricing rules.
 These reuse the plan data and business rules already on the AK pages, and add no new prices:
 - Plan prices come from the captured stc plan pages (content.services.plansHub).
 - Prepaid lengths use stc's own multi-month prices (hub.durations: 15% / 30% / 40% off), never recalculated here.
 - Prepaid add-ons and postpaid boosters keep their one-time prices from stc's add-on pages.
 - Home extras (gaming foz add-on, gaming / nitro boosters) use the prices printed in the plan details; "Starting from" stays marked as "from".
 - Special numbers (Gold, Silver, Bronze) are priced at checkout, as in the Get a new line journey.
 - SIM delivery, store pickup and eSIM have no price in the captured data, so nothing is added for them.
 - What's paid at checkout matches Get a new line: the plan price (for the chosen length) plus anything added.
*/

export const FAMILIES=[
 {id:"prepaid",label:"Prepaid",icon:"sim",kind:"mobile",billing:"prepaid",note:"No commitment, pay for 1–12 months"},
 {id:"postpaid",label:"Postpaid",icon:"calls",kind:"mobile",billing:"monthly",note:"Always ON monthly plans"},
 {id:"internet",label:"Postpaid internet",icon:"data",kind:"mobile",billing:"monthly",note:"FULL 5G data plans"},
 {id:"youth",label:"youth",icon:"chat",kind:"mobile",billing:"monthly",note:"For young customers"},
 {id:"travel",label:"Traveller eSIM",icon:"plane",kind:"travel",billing:"once",note:"Data for your trip"},
 {id:"home",label:"Home 5G",icon:"home",kind:"home",billing:"monthly",note:"Router + mesh at home"},
 {id:"aman",label:"baity 5G aman",icon:"shield",kind:"home",billing:"monthly",note:"Home internet + cameras"},
 {id:"fiber",label:"Fiber",icon:"bolt",kind:"home",billing:"monthly",note:"Fiber speeds"},
 {id:"vip",label:"VIP tamayouz",icon:"star",kind:"mobile",billing:"monthly",note:"Premium postpaid"},
];
export const familyOf=id=>FAMILIES.find(f=>f.id===id)||null;
export const canCustomize=id=>!!familyOf(id);

export const NUMBER_TYPES=[
 {id:"Purple",label:"Standard",hint:"Any available number",price:0},
 {id:"Gold",label:"Gold",hint:"Repeating digits",price:null},
 {id:"Silver",label:"Silver",hint:"Alternating pairs",price:null},
 {id:"Bronze",label:"Bronze",hint:"Triple ending",price:null},
];
export const FULFILMENT={
 esim:{id:"esim",label:"eSIM",hint:"Activate instantly on an eSIM phone",icon:"esim"},
 delivery:{id:"delivery",label:"Home delivery",hint:"Delivered to your address",icon:"home"},
 pickup:{id:"pickup",label:"Store pickup",hint:"Collect from an stc store",icon:"store"},
};
export const MAX_LINES=5,MAX_ADDON_QTY=5;
export const DURATIONS=[[1,"1 month"],[3,"3 months"],[6,"6 months"],[12,"12 months"]];

export const round=v=>Math.round((Number(v)||0)*1000)/1000;
export const money=v=>Number(round(v)).toLocaleString("en",{minimumFractionDigits:Number.isInteger(round(v))?0:2,maximumFractionDigits:3});
const kd=text=>{const m=String(text||"").match(/KD\s*(\d+(?:\.\d+)?)/i);return m?Number(m[1]):null;};

/* Plans a customer can start from, per family. Prepaid uses the 1-month list (the length is a customization). */
export function plansFor(hub,family){
 if(family==="prepaid"){const seen=new Set();return (hub.durations?.[1]||[]).filter(p=>{const k=`${p.title}|${p.subtitle}`;if(seen.has(k))return false;seen.add(k);return true;});}
 return hub.plans?.[family]||[];
}
export function findPlan(hub,family,planId){return plansFor(hub,family).find(p=>p.id===planId)||null;}

/* The same plan for a different prepaid length (stc publishes each length as its own bundle). */
export function prepaidFor(hub,plan,months){
 if(!plan)return null;if(months===1)return plan;
 return (hub.durations?.[months]||[]).find(p=>p.title===plan.title)||null;
}
export function durationsFor(hub,plan){
 return DURATIONS.map(([m,label])=>{const v=prepaidFor(hub,plan,m);return v?{months:m,label,price:v.price,original:v.original||v.price,discount:v.discount||0,perMonth:round(v.price/m)}:null;}).filter(Boolean);
}

/* Options that apply to a family (and a plan, for home extras). */
export function optionsFor(hub,family,plan){
 const f=familyOf(family);if(!f)return null;
 const mobile=f.kind==="mobile";
 const addons=family==="prepaid"?(hub.plans?.addons||[]).map(a=>({...a,group:a.kind==="data"?"Data":a.kind==="minutes"?"Minutes":"Validity"}))
  :mobile?(hub.plans?.postaddons||[]).map(a=>({...a,group:a.kind==="internet"?"Internet":a.kind==="local"?"Local minutes":a.kind==="intl"?"International":"Roaming"})):[];
 const extras=f.kind==="home"&&plan?[...(plan.details||[]),...(plan.extra||[])].filter(d=>/add-on|booster/i.test(d.label)&&kd(d.value)!=null).map((d,i)=>({id:`x${i}-${d.label.toLowerCase().replace(/\W+/g,"-")}`,label:d.label,price:kd(d.value),from:/from/i.test(d.value)})):[];
 return {
  durations:family==="prepaid"?durationsFor(hub,plan):[],
  lines:f.kind==="home"?null:{min:1,max:MAX_LINES,label:f.kind==="travel"?"Travellers":"Lines"},
  numberTypes:mobile?NUMBER_TYPES:null,
  addons,addonLabel:family==="prepaid"?"Prepaid add-ons":"Boosters",
  extras,
  fulfilment:f.kind==="travel"?["esim"]:f.kind==="home"?["delivery","pickup"]:["esim","delivery","pickup"],
 };
}

export const defaultConfig=(family,planId=null,months=1)=>{
 const f=familyOf(family);
 return {family,planId,months,lines:1,addons:{},extras:{},number:"Purple",fulfilment:f?.kind==="travel"?"esim":f?.kind==="home"?"delivery":"delivery",store:"",gov:""};
};

/* Keep a configuration valid when the plan or family changes (drops options that no longer apply). */
export function normalise(hub,config){
 const f=familyOf(config.family);if(!f)return config;
 const plan=findPlan(hub,config.family,config.planId);
 const opts=optionsFor(hub,config.family,plan);
 const next={...config};
 if(config.family!=="prepaid")next.months=1;
 else if(plan&&!opts.durations.some(d=>d.months===next.months))next.months=1;
 next.lines=opts.lines?Math.min(Math.max(1,next.lines|0||1),opts.lines.max):1;
 next.addons=Object.fromEntries(Object.entries(next.addons||{}).filter(([id,q])=>q>0&&opts.addons.some(a=>a.id===id)).map(([id,q])=>[id,Math.min(q,MAX_ADDON_QTY)]));
 next.extras=Object.fromEntries(Object.entries(next.extras||{}).filter(([id,on])=>on&&opts.extras.some(x=>x.id===id)));
 if(!opts.numberTypes)next.number="Purple";
 if(!opts.fulfilment.includes(next.fulfilment))next.fulfilment=opts.fulfilment[0];
 return next;
}

/* Price breakdown for a configuration. Every amount is in KD, rounded to fils. */
export function priceOf(hub,config){
 const f=familyOf(config.family),base=findPlan(hub,config.family,config.planId);
 if(!f||!base)return {ready:false,rows:[],dueToday:0,monthly:0,savings:0,notes:[]};
 const plan=config.family==="prepaid"?prepaidFor(hub,base,config.months)||base:base;
 const opts=optionsFor(hub,config.family,base),lines=config.lines||1,rows=[],notes=[];
 const lineWord=f.kind==="travel"?(lines>1?"eSIMs":"eSIM"):lines>1?"lines":"line";
 const planTotal=round(plan.price*lines);
 rows.push({id:"plan",group:"Plan",label:`${plan.title}${config.family==="prepaid"&&config.months>1?` · ${config.months} months`:""}`,detail:`KD ${money(plan.price)} × ${lines} ${lineWord}`,amount:planTotal,billing:f.billing==="monthly"?"monthly":"today"});
 let savings=0;
 if(config.family==="prepaid"&&plan.original>plan.price){savings=round((plan.original-plan.price)*lines);rows.push({id:"save",group:"Plan",label:`Multi-month discount (${plan.discount}%)`,detail:`Was KD ${money(plan.original*lines)}`,amount:-savings,billing:"info"});}
 const extras=opts.extras.filter(x=>config.extras?.[x.id]);
 extras.forEach(x=>rows.push({id:x.id,group:"Extras",label:x.label,detail:x.from?"Monthly, starting price":"Monthly",amount:x.price,billing:"monthly",from:x.from}));
 if(extras.some(x=>x.from))notes.push("Boosters marked “from” show stc’s starting price; the final price depends on the option you choose in store.");
 const addons=opts.addons.filter(a=>config.addons?.[a.id]>0);
 addons.forEach(a=>{const q=config.addons[a.id];rows.push({id:a.id,group:opts.addonLabel,label:a.title,detail:`${q} × KD ${money(a.price)} · one-time`,amount:round(a.price*q),billing:"once"});});
 if(opts.numberTypes){const n=NUMBER_TYPES.find(t=>t.id===config.number)||NUMBER_TYPES[0];rows.push({id:"number",group:"Number",label:`${n.label} number`,detail:n.price==null?"Priced at checkout":"Included",amount:n.price,billing:n.price==null?"checkout":"info"});if(n.price==null)notes.push("Special numbers are priced at checkout on stc.com.kw, as in Get a new line.");}
 const ful=FULFILMENT[config.fulfilment];
 if(ful)rows.push({id:"fulfilment",group:"Delivery",label:ful.label,detail:"No charge listed",amount:0,billing:"info"});
 const monthlyExtras=round(extras.reduce((s,x)=>s+x.price,0));
 const onceTotal=round(addons.reduce((s,a)=>s+a.price*config.addons[a.id],0));
 const dueToday=round(planTotal+monthlyExtras+onceTotal);
 const monthly=f.billing==="monthly"?round(planTotal+monthlyExtras):0;
 const renewal=config.family==="prepaid"?{amount:planTotal,every:config.months}:null;
 const commitment=(base.details||[]).find(d=>/commitment/i.test(d.label))?.value||"";
 return {ready:true,plan,base,family:f,lines,rows,dueToday,monthly,renewal,savings,onceTotal,monthlyExtras,commitment,notes,hasFrom:extras.some(x=>x.from),checkoutItems:rows.filter(r=>r.billing==="checkout").length};
}

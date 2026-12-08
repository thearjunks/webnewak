/*
 stc AI conversational commerce (AK-home3): understanding what the customer types and deciding the next step.
 Pure functions only (no React, no fetch) so the rules can be tested with node (scripts/commerce-flow.test.mjs).

 The journey is slot filling: every message or tap fills slots (brand, device, storage, colour, customer type,
 purchase option…) and next() works out what is still missing. Changing an earlier choice clears only what
 depended on it, so "actually make it Blue" keeps the customer signed in but re-prices the cart.
 All device facts come from the catalogue (/api/assistant/devices); nothing is invented here.
*/
export const kd=n=>{const v=Number(n);return Number.isInteger(v)?String(v):v.toFixed(3).replace(/\.?0+$/,"");};
const buyable=s=>s==="in_stock"||s==="preorder";
export const DEVICE_TYPES=["SMARTPHONE","TABLET"];

// small edit distance (typos: "iphnoe", "samsng", "burgandy")
function lev(a,b){if(Math.abs(a.length-b.length)>2)return 9;const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);}
 return d[a.length][b.length];}
const GENERIC=new Set(["phone","phones","mobile","mobiles","device","devices","tablet","tablets","plan","plans","new","need","pro","max","plus","mini","ultra"]);
const near=(w,k)=>w===k||(!GENERIC.has(w)&&!GENERIC.has(k)&&w.length>=4&&k.length>=4&&!/\d/.test(w+k)&&lev(w,k)<=(k.length>=7?2:1));
export const norm=q=>String(q||"").toLowerCase().replace(/[’']/g,"").replace(/([a-z])(\d)/g,"$1 $2").replace(/(\d)\s*(gb|tb)\b/g,"$1 $2").replace(/[^a-z0-9؀-ۿ.+-]+/g," ").trim();
const words=q=>norm(q).split(" ").filter(Boolean);
const hasAll=(ws,need)=>need.every(n=>ws.some(w=>near(w,n)));

/* ---------- catalogue helpers ---------- */
export const phones=devices=>(devices||[]).filter(d=>DEVICE_TYPES.includes(d.type));
export const inStock=d=>d.capacities.some(c=>c.colours.some(x=>buyable(x.status)));
export function brandsOf(devices){
 const m=new Map();for(const d of phones(devices).filter(inStock)){const b=m.get(d.brand)||{brand:d.brand,count:0,image:d.image};b.count++;m.set(d.brand,b);}
 return [...m.values()].sort((a,b)=>b.count-a.count);
}
/* Cheapest catalogue prices for a device (or one storage option): cash and lowest monthly on a plan / zeed. */
export function fromPrices(d,cap){
 const caps=cap?[cap]:d.capacities,cash=[],monthly=[];
 for(const c of caps){if(!c.colours.some(x=>buyable(x.status)))continue;if(c.cashEligible&&c.cash)cash.push(c.cash);
  for(const p of c.plans)for(const t of p.terms)monthly.push(p.price+t.rent);for(const z of c.zeed)monthly.push(z.rent);}
 return {cash:cash.length?Math.min(...cash):null,monthly:monthly.length?Math.min(...monthly):null};
}
/* budget: KD 50 or more is a device price (cash); less is a monthly amount. */
export const withinBudget=(d,budget)=>{if(!budget)return true;const p=fromPrices(d);return budget>=50?p.cash!=null&&p.cash<=budget:p.monthly!=null&&p.monthly<=budget;};
export function modelsOf(devices,brand,budget=0){
 const fit=phones(devices).filter(d=>d.brand===brand&&withinBudget(d,budget));
 return budget?fit.filter(inStock).sort((a,b)=>(fromPrices(b).cash??0)-(fromPrices(a).cash??0)):fit.sort((a,b)=>Number(inStock(b))-Number(inStock(a)));
}
const BRAND_ALIASES={apple:["apple","iphone","ipad"],samsung:["samsung","galaxy"],google:["google","pixel"],huawei:["huawei"],honor:["honor"],xiaomi:["xiaomi","redmi"],sony:["sony","xperia"]};
export function findBrand(q,devices){
 const ws=words(q);
 for(const b of brandsOf(devices)){const keys=BRAND_ALIASES[b.brand.toLowerCase()]||[b.brand.toLowerCase()];if(ws.some(w=>keys.some(k=>near(w,k))))return b.brand;}
 return "";
}
/* Longest device title whose words all appear in the message ("iphone17 pro max" → iPhone 17 Pro Max, not iPhone 17). */
export function findDevice(q,devices,brand=""){
 const ws=words(q);let best=null,score=0;
 for(const d of phones(devices)){if(brand&&d.brand!==brand)continue;
  const need=words(d.title).filter(w=>!["5g","4g","the"].includes(w));if(!need.length||!hasAll(ws,need))continue;
  const s=need.length*10+Number(inStock(d));if(s>score){best=d;score=s;}}
 return best;
}
export function findCapacity(q,d){
 const m=norm(q).match(/\b(\d+(?:\.\d+)?) (gb|tb)\b/);if(!m)return null;
 const want=Number(m[1])*(m[2]==="tb"?1024:1);
 return {asked:`${m[1]} ${m[2].toUpperCase()}`,match:d?.capacities.find(c=>c.gb===want)?.label||""};
}
export function findColour(q,d){
 const ws=words(q),names=[...new Set((d?d.capacities:[]).flatMap(c=>c.colours.map(x=>x.name)))];
 const hit=names.filter(n=>hasAll(ws,words(n))).sort((a,b)=>b.length-a.length)[0];
 if(hit)return {asked:hit,match:hit};
 const COLOURS=["black","white","blue","green","red","purple","pink","gold","silver","gray","grey","orange","yellow","burgundy","lavender","titanium","navy","cream","violet","mint","sage","glacier"];
 const asked=ws.find(w=>COLOURS.some(c=>near(w,c)));
 if(!asked)return null;
 const base=COLOURS.find(c=>near(asked,c));
 return {asked:base,match:names.find(n=>words(n).some(w=>near(w,base)||(base==="grey"&&w==="gray")))||""};
}

/* ---------- understanding a message ---------- */
const DEVICE_WORDS=["device","devices","phone","phones","mobile","mobiles","smartphone","smartphones","handset","tablet","tablets","ipad","iphone","galaxy"];
export function parseShop(q,{devices=[],journey={}}={}){
 const t=norm(q),ws=words(q),out={};
 if(!t)return out;
 const orderId=String(q).toUpperCase().match(/ORD-\d{4}-\d{6,}/)?.[0];
 if(orderId||/\b(where|track|tracking|status|when|arrive|delivered|delivery)\b.*\b(order|orders|parcel|shipment|delivery)\b|\bmy orders?\b|\btrack\b/.test(t)){out.track={orderId:orderId||"",keyword:findBrand(q,devices)||ws.find(w=>DEVICE_WORDS.includes(w))||""};return out;}
 if(/\b(existing|current) (stc )?customer\b|\balready (an? )?(stc )?(customer|with stc)\b|\bi (have|use) (an )?stc\b|\bmy (stc )?(line|number)\b/.test(t))out.customer="existing";
 else if(/\bnew (stc )?(customer|line|number|connection|sim)\b|\bnot (an? )?(stc )?customer\b|\bswitch(ing)? to stc\b/.test(t))out.customer="new";
 else if(/\bguest\b|\bwithout (an? )?(account|line|sign ?in)\b/.test(t))out.customer="guest";
 // other products (roaming, home internet, recharge…) are not about this device, so leave them to the assistant
 const other=/\b(roam\w*|travel\w*|trip|abroad|esim|internet|fib(er|re)|router|home|recharge|bill|bundles?|add ?ons?|data plans?|prepaid plans?)\b/.test(t);
 if(other){}
 else if(/\bcash\b|\bfull price\b|\bpay (it )?(all|in full|once)\b|\bone ?time\b|\boutright\b/.test(t))out.purchase={type:"cash"};
 else if(/\bzeed\b|\binstal+ments?\b/.test(t))out.purchase={type:"zeed",months:Number(t.match(/\b(\d{1,2}) ?(months?|mo)\b/)?.[1])||0};
 else if(/\b(plan|monthly|per month|a month|contract)\b/.test(t)&&journey.route){const price=Number(t.match(/\b(?:kd ?)?(\d+(?:\.\d+)?) ?(?:kd)?\b(?= ?(?:plan|a month|per month|monthly|\/mo))/)?.[1]||t.match(/\bkd ?(\d+(?:\.\d+)?)/)?.[1])||0;
  out.purchase={type:"plan",price,months:Number(t.match(/\b(\d{1,2}) ?(months?|mo)\b/)?.[1])||0};}
 const budget=t.match(/\b(?:under|below|less than|within|max|up to|budget(?: of)?)\s*(?:kd\s*)?(\d+(?:\.\d+)?)/);if(budget)out.budget=Number(budget[1]);
 const current=devices.find(d=>d.route===journey.route);
 const brand=findBrand(q,devices),device=findDevice(q,devices,brand&&!/\bipad|iphone|galaxy|pixel\b/.test(t)?brand:"");
 if(device&&device.route!==journey.route){out.route=device.route;out.brand=device.brand;}
 else if(brand&&brand!==journey.brand&&!device)out.brand=brand;
 const target=device||current;
 const cap=findCapacity(q,target);if(cap)out.capacity=cap;
 const col=target&&findColour(q,target);if(col)out.colour=col;
 const wantsDevice=ws.some(w=>DEVICE_WORDS.includes(w))&&/\b(need|want|buy|get|looking|show|new|upgrade|change|purchase|order|recommend|best|cheap|latest)\b/.test(t);
 if(wantsDevice||out.route||out.brand)out.device=true;
 return out;
}
export const shopWords=p=>Boolean(p.track||p.device||p.route||p.brand||((p.capacity||p.colour||p.customer||p.purchase)));

/* ---------- applying slots: later choices clear only what depended on them ---------- */
export function apply(j,s){
 const n={...j,flow:j.flow||"device"};const clearFrom=k=>{const order=["capacity","colour","purchase","quote","order"];for(const key of order.slice(order.indexOf(k)))delete n[key];};
 if(s.brand&&s.brand!==n.brand){n.brand=s.brand;if(!s.route&&n.route){delete n.route;clearFrom("capacity");}}
 if(s.route&&s.route!==n.route){n.route=s.route;clearFrom("capacity");}
 // a storage / colour the device doesn't have is reported once (notOffered) and the earlier valid choice is kept
 delete n.notOffered;
 if(s.capacity){if(!s.capacity.match)n.notOffered={...n.notOffered,capacity:s.capacity.asked};else if(s.capacity.match!==n.capacity){n.capacity=s.capacity.match;clearFrom("purchase");}}
 if(s.colour){if(!s.colour.match)n.notOffered={...n.notOffered,colour:s.colour.asked};else if(s.colour.match!==n.colour){n.colour=s.colour.match;clearFrom("purchase");}}
 if(s.customer&&!n.me){n.customer=s.customer;}
 if(s.purchase){n.purchase=s.purchase;delete n.quote;delete n.order;}
 else if("purchase" in s){delete n.purchase;delete n.quote;delete n.order;}
 if("budget" in s)n.budget=s.budget;
 if(s.me){n.me=s.me;n.customer=n.customer||"existing";}
 for(const k of ["quote","order","paid","address"])if(s[k]!==undefined)n[k]=s[k];
 return n;
}

/* Closest in-stock alternatives for a storage / colour that isn't available. */
export function alternatives(d,capacity,colour){
 const out=[],cap=d.capacities.find(c=>c.label===capacity);
 if(cap)for(const c of cap.colours)if(buyable(c.status)&&c.name!==colour)out.push({capacity:cap.label,colour:c.name});
 for(const c of d.capacities)if(c.label!==capacity){const x=c.colours.find(k=>k.name===colour&&buyable(k.status));if(x)out.push({capacity:c.label,colour:x.name});}
 if(!out.length)for(const c of d.capacities)for(const x of c.colours)if(buyable(x.status))out.push({capacity:c.label,colour:x.name});
 return out.slice(0,4);
}
const list=a=>a.length<2?a.join(""):`${a.slice(0,-1).join(", ")} and ${a.at(-1)}`;

/* Offers this customer can choose, from the catalogue entry for the chosen storage.
   Existing postpaid: device on a plan, zeed, cash. Existing prepaid: cash, or move to postpaid with the device.
   New customer: plan with a new number, or cash. Guest: cash only (plans and zeed need an stc line). */
export function offersFor(d,capacity,j){
 const cap=d.capacities.find(c=>c.label===capacity);if(!cap)return {cash:null,plans:[],zeed:[]};
 const kind=j.customer==="guest"?"guest":j.customer==="new"?"new":j.me?.line?.type==="prepaid"?"prepaid":"postpaid";
 const cash=cap.cashEligible&&cap.cash?cap.cash:null;
 const plans=kind==="guest"?[]:cap.plans.map(p=>({...p,terms:p.terms.map(t=>({...t,monthly:p.price+t.rent,total:(p.price+t.rent)*t.months}))})).sort((a,b)=>Number(a.youth)-Number(b.youth)||a.price-b.price); // youth plans have age rules, so they come last
 const zeed=kind==="postpaid"?cap.zeed:[];
 return {kind,cash,plans,zeed};
}
/* A natural explanation of the difference between paying cash and a plan, using catalogue prices only. */
export function explain(o){
 const p=o.plans.find(x=>!x.youth)||o.plans[0],t=p?.terms.at(-1),parts=[];
 if(o.cash)parts.push(`Paying cash is KD ${kd(o.cash)} once, with no commitment.`);
 if(p&&t)parts.push(`On ${p.name} for ${t.months} months you pay KD ${kd(t.monthly)} a month (KD ${kd(p.price)} plan + KD ${kd(t.rent)} device), so KD ${kd(t.total)} over the term, and that includes the plan's calls and data.`);
 if(o.cash&&p&&t)parts.push(t.rent*t.months>o.cash?`The device part of the plan adds up to KD ${kd(t.rent*t.months)}, more than the cash price, so a plan makes sense if you need the line anyway.`:`The device part of the plan (KD ${kd(t.rent*t.months)}) is no more than the cash price, so the plan spreads the cost at no extra device charge.`);
 if(o.zeed?.length)parts.push(`zeed lets you pay the device only, from KD ${kd(Math.min(...o.zeed.map(z=>z.rent)))} a month, on your current plan.`);
 if(o.kind==="prepaid")parts.push("Your line is prepaid, so device plans mean moving to a postpaid plan. Cash keeps your prepaid line as it is.");
 if(o.kind==="guest")parts.push("As a guest you can buy the device for cash. Plans and zeed need an stc line.");
 return parts.join(" ");
}

/* What the journey needs next: {say, widget} for the chat. */
export function next(j,devices){
 const d=devices.find(x=>x.route===j.route);
 if(!d){
  if(j.brand){const b=j.budget?` ${j.budget>=50?"under":"from"} KD ${kd(j.budget)}${j.budget>=50?"":" a month or less"}`:"",models=modelsOf(devices,j.brand,j.budget);
   if(models.length)return {say:`Here are the ${j.brand} devices${b}. Which one catches your eye?`,widget:{type:"models",brand:j.brand}};
   if(j.budget)return {say:`I couldn't find ${j.brand} devices in stock${b}. Here's everything from ${j.brand}:`,widget:{type:"models",brand:j.brand,all:true}};
   return {say:`We don't have ${j.brand} devices in the catalogue right now. These brands are available:`,widget:{type:"brands"}};}
  return {say:"Happy to help you find a device. Which brand do you prefer?",widget:{type:"brands"}};
 }
 const caps=d.capacities.map(c=>c.label),cap=d.capacities.find(c=>c.label===j.capacity),allColours=[...new Set(d.capacities.flatMap(c=>c.colours.map(x=>x.name)))];
 if(j.notOffered?.capacity)return {say:`The ${d.title} doesn't come in ${j.notOffered.capacity}. It's available in ${list(caps)}.${j.capacity?` I've kept ${j.capacity} for now.`:" Which storage would you like?"}`,widget:{type:"variant"}};
 if(j.notOffered?.colour)return {say:`The ${d.title} doesn't come in ${j.notOffered.colour}. The colours are ${list(allColours)}.${j.colour?` I've kept ${j.colour} for now.`:" Which one would you like?"}`,widget:{type:"variant"}};
 if(!inStock(d)){const others=modelsOf(devices,d.brand).filter(x=>x.route!==d.route&&inStock(x)).slice(0,3).map(x=>x.title);
  return {say:`The ${d.title} is out of stock in every option right now.${others.length?` Similar ${d.brand} devices you can order today: ${list(others)}.`:""}`,widget:{type:"models",brand:d.brand}};}
 if(cap&&!cap.colours.some(c=>buyable(c.status))){const alts=alternatives(d,cap.label,j.colour||"");
  return {say:`The ${d.title} ${cap.label} is out of stock in every colour. Available instead: ${list(alts.map(a=>`${a.colour} ${a.capacity}`))}.`,widget:{type:"variant",alts}};}
 if(!cap||!j.colour){const known=[cap&&cap.label,j.colour].filter(Boolean).join(", ");
  return {say:`Good choice, the ${d.title}${known?` (${known})`:""}. ${caps.length>1||allColours.length>1?"Pick the storage and colour you'd like.":"Confirm the option below."}`,widget:{type:"variant"}};}
 const col=cap.colours.find(c=>c.name===j.colour);
 if(!col){const alts=alternatives(d,cap.label,j.colour);return {say:`${j.colour} isn't offered in ${cap.label} for the ${d.title}. Closest options: ${list(alts.map(a=>`${a.colour} ${a.capacity}`))}.`,widget:{type:"variant",alts}};}
 if(!buyable(col.status)){const alts=alternatives(d,cap.label,col.name);return {say:`The ${d.title} ${cap.label} in ${col.name} is out of stock right now. ${alts.length?`These are available: ${list(alts.map(a=>`${a.colour} ${a.capacity}`))}.`:"No other option is in stock at the moment."}`,widget:{type:"variant",alts}};}
 const pre=col.status==="preorder"?" It's on pre-order, so it ships when stock arrives.":"";
 if(!j.customer)return {say:`The ${d.title} ${cap.label} in ${col.name} is available.${pre} Are you an existing stc customer, new to stc, or buying as a guest?`,widget:{type:"customer"}};
 if(!j.me)return {say:j.customer==="existing"?"Use your test mobile number, then enter demo code 1234.":j.customer==="new"?"Use test contact details and a test Civil ID to preview a new line.":"To continue as a guest, use test details and approve the simulated Civil ID check.",widget:{type:"signin",mode:j.customer==="existing"?"existing":"guest"}};
 const o=offersFor(d,cap.label,j),name=j.me.preferredName||j.me.name?.split(" ")[0]||"";
 if(!o.cash&&!o.plans.length&&!o.zeed.length)return {say:`I'm sorry${name?`, ${name}`:""}, the ${d.title} ${cap.label} can't be bought online for your account right now. You can choose another option or visit an stc store.`,widget:{type:"variant"}};
 if(!j.purchase)return {say:`${name?`Thanks, ${name}. `:""}${o.kind==="postpaid"?`You're on ${j.me.line?.product||"a postpaid plan"}, so here are your options.`:o.kind==="prepaid"?`You're on prepaid${j.me.line?.product?` (${j.me.line.product})`:""}.`:""} ${explain(o)}`.replace(/\s+/g," ").trim(),widget:{type:"offers"}};
 if(!j.quote)return {say:"",widget:{type:"quote"}};
 if(!j.order)return {say:"Here's your cart. Check the details, agree to the terms and continue to payment.",widget:{type:"cart"}};
 if(!j.order.paid)return {say:`Order ${j.order.id} is reserved. How would you like to pay KD ${kd(j.order.amountDue)}?`,widget:{type:"payment"}};
 return {say:`All done${name?`, ${name}`:""}! Your order ${j.order.id} is confirmed.`,widget:{type:"confirmation"}};
}

/* Pick the plan / term from a typed purchase ("the KD 35 plan for 24 months"). */
export function resolvePurchase(p,o){
 if(p.type==="cash")return o.cash?{type:"cash"}:{error:"Cash purchase isn't available for this option."};
 if(p.type==="zeed"){if(!o.zeed.length)return {error:o.kind==="postpaid"?"zeed isn't offered for this option.":"zeed instalments are for postpaid customers."};const z=o.zeed.find(x=>x.months===p.months)||o.zeed.at(-1);return {type:"zeed",months:z.months,note:p.months&&p.months!==z.months?`zeed is available for ${o.zeed.map(x=>x.months).join(" or ")} months, so I've used ${z.months}.`:""};}
 if(!o.plans.length)return {error:o.kind==="guest"?"Device plans need an stc line. As a guest you can pay cash.":"There are no plans for this option."};
 const plan=(p.price&&o.plans.find(x=>Math.abs(x.price-p.price)<0.01))||(p.planId&&o.plans.find(x=>x.id===p.planId));
 if(!plan)return {pick:true};
 const term=plan.terms.find(t=>t.months===p.months)||plan.terms.at(-1);
 const note=p.months&&p.months!==term.months?`${plan.name} doesn't have a ${p.months}-month term for this device, so I've used ${term.months} months (options: ${plan.terms.map(t=>t.months).join(", ")} months).`:"";
 return {type:"plan",planId:plan.id,months:term.months,note};
}

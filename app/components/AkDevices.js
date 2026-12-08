"use client";
import {useRef,useState} from "react";
import {civilIdValid} from "../lib/civil-id";

/*
 Device pieces for the stc AI guided assistant: smart filter, device cards, plan cards for a chosen
 colour/storage, side-by-side comparison, out-of-stock "notify me" form and request tracking.
 All prices, plans and stock come from /api/assistant/devices (captured stc website data, not live stock).
*/
const P={arrow:"M5 12h14m-6-6 6 6-6 6",check:"m5 12 4.5 4.5L19 7",down:"m6 9 6 6 6-6",bell:"M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4",info:"M12 8h.01M11 12h1v5h1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",copy:"M9 9h12v12H9V9Zm-4 6H3V3h12v2",search:"m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",lock:"M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",plus:"M12 5v14M5 12h14",x:"m6 6 12 12M18 6 6 18"};
export const DI=({name,...p})=> <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}><path d={P[name]}/></svg>;
export const KD=v=>`KD ${Number(v).toLocaleString("en",{maximumFractionDigits:3})}`;
const nrm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
const has=(text,word)=>` ${nrm(text)} `.includes(` ${nrm(word)} `);
export const STATUS={in_stock:"In stock",preorder:"Pre-order",out_of_stock:"Out of stock"};
export const buyable=s=>s==="in_stock"||s==="preorder";

/* ---------- pure helpers (smart filter) ---------- */
export const CATEGORIES=[
 {id:"phone",label:"Smartphones"},{id:"tablet",label:"Tablets"},{id:"watch",label:"Watches & wearables"},
 {id:"audio",label:"Headphones & earbuds"},{id:"tv",label:"TVs"},{id:"router",label:"Routers & 5G"},{id:"gaming",label:"Gaming"},{id:"accessory",label:"Accessories"},
];
export function categoryOf(d){
 const t=d.title||"";
 if(/watch|smart band|fitbit/i.test(t))return "watch";
 if(d.type==="SMARTPHONE")return "phone";if(d.type==="TABLET")return "tablet";if(d.type==="DISPLAY")return "tv";
 if(d.type==="ROUTER")return "router";if(d.type==="GAMINGCONSOLE")return "gaming";
 if(d.type==="HEADPHONE"||/airpods|buds|headphone|earphone/i.test(t))return "audio";
 return "accessory";
}
export const deviceStatus=d=>{const all=d.capacities.flatMap(c=>c.colours.map(x=>x.status));return all.includes("in_stock")?"in_stock":all.includes("preorder")?"preorder":"out_of_stock";};
export const colourStatusOf=(d,colour)=>{const all=d.capacities.flatMap(c=>c.colours.filter(x=>x.name===colour).map(x=>x.status));return all.includes("in_stock")?"in_stock":all.includes("preorder")?"preorder":"out_of_stock";};
export const coloursOf=d=>{const seen=new Map();for(const c of d.capacities)for(const x of c.colours)if(!seen.has(x.name))seen.set(x.name,x);return [...seen.values()];};
const monthlyOf=cap=>Math.min(...cap.plans.flatMap(p=>p.terms.map(t=>p.price+t.rent)),Infinity);
export const fromMonthly=d=>Math.min(...d.capacities.map(monthlyOf),Infinity);
// cash only where the capture marks cash purchase as allowed (some raw cash fields are placeholders)
export const fromCash=d=>Math.min(...d.capacities.map(c=>c.cashEligible&&c.cash||Infinity),Infinity);
export function cheapestPlan(cap){let best=null;for(const p of cap.plans)for(const t of p.terms){const total=p.price+t.rent;if(!best||total<best.total)best={plan:p,term:t,total};}return best;}
const BRAND_WORDS={iphone:"Apple",ipad:"Apple",airpods:"Apple",macbook:"Apple",galaxy:"Samsung",pixel:"Google",redmi:"Xiaomi",poco:"Xiaomi",playstation:"Sony",ps5:"Sony"};
const CAT_WORDS=[["phone",/\b(phones?|smartphones?|mobiles?|iphone|galaxy s|galaxy z|fold|flip)\b/],["tablet",/\b(tablets?|ipad|galaxy tab|matepad)\b/],["watch",/\b(watch(es)?|wearables?|smart ?bands?|fitbit)\b/],["audio",/\b(headphones?|earbuds?|airpods|buds|earphones?)\b/],["tv",/\b(tvs?|televisions?|smart tv)\b/],["router",/\b(routers?|wifi|wi fi|mifi|5g router|modem)\b/],["gaming",/\b(gaming|consoles?|playstation|ps5|xbox)\b/],["accessory",/\b(accessor(y|ies)|cases?|covers?|chargers?|cables?|power ?banks?)\b/]];
/* Read what the visitor asked for: model, brand, type, storage, colour and budget. */
export function parseDeviceQuery(q,devices){
 const n=nrm(q),f={};
 const brands=[...new Set(devices.map(d=>d.brand).filter(Boolean))];
 f.brand=brands.find(b=>has(n,b))||Object.entries(BRAND_WORDS).find(([w])=>has(n,w))?.[1]||null;
 f.category=CAT_WORDS.find(([,re])=>re.test(n))?.[0]||null;
 const gb=n.match(/(\d+(?:\.\d+)?)\s*(gb|tb)\b/);f.gb=gb?Number(gb[1])*(gb[2]==="tb"?1024:1):null;
 const colours=[...new Set(devices.flatMap(d=>coloursOf(d).map(c=>c.name)))].sort((a,b)=>b.length-a.length);
 f.colour=colours.find(c=>has(n,c))||colours.find(c=>c.split(" ").some(w=>w.length>3&&has(n,w)&&/^(black|white|blue|green|pink|purple|gold|silver|grey|gray|red|yellow|orange|titanium|navy|cream|violet|lavender|mint)$/i.test(w)))||null;
 const b=n.match(/\b(?:under|below|less than|max(?:imum)?|up to|within|budget(?: of| is)?|around|about)\s*(?:kd|kwd)?\s*(\d+(?:\.\d+)?)/)||n.match(/\b(\d+(?:\.\d+)?)\s*(?:kd|kwd)\b/);
 if(b){const v=Number(b[1]);f.budget=/month|monthly|\bmo\b|per month|a month/.test(n)||(!/cash|outright|full price|one time/.test(n)&&v<=60)?{monthly:v}:{cash:v};}
 f.inStock=/\b(in stock|available now|available today)\b/.test(n)||null;
 // the longest device title fully contained in the question (so "iphone 18 pro" doesn't pick "pro max")
 f.model=devices.filter(d=>{const t=nrm(d.title).replace(/\b(5g|4g)\b/g,"").trim();return t.length>3&&` ${n} `.includes(` ${t} `);}).sort((a,b)=>b.title.length-a.title.length)[0]||null;
 return f;
}
export function filterDevices(devices,f){
 return devices.filter(d=>(!f.category||categoryOf(d)===f.category)&&(!f.brand||nrm(d.brand)===nrm(f.brand))&&(!f.gb||d.capacities.some(c=>c.gb===f.gb))
  &&(!f.colour||coloursOf(d).some(c=>has(c.name,f.colour)||has(f.colour,c.name)))&&(!f.budget?.monthly||fromMonthly(d)<=f.budget.monthly)&&(!f.budget?.cash||fromCash(d)<=f.budget.cash)&&(!f.inStock||buyable(deviceStatus(d))))
  .sort((a,b)=>rankFor(b,f)-rankFor(a,f));
}
/* In-stock first; when a colour or storage was asked for, devices that have exactly that in stock come first. */
function rankFor(d,f){
 const wanted=d.capacities.some(c=>(!f.gb||c.gb===f.gb)&&c.colours.some(x=>(!f.colour||has(x.name,f.colour)||has(f.colour,x.name))&&buyable(x.status)));
 return (wanted?2:0)+(buyable(deviceStatus(d))?1:0);
}
export function describeFilters(f){return [f.colour,f.gb&&(f.gb>=1024?`${f.gb/1024} TB`:`${f.gb} GB`),f.brand,f.category&&CATEGORIES.find(c=>c.id===f.category)?.label.toLowerCase(),f.budget?.monthly&&`up to KD ${f.budget.monthly}/month`,f.budget?.cash&&`up to KD ${f.budget.cash} cash`,f.inStock&&"in stock"].filter(Boolean).join(", ");}
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,section_id:"ak-chat",journey_name:"ai_device_shop",...detail}}));}catch{}};

/* ---------- cards ---------- */
export const StockPill=({status})=> <span className={`akd-stock is-${status}`}>{STATUS[status]}</span>;
const Swatch=({c,title})=> <i className="akd-swatch" style={{background:c.code||"#ccc"}} title={title||c.name} aria-hidden="true"/>;
export function DeviceCard({d,onChoose,onCompare,compared,compareFull}){
 const m=fromMonthly(d),cash=fromCash(d),status=deviceStatus(d),colours=coloursOf(d);
 return <article className="akg-card akd-device">
  <div className="akd-device-top">
   <span className="akd-img">{d.image?<img src={d.image} alt="" loading="lazy"/>:<DI name="search"/>}</span>
   <header><div><small>{d.brand}{d.badge?` · ${d.badge}`:""}</small><strong>{d.title}</strong></div>
    <span className="akg-price">{Number.isFinite(m)?<>{KD(m)}<small>from / month</small></>:Number.isFinite(cash)?<>{KD(cash)}<small>cash</small></>:<small>See price</small>}</span></header>
  </div>
  <div className="akd-meta">
   <span className="akd-swatches" aria-label={`${colours.length} colours: ${colours.map(c=>c.name).join(", ")}`}>{colours.slice(0,6).map(c=><Swatch key={c.name} c={c} title={`${c.name} · ${STATUS[colourStatusOf(d,c.name)]}`}/>)}</span>
   {d.capacities.length>1||d.capacities[0]?.label!=="Standard"?<span className="akd-caps">{d.capacities.map(c=>c.label).join(" · ")}</span>:null}
   <StockPill status={status}/>
  </div>
  <footer>
   {onCompare&&<label className={`akd-compare ${compared?"is-on":""}`}><input type="checkbox" checked={compared} disabled={!compared&&compareFull} onChange={()=>onCompare(d)}/>Compare</label>}
   <button type="button" className="akg-btn" onClick={()=>onChoose(d)}>Choose<DI name="arrow"/></button>
  </footer>
 </article>;
}

/* Plans that support the chosen storage: pick a commitment length, totals update. */
export function DevicePlans({device,cap,colour,onChoose,initialAll=false,plansOnly=false}){
 const months=[...new Set(cap.plans.flatMap(p=>p.terms.map(t=>t.months)))].sort((a,b)=>a-b);
 const [term,setTerm]=useState(months.includes(24)?24:months.at(-1)),[all,setAll]=useState(initialAll);
 const rows=cap.plans.map(p=>({p,t:p.terms.find(t=>t.months===term)})).filter(r=>r.t).sort((a,b)=>(a.p.price+a.t.rent)-(b.p.price+b.t.rent));
 const shown=all?rows:rows.slice(0,3);
 return <div className="akd-plans">
  {months.length>1&&<div className="akd-terms" role="radiogroup" aria-label="Commitment length">{months.map(m=><button key={m} type="button" role="radio" aria-checked={term===m} className={term===m?"is-on":""} onClick={()=>{setTerm(m);track("assistant_device_term",{months:m});}}>{m} months<small>{cap.plans.filter(p=>p.terms.some(t=>t.months===m)).length} plans</small></button>)}</div>}
  {shown.map(({p,t})=>{const total=p.price+t.rent;return <article key={p.id} className="akg-card akd-plan">
   <header><div><strong>{p.name}</strong><small>{p.youth?"Youth plan · own eligibility terms · ":""}{t.months}-month commitment</small></div><span className="akg-price">{KD(total)}<small>/ month</small></span></header>
   <footer><span/><div><button type="button" className="akg-btn" onClick={()=>onChoose({plan:p,term:t,total})}>Choose this plan<DI name="arrow"/></button></div></footer>
  </article>;})}
  {rows.length>3&&!all&&<button type="button" className="akg-more-btn" onClick={()=>setAll(true)}>Show all {rows.length} plans<DI name="down"/></button>}
  {!plansOnly&&(cap.cashEligible||cap.zeed.length>0)&&<div className="akd-alt">
   {cap.cashEligible&&<article className="akg-card"><header><div><strong>Buy outright</strong><small>No plan needed</small></div><span className="akg-price">{KD(cap.cash)}<small>one payment</small></span></header><footer><span/><div><button type="button" className="akg-btn is-ghost" onClick={()=>onChoose({cash:cap.cash})}>Choose cash</button></div></footer></article>}
   {cap.zeed.length>0&&<article className="akg-card"><header><div><strong>zeed instalments</strong><small>Add the device to an existing line</small></div><span className="akg-price">{KD(Math.min(...cap.zeed.map(z=>z.rent)))}<small>from / month</small></span></header><p className="akd-break">{cap.zeed.map(z=><span key={z.months}>{z.months} months: {KD(z.rent)}/month</span>)}</p><footer><span/><div><button type="button" className="akg-btn is-ghost" onClick={()=>{const z=[...cap.zeed].sort((a,b)=>a.rent-b.rent)[0];onChoose({zeed:z});}}>Choose zeed</button></div></footer></article>}
  </div>}
 </div>;
}

/* Side-by-side comparison of 2–3 devices. */
export function CompareTable({devices,onChoose}){
 const specs=[...new Set(devices.flatMap(d=>d.specs.map(s=>s.label)))].slice(0,8);
 const row=(label,fn)=> <tr><th scope="row">{label}</th>{devices.map(d=><td key={d.route}>{fn(d)}</td>)}</tr>;
 return <div className="akd-compare-wrap" tabIndex={0} role="region" aria-label="Device comparison"><table className="akd-compare-table">
  <thead><tr><th/>{devices.map(d=><th key={d.route} scope="col"><span className="akd-img is-sm">{d.image&&<img src={d.image} alt="" loading="lazy"/>}</span><strong>{d.title}</strong><small>{d.brand}</small></th>)}</tr></thead>
  <tbody>
   {row("Monthly from",d=>{const m=fromMonthly(d);return Number.isFinite(m)?<b>{KD(m)}</b>:"Not recorded";})}
   {row("Cash price",d=>{const c=fromCash(d);return Number.isFinite(c)?KD(c):"—";})}
   {row("Best plan",d=>{const best=d.capacities.map(cheapestPlan).filter(Boolean).sort((a,b)=>a.total-b.total)[0];return best?`${best.plan.name} · ${best.term.months} mo`:"—";})}
   {row("Plans available",d=>Math.max(0,...d.capacities.map(c=>c.plans.length)))}
   {row("Storage",d=>d.capacities.map(c=>c.label).join(", "))}
   {row("Colours",d=> <span className="akd-swatches is-wrap">{coloursOf(d).map(c=><span key={c.name} className={`akd-col ${buyable(colourStatusOf(d,c.name))?"":"is-out"}`}><Swatch c={c}/>{c.name}</span>)}</span>)}
   {row("Stock",d=> <StockPill status={deviceStatus(d)}/>)}
   {specs.map(label=> <tr key={label}><th scope="row">{label}</th>{devices.map(d=><td key={d.route}>{d.specs.find(s=>s.label===label)?.value||"—"}</td>)}</tr>)}
   <tr><th/>{devices.map(d=><td key={d.route}><button type="button" className="akg-btn" onClick={()=>onChoose(d)}>Choose</button></td>)}</tr>
  </tbody>
 </table></div>;
}

/* ---------- out of stock: register interest ---------- */
const reqId=()=>(crypto.randomUUID?.()||`${Math.random().toString(36).slice(2)}${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g,"");
function Field({id,label,error,hint,children}){return <div className="akg-f"><label htmlFor={id}>{label}</label>{children}{hint&&!error&&<small className="akd-hint" id={`${id}-hint`}>{hint}</small>}{error&&<p className="akg-err" id={`${id}-err`}>{error}</p>}</div>;}
export function NotifyForm({device,cap,colour,onDone}){
 const [f,setF]=useState({name:"",mobile:"",email:"",civilId:"",consent:false}),[errors,setErrors]=useState({}),[busy,setBusy]=useState(false),[fail,setFail]=useState(""),[show,setShow]=useState(false),rid=useRef(null),uid=useRef(Math.random().toString(36).slice(2,8)).current;
 const set=k=>e=>{const v=k==="consent"?e.target.checked:k==="mobile"?e.target.value.replace(/\D/g,"").slice(0,8):k==="civilId"?e.target.value.replace(/\D/g,"").slice(0,12):e.target.value;setF(x=>({...x,[k]:v}));if(errors[k])setErrors(x=>({...x,[k]:""}));};
 const check=()=>{const e={};
  if(f.name.trim().split(/\s+/).length<2||f.name.trim().length<4)e.name="Enter your full name (first and last name).";
  if(!/^[4569]\d{7}$/.test(f.mobile))e.mobile="Enter an 8-digit Kuwait mobile number.";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim()))e.email="Enter a valid email address.";
  if(!/^[23]\d{11}$/.test(f.civilId))e.civilId="Enter your 12-digit Civil ID number.";else if(!civilIdValid(f.civilId))e.civilId="This Civil ID number isn’t valid. Check the digits on your card.";
  if(!f.consent)e.consent="Please agree so we can contact you about this device.";
  setErrors(e);return Object.keys(e);};
 async function submit(e){e.preventDefault();if(busy)return;const bad=check();if(bad.length){track("assistant_notify_invalid",{fields:bad});document.getElementById(`akd-${uid}-${bad[0]}`)?.focus();return;}
  setBusy(true);setFail("");rid.current ||= reqId();
  try{const r=await fetch("/api/notify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:f.name.trim(),mobile:f.mobile,email:f.email.trim(),civilId:f.civilId,consent:f.consent,requestId:rid.current,route:device.route,capacity:cap.label,colour:colour.name})});
   const data=await r.json().catch(()=>({}));if(!r.ok||!data.alert?.id)throw new Error(data.error||"We couldn't register your request. Please try again.");
   track("assistant_notify_registered",{device:device.id,capacity:cap.label,colour:colour.name,duplicate:data.duplicate});onDone({...data.alert,duplicate:data.duplicate,mobile:f.mobile});
  }catch(err){setFail(err.message);if(/Civil ID/i.test(err.message))setErrors(x=>({...x,civilId:err.message}));track("assistant_notify_failed");}finally{setBusy(false);}}
 const p=(k,extra={})=>({id:`akd-${uid}-${k}`,value:f[k],onChange:set(k),"aria-invalid":!!errors[k]||undefined,"aria-describedby":errors[k]?`akd-${uid}-${k}-err`:extra.hint?`akd-${uid}-${k}-hint`:undefined,...extra,hint:undefined});
 return <form className="akg-form akd-notify" onSubmit={submit} noValidate>
  <h4><DI name="bell"/>Notify me when it’s back</h4>
  <p className="akd-variant"><span className="akd-img is-xs">{(colour.image||device.image)&&<img src={colour.image||device.image} alt=""/>}</span><span><b>{device.title}</b><small>{cap.label} · {colour.name}</small></span></p>
  <Field id={`akd-${uid}-name`} label="Full name" error={errors.name}><input {...p("name",{autoComplete:"name",placeholder:"First and last name"})}/></Field>
  <Field id={`akd-${uid}-mobile`} label="Contact number" error={errors.mobile}><div className="akg-phone"><span>+965</span><input {...p("mobile",{inputMode:"numeric",autoComplete:"tel-national",placeholder:"5XXX XXXX"})}/></div></Field>
  <Field id={`akd-${uid}-email`} label="Email address" error={errors.email}><input {...p("email",{type:"email",autoComplete:"email",placeholder:"name@example.com"})}/></Field>
  <Field id={`akd-${uid}-civilId`} label="Civil ID number" error={errors.civilId} hint="Encrypted when saved. Staff only see the last 4 digits.">
   <div className="akd-secret"><input {...p("civilId",{type:show?"text":"password",inputMode:"numeric",autoComplete:"off",placeholder:"12 digits",hint:true,spellCheck:false})}/><button type="button" onClick={()=>setShow(!show)} aria-pressed={show} aria-label={show?"Hide Civil ID":"Show Civil ID"}>{show?"Hide":"Show"}</button></div></Field>
  <label className={`akd-consent ${errors.consent?"is-error":""}`}><input type="checkbox" id={`akd-${uid}-consent`} checked={f.consent} onChange={set("consent")} aria-invalid={!!errors.consent||undefined}/><span>I agree that stc may contact me about this device’s availability.</span></label>
  {errors.consent&&<p className="akg-err">{errors.consent}</p>}
  {fail&&!errors.civilId&&<div className="akg-fail" role="alert"><DI name="info"/><span>{fail}</span></div>}
  <button type="submit" className="akg-btn is-wide" disabled={busy} aria-busy={busy||undefined}>{busy?<><span className="akg-spin" aria-hidden="true"/>Registering…</>:<>Notify me<DI name="bell"/></>}</button>
  <small className="akg-note"><DI name="lock"/>Your details are only used for this request.</small>
 </form>;
}
const STEPS=["Registered","Back in stock","Notified"];
export function AlertReceipt({alert,onTrack}){
 const [copied,setCopied]=useState(false);
 return <div className="akg-ticket akd-receipt" role="status"><span className="akg-ticket-ico"><DI name="check"/></span>
  <strong>{alert.duplicate?"You’re already on the list":"Thank you, you’re registered"}</strong>
  <p>{alert.device} · {alert.capacity} · {alert.colour}</p>
  <p>Your reference number</p><b>{alert.id}</b>
  <p>We’ll contact you on +965 {String(alert.mobile||"").replace(/(\d{4})(\d{4})/,"$1 $2")} when it’s available again. Availability can change, so this isn’t a reservation.</p>
  <div className="akd-receipt-acts"><button type="button" className="akg-btn is-ghost" onClick={async()=>{try{await navigator.clipboard.writeText(alert.id);setCopied(true);}catch{}}}><DI name={copied?"check":"copy"}/>{copied?"Copied":"Copy reference"}</button><button type="button" className="akg-btn" onClick={()=>onTrack(alert)}>Check status<DI name="arrow"/></button></div>
  <small>{alert.status} · {alert.createdAtKuwait}</small>
 </div>;
}
/* Track a request with the reference and the registered mobile number. */
export function TrackForm({initial={},onResult}){
 const [ref,setRef]=useState(initial.reference||""),[mobile,setMobile]=useState(initial.mobile||""),[busy,setBusy]=useState(false),[err,setErr]=useState(""),uid=useRef(Math.random().toString(36).slice(2,8)).current;
 async function submit(e){e.preventDefault();if(busy)return;setErr("");
  if(!/^NM-\d{4}-\d{6,}$/i.test(ref.trim())||!/^[4569]\d{7}$/.test(mobile)){setErr("Enter your reference (like NM-2026-000001) and the 8-digit mobile number you registered with.");return;}
  setBusy(true);try{const r=await fetch("/api/notify/status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference:ref.trim(),mobile})});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||"We couldn't check that request.");track("assistant_notify_tracked",{status:data.alert.status});onResult(data.alert);}
  catch(x){setErr(x.message);}finally{setBusy(false);}}
 return <form className="akg-form akd-track" onSubmit={submit} noValidate>
  <h4><DI name="search"/>Track your request</h4>
  <div className="akg-two"><Field id={`akt-${uid}-ref`} label="Reference number"><input id={`akt-${uid}-ref`} value={ref} onChange={e=>setRef(e.target.value.toUpperCase())} placeholder="NM-2026-000001" autoComplete="off"/></Field>
   <Field id={`akt-${uid}-mob`} label="Registered mobile"><div className="akg-phone"><span>+965</span><input id={`akt-${uid}-mob`} value={mobile} onChange={e=>setMobile(e.target.value.replace(/\D/g,"").slice(0,8))} inputMode="numeric" placeholder="5XXX XXXX"/></div></Field></div>
  {err&&<div className="akg-fail" role="alert"><DI name="info"/><span>{err}</span></div>}
  <button type="submit" className="akg-btn is-wide" disabled={busy}>{busy?<><span className="akg-spin" aria-hidden="true"/>Checking…</>:<>Check status<DI name="arrow"/></>}</button>
 </form>;
}
export function AlertStatus({alert}){
 const closed=alert.status==="Closed",at=s=>alert.history?.find(h=>h.status===s);
 const reached=s=>closed?Boolean(at(s)):STEPS.indexOf(s)<=STEPS.indexOf(alert.status);
 const text={Registered:"We’re watching stock for you. We’ll contact you when it’s available.","Back in stock":"Good news: it’s showing as available again. Our team will contact you shortly.",Notified:"Our team has contacted you about this device.",Closed:"This request is closed."}[alert.status];
 return <article className="akg-card akd-status"><header><div><small>{alert.id}</small><strong>{alert.device}</strong><small>{alert.capacity} · {alert.colour}</small></div><span className={`akd-stock is-${alert.status==="Back in stock"?"in_stock":alert.status==="Closed"?"out_of_stock":"preorder"}`}>{alert.status}</span></header>
  <ol className="akd-steps">{STEPS.map(s=><li key={s} className={reached(s)?"is-done":""}><i aria-hidden="true">{reached(s)?<DI name="check"/>:null}</i><span>{s}<small>{at(s)?.atKuwait||"—"}</small></span></li>)}</ol>
  <p className="akd-status-text">{text}</p><small className="akg-note">Last updated {alert.updatedAtKuwait}</small></article>;
}

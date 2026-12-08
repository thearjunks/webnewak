"use client";
import {useEffect,useRef,useState} from "react";
import {AccountSignIn} from "../account";
import {PayLine,PayLines,fmtMobile} from "../AkPay";
import {alternatives,brandsOf,fromPrices,kd,modelsOf,offersFor} from "./commerce-flow";
import "../ak-bot.css";
import "./commerce.css";

/*
 Chat cards for the AK-home3 commerce journeys. Each card gets the live journey (j), the catalogue (devices) and
 act(slots, label): the label becomes the customer's message and the slots move the journey on.
 Services used (all existing, all preview): /api/account/otp + /civil (identity), /api/account/profile + /address,
 /api/orders (quote, create, list), /api/orders/{id}/pay, /api/pay (recharge / bill links).
 Preview services: no SMS is sent, nothing is charged and no real stc order is created. Every card that touches
 identity, money or orders says so.
*/
export const PREVIEW="Preview · not a real transaction";
const Tag=()=><span className="hcc-preview">{PREVIEW}</span>;
const buyable=s=>s==="in_stock"||s==="preorder";
const STOCK={in_stock:"In stock",preorder:"Pre-order",out_of_stock:"Out of stock"};
const uid=()=>(crypto.randomUUID?.()||`${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9_-]/g,"");
const GOVS=["Capital","Hawalli","Farwaniya","Ahmadi","Jahra","Mubarak Al-Kabeer"];
export async function api(url,body,method){
 const r=await fetch(url,{method:method||(body?"POST":"GET"),headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined,cache:"no-store",signal:AbortSignal.timeout(20000)});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||"Something went wrong. Please try again."),{status:r.status});return d;
}
const Img=({src,alt})=>src?<img src={src} alt={alt} loading="lazy" onError={e=>{e.currentTarget.style.visibility="hidden";}}/>:<span className="hcc-noimg" aria-hidden="true">▯</span>;
const deviceOf=(devices,j)=>devices.find(d=>d.route===j.route);
const imageFor=(d,cap,colour)=>(d.capacities.find(c=>c.label===cap)||d.capacities[0])?.colours.find(c=>c.name===colour)?.image||d.image;

function Brands({devices,live,act}){
 return <div className="hcc-brands">{brandsOf(devices).map(b=><button key={b.brand} disabled={!live} onClick={()=>act({brand:b.brand},b.brand)}><Img src={b.image} alt=""/><strong>{b.brand}</strong><small>{b.count} device{b.count>1?"s":""}</small></button>)}</div>;
}
function Models({w,j,devices,live,act}){
 const models=modelsOf(devices,w.brand,w.all?0:j.budget);
 return <div className="hcc-rail" role="list">{models.map(d=>{const p=fromPrices(d),ok=d.capacities.some(c=>c.colours.some(x=>buyable(x.status)));
  return <article role="listitem" key={d.route} className={`hcc-model${ok?"":" is-off"}`}><Img src={d.image} alt={d.title}/><strong>{d.title}</strong>
   <small>{d.capacities.map(c=>c.label).join(" · ")}</small>
   <p>{p.monthly!=null&&<span>From <b>KD {kd(p.monthly)}</b>/mo</span>}{p.cash!=null&&<span>Cash <b>KD {kd(p.cash)}</b></span>}{p.cash==null&&p.monthly==null&&<span>Price on request</span>}</p>
   <em className={ok?"is-in":"is-out"}>{ok?"Available":"Out of stock"}</em>
   <button className="hcc-btn" disabled={!live||!ok} onClick={()=>act({route:d.route,brand:d.brand},d.title)}>Choose</button></article>;})}
  {!models.length&&<p className="hcc-empty">No {w.brand} devices match that budget. Try a higher budget or another brand.</p>}</div>;
}
function Variant({w,j,devices,live,act}){
 const d=deviceOf(devices,j);const [cap,setCap]=useState(()=>d?.capacities.find(c=>c.label===j.capacity)?.label||d?.capacities.find(c=>c.colours.some(x=>buyable(x.status)))?.label||d?.capacities[0]?.label);
 const capObj=d?.capacities.find(c=>c.label===cap),[col,setCol]=useState(()=>j.colour&&capObj?.colours.some(c=>c.name===j.colour)?j.colour:capObj?.colours.find(x=>buyable(x.status))?.name||"");
 if(!d)return null;const colour=capObj?.colours.find(c=>c.name===col),p=fromPrices(d,capObj);
 const choose=(c,k)=>act({capacity:{asked:c,match:c},colour:{asked:k,match:k}},`${c} · ${k}`);
 return <div className="hcc-card hcc-variant">
  <div className="hcc-variant-top"><Img src={imageFor(d,cap,col)} alt={`${d.title} ${col}`}/><div><strong>{d.title}</strong><small>{d.brand}</small>
   <p>{p.monthly!=null&&<span>From <b>KD {kd(p.monthly)}</b>/mo</span>}{p.cash!=null&&<span>Cash <b>KD {kd(p.cash)}</b></span>}</p>
   {d.specs?.length>0&&<ul className="hcc-specs">{d.specs.slice(0,4).map(s=><li key={s.label}><small>{s.label}</small>{s.value}</li>)}</ul>}</div></div>
  <fieldset disabled={!live}><legend>Storage</legend><div className="hcc-chips">{d.capacities.map(c=>{const any=c.colours.some(x=>buyable(x.status));return <button type="button" key={c.label} aria-pressed={cap===c.label} className={cap===c.label?"is-on":""} onClick={()=>{setCap(c.label);const keep=c.colours.find(x=>x.name===col&&buyable(x.status));setCol(keep?col:c.colours.find(x=>buyable(x.status))?.name||c.colours[0].name);}}>{c.label}{!any&&<i>out of stock</i>}</button>;})}</div></fieldset>
  <fieldset disabled={!live}><legend>Colour · <span>{col}</span></legend><div className="hcc-swatches">{capObj?.colours.map(c=><button type="button" key={c.name} title={`${c.name}: ${STOCK[c.status]||c.status}`} aria-label={`${c.name}, ${STOCK[c.status]||c.status}`} aria-pressed={col===c.name} className={`${col===c.name?"is-on":""}${buyable(c.status)?"":" is-out"}`} onClick={()=>setCol(c.name)}><span style={{background:c.code||"#ddd"}}/>{c.name}</button>)}</div></fieldset>
  <p className={`hcc-stock ${colour&&buyable(colour.status)?"is-in":"is-out"}`} role="status">{colour?`${cap} · ${colour.name}: ${STOCK[colour.status]||colour.status}`:"Choose a colour"}</p>
  {w.alts?.length>0&&live&&<div className="hcc-alts"><small>Closest available</small>{w.alts.map(a=><button key={a.capacity+a.colour} onClick={()=>choose(a.capacity,a.colour)}>{a.colour} · {a.capacity}</button>)}</div>}
  {live&&<button className="hcc-btn" disabled={!colour||!buyable(colour.status)} onClick={()=>choose(cap,col)}>{colour&&!buyable(colour.status)?"Not available":"Continue with this option"}</button>}
 </div>;
}
function Customer({live,act}){
 return <div className="hcc-choices">{[["existing","I'm an stc customer","Sign in with your mobile number"],["new","I'm new to stc","Get a new line with your device"],["guest","Continue as guest","Buy the device only, for cash"]].map(([id,t,s])=><button key={id} disabled={!live} onClick={()=>act({customer:id},t)}><strong>{t}</strong><small>{s}</small></button>)}</div>;
}
function SignIn({w,live,act,say}){
 if(!live)return null;
 return <div className="hcc-card"><Tag/><p className="hcc-note">{w.mode==="existing"?"Preview sign-in: no SMS is sent. Use code 1234.":"Preview identity check: the Kuwait Mobile ID approval is simulated."}</p>
  <AccountSignIn mode={w.mode} demo onDone={async()=>{try{const {customer}=await api("/api/account/profile");if(!customer)throw new Error("Your sign-in didn't complete. Please try again.");act({me:customer},w.mode==="existing"?"Verified my number":"Verified my Civil ID");}catch(e){say(e.message);}}}/></div>;
}
function Offers({j,devices,live,act}){
 const d=deviceOf(devices,j),o=d&&offersFor(d,j.capacity,j),[months,setMonths]=useState({});
 if(!o)return null;
 return <div className="hcc-offers">
  {o.cash!=null&&<article className="hcc-card hcc-offer"><small>Pay once</small><strong>Cash</strong><b className="hcc-price">KD {kd(o.cash)}</b><p>No commitment. Device only{o.kind==="prepaid"?", keeps your prepaid line":""}.</p><button className="hcc-btn" disabled={!live} onClick={()=>act({purchase:{type:"cash"}},`Cash · KD ${kd(o.cash)}`)}>Choose cash</button></article>}
  {o.plans.length>0&&<div className="hcc-rail">{o.plans.map(p=>{const m=months[p.id]||p.terms.at(-1).months,t=p.terms.find(x=>x.months===m);
   return <article key={p.id} className="hcc-card hcc-offer"><small>{o.kind==="new"?"New line + device":o.kind==="prepaid"?"Move to postpaid + device":"Device on your plan"}{p.youth?" · youth plan, age rules apply":""}</small><strong>{p.name}</strong>
    <b className="hcc-price">KD {kd(t.monthly)}<span>/mo</span></b><p className="hcc-break">KD {kd(p.price)} plan + KD {kd(t.rent)} device · {t.months} months · KD {kd(t.total)} in total</p>
    {p.terms.length>1&&<div className="hcc-chips" role="radiogroup" aria-label="Commitment">{p.terms.map(x=><button type="button" role="radio" aria-checked={x.months===m} className={x.months===m?"is-on":""} key={x.months} disabled={!live} onClick={()=>setMonths(v=>({...v,[p.id]:x.months}))}>{x.months} mo</button>)}</div>}
    {p.benefits.length>0&&<ul className="hcc-benefits">{p.benefits.slice(0,6).map(b=><li key={b.label}><small>{b.label}</small>{b.value}</li>)}</ul>}
    {p.freeServices?.length>0&&<p className="hcc-free">Includes {p.freeServices.slice(0,3).join(", ")}</p>}
    <button className="hcc-btn" disabled={!live} onClick={()=>act({purchase:{type:"plan",planId:p.id,months:m}},`${p.name} · ${m} months`)}>Choose this plan</button></article>;})}</div>}
  {o.zeed.length>0&&<article className="hcc-card hcc-offer"><small>Instalments on your current plan</small><strong>stc zeed</strong><div className="hcc-chips">{o.zeed.map(z=><button type="button" key={z.months} disabled={!live} onClick={()=>act({purchase:{type:"zeed",months:z.months}},`zeed · ${z.months} months`)}>KD {kd(z.rent)}/mo · {z.months} mo</button>)}</div></article>}
 </div>;
}
/* Typed purchases arrive without a server price: price them, then continue. */
function Quote({j,live,act,say}){
 useEffect(()=>{if(!live)return;let off=false;api("/api/orders",{quote:true,item:{route:j.route,capacity:j.capacity,colour:j.colour,purchase:j.purchase}}).then(d=>{if(!off)act({quote:d.quote});}).catch(e=>{if(!off){say(e.message);act({purchase:undefined,quote:undefined});}});return()=>{off=true;};},[live]);// eslint-disable-line
 return live?<p className="hcc-loading" role="status">Checking the latest price…</p>:null;
}
const purchaseLine=p=>p.type==="plan"?`${p.planName} · ${p.months} months`:p.type==="zeed"?`stc zeed · ${p.months} months`:"Cash";
function Cart({j,live,act}){
 const q=j.quote,me=j.me||{},pu=q.purchase,[addr,setAddr]=useState({method:"delivery",governorate:"",area:"",block:"",street:"",house:"",notes:""}),[edit,setEdit]=useState(false),[agree,setAgree]=useState(false),[busy,setBusy]=useState(false),[err,setErr]=useState(""),rid=useRef(uid());
 const numberChoice=j.customer==="existing"&&pu.type==="plan"&&me.line?.type==="postpaid"?"existing":"standard";
 useEffect(()=>{api("/api/account/address").then(d=>{const a=d.address;if(a)setAddr(x=>({...x,governorate:GOVS.includes(a.gov)?a.gov:"",area:a.area||"",block:a.block||"",street:a.street||"",house:[a.building,a.floor&&`floor ${a.floor}`].filter(Boolean).join(", ")}));else setEdit(true);}).catch(()=>setEdit(true));},[]);
 const set=k=>e=>setAddr(a=>({...a,[k]:e.target.value}));
 const complete=addr.governorate&&(addr.method==="pickup"||(addr.area&&addr.block&&addr.street&&addr.house));
 async function place(){setBusy(true);setErr("");try{const {order}=await api("/api/orders",{requestId:rid.current,item:{route:j.route,capacity:j.capacity,colour:j.colour,purchase:j.purchase},number:numberChoice,delivery:addr});act({order},"Continue to payment");}catch(e){setErr(e.message);}finally{setBusy(false);}}
 return <div className="hcc-card hcc-cart"><Tag/>
  <div className="hcc-line"><Img src={q.device.image} alt={q.device.title}/><div><strong>{q.device.title}</strong><small>{q.capacity} · {q.colour} · {STOCK[q.stock]}</small><small>{purchaseLine(pu)}</small></div></div>
  <dl className="hcc-sum">
   {pu.type==="plan"&&<><div><dt>Plan</dt><dd>KD {kd(pu.planPrice)}/mo</dd></div><div><dt>Device instalment</dt><dd>KD {kd(pu.deviceRent)}/mo × {pu.months}</dd></div><div><dt>Monthly total</dt><dd>KD {kd(pu.monthly)}/mo</dd></div></>}
   {pu.type==="zeed"&&<div><dt>Device instalment</dt><dd>KD {kd(pu.deviceRent)}/mo × {pu.months}</dd></div>}
   <div className="is-total"><dt>Due today</dt><dd>KD {kd(pu.dueToday)}</dd></div></dl>
  {pu.type==="plan"&&pu.benefits?.length>0&&<p className="hcc-free">{pu.benefits.slice(0,3).map(b=>`${b.value} ${b.label}`).join(" · ")}</p>}
  <section><h4>Your details</h4><p className="hcc-masked">{me.name||"—"}<br/>{me.mobileMasked&&<span dir="ltr">{me.mobileMasked}</span>}{me.civilMasked&&<> · Civil ID <span dir="ltr">{me.civilMasked}</span></>}</p>
   <p className="hcc-note">{numberChoice==="existing"?"The plan applies to your current number.":j.customer==="existing"?"Your current line stays as it is.":j.customer==="new"?"A new stc number is issued with this order.":"Device only, no new line."}</p></section>
  <section><h4>Delivery</h4><div className="hcc-chips">{[["delivery","Home delivery"],["pickup","Store pickup"]].map(([k,l])=><button type="button" key={k} className={addr.method===k?"is-on":""} aria-pressed={addr.method===k} disabled={!live} onClick={()=>setAddr(a=>({...a,method:k}))}>{l}</button>)}</div>
   {!edit&&addr.method==="delivery"&&complete?<p className="hcc-masked">{addr.area}, block {addr.block}, {addr.street}, {addr.house}, {addr.governorate} {live&&<button type="button" className="hcc-link" onClick={()=>setEdit(true)}>Edit</button>}</p>:
   <div className="hcc-form"><label>Governorate<select value={addr.governorate} onChange={set("governorate")} disabled={!live}><option value="">Choose</option>{GOVS.map(g=><option key={g}>{g}</option>)}</select></label>
    {addr.method==="delivery"&&<><label>Area<input value={addr.area} onChange={set("area")} disabled={!live} autoComplete="address-level3"/></label><label>Block<input value={addr.block} onChange={set("block")} disabled={!live} inputMode="numeric"/></label><label>Street<input value={addr.street} onChange={set("street")} disabled={!live}/></label><label>House / building<input value={addr.house} onChange={set("house")} disabled={!live}/></label></>}</div>}
  </section>
  <label className="hcc-consent"><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)} disabled={!live}/> <span>I agree to the <a href="https://www.stc.com.kw/en/contract-terms-and-conditions" target="_blank" rel="noreferrer">contract terms</a> and <a href="https://www.stc.com.kw/en/payment-terms-and-conditions" target="_blank" rel="noreferrer">payment terms</a>.</span></label>
  {err&&<p className="hcc-err" role="alert">{err}</p>}
  {live&&<button className="hcc-btn" disabled={!agree||!complete||busy} onClick={place}>{busy?"Reserving…":!complete?"Add your delivery details":!agree?"Agree to the terms to continue":`Continue to payment · KD ${kd(pu.dueToday)}`}</button>}
  <small className="hcc-fine">Prices from the stc catalogue captured {q.pricesRecordedAt?new Date(q.pricesRecordedAt).toLocaleDateString("en-GB"):"recently"}, re-checked on the server.</small>
 </div>;
}
const METHODS=[["knet","KNET"],["card","Credit / debit card"],["applepay","Apple Pay"],["gpay","Google Pay"]];
function Payment({j,live,act,say}){
 const order=j.order,[method,setMethod]=useState(""),[state,setState]=useState("choose"),[err,setErr]=useState(""),[apple,setApple]=useState(false),busy=useRef(false);
 useEffect(()=>{setApple(Boolean(window.ApplePaySession));},[]);
 const methods=METHODS.filter(([k])=>k!=="applepay"||apple);
 async function pay(outcome){if(busy.current)return;busy.current=true;setState("processing");setErr("");
  try{const {order:o}=await api(`/api/orders/${order.id}/pay`,{method,outcome});act({order:o},null);}
  catch(e){if(e.status===402){setState("failed");setErr(e.message);}
   else{setState("pending");try{const {order:o}=await api(`/api/orders/${order.id}`);if(o.paid)act({order:o},null);else{setState("failed");setErr("We couldn't confirm the payment, and the order shows no charge. You can try again safely.");}}catch{setErr("We're still checking this payment. Please don't pay again yet; check your order status in a minute.");}}}
  finally{busy.current=false;}}
 if(!live)return null;
 return <div className="hcc-card hcc-pay"><Tag/>
  <div className="hcc-sum"><div className="is-total"><dt>Order {order.id}</dt><dd>KD {kd(order.amountDue)}</dd></div></div>
  {state==="choose"&&<><div className="hcc-methods" role="radiogroup" aria-label="Payment method">{methods.map(([k,l])=><label key={k} className={method===k?"is-on":""}><input type="radio" name={`pm-${order.id}`} checked={method===k} onChange={()=>setMethod(k)}/>{l}</label>)}</div>
   <button className="hcc-btn" disabled={!method} onClick={()=>setState("gateway")}>Pay KD {kd(order.amountDue)}</button></>}
  {state==="gateway"&&<div className="hcc-gateway" role="group" aria-label="Preview payment gateway"><strong>Preview payment gateway</strong><p>No card details are collected and nothing is charged. Choose what the gateway answers:</p>
   <div><button className="hcc-btn" onClick={()=>pay("approve")}>Approve payment</button><button className="hcc-ghost" onClick={()=>pay("decline")}>Decline</button><button className="hcc-ghost" onClick={()=>{setState("cancelled");}}>Cancel</button></div></div>}
  {state==="processing"&&<p className="hcc-loading" role="status">Processing your payment… please don't close the chat.</p>}
  {state==="pending"&&<p className="hcc-loading" role="status">{err||"Confirming your payment with the bank…"}</p>}
  {(state==="failed"||state==="cancelled")&&<div className="hcc-recover" role="alert"><strong>{state==="cancelled"?"Payment cancelled":"Payment didn't go through"}</strong><p>{state==="cancelled"?"You haven't been charged. Your order is saved, so you can pay when you're ready.":err}</p>
   <div><button className="hcc-btn" onClick={()=>setState("gateway")}>Try again</button><button className="hcc-ghost" onClick={()=>{setMethod("");setState("choose");}}>Change method</button><button className="hcc-ghost" onClick={()=>act({purchase:undefined,quote:undefined,order:undefined},"Review my order")}>Review order</button><button className="hcc-ghost" onClick={()=>say("Your order "+order.id+" is saved and hasn't been charged. You can create a support request here and the team will get back to you.",{type:"support"})}>Get help</button></div></div>}
 </div>;
}
function receipt(o){
 const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
 const html=`<!doctype html><meta charset="utf-8"><title>Receipt ${esc(o.id)}</title><style>body{font-family:Arial,sans-serif;max-width:560px;margin:32px auto;color:#25143a}h1{color:#4f008c}td{padding:6px 0;border-bottom:1px solid #eee}td:last-child{text-align:right}.p{background:#fff4d6;padding:10px;border-radius:6px}</style>
<h1>stc order receipt</h1><p class="p"><b>Preview receipt.</b> This is not a real transaction and no money was taken.</p><table style="width:100%">
<tr><td>Order</td><td>${esc(o.id)}</td></tr><tr><td>Date</td><td>${esc(o.createdAtKuwait)}</td></tr><tr><td>Item</td><td>${esc(o.device?.title)} ${esc(o.capacity)} ${esc(o.colour)}</td></tr>
<tr><td>Option</td><td>${esc(o.summary?.join(" · "))}</td></tr><tr><td>Paid</td><td>KD ${esc(kd(o.amountDue))}</td></tr><tr><td>Method</td><td>${esc(o.payment?.method)}</td></tr><tr><td>Reference</td><td>${esc(o.payment?.reference)}</td></tr><tr><td>Name</td><td>${esc(o.contact?.name)}</td></tr></table><p><button onclick="print()">Print</button></p>`;
 const url=URL.createObjectURL(new Blob([html],{type:"text/html"}));window.open(url,"_blank","noopener");setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function Timeline({o}){return <ol className="hcc-timeline">{o.timeline.map(s=><li key={s.label} className={s.done?"is-done":""}><span/>{s.label}{s.atKuwait&&<small>{s.atKuwait}</small>}</li>)}</ol>;}
function Confirmation({w,act}){
 const o=w.order;
 return <div className="hcc-card hcc-done"><Tag/><div className="hcc-tick" aria-hidden="true">✓</div><strong>Order {o.id}</strong>
  <div className="hcc-line"><Img src={o.device?.image} alt={o.device?.title}/><div><strong>{o.device?.title}</strong><small>{o.capacity} · {o.colour}</small><small>{o.summary?.join(" · ")}</small></div></div>
  <dl className="hcc-sum"><div><dt>Paid (preview)</dt><dd>KD {kd(o.amountDue)}</dd></div>{o.monthly>0&&<div><dt>Then monthly</dt><dd>KD {kd(o.monthly)}/mo</dd></div>}<div><dt>Reference</dt><dd>{o.payment?.reference}</dd></div><div><dt>{o.fulfilment?.method==="pickup"?"Pickup":"Delivery"}</dt><dd>{o.fulfilment?.governorate}</dd></div></dl>
  <Timeline o={o}/>
  <div className="hcc-row"><button className="hcc-btn" onClick={()=>act({},null,{type:"orders",orderId:o.id})}>Track order</button><button className="hcc-ghost" onClick={()=>receipt(o)}>View receipt</button></div>
 </div>;
}
/* Order tracking: the signed-in customer's orders, filtered by what they asked about. Asks to sign in first. */
function Orders({w,live,say}){
 const [state,setState]=useState({loading:true}),load=()=>api("/api/orders").then(d=>setState({orders:d.orders})).catch(e=>setState(e.status===401?{signin:true}:{error:e.message}));
 useEffect(()=>{load();},[]);// eslint-disable-line
 if(state.loading)return <p className="hcc-loading" role="status">Looking up your orders…</p>;
 if(state.signin)return live?<div className="hcc-card"><Tag/><p className="hcc-note">To show your orders I need to verify you. Preview sign-in: use code 1234.</p><AccountSignIn mode="existing" demo onDone={()=>{setState({loading:true});load();}}/></div>:<p className="hcc-note">Sign-in needed to show orders.</p>;
 if(state.error)return <p className="hcc-err" role="alert">{state.error} <button className="hcc-link" onClick={()=>{setState({loading:true});load();}}>Retry</button></p>;
 const k=String(w.keyword||"").toLowerCase(),all=state.orders||[];
 const shown=w.orderId?all.filter(o=>o.id===w.orderId):k?all.filter(o=>`${o.device?.title} ${o.device?.brand}`.toLowerCase().includes(k)):all;
 if(!all.length)return <p className="hcc-note">You don't have any orders yet. <a href="/en/order-tracking">Track with an order number</a></p>;
 const list=shown.length?shown:all;
 return <div className="hcc-orders">{!shown.length&&<p className="hcc-note">I couldn't find {w.orderId||`a ${w.keyword} order`}, so here are all your orders.</p>}{list.length>1&&<p className="hcc-note">You have {list.length} orders{k&&shown.length?` matching “${w.keyword}”`:""}:</p>}
  {list.slice(0,5).map(o=><details key={o.id} className="hcc-card hcc-order" open={list.length===1}><summary><Img src={o.device?.image} alt=""/><span><strong>{o.device?.title}</strong><small>{o.id} · {o.createdAtKuwait}</small></span><em className={o.paid?"is-in":"is-out"}>{o.status}</em></summary>
   <p className="hcc-note">{[o.capacity!=="Standard"&&o.capacity,o.colour,...(o.summary||[])].filter(Boolean).join(" · ")}</p><Timeline o={o}/>{!o.paid&&<p className="hcc-note">This order is waiting for payment and hasn't been charged.</p>}</details>)}
  <small className="hcc-fine">Preview order records. Delivery steps are simulated.</small></div>;
}
function PayWidget({w,live,say,push}){
 const [otp,setOtp]=useState(""),[err,setErr]=useState(""),[done,setDone]=useState(false),[busy,setBusy]=useState(false);
 async function onPay(items,total){try{const d=await api("/api/pay",{items,total});setDone(true);push(`Your payment request for KD ${kd(d.total)} is ready. Open the secure payment screen to finish.`,{type:"paylink",link:d.link,total:d.total,id:d.id});}catch(e){say(e.message);}}
 if(w.verify)return live?<form className="hcc-card" onSubmit={async e=>{e.preventDefault();setBusy(true);setErr("");try{const d=await api("/api/pay/lookup",{civilId:w.civilId,otp});push(`I found ${d.lines.length} number${d.lines.length>1?"s":""} on this Civil ID.`,{type:"pay",lines:d.lines});}catch(x){setErr(x.message);}finally{setBusy(false);}}}><Tag/><label className="hcc-form">Code sent to <span dir="ltr">{w.mobileMasked}</span> (preview: 1234)<input value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,"").slice(0,6))} inputMode="numeric" autoComplete="one-time-code" autoFocus/></label>{err&&<p className="hcc-err" role="alert">{err}</p>}<button className="hcc-btn" disabled={busy||otp.length<3}>Verify</button></form>:null;
 return <div className="ak-scope hcc-paywrap"><Tag/>{w.lines.length===1?<PayLine line={w.lines[0]} onPay={onPay} done={done||!live}/>:<PayLines lines={w.lines} onPay={onPay} done={done||!live}/>}</div>;
}
export function Widget(props){
 const {w}=props;
 switch(w.type){
  case "brands":return <Brands {...props}/>;
  case "models":return <Models {...props}/>;
  case "variant":return props.live?<Variant {...props}/>:null;
  case "customer":return <Customer {...props}/>;
  case "signin":return <SignIn {...props}/>;
  case "offers":return props.live?<Offers {...props}/>:null;
  case "quote":return <Quote {...props}/>;
  case "cart":return props.live&&props.j.quote?<Cart {...props}/>:null;
  case "payment":return props.j.order&&!props.j.order.paid?<Payment {...props}/>:null;
  case "confirmation":return <Confirmation {...props}/>;
  case "orders":return <Orders {...props}/>;
  case "pay":return <PayWidget {...props}/>;
  case "support":return <button className="hcc-ghost" onClick={props.onSupport}>Create a support request</button>;
  case "paylink":return <div className="hcc-card"><Tag/><a className="hcc-btn" href={w.link}>Open payment screen · KD {kd(w.total)}</a><small className="hcc-fine">Request {w.id}. The payment screen is a preview gateway: nothing is charged.</small></div>;
  default:return null;
 }
}
export {fmtMobile,alternatives};

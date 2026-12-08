"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {AccountSignIn,refreshAccount,signOutAccount,useAccount} from "../account";
import {KD,STATUS,buyable} from "../AkDevices";
import {cartFromDeepLink,clearCart,readCart,saveCart} from "./cart";

/*
 Cart → sign in (OTP / Civil ID, or guest with Civil ID) → delivery → payment (demo gateway) → success → tracking.
 Selections from the chatbot or product page arrive preselected and stay editable. Prices come from the server.
*/
const STEPS=[["cart","Cart"],["auth","Sign in"],["delivery","Delivery"],["pay","Payment"],["done","Confirmation"]];
const GOVS=["Capital","Hawalli","Farwaniya","Ahmadi","Jahra","Mubarak Al-Kabeer"];
const PAY=[["knet","KNET","Pay with your Kuwaiti debit card"],["card","Credit or debit card","Visa or Mastercard"],["applepay","Apple Pay","On supported devices"]];
const rid=()=>(crypto.randomUUID?.()||`${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g,"");
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("stc:analytics",{detail:{event,journey_name:"device_checkout",...detail}}));}catch{}};
const I=({d,...p})=> <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}><path d={d}/></svg>;
const P={check:"m5 12 4.5 4.5L19 7",arrow:"M5 12h14m-6-6 6 6-6 6",back:"M19 12H5m6-6-6 6 6 6",lock:"M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",truck:"M3 6h11v9H3zM14 9h4l3 3v3h-7M7 18a2 2 0 1 0 0 .1M17 18a2 2 0 1 0 0 .1",store:"M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6",sim:"M8 3h8l4 4v14H4V7zM8 11h8v6H8z",chat:"M21 11a9 9 0 0 1-9 9H3l2-4a9 9 0 1 1 16-5Z"};

/* Keep a selection valid when storage/colour/type changes; returns [selection, note]. */
export function normalise(sel,d){
 let note="";const cap=d.capacities.find(c=>c.label===sel.capacity)||d.capacities[0];
 let colour=cap.colours.find(c=>c.name===sel.colour);
 if(!colour||!buyable(colour.status)){const alt=cap.colours.find(c=>buyable(c.status))||colour||cap.colours[0];if(colour&&alt.name!==colour.name)note=`${colour.name} isn’t in stock for ${cap.label}, so we picked ${alt.name}.`;colour=alt;}
 const types=[cap.plans.length&&"plan",cap.zeed.length&&"zeed",cap.cashEligible&&"cash"].filter(Boolean);
 let p={...sel.purchase};if(!types.includes(p.type))p={type:types[0]||"plan"};
 if(p.type==="plan"&&cap.plans.length){let plan=cap.plans.find(x=>x.id===p.planId);const want=Number(p.months)||24;
  if(!plan){plan=[...cap.plans].sort((a,b)=>a.price-b.price)[0];if(p.planId)note=note||`Your plan isn’t offered with ${cap.label}, so we picked ${plan.name}.`;}
  const term=plan.terms.find(t=>t.months===want)||plan.terms.find(t=>t.months===24)||plan.terms.at(-1);p={type:"plan",planId:plan.id,months:term.months};}
 if(p.type==="zeed"&&cap.zeed.length){const z=cap.zeed.find(x=>x.months===Number(p.months))||[...cap.zeed].sort((a,b)=>a.rent-b.rent)[0];p={type:"zeed",months:z.months};}
 return [{...sel,capacity:cap.label,colour:colour.name,purchase:p,number:sel.number||"standard"},note,types];
}

export default function Checkout(){
 const account=useAccount();
 const [shop,setShop]=useState(null),[sel,setSel]=useState(null),[note,setNote]=useState(""),[quote,setQuote]=useState(null),[quoteErr,setQuoteErr]=useState(""),[step,setStep]=useState("cart");
 const [authMode,setAuthMode]=useState("existing"),[delivery,setDelivery]=useState({method:"delivery",governorate:"",area:"",block:"",street:"",house:"",notes:""}),[contact,setContact]=useState({name:"",mobile:""});
 const [order,setOrder]=useState(null),[busy,setBusy]=useState(false),[err,setErr]=useState(""),[payMethod,setPayMethod]=useState("knet"),[gateway,setGateway]=useState(false),reqId=useRef(null),top=useRef(null);
 useEffect(()=>{fetch("/api/assistant/devices").then(r=>r.json()).then(d=>{setShop(d);const list=Array.isArray(d?.devices)?d.devices:[],linked=cartFromDeepLink(new URLSearchParams(location.search),list),c=linked||readCart(list),dev=c?list.find(x=>x.route===c.route):null;if(dev){const [s,n]=normalise(c,dev);setSel(s);setNote(n);track("cart_viewed",{device:dev.id,from:c.from});if(linked)track("cart_deeplink_opened",{device:dev.id,capacity:s.capacity,colour:s.colour,purchase_type:s.purchase.type,plan_id:s.purchase.planId||"",period:s.purchase.months||null});}else setSel(false);}).catch(()=>setSel(false));},[]);
 const device=useMemo(()=>sel?shop?.devices?.find(d=>d.route===sel.route)||null:null,[sel,shop]); // null, never false: ?. doesn't stop on false
 const cap=device?.capacities.find(c=>c.label===sel.capacity),types=device?normalise(sel,device)[2]:[];
 useEffect(()=>{if(!sel)return;saveCart(sel);setQuoteErr("");const ctl=new AbortController();
  fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({quote:true,item:sel}),signal:ctl.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);setQuote(d.quote);}).catch(e=>{if(e.name!=="AbortError"){setQuote(null);setQuoteErr(e.message||"We couldn’t price this selection.");}});
  return()=>ctl.abort();},[sel]);
 const change=patch=>{const [s,n]=normalise({...sel,...patch,purchase:{...sel.purchase,...(patch.purchase||{})}},device);setSel(s);setNote(n);reqId.current=null;setOrder(null);track("cart_option_changed",{field:Object.keys(patch)[0]});};
 const go=s=>{setErr("");setStep(s);requestAnimationFrame(()=>top.current?.scrollIntoView({behavior:"smooth",block:"start"}));track("checkout_step_viewed",{checkout_step:s});};
 const signedIn=Boolean(account);
 async function placeOrder(e){e.preventDefault();setErr("");
  const needContact=account?.kind==="civil";
  if(!delivery.governorate){setErr("Choose a governorate.");return;}
  if(delivery.method==="delivery"&&(!delivery.area.trim()||!delivery.block.trim()||!delivery.street.trim()||!delivery.house.trim())){setErr("Enter the area, block, street and house for delivery.");return;}
  if(needContact&&(contact.name.trim().split(/\s+/).length<2||!/^[4569]\d{7}$/.test(contact.mobile))){setErr("Enter the full name and mobile number for this order.");return;}
  setBusy(true);reqId.current ||= rid();
  try{const r=await fetch("/api/orders",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId:reqId.current,item:sel,number:sel.number,delivery,contactName:contact.name,contactMobile:contact.mobile})});const d=await r.json();
   if(r.status===401){await refreshAccount();go("auth");throw new Error(d.error);}if(!r.ok)throw new Error(d.error);setOrder(d.order);track("checkout_order_created",{order:d.order.id});go("pay");}
  catch(x){setErr(x.message||"We couldn’t create your order.");}finally{setBusy(false);}}
 async function pay(outcome){setBusy(true);setErr("");
  try{const r=await fetch(`/api/orders/${order.id}/pay`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({method:payMethod,outcome})});const d=await r.json();if(!r.ok)throw new Error(d.error);
   setOrder(d.order);setGateway(false);clearCart();track("checkout_paid",{order:d.order.id,method:payMethod});
   try{sessionStorage.setItem("akb-note",JSON.stringify({text:`Your order ${d.order.id} is confirmed. Ask me to track it anytime.`,at:Date.now()}));}catch{}
   go("done");}
  catch(x){setGateway(false);setErr(x.message);track("checkout_payment_failed",{method:payMethod});}finally{setBusy(false);}}

 if(sel===null)return <main className="ck" ref={top}><div className="ck-loading"><span className="ck-spin"/>Loading your cart…</div></main>;
 if(sel===false&&step!=="done")return <main className="ck" ref={top}><section className="ck-empty"><span><I d={P.sim}/></span><h1>Your cart is empty</h1><p>Ask stc AI to find a device, or browse the e-store.</p><div><button type="button" className="ck-btn" onClick={()=>window.dispatchEvent(new CustomEvent("stc-ai-open-chat",{detail:{query:"Help me choose a phone"}}))}><I d={P.chat}/>Ask stc AI</button><a className="ck-btn is-ghost" href="/en/e-store/grid/all">Shop devices</a></div></section></main>;
 const idx=STEPS.findIndex(([k])=>k===step),plan=sel.purchase.type==="plan"&&cap?.plans.find(p=>p.id===sel.purchase.planId),colours=cap?.colours||[];
 const summary=<aside className="ck-summary" aria-label="Order summary">
  <h2>Order summary</h2>
  <div className="ck-sum-item"><span className="ck-img">{(quote?.device.image||device?.image)&&<img src={quote?.device.image||device.image} alt=""/>}</span><div><strong>{device.title}</strong><small>{sel.capacity!=="Standard"?`${sel.capacity} · `:""}{sel.colour}</small></div></div>
  {quote&&<dl>
   {quote.purchase.type==="plan"&&<><div><dt>{quote.purchase.planName}</dt><dd>{KD(quote.purchase.planPrice)}/mo</dd></div><div><dt>Device instalment · {quote.purchase.months} months</dt><dd>{KD(quote.purchase.deviceRent)}/mo</dd></div></>}
   {quote.purchase.type==="zeed"&&<div><dt>zeed · {quote.purchase.months} months</dt><dd>{KD(quote.purchase.deviceRent)}/mo</dd></div>}
   {quote.purchase.type!=="cash"&&<div className="is-total"><dt>Monthly total</dt><dd>{KD(quote.purchase.monthly)}</dd></div>}
   <div><dt>Number</dt><dd>{sel.number==="existing"?"Current stc number":"Standard number · free"}</dd></div>
   <div><dt>Delivery</dt><dd>Free</dd></div>
   <div className="is-due"><dt>Due today</dt><dd>{KD(quote.purchase.dueToday)}</dd></div>
  </dl>}
  {quote&&quote.purchase.type!=="cash"&&<small className="ck-fine">Preview: the first month is paid at checkout. Prices as recorded on the stc website{shop?.updatedAt?` on ${new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeZone:"Asia/Kuwait"}).format(new Date(shop.updatedAt))}`:""}.</small>}
  {quoteErr&&<p className="ck-err" role="alert">{quoteErr}</p>}
  {account&&step!=="done"&&<p className="ck-who"><I d={P.check}/>Signed in{account.preferredName?` as ${account.preferredName}`:" with Civil ID"} · <button type="button" onClick={async()=>{await signOutAccount();if(step!=="cart")go("auth");}}>Sign out</button></p>}
 </aside>;
 return <main className="ck" ref={top}>
  <ol className="ck-steps" aria-label="Checkout progress">{STEPS.map(([k,label],i)=><li key={k} className={i<idx?"is-done":i===idx?"is-on":""} aria-current={i===idx?"step":undefined}><i>{i<idx?<I d={P.check}/>:i+1}</i>{label}</li>)}</ol>
  {step==="done"?<Success order={order} account={account}/>:<div className="ck-grid"><section className="ck-main">
   {step==="cart"&&<>
    <header className="ck-head"><small>stc e-store</small><h1>Your cart</h1>{sel.from==="chat"&&<p className="ck-from"><I d={P.chat}/>Your choices from stc AI are already selected. Change anything you like.</p>}</header>
    {note&&<p className="ck-note" role="status">{note}</p>}
    <article className="ck-card ck-device"><span className="ck-img is-lg">{(colours.find(c=>c.name===sel.colour)?.image||device.image)&&<img src={colours.find(c=>c.name===sel.colour)?.image||device.image} alt=""/>}</span>
     <div><small>{device.brand}</small><h2>{device.title}</h2><span className={`ck-stock is-${colours.find(c=>c.name===sel.colour)?.status}`}>{STATUS[colours.find(c=>c.name===sel.colour)?.status]}</span></div></article>
    <fieldset className="ck-card"><legend>Colour <b>{sel.colour}</b></legend><div className="ck-swatches">{colours.map(c=><button type="button" key={c.name} className={sel.colour===c.name?"is-on":""} disabled={!buyable(c.status)} aria-pressed={sel.colour===c.name} onClick={()=>change({colour:c.name})} title={`${c.name} · ${STATUS[c.status]}`}><i style={{background:c.code||"#ccc"}}/>{c.name}{!buyable(c.status)&&<small>Out of stock</small>}</button>)}</div></fieldset>
    {device.capacities.length>1&&<fieldset className="ck-card"><legend>Storage <b>{sel.capacity}</b></legend><div className="ck-chips">{device.capacities.map(c=><button type="button" key={c.label} className={sel.capacity===c.label?"is-on":""} aria-pressed={sel.capacity===c.label} disabled={!c.colours.some(x=>buyable(x.status))} onClick={()=>change({capacity:c.label})}>{c.label}</button>)}</div></fieldset>}
    <fieldset className="ck-card"><legend>How would you like to pay?</legend>
     <div className="ck-tabs" role="radiogroup">{[["plan","With a plan"],["zeed","With zeed"],["cash","Cash"]].filter(([k])=>types.includes(k)).map(([k,l])=><button type="button" role="radio" key={k} aria-checked={sel.purchase.type===k} className={sel.purchase.type===k?"is-on":""} onClick={()=>change({purchase:{type:k}})}>{l}</button>)}</div>
     {sel.purchase.type==="plan"&&<>
      <div className="ck-chips is-terms" role="radiogroup" aria-label="Commitment">{[...new Set(cap.plans.flatMap(p=>p.terms.map(t=>t.months)))].sort((a,b)=>a-b).map(m=><button type="button" role="radio" key={m} aria-checked={sel.purchase.months===m} className={sel.purchase.months===m?"is-on":""} disabled={!plan?.terms.some(t=>t.months===m)&&!cap.plans.some(p=>p.terms.some(t=>t.months===m))} onClick={()=>{const keep=plan?.terms.some(t=>t.months===m)?plan:cap.plans.filter(p=>p.terms.some(t=>t.months===m)).sort((a,b)=>a.price-b.price)[0];change({purchase:{type:"plan",planId:keep.id,months:m}});}}>{m} months</button>)}</div>
      <div className="ck-plans" role="radiogroup" aria-label="Plan">{cap.plans.map(p=>({p,t:p.terms.find(t=>t.months===sel.purchase.months)})).filter(x=>x.t).sort((a,b)=>(a.p.price+a.t.rent)-(b.p.price+b.t.rent)).map(({p,t})=><label key={p.id} className={`ck-plan ${sel.purchase.planId===p.id?"is-on":""}`}><input type="radio" name="plan" checked={sel.purchase.planId===p.id} onChange={()=>change({purchase:{type:"plan",planId:p.id,months:t.months}})}/>
       <span className="ck-plan-top"><strong>{p.name}</strong><b>{KD(p.price+t.rent)}<small>/mo</small></b></span><small>Plan {KD(p.price)} + device {KD(t.rent)} · {t.months}-month commitment{p.youth?" · Youth eligibility applies":""}</small>
       <span className="ck-benefits">{p.benefits.slice(0,4).map(b=><span key={b.label}><b>{b.value}</b> {b.label}</span>)}</span></label>)}</div></>}
     {sel.purchase.type==="zeed"&&<div className="ck-chips is-terms">{cap.zeed.map(z=><button type="button" key={z.months} className={sel.purchase.months===z.months?"is-on":""} onClick={()=>change({purchase:{type:"zeed",months:z.months}})}>{z.months} months · {KD(z.rent)}/mo</button>)}<small className="ck-fine">zeed adds the device instalment to your stc line{cap.zeed[0]?.plan?` (with ${cap.zeed[0].plan})`:""}.</small></div>}
     {sel.purchase.type==="cash"&&<p className="ck-fine">One payment of {KD(cap.cash)}. No plan or commitment.</p>}
    </fieldset>
    {sel.purchase.type!=="cash"&&<fieldset className="ck-card"><legend>Your number</legend>
     <label className={`ck-opt ${sel.number!=="existing"?"is-on":""}`}><input type="radio" name="num" checked={sel.number!=="existing"} onChange={()=>change({number:"standard"})}/><span><strong>Standard number</strong><small>Free. A new stc number is assigned when your line is activated.</small></span></label>
     <label className={`ck-opt ${sel.number==="existing"?"is-on":""} ${account?.kind==="account"?"":"is-off"}`}><input type="radio" name="num" disabled={account?.kind!=="account"} checked={sel.number==="existing"} onChange={()=>change({number:"existing"})}/><span><strong>Use my current stc number</strong><small>{account?.kind==="account"?`Add this device to ${account.mobileMasked}.`:"Sign in with your stc mobile number to use it."}</small></span></label>
    </fieldset>}
    <div className="ck-actions"><button type="button" className="ck-btn is-wide" disabled={!quote} onClick={()=>{track("checkout_started",{device:device.id});go(signedIn?"delivery":"auth");}}>Continue to checkout<I d={P.arrow}/></button></div>
   </>}
   {step==="auth"&&<>
    <header className="ck-head"><button type="button" className="ck-back" onClick={()=>go("cart")}><I d={P.back}/>Back to cart</button><h1>Sign in to continue</h1><p>Existing customers sign in with their mobile number or Civil ID. New customers verify with their Civil ID before payment.</p></header>
    {signedIn?<div className="ck-card"><p className="ck-who"><I d={P.check}/>You’re signed in{account.preferredName?` as ${account.name}`:""}.</p><button type="button" className="ck-btn" onClick={()=>go("delivery")}>Continue<I d={P.arrow}/></button></div>
    :<><div className="ck-tabs is-big" role="tablist"><button type="button" role="tab" aria-selected={authMode==="existing"} className={authMode==="existing"?"is-on":""} onClick={()=>setAuthMode("existing")}><strong>I’m an stc customer</strong><small>Mobile number & OTP, or Civil ID</small></button><button type="button" role="tab" aria-selected={authMode==="guest"} className={authMode==="guest"?"is-on":""} onClick={()=>setAuthMode("guest")}><strong>I’m new to stc</strong><small>Continue as a guest with Civil ID</small></button></div>
     <div className="ck-card"><AccountSignIn key={authMode} mode={authMode} onDone={c=>{track("checkout_signed_in",{kind:c.kind});go("delivery");}}/></div></>}
   </>}
   {step==="delivery"&&<form onSubmit={placeOrder} noValidate>
    <header className="ck-head"><button type="button" className="ck-back" onClick={()=>go("cart")}><I d={P.back}/>Back to cart</button><h1>Delivery</h1></header>
    <div className="ck-tabs is-big" role="radiogroup">{[["delivery","Home delivery",P.truck,"Free · 1–3 working days"],["pickup","Pick up at an stc store",P.store,"Free · choose a governorate"]].map(([k,l,ic,s])=><button type="button" role="radio" key={k} aria-checked={delivery.method===k} className={delivery.method===k?"is-on":""} onClick={()=>setDelivery(d=>({...d,method:k}))}><I d={ic}/><strong>{l}</strong><small>{s}</small></button>)}</div>
    <div className="ck-card ck-form">
     <label>Governorate<select value={delivery.governorate} onChange={e=>setDelivery(d=>({...d,governorate:e.target.value}))}><option value="">Choose…</option>{GOVS.map(g=><option key={g}>{g}</option>)}</select></label>
     {delivery.method==="delivery"&&<div className="ck-two"><label>Area<input value={delivery.area} onChange={e=>setDelivery(d=>({...d,area:e.target.value}))} autoComplete="address-level2"/></label><label>Block<input value={delivery.block} onChange={e=>setDelivery(d=>({...d,block:e.target.value}))} inputMode="numeric"/></label><label>Street<input value={delivery.street} onChange={e=>setDelivery(d=>({...d,street:e.target.value}))} autoComplete="address-line1"/></label><label>House / building<input value={delivery.house} onChange={e=>setDelivery(d=>({...d,house:e.target.value}))} autoComplete="address-line2"/></label><label className="is-full">Delivery notes <small>(optional)</small><input value={delivery.notes} onChange={e=>setDelivery(d=>({...d,notes:e.target.value}))} maxLength={200}/></label></div>}
     {account?.kind==="civil"&&<div className="ck-two"><label>Full name<input value={contact.name} onChange={e=>setContact(c=>({...c,name:e.target.value}))} autoComplete="name"/></label><label>Contact mobile<input value={contact.mobile} onChange={e=>setContact(c=>({...c,mobile:e.target.value.replace(/\D/g,"").slice(0,8)}))} inputMode="numeric" placeholder="5XXX XXXX"/></label></div>}
    </div>
    {err&&<p className="ck-err" role="alert">{err}</p>}
    <div className="ck-actions"><button className="ck-btn is-wide" disabled={busy}>{busy?<><span className="ck-spin"/>Preparing your order…</>:<>Continue to payment<I d={P.arrow}/></>}</button></div>
   </form>}
   {step==="pay"&&order&&<>
    <header className="ck-head"><button type="button" className="ck-back" onClick={()=>go("delivery")}><I d={P.back}/>Back</button><h1>Payment</h1><p>Order <b>{order.id}</b> · {order.fulfilment.method==="delivery"?`Delivery to ${order.fulfilment.area}, ${order.fulfilment.governorate}`:`Pickup in ${order.fulfilment.governorate}`}</p></header>
    <div className="ck-card" role="radiogroup" aria-label="Payment method">{PAY.map(([k,l,s])=><label key={k} className={`ck-opt ${payMethod===k?"is-on":""}`}><input type="radio" name="pay" checked={payMethod===k} onChange={()=>setPayMethod(k)}/><span><strong>{l}</strong><small>{s}</small></span></label>)}</div>
    {err&&<p className="ck-err" role="alert">{err}</p>}
    <div className="ck-actions"><button type="button" className="ck-btn is-wide" onClick={()=>{setGateway(true);track("checkout_payment_opened",{method:payMethod});}}><I d={P.lock}/>Pay {KD(order.amountDue)} securely</button></div>
    <small className="ck-fine is-center">You’ll confirm the payment on the {PAY.find(x=>x[0]===payMethod)[1]} page.</small>
    {gateway&&<div className="ck-gw-back" role="presentation"><section className="ck-gw" role="dialog" aria-modal="true" aria-labelledby="ck-gw-t"><header><I d={P.lock}/><span>{PAY.find(x=>x[0]===payMethod)[1]} · secure payment</span></header>
     <h2 id="ck-gw-t">Confirm payment of {KD(order.amountDue)}</h2><p>Merchant: stc Kuwait · Order {order.id}</p>
     <p className="ck-demo">Preview payment: no card details are collected and no money is charged.</p>
     <div className="ck-gw-acts"><button type="button" className="ck-btn" disabled={busy} onClick={()=>pay("approve")}>{busy?<><span className="ck-spin"/>Processing…</>:"Approve payment"}</button><button type="button" className="ck-btn is-ghost" disabled={busy} onClick={()=>pay("cancel")}>Cancel</button></div></section></div>}
   </>}
  </section>{summary}</div>}
 </main>;
}

function Success({order,account}){
 if(!order)return null;
 return <section className="ck-done">
  <span className="ck-done-ico"><I d={P.check}/></span>
  <h1>Thank you{account?.preferredName?`, ${account.preferredName}`:""}! Your order is confirmed.</h1>
  <p>Keep your order number to track your order. Contact number: {order.contact.mobileMasked}.</p>
  <div className="ck-ref"><small>Order number</small><b>{order.id}</b><small>Payment {order.payment?.reference} · {KD(order.payment?.amount||0)}</small></div>
  <article className="ck-card ck-done-item"><span className="ck-img">{order.device.image&&<img src={order.device.image} alt=""/>}</span><div><strong>{order.device.title}</strong><small>{order.capacity!=="Standard"?`${order.capacity} · `:""}{order.colour}</small><small>{order.purchase.type==="plan"?`${order.purchase.planName} · ${order.purchase.months} months · ${KD(order.purchase.monthly)}/mo`:order.purchase.type==="zeed"?`zeed · ${order.purchase.months} months · ${KD(order.purchase.monthly)}/mo`:`Cash · ${KD(order.purchase.cash)}`}</small><small>{order.number.type==="existing"?"On your current stc number":"Standard number (assigned at activation)"}</small></div></article>
  <Timeline steps={order.timeline}/>
  <div className="ck-actions is-row"><a className="ck-btn" href={`/en/order-tracking?ref=${encodeURIComponent(order.id)}`}>Track your order<I d={P.arrow}/></a><a className="ck-btn is-ghost" href="/en/AK-home1">Back to home</a></div>
 </section>;
}
export function Timeline({steps}){return <ol className="ck-time">{steps.map(s=><li key={s.label} className={s.done?"is-done":""}><i aria-hidden="true">{s.done&&<I d={P.check}/>}</i><span><strong>{s.label}</strong><small>{s.atKuwait||"Pending"}</small></span></li>)}</ol>;}

/* Order tracking page: order number + mobile, or just the order number when signed in as the owner. */
export function OrderTracking(){
 const account=useAccount(),[ref,setRef]=useState(""),[mobile,setMobile]=useState(""),[res,setRes]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false);
 const lookup=async(r=ref,m=mobile)=>{setErr("");if(!/^ORD-\d{4}-\d{6,}$/i.test(r.trim())){setErr("Enter your order number, for example ORD-2026-000001.");return;}setBusy(true);
  try{const x=await fetch("/api/orders/track",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId:r.trim(),mobile:m})});const d=await x.json();if(!x.ok)throw new Error(d.error);setRes(d.order);}catch(e){setRes(null);setErr(e.message);}finally{setBusy(false);}};
 useEffect(()=>{const r=new URLSearchParams(location.search).get("ref")||"";if(r){setRef(r);if(account!==undefined)lookup(r,"");}},[account]);
 useEffect(()=>{if(!res)return;const t=setInterval(()=>lookup(res.id,mobile),30000);return()=>clearInterval(t);},[res?.id]);
 return <main className="ck"><section className="ck-track">
  <header className="ck-head"><small>stc e-store</small><h1>Track your order</h1><p>{account?"Enter your order number.":"Enter your order number and the mobile number used for the order."}</p></header>
  <form className="ck-card ck-form" onSubmit={e=>{e.preventDefault();lookup();}}><div className="ck-two"><label>Order number<input value={ref} onChange={e=>setRef(e.target.value.toUpperCase())} placeholder="ORD-2026-000001"/></label>{!account&&<label>Mobile number<input value={mobile} onChange={e=>setMobile(e.target.value.replace(/\D/g,"").slice(0,8))} inputMode="numeric" placeholder="5XXX XXXX"/></label>}</div>
   {err&&<p className="ck-err" role="alert">{err}</p>}<button className="ck-btn" disabled={busy}>{busy?"Checking…":"Track order"}</button></form>
  {res&&<article className="ck-card ck-track-res" aria-live="polite"><header><div><small>{res.id}</small><strong>{res.device.title}</strong><small>{res.capacity!=="Standard"?`${res.capacity} · `:""}{res.colour} · {res.fulfilment.method==="delivery"?"Home delivery":"Store pickup"} · {res.fulfilment.governorate}</small></div><span className="ck-stock is-in_stock">{res.status}</span></header><Timeline steps={res.timeline}/><small className="ck-fine">Placed {res.createdAtKuwait}. In this preview, delivery steps move forward every 2 minutes after payment.</small></article>}
 </section></main>;
}

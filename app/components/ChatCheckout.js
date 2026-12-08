"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {AccountSignIn,refreshAccount,signOutAccount,useAccount} from "./account";
import {FULFILMENT,NUMBER_TYPES,money,normalise,optionsFor,plansFor,priceOf} from "./akh/planPricing";
import {AREAS,PAYS} from "./akh/GnlStudio";
import {emitChatEvent} from "../lib/chat-analytics";
import {resolvePlan} from "../lib/plan-checkout.js";
export {resolvePlan};

/*
 In-chat purchase journey for mobile plans (master requirement §5): the whole order happens inside the conversation.
 Plan → SIM → Number → Customer → Delivery → Payment → Confirmation, with a compact progress bar that lets the
 customer revisit finished steps. It reuses the site's existing services only:
  - plan catalogue + pricing: /api/assistant/plans + akh/planPricing (same maths as Customize Your Plan)
  - identity: AccountSignIn (OTP for existing customers, Civil ID approval for new ones)
  - order: POST /api/plan-orders  ·  payment: POST /api/orders/{id}/pay  ·  status: GET /api/orders/{id}
 These are the preview services: payment is simulated and nothing is charged. Production needs the approved stc
 identity, number inventory, order and payment APIs (docs/PRODUCTION-INTEGRATIONS.md). Success is only shown after
 the server confirms the order and payment; card details are never asked for in the chat.
*/
// Three steps (two when already signed in): plan & SIM → verify → delivery & pay.
const STEPS=["plan","customer","pay","done"];
const LABEL={plan:"Plan & SIM",customer:"Verify",pay:"Delivery & pay",done:"Done"};
let hubCache=null;
const loadHub=()=>hubCache ||= fetch("/api/assistant/plans").then(r=>{if(!r.ok)throw new Error();return r.json();}).catch(e=>{hubCache=null;throw e;});
const uid=()=>(crypto.randomUUID?.()||`${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9_-]/g,"");
const KD=v=>`KD ${money(v)}`;
async function post(url,body){const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||"Something went wrong. Please try again."),{status:r.status});return d;}

export default function ChatCheckout({plan:input,lang="en",onClose}){
 const ar=lang==="ar",me=useAccount();
 const [hub,setHub]=useState(null),[stores,setStores]=useState([]),[loadErr,setLoadErr]=useState(false);
 const [step,setStep]=useState("plan"),[reached,setReached]=useState(0);
 const [config,setConfig]=useState(null),[simKind,setSimKind]=useState(null),[who,setWho]=useState(null);
 const [details,setDetails]=useState({name:"",mobile:"",email:"",gov:"",area:"",block:"",street:"",building:"",floor:"",notes:""});
 const [pickNumber,setPickNumber]=useState(false);
 // after the purchase: live status, rating, then a friendly close with relevant next offers
 const [after,setAfter]=useState("rate"),[stars,setStars]=useState(0),[note,setNote]=useState(""),[checkedAt,setCheckedAt]=useState("");
 const [payWith,setPayWith]=useState("knet"),[agree,setAgree]=useState(false),[errors,setErrors]=useState({}),[busy,setBusy]=useState(false),[fail,setFail]=useState(""),[order,setOrder]=useState(null);
 const requestId=useRef(uid()),root=useRef(null),started=useRef(false);
 const track=(event,extra={})=>emitChatEvent(event,{category:config?.family||input?.family||"plan",journey:"plan_purchase",step,product_id:config?.planId||"",language:lang,...extra});

 const planKey=[input?.family,input?.id,input?.title,input?.price].join("|");
 useEffect(()=>{let on=true;loadHub().then(d=>{if(!on)return;const r=resolvePlan(d.hub,input||{});setHub(d.hub);setStores(d.stores||[]);
   if(!r){setLoadErr(true);return;}setConfig({family:r.family,planId:r.planId,months:r.months,lines:1,addons:{},extras:{},number:"Purple",fulfilment:"",store:"",gov:""});})
  .catch(()=>on&&setLoadErr(true));return()=>{on=false;};},[planKey]); // only when the plan itself changes: a redraw (e.g. after sign-in) must not reset the order
 // Bring the order card to the top of the chat when it opens and at every step, like a new question.
 const toTop=()=>root.current?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 useEffect(()=>{const t=setTimeout(toTop,60);return()=>clearTimeout(t);},[]);
 useEffect(()=>{if(config&&!started.current){started.current=true;track("chatbot_checkout_started");requestAnimationFrame(()=>toTop());}},[config]);
 // a signed-in customer's details are filled in once (still editable)
 useEffect(()=>{if(!me)return;setDetails(d=>({...d,name:d.name||me.name||"",mobile:d.mobile||me.mobile||"",email:d.email||me.email||""}));},[me]);

 useEffect(()=>{if(step!=="done"||!order?.id)return;const tick=async()=>{try{const r=await fetch(`/api/orders/${encodeURIComponent(order.id)}`,{cache:"no-store"});const d=await r.json();if(r.ok&&d.order){setOrder(d.order);setCheckedAt(new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuwait",hour:"2-digit",minute:"2-digit"}).format(new Date()));}}catch{}};tick();const t=setInterval(tick,20000);return()=>clearInterval(t);},[step,order?.id]);
 // signed-in customers: fill the delivery form from their saved address (guests type it)
 const [prefilled,setPrefilled]=useState(false),askedAddress=useRef(false);
 useEffect(()=>{if(!me||step!=="pay"||askedAddress.current||config?.fulfilment==="esim")return;askedAddress.current=true;
  fetch("/api/account/address",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{const a=d?.address;if(!a)return;
   setDetails(x=>({...x,gov:x.gov||a.gov||"",area:x.area||a.area||"",block:x.block||a.block||"",street:x.street||a.street||"",building:x.building||a.building||"",floor:x.floor||a.floor||""}));
   if(a.gov)setConfig(c=>c?({...c,gov:c.gov||a.gov}):c);setPrefilled(true);}).catch(()=>{});},[me,step,config?.fulfilment]);
 // the SIM option the customer tapped always wins (never fall back to the plan's default)
 useEffect(()=>{if(simKind&&config&&config.fulfilment!==simKind)setConfig(c=>({...c,fulfilment:simKind}));},[simKind,config]);
 const cfg=useMemo(()=>hub&&config?normalise(hub,config):null,[hub,config]);
 const base=useMemo(()=>hub&&cfg?plansFor(hub,cfg.family).find(p=>p.id===cfg.planId):null,[hub,cfg]);
 const opts=useMemo(()=>hub&&cfg&&base?optionsFor(hub,cfg.family,base):null,[hub,cfg,base]);
 const price=useMemo(()=>hub&&cfg?priceOf(hub,{...cfg,fulfilment:cfg.fulfilment||opts?.fulfilment?.[0]}):null,[hub,cfg,opts]);
 const set=patch=>setConfig(c=>({...c,...patch}));
 const go=next=>{setErrors({});setFail("");setStep(next);setReached(r=>Math.max(r,STEPS.indexOf(next)));requestAnimationFrame(()=>toTop());};
 const field=k=>e=>{const v=k==="mobile"?e.target.value.replace(/\D/g,"").slice(0,8):k==="block"?e.target.value.replace(/\D/g,"").slice(0,3):e.target.value;setDetails(d=>({...d,[k]:v}));if(errors[k])setErrors(x=>({...x,[k]:""}));};

 if(loadErr)return <section className="ckc" ref={root}><p className="ckc-q">I couldn’t load this plan for ordering in the chat right now.</p><p className="ckc-muted">You can try again in a moment, or I can create a support ticket and our team will call you to complete it.</p></section>;
 if(!cfg||!base||!price)return <section className="ckc" ref={root} aria-busy="true"><p className="ckc-muted">Preparing your order…</p></section>;

 const plan=price.rows.find(r=>r.id==="plan"),fams=opts.fulfilment||[],physical=fams.filter(f=>f!=="esim");
 const chosen=(cfg.family==="prepaid"&&cfg.months>1&&(hub.durations?.[cfg.months]||[]).find(p=>p.title===base.title))||base;
 const due=price.dueToday,monthly=price.monthly,isMonthly=["postpaid","internet","youth","vip"].includes(cfg.family);
 const govs=Object.keys(AREAS),storeList=stores.filter(s=>s.type==="store"&&(!details.gov||s.governorate===details.gov));
 const payMethods=PAYS.filter(([id])=>["knet","card","applepay","gpay"].includes(id));
 const afterNumber=me?"delivery":"customer",afterSim=opts.numberTypes?"number":afterNumber;
 const signedIn=!!me,needName=!me?.name,needMobile=!me?.mobile; // Civil ID sign-in may leave these empty

 function checkDelivery(){const e={};
  if(needName&&details.name.trim().split(/\s+/).length<2)e.name="Enter your full name (first and last).";
  if(needMobile&&!/^[4569]\d{7}$/.test(details.mobile))e.mobile="Enter an 8-digit Kuwait mobile number.";
  if(cfg.fulfilment==="esim"&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(details.email.trim()))e.email="Enter the email where we’ll send your eSIM QR code.";
  if(cfg.fulfilment==="delivery"){if(!details.gov)e.gov="Choose your governorate.";if(!details.area)e.area="Choose your area.";if(!/^\d{1,3}$/.test(details.block))e.block="Enter the block number.";if(!details.street.trim())e.street="Enter the street.";if(!details.building.trim())e.building="Enter the building or house number.";}
  if(cfg.fulfilment==="pickup"&&!cfg.store)e.store="Choose the store where you’ll collect your SIM.";
  setErrors(e);return !Object.keys(e).length;}

 async function placeAndPay(){
  if(!agree){setErrors(x=>({...x,agree:"Please accept the terms to continue."}));return;}
  setBusy(true);setFail("");track("chatbot_payment_started",{outcome:payWith});
  try{
   let o=order;
   if(!o){const d=await post("/api/plan-orders",{requestId:requestId.current,config:{...cfg},details:{...details,mobile:details.mobile}});o=d.order;setOrder(o);}
   if(!o.paid){const p=await post(`/api/orders/${encodeURIComponent(o.id)}/pay`,{method:payWith,outcome:"approve"});o=p.order;}
   if(!o?.paid)throw new Error("Your payment hasn’t been confirmed yet. You can check its status or try again.");
   setOrder(o);track("chatbot_payment_completed");track("chatbot_order_completed",{outcome:"paid"});go("done");
  }catch(err){setFail(err.status===401?"Please verify your identity again to continue.":err.message);track("chatbot_payment_started",{outcome:"error",error_category:String(err.status||"network")});if(err.status===401){setWho(null);go("customer");}}
  finally{setBusy(false);}
 }
 async function sendRating(){setBusy(true);try{await post("/api/ai/feedback",{kind:"conversation",sessionId:`order-${requestId.current}`.slice(0,128),rating:stars,comment:`Purchase ${order?.id||""}: ${note}`.trim().slice(0,2000)});track("chatbot_rating_submitted",{outcome:String(stars)});}catch{}finally{setBusy(false);setAfter("close");}}
 const ask=q=>window.dispatchEvent(new CustomEvent("stc-ai-open-chat",{detail:{query:q}}));
 async function refreshStatus(){if(!order)return;setBusy(true);try{const r=await fetch(`/api/orders/${encodeURIComponent(order.id)}`,{cache:"no-store"});const d=await r.json();if(r.ok)setOrder(d.order);}catch{}finally{setBusy(false);}}

 const at=STEPS.indexOf(step),skipVerify=!!me&&!who;
 return <section className="ckc" ref={root} aria-label="Your order">
  <header className="ckc-head"><div><small>{cfg.family==="prepaid"?"Prepaid":isMonthly?"Postpaid":"Plan"} · in-chat order</small><strong>{plan?.label||base.title}</strong></div><span className="ckc-total">{KD(due)}<small>{isMonthly?"/month":"today"}</small></span></header>
  {step!=="done"&&<ol className="ckc-steps" aria-label="Order progress">{STEPS.slice(0,3).map(s=>{const k=STEPS.indexOf(s);return <li key={s} className={k<at?"is-done":k===at?"is-on":""}>
   <button type="button" disabled={k>reached||busy||k===at} aria-current={k===at?"step":undefined} onClick={()=>go(s)}>{LABEL[s]}</button></li>;})}</ol>}

  {step==="plan"&&<div className="ckc-body">
   <p className="ckc-q">Great choice! Here’s everything you get:</p>
   <article className="ckc-sheet">
    <header><strong>{chosen.title}</strong><small>{[cfg.family==="prepaid"?"prepaid":isMonthly?"postpaid":cfg.family,chosen.subtitle].filter(Boolean).join(" • ")}</small></header>
    <dl>{[...(chosen.details||chosen.benefits||[]),...(chosen.extra||[])].filter(b=>b.label&&!/^price$/i.test(b.label)).map((b,i)=><div key={i}><dt>{b.label}</dt><dd>{b.value||"-"}</dd></div>)}</dl>
    {chosen.services?.length>0&&<div className="ckc-free"><span>free services</span><div>{chosen.services.map(sv=><img key={sv.name} src={sv.icon} alt={sv.name} title={sv.name} height="22"/>)}</div></div>}
    <footer className="ckc-price">
     <div><b>{chosen.title}</b>{cfg.family==="prepaid"&&cfg.months>1?<span>{KD(chosen.price/cfg.months)}/month</span>:isMonthly?<span>{KD(chosen.price)}/month</span>:null}</div>
     <div className="ckc-price-total"><span>total</span><b>{KD(chosen.price)}</b>{chosen.original>chosen.price&&<s>{KD(chosen.original)}</s>}</div>
     {chosen.discount>0&&<em className="ckc-offer">Special offer · save {chosen.discount}%</em>}
    </footer>
   </article>
   <p className="ckc-label">How would you like your SIM?</p>
   <div className="ckc-options is-row">{fams.map(f=><button key={f} type="button" className={simKind===f?"is-on":""} aria-pressed={simKind===f} onClick={()=>{setSimKind(f);set({fulfilment:f});if(me)setReached(r=>Math.max(r,1));go(me?"pay":"customer");}}>
    <b>{f==="esim"?"eSIM":FULFILMENT[f].label}</b><small>{f==="esim"?"Instant, QR code by email":f==="delivery"?"Delivered to your door":"Collect from an stc store"}</small></button>)}</div>
  </div>}

  {step==="customer"&&<div className="ckc-body">
   {signedIn?<><p className="ckc-q">You’re verified as <b>{me.name||"an stc customer"}</b> ({me.mobileMasked||"verified"}).</p><div className="ckc-actions"><button type="button" className="ckc-main" onClick={()=>go("pay")}>Continue</button></div></>
   :!who?<><p className="ckc-q">Are you already an stc customer, or joining us for the first time?</p>
     <div className="ckc-options"><button type="button" onClick={()=>{setWho("existing");track("chatbot_authentication_started",{outcome:"otp"});}}><b>I’m an stc customer</b><small>Verify with a one-time code sent to your stc number.</small></button>
      <button type="button" onClick={()=>{setWho("new");track("chatbot_authentication_started",{outcome:"civil_id"});}}><b>I’m new to stc</b><small>Verify with your Civil ID through Kuwait Mobile ID.</small></button></div></>
   :<div className="ckc-auth"><AccountSignIn mode={who==="new"?"guest":"existing"} intro={who==="new"?"Verify your identity with your Civil ID. We’ll send an approval request to Kuwait Mobile ID.":"Enter your stc mobile number and we’ll send you a one-time code. (Preview: the code is 1234.)"} onDone={()=>{refreshAccount();track("chatbot_authentication_completed");go("pay");}}/>
     <button type="button" className="ckc-link" onClick={()=>setWho(null)}>Back</button></div>}
   <p className="ckc-muted">Codes and Civil ID numbers go through the secure verification form only. They’re never stored in the chat.</p>
  </div>}

  {step==="pay"&&<div className="ckc-body">
   {me&&<p className="ckc-simline">Signed in as <b>{me.name||"stc customer"}</b>{me.mobileMasked?` (${me.mobileMasked})`:""} · <button type="button" className="ckc-link" onClick={async()=>{await signOutAccount();setWho(null);setDetails(d=>({...d,name:"",mobile:"",email:"",gov:"",area:"",block:"",street:"",building:"",floor:""}));setPrefilled(false);askedAddress.current=false;go("customer");}}>Not you?</button></p>}
   <p className="ckc-simline">SIM: <b>{cfg.fulfilment==="esim"?"eSIM":cfg.fulfilment==="pickup"?"Physical SIM · store pickup":"Physical SIM · home delivery"}</b> · <button type="button" className="ckc-link" onClick={()=>go("plan")}>Change</button></p>
   <p className="ckc-q">{cfg.fulfilment==="esim"?"Almost done! Where should we send your eSIM?":cfg.fulfilment==="pickup"?"Almost done! Which store would you like to collect from?":"Almost done! Where should we deliver your SIM?"}</p>
   {prefilled&&cfg.fulfilment==="delivery"&&<p className="ckc-prefill">✓ We’ve filled in your saved address. Please check it or edit anything below.</p>}
   <div className="ckc-form">
    {needName&&<F l="Full name" e={errors.name}><input value={details.name} onChange={field("name")} autoComplete="name" maxLength={100}/></F>}
    {needMobile&&<><F l="Mobile number" e={errors.mobile}><div className="ckc-phone"><span>+965</span><input value={details.mobile} onChange={field("mobile")} inputMode="numeric" autoComplete="tel-national" placeholder="5XXX XXXX"/></div></F></>}
    {(cfg.fulfilment==="esim"||!signedIn)&&<F l={cfg.fulfilment==="esim"?"Email for your eSIM QR code":"Email (optional)"} e={errors.email}><input type="email" value={details.email} onChange={field("email")} autoComplete="email" maxLength={254}/></F>}
    {cfg.fulfilment!=="esim"&&<F l="Governorate" e={errors.gov}><select value={details.gov} onChange={e=>{setDetails(d=>({...d,gov:e.target.value,area:""}));set({gov:e.target.value,store:""});}}><option value="">Choose…</option>{govs.map(g=><option key={g}>{g}</option>)}</select></F>}
    {cfg.fulfilment==="delivery"&&<><F l="Area" e={errors.area}><select value={details.area} onChange={field("area")} disabled={!details.gov}><option value="">Choose…</option>{(AREAS[details.gov]||[]).map(a=><option key={a}>{a}</option>)}</select></F>
     <div className="ckc-two"><F l="Block" e={errors.block}><input value={details.block} onChange={field("block")} inputMode="numeric"/></F><F l="Street" e={errors.street}><input value={details.street} onChange={field("street")} maxLength={80}/></F></div>
     <div className="ckc-two"><F l="Building / house" e={errors.building}><input value={details.building} onChange={field("building")} maxLength={40}/></F><F l="Floor / flat (optional)"><input value={details.floor} onChange={field("floor")} maxLength={20}/></F></div>
     <F l="Delivery notes (optional)"><input value={details.notes} onChange={field("notes")} maxLength={200}/></F></>}
    {cfg.fulfilment==="pickup"&&<F l="Store" e={errors.store}><select value={cfg.store} onChange={e=>set({store:e.target.value})}><option value="">Choose…</option>{storeList.map(s=><option key={s.id} value={s.id}>{s.place||s.name}{s.governorate&&!details.gov?` · ${s.governorate}`:""}</option>)}</select></F>}
   </div>
   {opts.numberTypes&&!pickNumber&&<p className="ckc-numline">Number: <b>{(opts.numberTypes.find(n=>n.id===cfg.number)||opts.numberTypes[0]).label}</b>{cfg.number==="Purple"?" (free)":""} · <button type="button" className="ckc-link" onClick={()=>setPickNumber(true)}>Choose a special number</button></p>}
   {opts.numberTypes&&pickNumber&&<><p className="ckc-label">Your number</p><div className="ckc-chips">{opts.numberTypes.map(n=><button key={n.id} type="button" className={cfg.number===n.id?"is-on":""} aria-pressed={cfg.number===n.id} onClick={()=>{set({number:n.id});setPickNumber(false);}}>{n.label}<small>{n.price===0?"Free":n.price==null?"Priced at activation":KD(n.price)}</small></button>)}</div></>}
   <p className="ckc-label">Your order</p>
   <dl className="ckc-summary">{price.rows.filter(r=>r.billing!=="info"||r.amount).map(r=><div key={r.id}><dt>{r.label}<small>{r.detail}</small></dt><dd>{r.billing==="checkout"?"At activation":r.amount<0?`− ${KD(-r.amount)}`:KD(r.amount)}{r.billing==="monthly"?"/mo":""}</dd></div>)}
    <div><dt>SIM</dt><dd>{FULFILMENT[cfg.fulfilment]?.label}</dd></div>
    <div className="ckc-due"><dt>Pay now</dt><dd>{KD(due)}</dd></div>{isMonthly&&<div><dt>Then monthly</dt><dd>{KD(monthly)}</dd></div>}</dl>
   <p className="ckc-label">Pay with</p>
   <div className="ckc-chips is-pay">{payMethods.map(([id,label,icon])=><button key={id} type="button" className={payWith===id?"is-on":""} aria-pressed={payWith===id} onClick={()=>setPayWith(id)}><img src={icon} alt="" height="18"/>{label}</button>)}</div>
   <label className="ckc-agree"><input type="checkbox" checked={agree} onChange={e=>{setAgree(e.target.checked);setErrors(x=>({...x,agree:""}));}}/> I agree to the stc terms and conditions{isMonthly?" and the monthly plan charges":""}.</label>
   {errors.agree&&<p className="ckc-err" role="alert">{errors.agree}</p>}
   {fail&&<p className="ckc-err" role="alert">{fail}{order&&!order.paid&&<> <button type="button" className="ckc-link" onClick={refreshStatus}>Check payment status</button></>}</p>}
   <div className="ckc-actions"><button type="button" className="ckc-main" disabled={busy} onClick={()=>{if(checkDelivery())placeAndPay();}}>{busy?"Confirming payment…":`Pay ${KD(due)} securely`}</button></div>
   <p className="ckc-muted">Preview checkout: payment is simulated and no money is taken. Card details are never entered in the chat.</p>
  </div>}

  {step==="done"&&order&&<div className="ckc-body ckc-done">
   <div role="status"><span className="ckc-tick" aria-hidden="true">✓</span>
   <p className="ckc-q">Congratulations{me?.preferredName?`, ${me.preferredName}`:""}! Your order has been placed successfully 🎉</p></div>
   <dl className="ckc-summary"><div><dt>Order number</dt><dd><b>{order.id}</b></dd></div><div><dt>Status</dt><dd>{order.status}</dd></div>
    {order.payment&&<div><dt>Payment</dt><dd>{KD(order.payment.amount)} · {order.payment.reference}</dd></div>}<div><dt>Placed</dt><dd>{order.createdAtKuwait}</dd></div></dl>
   <p className="ckc-label">Live order status <small className="ckc-live">● updates automatically{checkedAt?` · ${checkedAt}`:""}</small></p>
   <ol className="ckc-timeline" aria-live="polite">{(order.timeline||[]).map((s,i)=><li key={i} className={s.done?"is-done":""}><b>{s.label}</b>{s.atKuwait&&<small>{s.atKuwait}</small>}</li>)}</ol>
   <p className="ckc-muted">Keep your order number. You can ask me “track my order” any time.</p>

   {after==="rate"&&<div className="ckc-rate">
    <p className="ckc-q">How was your experience with stc AI today?</p>
    <div className="ckc-stars" role="radiogroup" aria-label="Rate your experience">{[1,2,3,4,5].map(n=><button key={n} type="button" role="radio" aria-checked={stars===n} aria-label={`${n} star${n>1?"s":""}`} className={n<=stars?"is-on":""} onClick={()=>setStars(n)}>★</button>)}</div>
    {stars>0&&<><textarea className="ckc-note" rows={2} maxLength={500} value={note} onChange={e=>setNote(e.target.value)} placeholder={stars>=4?"Anything you loved? (optional)":"What could we do better? (optional)"}/>
     <div className="ckc-actions"><button type="button" className="ckc-main" disabled={busy} onClick={sendRating}>{busy?"Sending…":"Submit rating"}</button></div></>}
    <button type="button" className="ckc-link" onClick={()=>setAfter("close")}>Skip</button>
   </div>}

   {after==="close"&&<div className="ckc-close">
    <p className="ckc-q">{stars?"Thank you for your feedback! ":""}Thank you for choosing stc{me?.preferredName?`, ${me.preferredName}`:""}! Is there anything else we can help you with today?</p>
    <p className="ckc-muted">Many customers also add these. Tap one and I’ll show you the best offers:</p>
    <div className="ckc-chips">{[["Add a new phone","Show me devices"],["Roaming bundles","I need a roaming package"],["Home internet","I need home internet"],["Gift cards","Show all vouchers"]].map(([label,q])=><button key={label} type="button" onClick={()=>{track("chatbot_recommendation_clicked",{outcome:label});ask(q);}}>{label}</button>)}</div>
    <div className="ckc-actions"><button type="button" className="ckc-ghost" onClick={()=>{track("chatbot_close",{outcome:"after_purchase"});setAfter("bye");}}>No thanks, I’m all set</button></div>
   </div>}
   {after==="bye"&&<p className="ckc-q ckc-bye">It was a pleasure helping you! Enjoy your new stc line. We’re here whenever you need us 💜 <button type="button" className="ckc-link" onClick={()=>window.dispatchEvent(new CustomEvent("stc-ai-minimize"))}>Close chat</button></p>}
  </div>}
 </section>;
}
function F({l,e,children}){return <label className="ckc-field"><span>{l}</span>{children}{e&&<small className="ckc-err" role="alert">{e}</small>}</label>;}

"use client";
import {PlanPicker} from "./AiResults";
import ChatCheckout from "./ChatCheckout";
import OfferRail,{prefetchOffers} from "./AkOffers";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import AkBot3D from "./AkBot3D";
import SecurePayLookup from "./SecurePayLookup";
import ConversationWelcome from "./ConversationWelcome";
import {containsPrivateInput,redactConversationText,privateInputReply} from "../lib/conversation-privacy";
import {saveCart} from "./checkout/cart";
import Breakdown from "./akh/PlanBreakdown";
import {FAMILIES,FULFILMENT,NUMBER_TYPES,MAX_ADDON_QTY,defaultConfig,familyOf,money,normalise as normaliseCustom,optionsFor,plansFor,priceOf} from "./akh/planPricing";
import {useAccount,refreshAccount} from "./account";
import {PayLine,PayLines,parsePay,fmtMobile} from "./AkPay";
import {roamingDataOptions,roamingDurations,roamingForData,roamingForDuration} from "../lib/roaming-duration";
import {AlertReceipt,AlertStatus,CATEGORIES,CompareTable,DeviceCard,DevicePlans,NotifyForm,STATUS,TrackForm,buyable,categoryOf,cheapestPlan,colourStatusOf,coloursOf,describeFilters,filterDevices,parseDeviceQuery} from "./AkDevices";

/*
 stc AI guided shopping assistant.
 Step-by-step questions with buttons, options and text input; products are filtered live from the captured stc catalogue
 (/api/assistant/catalog). Free questions go to stc AI (session.send). Unavailable requests end in an enquiry form that
 creates a support ticket (/api/support).
*/
const PATHS={card:"M3 6h18v12H3zM3 10h18M7 15h4",sim:"M8 3h8l4 4v14H4V7zM8 11h8v6H8zM12 11v6",calls:"M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2",gift:"M3 8h18v4H3V8Zm2 4v9h14v-9M12 8v13M12 8C4 8 6 1 9 3l3 5Zm0 0c8 0 6-7 3-5l-3 5Z",globe:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18",spark:"m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z",data:"M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01",tv:"M3 6h18v12H3zM8 21h8",send:"M4 12 20 4l-6 16-3-7-7-1Z",arrow:"M5 12h14m-6-6 6 6-6 6",check:"m5 12 4.5 4.5L19 7",clock:"M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",restart:"M4 4v6h6M20 12A8 8 0 0 0 5.3 7.3L4 10m16 10v-6h-6M4 12a8 8 0 0 0 14.7 4.7L20 14",edit:"M4 20h4L19 9l-4-4L4 16v4Z",ticket:"M3 8a2 2 0 0 0 0 4v6h18v-6a2 2 0 0 0 0-4V5H3v3ZM9 5v14",info:"M12 8h.01M11 12h1v5h1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",plus:"M12 5v14M5 12h14",down:"m6 9 6 6 6-6",msg:"M21 11a9 9 0 0 1-9 9H3l2-4a9 9 0 1 1 16-5ZM8 10h8m-8 4h5",phone:"M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm3 17h4",bell:"M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4",search:"m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0"};
const I=({name,...p})=> <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}><path d={PATHS[name]||PATHS.spark}/></svg>;
const an=w=>/^[aeiou]/i.test(String(w).trim())?"an":"a";
const KD=v=>`KD ${Number(v).toLocaleString("en",{maximumFractionDigits:3})}`;
const uid=()=>Math.random().toString(36).slice(2,10);
const UNL=99999;
const gbText=v=>v>=UNL?"Unlimited":v>=1000?`${v/1000} TB`:`${v} GB`;
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9$£€ ]+/g," ").replace(/\s+/g," ").trim();
const ALIASES={uae:"United Arab Emirates",dubai:"United Arab Emirates",emirates:"United Arab Emirates",ksa:"Saudi Arabia",saudi:"Saudi Arabia",riyadh:"Saudi Arabia",turkey:"Türkiye",turkiye:"Türkiye",istanbul:"Türkiye",uk:"United Kingdom",london:"United Kingdom",england:"United Kingdom",usa:"United States",us:"United States",america:"United States",cairo:"Egypt"};
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,section_id:"ak-chat",journey_name:"ai_guided_assistant",...detail}}));}catch{}};
const onAkPage=()=>typeof document!=="undefined"&&!!document.querySelector(".akh-page");
const START=[
 {id:"prepaid",icon:"sim",label:"Prepaid plans",sub:"No commitment"},
 {id:"postpaid",icon:"calls",label:"Postpaid plans",sub:"Monthly bill"},
 {id:"devices",icon:"phone",label:"Phones & devices",sub:"Colours, storage & plans"},
 {id:"pay",icon:"card",label:"Recharge or pay a bill",sub:"Prepaid & postpaid"},
 {id:"vouchers",icon:"gift",label:"Vouchers & gift cards",sub:"iTunes, PlayStation & more"},
 {id:"roaming",icon:"globe",label:"Roaming bundles",sub:"Data abroad"},
 {id:"custom",icon:"edit",label:"Build your own plan",sub:"Customize any plan"},
 {id:"ai",icon:"spark",label:"Something else",sub:"Ask stc AI"},
];

/* ---------- Product filters (pure) ---------- */
const filterPlans=(list,f)=>list.filter(p=>(!f.budget||p.price<=f.budget)&&(!f.data||p.data>=f.data)&&(!f.mins||p.mins>=f.mins)&&(f.streaming!==true||p.services.length>0)).sort((a,b)=>a.price-b.price||b.data-a.data);
function parseAmount(text){
 const s=String(text||"").toLowerCase().replace(/,/g,"");const m=s.match(/(\$|usd|kd|kwd|sar|aed|eur|€|gbp|£)?\s*(\d+(?:\.\d+)?)\s*(\$|usd|dollars?|kd|kwd|dinars?|sar|riyals?|aed|eur|€|gbp|£)?/);
 if(!m)return null;const cur=(m[1]||m[3]||"").replace(/dollars?/,"$").replace(/dinars?/,"kd").replace(/riyals?/,"sar");
 return {value:Number(m[2]),currency:/kd|kwd/.test(cur)?"KD":/sar/.test(cur)?"SAR":/aed/.test(cur)?"AED":/eur|€/.test(cur)?"EUR":/gbp|£/.test(cur)?"GBP":/\$|usd/.test(cur)?"$":""};
}
const faceOf=label=>{const m=String(label).replace(/,/g,"").match(/(\d+(?:\.\d+)?)/);return m?Number(m[1]):null;};
const curOf=label=>/\$/.test(label)?"$":/SAR/i.test(label)?"SAR":/AED/i.test(label)?"AED":/€|EUR/i.test(label)?"EUR":/£|GBP/i.test(label)?"GBP":/KD|KWD/i.test(label)?"KD":"";

/* ---------- Small pieces ---------- */
function Chips({item,onPick}){
 return <div className={`akg-chips ${item.answered!=null?"is-answered":""}`} role="group" aria-label={item.text}>{item.options.map(o=>{const picked=item.answered===o.value;return <button key={o.value} type="button" disabled={item.answered!=null||o.disabled} aria-pressed={picked} className={`${picked?"is-picked":""} ${o.primary?"is-primary":""}`} onClick={()=>onPick(item,o)}>
  {o.icon&&<I name={o.icon}/>}{o.swatch!=null&&<i className="akd-swatch" style={{background:o.swatch||"#ccc"}} aria-hidden="true"/>}<span>{o.label}{o.sub&&<small>{o.sub}</small>}</span>{o.count!=null&&<em>{o.count}</em>}
 </button>;})}</div>;
}
function PlanCard({p,onGet,onCustomize}){
 const [open,setOpen]=useState(false);
 return <article className="akg-card">
  <header><div><strong>{p.title}</strong><small>{p.family==="prepaid"?`Valid ${p.validity}`:p.validity?`Commitment ${p.validity}`:"Monthly plan"}</small></div><span className="akg-price">{KD(p.price)}<small>{p.family==="prepaid"?"one payment":"/ month"}</small></span></header>
  <ul className="akg-keys">
   {p.dataText&&<li><I name="data"/><b>{p.dataText}</b> data</li>}
   {p.minsText&&<li><I name="calls"/><b>{p.minsText}</b> local mins</li>}
   {p.stcMins&&<li><I name="calls"/><b>{p.stcMins}</b> stc-to-stc</li>}
   {p.services.length>0&&<li><I name="tv"/>Free {p.services.map(s=>s.name).join(" & ")}</li>}
  </ul>
  {open&&<dl className="akg-more">{p.benefits.map((b,i)=><div key={i}><dt>{b.label}</dt><dd>{b.value}</dd></div>)}</dl>}
  <footer><button type="button" className="akg-link" aria-expanded={open} onClick={()=>{setOpen(!open);if(!open)track("assistant_product_details",{product_id:p.id});}}>{open?"Hide details":"View details"}<I name="down" className={open?"is-up":""}/></button>
   <div>{onCustomize&&<button type="button" className="akg-btn is-ghost" onClick={()=>onCustomize(p)}>Customize</button>}<button type="button" className="akg-btn" onClick={()=>onGet(p)}>Get this plan<I name="arrow"/></button></div></footer>
 </article>;
}
/* Swipeable row of cards: one card in view with the next one peeking, arrows and "1 of N", so several plans fit
 in the chat without scrolling down. Touch swipe, trackpad, arrow buttons and keyboard (focus + arrow keys) all work. */
function Rail({label,count,children}){
 const track=useRef(null),[at,setAt]=useState(0);
 const step=()=>{const el=track.current,c=el?.firstElementChild;return c?c.getBoundingClientRect().width+10:1;};
 const go=d=>track.current?.scrollBy({left:d*step(),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
 const onScroll=()=>{const el=track.current;if(el)setAt(Math.min(count-1,Math.round(Math.abs(el.scrollLeft)/step())));};
 return <div className="akg-rail-wrap" role="region" aria-roledescription="carousel" aria-label={label}>
  <div className="akg-rail" ref={track} onScroll={onScroll} tabIndex={0} onKeyDown={e=>{if(e.key==="ArrowRight"){e.preventDefault();go(1);}if(e.key==="ArrowLeft"){e.preventDefault();go(-1);}}}>{children}</div>
  <div className="akg-rail-nav"><button type="button" onClick={()=>go(-1)} disabled={at===0} aria-label="Previous plan"><I name="arrow" className="is-back"/></button>
   <span aria-live="polite">{at+1} of {count}</span>
   <button type="button" onClick={()=>go(1)} disabled={at>=count-1} aria-label="Next plan"><I name="arrow"/></button></div>
 </div>;
}
function Field({label,error,children,optional,id}){return <div className="akg-f"><label htmlFor={id}>{label}{optional&&<small> (optional)</small>}</label>{children}{error&&<p className="akg-err" id={`${id}-err`}>{error}</p>}</div>;}

function EnquiryForm({item,onSubmitted,history}){
 const [form,setForm]=useState({name:"",mobile:"",email:"",product:item.product||"",amount:item.amount||"",comments:""}),[errors,setErrors]=useState({}),[busy,setBusy]=useState(false),[fail,setFail]=useState(""),reqId=useRef(null);
 const set=k=>e=>{const v=k==="mobile"?e.target.value.replace(/\D/g,"").slice(0,8):e.target.value;setForm(f=>({...f,[k]:v}));if(errors[k])setErrors(x=>({...x,[k]:""}));};
 const check=()=>{const e={};
  if(form.name.trim().split(/\s+/).length<2||form.name.trim().length<4)e.name="Enter your full name (first and last name).";
  if(!/^[4569]\d{7}$/.test(form.mobile))e.mobile="Enter an 8-digit Kuwait mobile number.";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim()))e.email="Enter a valid email address.";
  if(form.product.trim().length<2)e.product="Tell us which voucher or product you need.";
  if(!form.amount.trim())e.amount="Enter the amount or value you need.";
  setErrors(e);return e;};
 async function submit(e){e.preventDefault();if(busy)return;const bad=Object.keys(check());if(bad.length){track("assistant_enquiry_invalid",{fields:bad});return;}
  setBusy(true);setFail("");reqId.current ||= (crypto.randomUUID?.()||`${uid()}${uid()}${uid()}`).replace(/[^A-Za-z0-9_-]/g,"");
  try{const res=await fetch("/api/support",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:form.name.trim(),mobile:`+965${form.mobile}`,email:form.email.trim(),
    query:`Product enquiry from stc AI assistant\nRequested product: ${form.product.trim()}\nRequested amount: ${form.amount.trim()}`,comments:form.comments.trim(),requestId:reqId.current,history})});
   const data=await res.json().catch(()=>({}));if(!res.ok||!data.ticket?.id)throw new Error(data.error||"We couldn't submit your enquiry. Please try again.");
   track("assistant_ticket_created",{ticket_id:data.ticket.id,product:form.product.trim()});onSubmitted(data.ticket,form);
  }catch(err){setFail(err.message||"We couldn't submit your enquiry. Please try again.");track("assistant_ticket_failed");}finally{setBusy(false);}}
 const p=(k,extra={})=>({id:`akg-${item.id}-${k}`,value:form[k],onChange:set(k),"aria-invalid":!!errors[k]||undefined,"aria-describedby":errors[k]?`akg-${item.id}-${k}-err`:undefined,...extra});
 return <form className="akg-form" onSubmit={submit} noValidate>
  <h4><I name="ticket"/>Request this for you</h4>
  <p>Share your details and our team will look for it and contact you.</p>
  <Field label="Full name" id={`akg-${item.id}-name`} error={errors.name}><input {...p("name",{autoComplete:"name",placeholder:"First and last name"})}/></Field>
  <Field label="Mobile number" id={`akg-${item.id}-mobile`} error={errors.mobile}><div className="akg-phone"><span>+965</span><input {...p("mobile",{inputMode:"numeric",autoComplete:"tel-national",placeholder:"5XXX XXXX"})}/></div></Field>
  <Field label="Email address" id={`akg-${item.id}-email`} error={errors.email}><input {...p("email",{type:"email",autoComplete:"email",placeholder:"name@example.com"})}/></Field>
  <div className="akg-two">
   <Field label="Requested voucher or product" id={`akg-${item.id}-product`} error={errors.product}><input {...p("product")}/></Field>
   <Field label="Amount or value" id={`akg-${item.id}-amount`} error={errors.amount}><input {...p("amount",{placeholder:"e.g. $127 or KD 55"})}/></Field>
  </div>
  <Field label="Additional comments" optional id={`akg-${item.id}-comments`}><textarea {...p("comments",{rows:2,maxLength:1000,placeholder:"Anything else we should know?"})}/></Field>
  {fail&&<div className="akg-fail" role="alert"><I name="info"/><span>{fail}</span></div>}
  <button type="submit" className="akg-btn is-wide" disabled={busy} aria-busy={busy||undefined}>{busy?<><span className="akg-spin" aria-hidden="true"/>Submitting…</>:<>Submit enquiry<I name="arrow"/></>}</button>
  <small className="akg-note">Your details are only used to handle this request.</small>
 </form>;
}

/* Plan data for "Build your own plan" (same source as the page builder). */
let plansData=null;
const loadPlansData=()=>plansData ||= fetch("/api/assistant/plans").then(r=>{if(!r.ok)throw new Error("unavailable");return r.json();}).catch(e=>{plansData=null;throw e;});
function CustomPrice({config}){
 const [data,setData]=useState(null);useEffect(()=>{loadPlansData().then(setData).catch(()=>{});},[]);
 if(!data)return <p className="akg-bubble akg-typing" aria-label="Loading price"><i/><i/><i/></p>;
 return <div className="akg-card akc-plan"><Breakdown price={priceOf(data.hub,config)} compact/></div>;
}

/* Order status inside the chat (signed-in owners don't need the mobile number). */
function OrderTrack({initial=""}){
 const account=useAccount(),[ref,setRef]=useState(initial),[mobile,setMobile]=useState(""),[res,setRes]=useState(null),[err,setErr]=useState(""),[busy,setBusy]=useState(false),tried=useRef(false);
 const look=async()=>{setErr("");if(!/^ORD-\d{4}-\d{6,}$/i.test(ref.trim())){setErr("Enter your order number, like ORD-2026-000001.");return;}setBusy(true);
  try{const r=await fetch("/api/orders/track",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId:ref.trim(),mobile})});const d=await r.json();if(!r.ok)throw new Error(d.error);setRes(d.order);}catch(x){setErr(x.message);}finally{setBusy(false);}};
 useEffect(()=>{if(initial&&account&&!tried.current){tried.current=true;look();}},[account]);
 if(res)return <article className="akg-card akd-status"><header><div><small>{res.id}</small><strong>{res.device.title}</strong><small>{res.capacity!=="Standard"?`${res.capacity} · `:""}{res.colour}</small></div><span className="akd-stock is-in_stock">{res.status}</span></header>
  <ol className="akd-steps is-order">{res.timeline.map(s=><li key={s.label} className={s.done?"is-done":""}><i aria-hidden="true">{s.done?<I name="check"/>:null}</i><span>{s.label}<small>{s.atKuwait?s.atKuwait.replace(/ \(Asia\/Kuwait\)/,""):"—"}</small></span></li>)}</ol>
  <footer><span/><a className="akg-btn is-ghost" href={`/en/order-tracking?ref=${encodeURIComponent(res.id)}`}>Full tracking<I name="arrow"/></a></footer></article>;
 return <form className="akg-form akd-track" onSubmit={e=>{e.preventDefault();look();}} noValidate><h4><I name="search"/>Track your order</h4>
  <div className="akg-two"><div className="akg-f"><label>Order number</label><input value={ref} onChange={e=>setRef(e.target.value.toUpperCase())} placeholder="ORD-2026-000001"/></div>
  {!account&&<div className="akg-f"><label>Mobile number</label><div className="akg-phone"><span>+965</span><input value={mobile} onChange={e=>setMobile(e.target.value.replace(/\D/g,"").slice(0,8))} inputMode="numeric" placeholder="5XXX XXXX"/></div></div>}</div>
  {err&&<div className="akg-fail" role="alert"><I name="info"/><span>{err}</span></div>}<button type="submit" className="akg-btn is-wide" disabled={busy}>{busy?"Checking…":"Check status"}<I name="arrow"/></button></form>;
}

/* ---------- Main guided thread ---------- */
export default function AkGuide({session,greeting,renderAi,loading,initialQuery,onConsumeQuery,initialContext,onConsumeContext,onExpression,onLeave,voice,onStarted,onEndChat}){
 const me=useAccount(),meName=me?.preferredName||"";
 const [catalog,setCatalog]=useState(null),[catalogError,setCatalogError]=useState(false);
 const [items,setItems]=useState([]),[text,setText]=useState(""),[expect,setExpect]=useState(null),[busy,setBusy]=useState(false);
 const flow=useRef({}),body=useRef(null),input=useRef(null);
 const previousSession=useRef(session.id);
 useEffect(()=>{if(previousSession.current&&previousSession.current!==session.id){setItems([]);flow.current={};setExpect(null);}previousSession.current=session.id;},[session.id]);

 const loadCatalog=useCallback(async()=>{setCatalogError(false);try{const r=await fetch("/api/assistant/catalog");if(!r.ok)throw 0;setCatalog(await r.json());}catch{setCatalogError(true);}},[]);
 const pageLang=typeof location!=="undefined"&&location.pathname.startsWith("/ar")?"ar":"en";
 useEffect(()=>{loadCatalog();prefetchOffers(pageLang);},[loadCatalog]);
 // A topic picked before the products finished loading: continue it as soon as they arrive.
 const pendingStart=useRef(null),startRef=useRef(null);
 useEffect(()=>{if(!catalog||!pendingStart.current)return;const id=pendingStart.current;pendingStart.current=null;startRef.current?.(id);},[catalog]);

 /* Keep the guided conversation when the visitor moves between pages (same tab, 30 minutes). */
 const THREAD="akg-thread-v2",restored=useRef(false);
 useEffect(()=>{if(restored.current||!session.id)return;restored.current=true;
  try{sessionStorage.removeItem("akg-thread-v1");const saved=JSON.parse(sessionStorage.getItem(THREAD)||"null");
   if(saved&&saved.sessionId===session.id&&Date.now()-saved.at<5*60*1000&&Array.isArray(saved.items)&&saved.items.length){setItems(saved.items);flow.current=saved.flow||{};setExpect(saved.expect||null);if(flow.current.type==="device")loadShop().catch(()=>{});}}catch{}
 },[session.id]);
 useEffect(()=>{if(!restored.current)return;try{const {civilId,lines,...publicFlow}=flow.current;if(items.length)sessionStorage.setItem(THREAD,JSON.stringify({items:items.filter(i=>!["payline","paylines","paylink"].includes(i.kind)).slice(-60).map(i=>({...i,text:redactConversationText(i.text)})),flow:publicFlow,expect:expect==="payotp"?"payid":expect,sessionId:session.id,at:Date.now()}));else sessionStorage.removeItem(THREAD);}catch{}},[items,expect,session.id]);
 const push=useCallback((...list)=>setItems(x=>[...x,...list.map(i=>({id:uid(),...i}))]),[]);
 const bot=(text,extra={})=>push({from:"bot",text,...extra});
 const user=t=>push({from:"user",text:redactConversationText(t)});
 const answer=(item,value)=>setItems(x=>x.map(i=>i.id===item.id?{...i,answered:value}:i));
 const think=async(ms=450)=>{setBusy(true);onExpression?.("think");await new Promise(r=>setTimeout(r,ms));setBusy(false);onExpression?.("happy");};

 // Keep the visitor's latest question near the top of the chat with its answer underneath (no jump to the very bottom).
 // A new question scrolls once; while the answer grows we only ever move down to that point, never away from where they are reading.
 const lastAsked=useRef(null),spacer=useRef(null);
 useEffect(()=>{const el=body.current;if(!el)return;const raf=requestAnimationFrame(()=>{
  const smooth=matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
  // the latest question, whether it came from a menu choice (.akg-row.is-user) or was answered by stc AI (.ak-user-message)
  const rows=el.querySelectorAll(".akg-row.is-user, .ak-user-message"),u=rows[rows.length-1];
  if(!u){if(spacer.current)spacer.current.style.height="0px";el.scrollTo({top:0,behavior:smooth});return;}
  const top=el.scrollTop+u.getBoundingClientRect().top-el.getBoundingClientRect().top-12;
  // a short answer leaves too little below the question to lift it to the top: pad with an invisible spacer
  if(spacer.current){const pad=parseFloat(spacer.current.style.height)||0,below=el.scrollHeight-pad-top;spacer.current.style.height=`${Math.max(0,el.clientHeight-below)}px`;}
  const dest=Math.max(0,Math.min(el.scrollHeight-el.clientHeight,top));
  const key=`${rows.length}|${u.textContent}`,isNew=lastAsked.current!==key;lastAsked.current=key;
  if(isNew||el.scrollTop<dest-2)el.scrollTo({top:dest,behavior:smooth});
 });return()=>cancelAnimationFrame(raf);},[items,busy,session.messages,session.busy]);
 useEffect(()=>{onExpression?.(session.busy?"think":"happy");},[session.busy,onExpression]);

 /* ----- shared actions ----- */
 const askAi=useCallback(q=>{push({from:"ai",start:session.messages.length});session.send(q);track("assistant_ai_question");},[push,session]);
 const leave=()=>onLeave?.();
 // Buying a plan happens right here in the chat (ChatCheckout); no jump to another page.
 const getPlan=p=>{track("assistant_product_selected",{product_id:p.id,family:p.family,price:p.price});
  user(`Continue with ${p.title}`);bot("Great choice! Let’s get your new line set up right here.",{kind:"checkout",plan:{family:p.family,id:p.id,title:p.title,price:p.price}});return;
  if(onAkPage()){leave();window.dispatchEvent(new CustomEvent("akh-open-service",{detail:{id:"new-line",initial:{line:p.family,plan:p.sourceId}}}));}
  else location.href=`/en/AK-home1#service-new-line`;};
 const customizePlan=p=>{track("assistant_customize_clicked",{product_id:p.id});
  if(onAkPage()){leave();window.dispatchEvent(new CustomEvent("akh-customize",{detail:{family:p.family,planId:p.id,source:"assistant"}}));}
  else location.href=`/en/AK-home1#customize-plan`;};
 const buyVoucher=v=>{track("assistant_product_selected",{product_id:v.id,family:"voucher"});
  if(onAkPage()){leave();window.dispatchEvent(new CustomEvent("akh-open-service",{detail:{id:"vouchers",initial:{group:v.id}}}));}
  else location.href=`/en/AK-home1#service-vouchers`;};

 /* ----- PLAN FLOW (prepaid & postpaid) ----- */
 const planList=fam=>catalog?.[fam]||[];
 function planStep(step){
  const f=flow.current,list=planList(f.family),left=filterPlans(list,f.filters);
  const count=extra=>filterPlans(list,{...f.filters,...extra}).length;
  const label=f.family==="prepaid"?"prepaid":"postpaid";
  if(step==="budget"){
   const caps=f.family==="prepaid"?[5,10,15]:[15,20,30];
   bot(f.filtering?`Let’s narrow down the ${label} plans. What’s your monthly budget?`:`Let’s find your ${label} plan. Would you like to see all plans, or set a budget first?`,{kind:"choices",key:"budget",options:[f.filtering?{value:"any",label:"Any budget",count:list.length}:{value:"all",label:"Show all plans",count:list.length},...caps.map(c=>({value:c,label:`Up to KD ${c}`,count:count({budget:c}),disabled:!count({budget:c})}))]});return;}
  if(step==="data"){
   const steps=[10,30,60,100,200,UNL];
   bot(`${left.length} plans so far. How much data do you need each month?`,{kind:"choices",key:"data",hint:"Or type the GB you need, e.g. 50",options:[{value:0,label:"Not sure",count:left.length},...steps.map(g=>({value:g,label:g>=UNL?"Unlimited":`${g} GB+`,count:count({data:g}),disabled:!count({data:g})}))]});
   setExpect("gb");return;}
  if(step==="mins"){
   bot(`${left.length} plans match. Do you need local calling minutes?`,{kind:"choices",key:"needMins",options:[{value:"yes",label:"Yes"},{value:"no",label:"No, data matters most"}]});return;}
  if(step==="minsAmount"){
   const vals=[...new Set(left.map(p=>p.mins).filter(Boolean))].sort((a,b)=>a-b);
   bot("How many local minutes would suit you?",{kind:"choices",key:"mins",options:vals.map(v=>({value:v,label:v>=UNL?"Unlimited":`${v.toLocaleString("en")} mins`,count:count({mins:v})}))});return;}
  if(step==="streaming"){
   const withS=count({streaming:true});
   if(!withS||withS===left.length){planStep("results");return;}
   bot(`${left.length} plans left. Would you like free streaming included, like stc tv and Anghami Plus?`,{kind:"choices",key:"streaming",options:[{value:true,label:"Yes, include streaming",count:withS},{value:false,label:"No preference",count:left.length}]});return;}
  if(step==="results"){
   onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2200);
   const s=f.filters,summary=[s.budget&&`up to KD ${s.budget}`,s.data&&(s.data>=UNL?"unlimited data":`${s.data} GB+ data`),s.mins&&(s.mins>=UNL?"unlimited minutes":`${s.mins}+ minutes`),s.streaming&&"free streaming"].filter(Boolean).join(", ");
   track("assistant_recommendations_shown",{family:f.family,results:left.length,filters:s});
   if(!left.length){
    const relaxed=filterPlans(list,{budget:s.budget});
    bot(`I couldn’t find a ${label} plan with ${summary}. Here are the closest options${s.budget?` within KD ${s.budget}`:""}:`,{kind:"plans",plans:(relaxed.length?relaxed:list).slice(0,3)});onExpression?.("confused");
   } else if(!summary)bot(`Here are all ${left.length} ${label} plans, lowest price first:`,{kind:"plans",plans:left,all:true});
   else bot(left.length===1?`This plan matches ${summary}:`:`${left.length} plans match ${summary}. Best value first:`,{kind:"plans",plans:left});
   bot("What would you like to do next?",{kind:"choices",key:"after",options:[...(Object.values(f.filters).some(v=>v!=null&&v!==false)?[]:[{value:"filter",label:"Filter these plans",icon:"edit"}]),{value:"restart",label:"Change my answers",icon:"restart"},{value:"other",label:f.family==="prepaid"?"See postpaid instead":"See prepaid instead"},{value:"ai",label:"Ask stc AI about these",icon:"spark"}]});
  }
 }
 function startPlans(family,all=false){flow.current={type:"plans",family,filters:{}};setExpect(null);track("assistant_flow_started",{flow:family,all});planStep(all?"results":"budget");}

 /* ----- VOUCHER FLOW ----- */
 const vouchers=catalog?.vouchers||[];
 function startVouchers(){flow.current={type:"vouchers"};track("assistant_flow_started",{flow:"vouchers"});
  const cats=[...new Set(vouchers.map(v=>v.category))];
  bot("Which voucher are you looking for? Pick a category, or type a brand like iTunes.",{kind:"choices",key:"vcat",options:[...cats.map(c=>({value:c,label:c,count:vouchers.filter(v=>v.category===c).length})),{value:"__other",label:"Something else",icon:"edit"}]});
  setExpect("brand");}
 function showBrands(cat){const list=vouchers.filter(v=>v.category===cat);bot(`${list.length} ${cat.toLowerCase()} vouchers. Which one?`,{kind:"brands",brands:list});setExpect("brand");}
 function pickBrand(v){flow.current={type:"vouchers",brand:v};track("assistant_voucher_brand",{brand:v.id});
  if(v.regions.length>1){bot(`${v.title} comes in ${v.regions.length} store regions. Which one do you need?`,{kind:"choices",key:"vregion",options:v.regions.map(r=>({value:r.id,label:r.name,count:r.values.length}))});setExpect(null);}
  else showValues(v,v.regions[0]);}
 function showValues(v,r){flow.current={type:"vouchers",brand:v,region:r};
  bot(`Available ${v.title}${v.regions.length>1?` (${r.name})`:""} values. Pick one, or type the amount you need:`,{kind:"choices",key:"vvalue",options:[...r.values.map(x=>({value:x.id,label:x.label.replace(/^\$\$/,"$"),sub:KD(x.amount)})),{value:"__amount",label:"Other amount",icon:"edit"}]});
  setExpect("amount");}
 function voucherChosen(v,r,x){setExpect(null);onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);track("assistant_voucher_value",{brand:v.id,value:x.label,price:x.amount});
  bot("Great choice. Here’s your voucher:",{kind:"voucher",voucher:v,region:r,value:x});
  bot("Anything else?",{kind:"choices",key:"vafter",options:[{value:"another",label:"Choose another value"},{value:"brands",label:"Other vouchers"},{value:"ai",label:"Ask stc AI",icon:"spark"}]});}
 function unavailable(product,amount,suggest=[]){
  onExpression?.("confused");track("assistant_product_unavailable",{product,amount});
  bot(`Sorry, ${product}${amount?` worth ${amount}`:""} isn’t available right now.${suggest.length?" These values are available:":""}`,suggest.length?{kind:"choices",key:"vnear",options:[...suggest,{value:"__request",label:"Request it for me",icon:"ticket",primary:true}]}:{kind:"choices",key:"vreq",options:[{value:"__request",label:"Request it for me",icon:"ticket",primary:true},{value:"brands",label:"See available vouchers"}]});
  flow.current={...flow.current,request:{product,amount}};setExpect(null);}
 function checkAmount(raw){
  const {brand:v,region:r}=flow.current,a=parseAmount(raw);
  if(!a||!a.value){bot("Please type an amount, for example $127 or KD 55.");return;}
  const regionCur=curOf(r.values[0]?.label||"");
  const exact=r.values.find(x=>a.currency==="KD"?Math.abs(x.amount-a.value)<.001:faceOf(x.label)===a.value&&(!a.currency||a.currency===curOf(x.label)||!curOf(x.label)));
  if(exact){voucherChosen(v,r,exact);return;}
  const asked=a.currency==="KD"?`KD ${a.value}`:`${a.currency==="$"||(!a.currency&&regionCur==="$")?"$":""}${a.value}${a.currency&&a.currency!=="$"?` ${a.currency}`:!a.currency&&regionCur&&regionCur!=="$"?` ${regionCur}`:""}`;
  const near=[...r.values].sort((x,y)=>Math.abs((a.currency==="KD"?x.amount:faceOf(x.label))-a.value)-Math.abs((a.currency==="KD"?y.amount:faceOf(y.label))-a.value)).slice(0,2);
  unavailable(`${an(v.title)} ${v.title}${v.regions.length>1?` (${r.name})`:""} voucher`,asked,near.map(x=>({value:x.id,label:x.label.replace(/^\$\$/,"$"),sub:KD(x.amount)})));
  flow.current.request={product:`${v.title}${v.regions.length>1?` (${r.name})`:""} voucher`,amount:asked};}
 function findBrand(q){const n=norm(q);return vouchers.find(v=>norm(v.title)===n)||vouchers.find(v=>n.includes(norm(v.title))||norm(v.title).includes(n));}

 /* ----- ROAMING FLOW ----- */
 function startRoaming(){flow.current={type:"roaming"};track("assistant_flow_started",{flow:"roaming"});
  const pop=["Saudi Arabia","United Arab Emirates","Türkiye","Egypt","United Kingdom","Bahrain"].filter(c=>catalog?.roaming.countries.includes(c));
  bot("Where are you travelling? Pick a country or type it.",{kind:"choices",key:"rcountry",options:pop.map(c=>({value:c,label:c}))});setExpect("country");}
 function findCountry(q){const n=norm(q),list=catalog?.roaming.countries||[];const alias=ALIASES[n];return list.find(c=>norm(c)===n)||(alias&&list.find(c=>c===alias))||list.find(c=>norm(c).startsWith(n))||list.find(c=>n.length>3&&norm(c).includes(n));}
 function roamCountry(c){setExpect(null);flow.current={type:"roaming",country:c};const b=(catalog?.roaming.bundles||[]).filter(x=>x.countries.includes(c));
  if(!b.length){bot(`I couldn’t find a roaming bundle for ${c}.`,{kind:"choices",key:"rnone",options:[{value:"ai",label:"Ask stc AI",icon:"spark"},{value:"restart",label:"Try another country"}]});return;}
  const pre=b.filter(x=>x.type==="prepaid").length,post=b.length-pre;
  bot(`${b.length} bundles work in ${c}. Is your stc line prepaid or postpaid?`,{kind:"choices",key:"rtype",options:[{value:"postpaid",label:"Postpaid",count:post,disabled:!post},{value:"prepaid",label:"Prepaid",count:pre,disabled:!pre}]});}
 function askRoamDays(type){const {country:c}=flow.current,b=(catalog?.roaming.bundles||[]).filter(x=>x.countries.includes(c)&&x.type===type),days=roamingDurations(b);flow.current.lineType=type;
  bot("How many days will you be travelling?",{kind:"choices",key:"rdays",options:days.map(value=>({value,label:`${value} ${value===1?"day":"days"}`,count:roamingForDuration(b,value).length}))});}
 function askRoamData(days){const {country:c,lineType:type}=flow.current,all=(catalog?.roaming.bundles||[]).filter(x=>x.countries.includes(c)&&x.type===type),b=roamingForDuration(all,days),options=roamingDataOptions(b);flow.current.travelDays=Number(days);
  bot("How many GB of roaming data do you need?",{kind:"choices",key:"rdata",options:options.map(value=>({value:Number.isFinite(value)?value:"unlimited",label:Number.isFinite(value)?`${value} GB`:"Unlimited",count:roamingForData(b,Number.isFinite(value)?value:"unlimited").length}))});}
 function roamResults(data){const {country:c,lineType:type,travelDays:days}=flow.current,all=(catalog?.roaming.bundles||[]).filter(x=>x.countries.includes(c)&&x.type===type),b=roamingForData(roamingForDuration(all,days),data);
  onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);track("assistant_recommendations_shown",{family:"roaming",results:b.length,country:c,travel_days:days,data_requirement:data});
  bot(`Best ${type==="prepaid"?"prepaid":"postpaid"} roaming plans for ${days} ${days===1?"day":"days"} with ${data==="unlimited"?"unlimited data":`${data} GB`} in ${c}:`,{kind:"roam",bundles:b});
  bot("Anything else?",{kind:"choices",key:"rafter",options:[{value:"restart",label:"Another country"},{value:"ai",label:"Ask stc AI",icon:"spark"}]});}

 /* ----- DEVICE FLOW: smart filter -> colour -> storage -> stock -> customer -> plans -> proceed ----- */
 const [compare,setCompare]=useState([]),shopRef=useRef(null);
 const loadShop=useCallback(async()=>{if(shopRef.current)return shopRef.current;const r=await fetch("/api/assistant/devices");if(!r.ok)throw new Error("unavailable");shopRef.current=await r.json();return shopRef.current;},[]);
 const recorded=()=>{const at=shopRef.current?.updatedAt;return at?new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuwait",dateStyle:"medium"}).format(new Date(at)):"";};
 const sayList=a=>a.length<2?a.join(""):`${a.slice(0,-1).join(", ")} and ${a.at(-1)}`;
 const sameColour=(a,b)=>norm(a)===norm(b)||norm(a).includes(norm(b))||norm(b).includes(norm(a));
 async function startDevices(q=""){
  setExpect(null);let data;
  try{data=await loadShop();}catch{flow.current={type:"device"};bot("I can’t load our devices right now. You can still ask stc AI anything.",{kind:"choices",key:"dfail",options:[{value:"retry",label:"Try again",icon:"restart"},{value:"ai",label:"Ask stc AI",icon:"spark"}]});return;}
  const {model,...filters}=q?parseDeviceQuery(q,data.devices):{};
  flow.current={type:"device",filters};track("assistant_flow_started",{flow:"devices"});
  if(model){chooseDevice(model,filters);return;}
  if(filters.category||filters.brand||filters.gb||filters.colour||filters.budget||filters.inStock){showDevices();return;}
  const counts=CATEGORIES.map(c=>({...c,count:data.devices.filter(d=>categoryOf(d)===c.id).length})).filter(c=>c.count);
  bot("Happy to help you find a device. What are you looking for? You can also type it, like “Samsung phone under KD 20 a month”.",{kind:"choices",key:"dcat",options:counts.map(c=>({value:c.id,label:c.label,count:c.count}))});
 }
 function askBrand(){const f=flow.current.filters,list=filterDevices(shopRef.current.devices,f),brands=[...new Set(list.map(d=>d.brand).filter(Boolean))];
  if(brands.length<2){showDevices();return;}
  bot("Any brand in mind?",{kind:"choices",key:"dbrand",options:[...brands.map(b=>({value:b,label:b,count:list.filter(d=>d.brand===b).length})).sort((a,b)=>b.count-a.count),{value:"__any",label:"Any brand",count:list.length}]});}
 function showDevices(){
  const f=flow.current.filters,all=shopRef.current.devices,list=filterDevices(all,f),sum=describeFilters(f);
  track("assistant_recommendations_shown",{family:"devices",results:list.length,filters:sum});
  if(!list.length){const relaxed=filterDevices(all,{category:f.category,brand:f.brand});onExpression?.("confused");
   bot(`I couldn’t find a device${sum?` with ${sum}`:""}.${relaxed.length?" These are the closest options:":""}`,relaxed.length?{kind:"devices",devices:relaxed}:{});}
  else{onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);bot(`${list.length===1?"1 device matches":`${list.length} devices match`}${sum?` ${sum}`:""}, in-stock first. Choose one, or tick Compare on up to 3.`,{kind:"devices",devices:list});}
  const gbs=[...new Set(list.flatMap(d=>d.capacities.map(c=>c.gb)).filter(Boolean))].sort((a,b)=>a-b);
  bot("Want to narrow it down?",{kind:"choices",key:"drefine",options:[{value:"budget",label:"Monthly budget"},...(gbs.length>1?[{value:"storage",label:"Storage size"}]:[]),...(f.inStock?[]:[{value:"stock",label:"Only in stock"}]),{value:"restart",label:"Start again",icon:"restart"}]});
 }
 function chooseDevice(d,prefs={}){
  setExpect(null);const f=flow.current;Object.assign(f,{type:"device",filters:f.filters||{},device:d,cap:null,col:null,colour:null,choice:null,wantGb:prefs.gb||null});
  track("assistant_device_selected",{device:d.id});
  const colours=coloursOf(d),wanted=prefs.colour&&colours.find(c=>sameColour(c.name,prefs.colour));
  if(prefs.colour&&!wanted)bot(`The ${d.title} doesn’t come in ${prefs.colour}. It comes in ${sayList(colours.map(c=>c.name))}.`);
  if(wanted||colours.length===1){f.colour=(wanted||colours[0]).name;askStorage();return;}
  askColour();
 }
 function askColour(){const d=flow.current.device,colours=coloursOf(d);
  bot(`The ${d.title} comes in ${colours.length} colours. Which colour do you prefer?`,{kind:"choices",key:"dcolour",options:colours.map(c=>({value:c.name,label:c.name,sub:STATUS[colourStatusOf(d,c.name)],swatch:c.code}))});}
 function askStorage(){const f=flow.current,d=f.device,caps=d.capacities,wanted=f.wantGb&&caps.find(c=>c.gb===f.wantGb);
  if(f.wantGb&&!wanted)bot(`The ${d.title} isn’t offered with ${f.wantGb>=1024?`${f.wantGb/1024} TB`:`${f.wantGb} GB`}. It comes with ${sayList(caps.map(c=>c.label))}.`);
  f.wantGb=null;
  if(wanted||caps.length===1){chooseVariant(wanted||caps[0]);return;}
  bot(`Which storage would you like for the ${d.title} in ${f.colour}?`,{kind:"choices",key:"dstorage",options:caps.map(c=>{const col=c.colours.find(x=>x.name===f.colour),best=cheapestPlan(c);
   return {value:c.label,label:c.label,sub:col?`${STATUS[col.status]}${best?` · from ${KD(best.total)}/mo`:c.cashEligible?` · ${KD(c.cash)}`:""}`:"Not in this colour",disabled:!col};})});}
 function chooseVariant(cap){
  const f=flow.current,d=f.device,col=cap.colours.find(x=>x.name===f.colour)||cap.colours[0];Object.assign(f,{cap,col,colour:col.name});
  track("assistant_device_variant",{device:d.id,capacity:cap.label,colour:col.name,status:col.status});
  if(!buyable(col.status)){outOfStock();return;}
  onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);
  bot(`Good choice. The ${d.title}${cap.label!=="Standard"?` ${cap.label}`:""} in ${col.name} is ${col.status==="preorder"?"available to pre-order":"in stock"}${recorded()?` (as recorded on ${recorded()})`:""}.`);
  bot("Are you already an stc customer?",{kind:"choices",key:"dcustomer",options:[{value:"yes",label:"Yes, I’m with stc"},{value:"no",label:"No, I’m new to stc"},{value:"plans",label:"Just show me the options"}]});
 }
 function outOfStock(){
  const {device:d,cap,col}=flow.current,alt=[];onExpression?.("confused");track("assistant_device_out_of_stock",{device:d.id,capacity:cap.label,colour:col.name});
  for(const c of d.capacities)for(const x of c.colours)if(buyable(x.status))alt.push({c,x,score:(c.label===cap.label?2:0)+(x.name===col.name?1:0)});
  alt.sort((a,b)=>b.score-a.score);
  const similar=filterDevices(shopRef.current.devices,{category:categoryOf(d),inStock:true}).filter(x=>x.route!==d.route);
  bot(`Sorry, the ${d.title}${cap.label!=="Standard"?` ${cap.label}`:""} in ${col.name} is currently out of stock. Availability can change, and I can let you know as soon as it’s back.${alt.length?"":` No other colour or storage of the ${d.title} is in stock right now either.`}`,
   {kind:"choices",key:"doos",options:[{value:"notify",label:"Notify me when available",icon:"bell",primary:true},...alt.slice(0,3).map(a=>({value:`alt:${a.c.label}|${a.x.name}`,label:`${a.x.name}${a.c.label!=="Standard"?` · ${a.c.label}`:""}`,sub:STATUS[a.x.status],swatch:a.x.code})),...(similar.length?[{value:"similar",label:"Similar devices in stock",count:similar.length}]:[]),{value:"other",label:"Choose another device"}]});
 }
 function openNotify(){const {device,cap,col}=flow.current;track("assistant_notify_opened",{device:device.id});setExpect(null);
  bot("Leave your details and we’ll contact you when it’s available again.",{kind:"notify",device,cap,col});}
 function showPlans(){
  const {device:d,cap,col}=flow.current,n=cap.plans.length;
  if(n)bot("These plans are available:",{kind:"dplans",device:d,cap,col,plansOnly:flow.current.customer==="yes"});
  else bot(cap.cashEligible||cap.zeed.length?`I don’t have plan offers recorded for the ${d.title}${cap.label!=="Standard"?` ${cap.label}`:""}, but you can get it these ways:`:`I don’t have prices recorded for the ${d.title}${cap.label!=="Standard"?` ${cap.label}`:""}. Its product page has the latest offers.`,{kind:"dplans",device:d,cap,col});
  bot("Would you like to go ahead with one of these, or change something?",{kind:"choices",key:"dafter",options:[{value:"variant",label:"Different colour or storage"},{value:"compare",label:"Compare with another device"},{value:"page",label:"Open product page"},{value:"ai",label:"Ask about these options",icon:"spark"}]});
 }
 function choosePlan(choice){
  const {device:d,cap,col}=flow.current;track("assistant_device_plan_selected",{device:d.id,plan:choice.plan?.id||(choice.cash?"cash":"zeed"),months:choice.term?.months||choice.zeed?.months});
  user(choice.plan?`${choice.plan.name} · ${choice.term.months} months`:choice.cash?"Buy outright":`zeed · ${choice.zeed.months} months`);
  // the cart opens with everything preselected; the conversation is kept and continues on the next page
  saveCart({route:d.route,capacity:cap.label,colour:col.name,purchase:choice.plan?{type:"plan",planId:choice.plan.id,months:choice.term.months}:choice.cash?{type:"cash"}:{type:"zeed",months:choice.zeed.months},number:"standard",from:"chat"});
  bot(`Great choice! I’ve added it to your cart with everything preselected. You can still change any option there.`,{kind:"summary",device:d,cap,col,choice});
  bot("Taking you to your cart…");
  try{sessionStorage.setItem("stc-ak-chat-open","0");sessionStorage.setItem("akb-note",JSON.stringify({text:`Your ${d.title} is in your cart. I’m here if you need help.`,at:Date.now()}));}catch{}
  setTimeout(()=>{location.href="/en/estore/cart";},1500);
 }
 function toggleCompare(d){setCompare(list=>list.some(x=>x.route===d.route)?list.filter(x=>x.route!==d.route):list.length<3?[...list,d]:list);track("assistant_device_compare_toggle",{device:d.id});}
 function showCompare(list){user(`Compare ${list.map(d=>d.title).join(", ")}`);track("assistant_device_compare",{devices:list.map(d=>d.id)});
  bot(`Here’s how they compare${recorded()?` (prices and stock as recorded on ${recorded()})`:""}:`,{kind:"compare",devices:list});setCompare([]);}
 function trackRequest(initial={}){setExpect(null);bot("Enter your reference number and the mobile number you registered with.",{kind:"track",initial});}
 const modelsIn=q=>{const n=` ${norm(q)} `;return (shopRef.current?.devices||[]).filter(d=>{const t=norm(d.title).replace(/\b(5g|4g)\b/g,"").trim();return t.length>3&&n.includes(` ${t} `);}).sort((a,b)=>b.title.length-a.title.length).filter((d,i,a)=>!a.slice(0,i).some(x=>norm(x.title).includes(norm(d.title))));};

 /* ----- BUILD YOUR OWN PLAN: same steps, options and prices as the "Customize your plan" section ----- */
 const planRef=useRef(null);
 const loadPlans=useCallback(async()=>{planRef.current ||= await loadPlansData();return planRef.current;},[]);
 const cFamily=()=>familyOf(flow.current.config.family);
 const cOpts=()=>{const {hub}=planRef.current,c=flow.current.config;return optionsFor(hub,c.family,plansFor(hub,c.family).find(p=>p.id===c.planId));};
 const cSoFar=()=>{const p=priceOf(planRef.current.hub,flow.current.config);return p.ready?` So far: KD ${money(p.dueToday)} today${p.monthly?`, then KD ${money(p.monthly)} a month`:""}.`:"";};
 const cSet=patch=>{flow.current.config=normaliseCustom(planRef.current.hub,{...flow.current.config,...patch});};
 const C_STEPS=["duration","lines","number","addons","extras","fulfilment","store","summary"];
 async function startCustomize(q=""){
  setExpect(null);
  try{await loadPlans();}catch{bot("I can’t load the plans right now. You can still use the Customize your plan section on the homepage.",{kind:"choices",key:"cfail",options:[{value:"retry",label:"Try again",icon:"restart"},{value:"page",label:"Open Customize your plan"}]});return;}
  const n=norm(q),fam=[["youth",/youth/],["internet",/internet plan|data plan|5g data/],["travel",/travel|trip|traveller|esim for/],["aman",/aman|camera/],["home",/home 5g|baity|home internet/],["fiber",/fib(er|re)/],["vip",/vip|tamayouz/],["postpaid",/postpaid|monthly plan|always on/],["prepaid",/prepaid|go plan/]].find(([,re])=>re.test(n))?.[0];
  flow.current={type:"custom",config:defaultConfig(fam||"prepaid"),c:0};track("assistant_flow_started",{flow:"customize"});
  if(fam){askCustomPlan();return;}
  const {hub}=planRef.current;
  bot("Let’s build a plan that fits you. Which type of plan would you like to start from?",{kind:"choices",key:"cfam",options:FAMILIES.map(f=>({value:f.id,label:f.label,sub:f.note,count:plansFor(hub,f.id).length})).filter(o=>o.count)});
 }
 function askCustomPlan(){
  const {hub}=planRef.current,f=cFamily(),list=plansFor(hub,f.id);
  bot(`Pick a ${f.label} plan to start from. You can change every option after this.`,{kind:"cplans",billing:f.billing,plans:list.map(p=>({id:p.id,title:p.title,subtitle:p.subtitle,price:p.price,top:(p.details||p.benefits||[]).filter(d=>!/price|renewal/i.test(d.label)).slice(0,3)}))});
 }
 function customStep(from){
  const o=cOpts(),c=flow.current.config,{stores}=planRef.current;
  for(const step of C_STEPS.slice(C_STEPS.indexOf(from))){
   if(step==="duration"&&o.durations.length>1){bot("How long would you like it for? Paying for longer saves you money.",{kind:"choices",key:"cdur",options:o.durations.map(d=>({value:d.months,label:d.label,sub:`KD ${money(d.price)}${d.discount>0?` · save ${d.discount}%`:""}`}))});return;}
   if(step==="lines"&&o.lines){const travel=cFamily().kind==="travel";bot(travel?"How many travellers? Each gets their own eSIM.":"How many lines? Each line gets its own number and the same plan.",{kind:"choices",key:"clines",options:Array.from({length:o.lines.max},(_,i)=>({value:i+1,label:`${i+1} ${travel?(i?"travellers":"traveller"):(i?"lines":"line")}`}))});return;}
   if(step==="number"&&o.numberTypes){bot(`Which number type would you like?${cSoFar()}`,{kind:"choices",key:"cnum",options:o.numberTypes.map(n=>({value:n.id,label:n.label,sub:n.price==null?`${n.hint} · priced at checkout`:`${n.hint} · free`}))});return;}
   if(step==="addons"&&o.addons.length){askAddons();return;}
   if(step==="extras"&&o.extras.length){askExtras();return;}
   if(step==="fulfilment"&&o.fulfilment.length>1){bot("How would you like to get your SIM?",{kind:"choices",key:"cful",options:o.fulfilment.map(id=>({value:id,label:FULFILMENT[id].label,sub:FULFILMENT[id].hint}))});return;}
   if(step==="store"&&c.fulfilment==="pickup"&&!c.store){const govs=[...new Set(stores.filter(x=>x.type==="store").map(x=>x.governorate))];bot("Which governorate is best for pickup?",{kind:"choices",key:"cgov",options:govs.map(g=>({value:g,label:g,count:stores.filter(x=>x.type==="store"&&x.governorate===g).length}))});return;}
   if(step==="summary"){customSummary();return;}
  }
 }
 function askAddons(more=false){const o=cOpts(),c=flow.current.config;
  bot(more?`Added.${cSoFar()} Anything else?`:`Would you like any ${o.addonLabel.toLowerCase()}? They’re one-time add-ons on top of your plan.`,{kind:"choices",key:"caddon",options:[{value:"__done",label:more?"Done adding":"No, thanks",primary:more},...o.addons.slice(0,8).map(a=>({value:a.id,label:a.title,sub:`KD ${money(a.price)}${c.addons?.[a.id]?` · ${c.addons[a.id]} added`:""}`,disabled:(c.addons?.[a.id]||0)>=MAX_ADDON_QTY}))]});}
 function askExtras(more=false){const o=cOpts(),c=flow.current.config;
  bot(more?`Updated.${cSoFar()} Any other extras?`:"Would you like any extras for your home plan?",{kind:"choices",key:"cextra",options:[{value:"__done",label:more?"Done":"No extras",primary:more},...o.extras.map(x=>({value:x.id,label:`${c.extras?.[x.id]?"Remove ":""}${x.label}`,sub:`${x.from?"from ":""}KD ${money(x.price)}/mo`}))]});}
 function customSummary(){
  const config={...flow.current.config};onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);
  track("assistant_customize_summary",{plan_family:config.family,plan_id:config.planId,due_today:priceOf(planRef.current.hub,config).dueToday});
  bot("Here’s your plan. This is the same price summary as the Customize your plan section:",{kind:"cprice",config});
  bot("Would you like to continue to checkout?",{kind:"choices",key:"cafter",options:[{value:"go",label:"Continue to checkout",primary:true},{value:"change",label:"Change something",icon:"edit"},{value:"restart",label:"Start over",icon:"restart"}]});
 }
 function customHandoff(){
  const config=flow.current.config;track("assistant_customize_handoff",{plan_family:config.family,plan_id:config.planId});
  try{localStorage.setItem("akh-customize-draft-v1",JSON.stringify({config,at:Date.now()}));sessionStorage.setItem("stc-ak-chat-open","0");sessionStorage.setItem("akb-note",JSON.stringify({text:"Your plan is ready. Add your details to finish.",at:Date.now()}));}catch{}
  if(onAkPage()&&document.getElementById("akh-customize")){bot("Opening checkout for your plan on this page…");setTimeout(()=>{leave();window.dispatchEvent(new CustomEvent("akh-customize",{detail:{config,step:"details",source:"assistant"}}));},600);}
  else{bot("Taking you to checkout for your plan…");setTimeout(()=>{location.href="/en/AK-home1#customize-details";},1200);}
 }

 /* ----- start / routing ----- */
 startRef.current=id=>start(id);
 function start(id,label){
  if(label)user(label);
  if(!catalog&&id!=="ai"){pendingStart.current=id;track("assistant_offers_while_loading",{topic:id});
   bot(catalogError?"I can’t load our products right now, I’ll keep trying. Meanwhile, here are today’s best offers:":"One moment, loading stc products… Meanwhile, here are today’s best offers:",{kind:"offers"});if(catalogError)loadCatalog();return;}
  if(id==="prepaid"||id==="postpaid")startPlans(id);
  else if(id==="vouchers")startVouchers();
  else if(id==="devices")startDevices();
  else if(id==="custom")startCustomize();
  else if(id==="roaming")startRoaming();
  else if(id==="pay"){flow.current={type:"pay"};askPayId();}
  else{flow.current={};setExpect(null);bot("Sure, ask me anything about stc: plans, devices, offers, bills or support.");input.current?.focus();}
 }
 async function pick(item,o){
  answer(item,o.value);user(o.label+(o.sub?` · ${o.sub}`:""));track("assistant_option_selected",{question:item.key,option:String(o.value)});
  if(/^d/.test(item.key)&&!shopRef.current)await loadShop().catch(()=>{});
  if(/^c/.test(item.key)&&!planRef.current)await loadPlans().catch(()=>{});
  await think();
  const f=flow.current;
  switch(item.key){
   // "Show all plans" lists every plan right away; a budget continues with the filter questions
   case "budget":if(o.value==="all"){f.filters={};planStep("results");}else{f.filters.budget=o.value==="any"?null:o.value;planStep("data");}break;
   case "data":setExpect(null);f.filters.data=o.value;planStep(f.family==="prepaid"||f.family==="postpaid"?"mins":"results");break;
   case "needMins":if(o.value==="yes")planStep("minsAmount");else{f.filters.mins=null;planStep(f.family==="prepaid"?"streaming":"results");}break;
   case "mins":f.filters.mins=o.value;planStep(f.family==="prepaid"?"streaming":"results");break;
   case "streaming":f.filters.streaming=o.value;planStep("results");break;
   case "after":if(o.value==="filter"){f.filters={};f.filtering=true;planStep("budget");}else if(o.value==="restart")startPlans(f.family);else if(o.value==="other")startPlans(f.family==="prepaid"?"postpaid":"prepaid");else askAi(`Help me choose between stc ${f.family} plans: ${filterPlans(planList(f.family),f.filters).slice(0,3).map(p=>p.title).join(", ")}`);break;
   case "vcat":if(o.value==="__other"){bot("Type the voucher brand you need, for example Netflix or Xbox.");setExpect("brand");}else showBrands(o.value);break;
   case "vregion":showValues(f.brand,f.brand.regions.find(r=>r.id===o.value));break;
   case "vvalue":case "vnear":
    if(o.value==="__amount"){bot("Type the amount you need, for example $127 or KD 55.");setExpect("amount");}
    else if(o.value==="__request")openForm();
    else{const x=f.region.values.find(v=>v.id===o.value);voucherChosen(f.brand,f.region,x);}break;
   case "vreq":if(o.value==="__request")openForm();else startVouchers();break;
   case "vafter":if(o.value==="another")showValues(f.brand,f.region);else if(o.value==="brands")startVouchers();else askAi(`Tell me about ${f.brand?.title||""} vouchers at stc`);break;
   case "rcountry":roamCountry(o.value);break;
   case "rtype":askRoamDays(o.value);break;
   case "rdays":askRoamData(o.value);break;
   case "rdata":roamResults(o.value);break;
   case "rafter":case "rnone":if(o.value==="restart")startRoaming();else askAi(`Roaming in ${f.country} with stc`);break;
   case "pctx":if(o.value==="more"&&f.ctx){setText(f.ctx.title);setTimeout(()=>document.getElementById("akg-send")?.click(),60);}else{flow.current={};bot("Sure! What can I help you with?",{kind:"choices",key:"start",options:START.map(x=>({value:x.id,label:x.label,icon:x.icon}))});}break;
   case "ptype":f.lineType=o.value;f.intent=o.value==="prepaid"?"recharge":"bill";askPayId();break;
   case "pid":setExpect(null);payMobile(o.value);break;
   case "potp":if(o.value==="resend")payCivil(f.civilId);else{f.civilId=null;bot("Sure. Please share the mobile number you’d like to pay for.");setExpect("payid");}break;
   case "pnf":if(o.value==="quick")location.href="/en/AK-home1#service-pay";else if(o.value==="civil"){bot("Please share your 12-digit Civil ID.");setExpect("payid");}else{bot("Please type the 8-digit mobile number again.");setExpect("payid");}break;
   case "pafter":if(o.value==="another"){flow.current={type:"pay"};askPayId();}else{flow.current={};bot("Happy to help! Is there anything else?",{kind:"choices",key:"start",options:START.map(x=>({value:x.id,label:x.label,icon:x.icon}))});}break;
   case "kbseg":{const kb=await kbLookup("",o.value);if(kb)showKb(kb);else askAi(o.label);break;}
   case "kbrel":if(o.value==="__pay"){flow.current={type:"pay"};startPay({intent:"recharge",lineType:"prepaid"});}else{const kb=await kbLookup(o.value);if(kb)showKb(kb);else askAi(o.value);}break;
   case "start":start(o.value);break;
   case "thanks":if(o.value==="end"){track("assistant_end_chat",{from:"thanks"});onEndChat?.();}else{flow.current={};bot("Sure! What can I help you with?",{kind:"choices",key:"start",options:START.map(x=>({value:x.id,label:x.label,icon:x.icon}))});}break;
   case "cfail":if(o.value==="retry")startCustomize();else location.href="/en/AK-home1#customize-plan";break;
   case "cfam":f.config=defaultConfig(o.value);askCustomPlan();break;
   case "cdur":cSet({months:o.value});customStep("lines");break;
   case "clines":cSet({lines:o.value});customStep("number");break;
   case "cnum":cSet({number:o.value});customStep("addons");break;
   case "caddon":if(o.value==="__done")customStep("extras");else{cSet({addons:{...f.config.addons,[o.value]:(f.config.addons?.[o.value]||0)+1}});askAddons(true);}break;
   case "cextra":if(o.value==="__done")customStep("fulfilment");else{cSet({extras:{...f.config.extras,[o.value]:!f.config.extras?.[o.value]}});askExtras(true);}break;
   case "cful":cSet({fulfilment:o.value,store:""});customStep("store");break;
   case "cgov":{const list=planRef.current.stores.filter(x=>x.type==="store"&&x.governorate===o.value);bot(`Which store in ${o.value}?`,{kind:"choices",key:"cstore",options:list.slice(0,10).map(x=>({value:x.id,label:x.place||x.name,sub:x.hours}))});break;}
   case "cstore":cSet({store:o.value,gov:planRef.current.stores.find(x=>x.id===o.value)?.governorate||""});customSummary();break;
   case "cafter":if(o.value==="go")customHandoff();else if(o.value==="restart")startCustomize();else{const opt=cOpts();bot("What would you like to change?",{kind:"choices",key:"cchange",options:[{value:"plan",label:"Plan"},...(opt.durations.length>1?[{value:"duration",label:"Plan length"}]:[]),...(opt.lines?[{value:"lines",label:"Lines"}]:[]),...(opt.numberTypes?[{value:"number",label:"Number type"}]:[]),...(opt.addons.length?[{value:"addons",label:"Add-ons"}]:[]),...(opt.extras.length?[{value:"extras",label:"Extras"}]:[]),...(opt.fulfilment.length>1?[{value:"fulfilment",label:"SIM delivery"}]:[])]});}break;
   case "cchange":if(o.value==="plan")askCustomPlan();else{if(o.value==="fulfilment")cSet({store:""});f.c=1;customStep(o.value);}break;
   case "dfail":if(o.value==="retry")startDevices();else askAi("Which devices does stc have?");break;
   case "dcat":f.filters.category=o.value;askBrand();break;
   case "dbrand":f.filters.brand=o.value==="__any"?null:o.value;showDevices();break;
   case "drefine":
    if(o.value==="budget"){bot("What’s your monthly budget for the device and plan together?",{kind:"choices",key:"dbudget",hint:"Or type an amount, e.g. 22",options:[15,20,25,30,40].map(v=>({value:v,label:`Up to KD ${v}`,count:filterDevices(shopRef.current.devices,{...f.filters,budget:{monthly:v}}).length})).map(x=>({...x,disabled:!x.count}))});setExpect("dbudget");}
    else if(o.value==="storage"){const gbs=[...new Set(filterDevices(shopRef.current.devices,f.filters).flatMap(d=>d.capacities.map(c=>c.gb)).filter(Boolean))].sort((a,b)=>a-b);bot("Which storage size?",{kind:"choices",key:"dgb",options:gbs.map(g=>({value:g,label:g>=1024?`${g/1024} TB`:`${g} GB`,count:filterDevices(shopRef.current.devices,{...f.filters,gb:g}).length}))});}
    else if(o.value==="stock"){f.filters.inStock=true;showDevices();}
    else startDevices();break;
   case "dbudget":setExpect(null);f.filters.budget={monthly:o.value};showDevices();break;
   case "dgb":f.filters.gb=o.value;showDevices();break;
   case "dcolour":f.colour=o.value;askStorage();break;
   case "dnocolour":if(o.value==="others"){f.filters={category:categoryOf(f.device),colour:f.askedColour,inStock:true};f.device=null;showDevices();}else if(o.value==="pick")askColour();else showPlans();break;
   case "dstorage":chooseVariant(f.device.capacities.find(c=>c.label===o.value));break;
   case "doos":
    if(o.value==="notify")openNotify();
    else if(o.value.startsWith("alt:")){const [cap,col]=o.value.slice(4).split("|");f.colour=col;chooseVariant(f.device.capacities.find(c=>c.label===cap));}
    else if(o.value==="similar"){f.filters={category:categoryOf(f.device),inStock:true};showDevices();}
    else{f.filters={category:categoryOf(f.device)};showDevices();}break;
   case "dcustomer":f.customer=o.value;showPlans();break;
   case "dafter":
    if(o.value==="variant")askColour();
    else if(o.value==="compare"){setCompare([f.device]);const similar=filterDevices(shopRef.current.devices,{category:categoryOf(f.device)}).filter(x=>x.route!==f.device.route);bot(`Which device should I compare the ${f.device.title} with? Tick Compare on one or two below, or type a model name.`,{kind:"devices",devices:similar});setExpect("dcompare");}
    else if(o.value==="page"){track("assistant_device_page",{device:f.device.id});location.href=f.device.route;}
    else askAi(`For the ${f.device.title} ${f.cap.label} at stc, which plan is the best value and what are the commitment terms?`);break;
   case "dproceed":
    if(o.value==="yes"){track("assistant_device_proceed",{device:f.device.id});bot(`Taking you to the ${f.device.title} page to finish your order. On this preview site, checkout is a demonstration and no real order is placed.`);setTimeout(()=>{location.href=f.device.route;},1800);}
    else if(o.value==="plans")showPlans();else askColour();break;
   default:break;
  }
 }
 function openForm(){const r=flow.current.request||{};track("assistant_enquiry_opened",{product:r.product});bot("No problem. Fill this in and our team will get back to you.",{kind:"form",product:r.product||"",amount:r.amount||""});setExpect(null);}
 const history=useMemo(()=>items.filter(i=>i.text).slice(-10).map(i=>({role:i.from==="user"?"user":"assistant",text:String(i.text).slice(0,500)})),[items]);

/* ----- recharge & bill payment ----- */
 // one journey for both: intent → identify the line(s) → show what's due → choose → deep link to the payment screen
 const payPost=async(url,body)=>{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||"Something went wrong. Please try again."),{status:r.status});return d;};
 function startPay(p){
  const f=flow.current.type==="pay"?flow.current:(flow.current={type:"pay"});
  if(p.intent)f.intent=p.intent;if(p.lineType)f.lineType=p.lineType;if(p.all)f.all=true;
  if(f.lineType==="prepaid"&&!f.intent)f.intent="recharge";if(f.lineType==="postpaid"&&!f.intent)f.intent="bill";
  track("assistant_pay_intent",{intent:f.intent||"",line_type:f.lineType||"",with:p.mobile?"mobile":p.civilId?"civil":"none"});
  if(p.problem){onExpression?.("confused");bot(p.problem);setExpect("payid");return;}
  if(p.mobile){payMobile(p.mobile);return;}
  if(p.civilId){payCivil(p.civilId);return;}
  if(f.intent==="recharge"&&!f.lineType&&!f.all){bot("Is your number a Prepaid or Postpaid line?",{kind:"choices",key:"ptype",options:[{value:"prepaid",label:"Prepaid",sub:"Recharge"},{value:"postpaid",label:"Postpaid",sub:"Bill payment"}]});return;}
  askPayId();
 }
 function askPayId(){const f=flow.current,mine=/^[4569]\d{7}$/.test(me?.mobile||"")?me.mobile:"";
  bot(f.all?"Please share your Civil ID so I can find all the numbers registered to you.":f.lineType==="prepaid"?"Sure! Please share your prepaid mobile number, or your Civil ID.":f.intent==="bill"?"Sure! Please share your postpaid mobile number or Civil ID.":"Please share your mobile number or Civil ID to retrieve your associated lines.",
   mine&&!f.all?{kind:"choices",key:"pid",options:[{value:mine,label:`Use my number ${fmtMobile(mine)}`}]}:{});
  setExpect("payid");
 }
 async function payMobile(m){const f=flow.current;
  let d;try{d=await payPost("/api/pay/lookup",{mobile:m});}catch(e){bot(e.message);setExpect("payid");return;}
  const l=d.lines[0];setExpect(null);
  if(!l){onExpression?.("confused");bot(`I couldn’t find ${fmtMobile(m)} as an active stc line. Please check the number.`,{kind:"choices",key:"pnf",options:[{value:"retry",label:"Enter the number again"},{value:"civil",label:"Use my Civil ID"},{value:"quick",label:"Open Quick Pay"}]});setExpect("payid");return;}
  f.lines=[l];
  if(f.intent==="recharge"&&l.type==="postpaid")bot(`${fmtMobile(l.mobile)} is a postpaid line, so it doesn’t need a recharge. Here’s its bill instead.`);
  else if(f.intent==="bill"&&l.type==="prepaid")bot(`${fmtMobile(l.mobile)} is a prepaid line, so there’s no bill to pay. You can recharge it instead.`);
  if(!(l.amount>0)){onExpression?.("wink");bot(`Good news! Your postpaid number ${fmtMobile(l.mobile)} has no outstanding payment right now.`,{kind:"choices",key:"pafter",options:[{value:"another",label:"Pay for another number"},{value:"done",label:"That’s all"}]});return;}
  onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);
  bot(l.type==="prepaid"?`Your prepaid number ${fmtMobile(l.mobile)} is eligible for a recharge of KD ${l.amount} based on your active bundle (${l.product}). Please proceed using the recharge option below.`:`Your postpaid number ${fmtMobile(l.mobile)} has an outstanding payment of KD ${l.amount}. Please find the payment option below to settle your bill.`,{kind:"payline",line:l});
 }
 async function payCivil(c,otp){const f=flow.current;f.civilId=c;
  let d;try{d=await payPost("/api/pay/lookup",{civilId:c,...(otp?{otp}:{})});}
  catch(e){onExpression?.("confused");if(e.status===410||e.status===429)bot(e.message,{kind:"choices",key:"potp",options:[{value:"resend",label:"Send a new code"},{value:"mobile",label:"Use a mobile number instead"}]});else{bot(e.message);setExpect(otp?"payotp":"payid");}return;}
  if(d.unknownCivil){onExpression?.("confused");bot("I couldn’t find any stc lines for that Civil ID. Please check the 12 digits, or share the mobile number instead.");setExpect("payid");return;}
  if(d.verify){bot(`Local preview: use the dedicated verification form below for ${d.mobileMasked}. No SMS is sent.`,{kind:"choices",key:"potp",options:[{value:"resend",label:"Send a new code"},{value:"mobile",label:"Use a mobile number instead"}]});setExpect("payotp");return;}
  if(d.verified==="otp")refreshAccount();
  setExpect(null);f.lines=d.lines;onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);
  bot(`Thanks${d.customer?.preferredName?`, ${d.customer.preferredName}`:""}! We found ${d.lines.length===1?"this mobile number":`these ${d.lines.length} mobile numbers`} associated with your Civil ID.`,{kind:"paylines",lines:d.lines});
 }
 async function payNow(items,total){
  let d;try{d=await payPost("/api/pay",{items,total});}catch(e){onExpression?.("confused");bot(e.message);return;}
  track("assistant_pay_link",{lines:items.length,total:d.total});
  setItems(x=>x.map(i=>(i.kind==="payline"||i.kind==="paylines")&&!i.done?{...i,done:true}:i));
  bot(`All set. Taking you to the secure payment screen for KD ${d.total}…`);
  try{sessionStorage.setItem("stc-ak-chat-open","0");sessionStorage.setItem("akb-note",JSON.stringify({text:"Your payment is ready. I’m here if you need help.",at:Date.now()}));}catch{}
  setTimeout(()=>{location.href=d.link;},1200);
 }
/* ----- stc Knowledge Base ----- */
 const kbLookup=async(q,id)=>{try{const r=await fetch(`/api/assistant/faq?${id?`id=${encodeURIComponent(id)}`:`q=${encodeURIComponent(q)}`}`);const d=await r.json();return r.ok&&d.match&&(id||d.question)?d.match:null;}catch{return null;}};
 function showKb(kb){
  track("assistant_kb_answer",{question:kb.question,segment:kb.segment,score:kb.score,ambiguous:kb.ambiguous});
  if(kb.ambiguous){bot(`The answer to “${kb.question}” depends on your service. Which one do you have?`,{kind:"choices",key:"kbseg",options:kb.options.map(o=>({value:o.id,label:o.segment}))});return;}
  onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);
  bot("Here’s the answer from the stc Knowledge Base:",{kind:"faq",faq:kb});
  const next=[...kb.related.map(q=>({value:q,label:q})),...(/recharge|top ?up/i.test(kb.question)?[{value:"__pay",label:"Recharge my line now",primary:true}]:[])];
  if(next.length)bot("You might also want to know:",{kind:"choices",key:"kbrel",options:next});
 }
 async function submitText(e,incoming){
  e?.preventDefault();const q=(incoming??text).trim();if(!q||busy||session.busy||session.expired)return;setText("");
  const ex=expect;
  if(containsPrivateInput(q)||(ex==="payotp"&&/^\d{3,6}$/.test(q))){bot(privateInputReply(pageLang));if(flow.current.type==="pay")setExpect(ex==="payotp"?"payotp":"payid");return;}
  if(!ex){askAi(q);return;} user(q);
  // Knowledge Base questions ("how do I…", "what happens if…", typos welcome) get the exact published answer
  if(!ex&&!/\d{6,}/.test(q.replace(/\s/g,""))){const kb=await kbLookup(q);if(kb){await think();showKb(kb);return;}}
  {const pp=parsePay(q,{expecting:ex==="payid"||ex==="payotp"});if(pp){await think();setExpect(null);startPay(pp);return;}}
  if(ex==="payid"&&/\bcivil|\bid\b/i.test(q)){bot("Use the dedicated verification form below. Keep your Civil ID out of chat.");return;}
  if(ex==="gb"){const n=/unlimited/i.test(q)?UNL:Number((q.match(/\d+(\.\d+)?/)||[])[0]);if(n>0){await think();const f=flow.current;f.filters.data=n;setExpect(null);setItems(x=>x.map(i=>i.key==="data"&&i.answered==null?{...i,answered:"typed"}:i));planStep("mins");return;}}
  if(ex==="amount"&&parseAmount(q)){await think();setItems(x=>x.map(i=>i.key==="vvalue"&&i.answered==null?{...i,answered:"typed"}:i));checkAmount(q);return;}
  if(ex==="brand"&&catalog){const v=findBrand(q);await think();setItems(x=>x.map(i=>(i.key==="vcat"||i.kind==="brands")&&i.answered==null?{...i,answered:"typed"}:i));
   if(v){pickBrand(v);return;}if(!/[?]/.test(q)&&q.split(" ").length<=4){flow.current={type:"vouchers",request:{product:`${q} voucher`,amount:""}};unavailable(`${an(q)} ${q} voucher`,"",[]);return;}}
  if(ex==="country"&&catalog){const c=findCountry(q);if(c){await think();setItems(x=>x.map(i=>i.key==="rcountry"&&i.answered==null?{...i,answered:"typed"}:i));roamCountry(c);return;}}
  // Thanks / goodbye: a warm reply, then the choice to carry on or end the chat (with feedback).
  if(/^(?:ok(?:ay)?[ ,!]*)?(?:thanks?|thank (?:you|u)|thx|ty|shukran|cheers|great,? thanks?|that'?s (?:all|it)|no(?:,| ) thanks?|bye|goodbye)\b(?: (?:so much|very much|a lot|for (?:your|the) help))?[ .!]*$/i.test(q.trim())||(/\bthank(?:s| you)\b/i.test(q)&&q.trim().split(/\s+/).length<=6)){
   await think(300);setExpect(null);onExpression?.("wink");setTimeout(()=>onExpression?.("happy"),2000);track("assistant_thanks");
   bot(/^(?:bye|goodbye|that'?s (?:all|it)|no(?:,| ) thanks?)/i.test(q.trim())?`It was a pleasure${meName?`, ${meName}`:""}! Before you go, is there anything else I can help you with?`:`My pleasure${meName?`, ${meName}`:""}! Is there anything else I can help you with?`,{kind:"choices",key:"thanks",options:[{value:"more",label:"Yes, something else"},{value:"end",label:"No, end chat",primary:true}]});return;}
  // Tracking an order.
  const ord=q.match(/\bORD-\d{4}-\d{6,}\b/i);
  if(ord||/\b(track|where is|status of)\b.*\border\b/i.test(q)){await think();setExpect(null);bot(ord?"Here’s your order status:":"Let’s find your order.",{kind:"otrack",ref:ord?.[0]?.toUpperCase()||""});return;}
  // Tracking a "notify me" request.
  const ref=q.match(/\bNM-\d{4}-\d{6,}\b/i);
  if(ref||/\b(track|status|check)\b.*\b(request|notification|notify|alert|reference)\b/i.test(q)){await think();trackRequest({reference:ref?.[0]?.toUpperCase()});return;}
  if(ex==="dbudget"){const v=Number((q.match(/\d+(\.\d+)?/)||[])[0]);if(v>0){await think();setExpect(null);setItems(x=>x.map(i=>i.key==="dbudget"&&i.answered==null?{...i,answered:"typed"}:i));flow.current.filters.budget=/cash|outright/i.test(q)?{cash:v}:{monthly:v};showDevices();return;}}
  // Device conversation: follow-ups about colour, storage, other models and comparisons.
  if(flow.current.type==="device"&&shopRef.current){
   const f=flow.current,nq=norm(q),pr=parseDeviceQuery(q,shopRef.current.devices),models=modelsIn(q);
   if(/\b(compare|vs|versus|difference)\b/.test(nq)||ex==="dcompare"){const list=[...(f.device&&models.length===1&&models[0].route!==f.device.route?[f.device]:[]),...models].slice(0,3);if(list.length>=2){await think();setExpect(null);showCompare(list);return;}}
   if(f.device&&f.cap&&!buyable(f.col?.status)&&/\b(notify|let me know|tell me when|back in stock|register)\b/.test(nq)){await think();openNotify();return;}
   if(pr.model&&pr.model.route!==f.device?.route){await think();chooseDevice(pr.model,pr);return;}
   // a new search ("show me a Samsung phone…") rather than a change to the device being discussed
   const newSearch=f.device&&((pr.brand&&norm(pr.brand)!==norm(f.device.brand))||(pr.category&&pr.category!==categoryOf(f.device))||(/\b(show me|find|looking for|other|another|any)\b/.test(nq)&&(pr.brand||pr.category||pr.budget)));
   if(newSearch){await think();const {model:_m,...rest}=pr;f.device=null;f.filters=Object.fromEntries(Object.entries(rest).filter(([,v])=>v));showDevices();return;}
   if(f.device&&(pr.colour||pr.gb)){await think();const c=pr.colour&&coloursOf(f.device).find(x=>sameColour(x.name,pr.colour));
    if(pr.colour&&!c){const cs=coloursOf(f.device),others=filterDevices(shopRef.current.devices,{category:categoryOf(f.device),colour:pr.colour,inStock:true}).filter(x=>x.route!==f.device.route);
     bot(`The ${f.device.title} doesn’t come in ${pr.colour}. It ${cs.length===1?"only comes":"comes"} in ${sayList(cs.map(x=>x.name))}.`,{kind:"choices",key:"dnocolour",options:[...(others.length?[{value:"others",label:`Other devices in ${pr.colour}`,count:others.length}]:[]),...(cs.length>1?[{value:"pick",label:"Choose a colour"}]:[]),{value:"keep",label:`Keep ${f.colour||cs[0].name}`}]});f.askedColour=pr.colour;return;}
    if(c)f.colour=c.name;f.wantGb=pr.gb||(f.cap?.gb??null);if(!f.colour){askColour();return;}askStorage();return;}
   if(!f.device&&(pr.category||pr.brand||pr.gb||pr.colour||pr.budget||pr.inStock)){await think();const {model:_m,...rest}=pr;for(const [k,v] of Object.entries(rest))if(v)f.filters[k]=v;showDevices();return;}
  }
  // Intent routing for free text.
  const n=norm(q);
  if(/\b(customi[sz]e|customi[sz]ing|build|create|design|make)\b.*\bplans?\b|\bplan builder\b|\bcustom plan\b|\bown plan\b/.test(n)){await think();startCustomize(q);return;}
  if(catalog){
   const brand=/voucher|gift|card|itunes|playstation|psn|netflix|xbox|steam|google play|pubg|shahid|spotify|amazon/.test(n)&&findBrand(q.replace(/vouchers?|gift ?cards?|cards?/ig,"").trim());
   if(brand){await think();flow.current={type:"vouchers"};pickBrand(brand);return;}
   if(/voucher|gift card/.test(n)){await think();startVouchers();return;}
   if(/\b(iphone|ipad|galaxy|samsung|huawei|honor|xiaomi|redmi|pixel|phones?|mobiles?|smartphones?|tablets?|devices?|watch(es)?|airpods|earbuds|headphones?|routers?|playstation|ps5|consoles?|tvs?)\b/.test(n)&&!/\b(bill|recharge|top up|sim card|my number|roaming|voucher)\b/.test(n)){await think();startDevices(q);return;}
   const all=/\b(all|every|full list|list of|complete list)\b/.test(n)&&!/\b(under|below|less than|budget|cheap|cheapest|kd \d)/.test(n);
   if(/\bprepaid\b|\bgo plan|recharge plan/.test(n)&&!/postpaid/.test(n)){await think();startPlans("prepaid",all);return;}
   if(/\bpostpaid\b|always on/.test(n)){await think();startPlans("postpaid",all);return;}
   if(/roam|travel|abroad|trip/.test(n)){await think();const c=findCountry(n.split(" ").slice(-2).join(" "))||findCountry(n.split(" ").pop());if(c){flow.current={type:"roaming"};roamCountry(c);}else startRoaming();return;}
  }
  setExpect(null);askAi(q);
 }

 // Questions handed over from the floating launcher.
 // Wait for the product list first, so "I need a prepaid plan" starts the guided flow instead of a plain AI answer.
 useEffect(()=>{if(!initialQuery||!session.id||session.busy||session.expired||busy||(!catalog&&!catalogError))return;onConsumeQuery?.();void submitText(null,initialQuery);},[initialQuery,session.id,session.busy,session.expired,busy,catalog,catalogError]);
 // "Ask stc AI" from a page: start from what the visitor is looking at (a short brief), then carry on the journey.
 // device pages hand over the device and the current selection; any other page hands over its title and key lines.
 useEffect(()=>{if(!initialContext||(!catalog&&!catalogError))return;const c=initialContext;onConsumeContext?.();
  (async()=>{
   const brief=(c.brief||[]).filter(Boolean).slice(0,6);
   if(c.type==="device"){
    user(c.question||`Tell me about the ${c.name}`);await think();
    let shop=null;try{shop=await loadShop();}catch{}
    const d=shop?.devices.find(x=>x.route===c.route);
    if(brief.length)bot(`Here’s a quick brief on the ${c.name||d?.title||"device"} you’re looking at:`,{kind:"info",lines:brief});
    if(!d){askAi(c.question||c.name);return;}
    Object.assign(flow.current,{type:"device",filters:{},device:d,cap:null,col:null,colour:c.colour||coloursOf(d)[0]?.name,choice:null,wantGb:null});
    chooseVariant(d.capacities.find(x=>x.label===c.capacity)||d.capacities[0]);
   }else{
    user(c.question||`Tell me about this page: ${c.title}`);await think();
    flow.current={type:"page",ctx:c};
    if(brief.length)bot(`Here’s a quick brief on “${c.title}”:`,{kind:"info",lines:brief});
    bot("How can I help you take the next step?",{kind:"choices",key:"pctx",options:[{value:"more",label:`More about ${c.title}`.slice(0,70),icon:"spark",primary:true},{value:"other",label:"Something else"}]});
   }
  })();
 },[initialContext,catalog,catalogError]);

 useEffect(()=>{onStarted?.(items.length>0||session.messages.length>0);},[items.length,session.messages.length,onStarted]);
 /* ----- render ----- */
 const aiSegments=items.filter(i=>i.from==="ai").map(i=>i.start);
 const welcome=items.length===0&&session.messages.length===0;
 return <>
  <div className="akg-body" ref={body} aria-live="polite" aria-label="Conversation">
   {welcome?<div className="akg-welcome">
    <ConversationWelcome greeting={greeting} lang={pageLang} onChoose={askAi}/>
   </div>
   :<>{session.messages.length>0&&!aiSegments.length&&renderAi(0,session.messages.length,false,true)}
    {items.map((it,idx)=>{
     if(it.from==="user")return <div className="akg-row is-user" key={it.id}><p>{it.text}</p></div>;
     if(it.from==="ai"){const next=aiSegments.find(s=>s>it.start);return <div key={it.id} className="akg-ai">{renderAi(it.start,next??session.messages.length,true,true)}</div>;}
     return <div className="akg-row is-bot" key={it.id}>
      <span className="akg-avatar"><AkBot3D size={30} still/></span>
      <div className="akg-bubble-wrap">
       {it.text&&<p className="akg-bubble">{it.text}</p>}
       {it.kind==="choices"&&<><Chips item={it} onPick={pick}/>{it.hint&&it.answered==null&&<small className="akg-hint"><I name="edit"/>{it.hint}</small>}</>}
       {it.kind==="faq"&&<article className="akg-card akkb"><header><div><small>{it.faq.segment} · stc Knowledge Base</small><strong>{it.faq.question}</strong></div></header>
        <div className="akkb-a">{it.faq.blocks.map((b,i)=>b.type==="p"?<p key={i}>{b.text}</p>:b.type==="ol"?<ol key={i}>{b.items.map((x,j)=><li key={j}>{x}</li>)}</ol>:<ul key={i}>{b.items.map((x,j)=><li key={j}>{x}</li>)}</ul>)}</div>
        {it.faq.links?.filter(l=>/^(https:|tel:|\/)/.test(l.href||"")).length>0&&<p className="akkb-links">{it.faq.links.filter(l=>/^(https:|tel:|\/)/.test(l.href||"")).slice(0,3).map((l,i)=><a key={i} href={l.href} target={/^https:/.test(l.href)?"_blank":undefined} rel="noopener noreferrer">{/^tel:/.test(l.href)?`Call ${l.text}`:l.text||"Learn more"}</a>)}</p>}
        <a className="akg-link" href={it.faq.url}>View in the Knowledge Base<I name="arrow"/></a></article>}
       {it.kind==="checkout"&&<ChatCheckout plan={it.plan} lang={pageLang}/>}
        {it.kind==="offers"&&<OfferRail lang={pageLang} compact title={false}/>}
        {it.kind==="payline"&&<PayLine line={it.line} onPay={payNow} done={it.done}/>}{it.kind==="paylines"&&<PayLines lines={it.lines} onPay={payNow} done={it.done}/>}{it.kind==="plans"&&<PlanPicker items={it.plans.map(p=>({id:p.id,plan:p,title:p.title,price:KD(p.price),period:p.family==="prepaid"?(p.validity?` / ${p.validity}`:""):"/monthly",facts:[p.dataText&&`${p.dataText} data`,p.minsText&&`${p.minsText} local minutes`,p.stcMins&&`${p.stcMins} stc-to-stc`].filter(Boolean)}))}
         group={it.plans.every(p=>p.family===it.plans[0].family)?(it.plans[0].family==="prepaid"?"Prepaid":"Postpaid"):null} cta="Continue" onCta={x=>getPlan(x.plan)}/>}
       {it.kind==="brands"&&<div className="akg-brands">{it.brands.map(v=><button key={v.id} type="button" disabled={it.answered!=null} className={it.answered===v.id?"is-picked":""} onClick={async()=>{answer(it,v.id);user(v.title);await think(300);pickBrand(v);}}><img src={v.card||v.logo} alt="" loading="lazy"/><span>{v.title}</span></button>)}</div>}
       {it.kind==="voucher"&&<article className="akg-card is-voucher"><header><img src={it.voucher.card||it.voucher.logo} alt=""/><div><strong>{it.voucher.title} {it.value.label.replace(/^\$\$/,"$")}</strong><small>{it.voucher.category}{it.voucher.regions.length>1?` · ${it.region.name} store`:""} · delivered digitally</small></div><span className="akg-price">{KD(it.value.amount)}</span></header><footer><span/><div><button type="button" className="akg-btn" onClick={()=>buyVoucher(it.voucher)}>Buy now<I name="arrow"/></button></div></footer></article>}
       {it.kind==="roam"&&<div className="akg-cards">{it.bundles.map(b=>{const m=String(b.activate||"").match(/Send\s+(\S+)\s+to\s+(\d+)/i);return <article key={b.id} className="akg-card"><header><div><strong>{b.title}</strong><small>{b.zone} · {b.validity}</small></div><span className="akg-price">{KD(b.price)}</span></header><ul className="akg-keys"><li><I name="data"/><b>{b.data}</b> data</li><li><I name="clock"/><b>{b.validity}</b></li></ul><footer><small className="akg-code">{b.activate}</small>{m&&<a className="akg-btn" href={`sms:${m[2]}?&body=${encodeURIComponent(m[1])}`} onClick={()=>track("assistant_product_selected",{product_id:b.id,family:"roaming"})}>Activate<I name="arrow"/></a>}</footer></article>;})}</div>}
       {it.kind==="devices"&&<div className="akg-cards">{it.devices.slice(0,it.all?99:4).map(d=><DeviceCard key={d.route} d={d} onChoose={x=>{user(x.title);const fl=flow.current.filters||{};chooseDevice(x,{colour:fl.colour,gb:fl.gb});}} onCompare={toggleCompare} compared={compare.some(c=>c.route===d.route)} compareFull={compare.length>=3}/>)}{it.devices.length>4&&!it.all&&<button type="button" className="akg-more-btn" onClick={()=>setItems(x=>x.map(i=>i.id===it.id?{...i,all:true}:i))}>Show all {it.devices.length} devices<I name="down"/></button>}</div>}
       {it.kind==="dplans"&&<><DevicePlans device={it.device} cap={it.cap} colour={it.col} onChoose={choosePlan} plansOnly={it.plansOnly}/>{!it.cap.plans.length&&!it.cap.cashEligible&&!it.cap.zeed.length&&<a className="akg-btn" href={it.device.route}>Open product page<I name="arrow"/></a>}</>}
       {it.kind==="summary"&&<article className="akg-card akd-summary"><header><div><strong>{it.device.title}</strong><small>{it.cap.label!=="Standard"?`${it.cap.label} · `:""}{it.col.name} · {STATUS[it.col.status]}</small></div><span className="akg-price">{it.choice.plan?<>{KD(it.choice.total)}<small>/ month</small></>:it.choice.cash?<>{KD(it.choice.cash)}<small>one payment</small></>:<>{KD(it.choice.zeed.rent)}<small>/ month</small></>}</span></header>
        <dl className="akg-more">{it.choice.plan?<><div><dt>Plan</dt><dd>{it.choice.plan.name} · {KD(it.choice.plan.price)}/month</dd></div><div><dt>Device instalment</dt><dd>{KD(it.choice.term.rent)}/month for {it.choice.term.months} months</dd></div><div><dt>Commitment</dt><dd>{it.choice.term.months} months</dd></div></>:it.choice.cash?<div><dt>Payment</dt><dd>One-time cash payment</dd></div>:<><div><dt>zeed</dt><dd>{KD(it.choice.zeed.rent)}/month for {it.choice.zeed.months} months{it.choice.zeed.plan?` (with ${it.choice.zeed.plan})`:""}</dd></div></>}</dl>
        <small className="akg-note">Prices as recorded on the stc website{recorded()?` on ${recorded()}`:""}. The product page shows the final terms.</small></article>}
       {it.kind==="compare"&&<CompareTable devices={it.devices} onChoose={d=>{user(d.title);chooseDevice(d);}}/>}
       {it.kind==="info"&&<ul className="akd-info">{it.lines.map(l=><li key={l}><I name="check"/>{l}</li>)}</ul>}
       {it.kind==="notify"&&!it.alert&&<NotifyForm device={it.device} cap={it.cap} colour={it.col} onDone={a=>{setItems(x=>x.map(i=>i.id===it.id?{...i,alert:a}:i));onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);}}/>}
       {it.kind==="notify"&&it.alert&&<AlertReceipt alert={it.alert} onTrack={a=>trackRequest({reference:a.id,mobile:a.mobile})}/>}
       {it.kind==="otrack"&&<OrderTrack initial={it.ref}/>}
       {it.kind==="cplans"&&<div className="akg-cards">{it.plans.slice(0,it.all?99:4).map(p=><article key={p.id} className="akg-card"><header><div><strong>{p.title}</strong>{p.subtitle&&<small>{p.subtitle}</small>}</div><span className="akg-price">KD {money(p.price)}<small>{it.billing==="once"?"one-time":"/ month"}</small></span></header>
        {p.top.length>0&&<ul className="akg-keys">{p.top.map((b,i)=><li key={i}><b>{b.value}</b> {b.label}</li>)}</ul>}
        <footer><span/><div><button type="button" className="akg-btn" onClick={async()=>{user(p.title);await loadPlans().catch(()=>{});await think(300);if(flow.current.type!=="custom")flow.current={type:"custom",config:defaultConfig(it.family||flow.current.config?.family||"prepaid")};cSet({planId:p.id});track("plan_selected",{plan_id:p.id,plan_name:p.title,source:"assistant"});customStep("duration");}}>Start from this plan<I name="arrow"/></button></div></footer></article>)}
        {it.plans.length>4&&!it.all&&<button type="button" className="akg-more-btn" onClick={()=>setItems(x=>x.map(i=>i.id===it.id?{...i,all:true}:i))}>Show all {it.plans.length} plans<I name="down"/></button>}</div>}
       {it.kind==="cprice"&&<CustomPrice config={it.config}/>}
       {it.kind==="track"&&!it.result&&<TrackForm initial={it.initial} onResult={a=>setItems(x=>x.map(i=>i.id===it.id?{...i,result:a}:i))}/>}
       {it.kind==="track"&&it.result&&<AlertStatus alert={it.result}/>}
       {it.kind==="form"&&!it.ticket&&<EnquiryForm item={it} history={history} onSubmitted={(ticket,form)=>{setItems(x=>x.map(i=>i.id===it.id?{...i,ticket,mobile:form.mobile}:i));onExpression?.("idea");setTimeout(()=>onExpression?.("happy"),2000);}}/>}
       {it.kind==="form"&&it.ticket&&<div className="akg-ticket" role="status"><span className="akg-ticket-ico"><I name="check"/></span><strong>Enquiry submitted</strong><p>Your ticket number is</p><b>{it.ticket.id}</b><p>Our support team will contact you on +965 {it.mobile.replace(/(\d{4})(\d{4})/,"$1 $2")}. Keep this number for reference.</p><small>{it.ticket.status} · {it.ticket.createdAtKuwait}</small></div>}
      </div>
     </div>;})}
    {busy&&<div className="akg-row is-bot"><span className="akg-avatar"><AkBot3D size={30} still expression="think"/></span><p className="akg-bubble akg-typing" aria-label="AK is typing"><i/><i/><i/></p></div>}
    {session.busy&&!items.some(i=>i.from==="ai")&&loading}
   </>}
   <div ref={spacer} className="akg-spacer" aria-hidden="true"/>
  </div>
  {compare.length>0&&<div className="akd-tray" role="region" aria-label="Devices to compare"><span><b>Compare</b>{compare.map(d=>d.title).join(" · ")}</span><button type="button" className="akg-btn" disabled={compare.length<2} onClick={()=>showCompare(compare)}>{compare.length<2?"Pick one more":`Compare ${compare.length}`}</button><button type="button" className="akd-tray-x" onClick={()=>{setCompare([]);setExpect(x=>x==="dcompare"?null:x);}} aria-label="Clear comparison">×</button></div>}
  {(expect==="payid"||expect==="payotp")&&<SecurePayLookup key={expect} otp={expect==="payotp"} onLookup={value=>value.length===12?payCivil(value):payMobile(value)} onCode={value=>payCivil(flow.current.civilId,value)} onCancel={()=>{delete flow.current.civilId;setExpect(null);}}/>}
  <form className="akg-composer" onSubmit={submitText}>
   {!welcome&&<button type="button" className="akg-menu" onClick={()=>{flow.current={};setExpect(null);bot("What can I help you find?",{kind:"choices",key:"start",options:START.map(s=>({value:s.id,label:s.label,icon:s.icon}))});track("assistant_menu_opened");}} aria-label="Show topics"><I name="plus"/></button>}
   <input ref={input} value={text} onChange={e=>setText(e.target.value)} maxLength={500} aria-label="Message stc AI" placeholder={expect==="dbudget"?"Type a monthly budget, e.g. 22":expect==="dcompare"?"Type a model to compare, e.g. Galaxy S26":expect==="gb"?"Type the GB you need, e.g. 50":expect==="amount"?"Type an amount, e.g. $127 or KD 55":expect==="brand"?"Type a voucher brand, e.g. iTunes":expect==="country"?"Type a country, e.g. Egypt":"Ask about plans, vouchers, roaming or anything stc…"} disabled={session.expired}/>
   {voice}
   <button type="submit" id="akg-send" aria-label="Send" disabled={!text.trim()||busy||session.busy}><I name="send"/></button>
  </form>
 </>;
}

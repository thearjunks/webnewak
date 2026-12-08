"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {Icon,Arrow,validMobile,validCivil,formatMobile,OFFICIAL,stickyOffset,settle} from "./AkhUI";
import {AREAS,PAYS} from "./GnlStudio";
import {saveOrder,readOrders} from "./TrackOrder";
import {useAccount,refreshAccount} from "../account";
import Breakdown from "./PlanBreakdown";
import {civilIdValid} from "../../lib/civil-id";
import {FAMILIES,familyOf,plansFor,findPlan,optionsFor,defaultConfig,normalise,priceOf,money,FULFILMENT,NUMBER_TYPES,MAX_ADDON_QTY} from "./planPricing";

/*
 Customize Your Plan: one in-page journey shared by AK-home1 and AK-home2.
 Steps are hash fragments on the same page (#customize-plan … #customize-done), so back/forward move between steps
 and selections stay in memory. Personal details are never written to the device; only the plan setup is kept as a draft.
*/
const STEPS=[
 {id:"plan",label:"Choose a plan",short:"Plan"},
 {id:"options",label:"Customize it",short:"Customize"},
 {id:"summary",label:"Price summary",short:"Summary"},
 {id:"details",label:"Your details",short:"Details"},
 {id:"review",label:"Review order",short:"Review"},
 {id:"done",label:"Confirmed",short:"Done"},
];
const DRAFT="akh-customize-draft-v1";
const EMPTY_FORM={name:"",mobile:"",civil:"",email:"",gov:"",area:"",block:"",street:"",avenue:"",building:"",floor:"",paci:"",notes:""};
const ADDRESS_FIELDS=["gov","area","block","street","building"];
const LABELS={name:"Full name",mobile:"Contact number",civil:"Civil ID",email:"Email",gov:"Governorate",area:"Area",block:"Block",street:"Street",building:"House / building",store:"Store",agree:"Terms",plan:"Plan"};

export const openCustomizer=(detail={})=>window.dispatchEvent(new CustomEvent("akh-customize",{detail}));
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,section_id:"akh-customize",journey_name:"plan_customization",...detail}}));}catch{}};
const save=(key,value)=>{try{value==null?localStorage.removeItem(key):localStorage.setItem(key,JSON.stringify(value));}catch{}};
const load=key=>{try{return JSON.parse(localStorage.getItem(key)||"null");}catch{return null;}};
const stepIndex=id=>STEPS.findIndex(s=>s.id===id);
const hashStep=()=>{const m=String(typeof location!=="undefined"?location.hash:"").match(/^#customize(?:-([a-z]+))?$/);if(!m)return null;return m[1]&&stepIndex(m[1])>=0?m[1]:"plan";};
const reduceMotion=()=>typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
const maskCivil=v=>v?`•••• •••• ${String(v).slice(-4)}`:"";

function validate(name,value,ctx){
 const v=String(value??"").trim();
 switch(name){
  case "name":return v.split(/\s+/).filter(Boolean).length<2||v.length<5?"Enter your full name: first and last name.":/[^A-Za-z؀-ۿ' .-]/.test(v)?"Use letters only in your name.":"";
  case "mobile":return validMobile(v)?"":"Enter an 8-digit Kuwait number starting with 4, 5, 6 or 9.";
  case "civil":return !validCivil(v)?"Enter your 12-digit Civil ID number.":civilIdValid(v)?"":"This Civil ID number isn’t valid. Check the digits on your card.";
  case "email":return !v&&!ctx.needEmail?"":/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)?"":ctx.needEmail?"Enter the email for your eSIM QR code.":"Enter a valid email address, or leave it empty.";
  case "gov":case "area":case "street":case "building":return ctx.delivery&&!v?`Enter your ${LABELS[name].toLowerCase()}.`:"";
  case "block":return ctx.delivery&&!/^\d{1,3}$/.test(v)?"Enter your block number (digits only).":"";
  case "paci":return v&&!/^\d{8}$/.test(v)?"PACI numbers have 8 digits.":"";
  default:return "";
 }
}

/* ---------- Building blocks ---------- */
function Stepper({value,onChange,min=1,max=5,label,id}){
 return <div className="pb-qty" role="group" aria-labelledby={id}>
  <button type="button" onClick={()=>onChange(value-1)} disabled={value<=min} aria-label={`Fewer ${label}`}><Icon name="minus"/></button>
  <output aria-live="polite" aria-label={`${value} ${label}`}>{value}</output>
  <button type="button" onClick={()=>onChange(value+1)} disabled={value>=max} aria-label={`More ${label}`}><Icon name="plus"/></button>
 </div>;
}


/* ---------- Main component ---------- */
export default function PlanBuilder({hub,stores=[],variant="home1"}){
 const root=useRef(null),heading=useRef(null),summaryRef=useRef(null);
 const [config,setConfig]=useState(()=>defaultConfig("prepaid"));
 const [step,setStep]=useState("plan"),[started,setStarted]=useState(false),[draft,setDraft]=useState(null);
 const [form,setForm]=useState(EMPTY_FORM),[touched,setTouched]=useState({}),[errors,setErrors]=useState({}),[summaryErrors,setSummaryErrors]=useState([]);
 const [payWith,setPayWith]=useState("knet"),[agree,setAgree]=useState(false),[status,setStatus]=useState("idle"),[failure,setFailure]=useState(""),[order,setOrder]=useState(null);
 const [sheet,setSheet]=useState(false),[addonGroup,setAddonGroup]=useState("all");
 // Checkout: Civil ID approval (if not signed in) → server order → payment page → confirmation.
 const account=useAccount(),[civil,setCivil]=useState(null),[pending,setPending]=useState(null),reqRef=useRef(null);
 const mbar=useRef(null),navRef=useRef(null);
 // The action bar sticks to the bottom of the screen; while it's showing, the back-to-top button steps aside.
 useEffect(()=>{const node=navRef.current;if(!node||typeof IntersectionObserver==="undefined")return;const root_=document.documentElement;
  const io=new IntersectionObserver(([e])=>root_.classList.toggle("pb-nav-on",e.isIntersecting&&getComputedStyle(node).display!=="none"),{threshold:0});io.observe(node);
  return()=>{io.disconnect();root_.classList.remove("pb-nav-on");};},[step]);
 // While the mobile price bar is on screen, the floating chat and back-to-top buttons step aside so Continue stays tappable.
 useEffect(()=>{const node=mbar.current;if(!node||typeof IntersectionObserver==="undefined")return;const root_=document.documentElement;
  const io=new IntersectionObserver(([e])=>root_.classList.toggle("pb-mbar-on",e.isIntersecting&&getComputedStyle(node).display!=="none"),{threshold:0});io.observe(node);
  return()=>{io.disconnect();root_.classList.remove("pb-mbar-on");};},[]);

 const fam=familyOf(config.family),plans=useMemo(()=>plansFor(hub,config.family),[hub,config.family]);
 const base=findPlan(hub,config.family,config.planId);
 const opts=useMemo(()=>optionsFor(hub,config.family,base),[hub,config.family,base]);
 const price=useMemo(()=>priceOf(hub,config),[hub,config]);
 const ctx={delivery:config.fulfilment==="delivery",needEmail:config.fulfilment==="esim"};
 const storeList=stores.filter(s=>s.type==="store"&&(!config.gov||s.governorate===config.gov));
 const chosenStore=stores.find(s=>s.id===config.store);

 // Which step blocks progress (used for continue, stepper clicks and back/forward).
 const formErrors=useCallback(()=>{const e={};Object.keys(EMPTY_FORM).forEach(k=>{const m=validate(k,form[k],ctx);if(m)e[k]=m;});return e;},[form,ctx.delivery,ctx.needEmail]);// eslint-disable-line react-hooks/exhaustive-deps
 const blockers=useCallback(()=>{
  if(!price.ready)return {at:"plan",errors:{plan:"Choose a plan to continue."}};
  if(config.fulfilment==="pickup"&&!config.store)return {at:"options",errors:{store:"Choose the store where you’ll collect it."}};
  const fe=formErrors();if(Object.keys(fe).length)return {at:"details",errors:fe};
  if(!agree)return {at:"review",errors:{agree:"Please accept the terms to place your order."}};
  return {at:"done",errors:{}};
 },[price.ready,config.fulfilment,config.store,formErrors,agree]);
 const limit=id=>{const b=blockers(),i=stepIndex(id),bi=stepIndex(b.at);return i<=bi?id:b.at;};

 const scrollToBuilder=useCallback(()=>{
  window.dispatchEvent(new CustomEvent("akh-reveal",{detail:{id:"akh-customize"}}));
  setTimeout(()=>{const node=root.current;if(!node)return;
   // Land on the step tracker, not the intro, so the step and its buttons fill the screen.
   const anchor=node.querySelector(".pb-steps")||node;
   const top=anchor.getBoundingClientRect().top+scrollY-stickyOffset(node)-12;
   if(Math.abs(scrollY-top)>40)window.scrollTo({top:Math.max(0,top),behavior:reduceMotion()?"auto":"smooth"});settle(anchor,12);
   setTimeout(()=>heading.current?.focus({preventScroll:true}),reduceMotion()?0:450);},60);
 },[]);

 const lastViewed=useRef(null);
 const show=useCallback((id,{push=true,scroll=true}={})=>{
  setStep(id);setStarted(true);setSheet(false);
  const hash=`#customize-${id}`;
  if(push&&location.hash!==hash)history.pushState({akhCustomize:id},"",hash);
  // One view event per step change (back/forward fire both popstate and hashchange).
  if(lastViewed.current!==id){lastViewed.current=id;track("customizer_step_viewed",{step:id,step_number:stepIndex(id)+1});if(id==="review")track("order_review_viewed",{due_today:price.dueToday});}
  if(scroll)scrollToBuilder();
 },[scrollToBuilder,price.dueToday]);

 // Back / forward and links to #customize-*: open the step, but never past the first incomplete one.
 useEffect(()=>{
  const sync=()=>{const id=hashStep();if(!id)return;
   if(id==="done"&&!order){show(order?"done":limit("review"),{push:false});return;}
   if(order&&id!=="done"){setOrder(null);setStatus("idle");}
   const ok=limit(id);if(ok!==id){history.replaceState(null,"",`#customize-${ok}`);}
   show(ok,{push:false});};
  addEventListener("popstate",sync);addEventListener("hashchange",sync);
  return()=>{removeEventListener("popstate",sync);removeEventListener("hashchange",sync);};
 });

 // First load: restore the saved plan setup (never personal details) and honour a #customize link.
 useEffect(()=>{
  const saved=load(DRAFT);
  const valid=saved?.config&&familyOf(saved.config.family)?normalise(hub,saved.config):null;
  const id=hashStep();
  if(id){if(valid)setConfig(valid);setTimeout(()=>{const at=valid&&findPlan(hub,valid.family,valid.planId)?(stepIndex(id)<=3?id:"summary"):"plan";history.replaceState(null,"",`#customize-${at}`);show(at,{push:false});},350);}
  else if(valid&&findPlan(hub,valid.family,valid.planId))setDraft(valid);
 },[]);// eslint-disable-line react-hooks/exhaustive-deps

 useEffect(()=>{if(started&&!order)save(DRAFT,{config,at:Date.now()});},[config,started,order]);

 // Entry points elsewhere on the page ("Customize" on plan cards, details, compare, the tour…).
 useEffect(()=>{
  const open=e=>{const d=e.detail||{};const family=familyOf(d.config?.family||d.family)?(d.config?.family||d.family):"prepaid";
   // a full setup from the chatbot (or search) continues at the same step on the page
   const next=normalise(hub,d.config?{...defaultConfig(family),...d.config,family}:{...defaultConfig(family,d.planId||null,d.months||1)});
   if(d.config&&findPlan(hub,family,next.planId)){setConfig(next);setOrder(null);setStatus("idle");setAgree(false);setDraft(null);track("customizer_started",{source:d.source||"assistant",plan_family:family,plan_id:next.planId});show(d.step||"summary");return;}
   setConfig(next);setOrder(null);setStatus("idle");setAgree(false);setDraft(null);
   track("customizer_started",{source:d.source||"link",plan_family:family,plan_id:next.planId||undefined});
   if(next.planId)track("plan_selected",{plan_family:family,plan_id:next.planId,plan_name:findPlan(hub,family,next.planId)?.title,source:d.source||"link"});
   show(next.planId?"options":"plan");};
  addEventListener("akh-customize",open);return()=>removeEventListener("akh-customize",open);
 },[hub,show]);

 // Recalculation event, once the price settles.
 const lastPrice=useRef(null);
 useEffect(()=>{if(!price.ready)return;const key=`${price.dueToday}|${price.monthly}`;if(lastPrice.current===null){lastPrice.current=key;return;}if(lastPrice.current===key)return;lastPrice.current=key;
  const t=setTimeout(()=>track("price_recalculated",{due_today:price.dueToday,monthly:price.monthly,savings:price.savings,currency:"KWD",plan_id:config.planId}),350);return()=>clearTimeout(t);},[price.ready,price.dueToday,price.monthly,price.savings,config.planId]);

 /* ---------- Actions ---------- */
 const update=(patch,event,detail)=>{setConfig(c=>normalise(hub,{...c,...patch}));if(event)track(event,detail);};
 const chooseFamily=id=>{if(id===config.family)return;setConfig(normalise(hub,{...defaultConfig(id),lines:config.lines}));track("customization_changed",{option:"plan_family",value:id});};
 const choosePlan=p=>{
  if(config.planId===p.id){update({planId:null},"plan_deselected",{plan_family:config.family,plan_id:p.id,plan_name:p.title});return;}
  update({planId:p.id},"plan_selected",{plan_family:config.family,plan_id:p.id,plan_name:p.title,price:p.price,source:"customizer"});
  setErrors(e=>{const {plan,...r}=e;return r;});
 };
 const setAddon=(a,q)=>{const qty=Math.max(0,Math.min(MAX_ADDON_QTY,q));setConfig(c=>normalise(hub,{...c,addons:{...c.addons,[a.id]:qty}}));track("quantity_changed",{item:"add_on",item_id:a.id,item_name:a.title,quantity:qty});};
 const field=(name,value)=>{setForm(f=>({...f,[name]:value}));if(errors[name])setErrors(e=>({...e,[name]:validate(name,value,ctx)}));};
 const blur=name=>{setTouched(t=>({...t,[name]:true}));const m=validate(name,form[name],ctx);setErrors(e=>({...e,[name]:m}));if(m)track("form_field_error",{field:name,step:"details"});};

 const next=()=>{
  const order_=["plan","options","summary","details","review"];const i=order_.indexOf(step);
  if(step==="plan"&&!price.ready){setErrors({plan:"Choose a plan to continue."});track("form_validation_failed",{step,fields:["plan"]});return;}
  if(step==="options"&&config.fulfilment==="pickup"&&!config.store){setErrors({store:"Choose the store where you’ll collect it."});track("form_validation_failed",{step,fields:["store"]});return;}
  if(step==="details"){const fe=formErrors();setErrors(fe);setTouched(Object.fromEntries(Object.keys(EMPTY_FORM).map(k=>[k,true])));const bad=Object.keys(fe);
   if(bad.length){setSummaryErrors(bad);track("form_validation_failed",{step,fields:bad});setTimeout(()=>document.getElementById("pb-error-summary")?.focus(),30);return;}
   setSummaryErrors([]);track("form_submitted",{step:"details",fulfilment:config.fulfilment});}
  if(step==="review"){confirm();return;}
  setErrors({});show(order_[i+1]);
 };
 const back=()=>{const k=stepIndex(step);if(k>0){track("customizer_back_clicked",{from_step:step});show(STEPS[k-1].id);}};

 const post=async(url,body)=>{const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||"Something went wrong. Please try again."),{status:r.status});return d;};
 const fail_=(e,reason)=>{setStatus("error");setFailure(e.message||"Please try again.");track("order_failed",{reason});};
 const confirm=async()=>{
  if(status==="submitting")return;
  if(!agree){setErrors({agree:"Please accept the terms to place your order."});track("form_validation_failed",{step:"review",fields:["agree"]});return;}
  const b=blockers();if(b.at!=="done"){setErrors(b.errors);show(b.at);return;}
  if(typeof navigator!=="undefined"&&navigator.onLine===false){fail_(new Error("You seem to be offline. Your selections are safe. Check your connection and try again."),"offline");return;}
  setStatus("submitting");setFailure("");track("order_confirm_clicked",{due_today:price.dueToday,payment_method:payWith});
  try{
   if(!account){const r=await post("/api/account/civil",{civilId:form.civil,guest:true,name:form.name.trim(),mobile:form.mobile,email:form.email.trim()});setCivil({authId:r.authId,left:r.expiresIn});setStatus("approve");track("civil_approval_requested");return;}
   await placeOrder();
  }catch(e){fail_(e,"request");}
 };
 const approveCivil=async decision=>{setStatus("submitting");try{await post("/api/account/civil",{authId:civil.authId,decision});setCivil(null);await refreshAccount();track("civil_approval_done");await placeOrder();}catch(e){setCivil(null);fail_(e,"civil_id");}};
 const placeOrder=async()=>{
  reqRef.current ||= (crypto.randomUUID?.()||`${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9_-]/g,"");
  const {order:o}=await post("/api/plan-orders",{requestId:reqRef.current,config,details:form});
  setPending(o);setStatus("paying");track("order_created",{order_ref:o.id,due_today:o.amountDue});
 };
 const pay=async outcome=>{setStatus("submitting");
  try{const {order:o}=await post(`/api/orders/${pending.id}/pay`,{method:payWith,outcome});
   const where=config.fulfilment==="pickup"?chosenStore?.place||"":config.fulfilment==="delivery"?`${form.area}, ${form.gov}`:"eSIM by email";
   const record={ref:o.id,placedAt:Date.now(),plan:`${price.plan.title}${config.family==="prepaid"&&config.months>1?` · ${config.months} months`:""}${price.lines>1?` × ${price.lines}`:""}`,line:fam.label,number:opts.numberTypes?`${NUMBER_TYPES.find(n=>n.id===config.number)?.label} number, assigned at activation`:"Not applicable",sim:config.fulfilment,where,total:o.amountDue,mobile:form.mobile,customized:true};
   setOrder({...record,stored:true,payWith,price,config,name:account?.name||form.name,email:form.email,payment:o.payment,server:o});setPending(null);setStatus("idle");reqRef.current=null;save(DRAFT,null);
   try{sessionStorage.setItem("akb-note",JSON.stringify({text:`Your order ${o.id} is confirmed. Ask me to track it anytime.`,at:Date.now()}));}catch{}
   track("order_success",{order_ref:o.id,due_today:o.amountDue,monthly:price.monthly,plan_family:config.family,plan_id:config.planId,lines:price.lines,payment_method:payWith,fulfilment:config.fulfilment});
   show("done");
  }catch(e){setStatus("paying");setFailure(e.message);track("payment_failed",{method:payWith});}};
 const restart=()=>{setConfig(defaultConfig(config.family));setForm(EMPTY_FORM);setTouched({});setErrors({});setAgree(false);setOrder(null);setStatus("idle");track("customizer_restarted");show("plan");};
 const resume=()=>{setConfig(draft);setDraft(null);track("customizer_resumed",{plan_id:draft.planId});show("options");};

 /* ---------- Step views ---------- */
 const err=name=>touched[name]||summaryErrors.length?errors[name]:"";
 const inputProps=(name,extra={})=>({id:`pb-${name}`,name,value:form[name],"aria-invalid":!!err(name)||undefined,"aria-describedby":err(name)?`pb-${name}-err`:undefined,onBlur:()=>blur(name),...extra});
 const Err=({name})=>err(name)?<p className="pb-err" id={`pb-${name}-err`}><Icon name="help"/>{err(name)}</p>:null;

 const PlanStep=<div className="pb-step">
  <div className="pb-step-head"><h3 ref={heading} tabIndex={-1}>Choose a plan to start from</h3><p>Every stc plan can be customized. Pick a type, then a plan. Tap it again to deselect.</p></div>
  <div className="pb-fams" role="tablist" aria-label="Plan type">{FAMILIES.map(f=><button key={f.id} type="button" role="tab" aria-selected={config.family===f.id} onClick={()=>chooseFamily(f.id)}><Icon name={f.icon}/><span>{f.label}</span></button>)}</div>
  <p className="pb-fam-note">{fam?.note}{fam?.kind==="home"?" · router and installation included in the plan":""}</p>
  <div className="pb-plans" role="radiogroup" aria-label={`${fam?.label} plans`}>{plans.map(p=>{const on=config.planId===p.id;const top=(p.details||p.benefits||[]).filter(d=>!/price|renewal/i.test(d.label)).slice(0,3);
   return <button key={p.id} type="button" role="radio" aria-checked={on} className={`pb-plan ${on?"is-on":""}`} onClick={()=>choosePlan(p)}>
    <span className="pb-plan-top"><strong>{p.title}</strong><span className="pb-radio" aria-hidden="true">{on&&<Icon name="check"/>}</span></span>
    {p.subtitle&&<small>{p.subtitle}</small>}
    <span className="pb-plan-price"><small>KD</small>{money(p.price)}<em>{fam.billing==="monthly"?"/ month":fam.billing==="once"?"one-time":"/ month"}</em></span>
    <ul>{top.map((b,i)=><li key={i}><b>{b.value}</b> {b.label}</li>)}</ul>
    <span className="pb-plan-cta">{on?"Selected · tap to deselect":"Select plan"}</span>
   </button>;})}</div>
  {errors.plan&&<p className="pb-err" role="alert"><Icon name="help"/>{errors.plan}</p>}
 </div>;

 const addonGroups=opts?[...new Set(opts.addons.map(a=>a.group))]:[];
 const OptionsStep=base&&<div className="pb-step">
  <div className="pb-step-head"><h3 ref={heading} tabIndex={-1}>Make {base.title} yours</h3><p>Every change updates your price straight away.</p></div>
  {opts.durations.length>1&&<fieldset className="pb-block"><legend><span className="pb-n">1</span>Plan length</legend><p className="pb-hint">Pay for longer and save. Prices are stc’s multi-month bundle prices.</p>
   <div className="pb-chips is-durations" role="radiogroup" aria-label="Plan length">{opts.durations.map(d=><button key={d.months} type="button" role="radio" aria-checked={config.months===d.months} onClick={()=>update({months:d.months},"customization_changed",{option:"plan_length",value:d.months})}>
    <strong>{d.label}</strong><span>KD {money(d.price)}</span><small>{d.months>1?`KD ${money(d.perMonth)}/mo`:"Pay monthly"}</small>{d.discount>0&&<i>−{d.discount}%</i>}</button>)}</div></fieldset>}
  {opts.lines&&<fieldset className="pb-block"><legend id="pb-lines-label"><span className="pb-n"><Icon name={fam.kind==="travel"?"plane":"sim"}/></span>{fam.kind==="travel"?"How many travellers?":"How many lines?"}</legend>
   <div className="pb-lines"><p className="pb-hint">{fam.kind==="travel"?"One eSIM per traveller, each with the same bundle.":"Each line gets its own number and the same plan. Billed per line."}</p>
    <Stepper id="pb-lines-label" value={config.lines} max={opts.lines.max} label={fam.kind==="travel"?"travellers":"lines"} onChange={v=>{update({lines:v});track("quantity_changed",{item:"lines",quantity:Math.max(1,Math.min(opts.lines.max,v))});}}/>
    <span className="pb-lines-price">KD {money(price.plan?.price||0)} × {config.lines} = <b>KD {money((price.plan?.price||0)*config.lines)}</b></span></div></fieldset>}
  {opts.numberTypes&&<fieldset className="pb-block"><legend><span className="pb-n"><Icon name="phone"/></span>Number type</legend>
   <div className="pb-tiles is-four" role="radiogroup" aria-label="Number type">{opts.numberTypes.map(n=><button key={n.id} type="button" role="radio" aria-checked={config.number===n.id} className={`tier-${n.id.toLowerCase()}`} onClick={()=>update({number:n.id},"customization_changed",{option:"number_type",value:n.id})}>
    <strong>{n.label}</strong><small>{n.hint}</small><b>{n.price==null?"Priced at checkout":"Included"}</b></button>)}</div></fieldset>}
  {opts.extras.length>0&&<fieldset className="pb-block"><legend><span className="pb-n"><Icon name="bolt"/></span>Extras for {base.title}</legend>
   <div className="pb-toggles">{opts.extras.map(x=><label key={x.id} className={config.extras[x.id]?"is-on":""}><input type="checkbox" checked={!!config.extras[x.id]} onChange={e=>update({extras:{...config.extras,[x.id]:e.target.checked}},"customization_changed",{option:"extra",value:x.label,selected:e.target.checked})}/>
    <span className="pb-check" aria-hidden="true"><Icon name="check"/></span><span><strong>{x.label}</strong><small>Added to your monthly bill</small></span><b>{x.from?"from ":""}KD {money(x.price)}<em>/mo</em></b></label>)}</div></fieldset>}
  {opts.addons.length>0&&<fieldset className="pb-block"><legend><span className="pb-n"><Icon name="plus"/></span>{opts.addonLabel} <small className="pb-opt">optional · one-time</small></legend>
   <div className="pb-filter" role="group" aria-label={`${opts.addonLabel} type`}>{["all",...addonGroups].map(g=><button key={g} type="button" aria-pressed={addonGroup===g} onClick={()=>setAddonGroup(g)}>{g==="all"?"All":g}</button>)}</div>
   <ul className="pb-addons">{opts.addons.filter(a=>addonGroup==="all"||a.group===addonGroup).map(a=>{const q=config.addons[a.id]||0;return <li key={a.id} className={q?"is-on":""}>
    <span className="pb-addon-txt"><strong>{a.title}</strong><small>{(a.details||[]).filter(d=>!/activation/i.test(d.label)).map(d=>d.label&&!/coverage/.test(d.label)?`${d.value} ${d.label}`:d.value).slice(0,2).join(" · ")}</small></span>
    <span className="pb-addon-price">KD {money(a.price)}</span>
    {q?<Stepper value={q} min={0} max={MAX_ADDON_QTY} label={a.title} onChange={v=>setAddon(a,v)}/>:<button type="button" className="pb-add" onClick={()=>setAddon(a,1)} aria-label={`Add ${a.title}`}><Icon name="plus"/>Add</button>}
   </li>;})}</ul></fieldset>}
  <fieldset className="pb-block"><legend><span className="pb-n"><Icon name="home"/></span>{fam.kind==="home"?"How should we get your router to you?":"How would you like your SIM?"}</legend>
   <div className="pb-tiles" role="radiogroup" aria-label="Delivery">{opts.fulfilment.map(id=>{const f=FULFILMENT[id];return <button key={id} type="button" role="radio" aria-checked={config.fulfilment===id} onClick={()=>update({fulfilment:id},"customization_changed",{option:"fulfilment",value:id})}><Icon name={f.icon}/><strong>{fam.kind==="home"&&id==="delivery"?"Delivery & setup":f.label}</strong><small>{fam.kind==="home"&&id==="delivery"?"We bring and set up your router":f.hint}</small></button>;})}</div>
   {config.fulfilment==="pickup"&&<div className="pb-grid is-two pb-store">
    <div className="pb-f"><label htmlFor="pb-store-gov">Governorate</label><div className="akh-field akp-select"><select id="pb-store-gov" value={config.gov} onChange={e=>update({gov:e.target.value,store:""})}><option value="">All governorates</option>{[...new Set(stores.filter(s=>s.type==="store").map(s=>s.governorate))].sort().map(g=><option key={g}>{g}</option>)}</select></div></div>
    <div className="pb-f"><label htmlFor="pb-store">Store *</label><div className={`akh-field akp-select ${errors.store?"has-error":""}`}><select id="pb-store" value={config.store} aria-invalid={!!errors.store||undefined} onChange={e=>{update({store:e.target.value},"customization_changed",{option:"store",value:e.target.value});setErrors(x=>({...x,store:""}));}}><option value="">Choose a store</option>{storeList.map(s=><option key={s.id} value={s.id}>{s.place} · {s.area}</option>)}</select></div>{errors.store&&<p className="pb-err" role="alert"><Icon name="help"/>{errors.store}</p>}{chosenStore&&<p className="pb-hint"><Icon name="clock"/>{chosenStore.hours}</p>}</div>
   </div>}
  </fieldset>
 </div>;

 const SummaryStep=price.ready&&<div className="pb-step">
  <div className="pb-step-head"><h3 ref={heading} tabIndex={-1}>Your plan and price</h3><p>Check what you’ve built. You can still change anything.</p></div>
  <div className="pb-summary">
   <div className="pb-card is-plan"><span className="pb-fam-badge"><Icon name={fam.icon}/>{fam.label}</span><h4>{price.plan.title}{config.family==="prepaid"&&config.months>1?` · ${config.months} months`:""}</h4>
    <ul className="pb-benefits">{[...(price.plan.details||price.plan.benefits||[]),...(price.plan.extra||[])].filter(d=>!/price|renewal/i.test(d.label)).slice(0,8).map((d,i)=><li key={i}><Icon name="check"/><span><b>{d.value}</b> {d.label}</span></li>)}</ul>
    {price.base.services?.length>0&&<div className="pb-services"><small>Free services</small>{price.base.services.map(s=><img key={s.name} src={s.icon} alt={s.name} title={s.name}/>)}</div>}
   </div>
   <div className="pb-card"><Breakdown price={price} onEdit={id=>show(id)}/></div>
  </div>
 </div>;

 const fieldClass=name=>`akh-field ${err(name)?"has-error":""}`;
 const DetailsStep=<div className="pb-step">
  <div className="pb-step-head"><h3 ref={heading} tabIndex={-1}>Your details</h3><p>{config.fulfilment==="delivery"?"We need these to verify your ID and deliver your order.":config.fulfilment==="pickup"?`We need these to verify your ID. You’ll collect your order at ${chosenStore?.place||"your chosen store"}.`:"We need these to verify your ID and send your eSIM."}</p></div>
  {summaryErrors.length>0&&<div className="pb-error-summary" id="pb-error-summary" tabIndex={-1} role="alert"><strong>Please fix {summaryErrors.length} {summaryErrors.length>1?"fields":"field"}:</strong><ul>{summaryErrors.map(k=><li key={k}><a href={`#pb-${k}`} onClick={e=>{e.preventDefault();document.getElementById(`pb-${k}`)?.focus();}}>{LABELS[k]||k}</a></li>)}</ul></div>}
  <form className="pb-form" noValidate onSubmit={e=>{e.preventDefault();next();}}>
   <fieldset className="pb-block"><legend><span className="pb-n">1</span>About you</legend>
    <div className="pb-grid is-two">
     <div className="pb-f is-wide"><label htmlFor="pb-name">Full name *</label><div className={fieldClass("name")}><input {...inputProps("name",{autoComplete:"name",placeholder:"As shown on your Civil ID",onChange:e=>field("name",e.target.value.slice(0,80))})}/></div><Err name="name"/></div>
     <div className="pb-f"><label htmlFor="pb-mobile">Contact number *</label><div className={`${fieldClass("mobile")} akh-phone`}><span>+965</span><input {...inputProps("mobile",{inputMode:"numeric",autoComplete:"tel-national",placeholder:"5XXX XXXX",maxLength:8,onChange:e=>field("mobile",e.target.value.replace(/\D/g,"").slice(0,8))})}/></div><Err name="mobile"/></div>
     <div className="pb-f"><label htmlFor="pb-civil">Civil ID number *</label><div className={fieldClass("civil")}><input {...inputProps("civil",{inputMode:"numeric",autoComplete:"off",placeholder:"12 digits",maxLength:12,onChange:e=>field("civil",e.target.value.replace(/\D/g,"").slice(0,12))})}/><span className="pb-count" aria-hidden="true">{form.civil.length}/12</span></div><Err name="civil"/></div>
     <div className="pb-f is-wide"><label htmlFor="pb-email">Email {ctx.needEmail?"*":<small>(optional)</small>}</label><div className={fieldClass("email")}><input {...inputProps("email",{type:"email",autoComplete:"email",placeholder:"name@example.com",onChange:e=>field("email",e.target.value.trim())})}/></div>{!err("email")&&ctx.needEmail&&<p className="pb-hint">Your eSIM QR code is sent here.</p>}<Err name="email"/></div>
    </div>
   </fieldset>
   {config.fulfilment==="delivery"&&<fieldset className="pb-block"><legend><span className="pb-n">2</span>Delivery address</legend>
    <div className="pb-grid is-three">
     <div className="pb-f"><label htmlFor="pb-gov">Governorate *</label><div className={`${fieldClass("gov")} akp-select`}><select {...inputProps("gov",{autoComplete:"address-level1",onChange:e=>{field("gov",e.target.value);setForm(f=>({...f,gov:e.target.value,area:""}));}})}><option value="">Select</option>{Object.keys(AREAS).map(g=><option key={g}>{g}</option>)}</select></div><Err name="gov"/></div>
     <div className="pb-f"><label htmlFor="pb-area">Area *</label><div className={`${fieldClass("area")} akp-select`}><select {...inputProps("area",{disabled:!form.gov,autoComplete:"address-level2",onChange:e=>field("area",e.target.value)})}><option value="">{form.gov?"Select":"Governorate first"}</option>{(AREAS[form.gov]||[]).map(a=><option key={a}>{a}</option>)}</select></div><Err name="area"/></div>
     <div className="pb-f"><label htmlFor="pb-block">Block *</label><div className={fieldClass("block")}><input {...inputProps("block",{inputMode:"numeric",maxLength:3,onChange:e=>field("block",e.target.value.replace(/\D/g,"").slice(0,3))})}/></div><Err name="block"/></div>
     <div className="pb-f"><label htmlFor="pb-street">Street *</label><div className={fieldClass("street")}><input {...inputProps("street",{autoComplete:"address-line1",onChange:e=>field("street",e.target.value.slice(0,60))})}/></div><Err name="street"/></div>
     <div className="pb-f"><label htmlFor="pb-avenue">Avenue <small>(optional)</small></label><div className="akh-field"><input {...inputProps("avenue",{onChange:e=>field("avenue",e.target.value.slice(0,40))})}/></div></div>
     <div className="pb-f"><label htmlFor="pb-building">House / building *</label><div className={fieldClass("building")}><input {...inputProps("building",{autoComplete:"address-line2",onChange:e=>field("building",e.target.value.slice(0,20))})}/></div><Err name="building"/></div>
     <div className="pb-f"><label htmlFor="pb-floor">Floor / flat <small>(optional)</small></label><div className="akh-field"><input {...inputProps("floor",{onChange:e=>field("floor",e.target.value.slice(0,20))})}/></div></div>
     <div className="pb-f"><label htmlFor="pb-paci">PACI number <small>(optional)</small></label><div className={fieldClass("paci")}><input {...inputProps("paci",{inputMode:"numeric",maxLength:8,placeholder:"8 digits",onChange:e=>field("paci",e.target.value.replace(/\D/g,"").slice(0,8))})}/></div><Err name="paci"/></div>
     <div className="pb-f"><label htmlFor="pb-notes">Delivery notes <small>(optional)</small></label><div className="akh-field"><input {...inputProps("notes",{placeholder:"e.g. call on arrival",onChange:e=>field("notes",e.target.value.slice(0,120))})}/></div></div>
    </div>
   </fieldset>}
   {config.fulfilment==="pickup"&&<div className="pb-inline-card"><Icon name="store"/><span><strong>Store pickup</strong><small>{chosenStore?`${chosenStore.place}, ${chosenStore.area} · ${chosenStore.hours}`:"No store chosen"}</small></span><button type="button" className="pb-edit" onClick={()=>show("options")}>Change</button></div>}
   <p className="pb-privacy"><Icon name="shield"/>Your details stay on this page for this order only. They are not saved on your device.</p>
   <button type="submit" hidden aria-hidden="true" tabIndex={-1}/>
  </form>
 </div>;

 const ReviewStep=price.ready&&<div className="pb-step">
  <div className="pb-step-head"><h3 ref={heading} tabIndex={-1}>Review and confirm</h3><p>One last look. Use Edit to change anything; your choices are kept.</p></div>
  <div className="pb-review">
   <section className="pb-card"><div className="pb-card-head"><h4>Plan</h4><button type="button" className="pb-edit" onClick={()=>show("options")}>Edit</button></div><Breakdown price={price} compact/></section>
   <section className="pb-card"><div className="pb-card-head"><h4>Customer</h4><button type="button" className="pb-edit" onClick={()=>show("details")}>Edit</button></div>
    <dl className="pb-dl"><div><dt>Name</dt><dd>{form.name}</dd></div><div><dt>Contact</dt><dd>{formatMobile(form.mobile)}</dd></div><div><dt>Civil ID</dt><dd>{maskCivil(form.civil)}</dd></div>{form.email&&<div><dt>Email</dt><dd>{form.email}</dd></div>}</dl></section>
   <section className="pb-card"><div className="pb-card-head"><h4>{config.fulfilment==="delivery"?"Delivery":config.fulfilment==="pickup"?"Pickup":"eSIM"}</h4><button type="button" className="pb-edit" onClick={()=>show(config.fulfilment==="delivery"?"details":"options")}>Edit</button></div>
    <p className="pb-addr">{config.fulfilment==="delivery"?<>Block {form.block}, Street {form.street}{form.avenue?`, Avenue ${form.avenue}`:""}, House {form.building}{form.floor?`, ${form.floor}`:""}<br/>{form.area}, {form.gov}{form.paci?<><br/>PACI {form.paci}</>:null}{form.notes?<><br/><em>{form.notes}</em></>:null}</>:config.fulfilment==="pickup"?<>{chosenStore?.place}, {chosenStore?.area}<br/>{chosenStore?.hours}</>:<>Sent to {form.email}</>}</p></section>
   <section className="pb-card"><div className="pb-card-head"><h4>Pay with</h4></div>
    <div className="pb-pays" role="radiogroup" aria-label="Payment method">{PAYS.map(([id,label,logo])=><label key={id} className={payWith===id?"is-on":""}><input type="radio" name="pb-pay" checked={payWith===id} onChange={()=>{setPayWith(id);track("customization_changed",{option:"payment_method",value:id});}}/><span className="pb-paylogo"><img src={logo} alt=""/></span>{label}</label>)}</div>
    <label className={`pb-agree ${errors.agree?"has-error":""}`}><input type="checkbox" checked={agree} onChange={e=>{setAgree(e.target.checked);setErrors(x=>({...x,agree:""}));track("terms_toggled",{accepted:e.target.checked});}} aria-invalid={!!errors.agree||undefined}/><span>I agree to the <a href={`${OFFICIAL}/en/terms-and-conditions`} target="_blank" rel="noopener noreferrer">stc terms and conditions</a> and confirm my details are correct.</span></label>
    {errors.agree&&<p className="pb-err" role="alert"><Icon name="help"/>{errors.agree}</p>}
   </section>
  </div>
  {status==="error"&&<div className="pb-fail" role="alert"><Icon name="help"/><span><strong>We couldn’t place your order</strong><small>{failure}</small></span><button type="button" className="akh-btn akh-btn-outline" onClick={confirm}>Try again</button></div>}
  <p className="pb-note"><Icon name="shield"/>Preview: after you confirm, you’ll approve the payment on a simulated payment page. No money is taken and nothing is sent to stc.</p>
 </div>;

 const payLabel=PAYS.find(p=>p[0]===payWith)?.[1]||"Card";
 const Overlays=<>{status==="approve"&&civil&&<div className="ck-gw-back" role="presentation"><section className="ck-gw" role="dialog" aria-modal="true" aria-labelledby="pb-civil-t"><div className="acc acc-approve"><span className="acc-pulse" aria-hidden="true"><Icon name="shield"/></span><h4 id="pb-civil-t">Approve in Kuwait Mobile ID</h4><p>We sent an approval request for Civil ID {maskCivil(form.civil)}. Open the Kuwait Mobile ID app on your phone and approve it to continue.</p>
   <div className="acc-demo"><small>Preview only: simulate the app’s answer</small><div><button type="button" className="acc-btn" onClick={()=>approveCivil("approve")}>Approve</button><button type="button" className="acc-btn is-ghost" onClick={()=>approveCivil("decline")}>Decline</button></div></div></div></section></div>}
  {(status==="paying"||(status==="submitting"&&pending))&&pending&&<div className="ck-gw-back" role="presentation"><section className="ck-gw" role="dialog" aria-modal="true" aria-labelledby="pb-gw-t"><header><Icon name="shield"/><span>{payLabel} · secure payment</span></header>
   <h2 id="pb-gw-t">Confirm payment of KD {money(pending.amountDue)}</h2><p>Merchant: stc Kuwait · Order {pending.id}</p><p className="ck-demo">Preview payment: no card details are collected and no money is charged.</p>
   {failure&&<p className="ck-err" role="alert">{failure}</p>}
   <div className="ck-gw-acts"><button type="button" className="ck-btn" disabled={status==="submitting"} onClick={()=>pay("approve")}>{status==="submitting"?"Processing…":"Approve payment"}</button><button type="button" className="ck-btn is-ghost" disabled={status==="submitting"} onClick={()=>pay("cancel")}>Cancel</button></div></section></div>}</>;
 const DoneStep=order&&<div className="pb-step pb-done">
  <span className="pb-done-icon" aria-hidden="true"><Icon name="check"/></span>
  <h3 ref={heading} tabIndex={-1}>Order confirmed, {order.name.split(" ")[0]}!</h3>
  <p>Your order <strong>{order.ref}</strong> for <strong>{order.plan}</strong> is confirmed and paid{order.payment?` (payment ${order.payment.reference})`:""}.</p>
  <div className="pb-done-grid">
   <div className="pb-card"><dl className="pb-dl"><div><dt>Order</dt><dd>{order.ref}</dd></div><div><dt>Due today</dt><dd>KD {money(order.price.dueToday)} · {PAYS.find(p=>p[0]===order.payWith)?.[1]}</dd></div>{order.price.monthly>0&&<div><dt>Monthly</dt><dd>KD {money(order.price.monthly)}</dd></div>}<div><dt>{order.sim==="delivery"?"Delivering to":order.sim==="pickup"?"Collect from":"eSIM"}</dt><dd>{order.where}</dd></div></dl></div>
   <ol className="pb-timeline">{[["Order placed","We’ve received your customized plan."],["ID check","We confirm your Civil ID."],[order.sim==="esim"?"eSIM sent":order.sim==="pickup"?"Ready to collect":"Out for delivery",order.sim==="esim"?"Your QR code arrives by email.":order.sim==="pickup"?"We’ll text you when it’s ready.":"Our courier calls before arriving."],["You’re live","Start using your plan right away."]].map(([t,c],i)=><li key={t} className={i===0?"is-done":""}><span>{i===0?<Icon name="check"/>:i+1}</span><div><strong>{t}</strong><small>{c}</small></div></li>)}</ol>
  </div>
  
  <div className="pb-done-actions">
   <a className="akh-btn akh-btn-coral" href={`/en/order-tracking?ref=${encodeURIComponent(order.ref)}`} onClick={()=>track("track_order_clicked",{order_ref:order.ref})}>Track this order<Arrow/></a>
   <button type="button" className="akh-btn akh-btn-outline" onClick={restart}>Customize another plan</button>
  </div>
  <p className="pb-note"><Icon name="shield"/>Preview: the payment was simulated and nothing was sent to stc.</p>
 </div>;

 const view={plan:PlanStep,options:OptionsStep||PlanStep,summary:SummaryStep||PlanStep,details:DetailsStep,review:ReviewStep||PlanStep,done:DoneStep||ReviewStep||PlanStep}[step];
 const i=stepIndex(step),done=step==="done"&&order;
 const nextLabel={plan:"Customize this plan",options:"See price summary",summary:"Continue to your details",details:"Review order",review:status==="submitting"?"Placing order…":`Confirm order · KD ${money(price.dueToday)}`}[step];
 const reach=stepIndex(blockers().at);

 return <section className={`akh-section pb is-${variant}`} id="akh-customize" ref={root} aria-labelledby="pb-title">
  <div className="akh-shell">
   <header className="pb-head">
    <div><p className="akh-eyebrow">New · Customize your plan</p><h2 id="pb-title">Build a plan that fits you</h2>
     <p className="pb-lead">Start from any stc plan, then choose the length, lines, number, add-ons and delivery. Your price updates as you go.</p></div>
    <ul className="pb-perks">{[["switch","Change anything, any time"],["pay","Clear price breakdown"],["home","Delivered or ready in store"]].map(([ic,t])=><li key={t}><Icon name={ic}/>{t}</li>)}</ul>
   </header>
   {draft&&!started&&<div className="pb-resume"><Icon name="clock"/><span>Pick up where you left off: <b>{findPlan(hub,draft.family,draft.planId)?.title}</b> · KD {money(priceOf(hub,draft).dueToday)}</span><button type="button" className="akh-btn akh-btn-coral" onClick={resume}>Resume</button><button type="button" className="pb-edit" onClick={()=>{setDraft(null);save(DRAFT,null);track("customizer_draft_discarded");}}>Discard</button></div>}
   <ol className="pb-steps" aria-label="Customize your plan steps">{STEPS.map((s,k)=>{const state=done||k<i?"is-done":k===i?"is-on":"";const can=!done&&k<=reach&&k!==i&&s.id!=="done";
    return <li key={s.id} className={state}><button type="button" disabled={!can} aria-current={k===i?"step":undefined} onClick={()=>show(s.id)}><span>{done||k<i?<Icon name="check"/>:k+1}</span><small>{s.short}</small></button></li>;})}</ol>
   <div className={`pb-body ${done?"is-done":""}`}>
    <div className="pb-main" key={step}>{view}
     {!done&&<nav className="pb-nav" ref={navRef} aria-label="Customize navigation">
      {i>0?<button type="button" className="akh-btn akh-btn-outline" onClick={back}><Icon name="left"/>Back</button>:<span/>}
      <span className="pb-nav-total" aria-live="polite">{price.ready?<><small>Due today</small><strong>KD {money(price.dueToday)}</strong>{price.monthly>0&&<em>then KD {money(price.monthly)}/mo</em>}</>:<small>Choose a plan to see your price</small>}</span>
      <button type="button" className={`akh-btn akh-btn-coral ${status==="submitting"?"is-loading":""}`} onClick={next} disabled={status==="submitting"} aria-busy={status==="submitting"||undefined}>{status==="submitting"&&<span className="pb-spin" aria-hidden="true"/>}{nextLabel}{status!=="submitting"&&<Arrow/>}</button>
     </nav>}
    </div>
    {!done&&<aside className="pb-side" aria-label="Your price" ref={summaryRef}>
     <div className="pb-side-card">
      <div className="pb-side-head"><span>Your plan</span>{price.ready&&<strong>{price.plan.title}{price.lines>1?` × ${price.lines}`:""}</strong>}</div>
      <Breakdown price={price} compact/>
     </div>
    </aside>}
   </div>
   <div ref={mbar} hidden={!!done} className={`pb-mbar ${sheet?"is-open":""}`}>
    {sheet&&<div className="pb-msheet" id="pb-msheet"><Breakdown price={price} compact/></div>}
    <div className="pb-mbar-row">
     {i>0&&<button type="button" className="pb-mbar-back" onClick={back} aria-label="Back to the previous step"><Icon name="left"/></button>}
     <button type="button" className="pb-mbar-total" aria-expanded={sheet} aria-controls="pb-msheet" onClick={()=>{setSheet(!sheet);track("price_breakdown_toggled",{open:!sheet});}}><small>Due today</small><strong>KD {money(price.dueToday)}</strong><Icon name="up"/></button>
     <button type="button" className="akh-btn akh-btn-coral" onClick={next} disabled={status==="submitting"}>{step==="review"?(status==="submitting"?"Placing…":"Confirm"):"Continue"}<Arrow/></button>
    </div>
   </div>
  </div>
 {Overlays}
 </section>;
}

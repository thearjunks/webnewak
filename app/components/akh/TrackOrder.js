"use client";

import {useEffect,useMemo,useState} from "react";
import {Icon,Arrow,validMobile,OFFICIAL} from "./AkhUI";

/* Track my order — opened from the homepage header only.
   Orders completed in this preview (new-line journey) are kept on this device and can be tracked here.
   Real stc orders are tracked on stc.com.kw; nothing is looked up on a server. */

export const ORDERS_KEY="akh-preview-orders";
export const readOrders=()=>{try{return JSON.parse(localStorage.getItem(ORDERS_KEY)||"[]");}catch{return [];}};
export const saveOrder=order=>{try{localStorage.setItem(ORDERS_KEY,JSON.stringify([order,...readOrders().filter(o=>o.ref!==order.ref)].slice(0,5)));}catch{}};

const SAMPLE={ref:"SAMPLE-2048",sample:true,placedAt:null,plan:"go 6 · 3 months",line:"Prepaid",number:"5512 3456",sim:"delivery",where:"Salmiya, Hawalli",total:15.3,mobile:"55123456"};
const stepsFor=sim=>[
 ["Order placed","We’ve received your order.","check"],
 ["Payment confirmed","Your payment went through.","pay"],
 ["Identity verified","Your ID check is approved.","id"],
 sim==="esim"?["eSIM ready","Activation details are on their way.","esim"]:sim==="pickup"?["Ready for pickup","Your SIM is waiting at the store.","store"]:["Out for delivery","Your SIM is with the courier.","home"],
 sim==="esim"?["Activated","Your line is live.","bolt"]:sim==="pickup"?["Collected","Your line is live.","bolt"]:["Delivered","Your line is live.","bolt"],
];
const fmt=ts=>new Date(ts).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});

export default function TrackOrder({initial}){
 const [orders,setOrders]=useState([]),[ref,setRef]=useState(initial?.ref||""),[mobile,setMobile]=useState(""),[errors,setErrors]=useState({}),[result,setResult]=useState(null),[notFound,setNotFound]=useState(false),[now,setNow]=useState(Date.now());
 useEffect(()=>{const list=readOrders();setOrders(list);if(initial?.ref){const o=list.find(x=>x.ref===initial.ref);if(o)setResult(o);}},[initial]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),15000);return()=>clearInterval(t);},[]);
 const lookup=event=>{
  event.preventDefault();
  if(/^ORD-\d{4}-\d{6,}$/i.test(ref.trim())){location.href=`/en/order-tracking?ref=${encodeURIComponent(ref.trim().toUpperCase())}`;return;} // paid orders are tracked from the server
  const e={};const r=ref.trim().toUpperCase();
  if(r.length<6)e.ref="Enter your order number (at least 6 characters).";
  if(!validMobile(mobile))e.mobile="Enter the 8-digit mobile number used for the order.";
  setErrors(e);setNotFound(false);if(Object.keys(e).length)return;
  const o=orders.find(x=>x.ref.toUpperCase()===r&&x.mobile===mobile);
  if(o)setResult(o);else{setResult(null);setNotFound(true);}
 };
 // Preview orders move one step every 2 minutes so the timeline can be seen in action; the sample sits mid-way.
 const progress=useMemo(()=>{if(!result)return 0;if(result.sample)return 3;return Math.min(4,1+Math.floor((now-result.placedAt)/120000));},[result,now]);
 const steps=result?stepsFor(result.sim):[];

 if(result)return <div className="trk">
  <button type="button" className="akh-link akp-back" onClick={()=>setResult(null)}><Icon name="left"/>Track another order</button>
  <section className={`trk-hero ${progress>=4?"is-done":""}`}>
   <small>{result.sample?"Sample order":"Order"} {result.ref}</small>
   <h3>{steps[progress][0]}</h3>
   <p>{steps[progress][1]}</p>
   <div className="trk-bar" role="progressbar" aria-label="Order progress" aria-valuemin={0} aria-valuemax={4} aria-valuenow={progress}><i style={{width:`${progress/4*100}%`}}/></div>
  </section>
  <ol className="trk-steps">{steps.map(([title,copy,icon],i)=><li key={title} className={i<progress?"is-done":i===progress?"is-on":""}>
   <span><Icon name={i<progress?"check":icon}/></span><div><strong>{title}</strong><small>{i<=progress?(result.placedAt&&!result.sample?fmt(result.placedAt+Math.max(0,i-1)*120000):i<progress?"Completed":"In progress"):copy}</small></div></li>)}</ol>
  <section className="trk-card"><h4>Order details</h4><dl>
   <div><dt>Line</dt><dd>{result.line} · {result.plan}</dd></div>
   <div><dt>Number</dt><dd>{result.number}</dd></div>
   <div><dt>{result.sim==="esim"?"eSIM":result.sim==="pickup"?"Pickup":"Delivery"}</dt><dd>{result.sim==="esim"?"Sent digitally":result.where}</dd></div>
   {result.placedAt&&<div><dt>Placed</dt><dd>{fmt(result.placedAt)}</dd></div>}
   <div className="is-total"><dt>Total</dt><dd>KD {Number(result.total).toLocaleString("en",{maximumFractionDigits:2})}</dd></div>
  </dl></section>
  <div className="trk-help">
   <button type="button" onClick={()=>window.dispatchEvent(new Event("stc-ai-open-chat"))}><Icon name="chat"/>Ask stc AI about this order</button>
   <a href="tel:102"><Icon name="calls"/>Call 102</a>
  </div>
  <p className="gs-note is-warn"><Icon name="help"/>{result.sample?"This is a sample to show the tracking design.":"Preview order: the timeline is simulated and nothing was shipped."} Track real stc orders on stc.com.kw.</p>
 </div>;

 return <div className="trk">
  <p className="svp-lead">Enter your order number and the mobile number you used to see where your order is.</p>
  <form className="trk-form" onSubmit={lookup} noValidate>
   <div className="gs-f"><label htmlFor="trk-ref">Order number</label><div className={`akh-field ${errors.ref?"has-error":""}`}><Icon name="search"/><input id="trk-ref" autoComplete="off" placeholder="e.g. PRV-482913" value={ref} onChange={e=>setRef(e.target.value)} aria-invalid={!!errors.ref}/></div>{errors.ref&&<p className="akh-error">{errors.ref}</p>}</div>
   <div className="gs-f"><label htmlFor="trk-mobile">Mobile number</label><div className={`akh-field akh-phone ${errors.mobile?"has-error":""}`}><span>+965</span><input id="trk-mobile" inputMode="numeric" placeholder="5XXX XXXX" value={mobile} onChange={e=>setMobile(e.target.value.replace(/\D/g,"").slice(0,8))} aria-invalid={!!errors.mobile}/></div>{errors.mobile&&<p className="akh-error">{errors.mobile}</p>}</div>
   <button type="submit" className="akh-btn akh-btn-coral akh-wide">Track order<Arrow/></button>
  </form>
  {notFound&&<div className="trk-empty" role="status"><Icon name="search"/><div><strong>We couldn’t find that order here</strong><p>This preview can only track orders made on this page. Real stc orders are tracked on stc.com.kw.</p><a className="akh-link" href={`${OFFICIAL}/en`} target="_blank" rel="noopener noreferrer">Go to stc.com.kw<Arrow/></a></div></div>}
  {orders.length>0&&<section className="trk-recent"><h4>Your recent orders on this device</h4>{orders.map(o=><button key={o.ref} type="button" onClick={()=>setResult(o)}><span className="trk-dot"/><span><strong>{o.ref}</strong><small>{o.line} · {o.plan} · {fmt(o.placedAt)}</small></span><Arrow/></button>)}</section>}
  <button type="button" className="trk-sample" onClick={()=>setResult(SAMPLE)}><Icon name="star"/><span><strong>See a sample tracking page</strong><small>Preview how order tracking looks</small></span><Arrow/></button>
 </div>;
}

"use client";
import {useEffect,useState} from "react";
import "./pay.css";

/* Payment screen for recharge / bill payment: amount, the numbers being paid for, payment method, confirm.
   Demo gateway: no card details are collected and nothing is charged. */
const METHODS=[
 {id:"card",label:"credit /debit",icon:<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></svg>},
 {id:"knet",label:"KNET",img:"/cdn/images/Knet_859551b8f5.svg"},
 {id:"gpay",label:"Google Pay",img:"/cdn/images/Google_Pay_bafbeb2160.svg"},
];
const kd=n=>Number.isInteger(n)?String(n):Number(n).toFixed(3).replace(/\.?0+$/,"");
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("stc:analytics",{detail:{event,...detail}}));}catch{}};

export default function PayScreen({id}){
 const [req,setReq]=useState(null),[error,setError]=useState(""),[method,setMethod]=useState("knet"),[step,setStep]=useState("pay"),[busy,setBusy]=useState(false);
 useEffect(()=>{fetch(`/api/pay/${id}`).then(async r=>{const j=await r.json();if(!r.ok)throw new Error(j.error||"This payment link isn’t valid.");setReq(j);if(j.status==="Paid")setStep("done");}).catch(e=>setError(e.message));},[id]);
 const confirm=async()=>{
  setBusy(true);setError("");setStep("processing");track("pay_confirm",{method,total:req.total});
  await new Promise(r=>setTimeout(r,1400)); // simulated secure gateway hand-off
  try{const r=await fetch(`/api/pay/${id}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({method,outcome:"approve"})}),j=await r.json();
   if(!r.ok)throw new Error(j.error||"The payment didn’t go through. You haven’t been charged.");
   setReq(j);setStep("done");track("pay_success",{method,total:j.total});
   try{sessionStorage.setItem("akb-note",JSON.stringify({text:`Payment of KD ${kd(j.total)} received. Reference ${j.reference}.`,at:Date.now()}));}catch{}
  }catch(e){setError(e.message);setStep("pay");}finally{setBusy(false);}
 };
 const back=()=>{if(history.length>1)history.back();else location.href="/en/AK-home1";};
 if(error&&!req)return <main className="pay"><section className="pay-sheet"><header className="pay-top"><button type="button" onClick={back} aria-label="Back">‹</button><h1>payment</h1></header><div className="pay-empty"><p>{error}</p><a className="pay-btn" href="/en/AK-home1">Back to home</a></div></section></main>;
 if(!req)return <main className="pay"><section className="pay-sheet" aria-busy="true"><header className="pay-top"><h1>payment</h1></header><div className="pay-empty"><i className="pay-spin"/></div></section></main>;
 const what=req.items.every(i=>i.action==="recharge")?"recharge":req.items.every(i=>i.action==="bill")?"bill payment":"payment";

 if(step==="done")return <main className="pay"><section className="pay-sheet">
  <header className="pay-top"><h1>payment</h1></header>
  <div className="pay-done" role="status">
   <span className="pay-tick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
   <h2>Payment successful</h2>
   <p>Your {what} of <b>KD {kd(req.total)}</b> is complete.</p>
   <dl><div><dt>Reference</dt><dd>{req.reference}</dd></div><div><dt>Paid with</dt><dd>{METHODS.find(m=>m.id===req.method)?.label||req.method}</dd></div>
    {req.items.map(i=><div key={i.mobile}><dt>{i.mobile} · {i.type}</dt><dd>KD {kd(i.amount)}</dd></div>)}</dl>
   <a className="pay-btn" href="/en/AK-home1">Back to home</a>
   <p className="pay-demo">Preview only: no money was taken.</p>
  </div></section></main>;

 return <main className="pay"><section className="pay-sheet" aria-labelledby="pay-title">
  <header className="pay-top"><button type="button" onClick={back} aria-label="Back">‹</button><h1 id="pay-title">payment</h1></header>
  <div className="pay-block"><h2>amount to be paid</h2></div>
  <div className="pay-amount"><small>KD</small><strong>{kd(req.total)}</strong></div>
  <div className="pay-block"><h2>pay for</h2></div>
  <ul className="pay-lines">{req.items.map(i=><li key={i.mobile}><div><b>{i.mobile}</b><small>{i.type}{i.action==="recharge"?" · recharge":" · bill"}</small></div><span><small>KD</small> {kd(i.amount)}</span></li>)}</ul>
  <div className="pay-block is-plain"><h2>Pay With</h2></div>
  <div className="pay-methods" role="radiogroup" aria-label="Pay with">{METHODS.map(m=><button type="button" role="radio" aria-checked={method===m.id} key={m.id} className={method===m.id?"is-on":""} onClick={()=>setMethod(m.id)}>
   <span className="pay-logo">{m.img?<img src={m.img} alt=""/>:m.icon}</span>{m.label}</button>)}</div>
  <p className="pay-terms">by paying you agree to our <a href="/en/terms-and-conditions" target="_blank" rel="noopener noreferrer">terms and conditions of stc</a></p>
  {error&&<p className="pay-error" role="alert">{error}</p>}
  <button type="button" className="pay-confirm" disabled={busy} onClick={confirm}>{step==="processing"?"connecting to secure payment…":`confirm to pay KD ${kd(req.total)}`}</button>
  <p className="pay-demo">Preview only: no card details are collected and nothing is charged.</p>
 </section></main>;
}

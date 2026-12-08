"use client";
import {useEffect,useRef,useState} from "react";
import {civilIdValid} from "../lib/civil-id";

/*
 Signed-in customer for the whole site (header, chatbot, checkout).
 Sign-in: registered mobile + OTP, or Civil ID with approval (Kuwait Mobile ID style; simulated in this preview).
 The session is an HttpOnly cookie set by /api/account/*; the browser only keeps the public profile.
*/
let cache,loading=null;const listeners=new Set();
const emit=c=>{cache=c;listeners.forEach(fn=>fn(c));try{window.dispatchEvent(new CustomEvent("stc-account",{detail:c}));}catch{}};
export async function refreshAccount(){loading ||= fetch("/api/account/session",{cache:"no-store"}).then(r=>r.json()).then(d=>{emit(d.customer||null);return d.customer||null;}).catch(()=>{emit(null);return null;}).finally(()=>{loading=null;});return loading;}
export function useAccount(){
 const [c,setC]=useState(cache);
 useEffect(()=>{listeners.add(setC);if(cache===undefined)refreshAccount();else setC(cache);return()=>listeners.delete(setC);},[]);
 return c; // undefined while loading, null when signed out
}
export async function signOutAccount(){try{await fetch("/api/account/session",{method:"DELETE"});}catch{}emit(null);}
async function post(url,body){const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Something went wrong. Please try again.");return d;}

const Ico=({d})=> <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d}/></svg>;
const PHONE="M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm3 17h4",ID="M3 6h18v12H3zM7 10h4M7 14h6M15 10h3v4h-3z",CHECK="m5 12 4.5 4.5L19 7";

/* mode: "existing" (OTP or Civil ID), "guest" (Civil ID + contact details). */
export function AccountSignIn({mode="existing",onDone,intro,demo=false}){
 const guest=mode==="guest";
 const [method,setMethod]=useState(guest?"civil":"otp"),[step,setStep]=useState("form"),[f,setF]=useState({mobile:"",otp:"",civilId:"",name:"",email:""}),[err,setErr]=useState(""),[busy,setBusy]=useState(false),[sent,setSent]=useState(""),[auth,setAuth]=useState(null),[left,setLeft]=useState(0),uid=useRef(Math.random().toString(36).slice(2,7)).current;
 useEffect(()=>{if(step!=="approve")return;const t=setInterval(()=>setLeft(x=>{if(x<=1){clearInterval(t);setStep("form");setErr("The approval request expired. Send it again.");return 0;}return x-1;}),1000);return()=>clearInterval(t);},[step]);
 const set=k=>e=>{let v=e.target.value;if(k==="mobile")v=v.replace(/\D/g,"").slice(0,8);if(k==="otp")v=v.replace(/\D/g,"").slice(0,6);if(k==="civilId")v=v.replace(/\D/g,"").slice(0,12);setF(x=>({...x,[k]:v}));setErr("");};
 const done=c=>{emit(c);onDone?.(c);};
 async function sendOtp(e){e?.preventDefault();if(!/^[4569]\d{7}$/.test(f.mobile)){setErr("Enter your 8-digit Kuwait mobile number.");return;}setBusy(true);try{const d=await post("/api/account/otp",{mobile:f.mobile});setSent(d.mobileMasked);setStep("otp");}catch(x){setErr(x.message);}finally{setBusy(false);}}
 async function checkOtp(e){e.preventDefault();if(f.otp.length<3){setErr("Enter the code we sent you.");return;}setBusy(true);try{const d=await post("/api/account/otp",{mobile:f.mobile,otp:f.otp});done(d.customer);}catch(x){setErr(x.message);}finally{setBusy(false);}}
 async function startCivil(e){e.preventDefault();
  if(!/^[23]\d{11}$/.test(f.civilId)){setErr("Enter your 12-digit Civil ID number.");return;}
  // Preview sign-in: any 12-digit Civil ID can start the (simulated) Kuwait Mobile ID approval.
  if(!/^\d{12}$/.test(String(f.civilId).replace(/\s/g,""))){setErr("Enter your 12-digit Civil ID number.");return;}
  if(guest&&(f.name.trim().split(/\s+/).length<2)){setErr("Enter your full name (first and last name).");return;}
  if(guest&&!/^[4569]\d{7}$/.test(f.mobile)){setErr("Enter an 8-digit Kuwait mobile number.");return;}
  if(guest&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())){setErr("Enter a valid email address.");return;}
  setBusy(true);try{const d=await post("/api/account/civil",{civilId:f.civilId,guest,name:f.name.trim(),mobile:f.mobile,email:f.email.trim()});setAuth(d.authId);setLeft(d.expiresIn);setStep("approve");}catch(x){setErr(x.message);}finally{setBusy(false);}}
 async function decide(decision){setBusy(true);try{const d=await post("/api/account/civil",{authId:auth,decision});done(d.customer);}catch(x){setErr(x.message);setStep("form");}finally{setBusy(false);}}
 const id=k=>`acc-${uid}-${k}`;
 return <div className="acc">
  {intro&&<p className="acc-intro">{intro}</p>}
  {!guest&&step!=="approve"&&<div className="acc-tabs" role="tablist" aria-label="Sign-in method">
   <button type="button" role="tab" aria-selected={method==="otp"} className={method==="otp"?"is-on":""} onClick={()=>{setMethod("otp");setStep("form");setErr("");}}><Ico d={PHONE}/>Mobile number & OTP</button>
   <button type="button" role="tab" aria-selected={method==="civil"} className={method==="civil"?"is-on":""} onClick={()=>{setMethod("civil");setStep("form");setErr("");}}><Ico d={ID}/>Civil ID</button></div>}
  {method==="otp"&&step==="form"&&<form onSubmit={sendOtp} noValidate>
   <label htmlFor={id("m")}>Registered mobile number</label><div className="acc-phone"><span>+965</span><input id={id("m")} value={f.mobile} onChange={set("mobile")} inputMode="numeric" autoComplete="tel-national" placeholder="5XXX XXXX" autoFocus/></div>
   {err&&<p className="acc-err" role="alert">{err}</p>}<button className="acc-btn" disabled={busy}>{busy?"Preparing…":demo?"Continue with test code":"Send code"}</button></form>}
  {method==="otp"&&step==="otp"&&<form onSubmit={checkOtp} noValidate>
   <p className="acc-sent">{demo?"Local demo: no SMS was sent. Enter test code 1234 for ":"We sent a code to "}<b dir="ltr">{sent}</b>.</p>
   <label htmlFor={id("o")}>Verification code</label><input id={id("o")} className="acc-otp" value={f.otp} onChange={set("otp")} inputMode="numeric" autoComplete="one-time-code" placeholder="••••" autoFocus/>
   {err&&<p className="acc-err" role="alert">{err}</p>}<button className="acc-btn" disabled={busy}>{busy?"Checking…":"Verify and continue"}</button>
   <div className="acc-links"><button type="button" onClick={()=>{setStep("form");setF(x=>({...x,otp:""}));}}>Change number</button><button type="button" onClick={sendOtp} disabled={busy}>Resend code</button></div></form>}
  {method==="civil"&&step==="form"&&<form onSubmit={startCivil} noValidate>
   {guest&&<><label htmlFor={id("n")}>Full name</label><input id={id("n")} value={f.name} onChange={set("name")} autoComplete="name" placeholder="First and last name"/>
    <label htmlFor={id("gm")}>Mobile number</label><div className="acc-phone"><span>+965</span><input id={id("gm")} value={f.mobile} onChange={set("mobile")} inputMode="numeric" autoComplete="tel-national" placeholder="5XXX XXXX"/></div>
    <label htmlFor={id("e")}>Email address</label><input id={id("e")} type="email" value={f.email} onChange={set("email")} autoComplete="email" placeholder="name@example.com"/></>}
   <label htmlFor={id("c")}>Civil ID number</label><input id={id("c")} value={f.civilId} onChange={set("civilId")} inputMode="numeric" autoComplete="off" placeholder="12 digits"/>
   <small className="acc-note">{demo?"Local demo only: no Kuwait Mobile ID request will be sent. Use a test Civil ID.":"We’ll send an approval request to the Kuwait Mobile ID app linked to this Civil ID."}</small>
   {err&&<p className="acc-err" role="alert">{err}</p>}<button className="acc-btn" disabled={busy}>{busy?"Preparing…":demo?"Continue to test approval":"Send approval request"}</button></form>}
  {step==="approve"&&<div className="acc-approve" role="status">
   <span className="acc-pulse" aria-hidden="true"><Ico d={ID}/></span>
   <h4>{demo?"Simulate Civil ID approval":"Approve in Kuwait Mobile ID"}</h4><p>{demo?"No request was sent to Kuwait Mobile ID. Choose a test outcome below.":"Open the Kuwait Mobile ID app on your phone and approve the request from stc."} This request expires in {Math.floor(left/60)}:{String(left%60).padStart(2,"0")}.</p>
   <div className="acc-demo"><small>Preview only: simulate the app’s answer</small><div><button type="button" className="acc-btn" disabled={busy} onClick={()=>decide("approve")}><Ico d={CHECK}/>Approve</button><button type="button" className="acc-btn is-ghost" disabled={busy} onClick={()=>decide("decline")}>Decline</button></div></div>
   {err&&<p className="acc-err" role="alert">{err}</p>}</div>}
 </div>;
}
/* Header "Login" panel: sign in, or show who is signed in. */
export function AccountPanel({onClose}){
 const c=useAccount(),[justIn,setJustIn]=useState(false);
 if(c)return <div className="acc acc-signed"><span className="acc-avatar" aria-hidden="true">{(c.preferredName||"s")[0]}</span>
  <h3>{justIn?`Welcome back${c.preferredName?`, ${c.preferredName}`:""}!`:`Signed in${c.preferredName?` as ${c.name}`:""}`}</h3>
  <p>{c.mobileMasked||"Verified with Civil ID"}</p>
  <div className="acc-links is-col"><button type="button" className="acc-btn" onClick={onClose}>Continue</button><button type="button" onClick={async()=>{await signOutAccount();}}>Sign out</button></div></div>;
 return <AccountSignIn intro="Sign in with your registered mobile number and a one-time code, or with your Civil ID." onDone={()=>setJustIn(true)}/>;
}

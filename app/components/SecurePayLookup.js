"use client";
import {useState} from "react";

// Values never become chat turns or sessionStorage entries. Only the dedicated account API receives them.
export default function SecurePayLookup({otp=false,onLookup,onCode,onCancel}){
 const [value,setValue]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(event){event.preventDefault();if(busy)return;const digits=value.replace(/\D/g,"");
  if(!(otp?/^\d{3,6}$/.test(digits):/^(?:[4569]\d{7}|\d{12})$/.test(digits))){setError(otp?"Enter the verification code.":"Enter an 8-digit Kuwait mobile number or 12-digit Civil ID.");return;}
  setBusy(true);setError("");try{if(otp)await onCode(digits);else await onLookup(digits);setValue("");}catch{setError("Could not verify. Please try again.");}finally{setBusy(false);}
 }
 return <form className="ak-journey-ticket" onSubmit={submit}><strong>Local preview verification</strong><p>Use test details only. Nothing entered here is added to your chat.</p><label>{otp?"Verification code":"Mobile number or Civil ID"}<input value={value} onChange={e=>setValue(e.target.value)} inputMode="numeric" type="password" autoComplete={otp?"one-time-code":"off"} maxLength={otp?6:12} required/></label>{error&&<p role="alert">{error}</p>}<div className="ak-actions"><button className="ak-primary" disabled={busy}>Continue</button><button type="button" className="ak-secondary" onClick={onCancel}>Cancel</button></div></form>;
}

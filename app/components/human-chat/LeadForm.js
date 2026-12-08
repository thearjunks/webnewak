"use client";
import {useEffect,useRef,useState} from "react";
import {T} from "./consultant-ui";

/*
 One stc website lead form inside the AK-home3 chat, rendered from its CMS definition (/api/consultant/leads):
 same fields, options, mandatory rules and success / failure text as the page form. A signed-in customer's name and
 number are filled in (editable). Events: lead_form_started → lead_form_submitted → lead_form_success | lead_form_failed.
*/
const cache={};
export const loadLeadForms=lang=>cache[lang]||=fetch(`/api/consultant/leads?lang=${lang}`).then(r=>r.ok?r.json():Promise.reject(new Error())).then(d=>d.forms).catch(()=>{delete cache[lang];return [];});
const uid=()=>(crypto.randomUUID?.()||`${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9_-]/g,"").padEnd(20,"0");

export default function LeadForm({formId,lang="en",sessionId,customer,onEvent,draft="",intro=""}){
 const t=T[lang==="ar"?"ar":"en"].lead,[form,setForm]=useState(null),[values,setValues]=useState({}),[errors,setErrors]=useState({}),[state,setState]=useState("edit"),[result,setResult]=useState(null),[message,setMessage]=useState(""),rid=useRef(uid()),started=useRef(false);
 useEffect(()=>{loadLeadForms(lang).then(forms=>{const f=forms.find(x=>x.id===formId);setForm(f||false);
  if(f&&!started.current){started.current=true;onEvent?.("lead_form_started",f.id);}
  if(f&&draft)setValues(v=>({...v,...Object.fromEntries(f.fields.filter(x=>x.kind==="textarea").map(x=>[x.id,draft.slice(0,1000)]))}));
  if(f&&customer)setValues(v=>{const n={...v};for(const x of f.fields){if(x.role==="name"&&!n[x.id])n[x.id]=customer.name||"";if(x.role==="mobile"&&!n[x.id])n[x.id]=customer.mobile||"";}return n;});});},[formId,lang]);// eslint-disable-line
 if(form===null)return null;
 if(form===false)return <p className="hcc-err">{t.defaultFail}</p>;
 if(state==="done")return <div className="hcc-card hcl-done" role="status"><span className="hcl-tick" aria-hidden="true">✓</span><strong>{form.success.title||t.defaultOk}</strong><p>{form.success.text||t.defaultOkText}</p>
  {form.success.reference&&<p className="hcl-ref">{t.refLabel}: <b dir="ltr">{result.reference}</b></p>}</div>;
 const set=id=>e=>{setValues(v=>({...v,[id]:e.target.value}));if(errors[id])setErrors(x=>({...x,[id]:""}));};
 async function submit(e){
  e.preventDefault();if(state==="sending")return;
  const missing={};for(const f of form.fields)if(f.required&&!String(values[f.id]||"").trim())missing[f.id]=f.message||t.required;
  if(Object.keys(missing).length){setErrors(missing);setMessage(t.fix);return;}
  setState("sending");setMessage("");onEvent?.("lead_form_submitted",form.id);
  try{
   const r=await fetch("/api/consultant/leads",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({formId:form.id,lang,requestId:rid.current,sessionId,values}),signal:AbortSignal.timeout(20000)});
   const d=await r.json().catch(()=>({}));
   if(!r.ok){setState("edit");setErrors(d.fields||{});setMessage(d.error||form.failure.text||t.defaultFail);onEvent?.("lead_form_failed",form.id);return;}
   setResult(d);setState("done");onEvent?.("lead_form_success",form.id);
  }catch{setState("failed");setMessage(form.failure.text||t.defaultFail);onEvent?.("lead_form_failed",form.id);}
 }
 return <form className="hcc-card hcl" onSubmit={submit} noValidate>
  {intro?<p className="hcl-intro">{intro}</p>:<strong className="hcl-title">{form.label}</strong>}{form.description&&<p className="hcc-note">{form.description}</p>}
  {form.fields.map(f=>{const id=`hcl-${form.id}-${f.id}`,err=errors[f.id];
   return <label key={f.id} htmlFor={id} className={err?"is-err":""}><span>{f.label}{f.required&&<i aria-label={t.required}> *</i>}</span>
    {f.kind==="textarea"?<textarea id={id} rows={3} maxLength={1000} dir="auto" placeholder={f.placeholder} value={values[f.id]||""} onChange={set(f.id)}/>
    :f.kind==="select"?<select id={id} value={values[f.id]||""} onChange={set(f.id)} aria-invalid={Boolean(err)} required={f.required}><option value="">{f.placeholder||t.choose}</option>{f.options.map(o=><option key={o} value={o}>{o}</option>)}</select>
    :f.kind==="tel"?<div className="hcl-phone" dir="ltr"><span>+965</span><input id={id} inputMode="numeric" autoComplete="tel-national" maxLength={12} placeholder={f.placeholder} value={values[f.id]||""} onChange={set(f.id)} aria-invalid={Boolean(err)}/></div>
    :<input id={id} type={f.kind==="email"?"email":"text"} inputMode={f.kind==="civil"?"numeric":undefined} maxLength={f.kind==="civil"?12:120} autoComplete={f.kind==="email"?"email":f.role==="name"?"name":"off"} dir={f.kind==="email"||f.kind==="civil"?"ltr":"auto"} placeholder={f.placeholder} value={values[f.id]||""} onChange={set(f.id)} aria-invalid={Boolean(err)}/>}
    {err&&<small className="hcl-err">{err}</small>}</label>;})}
  <p className="hcc-fine">{t.consent}</p>
  {message&&<p className="hcc-err" role="alert">{state==="failed"&&<b>{form.failure.title||t.failTitle} </b>}{message}</p>}
  <button className="hcc-btn" disabled={state==="sending"}>{state==="sending"?t.sending:state==="failed"?t.retry:form.button}</button>
 </form>;
}

"use client";
import {useEffect,useRef,useState} from "react";
import {useAccount} from "./account";

/*
 Shown under any stc AI reply it could not answer (noAnswer). Two ways forward, right in the chat:
 - talk to a customer representative (call 102 or WhatsApp; the CRM live-agent handoff is not connected yet), or
 - create a ticket: name, contact number and the query. The query is pre-drafted from the conversation
   (server: lib/support-draft.js) and stays editable; a signed-in customer's name and number are filled in.
 Submitting creates a support ticket (/api/support), which is the lead for the support team.
*/
const T={
 en:{title:"Create a ticket",sub:"Your request will be saved for the support team to review.",rep:"Talk to a customer representative",call:"Call 102",wa:"WhatsApp",name:"Full name",mobile:"Contact number",query:"Your query",drafted:"Drafted by stc AI from your chat. Edit it if needed.",signed:"Signed in: we filled in your details.",submit:"Submit ticket",saving:"Creating ticket…",privacy:"Your details are only used to handle this request.",done:"Ticket created",doneText:"Your request has been saved. Keep this reference to check its status in this browser. Response time has not been confirmed.",number:"Your ticket number",again:"Start a new conversation",errName:"Enter your full name.",errMobile:"Enter a valid contact number (8–15 digits).",errQuery:"Tell us your query (at least 3 characters).",fail:"We couldn't create your ticket. Please try again.",noConfirm:"The server did not confirm a ticket."},
 ar:{title:"إنشاء تذكرة",sub:"سيتم حفظ طلبك لمراجعته من فريق الدعم.",rep:"تحدث مع ممثل خدمة العملاء",call:"اتصل 102",wa:"واتساب",name:"الاسم الكامل",mobile:"رقم التواصل",query:"استفسارك",drafted:"صاغه stc AI من محادثتك. يمكنك تعديله.",signed:"أنت مسجل الدخول: عبأنا بياناتك.",submit:"إرسال التذكرة",saving:"جارٍ إنشاء التذكرة…",privacy:"تُستخدم بياناتك لمتابعة هذا الطلب فقط.",done:"تم إنشاء التذكرة",doneText:"تم حفظ طلبك. احتفظ بالمرجع لتتبع حالته في هذا المتصفح. لم يتم تأكيد وقت الاستجابة.",number:"رقم التذكرة",again:"بدء محادثة جديدة",errName:"أدخل اسمك الكامل.",errMobile:"أدخل رقم تواصل صحيح (8–15 رقماً).",errQuery:"اكتب استفسارك (3 أحرف على الأقل).",fail:"تعذر إنشاء التذكرة. حاول مرة أخرى.",noConfirm:"لم يؤكد الخادم إنشاء التذكرة."}
};
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,section_id:"ak-chat",journey_name:"ai_support_lead",...detail}}));}catch{}};
const fallbackDraft=(query,ar)=>query?(ar?`سألت stc AI: "${query}"\nيرجى التواصل معي بالإجابة الصحيحة وأفضل العروض المناسبة لي.`:`I asked stc AI: "${query}"\nPlease get back to me with the correct answer and the best offers that suit me.`):"";

export default function AkSupport({query,draft,history=[],lang="en",onContinue}){
 const ar=lang==="ar",t=T[ar?"ar":"en"],me=useAccount();
 const [form,setForm]=useState({name:"",mobile:"",query:draft||fallbackDraft(query,ar)});
 const [errors,setErrors]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(""),[ticket,setTicket]=useState(null);
 const requestId=useRef(null),submitting=useRef(false),filled=useRef(false),id=useRef(Math.random().toString(36).slice(2,8)).current;
 useEffect(()=>{track("assistant_unresolved_lead_shown");},[]);
 // Signed-in customer: fill name and number once (still editable).
 useEffect(()=>{if(!me||filled.current)return;filled.current=true;
  setForm(f=>({...f,name:f.name||me.name||"",mobile:f.mobile||(me.mobile?`+965 ${me.mobile}`:"")}));},[me]);
 const update=key=>event=>{const v=event.target.value;setForm(f=>({...f,[key]:v}));if(errors[key])setErrors(e=>({...e,[key]:""}));};
 const check=()=>{const e={},digits=form.mobile.replace(/[\s()-]/g,"");
  if(form.name.trim().length<2)e.name=t.errName;
  if(!/^\+?\d{8,15}$/.test(digits))e.mobile=t.errMobile;
  if(form.query.trim().length<3)e.query=t.errQuery;
  setErrors(e);return Object.keys(e);};
 async function submit(event){
  event.preventDefault();event.stopPropagation();if(submitting.current)return;
  const bad=check();if(bad.length){track("assistant_unresolved_lead_invalid",{fields:bad});return;}
  submitting.current=true;setBusy(true);setError("");requestId.current ||= crypto.randomUUID();
  try{
   const response=await fetch("/api/support",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:form.name.trim(),mobile:form.mobile.replace(/[\s()-]/g,""),query:form.query.trim(),
    comments:`Lead from stc AI (unanswered question). Original question: ${String(query||"").slice(0,400)}${me?" · Signed-in customer":""}`,
    history:history.slice(-10).map(item=>({role:item.role,text:item.text})),requestId:requestId.current})});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.error||t.fail);if(!data.ticket?.id)throw new Error(t.noConfirm);
   setTicket(data.ticket);track("assistant_ticket_created",{ticket_id:data.ticket.id,from:"unresolved",signed_in:!!me,draft_edited:form.query.trim()!==(draft||"").trim()});
  }catch(err){setError(err.message||t.fail);track("assistant_ticket_failed",{from:"unresolved"});}
  finally{submitting.current=false;setBusy(false);}
 }
 if(ticket)return <div className="ak-ticket-success" role="status"><span>✓</span><small>{t.done}</small><h3>{t.done}</h3><div><small>{t.number}</small><strong>{ticket.id}</strong><b>{ticket.status}</b></div><p>{t.doneText}</p><small>{ticket.createdAtKuwait}</small>{onContinue&&<button type="button" className="ak-secondary" onClick={onContinue}>{t.again}</button>}</div>;
 const field=(key,label,input)=><label htmlFor={`aks-${id}-${key}`}>{label} *{input}{errors[key]&&<small className="ak-error" id={`aks-${id}-${key}-err`}>{errors[key]}</small>}</label>;
 const aria=key=>({id:`aks-${id}-${key}`,"aria-invalid":!!errors[key]||undefined,"aria-describedby":errors[key]?`aks-${id}-${key}-err`:undefined});
 return <div className="ak-lead">
  <div className="ak-lead-rep"><strong>{t.rep}</strong><div><a href="tel:102" onClick={()=>track("assistant_representative",{via:"call"})}>☎ {t.call}</a><a href="https://wa.me/96550055102" target="_blank" rel="noopener noreferrer" onClick={()=>track("assistant_representative",{via:"whatsapp"})}>{t.wa}</a></div></div>
  <form className="ak-support-form" onSubmit={submit} noValidate>
   <header><span>stc AI / {ar?"الدعم":"SUPPORT"}</span><h3>{t.title}</h3><p>{t.sub}</p>{me&&<p className="ak-lead-signed">✓ {t.signed}</p>}</header>
   <div className="ak-form-row">
    {field("name",t.name,<input {...aria("name")} maxLength={100} autoComplete="name" value={form.name} onChange={update("name")}/>)}
    {field("mobile",t.mobile,<input {...aria("mobile")} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="+965" dir="ltr" value={form.mobile} onChange={update("mobile")}/>)}
   </div>
   {field("query",t.query,<><textarea {...aria("query")} rows={4} maxLength={2000} value={form.query} onChange={update("query")}/><small className="ak-lead-hint">✎ {t.drafted}</small></>)}
   {error&&<p role="alert" className="ak-error">{error}</p>}
   <div className="ak-actions"><button className="ak-primary" type="submit" disabled={busy}>{busy?t.saving:t.submit}</button></div>
   <small className="ak-lead-hint">{t.privacy}</small>
  </form>
 </div>;
}

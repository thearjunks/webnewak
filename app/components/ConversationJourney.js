"use client";
import {useState} from "react";
import {OrderTracking} from "./checkout/Checkout";
import "./checkout/checkout.css";

export function TicketTracking({lang="en",initial=""}){
 const ar=lang==="ar",[reference,setReference]=useState(initial),[ticket,setTicket]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 async function track(event){event.preventDefault();if(busy)return;setBusy(true);setError("");setTicket(null);
  try{const response=await fetch("/api/support/track",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reference}),signal:AbortSignal.timeout(10000)});const data=await response.json();if(!response.ok)throw new Error();setTicket(data.ticket);}
  catch{setError(ar?"تعذر العثور على إيصالك في هذا المتصفح. راجع المرجع أو تواصل مع الدعم.":"Your receipt could not be found in this browser. Check the reference or contact support.");}finally{setBusy(false);}
 }
 return <form className="ak-journey-ticket" onSubmit={track}><label>{ar?"مرجع تذكرة الدعم":"Support ticket reference"}<input value={reference} onChange={e=>setReference(e.target.value)} maxLength={32} placeholder="AK-2026-000001" required dir="ltr" autoComplete="off"/></label><button className="ak-secondary" disabled={busy}>{ar?"تتبع التذكرة":"Track ticket"}</button>{error&&<p role="alert">{error}</p>}{ticket&&<dl aria-live="polite"><dt>{ticket.id}</dt><dd>{ticket.status}</dd><dt>{ar?"آخر تحديث":"Last updated"}</dt><dd>{new Intl.DateTimeFormat(ar?"ar-KW":"en-GB",{timeZone:"Asia/Kuwait",dateStyle:"medium",timeStyle:"short"}).format(new Date(ticket.updatedAt))}</dd></dl>}</form>;
}
export default function ConversationJourney({message,session,lang="en"}){
 const ar=lang==="ar",conversation=message.conversation;
 if(!conversation||message.contractVersion!==1)return null;
 const active=message.id===session.messages.filter(m=>m.role==="assistant").at(-1)?.id;
 const disabled=!active||session.busy||session.expired;
 const act=action=>session.send(action.label,{type:action.type,...(action.productId?{productId:action.productId}:{}),...(action.domain?{domain:action.domain}:{})});
 // The step card (Preferences / Options / Selection, Continue / Change selection) was removed on request:
 // choosing a plan now goes straight to the order flow ("Get this plan"). Only resume and tracking tools remain.
 const resume=conversation.pausedDomains?.length>0,tool=message.uiComponent==="ticket_tracking"||message.uiComponent==="order_tracking";
 if(!resume&&!tool)return null;
 return <section className="ak-journey is-minimal" aria-label={ar?"رحلتك":"Your journey"}>
  {false&&conversation.domain&&<><div className="ak-journey-heading"><strong>{conversation.label}</strong><span>{({discover:ar?"تفضيلاتك":"Your preferences",recommend:ar?"الخيارات":"Options",selected:ar?"اختيارك":"Your selection",blocked:ar?"يلزم التحقق":"Verification needed"})[conversation.step]}</span></div>
   <ol className="ak-journey-progress" aria-label={ar?"تقدم الاختيار":"Selection progress"}>{[ar?"التفضيلات":"Preferences",ar?"الخيارات":"Options",ar?"الاختيار":"Selection"].map((label,i)=><li key={label} aria-current={i===({discover:0,recommend:1,selected:2,blocked:2})[conversation.step]?"step":undefined}>{label}</li>)}</ol>
   {Object.keys(conversation.preferences||{}).length>0&&<ul className="ak-journey-preferences">{Object.entries(conversation.preferences).filter(([key])=>key!=="modelId").map(([key,value])=><li key={key}>{({dataGb:ar?"جيجابايت":"GB",budget:ar?"الميزانية KD":"Budget KD",priority:ar?"الأولوية":"Priority",usage:ar?"الاستخدام":"Usage",destination:ar?"الوجهة":"Destination",days:ar?"الأيام":"Days",sim:ar?"الشريحة":"SIM"})[key]||key}: {value===null?(ar?"أي ميزانية":"Any budget"):Array.isArray(value)?value.map(v=>v.name).join(", "):String(value)}</li>)}</ul>}
  </>}
  {false&&message.sources?.some(s=>s.match==="below_requested_data")&&<p className="ak-journey-notice">{ar?"خيارات أقل من البيانات المطلوبة:":"Below your requested data:"} {message.sources.filter(s=>s.match==="below_requested_data").map(s=>s.title).join(", ")}</p>}
  {false&&conversation.domain&&<p className="ak-journey-notice">{message.evidence?.notice}</p>}
  {false&&message.actions?.length>0&&<div className="ak-followups">{message.actions.filter(a=>!a.productId||message.layout!=="plans").map((a,i)=><button key={`${a.type}-${i}`} type="button" disabled={disabled} onClick={()=>act(a)}>{a.label}</button>)}</div>}
  {conversation.pausedDomains?.length>0&&<div className="ak-followups" aria-label={ar?"متابعة رحلة سابقة":"Resume an earlier journey"}>{conversation.pausedDomains.map(d=><button key={d.id} type="button" disabled={disabled} onClick={()=>act({type:"resume",domain:d.id,label:ar?`متابعة ${d.label}`:`Resume ${d.label}`})}>{ar?"متابعة":"Resume"} {d.label}</button>)}</div>}
  {message.uiComponent==="ticket_tracking"&&<TicketTracking lang={lang} initial={message.ticketReference||""}/>}
  {message.uiComponent==="order_tracking"&&<OrderTracking/>}
  {false&&message.at&&<time className="ak-journey-time" dateTime={message.at}>{new Intl.DateTimeFormat(ar?"ar-KW":"en-GB",{timeZone:"Asia/Kuwait",hour:"2-digit",minute:"2-digit"}).format(new Date(message.at))}</time>}
 </section>;
}

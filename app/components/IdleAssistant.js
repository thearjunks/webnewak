"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {emitChatEvent} from "../lib/chat-analytics";
import "./idle-assistant.css";

const IDLE_MS=60000,SNOOZE="stc-ai-idle-dismissed";
const topics=[
 ["Best plans","أفضل الباقات","Help me choose a plan","ساعدني في اختيار باقة","SIM_card_d3c550ea30.svg"],
 ["Trending devices","أحدث الأجهزة","Show me devices","عرض الأجهزة","device_6b973a389c.png"],
 ["Pay / recharge","دفع / شحن","How can I recharge or pay a bill?","كيف أشحن أو أدفع فاتورتي؟","Pay_bills_14c051c56e.svg"],
 ["Roaming","التجوال","I need roaming","أحتاج باقة تجوال","Roaming_Global_light_ab8ade6fd8.svg"],
 ["Home internet","إنترنت المنزل","I need home internet","أحتاج إنترنت للمنزل","Internet_icon_dfc4a4b5c4.svg"],
 ["Gift cards","بطاقات الهدايا","Show all vouchers","عرض جميع القسائم","sim_62c97d5c0d.svg"],
];
export default function IdleAssistant({lang="en",greeting,onOpenChat,onAsk,launcherRef}){
 const ar=lang==="ar",[open,setOpen]=useState(false),[more,setMore]=useState(false),[text,setText]=useState(""),[idle,setIdle]=useState(false);
 const root=useRef(null),button=useRef(null),lastActivity=useRef(Date.now()),offered=useRef(false);
 const dismiss=useCallback(()=>{setOpen(false);setIdle(false);offered.current=true;try{sessionStorage.setItem(SNOOZE,String(Date.now()));}catch{}emitChatEvent("chatbot_idle_dismissed",{language:lang});},[lang]);
 useEffect(()=>{
  const activity=()=>{lastActivity.current=Date.now();};
  for(const event of ["pointerdown","keydown","scroll","touchstart"])window.addEventListener(event,activity,{passive:true});
  const timer=setInterval(()=>{
   let snoozed=false;try{snoozed=Date.now()-Number(sessionStorage.getItem(SNOOZE)||0)<30*60*1000;}catch{}
   if(offered.current||snoozed||document.hidden||Date.now()-lastActivity.current<IDLE_MS||document.querySelector('[role="dialog"],.ak-chat')||/input|textarea|select/i.test(document.activeElement?.tagName||"")||/\/(?:pay|cart|estore\/cart)(?:\/|$)/.test(location.pathname))return;
   offered.current=true;setIdle(true);setOpen(true);emitChatEvent("chatbot_idle_prompt",{language:lang});
  },1000);
  return()=>{clearInterval(timer);for(const event of ["pointerdown","keydown","scroll","touchstart"])window.removeEventListener(event,activity);};
 },[lang]);
 useEffect(()=>{if(!open)return;const outside=event=>{if(!root.current?.contains(event.target))dismiss();};const escape=event=>{if(event.key==="Escape"){dismiss();button.current?.focus();}};document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};},[open,dismiss]);
 const ask=query=>{setOpen(false);setText("");onAsk(query);};
 return <aside className="stc-idle-assistant" ref={root} dir={ar?"rtl":"ltr"} aria-label={ar?"مساعدة stc AI":"stc AI help"}>
  {open&&<section id="stc-idle-panel" className="stc-idle-panel" aria-label={ar?"كيف أساعدك؟":"How can I help?"}>
   <div className="stc-idle-grip" aria-hidden="true"/>
   <header><img src="/cdn/images/stc_White_logo_f752894364.svg" alt="stc" width="42" height="24"/><span>AI</span><button type="button" className="stc-idle-close" onClick={dismiss} aria-label={ar?"إغلاق الاقتراحات":"Close suggestions"}>×</button></header>
   <div className="stc-idle-intro"><div><span className="stc-idle-eyebrow">{ar?"مساعدك من stc":"your stc AI assistant"}</span><h2>{greeting?.split(/[!.؟]/u)[0]||(ar?"مرحباً بك":"Welcome to stc")}</h2><span className="stc-idle-intro-question">{ar?"كيف يمكنني مساعدتك اليوم؟":"How may I help you today?"}</span></div><div className="stc-idle-avatar"><img src="/akbot/head.webp" alt="" width="76" height="76"/></div></div>
   <p>{ar?"يسعدني مساعدتك في اختيار باقة أو جهاز أو خدمة.":"I'll help you find the right plan, device or service."}</p>
   <div className="stc-idle-options">{topics.slice(0,more?6:4).map(([en,arabic,q,aq,icon])=><button type="button" key={en} onClick={()=>ask(ar?aq:q)}><img src={`/cdn/images/${icon}`} alt="" width="20" height="20"/><span>{ar?arabic:en}</span><span aria-hidden="true">›</span></button>)}</div>
   <button type="button" className="stc-idle-more" onClick={()=>setMore(value=>!value)}>{more?(ar?"خيارات أقل":"Show fewer options"):(ar?"المزيد من الخيارات":"Show more options")}<span aria-hidden="true">›</span></button>
   <form onSubmit={event=>{event.preventDefault();event.stopPropagation();if(text.trim())ask(text.trim());}}><label className="stc-idle-sr" htmlFor="stc-idle-question">{ar?"اسأل stc AI":"Ask stc AI"}</label><input id="stc-idle-question" value={text} onChange={e=>setText(e.target.value)} maxLength={500} placeholder={ar?"أو اكتب سؤالك هنا…":"Or type your question here…"}/><button type="submit" disabled={!text.trim()} aria-label={ar?"إرسال":"Send question"}><span aria-hidden="true">{ar?"←":"→"}</span></button></form>
   <div className="stc-idle-footer"><button type="button" className="stc-idle-dismiss" onClick={onOpenChat}>{ar?"فتح المحادثة":"Open full chat"}</button><button type="button" className="stc-idle-dismiss" onClick={dismiss}>{ar?"ليس الآن":"Not right now"}</button></div>
  </section>}
  <button type="button" ref={node=>{button.current=node;if(launcherRef)launcherRef.current=node;}} className={`stc-idle-launcher ${idle?"is-idle":""}`} aria-label={ar?"فتح مساعد stc AI":"Open stc AI help"} onClick={()=>{setIdle(false);setOpen(false);emitChatEvent("chatbot_open",{language:lang,step:"launcher"});onOpenChat?.();}}><span className="stc-idle-orb"><img src="/akbot/head.webp" alt="" width="46" height="46"/></span><span className="stc-idle-launcher-copy"><strong>{ar?"اسأل stc AI":"Ask stc AI"}</strong><small>{ar?"نختارها معك":"Find your fit"}</small></span><span className="stc-idle-pulse" aria-hidden="true"/></button>
 </aside>;
}

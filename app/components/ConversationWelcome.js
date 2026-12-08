"use client";
import {useState} from "react";
/* Welcome screen inside the open chat. Same design as the small "How may I help you today?" panel (IdleAssistant):
   eyebrow, greeting, question, AK avatar, two-column options with chevrons and "Show more options". */
const choices=[
 ["Best plans","أفضل الباقات","Help me choose a plan","ساعدني في اختيار باقة","SIM_card_d3c550ea30.svg",true],
 ["Trending devices","أحدث الأجهزة","Show me devices","عرض الأجهزة","device_6b973a389c.png"],
 ["Pay / recharge","دفع / شحن","How can I recharge or pay a bill?","كيف أشحن أو أدفع فاتورتي؟","Pay_bills_14c051c56e.svg"],
 ["Roaming","التجوال","I need a roaming package","أحتاج باقة تجوال","Roaming_Global_light_ab8ade6fd8.svg"],
 ["Postpaid plans","باقات آجل الدفع","Explore postpaid plans","عرض باقات آجل الدفع","sim_62c97d5c0d.svg",true],
 ["Prepaid plans","باقات مسبقة الدفع","I want a prepaid line","أريد خط مسبق الدفع","SIM_card_d3c550ea30.svg",true],
 ["Home internet","إنترنت المنزل","I need home internet","أحتاج إنترنت للمنزل","Internet_icon_dfc4a4b5c4.svg"],
 ["Get support","تواصل مع الدعم","Speak to a person","أريد التحدث مع موظف","Pay_bills_14c051c56e.svg"],
];
export default function ConversationWelcome({greeting,lang="en",onChoose}){
 const ar=lang==="ar",[more,setMore]=useState(false);
 const welcome=String(greeting||"").split(/[!.؟]/u)[0]||(ar?"مرحباً بك":"Welcome to stc");
 return <div className="stc-cw" dir={ar?"rtl":"ltr"}>
  <div className="stc-cw-intro"><div><span className="stc-cw-eyebrow">{ar?"مساعدك من stc":"your stc AI assistant"}</span><h2>{welcome}</h2><span className="stc-cw-question">{ar?"كيف يمكنني مساعدتك اليوم؟":"How may I help you today?"}</span></div>
   <div className="stc-cw-avatar"><img src="/akbot/head.webp" alt="" width="76" height="76"/></div></div>
  <p className="stc-cw-lead">{ar?"يسعدني مساعدتك في اختيار باقة أو جهاز أو خدمة.":"I'll help you find the right plan, device or service."}</p>
  <div className="stc-cw-options">{choices.slice(0,more?choices.length:4).map(([en,arabic,q,aq,icon,tint])=><button type="button" key={en} onClick={()=>onChoose(ar?aq:q)}><img className={tint?"is-tint":""} src={`/cdn/images/${icon}`} alt="" width="22" height="22"/><span>{ar?arabic:en}</span><span aria-hidden="true">›</span></button>)}</div>
  <button type="button" className="stc-cw-more" aria-expanded={more} onClick={()=>setMore(v=>!v)}>{more?(ar?"خيارات أقل":"Show fewer options"):(ar?"المزيد من الخيارات":"Show more options")}<span aria-hidden="true">›</span></button>
 </div>;
}

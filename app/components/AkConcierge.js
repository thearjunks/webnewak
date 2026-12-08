"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {ALL,goTo,runAction} from "./AkLauncher";

/*
 stc AI concierge: exactly 60 seconds after the last click, tap, key press or scroll, the 3D stc AI character
 walks in (real walk cycle) to the right of centre, turns to the visitor, waves and greets them (on screen and out
 loud), then presents a conversation board beside him with recommendations for the part of the page they're on,
 a question box, voice and the full chat. Happens after every refresh, and again after another idle minute.
 Brand: purple #4f008c, coral #ff375e, white. Never steals focus; Esc, "Not now" or a click outside dismisses it.
*/
const IDLE_MS=60000; // exactly one minute with no click, tap, key press or scroll (every page load)
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,section_id:"ak-concierge",journey_name:"ai_concierge",...detail}}));}catch{}};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const T=id=>ALL.find(t=>t.id===id);

/* What the visitor is looking at → what to suggest first */
const CONTEXT=[
 {id:"akh-plans",about:"plans",line:"Comparing plans? I can match one to how much data you really use.",picks:["plans","customize","new-line"]},
 {id:"akh-customize",about:"your plan",line:"Building your own plan? I can help you pick the length, add-ons and number.",picks:["customize","plans","new-line"]},
 {id:"akh-devices",about:"phones",line:"Eyeing a new phone? I can compare models and show the monthly price with your plan.",picks:["devices","zeed","own"]},
 {id:"akh-own",about:"trade-in",line:"Thinking about trade-in or zeed? I can explain both in a minute.",picks:["own","zeed","devices"]},
 {id:"akh-roaming",about:"roaming",line:"Travelling soon? Tell me the country and I’ll find the right bundle.",picks:["roaming","esim","plans"]},
 {id:"akh-vouchers",about:"gift cards",line:"Looking for a gift card? I can find the brand and value you need.",picks:["vouchers","offers","app"]},
 {id:"akh-internet",about:"home internet",line:"Need faster internet at home? Two quick questions and I’ll point you to the best fit.",picks:["internet","plans","stores"]},
 {id:"akh-assist",about:"payments",line:"Paying a bill or recharging? I can take you straight there, no login needed.",picks:["pay","topup","track"]},
 {id:"akh-offers",about:"offers",line:"Browsing offers? I can show you the ones that fit your line.",picks:["offers","devices","plans"]},
 {id:"akh-more",about:"stc services",line:"Want to see everything stc can do for you? I can give you a quick tour.",picks:["more","app","new-line"]},
];
const DEFAULT_PICKS=["plans","devices","pay","roaming","vouchers","new-line"];
const OPENERS={
 morning:["Good morning!","Morning!","Sabah al khair!"],
 afternoon:["Good afternoon!","Hi there!","Hello!"],
 evening:["Good evening!","Hi there!","Masa al khair!"],
};
const INVITES=[
 "Looking for something in particular? I can help you explore, find the right service, or answer any question.",
 "Need a hand? I can find the right plan, phone or service for you in a few taps.",
 "Not sure where to start? Tell me what you need and I’ll take you there.",
 "I’m here if you need me. Ask me anything about stc, or pick one of these to start.",
];
function partOfDay(){const h=Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuwait",hour:"2-digit",hourCycle:"h23"}).format(new Date()));return h<12?"morning":h<17?"afternoon":"evening";}
function inView(){
 let best=null,area=0;
 for(const c of CONTEXT){const el=document.getElementById(c.id);if(!el||!el.getClientRects().length)continue;const r=el.getBoundingClientRect();const v=Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0));if(v>area&&v>innerHeight*.25){area=v;best=c;}}
 return best;
}
function compose(name){
 const ctx=inView(),day=partOfDay();
 let last="";try{last=sessionStorage.getItem("akc-last")||"";}catch{}
 const hi=pick(OPENERS[day]),opener=name?`${hi.replace(/!$/,"")}, ${name}! I’m stc AI.`:`${hi} I’m stc AI.`;
 let line=ctx?ctx.line:pick(INVITES.filter(x=>x!==last));
 try{sessionStorage.setItem("akc-last",line);}catch{}
 const picks=[...new Set([...(ctx?.picks||[]),...DEFAULT_PICKS])].slice(0,6).map(T).filter(Boolean);
 return {ctx,opener,line,picks};
}

export default function AkConcierge({enabled=true,name="",voice,onAsk,onOpenChat,blocked=false}){
 const [phase,setPhase]=useState("off"); // off → enter (walking) → greet → board → exit (walking out)
 const [msg,setMsg]=useState(null),[typed,setTyped]=useState(0),[text,setText]=useState("");
 const greeted=useRef(false),timers=useRef([]),phaseRef=useRef("off"),host=useRef(null),live=useRef({mood:"idle",expression:"happy"}),stopScene=useRef(null),afterGone=useRef(null);phaseRef.current=phase;
 const later=(fn,ms)=>{const t=setTimeout(fn,ms);timers.current.push(t);return t;};
 const clear=()=>{timers.current.forEach(clearTimeout);timers.current=[];};
 const reduce=typeof window!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
 const gesture=name=>{live.current={...live.current,gesture:{name,at:performance.now()}};};
 const finish=useCallback(()=>{stopScene.current?.();stopScene.current=null;setPhase("off");setMsg(null);document.documentElement.classList.remove("akc-on");const a=afterGone.current;afterGone.current=null;a?.();},[]);

 const arrive=useCallback(m=>{
  if(greeted.current||phaseRef.current!=="enter")return;greeted.current=true;
  setPhase("greet");gesture("greet");
  const spoken=`${m.opener} ${m.line}`.replace(/\bstc AI\b/g,"S T C A I").replace(/\bstc\b/g,"S T C");
  const talking=voice?.announce?.(spoken,{},()=>{live.current={...live.current,mood:"idle"};});
  if(talking)later(()=>{live.current={...live.current,mood:"speaking"};},700);
  later(()=>{setPhase("board");live.current={...live.current,mood:"idle"};gesture("present");},reduce?600:3000);
 },[voice,reduce]);

 const show=useCallback(trigger=>{
  if(phaseRef.current!=="off")return;
  const m=compose(name);setMsg(m);setTyped(0);setText("");greeted.current=false;
  document.documentElement.classList.add("akc-on");
  track("concierge_shown",{trigger,context:m.ctx?.about||"page"});
  live.current={mood:"idle",expression:"happy",stage:{phase:"enter",targetFrac:innerWidth<901?0:.36,onArrive:()=>arrive(m),onGone:finish}};
  setPhase("enter");
 },[name,arrive,finish]);

 // mount the 3D stage while the concierge is on
 useEffect(()=>{
  if(phase!=="enter"||stopScene.current||!host.current)return;let dead=false;
  import("./stcai-scene").then(({mountStcAI})=>{if(dead||!host.current)return;const r=host.current.getBoundingClientRect();
   try{stopScene.current=mountStcAI(host.current,live,{width:r.width,height:r.height,frame:"stage"});}catch{arrive(msg);}})
   .catch(()=>arrive(msg));
  // never get stuck: if the scene can't load, greet anyway
  later(()=>arrive(msg),20000);
  return()=>{dead=true;};
 },[phase]);

 const hide=useCallback((reason="dismiss",after)=>{
  if(phaseRef.current==="off"||phaseRef.current==="exit")return;
  clear();try{window.speechSynthesis?.cancel();}catch{}
  track("concierge_closed",{reason});afterGone.current=after||null;
  live.current={...live.current,mood:"idle",stage:{...live.current.stage,phase:"exit"}};
  gesture(reason==="dismiss"||reason==="close"||reason==="escape"||reason==="outside"?"bye":"nod");
  setPhase("exit");
  later(finish,reduce?200:4500); // safety: the scene reports when he has walked off
 },[reduce,finish]);

 // exactly 60 seconds after the last click, tap, key press or scroll (mouse movement alone doesn't count)
 useEffect(()=>{
  if(!enabled)return;document.documentElement.dataset.akc="1"; // the launcher's own idle prompts step aside
  let timer=0;
  const busy=()=>blocked||document.hidden||!!document.querySelector(".ak-chat,.akb-pop,dialog[open]")||/^(input|textarea|select)$/i.test(document.activeElement?.tagName||"");
  const arm=(ms=IDLE_MS)=>{clearTimeout(timer);timer=setTimeout(()=>{if(phaseRef.current!=="off")return;if(busy()){arm(5000);return;}show("idle");},ms);};
  const active=()=>{if(phaseRef.current==="off")arm();};
  const evs=["pointerdown","keydown","scroll","wheel","touchstart"];evs.forEach(e=>addEventListener(e,active,{passive:true,capture:true}));
  arm();
  const demo=()=>show("demo");window.addEventListener("akc-show",demo);const re=()=>arm();window.addEventListener("akc-rearm",re);
  if(location.hash==="#ai-concierge")setTimeout(()=>show("hash"),900);
  return()=>{clearTimeout(timer);delete document.documentElement.dataset.akc;evs.forEach(e=>removeEventListener(e,active,{capture:true}));window.removeEventListener("akc-show",demo);window.removeEventListener("akc-rearm",re);};
 },[enabled,blocked,show]);
 // after he leaves, the minute starts again
 useEffect(()=>{if(phase==="off"&&enabled)window.dispatchEvent(new Event("akc-rearm"));},[phase,enabled]);
 useEffect(()=>{if(phase==="off")return;const k=e=>{if(e.key==="Escape")hide("escape");};addEventListener("keydown",k);return()=>removeEventListener("keydown",k);},[phase,hide]);
 useEffect(()=>()=>{clear();stopScene.current?.();document.documentElement.classList.remove("akc-on");},[]);
 // type the speech bubble word by word
 useEffect(()=>{if(!msg||phase==="off"||phase==="enter")return;const words=`${msg.opener} ${msg.line}`.split(" ").length;if(typed>=words)return;const t=setTimeout(()=>setTyped(n=>n+1),reduce?0:80);return()=>clearTimeout(t);},[msg,phase,typed,reduce]);

 if(phase==="off"||!msg)return null;
 const words=`${msg.opener} ${msg.line}`.split(" ");
 const act=topic=>{track("concierge_action",{target:topic.id});
  hide("action",()=>{if(topic.chat){onOpenChat?.();return;}if(topic.service)runAction(topic);else goTo(topic);});};
 const ask=e=>{e.preventDefault();const q=text.trim();if(!q)return;track("concierge_question");hide("question",()=>onAsk?.(q));};
 const talk=()=>{track("concierge_voice");hide("voice",()=>{onOpenChat?.();setTimeout(()=>voice?.mic?.(),400);});};
 return <div className={`akc is-${phase}`} role="dialog" aria-modal="false" aria-labelledby="akc-say" onKeyDown={e=>e.stopPropagation()}>
  <button type="button" className="akc-scrim" aria-label="Close stc AI" tabIndex={-1} onClick={()=>hide("outside")}/>
  <div className="akc-scene" ref={host} aria-hidden="true"/>
  <div className={`akc-say ${phase==="greet"||phase==="board"?"is-on":""}`} id="akc-say" aria-live="polite">
   <p>{words.map((w,i)=><span key={i} className={i<typed?"is-in":""}>{w} </span>)}{typed<words.length&&<i className="akc-caret"/>}</p>
   <span className="akc-sr">{words.join(" ")}</span>
  </div>
  <section className={`akc-board ${phase==="board"?"is-on":""}`} aria-label="How stc AI can help">
   <header><span className="akc-live"><i/>stc AI</span><h2>{msg.ctx?`Help with ${msg.ctx.about}`:"How can I help?"}</h2><button type="button" className="akc-x" onClick={()=>hide("close")} aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
   <p className="akc-greet" aria-hidden="true">{msg.line}</p><p className="akc-sub">Recommended for you</p>
   <div className="akc-picks">{msg.picks.map((t,i)=><button type="button" key={t.id} onClick={()=>act(t)} style={{"--i":i}}><strong>{t.title}</strong><small>{t.sub}</small><span aria-hidden="true">→</span></button>)}</div>
   <form className="akc-ask" onSubmit={ask}>
    <input value={text} onChange={e=>setText(e.target.value)} maxLength={300} placeholder="Ask me anything about stc…" aria-label="Ask stc AI"/>
    <button type="submit" className="akc-send" disabled={!text.trim()} aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
   </form>
   <footer><button type="button" className="akc-link" onClick={()=>hide("chat",()=>onOpenChat?.())}>Open full chat</button><button type="button" className="akc-link is-muted" onClick={()=>hide("dismiss")}>Not now</button></footer>
  </section>
 </div>;
}

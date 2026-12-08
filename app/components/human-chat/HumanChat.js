"use client";
import {useEffect,useRef,useState} from "react";
import ChatCheckout from "../ChatCheckout";
import {AccountSignIn,useAccount} from "../account";
import {emitChatEvent} from "../../lib/chat-analytics";
import {Widget,api} from "./Commerce";
import {apply,kd,next,offersFor,parseShop,resolvePurchase} from "./commerce-flow";
import {parsePay,fmtMobile} from "../AkPay";
import {T,greet,journeySummary,progressLines,FUNNEL_FOR_STEP,matchLeadForm,formForSources} from "./consultant-ui";
import LeadForm,{loadLeadForms} from "./LeadForm";
import "./human-chat.css";
import "./human-chat-refresh.css";
import "./consultant.css";

/*
 AK-home3: stc AI digital consultant.
 - Typed messages first go to the local journeys (device purchase, recharge / bill, order tracking: Commerce.js), then
   to /api/human-chat (planner + verified catalogue retrieval + consultant answer, lib/human-conversation.js).
 - Answers pick their own layout: product cards, comparison table, step list, support card or plain conversation.
 - English and Arabic (RTL); Arabic is detected from what the customer types and can be switched in the header.
 - Journey events go to analytics (no personal data) and to /api/consultant/event for the admin dashboard.
*/
const KEY="stc-home3-conversation";
const labels={sources:"Explore your options",found:"options",open:"View details",cash:"Cash price",plansFrom:"Plans from",viewDevice:"View device",viewPlan:"View plan",viewVoucher:"View offers",compare:"Compare",comparison:"Comparison",remove:"Remove",showMore:"Show more",showLess:"Show less",validity:"Validity",benefits:"Benefits"};
const stamp=()=>new Date().toISOString();

/* Plain agent-style text instead of tables / cards: the consultant "says" the comparison and the steps. */
function Comparison({c}){
 return <div className="hcx-say">{c.columns.map((col,ci)=><p key={col}><b>{col}</b>: {c.rows.map(r=>`${r.label} ${r.values[ci]}`).join(" · ")}.</p>)}</div>;
}
function AgentFacts({sources,lang,onBuy}){
 const ar=lang==="ar";
 return <div className="hcx-say">{sources.slice(0,6).map(s=>{const d=s.details||{};
  const facts=[d.price,d.data&&`${d.data} ${ar?"إنترنت":"data"}`,d.minutes&&`${d.minutes} ${ar?"دقيقة محلية":"local minutes"}`,d.sms&&`${d.sms} ${ar?"رسالة":"SMS"}`,d.validity,Array.isArray(d.storage)?d.storage.join(" / "):d.storage].filter(Boolean);
  return <p key={s.id}><b dir="auto">{s.title}</b>{facts.length?` — ${facts.join(", ")}`:""}. {s.kind==="plan"&&onBuy?<button className="hcx-inline" onClick={()=>onBuy(s)}>{ar?"اختر هذه الباقة":"Choose this plan"}</button>:<a className="hcx-inline" href={s.url}>{ar?"التفاصيل":"See details"}</a>}</p>;})}</div>;
}
function Steps({steps}){return <ol className="hcx-say hcx-say-steps">{steps.map((s,i)=><li key={i}>{s}</li>)}</ol>;}
function Stars({value,onChange,t}){
 return <div className="hcx-stars" role="radiogroup" aria-label={t.rate}>{[1,2,3,4,5].map(n=><button type="button" key={n} role="radio" aria-checked={value===n} aria-label={`${n} / 5`} className={value>=n?"is-on":""} onClick={()=>onChange(n)}>★</button>)}</div>;
}
/* End of conversation: check it's resolved, summarise, show what's pending, ask for a rating, offer the way back. */
function EndChat({t,summary,onContinue,onNew,onLeave,onRate,resume}){
 const [step,setStep]=useState("check"),[rating,setRating]=useState(0),[comment,setComment]=useState(""),[sent,setSent]=useState(""),[busy,setBusy]=useState(false);
 if(step==="check")return <section className="hcx-end" aria-label={t.endTitle}><strong>{t.endCheck}</strong><div className="hcx-row"><button className="hcc-btn" onClick={()=>setStep("summary")}>{t.endYes}</button><button className="hcc-ghost" onClick={onContinue}>{t.endNo}</button></div></section>;
 return <section className="hcx-end" aria-label={t.endTitle}>
  <div className="hcx-end-head"><span aria-hidden="true">✦</span><div><strong>{t.endThanks}</strong><small>{t.endLead}</small></div></div>
  <dl className="hcx-end-sum"><div><dt>{t.topics}</dt><dd>{summary.topics.length?summary.topics.join(" · "):"—"}</dd></div>
   {summary.selected&&<div><dt>{t.selected}</dt><dd>{summary.selected}</dd></div>}
   {summary.pending&&<div className="is-pending"><dt>{t.pending}</dt><dd>{summary.pending}</dd></div>}</dl>
  {summary.pending&&<button className="hcc-btn" onClick={resume}>{t.resumePurchase}</button>}
  {sent?<p className="hcx-thanks" role="status">{sent}</p>:<form onSubmit={async e=>{e.preventDefault();if(!rating)return;setBusy(true);setSent(await onRate(rating,comment));setBusy(false);}}>
   <label className="hcx-label">{t.rate}</label><Stars value={rating} onChange={setRating} t={t}/>
   <label className="hcx-label" htmlFor="hcx-comment">{t.comment}</label><textarea id="hcx-comment" maxLength={1000} rows={2} value={comment} onChange={e=>setComment(e.target.value)}/>
   <button className="hcc-btn" disabled={!rating||busy}>{t.sendFeedback}</button></form>}
  <div className="hcx-row"><button className="hcc-ghost" onClick={onContinue}>{t.keepChatting}</button><button className="hcc-ghost" onClick={onNew}>{t.newChat}</button><button className="hcc-ghost" onClick={onLeave}>{t.backToSite}</button></div>
  <p className="hcx-bye">{t.goodbye}</p>
 </section>;
}

export default function HumanChat(){
 const customer=useAccount();
 const [open,setOpen]=useState(false),[wide,setWide]=useState(false),[messages,setMessages]=useState([]),[input,setInput]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[save,setSave]=useState(false),[ready,setReady]=useState(false),[historyOpen,setHistoryOpen]=useState(false),[support,setSupport]=useState(false),[verify,setVerify]=useState(false),[speech,setSpeech]=useState(false),[listening,setListening]=useState(false),[voiceAvailable,setVoiceAvailable]=useState(false),[notice,setNotice]=useState(""),[journey,setJourney]=useState({}),[catalogue,setCatalogue]=useState([]),[lang,setLang]=useState("en"),[config,setConfig]=useState(null),[returning,setReturning]=useState(false),[ending,setEnding]=useState(false),[progress,setProgress]=useState(0),[now,setNow]=useState(null),[leadForms,setLeadForms]=useState([]),[agentWait,setAgentWait]=useState(false),[buying,setBuying]=useState(null);
 const logged=useRef(0),agentAfter=useRef(0),jref=useRef({}),devicesRef=useRef(null),payExpect=useRef(false),langRef=useRef("en");
 const session=useRef(""),lock=useRef(false),scroll=useRef(null),field=useRef(null),launcher=useRef(null),request=useRef(null),recognition=useRef(null),lastRequest=useRef(null),panel=useRef(null),activity=useRef(Date.now()),[expired,setExpired]=useState(false);
 const t=T[lang],ar=lang==="ar";
 const fun=(event,category="")=>{emitChatEvent(event,{journey:"home3_consultant",category,language:langRef.current});try{fetch("/api/consultant/event",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:session.current,event,category:String(category).slice(0,60)})}).catch(()=>{});}catch{}};
 const track=(event,detail={})=>emitChatEvent(event,{journey:"home3_consultant",language:langRef.current,...detail});
 function switchLang(next,why="manual"){if(next===langRef.current)return;langRef.current=next;setLang(next);if(why==="manual")fun("language_switched",next);}
 useEffect(()=>{
  session.current=crypto.randomUUID();setNow(new Date());setVoiceAvailable(Boolean(window.SpeechRecognition||window.webkitSpeechRecognition));
  const start=location.pathname.startsWith("/ar")?"ar":"en";langRef.current=start;setLang(start);
  try{const consent=localStorage.getItem(KEY+"-consent")==="yes";setSave(consent);const stored=JSON.parse((consent?localStorage:sessionStorage).getItem(KEY)||"null");
   if(stored?.messages&&Array.isArray(stored.messages)&&stored.messages.length){setMessages(stored.messages.slice(-500));session.current=stored.session||session.current;setReturning(true);logged.current=stored.messages.slice(-500).length;agentAfter.current=Number(stored.after)||0;if(stored.wait)setAgentWait(true);if(stored.lang==="ar"||stored.lang==="en"){langRef.current=stored.lang;setLang(stored.lang);}if(stored.journey){jref.current=stored.journey;setJourney(stored.journey);}}}catch{}
  fetch("/api/consultant/config").then(r=>r.ok?r.json():null).then(c=>c&&setConfig(c)).catch(()=>{});
  setReady(true);track("chat_widget_impression");const show=()=>setOpen(true);window.addEventListener("stc-ai-open-chat",show);
  return()=>{window.removeEventListener("stc-ai-open-chat",show);request.current?.abort();recognition.current?.abort();};
 },[]);// eslint-disable-line
 useEffect(()=>{if(!ready)return;try{const value=JSON.stringify({session:session.current,messages:messages.slice(-500),journey,lang,after:agentAfter.current,wait:agentWait});sessionStorage.setItem(KEY,value);if(save)localStorage.setItem(KEY,value);else localStorage.removeItem(KEY);localStorage.setItem(KEY+"-consent",save?"yes":"no");}catch{}},[messages,save,ready,journey,lang,agentWait]);
 useEffect(()=>{if(open&&scroll.current)scroll.current.scrollTop=messages.length?scroll.current.scrollHeight:0;if(open){loadDevices();fun("consultant_opened");if(!messages.length)fun("greeting_displayed",langRef.current);}},[open]);// eslint-disable-line
 useEffect(()=>{if(!open||!messages.length||messages.at(-1).role!=="assistant")return;const node=scroll.current?.querySelector(".hc-message:last-of-type");if(node&&scroll.current)scroll.current.scrollTo({top:node.offsetTop-scroll.current.offsetTop-12,behavior:"smooth"});},[messages,open]);

 /* CRM: guided-journey messages (those not answered by /api/human-chat, which logs its own) are reported to the backend */
 useEffect(()=>{
  if(!ready)return;if(logged.current>messages.length)logged.current=0;
  const batch=[];
  for(let i=logged.current;i<messages.length;i++){const m=messages[i];
   if(m.role==="assistant"&&!m.result&&!m.agent&&!m.system){const p=messages[i-1];
    if(p?.role==="user"&&i-1>=logged.current&&!batch.some(b=>b.i===i-1))batch.push({i:i-1,role:"customer",text:p.text});
    batch.push({i,role:"bot",text:m.text||`[${m.widget?.type||"widget"}]`,hint:m.widget?.type||""});}}
  logged.current=messages.at(-1)?.role==="user"?messages.length-1:messages.length;
  if(batch.length)try{fetch("/api/consultant/log",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:session.current,lang:langRef.current,messages:batch.map(({role,text,hint})=>({role,text,hint}))})}).catch(()=>{});}catch{}
 },[messages,ready]);
 /* CRM: replies and notices from a human agent */
 useEffect(()=>{
  if(!open||!agentWait)return;let stop=false;
  const tick=async()=>{try{const r=await fetch(`/api/consultant/poll?sessionId=${encodeURIComponent(session.current)}&after=${agentAfter.current}`,{cache:"no-store"});if(!r.ok||stop)return;const d=await r.json();
   setAgentTyping(!!d.agentTyping);
   if(d.messages?.length){agentAfter.current=d.messages.at(-1).id;setMessages(m=>[...m,...d.messages.map(x=>({role:"assistant",text:x.text,agent:x.role==="agent"?(x.author||"stc"):"",system:x.role==="system",time:x.createdAt}))]);activity.current=Date.now();}}catch{}};
  tick();const timer=setInterval(tick,5000);return()=>{stop=true;clearInterval(timer);};
 },[open,agentWait]);
 useEffect(()=>{if(open)loadLeadForms(lang).then(setLeadForms);},[open,lang]);
 useEffect(()=>{if(!busy){setProgress(0);return;}const timer=setInterval(()=>setProgress(p=>Math.min(p+1,progressLines[lang].length-1)),2200);return()=>clearInterval(timer);},[busy,lang]);
 useEffect(()=>{if(!open||expired)return;field.current?.focus();activity.current=Date.now();const timer=setInterval(()=>{if(!lock.current&&Date.now()-activity.current>300000){setExpired(true);recognition.current?.abort();window.speechSynthesis?.cancel();fun("conversation_abandoned",jref.current.flow||"chat");clearInterval(timer);}},10000);return()=>clearInterval(timer);},[open,expired]);// eslint-disable-line
 const [agentTyping,setAgentTyping]=useState(false),typedAt=useRef(0);
 async function askHuman(){setHistoryOpen(false);try{await fetch("/api/consultant/handover",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:session.current,lang:langRef.current})});fun("human_requested");setNotice(ar?"جارٍ توصيلك بأحد موظفينا…":"Connecting you with our team…");setAgentWait(true);activity.current=Date.now();}catch{setError(ar?"تعذر الاتصال بالموظفين الآن.":"Couldn't reach the team just now. Please try again.");}}
 useEffect(()=>{if(!agentWait||!input.trim()||Date.now()-typedAt.current<2500)return;typedAt.current=Date.now();fetch("/api/consultant/typing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({sessionId:session.current})}).catch(()=>{});},[input,agentWait]);
 function restart(){request.current?.abort();recognition.current?.abort();window.speechSynthesis?.cancel();request.current=null;lock.current=false;setBusy(false);setMessages([]);jref.current={};setJourney({});payExpect.current=false;session.current=crypto.randomUUID();setSupport(false);setVerify(false);setError("");setExpired(false);setEnding(false);setReturning(false);setInput("");setNotice("");activity.current=Date.now();lastRequest.current=null;logged.current=0;agentAfter.current=0;setAgentWait(false);try{localStorage.removeItem(KEY);sessionStorage.removeItem(KEY);}catch{}track("conversation_restart");fun("greeting_displayed",langRef.current);field.current?.focus();}
 const journeyContext=()=>{const j=jref.current,d=catalogue.find(x=>x.route===j.route);return d?{device:d.title,storage:j.capacity||"",colour:j.colour||"",purchase:j.purchase?.type||"",step:j.order?"payment":j.quote?"cart":j.me?"offers":j.customer?"verification":"selection"}:{};};
 async function send(value=input,retry=false){
  const query=String(value).trim();if(!query||lock.current||expired)return;
  if(/[؀-ۿ]/.test(query))switchLang("ar","detected");
  const history=retry?lastRequest.current?.history||messages.slice(0,Math.max(0,messages.length-2)):messages;lastRequest.current={query,history};lock.current=true;setBusy(true);setError("");setInput("");setEnding(false);setReturning(false);activity.current=Date.now();
  if(!retry){setMessages([...history,{role:"user",text:query,time:stamp()}]);fun(history.length?"message_submitted":"conversation_started");}
  if(!retry){let handled=false;try{handled=await local(query);}catch{}if(handled){lock.current=false;setBusy(false);activity.current=Date.now();return;}}
  const controller=new AbortController();request.current=controller;const timeout=setTimeout(()=>controller.abort(),60000);
  try{
   const response=await fetch("/api/human-chat",{method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,body:JSON.stringify({query,sessionId:session.current,lang:langRef.current,journey:journeyContext(),history:history.map(m=>({role:m.role,text:m.text}))})});
   const result=await response.json();if(!response.ok)throw Error(result.error||t.sendFailed);
   if(request.current!==controller)return;
   if(result.agentMode){setMessages([...history,{role:"user",text:query,time:stamp()}]);setAgentWait(true);return;}
   if(result.lang&&result.lang!==langRef.current&&result.lang==="ar")switchLang("ar","detected");
   setMessages([...history,{role:"user",text:query,time:stamp()},{role:"assistant",text:result.answer,result,time:stamp()},...(result.offer?[{role:"assistant",text:result.offer,offer:true,time:stamp()}]:[])]);
   track(result.noAnswer?"chat_unanswered":"chat_answer_received",{category:result.intent||"general"});
   if(result.display==="cards"&&result.sources?.length)fun(result.sources.some(s=>s.kind==="plan")?"plan_viewed":"product_recommended",result.intent||"");
   if(result.display==="comparison")fun("comparison_viewed",result.intent||"");
   if(result.escalate){fun("human_agent_requested","chat");setAgentWait(true);}
   if(speech&&window.speechSynthesis){window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(result.answer);utterance.lang=result.lang==="ar"?"ar-KW":"en-GB";window.speechSynthesis.speak(utterance);}
  }catch(err){if(request.current===controller)setError(err.name==="AbortError"?t.slow:err.message);}
  finally{clearTimeout(timeout);if(request.current===controller){lock.current=false;setBusy(false);activity.current=Date.now();}}
 }

 /* ---------- commerce journeys (Commerce.js / commerce-flow.js) ---------- */
 function loadDevices(){return devicesRef.current||=fetch("/api/assistant/devices").then(r=>r.ok?r.json():Promise.reject(new Error())).then(d=>{setCatalogue(d.devices);return d.devices;}).catch(()=>{devicesRef.current=null;return [];});}
 function push(text,widget){setMessages(m=>[...m,{role:"assistant",text:text||"",widget,time:stamp()}]);}
 async function step(slots,label,override){
  const devices=await loadDevices();activity.current=Date.now();setEnding(false);
  if(label)setMessages(m=>[...m,{role:"user",text:label,time:stamp()}]);
  if(override){push(t.orderLatest,override);return;}
  const before=jref.current;let j=apply(before,slots||{});
  // already signed in: use the customer's profile instead of asking who they are
  if(!j.me&&j.route&&j.capacity&&j.colour&&customer){try{const {customer:me}=await api("/api/account/profile");if(me)j=apply(j,{me,customer:me.kind==="guest"?(j.customer==="new"?"new":"guest"):"existing"});}catch{}}
  let s=next(j,devices);
  // a chosen offer is priced on the server before the cart is shown (catalogue prices, re-checked)
  if(s.widget.type==="quote"){try{const {quote}=await api("/api/orders",{quote:true,item:{route:j.route,capacity:j.capacity,colour:j.colour,purchase:j.purchase}});j=apply(j,{quote});}catch(e){push(e.message);j=apply(j,{purchase:undefined});}s=next(j,devices);}
  const title=devices.find(d=>d.route===j.route)?.title||"";
  for(const [k,event] of FUNNEL_FOR_STEP)if(j[k]&&j[k]!==before[k])fun(event,k==="me"?(j.me?.line?.type||j.customer||""):k==="purchase"?j.purchase.type:k==="customer"?j.customer:title);
  if(j.order&&!j.order.paid&&!before.order)fun("checkout_initiated",title);
  if(s.widget.type==="signin")fun("authentication_initiated",s.widget.mode);
  if(s.widget.type==="confirmation"){s.widget={...s.widget,order:j.order};fun("purchase_completed",title);j={me:j.me,customer:j.customer};}
  delete j.notOffered;jref.current=j;setJourney(j);push(s.say,s.widget);
 }
 async function payFlow(p){
  if(p.problem){payExpect.current=true;push(p.problem);return;}
  const mobile=p.mobile||(!p.civilId&&customer?.mobile)||"";
  try{
   if(p.civilId){const d=await api("/api/pay/lookup",{civilId:p.civilId});
    if(d.verify){fun("authentication_initiated","civil_id");push(`To show the numbers on this Civil ID, I sent a code to ${d.mobileMasked}.`,{type:"pay",verify:true,civilId:p.civilId,mobileMasked:d.mobileMasked});return;}
    if(!d.lines.length){payExpect.current=true;push("I couldn't find stc lines on that Civil ID. Could you check it?");return;}
    payExpect.current=false;push(`I found ${d.lines.length} number${d.lines.length>1?"s":""} on this Civil ID.`,{type:"pay",lines:d.lines});return;}
   if(mobile){const d=await api("/api/pay/lookup",{mobile}),l=d.lines[0],f=fmtMobile(mobile);
    if(!l){payExpect.current=true;push(`I couldn't find ${f} as an stc line. Could you check the number?`);return;}
    payExpect.current=false;
    if(l.type==="postpaid"&&!(l.amount>0)){push(`${f} is a postpaid line on ${l.product} and there's nothing to pay right now.`);return;}
    push(l.type==="prepaid"?`${f} is a prepaid line on ${l.product}. Pick the recharge amount:`:`${f} is a postpaid line on ${l.product}, with KD ${kd(l.amount)} due.`,{type:"pay",lines:d.lines});return;}
  }catch(e){push(e.message);return;}
  payExpect.current=true;push(p.intent==="bill"?"Sure. Which number's bill would you like to pay? You can also share your Civil ID to see all your lines.":"Sure. Which number would you like to recharge? You can also share your Civil ID to see all your lines.");
 }
 /* Typed messages that belong to a journey are handled here; everything else goes to the AI consultant. */
 /* Telesales lead form: any question where the customer needs more help, an offer or a person. */
 function openTelesales(reason="chat"){const lng=langRef.current,q=lastRequest.current?.query||"",sel=journeySummary(messages,jref.current,catalogue,lng).selected;fun("human_agent_requested",reason);push("",{type:"lead",formId:"telesales",lang:lng,draft:T[lng].telesalesDraft(q,sel),intro:T[lng].telesalesIntro});}
 function openLead(form,lng=langRef.current,label){if(label)setMessages(m=>[...m,{role:"user",text:label,time:stamp()}]);push(T[lng].leadIntro(form.label),{type:"lead",formId:form.id,lang:lng});}
 async function local(query){
  // website lead forms ("I'm interested in the family plan", "call me about fiber", Arabic too)
  // "new chat": close this conversation and open a fresh one
  if(/^\s*(new (chat|conversation)|start (a )?(new )?(chat|conversation)( again)?|start over|restart( chat)?|begin again|محادثة جديدة|ابدأ من جديد|بدأ محادثة جديدة)[\s!.؟?]*$/i.test(query)){fun("conversation_completed","new");restart();return true;}
  // greetings, thanks and goodbyes are answered directly: no model call, no "no answer" form
  const L0=/[\u0600-\u06FF]/.test(query)?"ar":langRef.current,who=customer?.preferredName||customer?.name?.split(" ")[0]||"";
  if(/^\s*(hi+|hello+|hey+|hiya|good (morning|afternoon|evening)|salam|مرحبا|مرحباً|هلا|هلا والله|السلام عليكم|اهلا|أهلا|اهلاً|أهلاً)[\s!.؟?]*$/i.test(query)){push(L0==="ar"?`أهلاً${who?` ${who}`:""}! يسعدني مساعدتك. أقدر أساعدك في اختيار هاتف أو باقة، أو الإنترنت المنزلي، أو التجوال، أو شحن الرصيد وسداد الفاتورة. وش تحتاج اليوم؟`:`Hi${who?` ${who}`:""}! Great to hear from you. I can help you choose a phone or a plan, find home internet, set up roaming, recharge or pay a bill, or track an order. What would you like to do today?`);return true;}
  if(/^\s*(thanks|thank you|thx|many thanks|شكرا|شكراً|مشكور|يعطيك العافية)[\s!.]*$/i.test(query)){push(L0==="ar"?"العفو! إذا احتجت أي شيء آخر أنا هنا.":"You're welcome! Is there anything else I can help you with?");return true;}
  if(/^\s*(bye|goodbye|see you|مع السلامة|باي)[\s!.]*$/i.test(query)){push(L0==="ar"?"مع السلامة! نتشرف بخدمتك في أي وقت.":"Take care! I'm here whenever you need me.");return true;}
  const lng=/[\u0600-\u06FF]/.test(query)?"ar":langRef.current,lf=matchLeadForm(query,await loadLeadForms(lng));
  if(lf?.form){openLead(lf.form,lng);return true;}
  if(lf?.choices){push(T[lng].leadWhich,{type:"leadChoices",forms:lf.choices.map(f=>({id:f.id,label:f.label})),lang:lng});return true;}
  if(/[\u0600-\u06FF]/.test(query))return false; // ponytail: the card journeys are English-only; Arabic goes to the consultant, which answers in Arabic
  const devices=await loadDevices(),j=jref.current,p=parseShop(query,{devices,journey:j});
  if(p.track){fun("product_viewed","order_tracking");push(p.track.orderId?`Let me check ${p.track.orderId}.`:`Let me check your ${p.track.keyword?`${p.track.keyword} `:""}orders.`,{type:"orders",...p.track});return true;}
  const pay=parsePay(query,{expecting:payExpect.current});
  if(pay&&!p.route){await payFlow(pay);return true;}
  const inDevice=j.flow==="device";
  if(!(p.device||(inDevice&&(p.capacity||p.colour||p.customer||(p.purchase&&j.me)||p.budget))))return false;
  payExpect.current=false;
  if(p.device&&p.budget===undefined)p.budget=0;
  if(p.device&&!p.route&&!p.brand&&!p.capacity&&!p.colour)jref.current={me:j.me,customer:j.customer,budget:p.budget};
  if(p.purchase){const d=devices.find(x=>x.route===j.route);
   if(!d||!j.capacity||!j.colour||!j.me)delete p.purchase;
   else{const r=resolvePurchase(p.purchase,offersFor(d,j.capacity,j));
    if(r.error){push(r.error,{type:"offers"});return true;}
    if(r.pick){push("Which plan would you like? These are the plans for this device:",{type:"offers"});return true;}
    if(r.note)push(r.note);const {note,...purchase}=r;p.purchase=purchase;}}
  await step(p,null);return true;
 }
 function voice(){if(listening){recognition.current?.stop();return;}const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech)return;const r=new Speech();recognition.current=r;r.lang=ar?"ar-KW":"en-KW";r.onresult=e=>setInput(e.results[0][0].transcript);r.onend=()=>setListening(false);r.onerror=()=>{setListening(false);setNotice(t.voiceOff);};try{r.start();setListening(true);}catch{setNotice(t.micDenied);}}
 async function feedback(message,rating){try{const r=await fetch("/api/ai/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messageId:message.result.messageId,sessionId:session.current,rating})});if(!r.ok)throw Error();setNotice(t.thanksFeedback);fun("customer_feedback_submitted",rating);}catch{setNotice(t.feedbackFailed);}}
 async function rateConversation(rating,comment){try{const r=await fetch("/api/ai/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"conversation",sessionId:session.current,rating:String(rating),comment})});if(!r.ok)throw Error();fun("customer_feedback_submitted",String(rating));fun("conversation_completed","rated");return t.thanksRating;}catch{return t.feedbackFailed;}}
 function close(){setOpen(false);recognition.current?.stop();window.speechSynthesis?.cancel();launcher.current?.focus();}
 function keyboard(e){if(e.key==="Escape"){close();return;}if(e.key!=="Tab")return;const items=panel.current?.querySelectorAll('button:not(:disabled),a[href],input,textarea');if(!items?.length)return;const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
 const lastWidget=messages.reduce((n,m,i)=>m.widget?i:n,-1),lastReal=messages.reduce((n,m,i)=>m.agent||m.system?n:i,-1);
 const device=catalogue.find(d=>d.route===journey.route);
 const starters=[...(device&&journey.flow==="device"?[{label:t.continueWith(device.title),resume:true}]:[]),...((config?.starters?.[lang])||T[lang].starters)].slice(0,8);
 const name=customer?.preferredName||customer?.name?.split(" ")[0]||"";
 return <div className={`hc-root hcx${ar?" is-rtl":""}`} dir={ar?"rtl":"ltr"} lang={lang}>
  <button ref={launcher} className={`hc-launcher${open?" hc-launcher-hidden":""}`} onClick={()=>setOpen(v=>!v)} aria-expanded={open} aria-controls="home3-chat"><span aria-hidden="true">✦</span> {t.launcher} <small>stc AI</small>{!open&&messages.at(-1)?.role==="assistant"&&<i aria-label={t.available}/>}</button>
  {open&&<section id="home3-chat" ref={panel} className={`hc-panel ${wide?"hc-wide":""}`} role="dialog" aria-label={t.dialog} onInputCapture={()=>activity.current=Date.now()} onScrollCapture={()=>activity.current=Date.now()} onKeyDown={e=>{activity.current=Date.now();keyboard(e);}} onPointerDown={()=>activity.current=Date.now()}>
   <header className="hc-header"><div className="hc-avatar" aria-hidden="true">✦</div><div className="hcx-who"><strong>stc AI</strong><small><span className="hc-online"/> {t.role}</small></div>
    <button className="hcx-human" onClick={askHuman} title={ar?"التحدث مع موظف":"Chat with a human agent"}>{ar?"👤 موظف":"👤 Human agent"}</button><button className="hcx-reset" onClick={restart} title={ar?"إعادة تعيين الكل":"Reset everything"} aria-label={ar?"إعادة تعيين الكل":"Reset everything"}>↺</button><button className="hcx-lang" onClick={()=>switchLang(ar?"en":"ar")} aria-label={t.switchLang}>{ar?"EN":"ع"}</button>
    <button onClick={()=>setHistoryOpen(v=>!v)} aria-label={t.options} aria-expanded={historyOpen}>☰</button><button onClick={()=>setWide(v=>!v)} aria-label={wide?t.restore:t.expand}>⛶</button><button onClick={close} aria-label={t.minimize}>−</button></header>
   {historyOpen&&<div className="hc-options"><label><input type="checkbox" checked={save} onChange={e=>setSave(e.target.checked)}/> {t.saveDevice}</label><small>{t.saveHint}</small><button onClick={()=>{setVerify(true);setHistoryOpen(false);}}>{t.demoVerify}</button><button onClick={()=>{setHistoryOpen(false);send(t.summarize);}} disabled={busy||!messages.length}>{t.summarizeBtn}</button><button onClick={()=>{setHistoryOpen(false);restart();}}>{t.clear}</button><button onClick={()=>{setHistoryOpen(false);setEnding(true);}} disabled={!messages.length}>{t.endBtn}</button><label><input type="checkbox" checked={speech} onChange={e=>{setSpeech(e.target.checked);if(!e.target.checked)window.speechSynthesis?.cancel();}}/> {t.readAloud}</label></div>}
   <div className="hc-feed" ref={scroll} aria-live="polite">
    {!messages.length&&<div className="hcx-welcome">
     <div className="hcx-consultant"><div className="hcx-face" aria-hidden="true">✦</div><div><b>stc AI</b><small>{t.role}</small></div></div>
     <p className="hcx-hello">{now?greet(lang,now,name):""}</p>
     <h2>{t.headline}</h2>
     <p className="hcx-intro">{config?.intro?.[lang]||t.intro}</p>
     <div className="hcx-starters">{starters.map(s=><button key={s.label} onClick={()=>s.resume?step({},null):send(s.prompt||s.label)}>{s.label}<span aria-hidden="true">{ar?"↖":"↗"}</span></button>)}</div>
     <small className="hcx-trust">{t.trust}</small></div>}
    {returning&&!!messages.length&&<div className="hcx-back" role="status"><strong>{t.welcomeBack}</strong><span>{device&&journey.flow==="device"?t.backDevice(device.title):t.backGeneral}</span><div className="hcx-row"><button className="hcc-btn" onClick={()=>{setReturning(false);fun("conversation_resumed",journey.flow||"chat");if(device)step({},null);}}>{t.continueBtn}</button><button className="hcc-ghost" onClick={restart}>{t.startNew}</button></div></div>}
    {messages.map((m,i)=>{const r=m.result;return <article className={`hc-message hc-${m.role}${r?.display?` is-${r.display}`:""}${m.agent?" is-agent":""}${m.system?" is-system":""}`} key={i}><div className="hc-message-label">{m.role==="user"?t.you:m.agent?`${t.agentLabel} · ${m.agent}`:m.system?t.agentLabel:"stc AI"}<time dateTime={m.time}>{new Date(m.time).toLocaleTimeString(ar?"ar-KW":"en",{hour:"2-digit",minute:"2-digit"})}</time></div>{m.text&&<div className="hc-bubble" dir="auto">{m.text}</div>}
     {r?.comparison&&<Comparison c={r.comparison}/>}
     {r?.steps?.length>0&&<Steps steps={r.steps}/>}
     {r?.nextAction&&<p className="hcx-next">{r.nextAction}</p>}
     {m.offer&&!agentWait&&<div className="hcc hcx-row"><button className="hcc-btn" onClick={askHuman}>{ar?"التحدث مع موظف":"Chat with a human agent"}</button></div>}
     {m.widget?.type==="lead"&&<div className="hcc"><LeadForm formId={m.widget.formId} lang={m.widget.lang} draft={m.widget.draft} intro={m.widget.intro} sessionId={session.current} customer={customer} onEvent={fun}/></div>}
     {m.widget?.type==="leadChoices"&&<div className="hcc hcx-row">{m.widget.forms.map(f=><button key={f.id} className="hcc-ghost" onClick={()=>loadLeadForms(m.widget.lang).then(all=>{const x=all.find(y=>y.id===f.id);if(x)openLead(x,m.widget.lang,f.label);})}>{f.label}</button>)}</div>}
     {m.widget&&!["lead","leadChoices"].includes(m.widget.type)&&<div className="hcc"><Widget w={m.widget} j={journey} devices={catalogue} live={i===lastWidget} act={step} say={push} push={push} onSupport={()=>openTelesales("payment")}/></div>}
     {r?.showCards&&r.display!=="comparison"&&r.sources?.length>0&&<AgentFacts sources={r.sources} lang={r.lang||lang} onBuy={x=>{fun("offer_clicked",r.intent||"");setBuying(x);}}/>}
     {(r?.escalate||r?.display==="support"||r?.noAnswer)&&i===lastReal&&<div className="hcc"><LeadForm formId="telesales" lang={r?.lang||lang} intro={T[r?.lang||lang].telesalesIntro} draft={T[r?.lang||lang].telesalesDraft(lastRequest.current?.query||"",journeySummary(messages,journey,catalogue,lang).selected)} sessionId={session.current} customer={customer} onEvent={fun}/><a className="hcx-call" href="tel:102">{t.call102}</a></div>}
     {!!r?.sources?.length&&!r.showCards&&<details><summary>{t.sources(r.sources.length)}</summary>{r.sources.map(s=><a key={s.id} href={s.url}>{s.title} ↗</a>)}</details>}
     {m.role==="assistant"&&r&&<><div className="hc-actions"><button onClick={()=>navigator.clipboard.writeText(m.text).then(()=>setNotice(t.copied),()=>setNotice(t.copyOff))}>{t.copy}</button><button onClick={()=>feedback(m,"up")} aria-label={t.helpfulLabel}>{t.helpful}</button><button onClick={()=>feedback(m,"down")} aria-label={t.unhelpfulLabel}>{t.unhelpful}</button>{i===messages.length-1&&<button disabled={busy} onClick={()=>send(lastRequest.current?.query||messages[i-1]?.text,true)}>{t.retry}</button>}</div>{i===messages.length-1&&<div className="hc-suggestions">{r?.followups?.map(q=><button disabled={busy} key={q} onClick={()=>send(q)}>{q}</button>)}{journey.flow==="device"&&journey.route&&<button className="hc-resume" disabled={busy} onClick={()=>step({},null)}>{t.continueWith(device?.title||t.myDevice)}</button>}{(()=>{const lf=formForSources(r?.sources,leadForms);return lf&&<button className="hc-resume" disabled={busy} onClick={()=>openLead(lf,langRef.current,t.registerInterest(lf.label))}>{t.registerInterest(lf.label)}</button>;})()}</div>}</>}
    </article>;})}
    {buying&&<div className="hcc"><ChatCheckout key={buying.id} plan={{family:buying.category,id:buying.id,title:buying.title,price:buying.details?.price}} lang={lang} onClose={()=>setBuying(null)}/></div>}
    {agentTyping&&agentWait&&<div className="hc-thinking hcx-thinking" role="status"><i/><i/><i/> {ar?"الموظف يكتب…":"Agent is typing…"}</div>}
    {busy&&<div className="hc-thinking hcx-thinking" role="status"><i/><i/><i/> {progressLines[lang][progress]}</div>}
    {error&&<div role="alert" className="hc-error">{error}<button onClick={()=>send(lastRequest.current?.query,true)}>{t.retry}</button><button onClick={()=>openTelesales("error")}>{t.contactSupport}</button></div>}
    {ending&&<EndChat t={t} summary={journeySummary(messages,journey,catalogue,lang)} onContinue={()=>setEnding(false)} onNew={()=>{fun("conversation_completed","new");restart();}} onLeave={()=>{fun("conversation_completed","left");setEnding(false);close();}} onRate={rateConversation} resume={()=>{setEnding(false);step({},null);}}/>}
    {verify&&<div className="hc-demo-verify"><p><strong>{t.demoTitle}</strong> · {t.demoLead}</p>{customer?<p>{t.demoSigned(customer.preferredName||customer.name)}</p>:<AccountSignIn mode="existing" demo intro="Choose mobile OTP or the simulated Civil ID approval." onDone={()=>{setNotice(t.demoDone);setVerify(false);fun("authentication_completed","demo");}}/>}<button onClick={()=>setVerify(false)}>{t.closeVerify}</button></div>}
   </div>
   <div className="hc-notice" role="status">{notice}</div>
   <footer className="hc-compose">{expired?<><p>{t.ended}</p><button onClick={restart}>{t.newChat}</button></>:<form onSubmit={e=>{e.preventDefault();send();}}><textarea ref={field} dir="auto" aria-label={t.yourMessage} placeholder={t.placeholder} maxLength={500} value={input} rows={2} disabled={busy} onChange={e=>{activity.current=Date.now();setInput(e.target.value);}} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send();}}}/><div>{voiceAvailable&&<button type="button" onClick={voice} aria-pressed={listening}>{listening?t.stopMic:t.voice}</button>}{!!messages.length&&<button type="button" className="hcx-endlink" onClick={()=>setEnding(true)}>{t.endBtn}</button>}<button className="hc-send" disabled={busy||!input.trim()} type="submit">{t.send}</button></div></form>}<small>{t.disclaimer}</small></footer>
  </section>}
 </div>;
}

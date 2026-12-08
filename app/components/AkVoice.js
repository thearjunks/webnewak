"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {ALL,goTo,runAction} from "./AkLauncher";

/*
 Voice for stc AI (accessibility):
 - Voice mode starts ONLY with the wake phrase "Hey stc" or Alt+A. Nothing else (page load, typing, buttons) speaks
   or listens for a question; replies are read aloud only inside a voice conversation.
 - The assistant reads its replies aloud (speechSynthesis), sentence by sentence.
 - The mic button takes a spoken question or command (SpeechRecognition).
 - Optional wake phrase "Hey stc": while it is on, the browser listens on this page and opens the chat
   when it hears the phrase, then the conversation continues hands-free (listen → answer → listen).
 - Voice commands: pick any option by saying it, "first one", "yes"/"no", "go to devices", "open pay bill",
   "menu", "repeat", "stop", "close chat", "stop listening".
 Nothing is recorded or stored by stc: recognition is done by the browser, and the wake phrase is opt-in with
 a visible indicator while it is listening.
*/

const KEY_SPEAK="akv-speak-opt-in",KEY_WAKE="akv-wake-opt-in";
const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
const write=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,section_id:"ak-assistant",journey_name:"ai_voice",...detail}}));}catch{}};
const Rec=()=>typeof window!=="undefined"&&(window.SpeechRecognition||window.webkitSpeechRecognition);
export const norm=s=>String(s||"").toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9.$ ]+/g," ").replace(/\s+/g," ").trim();

// "hey stc ai", "hi stc", "ok s t c a i", "stc ai" … (browsers spell the brand many ways)
/* "Hey stc": browsers write the brand many ways (STC, S.T.C., SDC, estee, heystc…). Matching is forgiving on purpose:
   a false start only opens the voice card. The bare word ("stc") counts only as a whole, finished phrase. */
const BRAND="(?:s ?t ?c|sdc|stz|std|stg|stee ?c|stee|esty ?c|esti ?c|estee ?c|estee|est ?c|est see|st see|stacy|stacey)";
const AI="(?: ?(?:a ?i|ai|eye))?";
const WAKE=new RegExp(`(?:^|\\b)(?:hey|hi|hai|hay|hei|hello|ok|okay|ya|a|eh)\\s*${BRAND}${AI}\\b`,"i"),WAKE_BARE=new RegExp(`^${BRAND}${AI}$`,"i");
const wakeText=t=>String(t||"").toLowerCase().replace(/[.,!?'’"-]/g," ").replace(/\s+/g," ").trim();
export const wakeMatch=(text,final=true)=>{const t=wakeText(text),m=t.match(WAKE);if(m)return {rest:t.slice(m.index+m[0].length).trim()};return final&&WAKE_BARE.test(t)?{rest:""}:null;};

/* Words people say for each part of the page. */
const ALIASES={"new-line":"new line|new sim|new number|get a line",pay:"pay|pay bill|bill|quick pay|pay my bill",topup:"recharge|top up|topup|credit",switch:"switch|switch to stc|keep my number|port",esim:"esim|e sim|digital sim",civil:"civil id|civil|update civil id|id",stores:"store|stores|branch|branches|find a store|shop near me",track:"track|track order|my order|order status",
 plans:"plans|plan|all plans|mobile plans|packages",customize:"customize|customise|build a plan|custom plan|plan builder",offers:"offers|deals|latest offers|promotions",devices:"devices|device|phones|phone|mobiles|smartphones|iphone|samsung|shop",own:"trade in|trade-in|stc protect|protect",zeed:"zeed|instalments|installments|monthly payments",
 internet:"internet|home internet|fiber|fibre|baity|5g router|wifi",roaming:"roaming|travel|travelling|abroad",more:"more value|existing customer|new customer",vouchers:"vouchers|voucher|gift cards|gift card|evouchers",app:"app|mystc|my stc app|mobile app",ask:"ask stc ai|ask ai"};
function findTopic(phrase){
 const p=` ${norm(phrase)} `;let best=null,score=0;
 for(const t of ALL){for(const a of [t.title,...(ALIASES[t.id]||"").split("|")]){const n=norm(a);if(n&&p.includes(` ${n} `)&&n.length>score){best=t;score=n.length;}}}
 return best;
}

/* Turn what is on screen into short, listenable speech. */
export const tidy=s=>String(s||"").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/https?:\/\/\S+/g,"").replace(/[→›↗•·]/g,", ").replace(/\bKD\s?(\d+(?:\.\d+)?)/g,"$1 KD").replace(/\/\s?mo\b/gi," a month").replace(/(\d+)\s?GB\s?\+/g,"$1 G B or more").replace(/\bGB\b/g,"G B").replace(/\bstc\b/gi,"S T C").replace(/\s*\n+\s*/g,". ").replace(/\s{2,}/g," ").replace(/(\.\s*){2,}/g,". ").replace(/\s+([,.])/g,"$1").replace(/(,\s*)+/g,", ").trim();
export const clip=(s,max=520)=>{if(s.length<=max)return s;const cut=s.slice(0,max),end=Math.max(cut.lastIndexOf(". "),cut.lastIndexOf("? "));return end>120?cut.slice(0,end+1):`${cut}…`;};
const labelOf=b=>{if(b.getAttribute("aria-label"))return b.getAttribute("aria-label").trim();const c=b.cloneNode(true);c.querySelectorAll("em,small,svg,img").forEach(x=>x.remove());return (c.textContent||"").replace(/\s+/g," ").trim();};
const list=a=>a.length<2?a.join(""):`${a.slice(0,-1).join(", ")} or ${a.at(-1)}`;
function choicesOf(node){return [...node.querySelectorAll(".akg-chips button:not(:disabled), .akg-brands button:not(:disabled), .ak-followups button:not(:disabled)")].map(b=>tidy(labelOf(b)).replace(/[\s,.?!]+$/,"")).filter(Boolean);}
export function describe(node){
 const out=[];
 if(node.classList.contains("akg-ai")){
  for(const answer of node.querySelectorAll(".ak-answer")){
   const text=answer.querySelector(".ak-answer-text, .ak-answer-body, p")?.innerText||"";
   if(text)out.push(clip(tidy(text),420));
   const steps=[...answer.querySelectorAll(".ak-steps li")].map((li,i)=>`Step ${i+1}: ${tidy(li.innerText.replace(/^\d+\s*/,"")).replace(/[\s.]+$/,"")}`);
   if(steps.length)out.push(`${steps.join(". ")}.`);
   const cards=answer.querySelectorAll(".ak-card, .ak-result, article");
   if(!steps.length&&cards.length>1)out.push(`I found ${cards.length} results on screen.`);
   const f=choicesOf(answer);if(f.length)out.push(`You can also ask: ${list(f.slice(0,3))}.`);
  }
 }else{
  const bubble=node.querySelector(".akg-bubble:not(.akg-typing)")?.innerText;if(bubble)out.push(tidy(bubble));
  const cards=[...node.querySelectorAll(".akg-cards .akg-card")];
  if(cards.length){const name=c=>tidy(c.querySelector("header strong")?.innerText||""),price=c=>tidy(c.querySelector(".akg-price")?.innerText||"");
   out.push(`${cards.length===1?"Here is the best match":`I found ${node.querySelectorAll(".akg-cards .akg-card").length} options. The top one is`}: ${name(cards[0])}${price(cards[0])?`, ${price(cards[0])}`:""}.`);
   if(cards[1])out.push(`Next: ${name(cards[1])}${price(cards[1])?`, ${price(cards[1])}`:""}.`);
   out.push("Say get this plan, or customize, or ask me anything else.");}
  const voucher=node.querySelector(".akg-card.is-voucher");if(voucher)out.push(`${tidy(voucher.querySelector("strong")?.innerText)} costs ${tidy(voucher.querySelector(".akg-price")?.innerText)}. Say buy now to continue.`);
  const ticket=node.querySelector(".akg-ticket");if(ticket)out.push(tidy(ticket.innerText));
  if(node.querySelector(".akg-form, form"))out.push("Please fill in the form on screen. You can use your keyboard or voice typing.");
  const c=choicesOf(node);if(c.length)out.push(`You can say ${list(c.slice(0,7))}.`);
 }
 return out.filter(Boolean).join(" ");
}

function pickVoice(){
 const vs=window.speechSynthesis?.getVoices?.()||[],en=vs.filter(v=>/^en[-_]/i.test(v.lang));
 return en.find(v=>/Google UK English Female|Aria|Jenny|Samantha|Libby|Sonia|Natural/i.test(v.name))||en.find(v=>/en[-_]GB/i.test(v.lang))||en.find(v=>/en[-_]US/i.test(v.lang))||en[0]||null;
}

export function useVoice({enabled=true,name="",open,openChat,closeChat,greeting,onFace}){
 const [supported,setSupported]=useState({tts:false,stt:false});
 const [speakOn,setSpeakOn]=useState(false),[wakeOn,setWakeOn]=useState(false),[wakeLive,setWakeLive]=useState(false);
 const [active,setActive]=useState(false),[listening,setListening]=useState(false),[speaking,setSpeaking]=useState(false),[heard,setHeard]=useState(""),[note,setNote]=useState("");
 const s=useRef({}).current; // live values for callbacks
 const level=useRef(0); // 0..1: mic loudness while listening, word pulses while speaking (drives the 3D AK)
 const live=()=>s.open||!!s.converse; // a conversation is going on in the chat or on the launcher
 s.active=active;s.listeningNow=listening;s.open=open;s.openChat=openChat;s.closeChat=closeChat;s.greeting=greeting;s.name=name;s.speakOn=speakOn;s.wakeOn=wakeOn;s.onFace=onFace;

 useEffect(()=>{if(!enabled)return;setSupported({tts:"speechSynthesis" in window,stt:!!Rec()});setSpeakOn(read(KEY_SPEAK)==="1");
  const wake=read(KEY_WAKE)==="1"; // Only a previously explicit opt-in may resume recognition.
  if(wake&&Rec()){setWakeOn(true);setActive(true);}
  window.speechSynthesis?.getVoices?.();
  return()=>{try{window.speechSynthesis?.cancel();}catch{}};},[enabled]);

 /* ---------- speaking ---------- */
 const stopSpeaking=useCallback(()=>{s.queue=[];s.talking=false;try{window.speechSynthesis?.cancel();}catch{}setSpeaking(false);},[s]);
 const say=useCallback((text,after)=>{
  const synth=window.speechSynthesis;if(!synth||!text){after?.();return;}
  synth.cancel();
  // short sentences avoid Chrome cutting long utterances off
  const parts=(text.match(/[^.!?]+[.!?]*/g)||[text]).map(p=>p.trim()).filter(Boolean);
  const voice=pickVoice();let i=0;s.lastSpoken=text;s.talking=true;setSpeaking(true);s.onFace?.("happy");
  const next=()=>{if(i>=parts.length){s.talking=false;setSpeaking(false);after?.();return;}const u=new SpeechSynthesisUtterance(parts[i++]);if(voice)u.voice=voice;u.lang=voice?.lang||"en-GB";u.rate=1;u.pitch=1.05;u.onstart=()=>{s.started=true;};u.onboundary=()=>{level.current=1;};u.onend=next;u.onerror=e=>{s.talking=false;setSpeaking(false);if(e.error==="not-allowed")s.blocked=true;else if(e.error!=="interrupted"&&e.error!=="canceled")after?.();};synth.speak(u);};
  next();
 },[s]);

 /* Mic loudness for the 3D AK while listening. Only when the mic is already allowed, so it never adds a second prompt.
    ponytail: a second mic stream next to SpeechRecognition works in Chrome/Edge; Safari may refuse it, then AK just doesn't react to loudness. */
 const startMeter=useCallback(async()=>{
  if(s.meter)return;
  try{
   if((await navigator.permissions?.query({name:"microphone"}))?.state!=="granted")return;
   const stream=await navigator.mediaDevices.getUserMedia({audio:true}),ctx=new AudioContext(),an=ctx.createAnalyser();an.fftSize=512;ctx.createMediaStreamSource(stream).connect(an);
   const buf=new Uint8Array(an.fftSize);let raf=0;
   const loop=()=>{an.getByteTimeDomainData(buf);let sum=0;for(const v of buf){const d=(v-128)/128;sum+=d*d;}level.current=Math.min(1,Math.sqrt(sum/buf.length)*7);raf=requestAnimationFrame(loop);};loop();
   s.meter=()=>{cancelAnimationFrame(raf);stream.getTracks().forEach(x=>x.stop());ctx.close().catch(()=>{});s.meter=null;level.current=0;};
   if(!s.hearing)s.meter();
  }catch{}
 },[s]);

 /* ---------- listening for a question or command ---------- */
 const listen=useCallback(()=>{
  const R=Rec();if(!R){setNote("Voice input isn’t supported in this browser. Try Chrome, Edge or Safari, or type your question.");return;}
  stopSpeaking();s.stopWake?.();try{s.rec?.abort();}catch{}
  const r=new R();s.rec=r;r.lang="en-US";r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
  let final="";
  r.onresult=e=>{let txt="";for(const res of e.results){txt+=res[0].transcript;if(res.isFinal)final=txt;}setHeard(txt);};
  r.onerror=e=>{if(e.error==="not-allowed"||e.error==="service-not-allowed"){setNote("Microphone access is blocked. Allow the microphone for this site in your browser, or type your question.");s.handsFree=false;}else if(e.error==="no-speech")setNote("I didn’t hear anything.");};
  r.onend=()=>{setListening(false);s.hearing=false;s.meter?.();s.onFace?.("happy");
   const text=final.trim();setTimeout(()=>setHeard(""),text?1600:0);
   if(text){s.misses=0;setNote("");s.handle(text);}
   else if(s.handsFree&&(s.misses=(s.misses||0)+1)<2&&live())setTimeout(()=>s.listen(),400);
   else{if(s.handsFree&&live())say("I’ll stop listening for now. Say hey S T C whenever you need me.");s.handsFree=false;s.misses=0;s.startWake?.();}
  };
  setNote("");setHeard("");setListening(true);s.hearing=true;s.onFace?.("think");
  try{r.start();startMeter();}catch{setListening(false);s.hearing=false;}
 },[s,stopSpeaking,say]);
 s.listen=listen;

 const stopListening=useCallback(()=>{s.handsFree=false;try{s.rec?.abort();}catch{}setListening(false);s.startWake?.();},[s]);

 /* After a reply is read, keep the conversation going hands-free. */
 const reply=useCallback(text=>{
  if(s.speakOn&&s.handsFree&&text)say(text,()=>{if(s.handsFree&&live())setTimeout(()=>s.listen(),250);});
  else if(s.handsFree&&live())setTimeout(()=>s.listen(),600);
 },[s,say]);
 s.reply=reply;

 /* Read a launcher question aloud when nothing else is happening; returns false if it could not speak now. */
 const announce=useCallback((question,{yes,no}={},after)=>{
  if(!enabled||!s.handsFree||!s.speakOn||!(s.active||s.canSpeak)||s.open||s.listeningNow||s.talking||document.hidden||!window.speechSynthesis)return false;
  const hands=s.wakeOn&&Rec()&&yes;
  say(`${question}${hands?" Say yes to go there, or no for the next one.":yes?" Select the question to go there.":""}`,()=>{
   if(hands){s.onYes=yes;s.onNo=no;s.answerUntil=Date.now()+6000;}
   after?.();});
  return true;
 },[enabled,s,say]);

 /* ---------- commands ---------- */
 const handle=useCallback(raw=>{
  const t=norm(raw),panel=document.querySelector(".ak-chat.akg");
  track("assistant_voice_command",{length:t.length});
  if(/^(stop|cancel|quiet|be quiet|silence|shut up|stop talking|pause)$/.test(t)){stopSpeaking();s.handsFree=false;s.startWake?.();return;}
  if(/\b(stop listening|thats all|that is all|thats it|that is it|end (the )?conversation|stop (the )?conversation|no thanks|goodbye|bye)\b|^(thank you|thanks)( very much)?$/.test(t)){s.handsFree=false;say(`My pleasure${s.name?`, ${s.name}`:""}! I’m here whenever you need me. Just say hey S T C.`,()=>s.startWake?.());return;}
  if(/\b(close|minimi[sz]e|hide|exit)\b.*\b(chat|assistant|window)\b|^(close|exit)$/.test(t)){s.handsFree=false;stopSpeaking();s.closeChat?.();s.startWake?.();return;}
  if(/\b(repeat|say (that|it) again|read (that|it)? ?again|again please|pardon|what did you say)\b/.test(t)){reply(s.lastSpoken||"");return;}
  if(/\b(mute|turn off|switch off|disable)\b.*\b(voice|speech|sound|reading|talking)\b/.test(t)){setSpeakOn(false);write(KEY_SPEAK,"0");return;}
  if(/\b(unmute|turn on|switch on|enable)\b.*\b(voice|speech|sound|reading|talking)\b|^(read|speak) (aloud|to me)$/.test(t)){setSpeakOn(true);write(KEY_SPEAK,"1");s.speakOn=true;reply("Voice replies are on.");return;}
  if(/^(main )?menu$|\b(start over|go back to (the )?menu|show (me )?(the )?(topics|menu)|back to start)\b/.test(t)){const m=panel?.querySelector(".akg-menu");if(m){m.click();return;}}
  // page navigation: "go to devices", "take me to roaming", "open pay bill"
  const nav=t.match(/^(?:please )?(?:go to|take me to|scroll to|navigate to|jump to|bring me to|show me the|open the|open|show the)\s+(.+?)(?:\s+(?:section|page|tab|please))*$/);
  // while talking on the launcher, "show me …" is a question for stc AI, not page navigation
  if(nav&&!(s.converse&&/^(?:please )?show\b/.test(t))){const topic=findTopic(nav[1]);if(topic){const label=topic.title.replace(/^./,c=>c.toUpperCase());
   if(topic.service&&/^(?:open|show)/.test(t)||topic.service&&!topic.hash)runAction(topic);else goTo(topic);
   track("assistant_voice_navigate",{target:topic.id});reply(`Here is ${label}. ${topic.brief}`);return;}}
  if(panel){
   // speak an option: the newest enabled buttons in the conversation (or the welcome topics)
   const rows=[...panel.querySelectorAll(".akg-body > .akg-row.is-bot, .akg-body > .akg-ai")];
   let pool=[];for(const row of rows.reverse()){const b=[...row.querySelectorAll(".akg-chips button:not(:disabled), .akg-brands button:not(:disabled), .ak-followups button:not(:disabled), .akg-card .akg-btn, .akg-card .akg-link")];if(b.length){pool=b;break;}}
   const welcome=[...panel.querySelectorAll(".akg-start button")];if(!pool.length)pool=welcome;
   const ord={first:0,"1st":0,one:0,second:1,"2nd":1,two:1,third:2,"3rd":2,three:2,fourth:3,"4th":3,four:3,fifth:4,"5th":4,five:4,last:-1};
   const o=t.match(/^(?:the |option |number )*(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last|one|two|three|four|five)(?: one| option| choice)?$/);
   let hit=null;
   if(o&&pool.length)hit=ord[o[1]]===-1?pool.at(-1):pool[ord[o[1]]];
   if(!hit){const yes=/^(yes|yeah|yep|sure|ok|okay|correct)\b/.test(t),no=/^(no|nope|nah|not really)\b/.test(t);
    if(yes||no)hit=pool.find(b=>new RegExp(`^${yes?"yes":"no"}\\b`).test(norm(labelOf(b))));}
   if(!hit){let best=0;for(const b of pool){const l=norm(labelOf(b));if(!l)continue;let sc=0;
     if(l===t)sc=100;else if(t.length>=3&&l.includes(t))sc=60+t.length/l.length*20;else if(l.length>=3&&t.includes(l))sc=55+l.length;
     else{const words=l.split(" ").filter(w=>w.length>2&&!/^(the|and|for|plans?|with)$/.test(w));const got=words.filter(w=>t.split(" ").includes(w)).length;if(words.length&&got/words.length>=.6)sc=30+got*5;}
     if(sc>best){best=sc;hit=b;}}
    if(best<30)hit=null;}
   if(hit){track("assistant_voice_option",{label:labelOf(hit).slice(0,60)});hit.click();return;}
   // anything else is a question for the assistant
   const input=panel.querySelector(".akg-composer input");
   if(input){const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set;set.call(input,raw);input.dispatchEvent(new Event("input",{bubbles:true}));
    setTimeout(()=>{const send=panel.querySelector("#akg-send");if(send&&!send.disabled)send.click();else panel.querySelector(".akg-composer")?.requestSubmit?.();},60);return;}
  }
  // talking on the launcher: the launcher sends it to stc AI and shows the reply there
  if(s.converse){s.converse(raw);return;}
  // chat closed: open it and ask
  s.openChat?.();window.dispatchEvent(new CustomEvent("stc-ai-open-chat",{detail:{query:raw}}));
 },[s,say,reply,stopSpeaking]);
 s.handle=handle;

 /* ---------- "Hey stc" wake phrase ---------- */
 const startWake=useCallback(()=>{
  const R=Rec();if(!R||!s.wakeOn||s.wakeRec||document.visibilityState!=="visible")return;
  const r=new R();s.wakeRec=r;r.lang="en-US";r.continuous=true;r.interimResults=true;
  r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){
   if(e.results[i].isFinal&&Date.now()<(s.answerUntil||0)){const a=norm(e.results[i][0].transcript);
    if(/^(yes|yeah|yep|yes please|sure|ok|okay|go|go there|show me|open it|take me there)\b/.test(a)){s.answerUntil=0;track("assistant_voice_question_yes");s.onYes?.();return;}
    if(/^(no|nope|no thanks|next|skip)\b/.test(a)){s.answerUntil=0;s.onNo?.();return;}}
   const heard=e.results[i][0].transcript,final=e.results[i].isFinal,m=wakeMatch(heard,final);
   if(final)console.info(`[stc AI] heard: "${heard}"${m?" → wake":""}`);
   if(m&&(final||!m.rest)){s.wakeRec=null;try{r.abort();}catch{}s.onWake(e.results[i].isFinal?m.rest:"");return;}}};
  r.onstart=()=>{setWakeLive(true);console.info("[stc AI] listening for “Hey stc”");};
  r.onerror=e=>{if(e.error!=="no-speech"&&e.error!=="aborted")console.warn("[stc AI] wake listener:",e.error);
   if(e.error==="not-allowed"||e.error==="service-not-allowed"){s.wakeRec=null;s.wakeBlocked=true;setWakeLive(false);
    setNote("Allow the microphone for this site so I can hear “Hey stc”.");
    // try again after the next click or key press (some browsers only allow the mic after one)
    const retry=()=>{s.wakeBlocked=false;removeEventListener("pointerdown",retry,true);removeEventListener("keydown",retry,true);setTimeout(()=>s.startWake?.(),50);};
    addEventListener("pointerdown",retry,true);addEventListener("keydown",retry,true);}};
  r.onend=()=>{setWakeLive(false);if(s.wakeRec===r){s.wakeRec=null;if(s.wakeOn&&!s.wakeBlocked)setTimeout(()=>s.startWake(),350);}};
  try{r.start();}catch{s.wakeRec=null;setWakeLive(false);}
 },[s]);
 const stopWake=useCallback(()=>{const r=s.wakeRec;s.wakeRec=null;setWakeLive(false);try{r?.abort();}catch{}},[s]);
 s.startWake=startWake;s.stopWake=stopWake;

 s.onWake=rest=>{
  track("assistant_voice_wake");s.handsFree=true;s.misses=0;setSpeakOn(true);s.speakOn=true;
  const wasOpen=s.open;if(s.converse&&!wasOpen)s.converse("");else s.openChat?.();
  if(rest&&rest.split(" ").length>1){setTimeout(()=>s.handle(rest),wasOpen?50:700);return;}
  setTimeout(()=>say(wasOpen||s.converse?`${s.name?`Hey ${s.name}!`:"Hi!"} I’m listening. What can I help you with?`:`${(s.greeting||"Hello").replace(/\bI['’]m stc AI, your stc assistant\.\s*/i,"I’m S T C A I. ")} You can say prepaid plans, postpaid plans, vouchers, roaming, or ask me anything.`,()=>s.listen()),wasOpen?0:500);
 };

 /* Alt+A anywhere: open the chat and start talking (keyboard and screen-reader friendly). */
 useEffect(()=>{if(!enabled)return;
  const key=e=>{if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code==="KeyA"){e.preventDefault();track("assistant_voice_shortcut");setActive(true);s.onWake("");}};
  addEventListener("keydown",key);return()=>removeEventListener("keydown",key);},[enabled,s]);

 /* The browser needs one click, tap or key press before it may listen or speak. */
 useEffect(()=>{if(!enabled||active)return;const evs=["mousedown","pointerup","touchend","keydown"];
  const on=e=>{if(e.type==="keydown"&&/^(Alt|Shift|Control|Meta|CapsLock|Tab|Escape)$/.test(e.key))return;setActive(true);};
  evs.forEach(t=>addEventListener(t,on,true));return()=>evs.forEach(t=>removeEventListener(t,on,true));},[enabled,active]);

 useEffect(()=>{if(!enabled)return;if(wakeOn&&active&&!listening&&!speaking)startWake();else if(!wakeOn||listening||speaking)stopWake();},[enabled,wakeOn,active,listening,speaking,startWake,stopWake]);
 useEffect(()=>{const vis=()=>{if(document.visibilityState!=="visible"){stopWake();stopSpeaking();}else if(s.wakeOn)startWake();};document.addEventListener("visibilitychange",vis);return()=>{document.removeEventListener("visibilitychange",vis);stopWake();try{s.rec?.abort();}catch{}};},[s,startWake,stopWake,stopSpeaking]);
 useEffect(()=>{if(!open){s.handsFree=false;try{s.rec?.abort();}catch{}stopSpeaking();}},[open,s,stopSpeaking]);

 /* ---------- read new replies aloud ---------- */
 useEffect(()=>{
  if(!enabled||!open)return;
  let panel=null,obs=null,timer=0,seen=new WeakSet();
  const scan=()=>{if(!panel)return;
   if(panel.querySelector(".akg-typing, .ak-loading")){timer=setTimeout(scan,400);return;}
   const fresh=[...panel.querySelectorAll(".akg-body > .akg-row.is-bot, .akg-body > .akg-ai")].filter(n=>!seen.has(n));
   // an AI segment grows in place: re-read it when its answer arrives
   const grown=[...panel.querySelectorAll(".akg-body > .akg-ai")].filter(n=>seen.has(n)&&n.dataset.akvCount!==String(n.querySelectorAll(".ak-answer").length));
   const nodes=[...fresh,...grown];nodes.forEach(n=>{seen.add(n);if(n.classList.contains("akg-ai"))n.dataset.akvCount=String(n.querySelectorAll(".ak-answer").length);});
   const text=nodes.map(n=>n.classList.contains("akg-ai")&&!n.querySelector(".ak-answer")?"":describe(n)).filter(Boolean).join(" ");
   if(text)s.reply(text);
  };
  const attach=()=>{panel=document.querySelector(".ak-chat.akg");if(!panel){timer=setTimeout(attach,150);return;}
   panel.querySelectorAll(".akg-body > .akg-row.is-bot, .akg-body > .akg-ai").forEach(n=>{seen.add(n);if(n.classList.contains("akg-ai"))n.dataset.akvCount=String(n.querySelectorAll(".ak-answer").length);});
   obs=new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(scan,550);});obs.observe(panel,{childList:true,subtree:true});};
  attach();
  return()=>{clearTimeout(timer);obs?.disconnect();};
 },[enabled,open,s]);

 const toggleSpeak=useCallback(()=>{const v=!s.speakOn;setSpeakOn(v);s.speakOn=v;write(KEY_SPEAK,v?"1":"0");track("assistant_voice_replies",{on:v});if(!v)stopSpeaking();},[s,say,stopSpeaking]);
 const toggleWake=useCallback(async()=>{
  const v=!s.wakeOn;
  if(v){if(!Rec()){setNote("“Hey stc” needs Chrome, Edge or Safari.");return;}
   try{const m=await navigator.mediaDevices?.getUserMedia?.({audio:true});m?.getTracks().forEach(x=>x.stop());}catch{setNote("Microphone access is blocked. Allow the microphone for this site to use “Hey stc”.");return;}
   setNote("");}
  setWakeOn(v);s.wakeOn=v;if(v)setActive(true);write(KEY_WAKE,v?"1":"0");track("assistant_voice_wake_toggle",{on:v});
  if(!v)stopWake();
 },[s,say,stopWake]);
 const mic=useCallback(()=>{setActive(true);if(listening){stopListening();return;}s.handsFree=true;s.misses=0;if(!s.speakOn){setSpeakOn(true);s.speakOn=true;}track("assistant_voice_mic");listen();},[s,listening,listen,stopListening]);

 /* Launcher conversation: while set, what the visitor says goes to fn(text) instead of opening the chat. */
 const converse=useCallback(fn=>{s.converse=fn;},[s]);
 const endTalk=useCallback(()=>{s.handsFree=false;try{s.rec?.abort();}catch{}stopSpeaking();s.startWake?.();},[s,stopSpeaking]);

 return {supported,speakOn,wakeOn,wakeLive,announce,listening,speaking,heard,note,setNote,toggleSpeak,toggleWake,mic,stopListening,stopSpeaking,reply,converse,endTalk,level};
}

const P={mic:"M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",vol:"M4 10h4l5-4v12l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12",mute:"M4 10h4l5-4v12l-5-4H4zM17 9l5 6M22 9l-5 6",stop:"M7 7h10v10H7z",ear:"M8 10a4 4 0 1 1 8 0c0 3-3 3.5-3 6.5a2.5 2.5 0 0 1-5 0M10.5 10a1.5 1.5 0 0 1 3 0"};
export const VIcon=({name})=> <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name]}/></svg>;

/* Mic button for the composer */
export function MicButton({voice}){
 if(!voice.supported.stt)return null;
 return <button type="button" className={`akv-mic ${voice.listening?"is-on":""}`} onClick={voice.mic} aria-pressed={voice.listening} aria-label={voice.listening?"Stop listening":"Speak to stc AI"} title={voice.listening?"Stop listening":"Speak to stc AI"}><VIcon name={voice.listening?"stop":"mic"}/></button>;
}
/* Speaker toggle for the chat header */
export function SpeakButton({voice}){
 if(!voice.supported.tts)return null;
 return <button type="button" className={voice.speakOn?"is-on":""} onClick={voice.toggleSpeak} aria-pressed={voice.speakOn} aria-label={voice.speakOn?"Mute voice replies":"Unmute voice replies"} title={voice.speakOn?"Voice replies on (voice mode starts with “Hey stc” or Alt+A)":"Voice replies muted"}><VIcon name={voice.speakOn?"vol":"mute"}/></button>;
}
/* Hands-free strip under the header + live "listening" bar */
export function VoiceStrip({voice}){
 return <>
  {voice.supported.stt&&<div className="akv-strip"><span className="akv-strip-ico"><VIcon name="ear"/></span><span className="akv-strip-txt"><strong>Hands-free</strong> Say “Hey stc” or press <kbd>Alt</kbd>+<kbd>A</kbd></span>
   <button type="button" role="switch" aria-checked={voice.wakeOn} className={`akv-switch ${voice.wakeOn?"is-on":""}`} onClick={voice.toggleWake} aria-label="Hands-free: listen for Hey stc"><i/></button></div>}
  <div className="akv-live" aria-live="assertive" role="status">
   {voice.listening&&<div className="akv-bar"><span className="akv-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span><span className="akv-bar-txt">{voice.heard||"Listening… say a question, an option or “go to devices”"}</span><button type="button" onClick={voice.stopListening}>Stop</button></div>}
   {!voice.listening&&voice.heard&&<div className="akv-bar is-heard"><span className="akv-bar-txt">“{voice.heard}”</span></div>}
   {!voice.listening&&voice.speaking&&<div className="akv-bar is-speaking"><span className="akv-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span><span className="akv-bar-txt">stc AI is speaking</span><button type="button" onClick={voice.stopSpeaking}>Stop</button></div>}
   {voice.note&&!voice.listening&&<p className="akv-note">{voice.note}<button type="button" onClick={()=>voice.setNote("")} aria-label="Dismiss">✕</button></p>}
  </div>
 </>;
}
/* Small indicator next to the launcher while the wake phrase is listening and the chat is closed */
export function WakeBadge({voice,onOpen}){
 if(!voice.wakeOn)return null;
 return <button type="button" className="akv-badge" onClick={onOpen} title="Listening for “Hey stc”. Click to open the chat." aria-label="Hands-free is on: listening for Hey stc. Open chat"><span className="akv-badge-dot"/><VIcon name="mic"/><span>Say “Hey stc”</span></button>;
}

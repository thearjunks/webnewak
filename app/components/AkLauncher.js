"use client";
import {useEffect,useRef,useState} from "react";
import AkBot from "./AkBot";
import AkBot3D from "./AkBot3D";
import {tidy,clip} from "./AkVoice";

/*
 Floating stc AI assistant: the 3D AK character with a time-aware greeting pill.
 After a while (or when clicked) it asks "Are you looking for…?" with every part of the AK page.
 Picking a topic shows a short brief and scrolls the page to that section; anyone can also type and chat.
*/
const HOME="/en/AK-home1";
const TOPICS=[
 {group:"Do it now",items:[
  {id:"new-line",icon:"sim",title:"Get a new line",sub:"Prepaid, postpaid & eSIM",brief:"Choose a prepaid, postpaid, youth or internet plan, pick your number and get your SIM delivered, collected in store or as an eSIM.",facts:["Delivered or ready in store","eSIM activates instantly"],service:"new-line",scroll:"quick-actions",cta:"Start"},
  {id:"pay",icon:"pay",title:"Pay bill",sub:"Quick Pay",brief:"Pay any stc postpaid bill in seconds. No login needed: enter the number, pick an amount and continue securely.",facts:["KNET, card or Google Pay","Pay for any stc number"],hash:"pay",cta:"Pay now"},
  {id:"topup",icon:"topup",title:"Recharge",sub:"Prepaid credit",brief:"Top up any prepaid line with the amount you choose, straight from the page.",facts:["Any amount from KD 1","No login needed"],hash:"recharge",cta:"Recharge"},
  {id:"switch",icon:"switch",title:"Switch to stc",sub:"Keep your number",brief:"Move to stc and keep your current number. Choose a plan and we handle the transfer.",facts:["Keep your number","Pick prepaid or postpaid"],service:"switch",scroll:"quick-actions",cta:"Switch now"},
  {id:"esim",icon:"esim",title:"Get an eSIM",sub:"Digital SIM",brief:"Get a digital SIM on your eSIM-ready phone, with no plastic card and no waiting.",facts:["Activates in minutes","Works on eSIM phones"],service:"esim",scroll:"quick-actions",cta:"Get eSIM"},
  {id:"civil",icon:"id",title:"Update civil ID",sub:"Keep your line active",brief:"Keep your line active by updating your Civil ID details online.",facts:["Takes a minute","Avoid service interruption"],service:"civil",scroll:"quick-actions",cta:"Update now"},
  {id:"stores",icon:"store",title:"Find a store",sub:"Branches & hours",brief:"Find the nearest stc store by governorate, with opening hours.",facts:["Every governorate","Opening hours listed"],service:"stores",scroll:"quick-actions",cta:"Find a store"},
  {id:"track",icon:"clock",title:"Track order",sub:"Delivery & pickup status",brief:"Check where your order is with your order number and mobile number.",facts:["Delivery and pickup","Live status timeline"],service:"track",scroll:"quick-actions",cta:"Track order"},
 ]},
 {group:"Explore stc",items:[
  {id:"plans",icon:"plan",title:"Find your perfect plan",sub:"Every stc plan in one place",brief:"Prepaid, postpaid, internet, youth, Traveller eSIM, roaming bundles, home 5G, fiber and VIP, with full benefits, prices and compare.",facts:["Compare any plans side by side","Prepaid go plans from KD 5"],hash:"plans",cta:"See plans"},
  {id:"customize",icon:"switch",title:"Build a plan that fits you",sub:"Customize your plan",brief:"Start from any plan, then choose the length, lines, number, add-ons and delivery. Your price updates as you go.",facts:["Clear price breakdown","Order right on the page"],hash:"customize-plan",cta:"Customize"},
  {id:"ask",icon:"spark",title:"Not sure where to start?",sub:"Ask stc AI",brief:"Tell stc AI what you need in your own words and it finds the right plan, device or answer from stc’s website.",facts:["Answers from stc content","No sign-in needed"],hash:"ask-ai",cta:"Ask stc AI",chat:true},
  {id:"offers",icon:"gift",title:"Latest offers",sub:"Curated for you",brief:"New devices, rewards and experiences from stc Kuwait, including qitaf rewards.",facts:["Device and plan deals","Earn and redeem qitaf"],hash:"offers",cta:"See offers"},
  {id:"devices",icon:"phone",title:"Shop trending devices",sub:"Phones, tablets & more",brief:"The latest smartphones, tablets, routers, gaming and accessories, filtered by brand. Pay monthly, with zeed or cash.",facts:["Filter by brand","Monthly prices shown"],hash:"devices",cta:"Shop devices"},
  {id:"own",icon:"switch",title:"Make your next device easier to own",sub:"Trade-in & stc protect",brief:"Trade in your old phone for stc credit at a branch, and keep your new device covered with stc protect.",facts:["Credit for new commitments, devices or bills","Cover for your new device"],hash:"trade-in",cta:"See how"},
  {id:"zeed",icon:"pay",title:"Spread the cost monthly with zeed",sub:"Flexible instalments",brief:"Add your favourite device to your plan and pay in flexible monthly instalments with zeed.",facts:["Monthly instalments","On popular smartphones"],hash:"zeed",cta:"Explore zeed"},
  {id:"internet",icon:"home",title:"Internet that fits your life",sub:"baity 5G & fiber",brief:"Answer two quick questions and we point you to home 5G, fiber or a portable FULL 5G router.",facts:["baity 5G from KD 15/month","Fiber for gaming homes"],hash:"home-internet",cta:"Find my internet"},
  {id:"roaming",icon:"globe",title:"Travelling abroad",sub:"Roaming made simple",brief:"Type the country you’re visiting to see the prepaid and postpaid bundles that work there, with activation codes.",facts:["139 countries covered","GCC, Türkiye and global bundles"],hash:"roaming",cta:"Search a country"},
  {id:"more",icon:"star",title:"More value with stc",sub:"New & existing customers",brief:"Buy, manage, switch and get support, all in one place. Choose New customer or Existing customer to see what fits you.",facts:["New customer offers","Tools for existing lines"],hash:"more-value",cta:"Explore"},
  {id:"vouchers",icon:"gift",title:"A little more rewarding",sub:"eVouchers & gift cards",brief:"Gaming, entertainment and shopping cards delivered digitally, for you or as a gift.",facts:["Delivered instantly","Gaming, entertainment, shopping"],hash:"vouchers",cta:"Browse gift cards"},
  {id:"app",icon:"phone",title:"Your whole stc world, in one app",sub:"mystc KW",brief:"Recharge, pay, track usage and shop in the all-new mystc KW app on the App Store, Google Play and AppGallery.",facts:["Bills, usage and eStore","Exclusive app deals"],hash:"app",cta:"See the app"},
 ]},
];
export const ALL=TOPICS.flatMap(g=>g.items);
const PATHS={sim:"M8 3h8l4 4v14H4V7zM8 11h8v6H8zM12 11v6",pay:"M3 6h18v12H3zM3 10h18M7 15h4",topup:"M12 3v12m0 0 4-4m-4 4-4-4M5 21h14",switch:"M4 8h13l-3-3M20 16H7l3 3",esim:"M7 3h7l4 4v14H7zM10 10h5v7h-5z",id:"M3 6h18v12H3zM7 10h4M7 14h6M15 10h3v4h-3z",store:"M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6",clock:"M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",plan:"M5 3h10l4 4v14H5V3Zm4 5h3m-3 5h6m-6 4h6",spark:"m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z",gift:"M3 8h18v4H3V8Zm2 4v9h14v-9M12 8v13M12 8C4 8 6 1 9 3l3 5Zm0 0c8 0 6-7 3-5l-3 5Z",phone:"M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Zm3 17h4",home:"M3 11 12 4l9 7M5 10v10h14V10",globe:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18",star:"m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",arrow:"M5 12h14m-6-6 6 6-6 6",left:"M19 12H5m6-6-6 6 6 6",close:"m6 6 12 12M18 6 6 18",send:"M4 12 20 4l-6 16-3-7-7-1Z",call:"M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2",chat:"M21 11a9 9 0 0 1-9 9H3l2-4a9 9 0 1 1 16-5ZM8 10h8m-8 4h5",check:"m5 12 4.5 4.5L19 7"};
const I=({name,...p})=> <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}><path d={PATHS[name]||PATHS.spark}/></svg>;
const ASK_AFTER=60000; // ask "Are you looking for…?" after a minute on the page
const SEEN="akb-asked-v1";

function useGreetingWord(lang){
 const [word,setWord]=useState(lang==="ar"?"أهلاً":"Hello");
 useEffect(()=>{const tick=()=>{const h=Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuwait",hour:"2-digit",hourCycle:"h23"}).format(new Date()));
  setWord(lang==="ar"?(h<12?"صباح الخير":"مساء الخير"):h<12?"Good morning":h<17?"Good afternoon":"Good evening");};tick();const t=setInterval(tick,60000);return()=>clearInterval(t);},[lang]);
 return word;
}
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,section_id:"ak-assistant",journey_name:"ai_assistant",...detail}}));}catch{}};

/* Go to a section on the AK page (scrolls and opens the right tab), or open the AK page there. */
export function goTo(topic){
 const onAk=!!document.getElementById("akh-hero")||!!document.querySelector(".akh-page");
 if(!onAk){if(topic.chatQuery){try{sessionStorage.setItem("akb-chat-query",topic.chatQuery);}catch{}}location.href=`${HOME}#${topic.service?`service-${topic.service}`:topic.hash}`;return;}
 const hash=topic.hash||topic.scroll;
 if(hash){const a=document.createElement("a");a.href=`#${hash}`;a.style.display="none";document.body.appendChild(a);a.click();a.remove();}
}
export function runAction(topic){
 const onAk=!!document.querySelector(".akh-page");
 if(topic.service){if(onAk)window.dispatchEvent(new CustomEvent("akh-open-service",{detail:{id:topic.service}}));else location.href=`${HOME}#service-${topic.service}`;return;}
 goTo(topic);
}


/* Rotating questions in the greeting pill: each one jumps to its section and starts the matching chat. */
const QUESTIONS=[
 {id:"q-prepaid",text:"Looking for a prepaid plan?",hash:"plans-prepaid",chatQuery:"I need a prepaid plan"},
 {id:"q-customize",text:"Want to build your own plan?",hash:"customize-plan",chatQuery:"Help me customize a plan"},
 {id:"q-devices",text:"Looking for the latest phones?",hash:"devices",chatQuery:"Show me the latest smartphones at stc"},
 {id:"q-vouchers",text:"Need a gift card or voucher?",hash:"vouchers",chatQuery:"I want a gift card voucher"},
 {id:"q-roaming",text:"Travelling abroad soon?",hash:"roaming",chatQuery:"I'm travelling abroad"},
 {id:"q-internet",text:"Need faster internet at home?",hash:"home-internet",chatQuery:"Which home internet is best for me?"},
 {id:"q-pay",text:"Paying a bill or recharging?",hash:"pay",chatQuery:"How do I pay my stc bill or recharge?"},
 {id:"q-postpaid",text:"Thinking about postpaid?",hash:"plans-postpaid",chatQuery:"I need a postpaid plan"},
];
/* What to ask when someone seems stuck, based on the section they are looking at. */
const STUCK={
 "akh-plans":{where:"plans",help:"Help me pick a plan",query:"I need a prepaid plan"},
 "akh-customize":{where:"Customize your plan",help:"Help me finish my plan",query:"Help me customize a plan"},
 "akh-devices":{where:"devices",help:"Help me choose a phone",query:"Help me choose a smartphone"},
 "akh-own":{where:"trade-in and zeed",help:"Explain trade-in and zeed",query:"How do stc trade-in and zeed work?"},
 "akh-roaming":{where:"roaming",help:"Find a bundle for my trip",query:"I'm travelling abroad"},
 "akh-vouchers":{where:"gift cards",help:"Help me find a voucher",query:"I want a gift card voucher"},
 "akh-internet":{where:"home internet",help:"Which home internet suits me?",query:"Which home internet is best for me?"},
 "akh-assist":{where:"Quick Pay",help:"Help me pay or recharge",query:"How do I pay my stc bill or recharge?"},
 "akh-more":{where:"More value with stc",help:"What can stc do for me?",query:"What can stc offer me as a customer?"},
};
const IDLE_AFTER=45000,MAX_IDLE_PROMPTS=2,ROTATE_EVERY=7000;
/* First visit in this browser: decided once per page load, so the launcher and the voice welcome agree. */
const FIRST_KEY="akb-first-visit-done";let firstCache;
export function isFirstVisit(){if(firstCache===undefined){try{firstCache=localStorage.getItem(FIRST_KEY)!=="1";if(firstCache)localStorage.setItem(FIRST_KEY,"1");}catch{firstCache=false;}}return firstCache;}
/* AK "says" a line: words arrive one after another as the card leaves its hand. */
const Words=({text})=>String(text).split(" ").map((w,i)=><span key={i} className="akb-w" style={{"--i":i}}>{w}{" "}</span>);
/* Talking with AK on the launcher: short, readable/speakable version of a reply. */
const plain=t=>String(t||"").replace(/\[\d+\]/g,"").replace(/\*\*/g,"").replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").replace(/^#{1,3}\s/gm,"").replace(/^\s*[-*]\s+/gm,"");
const brief=m=>m?clip(plain(m.text).split(/\n\s*\n/)[0].replace(/\s*\n\s*/g," ").trim(),240):"";
const cardCount=m=>(m?.sources||[]).filter(x=>["device","plan","partner","voucher"].includes(x.kind)).length;
const speechFor=m=>{const n=cardCount(m);return `${tidy(brief(m))}${n>1?` I found ${n} options. Say open chat to see them.`:n===1?" Say open chat to see it.":""}`;};
/* How AK looks for each moment of the conversation. */
function faceFor(phase,reply){
 if(phase==="thinking")return "think";
 if(reply&&(reply.error||reply.noAnswer))return "confused";
 if(phase==="idle"&&cardCount(reply)>0)return "idea";
 return "happy";
}
/* Text that types itself out (instantly for reduced motion). */
function Typed({text}){
 const [n,setN]=useState(0);
 useEffect(()=>{if(matchMedia("(prefers-reduced-motion: reduce)").matches){setN(text.length);return;}setN(0);let i=0;const t=setInterval(()=>{i+=2;setN(i);if(i>=text.length)clearInterval(t);},28);return()=>clearInterval(t);},[text]);
 return <>{text.slice(0,n)}{n<text.length&&<i className="akb-caret" aria-hidden="true"/>}</>;
}
const Eq=()=> <span className="akb-eq" aria-hidden="true"><i/><i/><i/><i/><i/></span>;
const sectionInView=()=>{const ids=Object.keys(STUCK);let best=null,area=0;ids.forEach(id=>{const el=document.getElementById(id);if(!el||!el.getClientRects().length)return;const r=el.getBoundingClientRect();const v=Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top));if(v>area){area=v;best=id;}});return area>innerHeight*.3?best:null;};
export default function AkLauncher({lang="en",onOpenChat,onAsk,launcherRef,wake=false,announce=null,voice=null,session=null,name=""}){
 const timeWord=useGreetingWord(lang),ar=lang==="ar",word=name?`Hey ${name}!`:timeWord;
 // One-off messages handed over from other pages (cart, order) or a welcome back for signed-in customers.
 const [note,setNote]=useState(null);
 useEffect(()=>{let n=null;try{const raw=JSON.parse(sessionStorage.getItem("akb-note")||"null");if(raw&&Date.now()-raw.at<10*60*1000)n=raw.text;sessionStorage.removeItem("akb-note");}catch{}
  if(!n&&name){try{const k=`akb-hello-${name}`;if(!sessionStorage.getItem(k)){sessionStorage.setItem(k,"1");n="Welcome back. How can I help you today?";}}catch{}}
  if(!n)return;setNote(n);const t=setTimeout(()=>setNote(null),9000);return()=>clearTimeout(t);},[name]);
 const [pop,setPop]=useState(false),[topic,setTopic]=useState(null),[text,setText]=useState(""),[nudge,setNudge]=useState(false),[waving,setWaving]=useState(true);
 const [mode,setMode]=useState("topics"),[stuckAt,setStuckAt]=useState(null),[q,setQ]=useState(0),[paused,setPaused]=useState(false),[spinning,setSpinning]=useState(false);
 const card=useRef(null),input=useRef(null),userOpened=useRef(false),popRef=useRef(false);popRef.current=pop;
 // Voice conversation right here on the launcher (same session as the full chat).
 const [talk,setTalk]=useState(false),talkFrom=useRef(0),spokenId=useRef(null),msgsRef=useRef([]);
 const msgs=session?.messages||[];msgsRef.current=msgs;
 const canTalk=!!(voice&&session&&voice.supported.stt);
 const enterTalk=()=>{setTalk(t=>{if(!t){talkFrom.current=msgsRef.current.length;spokenId.current=[...msgsRef.current].reverse().find(m=>m.role==="assistant")?.id||null;}return true;});setPop(false);setIntro(null);};
 const sessionRef=useRef(session);sessionRef.current=session;
 useEffect(()=>{
  if(!canTalk)return;
  voice.converse(text=>{enterTalk();const t=String(text||"").trim();if(!t)return;
   if(/\b(open|show|see)\b.*\b(chat|results?|them|it|options|cards)\b/i.test(t)){track("assistant_voice_open_chat");voice.endTalk();onOpenChat();return;}
   track("assistant_question_sent",{from:"launcher_voice"});sessionRef.current?.send(t);});
  return()=>voice.converse(null);
 },[canTalk]);
 const exchange=msgs.slice(talkFrom.current),lastUser=[...exchange].reverse().find(m=>m.role==="user"),reply=[...exchange].reverse().find(m=>m.role==="assistant");
 const replyAfterUser=reply&&exchange.lastIndexOf(reply)>exchange.lastIndexOf(lastUser)?reply:null;
 // read each new reply aloud, then keep listening (hands-free) through voice.reply
 useEffect(()=>{if(!talk||!replyAfterUser||replyAfterUser.id===spokenId.current)return;spokenId.current=replyAfterUser.id;voice.reply(speechFor(replyAfterUser));},[talk,replyAfterUser?.id]);
 const phase=voice?.listening?"listening":talk&&session?.busy?"thinking":voice?.speaking?"speaking":"idle";
 const endTalk=()=>{voice?.endTalk();setTalk(false);track("assistant_voice_ended",{from:"launcher"});};
 const startTalk=()=>{track("assistant_voice_mic",{from:"launcher"});if(voice.listening){voice.stopListening();return;}enterTalk();voice.mic();};
 const spin=()=>{setSpinning(false);requestAnimationFrame(()=>setSpinning(true));setTimeout(()=>setSpinning(false),1400);};
 // Wave hello on arrival, then a 3D turnaround every so often.
 useEffect(()=>{const w=setTimeout(()=>setWaving(false),2600);const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;const t=reduce?null:setInterval(()=>{if(!popRef.current)spin();},16000);return()=>{clearTimeout(w);if(t)clearInterval(t);};},[]);
 // Every page load: wave and introduce, then invite, then start the rotating questions.
 const [intro,setIntro]=useState(null),[first,setFirst]=useState(false),[readyQ,setReadyQ]=useState(false);
 // How the questions are presented: AK hands each one over with a gesture; the card tucks away while the visitor
 // scrolls and rests after one round, so browsing is never interrupted (hover AK to see it again).
 const [gesture,setGesture]=useState(null),[tucked,setTucked]=useState(false),[rest,setRest]=useState(false),shown=useRef(0);
 useEffect(()=>{let t=0;const on=()=>{setTucked(true);clearTimeout(t);t=setTimeout(()=>setTucked(false),2200);};addEventListener("scroll",on,{passive:true});return()=>{removeEventListener("scroll",on);clearTimeout(t);};},[]);
 const wasTucked=useRef(false);useEffect(()=>{if(wasTucked.current&&!tucked)setGesture({name:"nod",at:Date.now()});wasTucked.current=tucked;},[tucked]);
 useEffect(()=>{
  if(ar)return;
  const first=isFirstVisit();setFirst(first);
  if(!first){const t=setTimeout(()=>setReadyQ(true),2500);return()=>clearTimeout(t);} // returning visitor: no greeting, questions start after a moment
  setIntro(0);track("assistant_intro_shown");setGesture({name:"greet",at:Date.now()});
  const a=setTimeout(()=>{setIntro(1);setGesture({name:"present",at:Date.now()});if(announceRef.current?.("Let me know, are you looking for any of these?"))invited.current=true;},4200),b=setTimeout(()=>{setIntro(null);setQ(0);setReadyQ(true);},8800);
  return()=>{clearTimeout(a);clearTimeout(b);};
 },[ar]);
 // Rotate the greeting questions (paused on hover/focus and for reduced motion).
 const heardRef=useRef(null),invited=useRef(false),announceRef=useRef(announce);announceRef.current=announce;
 useEffect(()=>{
  if(ar||paused||intro!==null||talk||!readyQ||rest||tucked||note)return;
  if(!heardRef.current)heardRef.current=new Set(); // each question is read once per page load
  const item=QUESTIONS[q],nextQ=()=>{shown.current++;if(shown.current>=QUESTIONS.length){setRest(true);return;}setQ(i=>(i+1)%QUESTIONS.length);};let alive=true,t=0;
  setGesture({name:"present",at:Date.now()});
  // read every question aloud once per visit (for people who can't see the screen), then rotate silently
  const spoke=!heardRef.current.has(item.id)&&announceRef.current?.(invited.current?item.text:`Let me know, are you looking for any of these? ${item.text}`,{yes:()=>{if(alive)askQuestion(item);},no:()=>{if(alive)nextQ();}},()=>{if(alive)t=setTimeout(nextQ,wake?6000:2500);});
  if(spoke){heardRef.current.add(item.id);invited.current=true;}
  else if(!matchMedia("(prefers-reduced-motion: reduce)").matches)t=setTimeout(nextQ,ROTATE_EVERY);
  return()=>{alive=false;clearTimeout(t);};
 },[ar,paused,intro,q,wake,talk,readyQ,rest,tucked,note]);
 // Ask "Are you looking for…?" once per visit after a minute on the page (never while typing in a form).
 useEffect(()=>{
  if(ar)return;let seen=false;try{seen=sessionStorage.getItem(SEEN)==="1";}catch{}if(seen)return;
  const t=setTimeout(()=>{if(document.documentElement.dataset.akc==="1"||popRef.current||document.querySelector(".ak-chat")||/^(input|textarea|select)$/i.test(document.activeElement?.tagName||""))return;userOpened.current=false;setMode("topics");setTopic(null);setPop(true);setNudge(true);setWaving(true);setTimeout(()=>setWaving(false),2600);try{sessionStorage.setItem(SEEN,"1");}catch{}track("assistant_prompt_shown",{trigger:"timer"});},ASK_AFTER);
  return()=>clearTimeout(t);
 },[ar]);
 // Idle check: no scroll, click or typing for a while means the visitor may be stuck.
 useEffect(()=>{
  if(ar)return;let last=Date.now(),count=0;try{count=Number(sessionStorage.getItem("akb-idle-count")||0);}catch{}
  const active=()=>{last=Date.now();};
  const evs=["pointermove","pointerdown","keydown","scroll","wheel","touchstart"];evs.forEach(e=>addEventListener(e,active,{passive:true}));
  const t=setInterval(()=>{
   if(document.documentElement.dataset.akc==="1"||count>=MAX_IDLE_PROMPTS||Date.now()-last<IDLE_AFTER||popRef.current||document.querySelector(".ak-chat")||document.hidden)return;
   if(/^(input|textarea|select)$/i.test(document.activeElement?.tagName||"")&&Date.now()-last<IDLE_AFTER*2)return;
   count++;try{sessionStorage.setItem("akb-idle-count",String(count));}catch{}last=Date.now();
   const at=sectionInView();userOpened.current=false;setStuckAt(at);setMode("stuck");setTopic(null);setPop(true);setNudge(true);spin();
   track("assistant_prompt_shown",{trigger:"idle",section:at||"page"});
  },5000);
  return()=>{evs.forEach(e=>removeEventListener(e,active));clearInterval(t);};
 },[ar]);
 useEffect(()=>{if(!pop)return;const k=e=>{if(e.key==="Escape"){setPop(false);launcherRef?.current?.focus();}};document.addEventListener("keydown",k);return()=>document.removeEventListener("keydown",k);},[pop,launcherRef]);
 // Move focus into the helper only when the visitor opened it; timed prompts never steal focus.
 useEffect(()=>{if(pop&&userOpened.current)requestAnimationFrame(()=>card.current?.querySelector(topic?".akb-brief h3":".akb-pop-head h2")?.focus({preventScroll:true}));},[pop,topic,mode]);

 const open=()=>{userOpened.current=true;setPop(false);setTopic(null);setNudge(false);track("assistant_opened",{from:"launcher"});onOpenChat();};
 const pick=t=>{userOpened.current=true;setMode("topics");setTopic(t);track("assistant_topic_selected",{topic:t.id,topic_title:t.title});goTo(t);};
 const send=e=>{e.preventDefault();const v=text.trim();if(!v)return;setText("");setPop(false);track("assistant_question_sent",{from:"launcher"});onAsk(v);};
 const askQuestion=item=>{track("assistant_question_clicked",{question:item.id});setPop(false);
  const onAk=!!document.querySelector(".akh-page");goTo(item);if(onAk)setTimeout(()=>onAsk(item.chatQuery),450);};
 const current=QUESTIONS[q],stuck=stuckAt?STUCK[stuckAt]:null;

 return <div className={`akb ${pop?"is-open":""}`} dir={ar?"rtl":"ltr"}>
  {pop&&<section ref={card} className="akb-pop" role="dialog" aria-label={ar?"مساعد stc الذكي":"stc AI assistant"}>
   <header className="akb-pop-head">
    <AkBot size={44} track={false} expression={mode==="stuck"&&!topic?"confused":"happy"}/>
    <div><small>{word}</small><h2 tabIndex={-1}>{topic?topic.title:mode==="stuck"?"Still there? Stuck with something?":nudge?"Are you looking for…?":"How can I help today?"}</h2></div>
    <button type="button" className="akb-x" onClick={()=>{setPop(false);launcherRef?.current?.focus();}} aria-label="Close"><I name="close"/></button>
   </header>
   <div className="akb-pop-body">
    {topic?<div className="akb-brief" key={topic.id}>
     <button type="button" className="akb-back" onClick={()=>setTopic(null)}><I name="left"/>All topics</button>
     <h3 tabIndex={-1}><span className="akb-ico"><I name={topic.icon}/></span>{topic.title}</h3>
     <p>{topic.brief}</p>
     <ul>{topic.facts.map(f=><li key={f}><I name="check"/>{f}</li>)}</ul>
     <p className="akb-scrolled"><I name="arrow"/>{topic.service?"Quick actions are highlighted on the page.":"We’ve taken you to this section on the page."}</p>
     <div className="akb-ctas">
      <button type="button" className="akb-btn" onClick={()=>{track("assistant_cta_clicked",{topic:topic.id});if(topic.chat){setPop(false);onOpenChat();}else{runAction(topic);if(topic.service)setPop(false);}}}>{topic.cta}<I name="arrow"/></button>
      <button type="button" className="akb-btn is-ghost" onClick={()=>{setPop(false);track("assistant_question_sent",{from:"topic",topic:topic.id});onAsk(`Tell me about ${topic.title.toLowerCase()}`);}}><I name="chat"/>Ask about this</button>
     </div>
    </div>
    :mode==="stuck"?<div className="akb-stuck">
     <p className="akb-stuck-lead">{stuck?`You’ve been on ${stuck.where} for a while. Can I help?`:"You’ve been here a while. Is something not working, or can’t you find what you need?"}</p>
     <div className="akb-list">
      {stuck&&<button type="button" onClick={()=>{track("assistant_stuck_option",{option:"section_help",section:stuckAt});setPop(false);onAsk(stuck.query);}}><span className="akb-ico is-coral"><I name="spark"/></span><span className="akb-txt"><strong>{stuck.help}</strong><small>AK will guide you step by step</small></span><I name="arrow" className="akb-go"/></button>}
      <button type="button" onClick={()=>{track("assistant_stuck_option",{option:"cant_find"});userOpened.current=true;setMode("topics");}}><span className="akb-ico"><I name="plan"/></span><span className="akb-txt"><strong>I can’t find what I need</strong><small>See everything on this page</small></span><I name="arrow" className="akb-go"/></button>
      <button type="button" onClick={()=>{track("assistant_stuck_option",{option:"chat"});setPop(false);onOpenChat();}}><span className="akb-ico"><I name="chat"/></span><span className="akb-txt"><strong>Something isn’t working</strong><small>Tell stc AI what happened</small></span><I name="arrow" className="akb-go"/></button>
      <button type="button" onClick={()=>{track("assistant_stuck_option",{option:"fine"});setPop(false);}}><span className="akb-ico"><I name="check"/></span><span className="akb-txt"><strong>I’m fine, thanks</strong><small>Just browsing</small></span></button>
     </div>
     <div className="akb-group"><p>Prefer a person?</p><div className="akb-contact"><a href="tel:102" onClick={()=>track("assistant_call_clicked")}><I name="call"/><span><strong>102</strong><small>From your stc line</small></span></a><a href="https://wa.me/96550055102" target="_blank" rel="noopener noreferrer" onClick={()=>track("assistant_whatsapp_clicked")}><I name="chat"/><span><strong>WhatsApp</strong><small>+965 5005 5102</small></span></a></div></div>
    </div>
    :<>{TOPICS.map(g=><div key={g.group} className="akb-group"><p>{g.group}</p>
      <div className={g.group==="Do it now"?"akb-chips":"akb-list"}>{g.items.map(t=><button key={t.id} type="button" onClick={()=>pick(t)}><span className="akb-ico"><I name={t.icon}/></span><span className="akb-txt"><strong>{t.title}</strong>{g.group!=="Do it now"&&<small>{t.sub}</small>}</span>{g.group!=="Do it now"&&<I name="arrow" className="akb-go"/>}</button>)}</div>
     </div>)}
     <div className="akb-group"><p>Talk to us</p><div className="akb-contact"><a href="tel:102" onClick={()=>track("assistant_call_clicked")}><I name="call"/><span><strong>102</strong><small>From your stc line</small></span></a><a href="https://wa.me/96550055102" target="_blank" rel="noopener noreferrer" onClick={()=>track("assistant_whatsapp_clicked")}><I name="chat"/><span><strong>WhatsApp</strong><small>+965 5005 5102</small></span></a></div></div>
    </>}
   </div>
   <form className="akb-ask" onSubmit={send}><input ref={input} value={text} onChange={e=>setText(e.target.value)} placeholder={mode==="stuck"?"Tell me what happened…":"Or type your question…"} aria-label="Ask stc AI" maxLength={500}/><button type="submit" aria-label="Send" disabled={!text.trim()}><I name="send"/></button></form>
   <button type="button" className="akb-full" onClick={()=>{setPop(false);onOpenChat();}}>Open full chat with stc AI<I name="arrow"/></button>
  </section>}
   <div className={`akb-launcher is-3d is-${phase} ${talk?"is-talking":""}`} onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)} onFocus={()=>setPaused(true)} onBlur={()=>setPaused(false)}>
   <div className={`akb-say ${!talk&&!ar&&intro===null&&!note&&(!readyQ||rest||tucked)&&!paused?"is-tucked":""}`}>
   {talk?<>
    {(voice.listening&&voice.heard||lastUser&&!voice.listening)&&<p className="akb-you" key={voice.listening?"heard":lastUser?.id}><small>You</small>{voice.listening?voice.heard:lastUser.text}</p>}
    <section className="akb-card" aria-label="Talking with stc AI">
     <header><span className={`akb-status is-${phase}`}>{phase==="listening"?<><Eq/>Listening…</>:phase==="thinking"?<><span className="akb-think" aria-hidden="true"><i/><i/><i/></span>Thinking…</>:phase==="speaking"?<><Eq/>Speaking…</>:<><i className="akb-dot" aria-hidden="true"/>stc AI</>}</span>
      <button type="button" className="akb-card-x" onClick={endTalk} aria-label="End voice conversation"><I name="close"/></button></header>
     <p className="akb-card-text" aria-live="polite">{phase==="listening"?(voice.heard?"Got it, keep going…":"Go ahead, I’m listening."):phase==="thinking"?"Finding the right answer for you…":replyAfterUser?<Typed text={brief(replyAfterUser)}/>:"Tap the mic and ask me anything about stc."}</p>
     {phase!=="listening"&&phase!=="thinking"&&<div className="akb-card-acts">
      {cardCount(replyAfterUser)>0&&<button type="button" className="is-main" onClick={()=>{voice.endTalk();onOpenChat();}}>See {cardCount(replyAfterUser)} result{cardCount(replyAfterUser)>1?"s":""}<I name="arrow"/></button>}
      {replyAfterUser?.followups?.slice(0,2).map(f=><button type="button" key={f} onClick={()=>{track("assistant_question_sent",{from:"launcher_followup"});session.send(f);}}>{f}</button>)}
      <button type="button" onClick={()=>{voice.endTalk();onOpenChat();}}><I name="chat"/>Open chat</button>
     </div>}
    </section>
   </>
   :note&&!ar?<button type="button" key="note" className="akb-pill is-question is-note" onClick={()=>{setNote(null);onOpenChat();}} aria-label={`${word} ${note} Open chat`}>
    <i className="akb-dot" aria-hidden="true"/><span className="akb-q"><small>{name?`${word} · stc AI`:"stc AI"}</small><strong><Words text={note}/></strong></span><span className="akb-q-go" aria-hidden="true"><I name="arrow"/></span></button>
   :ar?<button type="button" className="akb-pill" onClick={onOpenChat}><i className="akb-dot" aria-hidden="true"/><span><small>{word}</small><strong>تحتاج مساعدة؟ <b>اسأل stc AI</b></strong></span></button>
   :intro!==null?<button type="button" key={`intro${intro}`} className="akb-pill is-question is-intro" onClick={()=>{track("assistant_intro_clicked",{step:intro});onOpenChat();}} aria-label={intro===0?"Hi! I’m the new stc AI. Open chat":"Let me know, are you looking for any of these? Open chat"}>
    <i className="akb-dot" aria-hidden="true"/>
    <span className="akb-q" aria-live="polite">{intro===0?<><small>{word}</small><strong key="i0"><Words text={name?"I’m the new":"Hi! I’m the new"}/><b className="akb-w" style={{"--i":4}}>stc AI</b></strong></>:<><small>Hi! I’m the new stc AI</small><strong key="i1"><Words text="Let me know, are you looking for any of these?"/></strong></>}</span>
    <span className="akb-q-go" aria-hidden="true"><I name="arrow"/></span>
   </button>
   :<button type="button" key={current.id} className={`akb-pill is-question ${first?"":"is-plain"}`} onClick={()=>askQuestion(current)} aria-label={`${current.text} Go to this section and ask stc AI`}>
    <i className="akb-dot" aria-hidden="true"/>
    <span className="akb-q">{(first||name)&&<small>{word} · Ask stc AI</small>}<strong><Words text={current.text}/></strong></span>
    <span className="akb-q-go" aria-hidden="true"><I name="arrow"/></span>
   </button>}
   </div>
   <div className="akb-stage">
    <button type="button" ref={launcherRef} className="akb-botbtn" onClick={open} aria-keyshortcuts="Alt+A" title="stc AI (Alt+A to talk)" aria-label={ar?"افتح مساعد stc الذكي":wake?"Open stc AI. Hands-free is on: say Hey stc":"Open stc AI helper"} onMouseEnter={()=>{if(!spinning)spin();}}>
     <AkBot3D size={150} mood={phase} expression={faceFor(phase,replyAfterUser)} wave={waving||intro===0} spin={spinning&&intro!==0} level={voice?.level} gesture={talk?null:gesture} side={ar?1:-1}/>
     {nudge&&!pop&&<span className="akb-badge" aria-hidden="true">1</span>}
    </button>
   </div>
  </div>
 </div>;
}

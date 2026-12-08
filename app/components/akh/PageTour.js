"use client";

import {useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import {Icon,Arrow} from "./AkhUI";

const SEEN_KEY="akh-tour-seen-v1";
const read=()=>{try{return localStorage.getItem(SEEN_KEY);}catch{return "1";}};
const mark=v=>{try{localStorage.setItem(SEEN_KEY,v);}catch{}};

/* Each step points at a real element on the page. Steps whose element is hidden (for example header links on mobile) are skipped automatically. */
export const TOUR_STEPS=[
 {chapter:"Welcome",icon:"star",title:"Welcome to stc Kuwait",copy:"This quick tour shows you everything you can do on this page: plans, devices, roaming, payments and help. It takes about two minutes, and you can leave at any time.",target:null},
 {chapter:"Get around",icon:"search",title:"Browse everything stc",copy:"Use the main menu to reach every stc product: mobile, devices, home internet, business and more.",target:"header nav[class*=mainNav]"},
 {chapter:"Get around",icon:"pay",title:"Quick pay, anytime",copy:"Pay a bill or recharge in seconds, without logging in. This button takes you straight to the payment card on this page.",target:"header a[class*=pay]"},
 {chapter:"Get around",icon:"phone",title:"Your account",copy:"Log in to manage your lines, see bills and track usage.",target:"header button[class*=login]"},
 {chapter:"Get around",icon:"clock",title:"Track your order",copy:"Already ordered? Track it here with your order number and mobile number.",target:"header a[href$='#service-track']"},
 {chapter:"Discover",icon:"star",title:"What’s new",copy:"The latest launches and campaigns. Swipe or use the arrows to see every slide.",target:".akh-hero"},
 {chapter:"Discover",icon:"sim",title:"Quick actions",copy:"Get a new line, switch to stc, buy an eSIM, gift vouchers and more. Each one opens right here on the page, no new tabs.",target:".akh-qa-card"},
 {chapter:"Discover",icon:"search",title:"Explore everything",copy:"Every topic lives in these four menus: plans and offers, devices, home and travel, and help. Pick one and it opens right here, with no long scrolling.",target:".akh2-groups"},
 {chapter:"Pay & ask",icon:"pay",title:"Pay, recharge or ask",copy:"Switch between paying a bill, recharging a prepaid line and asking stc AI, all from this one card.",target:".akh2-cmd-tabs"},
 {chapter:"Pay & ask",icon:"pay",title:"Pay a bill or recharge",copy:"Enter any stc number to pay a postpaid bill or top up a prepaid line, with KNET, card or Google Pay.",target:"#akh-pay"},
 {chapter:"Pay & ask",icon:"chat",title:"Ask stc AI",copy:"Not sure what you need? Ask in your own words, or open a chat, and stc AI finds the right plan, device or answer.",target:".akh-ai"},
 {chapter:"Discover",icon:"gift",title:"Latest offers",copy:"Curated deals on devices, plans and qitaf rewards.",target:".akh-offers .akh-shell"},
 {chapter:"Plans",icon:"sim",title:"Every plan in one place",copy:"Pick a plan family: prepaid, postpaid, internet, youth, travel eSIM, roaming bundles, home 5G, baity 5G aman, fiber or VIP.",target:".akh-hub-menu"},
 {chapter:"Plans",icon:"switch",title:"Customize your plan",copy:"Start from any plan, then pick the length, lines, number, add-ons and delivery. Your price updates as you go, and you can order right here.",target:"#akh-customize .pb-head"},
 {chapter:"Plans",icon:"data",title:"Plan cards",copy:"Each card shows the price and key benefits. Open “See all benefits” for the full details, or tap Subscribe to get the line right here.",target:".akh-hub-rail"},
 {chapter:"Plans",icon:"compare",title:"Compare any plans",copy:"Tick “Compare” on any card, or use this button. You can mix prepaid, postpaid, home and travel plans, up to four side by side.",target:".akh-compare-launch"},
 {chapter:"Shop",icon:"phone",title:"Shop trending devices",copy:"Phones, tablets, routers, gaming and accessories, filtered by brand.",target:"#akh-devices .akh-shell"},
 {chapter:"Shop",icon:"shield",title:"Trade in, protect, pay monthly",copy:"Trade in your old phone, spread the cost with zeed, and protect your device with stc protect.",target:".akh-own .akh-shell"},
 {chapter:"Shop",icon:"home",title:"Find the right home internet",copy:"Answer a couple of questions to match home 5G or fiber to how your household uses the internet.",target:".akh-internet .akh-shell"},
 {chapter:"Travel",icon:"globe",title:"Roaming made simple",copy:"Type the country you’re visiting to see the prepaid and postpaid bundles that work there.",target:"#akh-roaming .akh-shell"},
 {chapter:"For you",icon:"store",title:"New or existing customer",copy:"Switch between what stc offers new customers and what you can do as an existing customer.",target:".akh-who"},
 {chapter:"For you",icon:"gift",title:"Gift cards & vouchers",copy:"Buy gaming, entertainment and shopping vouchers, delivered instantly.",target:"#akh-vouchers .akh-shell"},
 {chapter:"For you",icon:"phone",title:"The mystc KW app",copy:"See what the app can do, then download it for the App Store, Google Play or AppGallery.",target:".akh-appx-grid"},
 {chapter:"Help",icon:"help",title:"Help when you need it",copy:"Quick answers to the most asked questions, plus ways to reach us.",target:".akh-help .akh-shell"},
 {chapter:"Help",icon:"chat",title:"Chat with stc AI",copy:"This button is always here. Open it from anywhere on the page.",target:".akb-launcher"},
 {chapter:"Done",icon:"star",title:"You’re all set",copy:"You can replay this tour any time from the help section, or by adding #tour to the page address.",target:null,end:true},
];

const visible=el=>{if(!el)return false;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)return false;const s=getComputedStyle(el);return s.visibility!=="hidden"&&s.display!=="none";};
const find=step=>{if(!step.target)return null;const el=[...document.querySelectorAll(step.target)].find(visible);return el||null;};
// AK-home2 keeps sections inside hidden hub panels: those still count, and the tour opens their panel when it gets there.
const findAny=step=>{if(!step.target)return null;const all=[...document.querySelectorAll(step.target)];return all.find(visible)||all.find(el=>el.closest("[data-akh2-panel][hidden]"))||null;};
const PAD=10;

export default function PageTour({onAction}){
 const [retry,setRetry]=useState(0),[index,setIndex]=useState(-1),[rect,setRect]=useState(null),[invite,setInvite]=useState(false),[steps,setSteps]=useState(TOUR_STEPS);
 const card=useRef(null),el=useRef(null);
 const active=index>=0;

 const start=useCallback(at=>{setInvite(false);mark("1");// Steps follow the page's current section order, so reordering sections never breaks the tour.
 const found=TOUR_STEPS.filter(s=>s.target&&findAny(s)),fixed=found.filter(s=>getComputedStyle(findAny(s)).position==="fixed"),flow=found.filter(s=>!fixed.includes(s)).sort((a,b)=>findAny(a).compareDocumentPosition(findAny(b))&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
 const list=[TOUR_STEPS[0],...flow,...fixed,TOUR_STEPS[TOUR_STEPS.length-1]];setSteps(list);setIndex(Math.max(0,Math.min(at||0,list.length-1)));},[]);
 const close=useCallback(()=>{setIndex(-1);setRect(null);el.current=null;mark("1");if(location.hash==="#tour")history.replaceState(null,"",location.pathname+location.search);},[]);

 // #tour opens the tour; first-time visitors get a small, dismissible invitation instead of an automatic takeover.
 useEffect(()=>{
  const fromHash=()=>{if(location.hash==="#tour")setTimeout(()=>start(0),400);};
  const onEvent=()=>start(0);
  fromHash();addEventListener("hashchange",fromHash);addEventListener("akh-tour",onEvent);
  let timer;if(!read()&&!location.hash)timer=setTimeout(()=>setInvite(true),2500);
  return()=>{removeEventListener("hashchange",fromHash);removeEventListener("akh-tour",onEvent);clearTimeout(timer);};
 },[start]);

 const step=active?steps[index]:null;
 useEffect(()=>setRetry(0),[index]);

 // Scroll the target into view, then keep the spotlight glued to it while the page scrolls or resizes.
 useEffect(()=>{
  if(!step)return;
  const node=find(step);el.current=node;
  if(!node){const hidden=findAny(step);if(hidden&&retry<5){window.dispatchEvent(new CustomEvent("akh-reveal",{detail:{el:hidden}}));const t=setTimeout(()=>setRetry(n=>n+1),140);return()=>clearTimeout(t);}setRect(null);return;}
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const r=node.getBoundingClientRect(),tall=r.height>innerHeight*.6;
  const fixed=getComputedStyle(node).position==="fixed"||node.closest("header");
  if(!fixed||r.top<0||r.bottom>innerHeight)node.scrollIntoView({behavior:reduce?"auto":"smooth",block:tall?"start":"center"});
  let raf;const tick=()=>{const b=node.getBoundingClientRect();setRect(p=>p&&Math.abs(p.top-b.top)<.5&&Math.abs(p.left-b.left)<.5&&Math.abs(p.width-b.width)<.5&&Math.abs(p.height-b.height)<.5?p:{top:b.top,left:b.left,width:b.width,height:b.height});raf=requestAnimationFrame(tick);};
  tick();return()=>cancelAnimationFrame(raf);
 },[step,retry]);

 useEffect(()=>{if(active)card.current?.focus({preventScroll:true});},[index,active]);

 useEffect(()=>{
  if(!active)return;
  const key=e=>{if(e.key==="Escape")close();else if(e.key==="ArrowRight")setIndex(i=>Math.min(i+1,steps.length-1));else if(e.key==="ArrowLeft")setIndex(i=>Math.max(i-1,0));};
  addEventListener("keydown",key);return()=>removeEventListener("keydown",key);
 },[active,close,steps.length]);

 const [pos,setPos]=useState({});
 useLayoutEffect(()=>{
  if(!active)return;
  const mobile=innerWidth<700;
  if(!rect||mobile){setPos({mode:rect?"sheet":"center"});return;}
  const w=380,h=card.current?.offsetHeight||240,gap=18;
  const top=Math.max(rect.top,0),bottom=Math.min(rect.top+rect.height,innerHeight);
  let y,x=Math.min(Math.max(rect.left,16),innerWidth-w-16);
  if(innerHeight-bottom>h+gap+16)y=bottom+gap;
  else if(top>h+gap+16)y=top-h-gap;
  else{ // target fills the screen: sit beside it if there is room, otherwise pin to the bottom corner
   y=Math.max(16,innerHeight-h-24);x=rect.left+rect.width+gap+w<innerWidth?rect.left+rect.width+gap:innerWidth-w-24;
  }
  setPos({mode:"float",style:{top:y,left:x,width:w}});
 },[rect,active,index]);

 if(invite&&!active)return <div className="akh-tour-invite" role="dialog" aria-label="Page tour">
  <span className="akh-tour-invite-ico"><Icon name="star"/></span>
  <div><strong>New here?</strong><p>Take a 2-minute tour of everything on this page.</p></div>
  <div className="akh-tour-invite-actions"><button type="button" className="akh-btn akh-btn-coral" onClick={()=>start(0)}>Start tour</button><button type="button" className="akh-link" onClick={()=>{setInvite(false);mark("dismissed");}}>No thanks</button></div>
  <button type="button" className="akh-tour-x" onClick={()=>{setInvite(false);mark("dismissed");}} aria-label="Close"><Icon name="close"/></button>
 </div>;
 if(!active)return null;

 const chapters=[...new Set(steps.map(s=>s.chapter))];
 const last=index===steps.length-1;
 const hole=rect&&{top:Math.max(rect.top-PAD,-PAD),left:rect.left-PAD,width:rect.width+PAD*2,height:Math.min(rect.height+PAD*2,innerHeight+PAD*2-Math.max(rect.top-PAD,-PAD))};
 return <div className="akh-tour" aria-live="polite">
  <div className={`akh-tour-shade ${hole?"":"is-full"}`} style={hole||undefined} aria-hidden="true"/>
  <div ref={card} tabIndex={-1} role="dialog" aria-modal="false" aria-labelledby="akh-tour-title" className={`akh-tour-card is-${pos.mode||"center"}`} style={pos.mode==="float"?pos.style:undefined}>
   <div className="akh-tour-top">
    <span className="akh-tour-chapter"><Icon name={step.icon}/>{step.chapter}</span>
    <span className="akh-tour-count">{index+1} / {steps.length}</span>
    <button type="button" className="akh-tour-x" onClick={close} aria-label="End tour"><Icon name="close"/></button>
   </div>
   <div className="akh-tour-bar" aria-hidden="true"><i style={{width:`${(index+1)/steps.length*100}%`}}/></div>
   <h2 id="akh-tour-title">{step.title}</h2>
   <p>{step.copy}</p>
   {(index===0||step.end)&&<nav className="akh-tour-chapters" aria-label="Jump to a part of the tour">{chapters.filter(c=>!["Welcome","Done"].includes(c)).map(c=><button key={c} type="button" onClick={()=>setIndex(steps.findIndex(s=>s.chapter===c))}>{c}</button>)}</nav>}
   {step.end&&<div className="akh-tour-cta"><button type="button" className="akh-btn akh-btn-coral" onClick={()=>{close();onAction?.("new-line");}}>Get a new line<Arrow/></button><button type="button" className="akh-btn akh-btn-ghost" onClick={()=>{close();onAction?.("compare");}}><Icon name="compare"/>Compare plans</button></div>}
   <div className="akh-tour-nav">
    {index>0?<button type="button" className="akh-link" onClick={()=>setIndex(index-1)}><Icon name="left"/>Back</button>:<button type="button" className="akh-link" onClick={close}>Skip tour</button>}
    {last?<button type="button" className="akh-btn akh-btn-purple" onClick={()=>setIndex(0)}>Restart</button>
    :<button type="button" className="akh-btn akh-btn-purple" onClick={()=>setIndex(index+1)}>{index===0?"Start":"Next"}<Arrow/></button>}
   </div>
  </div>
 </div>;
}

"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";

import ServicePanel from "../../components/akh/ServicePanel";
import PageTour from "../../components/akh/PageTour";
import PlanBuilder,{openCustomizer} from "../../components/akh/PlanBuilder";
import {canCustomize} from "../../components/akh/planPricing";
import {Icon,Arrow,Spark,SERVICES,APPS,validMobile,SectionHead,Tabs,Rail,Modal,AkhShell,useNotify,revealAndScroll,stickyOffset,settle} from "../../components/akh/AkhUI";

/* Sections listen for "akh-section" events so anchor links (#plans-postpaid, #vouchers-gaming…) can open the right tab before scrolling. */
const useSection=(target,handler)=>{const ref=useRef(handler);ref.current=handler;useEffect(()=>{const on=e=>{if(e.detail?.target===target)ref.current(e.detail);};addEventListener("akh-section",on);return()=>removeEventListener("akh-section",on);},[target]);};
/* Open a quick-service panel on this page (used by the services bar and Subscribe buttons). */
const openService=(id,initial)=>window.dispatchEvent(new CustomEvent("akh-open-service",{detail:{id,initial}}));
const GNL_TYPES={prep_voice:"prepaid",post_voice:"postpaid",post_data:"internet",post_voice_youth:"youth"};
const subscribe=(event,href)=>{try{const url=new URL(href,location.origin);if(!/\/gnl$/.test(url.pathname))return;const line=GNL_TYPES[url.searchParams.get("type")];if(!line)return;event.preventDefault();openService("new-line",{line,plan:url.searchParams.get("plan")});}catch{}};

const JOURNEY_SECTIONS={"site-header":["global_navigation",1],"akh-hero":["homepage_discovery",1],"akh-quick":["homepage_discovery",2],"akh-assist":["self_service",1],"akh-plans":["plan_discovery",1],"akh-customize":["plan_customization",1],"akh-offers":["offer_discovery",1],"akh-devices":["device_discovery",1],"akh-own":["device_discovery",2],"akh-wearables":["device_discovery",3],"akh-internet":["internet_discovery",1],"akh-roaming":["roaming_discovery",1],"akh-more":["service_discovery",1],"akh-vouchers":["voucher_discovery",1],"akh-app":["digital_care",1],"akh-help":["support",1],"site-footer":["global_navigation",2]};
const cleanText=node=>String(typeof node==="string"?node:node?.getAttribute?.("aria-label")||node?.textContent||node?.name||node?.type||"").replace(/\s+/g," ").trim().slice(0,120);
export function useHomepageAnalytics(pageName="ak_home1"){
 useEffect(()=>{
  const root=document.querySelector(".akh-page");if(!root)return;
  const sectionId=node=>node?.id||(node?.tagName==="HEADER"?"site-header":node?.tagName==="FOOTER"?"site-footer":"page");
  const sectionOf=node=>sectionId(node?.closest?.("section[id],nav[id],article[id],header,footer"));
  const emit=(event,detail={})=>{
   const section_id=detail.section_id||"page",journey=JOURNEY_SECTIONS[section_id]||["homepage",0];
   const payload={event,event_version:"1.0",page_name:pageName,page_path:location.pathname,page_url:location.href,language:"en",section_id,section_url:section_id==="page"?location.href:`${location.origin}${location.pathname}#${section_id}`,journey_name:journey[0],journey_step:journey[1],...detail};
   window.dataLayer=window.dataLayer||[];window.dataLayer.push(payload);
   window.__akhAnalyticsEvents=(window.__akhAnalyticsEvents||[]).concat(payload).slice(-100);
   window.dispatchEvent(new CustomEvent("stc:analytics",{detail:payload}));
  };
  const click=event=>{
   const node=event.target.closest?.("a,button,[role='tab'],input[type='checkbox'],input[type='radio']");if(!node||!root.contains(node))return;
   const href=node.closest("a")?.getAttribute("href"),destination_url=href?new URL(href,location.href).href:undefined;
   emit("ui_clicked",{section_id:sectionOf(node),element_id:node.id||undefined,element_type:node.matches("[role='tab']")?"tab":node.tagName.toLowerCase(),element_text:cleanText(node),action:node.matches("[role='tab'],[aria-pressed]")?"select":node.type==="submit"?"submit":destination_url?"navigate":"click",destination_url});
  };
  const change=event=>{
   const node=event.target;if(!root.contains(node)||!node.matches("input,select,textarea"))return;
   const selected=node.tagName==="SELECT"?cleanText(node.selectedOptions?.[0]):node.type==="checkbox"||node.type==="radio"?String(node.checked):undefined;
   emit("selection_changed",{section_id:sectionOf(node),element_type:node.type||node.tagName.toLowerCase(),element_text:cleanText(node.closest("label"))||cleanText(node),selection:selected});
  };
  const submit=event=>{const form=event.target;if(!root.contains(form))return;emit("form_submitted",{section_id:sectionOf(form),element_type:"form",element_text:cleanText(form.getAttribute("aria-label")||form.closest("section")?.querySelector("h2,h3")),destination_url:new URL(form.getAttribute("action")||location.href,location.href).href});};
  const viewed=new Set(),observer=new IntersectionObserver(entries=>entries.forEach(entry=>{const id=sectionId(entry.target);if(!entry.isIntersecting||viewed.has(id))return;viewed.add(id);emit("section_viewed",{section_id:id,section_name:cleanText(entry.target.querySelector("h1,h2,h3")||entry.target)});}),{threshold:.35});
  root.querySelectorAll("header,main section[id],main nav[id],main article[id],footer").forEach(node=>observer.observe(node));
  document.addEventListener("click",click,true);document.addEventListener("change",change,true);document.addEventListener("submit",submit,true);
  const custom=event=>{const {event:name,...detail}=event.detail||{};if(name)emit(name,{section_id:"akh-customize",...detail});};
  window.addEventListener("akh-track",custom);
  emit("page_viewed",{section_id:"page",destination_url:location.href});
  return()=>{observer.disconnect();window.removeEventListener("akh-track",custom);document.removeEventListener("click",click,true);document.removeEventListener("change",change,true);document.removeEventListener("submit",submit,true);};
 },[]);
}

/* ---------- Static data ---------- */
const PAY_AMOUNTS={bill:[5,10,15,20,30,50],recharge:[1,2,3,5,10,20],any:[2,5,10,20,30,50]};
const BUDGETS=[{id:"all",label:"Any price",max:Infinity},{id:"10",label:"Up to KD 10",max:10},{id:"20",label:"Up to KD 20",max:20},{id:"30",label:"Up to KD 30",max:30}];
const ROAMING=[
 {id:"gcc",title:"GCC",copy:"Saudi Arabia, UAE, Bahrain, Qatar and Oman",icon:"/cdn/images/Roaming_GCC_Light_61c67794a1.svg",href:"/en/roaming-bundles"},
 {id:"turkey",title:"Türkiye",copy:"Dedicated bundles for one of Kuwait's favourite destinations",icon:"/cdn/images/Roaming_turkey_light_ab1889eb70.svg",href:"/en/roaming-bundles-turkey"},
 {id:"global",title:"Global",copy:"Stay connected across popular destinations worldwide",icon:"/cdn/images/Roaming_Global_light_ab8ade6fd8.svg",href:"/en/roaming-bundles-global"},
];
const DESTINATIONS=[["Saudi Arabia","gcc"],["United Arab Emirates","gcc"],["Bahrain","gcc"],["Qatar","gcc"],["Oman","gcc"],["Türkiye (Turkey)","turkey"],["Egypt","global"],["United Kingdom","global"],["United States","global"],["France","global"],["Germany","global"],["Italy","global"],["Spain","global"],["Switzerland","global"],["Austria","global"],["Georgia","global"],["Azerbaijan","global"],["Jordan","global"],["Lebanon","global"],["India","global"],["Pakistan","global"],["Philippines","global"],["Sri Lanka","global"],["Thailand","global"],["Malaysia","global"],["Indonesia","global"],["Maldives","global"],["Japan","global"],["Morocco","global"],["Bosnia and Herzegovina","global"]];
const NEEDS=[{id:"home",label:"At home"},{id:"move",label:"At home and on the go"}];
const PRIORITIES=[{id:"value",label:"Best value"},{id:"speed",label:"Speed & gaming"},{id:"coverage",label:"Whole-home Wi-Fi"}];
const STATS=[{value:"5G",label:"Advanced network",copy:"Built for faster speeds and lower latency"},{value:"24/7",label:"Always here",copy:"stc AI assistant and help center, any time"},{value:"60+",label:"eVoucher brands",copy:"Gaming, entertainment and shopping"},{value:"3",label:"Ways to pay",copy:"Monthly plans, cash and zeed"}];
const benefitIcon=label=>/activat/i.test(label)?"sms":/\bmins?\b|minutes|call/i.test(label)?"calls":/sms/i.test(label)?"sms":/valid|commit/i.test(label)?"clock":/roam/i.test(label)?"globe":/router|mesh/i.test(label)?"router":/price|renew/i.test(label)?"pay":/speed|5g adv/i.test(label)?"bolt":/entertain|social|foz/i.test(label)?"star":"data";

/* ---------- Hero ---------- */
export function Hero({slides}){
 const [index,setIndex]=useState(0),[playing,setPlaying]=useState(true),[hover,setHover]=useState(false);
 const touch=useRef(null),count=slides.length,slide=slides[index];
 const go=useCallback(next=>setIndex((next+count)%count),[count]);
 useEffect(()=>{if(matchMedia("(prefers-reduced-motion: reduce)").matches)setPlaying(false);},[]);
 useEffect(()=>{if(!playing||hover||count<2)return;const timer=setTimeout(()=>go(index+1),6500);return()=>clearTimeout(timer);},[index,playing,hover,go,count]);
 return <section className="akh-hero" id="akh-hero" aria-roledescription="carousel" aria-label="Featured at stc" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setHover(true)} onBlurCapture={()=>setHover(false)}
  onTouchStart={event=>touch.current=event.touches[0].clientX} onTouchEnd={event=>{if(touch.current==null)return;const delta=event.changedTouches[0].clientX-touch.current;if(Math.abs(delta)>50)go(index+(delta<0?1:-1));touch.current=null;}}
  onKeyDown={event=>{if(event.target.closest("input"))return;if(event.key==="ArrowRight")go(index+1);if(event.key==="ArrowLeft")go(index-1);}}>
  <div className="akh-hero-deco" aria-hidden="true"><i/><i/></div>
  <div className="akh-shell akh-hero-grid">
   <div className="akh-hero-copy" aria-live={playing&&!hover?"off":"polite"} key={slide.id}>
    <p className="akh-hero-eyebrow">{slide.eyebrow}</p>
    <h2 className="akh-hero-title">{slide.title}</h2>
    <p>{slide.copy}</p>
    <div className="akh-hero-ctas"><a className="akh-btn akh-btn-coral" href={slide.href}>{slide.cta}<Arrow/></a><a className="akh-btn akh-btn-ghost" href="/en/latest-offers">All offers</a></div>
   </div>
   <div className="akh-hero-art">{slides.map((item,i)=><picture key={item.id} className={i===index?"is-active":""} aria-hidden={i!==index}><source media="(max-width:767px)" srcSet={item.mobileImage}/><img src={item.image} alt={i===index?item.title:""} loading={i===0?"eager":"lazy"} fetchPriority={i===0?"high":"auto"}/></picture>)}</div>
  </div>
  <div className="akh-shell akh-hero-bar">
   <div className="akh-hero-tabs" role="tablist" aria-label="Choose a highlight">{slides.map((item,i)=><button key={item.id} role="tab" type="button" aria-selected={i===index} onClick={()=>go(i)}><span>{item.title}</span><i><b style={{animationDuration:"6.5s",animationPlayState:playing&&!hover?"running":"paused"}} key={`${i}-${index}`}/></i></button>)}</div>
   <div className="akh-hero-controls">
    <span className="akh-hero-count">{String(index+1).padStart(2,"0")} / {String(count).padStart(2,"0")}</span>
    <button type="button" onClick={()=>go(index-1)} aria-label="Previous highlight"><Icon name="left"/></button>
    <button type="button" onClick={()=>setPlaying(!playing)} aria-label={playing?"Pause autoplay":"Play autoplay"}><Icon name={playing?"pause":"play"}/></button>
    <button type="button" onClick={()=>go(index+1)} aria-label="Next highlight"><Arrow/></button>
   </div>
  </div>
 </section>;
}

/* ---------- Pay & recharge ---------- */
// merged: one "Pay bill / Recharge" form (AK-home2) instead of two tabs.
export function PayWidget({tab,setTab,notify,merged=false}){
 const [number,setNumber]=useState(""),[amount,setAmount]=useState(null),[custom,setCustom]=useState(""),[errors,setErrors]=useState({}),[done,setDone]=useState(null);
 useEffect(()=>{setAmount(null);setCustom("");setErrors({});setDone(null);},[tab]);
 const value=custom?Number(custom):amount;
 const submit=event=>{
  event.preventDefault();
  const next={};
  if(!validMobile(number))next.number="Enter an 8-digit Kuwait mobile number starting with 4, 5, 6 or 9.";
  if(!value||value<1||value>500)next.amount="Choose an amount, or enter one between KD 1 and KD 500.";
  setErrors(next);
  if(!Object.keys(next).length){setDone({number,value});notify("Details checked. Continue on the official stc payment channels.");}
 };
 return <div className="akh-pay" id="akh-pay">
  <div className="akh-pay-head"><p className="akh-eyebrow">Quick Pay</p><h2 id="akh-pay-title">Pay a bill or recharge in seconds</h2><p>No login needed. Enter a number, choose an amount and continue securely.</p></div>
  <Tabs label="Payment type" items={[{id:"bill",label:"Pay bill"},{id:"recharge",label:"Recharge"}]} value={tab} onChange={setTab} variant="is-segment"/>
  {done?<div className="akh-pay-done" role="status">
   <span className="akh-pay-check"><Icon name="check"/></span>
   <h3>Ready to continue</h3>
   <p>{merged?"Payment":tab==="bill"?"Bill payment":"Recharge"} of <strong>KD {done.value}</strong> for <strong>+965 {done.number.replace(/(\d{4})(\d{4})/,"$1 $2")}</strong>.</p>
   <p className="akh-note">This preview doesn’t take payments. Complete it on stc’s official payment channels.</p>
   <div><a className="akh-btn akh-btn-coral" href="/en/payment-channels">Go to payment channels<Arrow/></a><button className="akh-btn akh-btn-outline" type="button" onClick={()=>setDone(null)}>Edit details</button></div>
  </div>:
  <form onSubmit={submit} noValidate>
   <label htmlFor="akh-pay-number">Mobile number</label>
   <div className={`akh-field akh-phone ${errors.number?"has-error":""}`}><span>+965</span><input id="akh-pay-number" inputMode="numeric" autoComplete="tel-national" maxLength={8} placeholder="5XXX XXXX" value={number} onChange={event=>setNumber(event.target.value.replace(/\D/g,"").slice(0,8))} aria-invalid={!!errors.number} aria-describedby={errors.number?"akh-pay-number-error":undefined}/>{validMobile(number)&&<Icon name="check" className="akh-ok"/>}</div>
   {errors.number&&<p className="akh-error" id="akh-pay-number-error">{errors.number}</p>}
   <fieldset><legend>Amount (KD)</legend><div className="akh-chips">{PAY_AMOUNTS[merged?"any":tab].map(item=><button type="button" key={item} aria-pressed={!custom&&amount===item} onClick={()=>{setAmount(item);setCustom("");}}>KD {item}</button>)}</div>
    <div className={`akh-field ${errors.amount?"has-error":""}`}><span>KD</span><input aria-label="Other amount in KD" inputMode="decimal" placeholder="Other amount" value={custom} onChange={event=>{setCustom(event.target.value.replace(/[^\d.]/g,"").slice(0,6));}} aria-invalid={!!errors.amount}/></div>
    {errors.amount&&<p className="akh-error">{errors.amount}</p>}
   </fieldset>
   <button className="akh-btn akh-btn-coral akh-wide" type="submit">{merged||tab==="bill"?"Pay now":"Recharge now"}{value?` · KD ${value}`:""}<Arrow/></button>
   <p className="akh-secure"><Icon name="shield"/>You’ll complete payment securely on stc’s official channels.</p>
  </form>}
 </div>;
}

export function AiCard(){
 const ideas=["Prepaid plan under KD 10","Compare iPhone 18 Pro and Pro Max","Roaming bundle for Türkiye","Best home internet for gaming"];
 return <div className="akh-ai" id="akh-ask-ai">
  <div className="akh-ai-badge"><Spark/>stc AI</div>
  <h2>Not sure where to start?</h2>
  <p>Ask stc AI in your own words. It searches stc plans, devices, roaming and services and shows you the best matches.</p>
  <form action="/en/ai-search" role="search" onSubmit={event=>{const field=event.currentTarget.elements.q;if(!field.value.trim()){event.preventDefault();field.focus();}}}><label className="akh-sr" htmlFor="akh-ai-query">Ask stc AI</label><div><Spark/><input id="akh-ai-query" name="q" placeholder="Ask stc AI anything…" maxLength={500} required autoComplete="off"/><button type="submit">Ask stc AI<Arrow/></button></div></form>
  <div className="akh-ai-suggest"><p className="akh-ai-try">Try asking</p>
  <div className="akh-ai-ideas">{ideas.map(item=><a key={item} href={`/en/ai-search?q=${encodeURIComponent(item)}`}>{item}</a>)}</div></div>
  <div className="akh-ai-foot"><span>Prefer a conversation?</span><button type="button" className="akh-ai-chat" onClick={()=>window.dispatchEvent(new Event("stc-ai-open-chat"))}><Icon name="chat"/>Chat with stc AI</button></div>
 </div>;
}

/* ---------- Plan hub: every plan family, full benefits from the captured stc pages ---------- */
const HUB_ICONS={prepaid:"sim",postpaid:"calls",internet:"data",youth:"chat",travel:"plane",roaming:"globe",home:"home",aman:"shield",fiber:"bolt",vip:"star",postaddons:"plus"};
const HUB_LINE={prepaid:"prepaid",postpaid:"postpaid",internet:"internet",youth:"youth",travel:"travel"};
const DUR=[[1,"1 month",0],[3,"3 months",15],[6,"6 months",30],[12,"12 months",40]];
const ADDON_KINDS=[["data","Data"],["minutes","Minutes"],["validity","Validity"]];
const fmt=v=>Number(v).toLocaleString("en",{maximumFractionDigits:2});
const periodOf=(tab,p)=>tab==="prepaid"?(p.months>1?`for ${p.months} months`:"for 1 month"):tab==="addons"||tab==="postaddons"?"one-time":tab==="travel"?`for ${p.subtitle||""}`:tab==="roaming"?`for ${(p.details||[]).find(d=>/validity/i.test(d.label))?.value||""}`:"/ month";

function HubCard({tab,plan,selected,onCompare,compareFull,onDetails,onAction,onCustomize}){
 const popular=/popular/i.test(plan.badge||"");
 const rows=[...(plan.details||[]),...(plan.extra||[])];
 const top=(plan.details||[]).filter(d=>!/^(price|monthly price|renewal price|activation|de-activation)$/i.test(d.label)).slice(0,4);
 const more=rows.length-top.length;
 return <article className={`akh-hub-card ${popular?"is-featured":""}`}>
  {popular&&<span className="akh-ribbon"><Icon name="star"/>{plan.badge}</span>}
  <header><h3>{plan.title}</h3>{(plan.subtitle&&tab!=="prepaid")&&<small>{plan.subtitle}</small>}{tab==="prepaid"&&plan.subtitle&&<small>{plan.subtitle.replace(/\s*\(\d+% off\)/,"")}</small>}</header>
  <div className="akh-hub-price">{plan.original>plan.price&&<s>KD {fmt(plan.original)}</s>}<span><small>KD</small>{fmt(plan.price)}</span><em>{periodOf(tab,plan)}</em>{plan.months>1&&<b>KD {fmt(plan.price/plan.months)}/mo · save {plan.discount}%</b>}</div>
  <ul>{top.map((b,i)=><li key={i}><span><Icon name={benefitIcon(b.label||b.value)}/></span><div><strong>{b.value}</strong>{b.label&&<small>{b.label}</small>}</div></li>)}</ul>
  {plan.services?.length>0&&<div className="akh-hub-services"><small>Free services</small>{plan.services.map(x=><img key={x.name} src={x.icon} alt={x.name} title={x.name}/>)}</div>}
  <button type="button" className="akh-hub-more" onClick={onDetails}>{more>0?`See all ${rows.length} benefits`:"Plan details"}<Icon name="arrow"/></button>
  {onCompare&&<label className="akh-compare-toggle"><input type="checkbox" checked={selected} disabled={!selected&&compareFull} onChange={onCompare}/><span>{selected?"Added to compare":"Compare"}</span></label>}
  <div className="akh-hub-actions">{onAction}{onCustomize&&<button type="button" className="akh-customize-btn" onClick={onCustomize}><Icon name="switch"/>Customize this plan</button>}</div>
 </article>;
}

const MAX_COMPARE=4;
const keyOf=(p,tab)=>`${tab}:${p.months||""}:${p.id}`;
const PRICE_ROW=/^(price|monthly price|renewal price)$/i;
// Each captured stc page names benefits differently ("Local Mins", "Local minutes", "stc-to-stc mins"…), so compare rows group them by meaning.
const CANON=[["roam","Roaming & international",/roaming|international|coverage|ksa|gcc/],["calls","Calls",/\bmins?\b|minutes|calls?\b|credit/],["sms","SMS",/\bsms\b/],["data","Internet & speed",/internet|data|speed|5g|\bgb\b|\btb\b|mbps|unlimited/],["social","Social & entertainment",/social|entertainment|gaming|booster|shahid|netflix|osn|tv\b/],["kit","Devices & equipment",/router|mesh|camera|nvr|\bsims?\b|cpe|device/],["number","Number",/number|vanity/],["term","Validity & commitment",/validity|commitment|valid|\bdays?\b|\bmonths?\b/],["activate","How to activate",/activation/]];
const canonOf=b=>{const text=(b.label||b.value||"").toLowerCase();return (CANON.find(([, ,re])=>re.test(text))||["other"])[0];};
const monthlyOf=p=>p.tab==="prepaid"?p.price/(p.months||1):["postpaid","internet","youth","vip","home","aman","fiber"].includes(p.tab)?p.price:null;

export function PlanHub({hub,notify}){
 const [tab,setTab]=useState("prepaid"),[months,setMonths]=useState(1),[prepaidView,setPrepaidView]=useState("go"),[addonKind,setAddonKind]=useState("data"),[roamType,setRoamType]=useState("postpaid"),[roamZone,setRoamZone]=useState("all");
 const [boostKind,setBoostKind]=useState("all");
 const [compare,setCompare]=useState([]),[open,setOpen]=useState(false),[details,setDetails]=useState(null);
 useEffect(()=>{const on=e=>{if(e.detail.target==="akh-plans"&&e.detail.tab&&hub.tabs.some(t=>t.id===e.detail.tab))setTab(e.detail.tab);if(e.detail.target==="akh-plans"&&e.detail.compare)setOpen(true);if(e.detail.target==="akh-plans"&&e.detail.view)setPrepaidView(e.detail.view);if(e.detail.target==="akh-plans"&&e.detail.tab==="prepaid"&&!e.detail.view)setPrepaidView("go");if(e.detail.target==="akh-plans"&&e.detail.kind)setBoostKind(e.detail.kind);if(e.detail.target==="akh-plans"&&e.detail.tab==="postaddons"&&!e.detail.kind)setBoostKind("all");};addEventListener("akh-section",on);return()=>removeEventListener("akh-section",on);},[hub.tabs]);
 const meta=hub.tabs.find(t=>t.id===tab);
 const cardTab=tab==="prepaid"&&prepaidView==="addons"?"addons":tab,cardTabNow=cardTab;
 let list=tab==="prepaid"?(prepaidView==="go"?hub.durations[months]||[]:hub.plans.addons.filter(a=>a.kind===addonKind)):hub.plans[tab]||[];
 if(tab==="postaddons"&&boostKind!=="all")list=list.filter(p=>p.kind===boostKind);
 if(tab==="roaming")list=list.filter(p=>p.type===roamType&&(roamZone==="all"||p.zone===roamZone)).sort((a,b)=>a.price-b.price);
 const all=[...Object.values(hub.durations).flat(),...Object.values(hub.plans).flat()];
 // Every plan on the page, labelled by family, so any plan can be compared with any other.
 const catalog=useMemo(()=>{
  const out=[];
  DUR.forEach(([m,l])=>(hub.durations[m]||[]).length&&out.push({group:`Prepaid go · ${l}`,tab:"prepaid",items:hub.durations[m]}));
  if(hub.plans.addons?.length)out.push({group:"Prepaid add-ons",tab:"addons",items:hub.plans.addons});
  hub.tabs.filter(t=>t.id!=="prepaid"&&hub.plans[t.id]?.length).forEach(t=>out.push({group:t.label,tab:t.id,items:hub.plans[t.id]}));
  return out.map(g=>({...g,items:g.items.map(p=>({...p,tab:g.tab,ckey:keyOf(p,g.tab)}))}));
 },[hub]);
 const tabLabel=t=>t==="addons"?"Prepaid add-on":hub.tabs.find(x=>x.id===t)?.label||t;
 const add=p=>setCompare(c=>c.some(x=>x.ckey===p.ckey)||c.length>=MAX_COMPARE?c:[...c,p]);
 const toggle=p=>{const ck=keyOf(p,cardTab);setCompare(c=>c.some(x=>x.ckey===ck)?c.filter(x=>x.ckey!==ck):c.length>=MAX_COMPARE?(notify(`You can compare up to ${MAX_COMPARE} plans at a time.`),c):[...c,{...p,tab:cardTab,ckey:ck}]);};
 const remove=ck=>setCompare(c=>c.filter(x=>x.ckey!==ck));
 const [diffOnly,setDiffOnly]=useState(false);
 const cells=useMemo(()=>compare.map(p=>{const by={};[...(p.details||[]),...(p.extra||[])].filter(b=>!PRICE_ROW.test(b.label||"")).forEach(b=>{const k=canonOf(b);(by[k]=by[k]||[]).push(b);});return by;}),[compare]);
 const rows=useMemo(()=>[...CANON.map(([k,l])=>[k,l]),["other","Other benefits"]].filter(([k])=>cells.some(c=>c[k])).filter(([k])=>!diffOnly||new Set(cells.map(c=>JSON.stringify((c[k]||[]).map(b=>b.value)))).size>1),[cells,diffOnly]);
 const cheapest=useMemo(()=>{const vals=compare.map(monthlyOf).filter(v=>v!=null);return vals.length>1?Math.min(...vals):null;},[compare]);
 const closeCompare=useCallback(()=>setOpen(false),[]),closeDetails=useCallback(()=>setDetails(null),[]);
 const canCompare=true;
 // "Customize this plan": prepaid cards on a multi-month tab start from the same plan with that length selected.
 const customize=(p,source)=>{const t=p.tab||cardTabNow;if(!canCustomize(t))return null;
  return ()=>{setDetails(null);setOpen(false);const one=hub.durations[1]||[];const args=t==="prepaid"?{family:"prepaid",planId:(one.find(x=>x.id===p.id)||one.find(x=>x.title===p.title))?.id,months:p.months||1}:{family:t,planId:p.id};openCustomizer({...args,source});};};
 const action=(p,full)=>{
  const cardTab=p.tab||cardTabNow;
  const cls=`akh-btn akh-btn-coral ${full?"akh-wide":""}`;
  if(HUB_LINE[cardTab])return <button type="button" className={cls} onClick={()=>{setDetails(null);openService("new-line",{line:HUB_LINE[cardTab],plan:p.sourceId||p.id});}}>{cardTab==="travel"?"Get this eSIM":"Subscribe"}<Arrow/></button>;
  if(cardTab==="postaddons"){const m=String(p.activate||"").match(/send\s+(\S+)\s+to\s+(\d+)/i);return <>{m&&<a className={cls} href={`sms:${m[2]}?&body=${encodeURIComponent(m[1])}`}>Activate · send {m[1]} to {m[2]}<Arrow/></a>}{p.app&&<a className="akh-link akh-addon-app" href={p.app} target="_blank" rel="noopener noreferrer">or add it in mystc KW app<Arrow/></a>}</>;}
  if(cardTab==="roaming"){const m=String(p.activate||"").match(/Send\s+(\S+)\s+to\s+(\d+)/i);return m?<a className={cls} href={`sms:${m[2]}?&body=${encodeURIComponent(m[1])}`}>Activate · send {m[1]}<Arrow/></a>:null;}
  if(cardTab==="addons")return <a className={cls} href="https://www.stc.com.kw/en/prepaid-plans" target="_blank" rel="noopener noreferrer">Add in mystc<Arrow/></a>;
  return <a className={cls} href={`https://www.stc.com.kw${p.source}`} target="_blank" rel="noopener noreferrer">Order on stc.com.kw<Arrow/></a>;
 };
 const groups=[["Mobile",["prepaid","postpaid","internet","youth","postaddons"]],["Travel",["travel","roaming"]],["Home & premium",["home","aman","fiber","vip"]]];
 const count=id=>id==="prepaid"?(hub.durations[1]||[]).length:(hub.plans[id]||[]).length;
 return <section className="akh-section akh-plans" id="akh-plans" aria-labelledby="akh-plans-title"><div className="akh-shell">
  <SectionHead id="akh-plans-title" eyebrow="Plans built around you" title="Find your perfect plan" copy="Every stc plan in one place, with full benefits and prices. Pick a plan type to start."/>
  <div className="akh-hub">
   <nav className="akh-hub-menu" aria-label="Plan types"><div role="tablist" aria-orientation="vertical" aria-label="Plan types">{groups.map(([g,ids])=><div key={g} className="akh-hub-group"><p>{g}</p>{ids.map(id=>{const t=hub.tabs.find(x=>x.id===id);return <button key={id} role="tab" type="button" aria-selected={tab===id} title={t.note} onClick={()=>setTab(id)}><span className="akh-hub-ico"><Icon name={HUB_ICONS[id]}/></span><strong>{t.label}</strong><em aria-label={`${count(id)} plans`}>{count(id)}</em></button>;})}</div>)}</div></nav>
   <div className="akh-hub-main">
    <div className="akh-hub-top">
     <div><h3>{meta.label}{meta.audience==="existing"&&<span className="akh-hub-who">Existing customers</span>}{tab==="travel"&&<span className="akh-hub-who is-new">New customers</span>}</h3><p>{meta.note}</p></div>
     <div className="akh-hub-links"><button type="button" className="akh-customize-launch" onClick={()=>openCustomizer({family:canCustomize(cardTab)?cardTab:"prepaid",source:"plan_hub"})}><Icon name="switch"/>Build your own plan</button><button type="button" className="akh-compare-launch" onClick={()=>setOpen(true)}><Icon name="compare"/>Compare any plans</button><a className="akh-link" href={`https://www.stc.com.kw${meta.source}`} target="_blank" rel="noopener noreferrer">Full terms on stc.com.kw<Arrow/></a></div>
    </div>
    {tab==="prepaid"&&<div className="akh-hub-filters">
     <div className="akh-tabs is-pill" role="tablist" aria-label="Prepaid type">{[["go","go plans"],["addons","Add-ons"]].map(([id,l])=><button key={id} role="tab" type="button" aria-selected={prepaidView===id} onClick={()=>setPrepaidView(id)}>{l}</button>)}</div>
     {prepaidView==="go"?<div className="akh-budget" role="group" aria-label="Plan length">{DUR.filter(([m])=>hub.durations[m]?.length).map(([m,l,off])=><button key={m} type="button" aria-pressed={months===m} onClick={()=>setMonths(m)}>{l}{off>0&&<i className="akh-off">−{off}%</i>}</button>)}</div>
     :<div className="akh-budget" role="group" aria-label="Add-on type">{ADDON_KINDS.map(([id,l])=><button key={id} type="button" aria-pressed={addonKind===id} onClick={()=>setAddonKind(id)}>{l}</button>)}</div>}
    </div>}
    {tab==="postaddons"&&<><p className="akh-hub-notice"><Icon name="help"/>Boost an existing stc postpaid line. Activate by SMS or in the mystc KW app. Prepaid add-ons are under <button type="button" className="akh-link" onClick={()=>{setTab("prepaid");setPrepaidView("addons");}}>Prepaid › Add-ons<Arrow/></button></p>
     <div className="akh-hub-filters"><div className="akh-budget" role="group" aria-label="Add-on type">{[["all","All"],["internet","Internet"],["local","Local minutes"],["intl","International"],["roaming","Roaming"]].map(([id,l])=><button key={id} type="button" aria-pressed={boostKind===id} onClick={()=>setBoostKind(id)}>{l}<i className="akh-count">{id==="all"?hub.plans.postaddons.length:hub.plans.postaddons.filter(p=>p.kind===id).length}</i></button>)}</div></div></>}
    {tab==="roaming"&&<><p className="akh-hub-notice"><Icon name="help"/>Roaming bundles are added to an existing stc line. New to stc? <button type="button" className="akh-link" onClick={()=>setTab("travel")}>Get a Traveller eSIM<Arrow/></button></p>
     <div className="akh-hub-filters"><div className="akh-tabs is-pill" role="tablist" aria-label="Line type">{[["postpaid","Postpaid"],["prepaid","Prepaid"]].map(([id,l])=><button key={id} role="tab" type="button" aria-selected={roamType===id} onClick={()=>setRoamType(id)}>{l}</button>)}</div>
      <div className="akh-budget" role="group" aria-label="Zone">{[["all","All zones"],["gcc","GCC"],["turkey","Türkiye"],["global","Global"]].map(([id,l])=><button key={id} type="button" aria-pressed={roamZone===id} onClick={()=>setRoamZone(id)}>{l}</button>)}</div>
      <button type="button" className="akh-link" onClick={()=>jump("akh-roaming")}>Search by country<Arrow/></button></div></>}
    {list.length?<Rail label={`${meta.label} plans`} className="akh-hub-rail">{list.map(p=><HubCard key={p.id} tab={cardTab} plan={p} selected={compare.some(x=>x.ckey===keyOf(p,cardTab))} compareFull={compare.length>=MAX_COMPARE} onCompare={canCompare?()=>toggle(p):null} onDetails={()=>setDetails({...p,tab:cardTab})} onAction={action(p)} onCustomize={customize(p,"plan_card")}/>)}</Rail>
    :<div className="akh-empty"><Icon name="search"/><p>No plans match these filters.</p></div>}
    <p className="akh-footnote">Prices in Kuwaiti dinar, taken from stc.com.kw. * and ** marks follow stc’s fair-use terms on each plan page.</p>
   </div>
  </div>
 </div>
 {compare.length>0&&<div className="akh-compare-bar" role="region" aria-label="Plan comparison"><div className="akh-shell">
  <div className="akh-compare-items">{compare.map(p=><span key={p.ckey}><i>{tabLabel(p.tab)}</i>{p.title}<button type="button" onClick={()=>remove(p.ckey)} aria-label={`Remove ${p.title}`}><Icon name="close"/></button></span>)}{compare.length<MAX_COMPARE&&<button type="button" className="is-empty" onClick={()=>setOpen(true)}><Icon name="plus"/>Add any plan</button>}</div>
  <div className="akh-compare-actions"><span className="akh-compare-tip">Mix prepaid, postpaid, home and travel plans</span><button type="button" className="akh-link" onClick={()=>setCompare([])}>Clear</button><button type="button" className="akh-btn akh-btn-coral" onClick={()=>setOpen(true)}><Icon name="compare"/>Compare {compare.length}/{MAX_COMPARE}</button></div>
 </div></div>}
 {open&&<Modal title="Compare plans" onClose={closeCompare} wide>
  <p className="akh-eyebrow">Side by side</p><h2 className="akh-modal-title">Compare any stc plans</h2>
  <p className="akh-muted">Pick up to {MAX_COMPARE} plans from any family: prepaid, postpaid, internet, youth, travel, roaming, home 5G, fiber or VIP. Benefits are grouped so different plan types line up.</p>
  <div className="akh-cmp-tools">
   {compare.length<MAX_COMPARE&&<label className="akh-cmp-pick"><span><Icon name="plus"/>Add a plan</span><select value="" onChange={e=>{const p=catalog.flatMap(g=>g.items).find(x=>x.ckey===e.target.value);if(p)add(p);}}><option value="" disabled>Choose a plan to add…</option>{catalog.map(g=><optgroup key={g.group} label={g.group}>{g.items.map(p=><option key={p.ckey} value={p.ckey} disabled={compare.some(x=>x.ckey===p.ckey)}>{p.title}{p.subtitle&&g.tab!=="prepaid"?` · ${p.subtitle}`:""} · KD {fmt(p.price)}</option>)}</optgroup>)}</select></label>}
   {compare.length>1&&<label className="akh-cmp-diff"><input type="checkbox" checked={diffOnly} onChange={e=>setDiffOnly(e.target.checked)}/>Show differences only</label>}
   {compare.length>0&&<button type="button" className="akh-link" onClick={()=>setCompare([])}>Clear all</button>}
  </div>
  {compare.length===0?<div className="akh-cmp-empty"><Icon name="compare"/><p><strong>No plans selected yet.</strong> Add plans above, or tick “Compare” on any plan card.</p><div>{[["prepaid",1],["postpaid",0],["home",0]].map(([t,i])=>{const g=catalog.find(x=>x.tab===t);const p=g?.items[i]||g?.items[0];return p&&<button key={t} type="button" className="akh-chip" onClick={()=>add(p)}>+ {tabLabel(t)}: {p.title}</button>;})}</div></div>
  :<div className="akh-compare-table"><table className={`is-${compare.length}`}><thead><tr><th scope="col"><span className="akh-sr">Benefit</span></th>{compare.map(p=>{const m=monthlyOf(p);return <th scope="col" key={p.ckey}><button type="button" className="akh-cmp-x" onClick={()=>remove(p.ckey)} aria-label={`Remove ${p.title}`}><Icon name="close"/></button><small>{tabLabel(p.tab)}</small>{p.title}<strong>KD {fmt(p.price)}<span> {periodOf(p.tab,p)}</span></strong>{cheapest!=null&&m===cheapest&&<em className="akh-cmp-best">Lowest monthly cost</em>}</th>;})}</tr></thead>
   <tbody>
    <tr><th scope="row">Who it’s for</th>{compare.map(p=>{const aud=p.tab==="addons"||hub.tabs.find(t=>t.id===p.tab)?.audience==="existing";return <td key={p.ckey}><span className={`akh-cmp-aud ${aud?"is-existing":""}`}>{aud?"Existing stc lines":"New & existing customers"}</span></td>;})}</tr>
    <tr><th scope="row">Cost per month</th>{compare.map(p=>{const m=monthlyOf(p);return <td key={p.ckey}>{m!=null?<strong>KD {fmt(m)}</strong>:<span className="akh-dash">One-time</span>}</td>;})}</tr>
    {rows.map(([k,label])=><tr key={k}><th scope="row">{label}</th>{cells.map((c,i)=><td key={compare[i].ckey}>{c[k]?<ul className="akh-cmp-list">{c[k].map((b,j)=><li key={j}><strong>{b.value}</strong>{b.label&&<small>{b.label}</small>}</li>)}</ul>:<span className="akh-dash">—</span>}</td>)}</tr>)}
    {compare.some(p=>p.services?.length)&&<tr><th scope="row">Free services</th>{compare.map(p=><td key={p.ckey}>{p.services?.length?<div className="akh-hub-services">{p.services.map(x=><img key={x.name} src={x.icon} alt={x.name} title={x.name}/>)}</div>:<span className="akh-dash">—</span>}</td>)}</tr>}
   </tbody>
   <tfoot><tr><td/>{compare.map(p=>{const c=customize(p,"compare");return <td key={p.ckey}>{action(p)}{c&&<button type="button" className="akh-customize-btn" onClick={c}><Icon name="switch"/>Customize</button>}</td>;})}</tr></tfoot></table></div>}
 </Modal>}
 {details&&<Modal title={`${details.title} details`} onClose={closeDetails} side>
  <p className="akh-eyebrow">{hub.tabs.find(t=>t.id===details.tab)?.label||"Prepaid add-on"}</p>
  <h2 className="akh-modal-title">{details.title}</h2>
  {details.subtitle&&<p className="akh-muted">{details.subtitle}</p>}
  <div className="akh-det-price">{details.original>details.price&&<s>KD {fmt(details.original)}</s>}<strong>KD {fmt(details.price)}</strong><span>{periodOf(details.tab,details)}</span></div>
  <section className="akh-det"><h3>What you get</h3><dl>{details.details.map((b,i)=><div key={i}><dt><Icon name={benefitIcon(b.label||b.value)}/>{b.label||"Included"}</dt><dd>{b.value}</dd></div>)}</dl></section>
  {details.extra?.length>0&&<section className="akh-det is-extra"><h3>{details.extraTitle}</h3><dl>{details.extra.map((b,i)=><div key={i}><dt><Icon name={benefitIcon(b.label)}/>{b.label}</dt><dd>{b.value}</dd></div>)}</dl></section>}
  {details.services?.length>0&&<section className="akh-det"><h3>Free services</h3><div className="akh-det-services">{details.services.map(x=><span key={x.name}><img src={x.icon} alt=""/>{x.name}</span>)}</div></section>}
  {details.notes?.length>0&&<section className="akh-det"><h3>Good to know</h3><ul>{details.notes.map(n=><li key={n}>{n}</li>)}</ul></section>}
  {details.countries>0&&<p className="akh-muted">Works in {details.countries} countries.</p>}
  <div className="akh-det-cta">{action(details,true)}{customize(details,"plan_details")&&<button type="button" className="akh-customize-btn" onClick={customize(details,"plan_details")}><Icon name="switch"/>Customize this plan</button>}</div>
 </Modal>}
 </section>;
}

/* ---------- Devices ---------- */
function DeviceCard({device}){
 return <article className="akh-device">
  <a className="akh-device-media" href={device.href} tabIndex={-1} aria-hidden="true">{device.badge&&<b>{device.badge}</b>}<img src={device.image} alt="" loading="lazy"/></a>
  <div className="akh-device-body">
   <small>{device.brand}</small>
   <h3><a href={device.href}>{device.title}</a></h3>
   {device.colors?.length>0&&<span className="akh-swatches" role="img" aria-label={`${device.colors.length} colours available`}>{device.colors.slice(0,5).map((color,i)=><i key={i} style={{backgroundColor:color}}/>)}</span>}
   <div className="akh-device-price">{device.price?<strong>{device.price.replace(/KD(?=\d)/,"KD ")}</strong>:<strong className="is-muted">See options & pricing</strong>}{device.zeedPrice&&<span className="akh-zeed">{device.zeedPrice.replace(/KD(?=\d)/,"KD ")}</span>}{device.cashPrice&&<small>{device.cashPrice.replace("Price:","Cash")}</small>}</div>
   <a className="akh-btn akh-btn-outline akh-wide" href={device.href}>View device<Arrow/></a>
  </div>
 </article>;
}

export function Devices({groups}){
 const available=groups.filter(group=>group.items.length);
 const [tab,setTab]=useState(available[0]?.id),[brand,setBrand]=useState("all");
 useEffect(()=>{const on=e=>{if(e.detail.target==="akh-devices"&&e.detail.tab){setTab(e.detail.tab);setBrand("all");}};addEventListener("akh-section",on);return()=>removeEventListener("akh-section",on);},[]);
 const group=available.find(item=>item.id===tab)||available[0];
 const brands=[...new Set(group.items.map(item=>item.brand).filter(Boolean))];
 const items=group.items.filter(item=>brand==="all"||item.brand===brand);
 return <section className="akh-section akh-devices" id="akh-devices" aria-labelledby="akh-devices-title"><div className="akh-shell">
  <SectionHead id="akh-devices-title" eyebrow="The latest technology" title="Shop trending devices" copy="Pay monthly with your plan, spread the cost with zeed, or pay cash." href={group.href} label={`Shop all ${group.title.toLowerCase()}`}/>
  <div className="akh-plan-tools">
   <Tabs label="Device category" items={available.map(item=>({id:item.id,label:item.title}))} value={group.id} onChange={id=>{setTab(id);setBrand("all");}}/>
   {brands.length>0&&<div className="akh-budget" role="group" aria-label="Brand">{["all",...brands].map(item=><button key={item} type="button" aria-pressed={brand===item} onClick={()=>setBrand(item)}>{item==="all"?"All brands":item}</button>)}</div>}
  </div>
  <Rail label={`${group.title}`} className="akh-device-rail">{items.map(device=><DeviceCard key={`${device.id}-${device.title}`} device={device}/>)}</Rail>
 </div></section>;
}

/* ---------- Owning a device: trade-in, zeed, stc protect ---------- */
const TRADE_STEPS=[["/media/cws/sites/stckw/1602652999593/Upload.svg","Back up","Save your data and sign out of iCloud / Find my iPhone."],["/media/cws/sites/stckw/1602652999721/Store.svg","Visit a branch","No box, headphones or charger needed."],["/media/cws/sites/stckw/1602652999837/new-device.svg","Quick check","We assess it on fixed, clear criteria."],["/media/cws/sites/stckw/1602652999955/confirmed.svg","Get credit","The agreed value goes to your stc account."]];
export function Ownership({groups}){
 const zeed=(groups.find(g=>g.id==="smartphone")?.items||[]).filter(d=>d.zeedPrice).map(d=>({...d,value:Number(String(d.zeedPrice).match(/[\d.]+/)?.[0])})).sort((a,b)=>a.value-b.value).slice(0,3);
 return <section className="akh-section akh-own" id="akh-own" aria-labelledby="akh-own-title"><div className="akh-shell">
  <SectionHead id="akh-own-title" eyebrow="Upgrade with confidence" title="Make your next device easier to own" copy="Trade in your old phone, spread the cost monthly and keep your new device protected."/>
  <div className="akh-own-grid">
   <article className="akh-own-card is-trade" id="akh-trade-in">
    <span className="akh-own-badge"><Icon name="switch"/>Trade-in</span>
    <h3>Turn your old phone into stc credit</h3>
    <p>Bring your old smartphone or tablet to an stc branch. The agreed value is credited to your stc account, for new and existing customers.</p>
    <ol className="akh-trade-steps">{TRADE_STEPS.map(([img,t,c],i)=><li key={t}><span><img src={img} alt=""/><b>{i+1}</b></span><strong>{t}</strong><small>{c}</small></li>)}</ol>
    <div className="akh-own-uses"><small>Use your credit for</small>{["A new commitment","Cash devices","Bill settlement"].map(u=><span key={u}>{u}</span>)}</div>
    <div className="akh-own-actions"><button type="button" className="akh-btn akh-btn-coral" onClick={()=>openService("tradein")}>How trade-in works<Arrow/></button><button type="button" className="akh-link is-light" onClick={()=>openService("tradein",{tab:"branches"})}>Trade-in branches<Arrow/></button></div>
   </article>
   <article className="akh-own-card is-zeed" id="akh-zeed">
    <span className="akh-own-badge"><Icon name="pay"/>zeed</span>
    <h3>Spread the cost monthly</h3>
    <p>Add your favourite device to your plan and pay in flexible monthly instalments.</p>
    <ul className="akh-zeed-list">{zeed.map(d=><li key={d.id}><img src={d.image} alt=""/><span><strong>{d.title}</strong><small>{d.brand}</small></span><em>KD {d.value}<small>/mo</small></em></li>)}</ul>
    <button type="button" className="akh-btn akh-btn-outline" onClick={()=>jump("akh-devices","smartphone")}>Shop devices with zeed<Arrow/></button>
   </article>
   <article className="akh-own-card is-protect" id="akh-protect">
    <span className="akh-own-badge"><Icon name="shield"/>stc protect</span>
    <h3>Keep your new device covered</h3>
    <p>Ask about stc protect when you buy, and our team will help you choose the right cover.</p>
    <div className="akh-own-actions"><button type="button" className="akh-btn akh-btn-coral" onClick={()=>window.dispatchEvent(new Event("stc-ai-open-chat"))}>Ask stc AI<Arrow/></button><button type="button" className="akh-link is-light" onClick={()=>openService("stores")}>Find a store<Arrow/></button></div>
    <svg className="akh-protect-art" viewBox="0 0 120 140" aria-hidden="true"><path d="M60 6 10 24v38c0 34 22 58 50 72 28-14 50-38 50-72V24z"/><path d="m38 70 15 15 30-32"/></svg>
   </article>
  </div>
 </div></section>;
}

/* ---------- Home internet finder ---------- */
export function Internet({banner,groups}){
 const [need,setNeed]=useState(null),[priority,setPriority]=useState(null);
 const target=need==="move"?"internet":priority==="speed"?"fiber":"home";
 const group=groups.find(item=>item.id===target);
 const pick=group?.items?.[priority==="value"||!priority?0:Math.min(1,group.items.length-1)];
 const names={internet:"FULL 5G",fiber:"baity fiber",home:"baity 5G"};
 const why={internet:"A portable 5G router plan that works wherever you are covered.",fiber:"Stable fiber speeds with a gaming-ready router and boosters.",home:"Outdoor 5G router with mesh units to spread Wi-Fi through your home."};
 const ready=need&&(need==="move"||priority);
 return <section className="akh-internet" id="akh-internet" aria-labelledby="akh-internet-title"><div className="akh-shell akh-internet-grid">
  <div className="akh-internet-copy">
   <p className="akh-eyebrow">Home connectivity</p>
   <h2 id="akh-internet-title">{banner.title}</h2>
   <p className="akh-lead">5G, fiber or a portable router? Answer two quick questions and we’ll point you to the right connection.</p>
   <div className="akh-finder">
    <fieldset><legend><b>1</b>Where do you need internet?</legend><div className="akh-choice">{NEEDS.map(item=><button key={item.id} type="button" aria-pressed={need===item.id} onClick={()=>{setNeed(item.id);if(item.id==="move")setPriority(null);}}><Icon name={item.id==="home"?"home":"globe"}/>{item.label}</button>)}</div></fieldset>
    {need==="home"&&<fieldset><legend><b>2</b>What matters most?</legend><div className="akh-choice">{PRIORITIES.map(item=><button key={item.id} type="button" aria-pressed={priority===item.id} onClick={()=>setPriority(item.id)}><Icon name={item.id==="value"?"pay":item.id==="speed"?"bolt":"router"}/>{item.label}</button>)}</div></fieldset>}
    <div className="akh-finder-result" aria-live="polite">{ready&&pick?<>
     <small>We recommend</small><h3>{names[target]} · {pick.title}</h3><p>{why[target]}</p>
     <ul>{pick.benefits.filter(b=>!/price|commit/i.test(b.label)).slice(0,3).map(b=><li key={b.label}><Icon name="check"/>{b.label}: <strong>{b.value}</strong></li>)}</ul>
     <div><span className="akh-from">KD <strong>{pick.price}</strong> / month</span><a className="akh-btn akh-btn-coral" href={pick.href}>View plan<Arrow/></a></div>
    </>:<p className="akh-muted">Your recommendation will appear here.</p>}</div>
   </div>
  </div>
  <div className="akh-internet-side">
   <picture><source media="(max-width:767px)" srcSet={banner.mobileImage}/><img src={banner.image} alt="baity home internet router from stc" loading="lazy"/></picture>
   <div className="akh-internet-links">
    {["home","fiber","internet"].map(id=>{const g=groups.find(item=>item.id===id);const from=g?.items.length?Math.min(...g.items.map(p=>Number(p.price))):null;return g&&<a key={id} href={g.href}><span><Icon name={id==="internet"?"globe":id==="fiber"?"bolt":"router"}/></span><div><strong>{names[id]}</strong>{from!=null&&<small>From KD {from} / month</small>}</div><Arrow/></a>;})}
    <a href="/en/network-coverage"><span><Icon name="data"/></span><div><strong>Check coverage</strong><small>See the stc network map</small></div><Arrow/></a>
   </div>
  </div>
 </div></section>;
}

/* ---------- Roaming ---------- */
const ALIASES={turkey:"Türkiye",uae:"United Arab Emirates",emirates:"United Arab Emirates",dubai:"United Arab Emirates",ksa:"Saudi Arabia",saudi:"Saudi Arabia",uk:"United Kingdom",england:"United Kingdom",london:"United Kingdom",usa:"United States",america:"United States",us:"United States"};
const ZONES=[{id:"gcc",title:"GCC",copy:"Saudi Arabia, UAE, Bahrain, Qatar and Oman",icon:"/cdn/images/Roaming_GCC_Light_61c67794a1.svg"},{id:"turkey",title:"Türkiye",copy:"Dedicated unlimited bundles",icon:"/cdn/images/Roaming_turkey_light_ab1889eb70.svg"},{id:"global",title:"Global",copy:"Bundles for 150+ countries",icon:"/cdn/images/Roaming_Global_light_ab8ade6fd8.svg"}];
const smsCode=text=>String(text||"").match(/Send\s+(\S+)\s+to\s+(\d+)/i);

function BundleCard({bundle,notify}){
 const code=smsCode(bundle.activate);
 const copy=async()=>{try{await navigator.clipboard.writeText(code[1]);notify(`Code ${code[1]} copied. Send it to ${code[2]}.`);}catch{notify(`Send ${code[1]} to ${code[2]} by SMS.`);}};
 return <article className={`akh-bundle zone-${bundle.zone}`}>
  <header><span className="akh-bundle-zone">{bundle.zoneLabel}</span>{bundle.autoRenew&&<span className="akh-bundle-tag">Auto-renews abroad</span>}</header>
  <h3>{bundle.title.replace(/\s*-\s*\d+\s*days?$/i,"")}</h3>
  <div className="akh-bundle-data"><strong>{bundle.data}</strong><small>internet</small></div>
  <div className="akh-bundle-meta"><span><Icon name="clock"/>{bundle.validity}</span><span className="akh-bundle-price"><small>KD</small>{bundle.price}</span></div>
  {code&&<div className="akh-bundle-code"><span>Activate: send <b>{code[1]}</b> to <b>{code[2]}</b></span><button type="button" onClick={copy} aria-label={`Copy activation code ${code[1]}`}>Copy</button></div>}
  {code&&<a className="akh-btn akh-btn-coral akh-wide" href={`sms:${code[2]}?&body=${encodeURIComponent(code[1])}`}>Activate by SMS<Arrow/></a>}
 </article>;
}

export function Roaming({roaming}){
 const notify=useNotify();
 const [query,setQuery]=useState(""),[open,setOpen]=useState(false),[active,setActive]=useState(-1),[dest,setDest]=useState(null),[zone,setZone]=useState(null),[type,setType]=useState("postpaid");
 const results=useRef(null);
 const norm=v=>v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
 const matches=useMemo(()=>{const q=norm(query.trim());if(!q)return [];const alias=ALIASES[q];return roaming.countries.filter(c=>norm(c).includes(q)||c===alias).sort((a,b)=>(norm(a).startsWith(q)?0:1)-(norm(b).startsWith(q)?0:1)).slice(0,7);},[query,roaming.countries]);
 const pick=country=>{setDest(country);setZone(null);setQuery(country);setOpen(false);setActive(-1);requestAnimationFrame(()=>results.current?.scrollIntoView({behavior:"smooth",block:"nearest"}));};
 const pool=dest?roaming.bundles.filter(b=>b.countries.includes(dest)):zone?roaming.bundles.filter(b=>b.zone===zone):[];
 const counts={postpaid:pool.filter(b=>b.type==="postpaid").length,prepaid:pool.filter(b=>b.type==="prepaid").length};
 const shown=pool.filter(b=>b.type===type).sort((a,b)=>a.price-b.price);
 const submit=event=>{event.preventDefault();const hit=matches[Math.max(active,0)];if(hit)pick(hit);else if(query.trim())setDest(`__none__${query.trim()}`);};
 const none=dest?.startsWith("__none__");
 useSection("akh-roaming",d=>{if(d.country){setDest(d.country);setZone(null);setQuery(d.country);setOpen(false);}else if(d.zone){setDest(null);setQuery("");setZone(d.zone);}});
 return <section className="akh-section akh-roaming" id="akh-roaming" aria-labelledby="akh-roaming-title"><div className="akh-shell">
  <div className="akh-roam-top">
   <div>
    <p className="akh-eyebrow">Travelling abroad</p>
    <h2 id="akh-roaming-title">Roaming made simple</h2>
    <p className="akh-lead">Search your destination to see every roaming bundle that works there, for prepaid and postpaid lines.</p>
   </div>
   <form className="akh-dest" role="search" onSubmit={submit}>
    <label className="akh-sr" htmlFor="akh-dest">Where are you travelling?</label>
    <div className="akh-field akh-dest-field"><Icon name="plane"/><input id="akh-dest" role="combobox" aria-expanded={open&&matches.length>0} aria-controls="akh-dest-list" aria-autocomplete="list" aria-activedescendant={active>=0?`akh-dest-${active}`:undefined} autoComplete="off" placeholder={`Search ${roaming.countries.length} countries`} value={query}
     onChange={event=>{setQuery(event.target.value);setOpen(true);setActive(-1);}} onFocus={()=>setOpen(true)} onBlur={()=>setTimeout(()=>setOpen(false),150)}
     onKeyDown={event=>{if(event.key==="ArrowDown"){event.preventDefault();setActive(Math.min(active+1,matches.length-1));}if(event.key==="ArrowUp"){event.preventDefault();setActive(Math.max(active-1,0));}if(event.key==="Escape")setOpen(false);}}/>
     {query&&<button type="button" className="akh-dest-clear" aria-label="Clear search" onClick={()=>{setQuery("");setDest(null);}}><Icon name="close"/></button>}
     <button type="submit" className="akh-btn akh-btn-coral">Find bundles</button></div>
    {open&&matches.length>0&&<ul id="akh-dest-list" role="listbox">{matches.map((c,i)=>{const n=roaming.bundles.filter(b=>b.countries.includes(c)).length;return <li key={c} id={`akh-dest-${i}`} role="option" aria-selected={i===active} onMouseDown={event=>{event.preventDefault();pick(c);}}><Icon name="globe"/>{c}<small>{n} bundles</small></li>;})}</ul>}
    <div className="akh-popular"><span>Popular:</span>{["Saudi Arabia","Türkiye","United Kingdom","Egypt","United Arab Emirates"].filter(c=>roaming.countries.includes(c)).map(c=><button key={c} type="button" aria-pressed={dest===c} onClick={()=>pick(c)}>{c==="United Arab Emirates"?"UAE":c}</button>)}</div>
   </form>
  </div>
  <div className="akh-zone-row">{ZONES.map(z=>{const list=roaming.bundles.filter(b=>b.zone===z.id),from=Math.min(...list.map(b=>b.price));return <button key={z.id} type="button" aria-pressed={zone===z.id&&!dest} onClick={()=>{setZone(z.id);setDest(null);setQuery("");requestAnimationFrame(()=>results.current?.scrollIntoView({behavior:"smooth",block:"nearest"}));}}><img src={z.icon} alt=""/><span><strong>{z.title} roaming</strong><small>{z.copy}</small></span><em>from KD {from}</em></button>;})}</div>
  <div ref={results} className="akh-roam-results" aria-live="polite">
   {none?<div className="akh-empty"><Icon name="globe"/><p>We couldn’t find “{dest.replace("__none__","")}”. Check the spelling, or ask stc AI about your destination.</p><button type="button" className="akh-btn akh-btn-outline" onClick={()=>window.dispatchEvent(new Event("stc-ai-open-chat"))}>Ask stc AI</button></div>
   :pool.length>0&&<>
    <div className="akh-roam-head">
     <div><small>{dest?"Bundles that work in":"Bundles for"}</small><h3>{dest||`${ZONES.find(z=>z.id===zone).title} roaming`}</h3></div>
     <div className="akh-tabs" role="tablist" aria-label="Line type">{["postpaid","prepaid"].map(t=><button key={t} role="tab" type="button" aria-selected={type===t} onClick={()=>setType(t)}>{t==="postpaid"?"Postpaid":"Prepaid"}<span>{counts[t]}</span></button>)}</div>
    </div>
    {shown.length?<Rail label="roaming bundles" className="akh-bundle-rail">{shown.map(b=><BundleCard key={b.id} bundle={b} notify={notify}/>)}</Rail>:<div className="akh-empty"><p>No {type} bundles for this destination. Try the other line type.</p></div>}
    <div className="akh-roam-foot"><p><Icon name="help"/>Bundles start when you’re outside Kuwait or once activated. After the daily cap, speed reduces to 512Kbps until the next day.</p><button type="button" className="akh-link" onClick={()=>openService("new-line",{line:"travel"})}>No stc line? Get a Traveller eSIM<Arrow/></button></div>
   </>}
  </div>
 </div></section>;
}

/* ---------- Everything stc: bento of categories with live starting prices ---------- */
const CATEGORY_ACTIONS={
 "/en/e-store":{kind:"section",target:"akh-devices",tab:"smartphone",label:"Shop devices",tone:"purple",size:"hero",blurb:"Phones, tablets, gaming and more — pay monthly, with zeed or cash."},
 "/en/postpaid-plans":{kind:"section",target:"akh-plans",tab:"postpaid",start:"postpaid",label:"See plans",tone:"coral",blurb:"Always ON plans with 5G Advanced."},
 "/en/prepaid-plans":{kind:"section",target:"akh-plans",tab:"prepaid",start:"prepaid",label:"See plans",tone:"sun",blurb:"go plans, no commitment."},
 "/en/postpaid-internet-plans":{kind:"section",target:"akh-plans",tab:"internet",start:"internet",label:"See plans",tone:"night",blurb:"FULL 5G data plans."},
 "/en/home-internet-5G-plans":{kind:"section",target:"akh-plans",tab:"home",start:"home",label:"See plans",tone:"teal",blurb:"baity 5G outdoor router + mesh."},
 "/en/home-internet-Fiber-plans":{kind:"section",target:"akh-plans",tab:"fiber",start:"fiber",label:"See plans",tone:"night",blurb:"Fiber speeds for gaming homes."},
 "/en/vip-postpaid-plans":{kind:"section",target:"akh-plans",tab:"vip",label:"See tamayouz",tone:"plain",size:"wide",blurb:"Premium postpaid with a platinum number."},
 "/en/youth-postpaid-plans":{kind:"section",target:"akh-plans",tab:"youth",label:"See plans",tone:"coral",blurb:"Extra social data for young customers."},
};
const EXISTING=[
 {id:"pay",title:"Pay your bill",blurb:"Quick Pay with your number, Civil ID or contract no.",img:"/cdn/images/quick_payment_0bad0ec353.webp",tone:"purple",size:"hero",label:"Pay now",run:()=>openService("pay")},
 {id:"topup",title:"Recharge",blurb:"Top up a prepaid line.",glyph:"topup",tone:"coral",label:"Recharge",run:()=>openService("topup")},
 {id:"roam",title:"Roaming",blurb:"Bundles for 150+ countries.",glyph:"plane",tone:"teal",label:"Find bundles",run:()=>jump("akh-roaming")},
 {id:"qitaf",title:"qitaf rewards",blurb:"Earn and redeem points.",img:"/cdn/images/FSB_Register_Now_385_x_350_En_copy_de6a56c58f_1bb6d7ecc1.avif",tone:"sun",label:"Explore qitaf",href:"/en/qitaf-rewards"},
 {id:"trade",title:"Upgrade with trade-in",blurb:"Old device to stc credit.",glyph:"switch",tone:"plain",label:"How it works",run:()=>openService("tradein")},
 {id:"esim",title:"Switch to eSIM",blurb:"Go digital in minutes.",img:"/media/cws/sites/stckw/1602661600323/eSIM-banner-231024-_switch-card-460x288.webp",tone:"night",label:"Get started",run:()=>openService("esim")},
 {id:"addons",size:"wide",title:"Add-ons & boosters",blurb:"More data when you need it.",glyph:"bolt",tone:"coral",label:"See add-ons",href:"/en/booster-add-ons"},
 {id:"gift",size:"wide",title:"Gift cards",blurb:"Gaming, streaming, shopping.",img:"/cdn/images/Taly_1_AW_210426_itunes_380_u350_16_ba9185b729_25cd0dee6e.avif",tone:"plain",label:"Browse cards",run:()=>jump("akh-vouchers")},
 {id:"civil",title:"Update Civil ID",blurb:"Keep your line active.",glyph:"id",tone:"teal",label:"Update now",run:()=>openService("civil")},
 {id:"track",size:"wide",title:"Track my order",blurb:"See where your order is.",glyph:"clock",tone:"sun",label:"Track",run:()=>openService("track")},
];
const jump=(target,tab)=>{window.dispatchEvent(new CustomEvent("akh-reveal",{detail:{id:target}}));window.dispatchEvent(new CustomEvent("akh-section",{detail:{target,tab}}));revealAndScroll(target,{reveal:false});};
function Tile({title,blurb,img,glyph,products,tone,size,from,label,href,onClick}){
 return <a href={href||"#"} onClick={onClick} className={`akh-tile tone-${tone||"plain"} ${size==="hero"?"is-hero":size==="wide"?"is-wide":""} ${glyph?"is-glyph":""} ${products?"is-products":""}`}>
  {products?<span className="akh-tile-products">{products.map((p,i)=><img key={i} src={p} alt="" loading="lazy"/>)}</span>:glyph?<span className="akh-tile-glyph"><Icon name={glyph}/></span>:<span className="akh-tile-art"><img src={img} alt="" loading="lazy"/></span>}
  <span className="akh-tile-text"><strong>{title}</strong>{blurb&&<small>{blurb}</small>}</span>
  {from!=null&&<span className="akh-tile-price"><small>from</small>KD {from}</span>}
  <span className="akh-tile-go">{label||"Explore"}<Arrow/></span>
 </a>;
}
export function Categories({categories,starts,devices=[]}){
 const [who,setWho]=useState("new");
 useSection("akh-more",d=>d.tab&&setWho(d.tab));
 const extraNew=[{id:"switch",size:"wide",title:"Switch to stc",blurb:"Keep your number, join stc.",img:"/cdn/images/1_327acc58d3.avif",tone:"plain",label:"Switch now",run:()=>openService("switch")},{id:"travel",size:"wide",title:"Traveller eSIM",blurb:"Data for your trip.",glyph:"plane",tone:"teal",label:"Get eSIM",run:()=>openService("new-line",{line:"travel"})}];
 return <>
  <div className="akh-who" role="tablist" aria-label="Customer type">{[["new","New customer"],["existing","Existing customer"]].map(([id,l])=><button key={id} role="tab" type="button" aria-selected={who===id} onClick={()=>setWho(id)}>{l}</button>)}</div>
  <div className="akh-bento" key={who}>{who==="new"?<>
   {categories.map(cat=>{const cfg=CATEGORY_ACTIONS[new URL(cat.href,"https://x").pathname];return <Tile key={cat.id} title={cat.title.replace(/^\w/,c=>c.toUpperCase())} blurb={cfg?.blurb} img={cat.image} products={cfg?.size==="hero"&&devices.length>=3?devices.slice(0,3):undefined} tone={cfg?.tone} size={cfg?.size} from={cfg?.start?starts?.[cfg.start]:null} label={cfg?.label} href={cat.href}
    onClick={e=>{if(!cfg||cfg.kind==="link")return;e.preventDefault();if(cfg.kind==="service")openService(cfg.service,cfg.initial);else jump(cfg.target,cfg.tab);}}/>;})}
   {extraNew.map(x=><Tile key={x.id} {...x} onClick={e=>{e.preventDefault();x.run();}}/>)}
  </>:EXISTING.map(x=><Tile key={x.id} {...x} onClick={x.run?e=>{e.preventDefault();x.run();}:undefined}/>)}</div>
 </>;
}

/* ---------- mystc app showcase (screenshots from the App Store listing) ---------- */
const APP_FEATURES=[
 {id:"new",label:"All-new app",icon:"star",img:"/media/mystc/shot-2.png",title:"The all-new mystc KW is here",copy:"A completely upgraded app designed around you. Manage everything in one place."},
 {id:"selfcare",label:"Bills & usage",icon:"pay",img:"/media/mystc/shot-5.png",title:"Ultimate control in one app",copy:"Track your usage, settle bills and manage all your services on the go."},
 {id:"shop",label:"eStore",icon:"store",img:"/media/mystc/shot-4.png",title:"Your digital shopping destination",copy:"Explore the latest smartphones, premium gadgets and exclusive online deals."},
 {id:"qitaf",label:"qitaf",icon:"gift",img:"/media/mystc/shot-6.png",title:"More than just points",copy:"Turn your loyalty into qitaf rewards and premium experiences."},
 {id:"roam",label:"Roaming",icon:"plane",img:"/media/mystc/shot-7.png",title:"Travel smart, stay connected",copy:"Activate global roaming packages instantly, before you land."},
 {id:"deals",label:"Your deals",icon:"bolt",img:"/media/mystc/shot-8.png",title:"Deals made just for you",copy:"Personalized offers and premium benefits for your lifestyle."},
];
export function AppShowcase(){
 const [i,setI]=useState(0),touch=useRef(null);const n=APP_FEATURES.length,f=APP_FEATURES[i];
 const go=k=>setI((k+n)%n);
 useSection("akh-app",d=>{const k=APP_FEATURES.findIndex(x=>x.id===d.tab);if(k>=0)setI(k);});
 return <section className="akh-section akh-appx" id="akh-app" aria-labelledby="akh-app-title"><div className="akh-shell akh-appx-grid">
  <div className="akh-appx-copy">
   <div className="akh-appx-brand"><img src="/media/mystc/icon.jpg" alt="" width="64" height="64"/><div><p className="akh-eyebrow">mystc KW app</p><strong>Recharge, pay, manage your line</strong></div></div>
   <h2 id="akh-app-title">Your whole stc world, in one app</h2>
   <div className="akh-appx-tabs" role="tablist" aria-label="App features">{APP_FEATURES.map((x,k)=><button key={x.id} role="tab" type="button" aria-selected={i===k} aria-controls="akh-appx-stage" onClick={()=>setI(k)}><span><Icon name={x.icon}/></span><b>{x.label}</b></button>)}</div>
   <div className="akh-appx-feature" key={f.id} aria-live="polite"><h3>{f.title}</h3><p>{f.copy}</p></div>
   <div className="akh-apps akh-appx-stores">{APPS.map(([name,href,img])=><a key={name} href={href} target="_blank" rel="noopener noreferrer"><img src={img} alt={`Download mystc on ${name}`}/></a>)}</div>
  </div>
  <div className="akh-appx-stage" id="akh-appx-stage" role="tabpanel" aria-label={f.title}
   onTouchStart={e=>touch.current=e.touches[0].clientX} onTouchEnd={e=>{if(touch.current==null)return;const d=e.changedTouches[0].clientX-touch.current;if(Math.abs(d)>40)go(i+(d<0?1:-1));touch.current=null;}}>
   <span className="akh-appx-glow" aria-hidden="true"/>
   {APP_FEATURES.map((x,k)=>{const off=((k-i+n+Math.floor(n/2))%n)-Math.floor(n/2);return <button key={x.id} type="button" tabIndex={off===0?-1:0} aria-hidden={off!==0} className={`akh-appx-shot ${off===0?"is-front":""}`} style={{"--off":off,zIndex:10-Math.abs(off),opacity:Math.abs(off)>2?0:1}} onClick={()=>setI(k)}><img src={x.img} alt={off===0?`mystc app: ${x.title}`:""} loading="lazy"/></button>;})}
   <div className="akh-appx-nav"><button type="button" onClick={()=>go(i-1)} aria-label="Previous feature"><Icon name="left"/></button><span>{i+1} / {n}</span><button type="button" onClick={()=>go(i+1)} aria-label="Next feature"><Arrow/></button></div>
  </div>
 </div>
 <div className="akh-shell akh-appx-stats">{STATS.map(item=><div key={item.label}><strong>{item.value}</strong><span>{item.label}</span><small>{item.copy}</small></div>)}</div>
 </section>;
}

/* ---------- Vouchers ---------- */
export function Vouchers({vouchers}){
 const [cat,setCat]=useState("All");
 useSection("akh-vouchers",d=>d.tab&&setCat(d.tab));
 const items=vouchers.items.filter(item=>cat==="All"||item.category?.toLowerCase()===cat.toLowerCase());
 const tabs=vouchers.categories.map(item=>({id:item.category,label:item.title,count:item.category==="All"?vouchers.items.length:vouchers.items.filter(v=>v.category?.toLowerCase()===item.category.toLowerCase()).length}));
 return <section className="akh-section akh-vouchers" id="akh-vouchers" aria-labelledby="akh-vouchers-title"><div className="akh-shell">
  <SectionHead id="akh-vouchers-title" eyebrow="A little more rewarding" title="eVouchers & gift cards" copy="Gaming, entertainment and shopping cards delivered digitally. Perfect for you, or as a gift." href="#service-vouchers-all" label="Browse all eVouchers"/>
  <Tabs label="Voucher category" items={tabs} value={cat} onChange={setCat}/>
  <Rail label="eVouchers" className="akh-voucher-rail">{items.slice(0,12).map(item=><a className="akh-voucher" href={item.href} key={`${item.id}-${item.title}`} onClick={event=>{const group=new URL(item.href,location.origin).searchParams.get("voucherGroupId");if(!group)return;event.preventDefault();openService("vouchers",{group});}}><span><img src={item.image||item.logo} alt="" loading="lazy"/></span><small>{item.category}</small><strong>{item.title}</strong><b>Buy now<Arrow/></b></a>)}</Rail>
 </div></section>;
}

/* ---------- Help & FAQs ---------- */
export function Help({faqs,help}){
 const [cat,setCat]=useState(faqs[0]?.id),[open,setOpen]=useState(0);
 useSection("akh-help",d=>{if(d.tab){setCat(d.tab);setOpen(0);}});
 const group=faqs.find(item=>item.id===cat)||faqs[0];
 const icons={chat:"chat",help:"help",stores:"store",contact:"contact"};
 const copy={chat:"Instant answers, any time",help:"Guides and FAQs",stores:"Branches near you",contact:"Call, email or social"};
 return <section className="akh-section akh-help" id="akh-help" aria-labelledby="akh-help-title"><div className="akh-shell">
  <SectionHead id="akh-help-title" eyebrow="Here when you need us" title="How can we help?" copy="Quick answers to the questions customers ask most." href="/en/helpcenter" label="Visit help center"/>
  <div className="akh-help-grid">
   <div className="akh-faq">
    {group&&<><Tabs label="Question topic" items={faqs.map(item=>({id:item.id,label:item.title}))} value={group.id} onChange={id=>{setCat(id);setOpen(0);}}/>
    <div className="akh-accordion">{group.items.map((item,i)=>{const id=`akh-faq-${group.id}-${i}`;return <div key={id} className={open===i?"is-open":""}><h3><button type="button" aria-expanded={open===i} aria-controls={id} onClick={()=>setOpen(open===i?-1:i)}>{item.question}<Icon name="chev"/></button></h3><div id={id} role="region" hidden={open!==i}><p>{item.answer}</p></div></div>;})}</div></>}
   </div>
   <div className="akh-support"><a href="#tour" className="akh-support-tour" onClick={event=>{event.preventDefault();window.dispatchEvent(new Event("akh-tour"));}}><span><Icon name="star"/></span><div><strong>Take the page tour</strong><small>A 2-minute guide to everything here</small></div><Arrow/></a>{help.map(item=><a key={item.id} href={item.href} onClick={item.action==="chat"?event=>{event.preventDefault();window.dispatchEvent(new Event("stc-ai-open-chat"));}:undefined}><span><Icon name={icons[item.id]}/></span><div><strong>{item.title}</strong><small>{copy[item.id]}</small></div><Arrow/></a>)}
    <div className="akh-support-call"><small>Call us from your stc line</small><a href="tel:102"><strong>102</strong></a><small>WhatsApp: <a href="https://wa.me/96550055102" target="_blank" rel="noopener noreferrer">+965 5005 5102</a></small></div>
   </div>
  </div>
 </div></section>;
}

/* ---------- Page ---------- */
export default function AkHome1({content,nav,routes}){
 useHomepageAnalytics();
 return <AkhShell nav={nav} routes={routes}><HomeContent content={content}/></AkhShell>;
}

/* Quick actions: a two-row dock. "Get a new line" leads as the main conversion action; on phones the dock becomes a swipeable two-row slider with page dots. */
const QA_TINT={pay:"#4f008c",topup:"#ff375e",switch:"#0e9f8f",esim:"#1d6fd8",vouchers:"#d9822b",civil:"#2f8f4e",stores:"#b0127a",track:"#46566a"};
// only: show just these actions (in this order) beside the featured card; rename: override a title or line per action.
export function QuickActions({onOpen,only,rename={}}){
 const track=useRef(null),[page,setPage]=useState(0),[pages,setPages]=useState(1);
 const all=[...SERVICES,{id:"track",title:"Track order",copy:"Delivery & pickup status",href:"#service-track",icon:"clock"}];
 const featured=SERVICES.find(s=>s.id==="new-line"),rest=(only?only.map(id=>all.find(s=>s.id===id)).filter(Boolean):all.filter(s=>s.id!=="new-line")).map(s=>({...s,...rename[s.id]}));
 useEffect(()=>{const t=track.current;if(!t)return;const measure=()=>{setPages(Math.max(1,Math.round(t.scrollWidth/t.clientWidth)));setPage(Math.round(t.scrollLeft/t.clientWidth));};measure();t.addEventListener("scroll",measure,{passive:true});addEventListener("resize",measure);return()=>{t.removeEventListener("scroll",measure);removeEventListener("resize",measure);};},[]);
 const go=i=>track.current?.scrollTo({left:i*track.current.clientWidth,behavior:"smooth"});
 const open=(e,id)=>{e.preventDefault();onOpen(id);};
 return <nav className="akh-qa" id="akh-quick" aria-label="Quick services"><div className="akh-shell"><div className={`akh-qa-card${only?" is-row":""}`}>
  <a className="akh-qa-hero" href={featured.href} aria-haspopup="dialog" onClick={e=>open(e,featured.id)}>
   <span className="akh-qa-hero-ico"><Icon name={featured.icon}/></span>
   <span className="akh-qa-hero-copy"><small>Most popular</small><strong>{featured.title}</strong><em>Prepaid, postpaid & eSIM, delivered or ready in store</em></span>
   <span className="akh-qa-hero-go">Start<Arrow/></span>
  </a>
  <div className="akh-qa-track" ref={track}>{rest.map(item=><a key={item.id} href={item.href} aria-haspopup="dialog" style={{"--tint":QA_TINT[item.id]}} onClick={e=>open(e,item.id)}>
   <span className="akh-qa-ico"><Icon name={item.icon}/></span><span className="akh-qa-txt"><strong>{item.title}</strong><small>{item.copy}</small></span><Arrow/>
  </a>)}</div>
  {pages>1&&<div className="akh-qa-dots" role="group" aria-label="Quick actions pages">{Array.from({length:pages}).map((_,i)=><button key={i} type="button" aria-label={`Page ${i+1}`} aria-current={page===i} onClick={()=>go(i)}/>)}</div>}
 </div></div></nav>;
}

/* Shared page brain: service panels, pay tab and anchor links. Used by AK-home1 (stacked) and AK-home2 (explore hub). */
export function useHomeCore(content){
 const notify=useNotify(),[payTab,setPayTab]=useState("bill"),[panel,setPanel]=useState(null);
 const closePanel=useCallback(()=>{setPanel(null);if(location.hash.startsWith("#service-"))history.replaceState(null,"",location.pathname+location.search);},[]);
 // Actions that already have a section on this page scroll to it; new content opens in a side panel.
 const scrollTo=useCallback((target,focus)=>{revealAndScroll(target,{focus});return true;},[]);
 const showPanel=useCallback((id,initial)=>{
  if(id==="pay"||id==="topup"){setPanel(null);setPayTab(id==="topup"?"recharge":"bill");scrollTo("akh-assist","akh-pay-number");history.replaceState(null,"",location.pathname+location.search);return;}
  if(id==="vouchers"&&!initial){setPanel(null);scrollTo("akh-vouchers");history.replaceState(null,"",location.pathname+location.search);return;}
  setPanel({id,initial,key:Date.now()});history.replaceState(null,"",`#service-${id}`);
 },[scrollTo]);
 useEffect(()=>{
  const fromHash=()=>{const id=location.hash.replace("#service-","");if(!location.hash.startsWith("#service-"))return;if(id==="vouchers-all"){setPanel({id:"vouchers",initial:{all:true},key:Date.now()});history.replaceState(null,"","#service-vouchers");return;}if(SERVICES.some(s=>s.id===id)||["track","tradein"].includes(id))setTimeout(()=>{let handoff=null;try{handoff=JSON.parse(sessionStorage.getItem("akh-service-initial")||"null");sessionStorage.removeItem("akh-service-initial");}catch{}showPanel(id,handoff?.id===id?handoff.initial:undefined);},300);};
  const open=event=>showPanel(event.detail.id,event.detail.initial);
  fromHash();addEventListener("hashchange",fromHash);addEventListener("akh-open-service",open);
  return()=>{removeEventListener("hashchange",fromHash);removeEventListener("akh-open-service",open);};
 },[showPanel]);
 // Anchor links for every section and tab: #plans-postpaid, #devices-tablets, #roaming-turkey, #vouchers-gaming, #help-roaming…
 const routes=useMemo(()=>{
  const slug=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/&/g," and ").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const r={},add=(keys,route)=>[].concat(keys).forEach(k=>{if(k&&!r[k])r[k]=route;});
  add(["top","home","hero","featured"],{id:"akh-hero"});
  add(["quick-actions","services"],{id:"akh-quick"});
  add(["pay","pay-bill","quick-pay"],{id:"akh-assist",pay:"bill",focus:"akh-pay-number"});
  add(["recharge","top-up","topup"],{id:"akh-assist",pay:"recharge",focus:"akh-pay-number"});
  add(["ask-ai","stc-ai"],{id:"akh-ask-ai",focus:"akh-ai-query"});
  add(["offers","latest-offers"],{id:"akh-offers"});
  const hub=content.services.plansHub,PLAN_SLUG={internet:"postpaid-internet",postaddons:"add-ons",travel:"traveller-esim",roaming:"roaming-bundles",home:"home-5g",aman:"baity-5g-aman",vip:"vip"};
  add(["plans","all-plans"],{id:"akh-plans"});
  hub.tabs.forEach(t=>add([`plans-${PLAN_SLUG[t.id]||t.id}`,`plans-${slug(t.label)}`],{id:"akh-plans",detail:{tab:t.id}}));
  add(["plans-prepaid-add-ons","prepaid-add-ons"],{id:"akh-plans",detail:{tab:"prepaid",view:"addons"}});
  add(["add-ons","addons","boosters","postpaid-add-ons"],{id:"akh-plans",detail:{tab:"postaddons"}});
  [["internet","internet"],["local","local-minutes"],["intl","international"],["roaming","roaming"]].forEach(([k,sl])=>add([`add-ons-${sl}`,`plans-add-ons-${sl}`],{id:"akh-plans",detail:{tab:"postaddons",kind:k}}));
  add(["compare-plans","compare"],{id:"akh-plans",detail:{compare:true}});
  add(["devices","shop-devices"],{id:"akh-devices"});
  content.deviceGroups.filter(g=>g.items.length).forEach(g=>add([`devices-${slug(g.title)}`,`devices-${slug(g.id)}`],{id:"akh-devices",detail:{tab:g.id}}));
  add(["wearables"],{id:"akh-wearables"});
  add(["device-ownership","own"],{id:"akh-own"});
  add(["trade-in","tradein"],{id:"akh-trade-in"});
  add(["zeed"],{id:"akh-zeed"});
  add(["stc-protect","protect"],{id:"akh-protect"});
  add(["home-internet","internet-finder"],{id:"akh-internet"});
  add(["roaming"],{id:"akh-roaming"});
  [["gcc","gcc"],["global","global"],["turkey","turkey"],["turkey","turkiye"]].forEach(([z,sl])=>add(`roaming-${sl}`,{id:"akh-roaming",detail:{zone:z}}));
  content.services.roaming.countries.forEach(c=>add(`roaming-${slug(c)}`,{id:"akh-roaming",detail:{country:c}}));
  add(["more-value","everything-stc","categories"],{id:"akh-more"});
  add(["new-customer","new-customers"],{id:"akh-more",detail:{tab:"new"}});
  add(["existing-customer","existing-customers"],{id:"akh-more",detail:{tab:"existing"}});
  add(["vouchers","evouchers","gift-cards"],{id:"akh-vouchers",detail:{tab:"All"}});
  (content.vouchers.categories||[]).filter(c=>c.category!=="All").forEach(c=>add([`vouchers-${slug(c.title)}`,`vouchers-${slug(c.category)}`],{id:"akh-vouchers",detail:{tab:c.category}}));
  add(["app","mystc-app","mystc"],{id:"akh-app"});
  APP_FEATURES.forEach(f=>add([`app-${slug(f.label)}`,`app-${f.id}`],{id:"akh-app",detail:{tab:f.id}}));
  add(["help","faqs","support"],{id:"akh-help"});
  (content.faqs||[]).forEach(f=>add([`help-${slug(f.title)}`,`faqs-${slug(f.title)}`],{id:"akh-help",detail:{tab:f.id}}));
  return r;
 },[content]);
 const goAnchor=useCallback((hash,instant)=>{
  const route=routes[decodeURIComponent(String(hash||"").replace(/^#/,"")).toLowerCase()];if(!route)return false;
  if(route.pay)setPayTab(route.pay);
  window.dispatchEvent(new CustomEvent("akh-reveal",{detail:{id:route.id}}));
  if(route.detail)window.dispatchEvent(new CustomEvent("akh-section",{detail:{target:route.id,...route.detail}}));
  // Wait for the tab to render, then scroll so the section (and its new tab content) is in view.
  setTimeout(()=>{const node=document.getElementById(route.id);if(!node)return;const reduce=instant||matchMedia("(prefers-reduced-motion: reduce)").matches;
   const top=node.getBoundingClientRect().top+scrollY-(node.tagName==="ARTICLE"||route.id==="akh-ask-ai"?24:0)-stickyOffset(node);
   window.scrollTo({top:Math.max(0,top),behavior:reduce?"auto":"smooth"});settle(node,(node.tagName==="ARTICLE"||route.id==="akh-ask-ai"?24:0));node.classList.remove("akh-spotlight");void node.offsetWidth;node.classList.add("akh-spotlight");
   if(route.focus)setTimeout(()=>document.getElementById(route.focus)?.focus({preventScroll:true}),reduce?0:650);
  },80);
  return true;
 },[routes]);
 useEffect(()=>{
  if(location.hash)setTimeout(()=>goAnchor(location.hash),400);
  const onHash=()=>goAnchor(location.hash);
  // Same-page anchor clicks (even a link to the hash already in the address bar) always scroll and switch tabs.
  const onClick=e=>{if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey)return;const a=e.target.closest?.("a[href*='#']");if(!a||a.target==="_blank")return;let url;try{url=new URL(a.getAttribute("href"),location.href);}catch{return;}if(url.pathname!==location.pathname||!url.hash)return;
   if(!routes[decodeURIComponent(url.hash.slice(1)).toLowerCase()])return;e.preventDefault();if(location.hash!==url.hash)history.pushState(null,"",url.hash);goAnchor(url.hash);};
  addEventListener("hashchange",onHash);addEventListener("popstate",onHash);document.addEventListener("click",onClick);
  return()=>{removeEventListener("hashchange",onHash);removeEventListener("popstate",onHash);document.removeEventListener("click",onClick);};
 },[goAnchor,routes]);
 useEffect(()=>{window.__akhAnchors=Object.keys(routes);},[routes]);
 return {notify,payTab,setPayTab,panel,showPanel,closePanel};
}

/* Sections shared by both homepage layouts */
export function Offers({offers}){
 return <section className="akh-section akh-offers" id="akh-offers" aria-labelledby="akh-offers-title"><div className="akh-shell">
    <SectionHead id="akh-offers-title" eyebrow="Curated for you" title="Latest offers" copy="New devices, rewards and experiences from stc Kuwait." href="/en/latest-offers" label="See all offers"/>
    <Rail label="offers" className="akh-offer-rail">{offers.map(offer=><a className="akh-offer" href={offer.href} key={offer.id}>{offer.productImage?<span className="akh-offer-media is-product"><img src={offer.productImage} alt="" loading="lazy"/></span>:offer.promo?<span className="akh-offer-media is-promo" aria-hidden="true"><strong>%</strong><i>Deals on devices, plans & more</i></span>:<picture className="akh-offer-media"><source media="(max-width:767px)" srcSet={offer.mobileImage}/><img src={offer.image} alt="" loading="lazy"/></picture>}<div><small>{offer.eyebrow}</small><h3>{offer.title}</h3><p>{offer.description}</p><b>{offer.action||"Explore"}<Arrow/></b></div></a>)}
     <a className="akh-offer akh-offer-qitaf" href="/en/qitaf-rewards"><span className="akh-offer-media is-qitaf" aria-hidden="true"><Icon name="gift"/><strong>qitaf</strong><i>Earn points · Redeem rewards</i></span><div><small>Rewards</small><h3>qitaf rewards</h3><p>Earn points on your bills and redeem them with partners.</p><b>Join qitaf<Arrow/></b></div></a>
    </Rail>
   </div></section>;
}
export function Wearables({banner}){
 return <section className="akh-banner" id="akh-wearables" aria-labelledby="akh-banner-title"><div className="akh-shell"><a className="akh-banner-card" href={banner.href}>
    <picture><source media="(max-width:767px)" srcSet={banner.mobileImage}/><img src={banner.image} alt="Samsung Galaxy Watch9 and Watch Ultra2" loading="lazy"/></picture>
    <div><p className="akh-eyebrow">Wearables</p><h2 id="akh-banner-title">{banner.title}</h2><p>From everyday wellness to extreme performance.</p><span className="akh-btn akh-btn-coral">Shop now<Arrow/></span></div>
   </a></div></section>;
}
export function MoreValue({content}){
 return <section className="akh-section akh-categories" id="akh-more" aria-labelledby="akh-cat-title"><div className="akh-shell">
    <SectionHead id="akh-cat-title" eyebrow="Explore your way" title="More value with stc" copy="Buy, manage, switch and get support, all in one place. Choose what fits you."/>
    <Categories categories={content.categories} starts={content.planStarts} devices={(content.deviceGroups.find(g=>g.id==="smartphone")?.items||[]).map(d=>d.image)}/>
   </div></section>;
}

export function HomeContent({content}){
 const {notify,payTab,setPayTab,panel,showPanel,closePanel}=useHomeCore(content);
 const {banners}=content;
 return <>
   <h1 className="akh-sr">stc Kuwait: mobile plans, devices, home internet and roaming</h1>
   {/* 1 · Main campaign */}
   <Hero slides={content.heroSlides}/>

   {/* 2 · Top tasks, Get a new line leads */}
   <QuickActions onOpen={showPanel}/>

   {/* 3 · Existing customers: pay and ask */}
   <section className="akh-section akh-assist" id="akh-assist" aria-labelledby="akh-pay-title"><div className="akh-shell akh-assist-grid"><PayWidget tab={payTab} setTab={setPayTab} notify={notify}/><AiCard/></div></section>

   {/* 4 · Plans: the main revenue driver */}
   <PlanHub hub={content.services.plansHub} notify={notify}/>

   {/* 4b · Customize your plan, right after the plans it starts from */}
   <PlanBuilder hub={content.services.plansHub} stores={content.services.stores} variant="home1"/>

   {/* 4 · Offers that build on the plan choice */}
   <Offers offers={content.offers}/>

   {/* 5 · Devices: second revenue driver */}
   <Devices groups={content.deviceGroups}/>

   {/* 6 · How to afford it: trade-in, zeed, protect */}
   <Ownership groups={content.deviceGroups}/>

   {/* 7 · Wearables as an add-on sale */}
   <Wearables banner={banners.watch}/>

   {/* 8 · Home internet (long-term contracts) */}
   <Internet banner={banners.internet} groups={content.planGroups}/>

   {/* 10 · Roaming (move up to 4 in travel seasons) */}
   <Roaming roaming={content.services.roaming}/>

   {/* 11 · New / existing customer catch-all */}
   <MoreValue content={content}/>

   {/* 12 · Support content */}
   <Vouchers vouchers={content.vouchers}/>

   {/* 13 · App, then help */}
   <AppShowcase/>

   {content.faqs?.length>0&&<Help faqs={content.faqs} help={content.help}/>}
   <PageTour onAction={id=>id==="compare"?(document.getElementById("akh-plans")?.scrollIntoView({behavior:"smooth"}),window.dispatchEvent(new CustomEvent("akh-section",{detail:{target:"akh-plans",compare:true}}))):showPanel(id)}/>
   {panel&&<ServicePanel key={panel.key} service={panel.id} initial={panel.initial} data={content.services} onClose={closePanel} onSwitch={showPanel}/>}
 </>;
}

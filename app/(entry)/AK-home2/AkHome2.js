"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";

import ServicePanel from "../../components/akh/ServicePanel";
import PageTour from "../../components/akh/PageTour";
import PlanBuilder from "../../components/akh/PlanBuilder";
import {Icon,Arrow,Spark,AkhShell,revealAndScroll} from "../../components/akh/AkhUI";
import {useHomeCore,useHomepageAnalytics,Hero,PayWidget,AiCard,QuickActions,PlanHub,Offers,Devices,Ownership,Wearables,Internet,Roaming,MoreValue,Vouchers,AppShowcase,Help} from "../AK-home1/AkHome1";

/*
 AK-home2: the same content as AK-home1 in about a quarter of the scrolling.
 1. Launchpad: campaign carousel beside a pay / recharge / stc AI command card, then quick actions.
 2. Explore hub: one sticky tab bar for every other section. All panels stay mounted (hidden), so anchor links,
    the page tour and cross-section buttons can open any panel and any tab inside it.
*/
const TABS=[
 {id:"plans",label:"Plans",icon:"sim",anchor:"plans",sections:["akh-plans"]},
 {id:"customize",label:"Customize",icon:"switch",anchor:"customize",sections:["akh-customize"]},
 {id:"offers",label:"Offers",icon:"star",anchor:"offers",sections:["akh-offers"]},
 {id:"devices",label:"Devices",icon:"phone",anchor:"devices",sections:["akh-devices"]},
 {id:"upgrade",label:"Trade-in & zeed",icon:"switch",anchor:"device-ownership",sections:["akh-own","akh-trade-in","akh-zeed","akh-protect","akh-wearables"]},
 {id:"home",label:"Home internet",icon:"home",anchor:"home-internet",sections:["akh-internet"]},
 {id:"roaming",label:"Roaming",icon:"globe",anchor:"roaming",sections:["akh-roaming"]},
 {id:"foryou",label:"For you",icon:"store",anchor:"more-value",sections:["akh-more"]},
 {id:"vouchers",label:"Gift cards",icon:"gift",anchor:"vouchers",sections:["akh-vouchers"]},
 {id:"app",label:"mystc app",icon:"data",anchor:"app",sections:["akh-app"]},
 {id:"help",label:"Help",icon:"help",anchor:"help",sections:["akh-help"]},
];
const tabOfSection=id=>TABS.find(t=>t.sections.includes(id));
// The 11 topics are grouped into 4 menus so the bar stays short and calm.
const GROUPS=[
 {id:"plans",label:"Plans & offers",short:"Plans",icon:"sim",tabs:["plans","customize","offers","foryou"]},
 {id:"devices",label:"Devices",short:"Devices",icon:"phone",tabs:["devices","upgrade"]},
 {id:"travel",label:"Home & travel",short:"Home & travel",icon:"globe",tabs:["home","roaming"]},
 {id:"more",label:"Help & more",short:"More",icon:"help",tabs:["vouchers","app","help"]},
];

function Launchpad({content,payTab,setPayTab,notify}){
 const [mode,setMode]=useState("pay");
 useEffect(()=>{const on=e=>{const id=e.detail?.id;if(id==="akh-ask-ai")setMode("ai");else if(id==="akh-assist"||id==="akh-pay")setMode("pay");};addEventListener("akh-reveal",on);return()=>removeEventListener("akh-reveal",on);},[]);
 const pick=(m,t)=>{setMode(m);if(t)setPayTab(t);};
 return <section className="akh2-launch" aria-label="Start here">
  <div className="akh-shell akh2-launch-grid">
   <div className="akh2-hero"><Hero slides={content.heroSlides}/></div>
   <aside className="akh2-cmd" id="akh-assist" aria-label="Pay, recharge or ask stc AI">
    <div className="akh2-cmd-tabs" role="tablist" aria-label="What would you like to do?">
     {[["pay","bill","Pay bill / Recharge","pay"],["ai",null,"Ask stc AI","spark"]].map(([m,t,l,ic])=>{const on=mode===m;return <button key={l} type="button" role="tab" aria-selected={on} onClick={()=>pick(m,t)}>{ic==="spark"?<Spark/>:<Icon name={ic}/>}<span>{l}</span></button>;})}
    </div>
    <div className="akh2-cmd-body" key={mode}>{mode==="ai"?<AiCard/>:<PayWidget tab={payTab} setTab={setPayTab} notify={notify} merged/>}</div>
   </aside>
  </div>
 </section>;
}

function Explore({content,notify}){
 const hub=content.services.plansHub,[active,setActive]=useState("plans"),[menu,setMenu]=useState(null),bar=useRef(null),root=useRef(null);
 // Dropdown: focus the first item when it opens; close on Escape or a click outside.
 useEffect(()=>{
  if(!menu)return;
  requestAnimationFrame(()=>bar.current?.querySelector(`#akh2-menu-${menu} [role=menuitem]`)?.focus({preventScroll:true}));
  const out=e=>{if(!e.target.closest?.(".akh2-groups"))setMenu(null);};
  const esc=e=>{if(e.key==="Escape"){setMenu(null);bar.current?.querySelector(`#akh2-group-${menu}`)?.focus();}};
  document.addEventListener("pointerdown",out);document.addEventListener("keydown",esc);
  return()=>{document.removeEventListener("pointerdown",out);document.removeEventListener("keydown",esc);};
 },[menu]);
 const onMenuKey=e=>{if(e.key!=="ArrowDown"&&e.key!=="ArrowUp"&&e.key!=="Home"&&e.key!=="End")return;e.preventDefault();const items=[...e.currentTarget.querySelectorAll("[role=menuitem]")],i=items.indexOf(document.activeElement);const n=e.key==="Home"?0:e.key==="End"?items.length-1:(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length;items.at(n)?.focus();};
 // Only the open panel is built at first; the rest are built in idle time so the first load stays light.
 const [mounted,setMounted]=useState(()=>new Set(["plans"])),mountedRef=useRef(mounted),pending=useRef([]);
 mountedRef.current=mounted;
 const mount=useCallback(id=>setMounted(m=>m.has(id)?m:new Set(m).add(id)),[]);
 useEffect(()=>{mount(active);},[active,mount]);
 useEffect(()=>{
  const idle=window.requestIdleCallback||(cb=>setTimeout(()=>cb({timeRemaining:()=>8}),200));
  const cancel=window.cancelIdleCallback||clearTimeout;
  let i=0,handle,stop=false;
  const next=()=>{if(stop)return;const t=TABS.slice(i).find(x=>!mountedRef.current.has(x.id));if(!t)return;i=TABS.indexOf(t)+1;mount(t.id);handle=idle(next,{timeout:1500});};
  const start=setTimeout(()=>{handle=idle(next,{timeout:1500});},1200);
  return()=>{stop=true;clearTimeout(start);cancel(handle);};
 },[mount]);
 // Section events that arrive before their panel exists are replayed once it has been built.
 useEffect(()=>{if(!pending.current.length)return;const ready=pending.current.filter(d=>mounted.has(tabOfSection(d.target)?.id));if(!ready.length)return;pending.current=pending.current.filter(d=>!ready.includes(d));requestAnimationFrame(()=>ready.forEach(d=>window.dispatchEvent(new CustomEvent("akh-section",{detail:{...d,replay:true}}))));},[mounted]);
 const minPrice=Math.min(...(hub.durations[1]||[]).map(p=>Number(p.price)).filter(Boolean));
 const hints={
  plans:Number.isFinite(minPrice)?`From KD ${minPrice}`:"Every plan",
  customize:"Build your own",
  offers:`${content.offers.length+1} offers`,
  devices:`${content.deviceGroups.reduce((n,g)=>n+g.items.length,0)} devices`,
  upgrade:"Pay monthly",
  home:"5G & fiber",
  roaming:`${content.services.roaming.countries.length} countries`,
  foryou:"New & existing",
  vouchers:`${content.vouchers.items?.length||0} brands`,
  app:"mystc KW",
  help:`${(content.faqs||[]).reduce((n,g)=>n+g.items.length,0)} answers`,
 };
 const index=TABS.findIndex(t=>t.id===active),next=TABS[(index+1)%TABS.length],prev=TABS[(index-1+TABS.length)%TABS.length];
 const scrollToPanel=useCallback(id=>revealAndScroll(`akh2-panel-${id}`,{reveal:false,spotlight:false,gap:0}),[]);
 const choose=useCallback((id,{scroll=true,hash=true}={})=>{
  setActive(id);
  const tab=TABS.find(t=>t.id===id);
  if(hash&&tab&&!location.hash.startsWith("#service-")&&!(id==="customize"&&location.hash.startsWith("#customize")))history.replaceState(null,"",`#${tab.anchor}`);
  setMenu(null);
  if(scroll)scrollToPanel(id);
 },[scrollToPanel]);
 // Anything on the page that points at a section (anchor links, quick actions, the tour, "Shop devices with zeed"…) opens its panel first.
 useEffect(()=>{
  const reveal=id=>{if(!id)return;const tab=tabOfSection(id)||TABS.find(t=>document.getElementById(id)?.closest(`[data-akh2-panel="${t.id}"]`));if(tab){mount(tab.id);setActive(tab.id);}};
  const onReveal=e=>{if(e.detail?.id)reveal(e.detail.id);else if(e.detail?.el){const p=e.detail.el.closest?.("[data-akh2-panel]");if(p)setActive(p.dataset.akh2Panel);}};
  const onSection=e=>{const d=e.detail||{};reveal(d.target);const tab=tabOfSection(d.target);if(tab&&!d.replay&&!mountedRef.current.has(tab.id)){pending.current.push(d);mount(tab.id);}};
  addEventListener("akh-reveal",onReveal);addEventListener("akh-section",onSection);
  return()=>{removeEventListener("akh-reveal",onReveal);removeEventListener("akh-section",onSection);};
 },[mount]);
 const panels={
  plans:<PlanHub hub={hub} notify={notify}/>,
  customize:<PlanBuilder hub={hub} stores={content.services.stores} variant="home2"/>,
  offers:<Offers offers={content.offers}/>,
  devices:<Devices groups={content.deviceGroups}/>,
  upgrade:<><Ownership groups={content.deviceGroups}/><Wearables banner={content.banners.watch}/></>,
  home:<Internet banner={content.banners.internet} groups={content.planGroups}/>,
  roaming:<Roaming roaming={content.services.roaming}/>,
  foryou:<MoreValue content={content}/>,
  vouchers:<Vouchers vouchers={content.vouchers}/>,
  app:<AppShowcase/>,
  help:content.faqs?.length?<Help faqs={content.faqs} help={content.help}/>:null,
 };
 return <section className="akh2-explore" id="akh-explore" ref={root} aria-labelledby="akh2-explore-title">
  <div className="akh-shell akh2-explore-head">
   <div><p className="akh-eyebrow">Explore stc</p><h2 id="akh2-explore-title">Everything stc, one tap away</h2></div>
   <p>Plans, devices, home internet, roaming, gift cards and help. Pick a topic and it opens right here, no long scrolling.</p>
  </div>
  <div className="akh2-bar-wrap"><div className="akh-shell akh2-groupbar">
   <nav className="akh2-groups" ref={bar} aria-label="Explore stc">
    {GROUPS.map(g=>{const on=g.tabs.includes(active),open=menu===g.id,cur=TABS.find(t=>t.id===active);
     return <div key={g.id} className={`akh2-group${on?" is-on":""}${open?" is-open":""}`}>
      <button type="button" className="akh2-group-btn" id={`akh2-group-${g.id}`} aria-haspopup="menu" aria-expanded={open} aria-controls={`akh2-menu-${g.id}`} onClick={()=>setMenu(open?null:g.id)} onKeyDown={e=>{if(e.key==="ArrowDown"){e.preventDefault();setMenu(g.id);}}}>
       <span className="akh2-group-ico"><Icon name={g.icon}/></span>
       <span className="akh2-group-txt"><strong><span className="lg">{g.label}</span><span className="sm">{g.short}</span></strong><small>{on?cur.label:g.tabs.map(id=>TABS.find(t=>t.id===id).label).join(" · ")}</small></span>
       <span className="akh2-chev" aria-hidden="true"><Icon name="chev"/></span>
      </button>
      {open&&<div className="akh2-menu" id={`akh2-menu-${g.id}`} role="menu" aria-labelledby={`akh2-group-${g.id}`} onKeyDown={onMenuKey}>
       {g.tabs.map(id=>{const t=TABS.find(x=>x.id===id);return <button key={id} type="button" role="menuitem" data-tab={id} aria-current={active===id?"true":undefined} onClick={()=>choose(id)}>
        <span className="akh2-menu-ico"><Icon name={t.icon}/></span><span className="akh2-menu-txt"><strong>{t.label}</strong><small>{hints[id]}</small></span>{active===id&&<span className="akh2-menu-on"><Icon name="check"/></span>}
       </button>;})}
      </div>}
     </div>;})}
   </nav>
  </div></div>
  <div className="akh2-panels">
   {TABS.map(t=><div key={t.id} id={`akh2-panel-${t.id}`} data-akh2-panel={t.id} role="region" aria-label={t.label} hidden={active!==t.id} className="akh2-panel">{mounted.has(t.id)?panels[t.id]:null}</div>)}
  </div>
  <div className="akh-shell akh2-pager">
   <button type="button" className="akh2-pager-btn is-prev" onClick={()=>choose(prev.id)}><Icon name="left"/><span><small>Previous</small><strong>{prev.label}</strong></span></button>
   <div className="akh2-dots" aria-hidden="true">{TABS.map(t=><i key={t.id} className={t.id===active?"is-on":""}/>)}</div>
   <button type="button" className="akh2-pager-btn is-next" onClick={()=>choose(next.id)}><span><small>Up next</small><strong>{next.label}</strong></span><Arrow/></button>
  </div>
 </section>;
}

function HomeContent2({content}){
 const {notify,payTab,setPayTab,panel,showPanel,closePanel}=useHomeCore(content);
 return <>
  <h1 className="akh-sr">stc Kuwait: mobile plans, devices, home internet and roaming</h1>
  <Launchpad content={content} payTab={payTab} setPayTab={setPayTab} notify={notify}/>
  <QuickActions onOpen={showPanel} only={["pay","switch","vouchers"]} rename={{pay:{title:"Pay bill / Recharge",copy:"Any stc number, no login"}}}/>
  <Explore content={content} notify={notify}/>
  <PageTour onAction={id=>{if(id!=="compare")return showPanel(id);window.dispatchEvent(new CustomEvent("akh-section",{detail:{target:"akh-plans",compare:true}}));revealAndScroll("akh-plans");}}/>
  {panel&&<ServicePanel key={panel.key} service={panel.id} initial={panel.initial} data={content.services} onClose={closePanel} onSwitch={showPanel}/>}
 </>;
}

export default function AkHome2({content,nav,routes}){
 useHomepageAnalytics("ak_home2");
 return <AkhShell nav={nav} routes={routes} className="akh2"><HomeContent2 content={content}/></AkhShell>;
}

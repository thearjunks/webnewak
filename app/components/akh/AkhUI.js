"use client";

import {createContext,useCallback,useContext,useEffect,useRef,useState} from "react";
import SiteHeader from "../SiteHeader";
import {AiChatWidget} from "../AiExperience";
import {AccountPanel} from "../account";
import "../checkout/checkout.css";

/* ---------- Icons (single stroke family, 24px grid) ---------- */
export const P={
 arrow:"M5 12h14M13 6l6 6-6 6",left:"M19 12H5M11 6l-6 6 6 6",chev:"m6 9 6 6 6-6",check:"m5 12 4.5 4.5L19 7",close:"m6 6 12 12M6 18 18 6",
 pay:"M3 6h18v12H3zM3 10h18M7 15h4",topup:"M12 3v12m0 0 4-4m-4 4-4-4M5 21h14",sim:"M8 3h8l4 4v14H4V7zM8 11h8v6H8zM12 11v6",switch:"M4 8h13m-4-4 4 4-4 4M20 16H7m4-4-4 4 4 4",
 esim:"M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM9 8h6v6H9zM10 18h4",gift:"M4 10h16v11H4zM3 6h18v4H3zM12 6v15M12 6C5 7 5 1 9 3l3 3Zm0 0c7 1 7-5 3-3l-3 3Z",
 id:"M3 5h18v14H3zM7 10h4M7 14h6M15 9h3v5h-3z",store:"M4 9h16v12H4zM3 4h18l-1 5H4L3 4Zm6 17v-6h6v6",data:"M4 17a8 8 0 0 1 16 0M7 17a5 5 0 0 1 10 0M10 17a2 2 0 0 1 4 0M12 20h.01",
 calls:"M7 3h4l2 5-3 2a15 15 0 0 0 4 4l2-3 5 2v4c0 2-2 4-4 4C9 20 4 15 3 7c0-2 2-4 4-4Z",sms:"M4 4h16v12H8l-4 4zM8 9h8M8 12h5",clock:"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
 globe:"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",help:"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2-12a2.5 2.5 0 1 1 4 2c-2 1-2 2-2 3m0 3h.01",
 chat:"M21 11a9 9 0 0 1-9 9H3l2-4a9 9 0 1 1 16-5ZM8 10h8M8 14h5",contact:"M4 5h16v14H4zM4 7l8 6 8-6",search:"M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5",
 pause:"M8 5v14M16 5v14",play:"M7 4v16l13-8z",up:"M12 19V5M6 11l6-6 6 6",router:"M4 14h16v6H4zM8 17h.01M12 17h.01M7 14l-2-6M17 14l2-6M9 8a4 4 0 0 1 6 0",
 home:"M3 11 12 4l9 7M5 10v10h14V10",bolt:"M13 2 4 14h7l-1 8 9-12h-7z",star:"m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
 shield:"M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z",compare:"M9 4H4v16h5M15 4h5v16h-5M12 2v20",plus:"M12 5v14M5 12h14",minus:"M5 12h14",plane:"M10 13 3 11l1-2 7 1 4-6h2l-2 7 5 1 1-2h2l-1 4-1 4h-2l-1-2-5 1 2 7h-2l-4-6z",
 phone:"M7 2h10v20H7zM11 18h2",
};
export const Icon=({name,className})=> <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d={P[name]||P.help}/></svg>;
export const Arrow=()=> <Icon name="arrow"/>;
export const Spark=()=> <svg className="akh-spark" viewBox="0 0 32 32" aria-hidden="true"><path d="m16 4 3.4 8.6L28 16l-8.6 3.4L16 28l-3.4-8.6L4 16l8.6-3.4L16 4Z"/><path d="m26 2 .9 2.1L29 5l-2.1.9L26 8l-.9-2.1L23 5l2.1-.9L26 2Z"/></svg>;
export const Social={
 instagram:"M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.5-1.5h.01",
 x:"M4 4l16 16M20 4 4 20",facebook:"M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8Z",youtube:"M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Zm7 1v6l5-3Z",
 linkedin:"M4 9h4v11H4zM6 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm5 5h4v2c1-2 6-2 6 3v6h-4v-6c0-2-2-2-2 0v6h-4z",tiktok:"M14 3v11a3.5 3.5 0 1 1-3.5-3.5M14 3c0 3 2 5 5 5",
};

/* Quick services — each opens its redesigned page. */
export const SERVICES=[
 {id:"pay",title:"Pay bill",copy:"Quick Pay",href:"#service-pay",icon:"pay"},
 {id:"topup",title:"Recharge",copy:"Prepaid credit",href:"#service-topup",icon:"topup"},
 {id:"new-line",title:"Get a new line",copy:"Prepaid & postpaid",href:"#service-new-line",icon:"sim"},
 {id:"switch",title:"Switch to stc",copy:"Keep your number",href:"#service-switch",icon:"switch"},
 {id:"esim",title:"Get an eSIM",copy:"Digital SIM",href:"#service-esim",icon:"esim"},
 {id:"vouchers",title:"Gift cards",copy:"eVouchers",href:"#service-vouchers",icon:"gift"},
 {id:"civil",title:"Update civil ID",copy:"Keep your line active",href:"#service-civil",icon:"id"},
 {id:"stores",title:"Find a store",copy:"Branches & hours",href:"#service-stores",icon:"store"},
];
const IN_PAGE={"/en/payment-channels":"pay","/en/gnl":"new-line","/en/switch-to-stc":"switch","/en/stc-esim":"esim","/en/update-civil-id":"civil","/en/find-us":"stores","/en/voucher":"vouchers"};
export const SOCIAL=[["instagram","https://instagram.com/stc_kwt"],["x","https://x.com/STC_KWT"],["facebook","https://www.facebook.com/stc.kwt/"],["youtube","https://www.youtube.com/channel/UC1JDVmKXd15ZjNT1Z5SlfmQ"],["linkedin","https://www.linkedin.com/company/stckuwait"],["tiktok","https://www.tiktok.com/@stc_kwt"]];
export const APPS=[["App Store","https://apps.apple.com/us/app/mystc-kw/id511293831","/cdn/images/App_store_en_1_0279e67706.svg"],["Google Play","https://play.google.com/store/apps/details?id=com.pixilapps.selfcare","/cdn/images/Google_play_en_1_8944fd5e69.svg"],["AppGallery","https://appgallery.huawei.com/app/C102474819","/cdn/images/Huawei_app_gallery_svg_1_7b9935cf4f.svg"]];
export const validMobile=value=>/^[4569]\d{7}$/.test(value);

/* ---------- Building blocks ---------- */
export function SectionHead({eyebrow,title,copy,href,label="View all",id}){
 return <header className="akh-head"><div><p className="akh-eyebrow">{eyebrow}</p><h2 id={id}>{title}</h2>{copy&&<p className="akh-lead">{copy}</p>}</div>{href&&<a className="akh-link" href={href}>{label}<Arrow/></a>}</header>;
}

export function Tabs({label,items,value,onChange,variant=""}){
 const refs=useRef([]);
 const keys=(event,index)=>{
  const step=event.key==="ArrowRight"?1:event.key==="ArrowLeft"?-1:0;if(!step)return;
  event.preventDefault();const next=(index+step+items.length)%items.length;onChange(items[next].id);refs.current[next]?.focus();
 };
 return <div className={`akh-tabs ${variant}`} role="tablist" aria-label={label}>{items.map((item,index)=><button key={item.id} ref={node=>refs.current[index]=node} role="tab" type="button" aria-selected={value===item.id} tabIndex={value===item.id?0:-1} onClick={()=>onChange(item.id)} onKeyDown={event=>keys(event,index)}>{item.label}{item.count!=null&&<span>{item.count}</span>}</button>)}</div>;
}

/* Horizontal rail with prev/next controls that reflect scroll position. */
export function Rail({children,label,className=""}){
 const track=useRef(null),[edge,setEdge]=useState({start:true,end:false});
 const measure=useCallback(()=>{const el=track.current;if(!el)return;const max=el.scrollWidth-el.clientWidth;setEdge({start:el.scrollLeft<=4,end:el.scrollLeft>=max-4});},[]);
 useEffect(()=>{measure();const el=track.current;el?.addEventListener("scroll",measure,{passive:true});addEventListener("resize",measure);return()=>{el?.removeEventListener("scroll",measure);removeEventListener("resize",measure);};},[measure,children]);
 const move=direction=>{const el=track.current;el.scrollBy({left:direction*Math.max(el.clientWidth*.8,280),behavior:"smooth"});};
 const scrollable=!(edge.start&&edge.end);
 return <div className={`akh-rail ${className}`}>
  <div className="akh-rail-track" ref={track} role="group" aria-label={label} tabIndex={0}>{children}</div>
  {scrollable&&<div className="akh-rail-nav"><button type="button" onClick={()=>move(-1)} disabled={edge.start} aria-label={`Previous ${label}`}><Icon name="left"/></button><button type="button" onClick={()=>move(1)} disabled={edge.end} aria-label={`Next ${label}`}><Arrow/></button></div>}
 </div>;
}

export function Modal({title,onClose,children,wide=false,side=false}){
 const box=useRef(null);
 useEffect(()=>{
  const previous=document.activeElement,overflow=document.body.style.overflow;document.body.style.overflow="hidden";
  box.current?.querySelector("button,a,input,select")?.focus();
  const key=event=>{
   if(event.key==="Escape")onClose();
   if(event.key==="Tab"){const nodes=[...box.current.querySelectorAll("button:not([disabled]),a[href],input,select")];if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
  };
  document.addEventListener("keydown",key);
  return()=>{document.removeEventListener("keydown",key);document.body.style.overflow=overflow;previous?.focus?.();};
 },[onClose]);
 return <div className={`akh-modal ${side?"is-side":""}`} onMouseDown={event=>event.target===event.currentTarget&&onClose()}>
  <div ref={box} className={`akh-modal-box ${wide?"is-wide":""}`} role="dialog" aria-modal="true" aria-label={title}>
   <button className="akh-modal-close" type="button" onClick={onClose} aria-label="Close"><Icon name="close"/></button>{children}
  </div>
 </div>;
}


/* ---------- Login drawer ---------- */
export function Login({onClose}){
 return <Modal title="Login to mystc" onClose={onClose} side>
  <p className="akh-eyebrow">Welcome to mystc</p><h2 className="akh-modal-title">Sign in to stc</h2>
  <AccountPanel onClose={onClose}/>
 </Modal>;
}


/* ---------- Shared page frame: header, footer, sign-in, toast, back-to-top, stc AI chat ---------- */
const NotifyContext=createContext(()=>{});
export const useNotify=()=>useContext(NotifyContext);

export function AkhFooter(){
 return <footer className="akh-footer">
   <div className="akh-shell akh-footer-main">
    <div className="akh-footer-brand"><img src="/icons/stc-logo-purple.svg" alt="stc"/><p>A digital leader delivering innovative services and platforms to customers across Kuwait.</p>
     <div className="akh-social">{SOCIAL.map(([name,href])=><a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={`stc Kuwait on ${name==="x"?"X":name[0].toUpperCase()+name.slice(1)}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={Social[name]}/></svg></a>)}</div>
    </div>
    {[["Shop",[["All devices","/en/e-store/grid/all"],["Smartphones","/en/e-store/grid/smartphone"],["eVouchers","/en/voucher"],["Latest offers","/en/latest-offers"],["zeed","/en/zeed"],["Trade-in","/en/trade-in"]]],
      ["Plans",[["Postpaid","/en/postpaid-plans"],["Prepaid","/en/prepaid-plans"],["5G internet","/en/postpaid-internet-plans"],["baity 5G","/en/home-internet-5G-plans"],["Fiber","/en/home-internet-Fiber-plans"],["Roaming","/en/roaming-bundles"]]],
      ["Support",[["Help center","/en/helpcenter"],["Knowledge base","/en/knowledge-base"],["Payment channels","/en/payment-channels"],["Network coverage","/en/network-coverage"],["Find us","/en/find-us"],["Contact us","/en/contact-us"]]],
      ["About stc",[["Company overview","/en/about/ir-company-overview"],["Investor relations","/en/about/investor-relations"],["Sustainability","/en/sustainability"],["Newsroom","/en/newsroom"],["Careers","/en/stc-careers"]]]
    ].map(([title,links])=><details key={title} className="akh-footer-col" open><summary>{title}<Icon name="chev"/></summary>{links.map(([label,href])=><a key={href} href={href}>{label}</a>)}</details>)}
   </div>
   <div className="akh-shell akh-footer-apps"><span>Get the mystc app</span><div className="akh-apps">{APPS.map(([name,href,img])=><a key={name} href={href} target="_blank" rel="noopener noreferrer"><img src={img} alt={`Download mystc on ${name}`}/></a>)}</div></div>
   <div className="akh-shell akh-footer-bottom"><span>© 2026 stc Kuwait. All rights reserved.</span><div><a href="/en/privacy-policy">Privacy policy</a><a href="/en/terms-and-conditions">Terms & conditions</a><a href="/en/your-security">Your security</a><a href="/en/sitemap">Sitemap</a></div></div>
  </footer>;
}

export function AkhShell({nav,routes,children,className=""}){
 const [login,setLogin]=useState(false),[toast,setToast]=useState(""),[top,setTop]=useState(false),timer=useRef(null);
 const notify=useCallback(message=>{setToast(message);clearTimeout(timer.current);timer.current=setTimeout(()=>setToast(""),4200);},[]);
 const closeLogin=useCallback(()=>setLogin(false),[]);
 // Header links to actions that live on this page scroll to their section or open their panel instead of leaving.
 const navigate=useCallback(href=>{
  const path=String(href).split(/[?#]/)[0].replace(/\/$/,"");
  const hash=String(href).match(/#service-([\w-]+)/)?.[1];
  const id=hash||IN_PAGE[path];
  if(id&&document.querySelector(".akh-services,.akh-qa")){window.dispatchEvent(new CustomEvent("akh-open-service",{detail:{id}}));return;}
  location.href=href;
 },[]);
 useEffect(()=>{if(matchMedia("(max-width:767px)").matches)document.querySelectorAll(".akh-footer-col").forEach(node=>node.open=false);},[]);
 useEffect(()=>{const scroll=()=>setTop(scrollY>900);addEventListener("scroll",scroll,{passive:true});return()=>removeEventListener("scroll",scroll);},[]);
 // Sticky header: the utility row scrolls away and the main navigation row stays pinned at the top.
 // Its height is shared as CSS variables so pinned bars and anchor scrolling sit just below it.
 useEffect(()=>{
  const page=document.querySelector(".akh-page"),header=page?.querySelector(":scope > header");if(!header)return;
  const root=document.documentElement;
  const measure=()=>{const util=header.querySelector('[class*="utility"]');const u=util?util.offsetHeight:0;root.style.setProperty("--akh-util",`${u}px`);root.style.setProperty("--akh-head",`${Math.max(0,header.offsetHeight-u)}px`);
   const bar=document.querySelector(".akh2-bar-wrap");if(bar)root.style.setProperty("--akh2-bar",`${bar.offsetHeight}px`);};
  const stuck=()=>page.classList.toggle("is-head-stuck",header.getBoundingClientRect().top<0);
  measure();stuck();
  const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;ro?.observe(header);const bar=document.querySelector(".akh2-bar-wrap");if(bar)ro?.observe(bar);
  addEventListener("resize",measure);addEventListener("scroll",stuck,{passive:true});
  return()=>{ro?.disconnect();removeEventListener("resize",measure);removeEventListener("scroll",stuck);};
 },[]);
 return <NotifyContext.Provider value={notify}><div className={`akh-page ${className}`}>
  <SiteHeader nav={nav} lang="en" routes={routes} onAction={()=>setLogin(true)} onNavigate={navigate} trackHref="#service-track" homePage askInPage/>
  <main id="stc-page-content">{children}</main>
  <AkhFooter/>
  <button type="button" className={`akh-top ${top?"is-visible":""}`} onClick={()=>scrollTo({top:0,behavior:"smooth"})} aria-label="Back to top" tabIndex={top?0:-1}><Icon name="up"/></button>
  <div className={`akh-toast ${toast?"is-visible":""}`} role="status" aria-live="polite">{toast&&<><Icon name="check"/>{toast}</>}</div>
  <AiChatWidget lang="en"/>
  {login&&<Login onClose={closeLogin}/>}
 </div></NotifyContext.Provider>;
}

/* ---------- Shared sub-page parts ---------- */
export const OFFICIAL="https://www.stc.com.kw";

export function PageHero({crumb,eyebrow,title,lead,children,aside,image,tone="purple"}){
 return <section className={`akp-hero is-${tone}`}>
  <div className="akh-hero-deco" aria-hidden="true"><i/><i/></div>
  <div className="akh-shell">
   <nav className="akp-crumbs" aria-label="Breadcrumb"><ol><li><a href="/en/AK-home1">Home</a></li><li aria-current="page">{crumb||title}</li></ol></nav>
   <div className={`akp-hero-grid ${aside||image?"":"is-single"}`}>
    <div className="akp-hero-copy">
     {eyebrow&&<p className="akh-hero-eyebrow">{eyebrow}</p>}
     <h1>{title}</h1>
     {lead&&<p className="akp-lead">{lead}</p>}
     {children}
    </div>
    {aside?<div className="akp-hero-aside">{aside}</div>:image?<div className="akp-hero-image"><img src={image} alt=""/></div>:null}
   </div>
  </div>
 </section>;
}

export function Steps({items,title="How it works",eyebrow="Simple steps",id="akp-steps"}){
 return <section className="akh-section akp-steps" aria-labelledby={id}><div className="akh-shell">
  <SectionHead id={id} eyebrow={eyebrow} title={title}/>
  <ol className="akp-step-list">{items.map((item,i)=><li key={item.title}><span>{i+1}</span><div><strong>{item.title}</strong>{item.copy&&<p>{item.copy}</p>}</div></li>)}</ol>
 </div></section>;
}

export function FaqList({items,title="Frequently asked questions",id="akp-faq"}){
 const [open,setOpen]=useState(0);
 if(!items?.length)return null;
 return <section className="akh-section akp-faq" aria-labelledby={id}><div className="akh-shell akp-faq-grid">
  <div><p className="akh-eyebrow">Good to know</p><h2 id={id}>{title}</h2><p className="akh-lead">Can’t find your answer? Visit the help center or chat with stc AI.</p><a className="akh-link" href="/en/helpcenter">Visit help center<Arrow/></a></div>
  <div className="akh-accordion">{items.map((item,i)=>{const rid=`${id}-${i}`;return <div key={rid} className={open===i?"is-open":""}><h3><button type="button" aria-expanded={open===i} aria-controls={rid} onClick={()=>setOpen(open===i?-1:i)}>{item.question}<Icon name="chev"/></button></h3><div id={rid} role="region" hidden={open!==i}><p>{item.answer}</p></div></div>;})}</div>
 </div></section>;
}

export function MoreServices({current}){
 return <section className="akh-section akp-more" aria-labelledby="akp-more-title"><div className="akh-shell">
  <SectionHead id="akp-more-title" eyebrow="Quick services" title="Anything else we can help with?"/>
  <div className="akp-more-grid">{SERVICES.filter(item=>item.id!==current&&!(current==="pay"&&item.id==="topup")).map(item=><a key={item.id} href={`/en/AK-home1${item.href}`}><span><Icon name={item.icon}/></span><div><strong>{item.title}</strong><small>{item.copy}</small></div><Arrow/></a>)}</div>
 </div></section>;
}

export function HelpStrip(){
 return <section className="akp-help"><div className="akh-shell akp-help-inner">
  <div><p className="akh-eyebrow">Need help?</p><h2>We’re here 24/7</h2></div>
  <div className="akp-help-links">
   <button type="button" onClick={()=>window.dispatchEvent(new Event("stc-ai-open-chat"))}><Icon name="chat"/><span><strong>Chat with stc AI</strong><small>Instant answers</small></span></button>
   <a href="tel:102"><Icon name="calls"/><span><strong>Call 102</strong><small>From your stc line</small></span></a>
   <a href="https://wa.me/96550055102" target="_blank" rel="noopener noreferrer"><Icon name="sms"/><span><strong>WhatsApp</strong><small>+965 5005 5102</small></span></a>
   <a href="/en/ak-find-us"><Icon name="store"/><span><strong>Visit a store</strong><small>Find the nearest branch</small></span></a>
  </div>
 </div></section>;
}

export function Field({label,id,error,hint,children,className=""}){
 return <div className={`akp-field ${className}`}><label htmlFor={id}>{label}</label>{children}{error?<p className="akh-error" id={`${id}-error`}>{error}</p>:hint?<p className="akp-hint">{hint}</p>:null}</div>;
}

export function PhoneInput({id,value,onChange,error,placeholder="5XXX XXXX"}){
 return <div className={`akh-field akh-phone ${error?"has-error":""}`}><span>+965</span><input id={id} inputMode="numeric" autoComplete="tel-national" maxLength={8} placeholder={placeholder} value={value} onChange={event=>onChange(event.target.value.replace(/\D/g,"").slice(0,8))} aria-invalid={!!error} aria-describedby={error?`${id}-error`:undefined}/>{validMobile(value)&&<Icon name="check" className="akh-ok"/>}</div>;
}

export function DigitsInput({id,value,onChange,error,max,placeholder,prefix}){
 return <div className={`akh-field ${error?"has-error":""}`}>{prefix&&<span>{prefix}</span>}<input id={id} inputMode="numeric" maxLength={max} placeholder={placeholder} value={value} onChange={event=>onChange(event.target.value.replace(/\D/g,"").slice(0,max))} aria-invalid={!!error} aria-describedby={error?`${id}-error`:undefined}/></div>;
}

export const validCivil=value=>/^[1-3]\d{11}$/.test(value);
export const formatMobile=value=>`+965 ${String(value).replace(/(\d{4})(\d{4})/,"$1 $2")}`;

export function Done({title,children,actions}){
 return <div className="akp-done" role="status"><span className="akh-pay-check"><Icon name="check"/></span><h3>{title}</h3>{children}<div className="akp-done-actions">{actions}</div></div>;
}

/* Open the section's hub tab if needed, wait until it is actually visible, then scroll it to just below the sticky tab bar. */
/* Height of everything pinned to the top of the screen: the sticky header row, plus the AK-home2 topic bar for sections inside it. */
export function stickyOffset(node){
 if(typeof window==="undefined")return 0;
 const head=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--akh-head"))||0;
 const bar=node?.closest?.("[data-akh2-panel],#akh-explore")&&document.querySelector(".akh2-bar-wrap");
 return head+(bar?bar.offsetHeight:0);
}
/* Images above the target can load while a smooth scroll runs and push it down; check again and correct once. */
export function settle(node,gap=0){
 if(typeof window==="undefined"||!node)return;
 [700,1400].forEach(ms=>setTimeout(()=>{const want=stickyOffset(node)+gap,now=node.getBoundingClientRect().top;if(Math.abs(now-want)>8)window.scrollTo({top:Math.max(0,now+scrollY-want),behavior:"auto"});},ms));
}
export function revealAndScroll(target,{focus,gap=12,spotlight=true,reveal=true}={}){
 if(typeof window==="undefined")return;
 if(reveal&&typeof target==="string")window.dispatchEvent(new CustomEvent("akh-reveal",{detail:{id:target}}));
 const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
 let tries=0;
 const run=()=>{
  const node=typeof target==="string"?document.getElementById(target):target;
  if(!node||!node.getClientRects().length){if(tries++<40)requestAnimationFrame(run);return;}
  const offset=stickyOffset(node)+gap;
  const top=Math.max(0,node.getBoundingClientRect().top+scrollY-offset);
  if(Math.abs(scrollY-top)>4)window.scrollTo({top,behavior:reduce?"auto":"smooth"});
  settle(node,gap);
  if(spotlight){node.classList.remove("akh-spotlight");void node.offsetWidth;node.classList.add("akh-spotlight");}
  if(focus)setTimeout(()=>document.getElementById(focus)?.focus({preventScroll:true}),reduce?0:600);
 };
 requestAnimationFrame(run);
}

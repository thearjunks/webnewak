"use client";

import {useEffect, useRef, useState} from "react";
import styles from "./SiteHeader.module.css";
import {useAccount} from "./account";

function Icon({name, ...props}) {
 const paths={
  arrow:<><path d="M5 12h14M13 6l6 6-6 6"/></>,
  chevron:<path d="m7 10 5 5 5-5"/>,
  user:<><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,
  card:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></>,
  bag:<><path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></>,
  menu:<path d="M4 6h16M4 12h16M4 18h16"/>,
  close:<path d="m6 6 12 12M6 18 18 6"/>,
  chat:<><path d="M20 11.5a8 8 0 0 1-8 8H4l1.5-4A8 8 0 1 1 20 11.5Z"/><path d="M8 10h8M8 14h5"/></>,
  sim:<><path d="M8 3h8l4 4v14H4V7l4-4Z"/><rect x="8" y="10" width="8" height="7" rx="1"/><path d="M12 10v7M8 13.5h8"/></>,
  device:<><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 5h4M11 19h2"/></>,
  wifi:<><path d="M3 9a15 15 0 0 1 18 0M6 12a10 10 0 0 1 12 0M9 15a5 5 0 0 1 6 0"/><circle cx="12" cy="19" r=".7"/></>,
  gift:<><path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14"/><path d="M12 7S5 8 5 4.5a2.5 2.5 0 0 1 4-2C11 4 12 7 12 7Zm0 0s7 1 7-2.5a2.5 2.5 0 0 0-4-2C13 4 12 7 12 7Z"/></>,
  globe:<><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>,
  check:<><path d="m8 12 3 3 5-6"/><path d="m12 2 8 3v7c0 5-8 10-8 10S4 17 4 12V5l8-3Z"/></>,
  help:<><circle cx="12" cy="12" r="9"/><path d="M9.5 8a2.5 2.5 0 1 1 4 2c-1.5 1-1.5 2-1.5 3M12 17h.01"/></>,
 };
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]||paths.arrow}</svg>;
}

function AiMark() {
 return <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M7 2H2v10M25 30h5V20" stroke="currentColor" strokeWidth="2"/><path d="m16 5 3.3 7.7L27 16l-7.7 3.3L16 27l-3.3-7.7L5 16l7.7-3.3L16 5Z" fill="currentColor"/><path d="m26 2 1.2 2.8L30 6l-2.8 1.2L26 10l-1.2-2.8L22 6l2.8-1.2L26 2Z" fill="#ff375e"/></svg>;
}

const copy={
 en:{personal:"Personal",business:"Business",investors:"Investors",sustainability:"Sustainability",help:"Help center",track:"Track my order",civil:"Update civil ID",language:"العربية",login:"Login",pay:"Quick pay",cart:"Shopping bag",menu:"Open menu",close:"Close menu",navigation:"Main navigation",utility:"Useful links",eyebrow:"AI SEARCH BY stc",title:"A little question.",accent:"A world of possibilities.",description:"Find your next phone, your perfect plan, or something more. Just ask stc AI.",label:"What are you looking for?",placeholder:"Ask about plans, devices, offers and more…",submit:"Search with AI",trigger:"Ask stc AI anything…",popular:"Popular right now",open:"Open stc AI search",try:"Try asking",suggestions:["Find a prepaid plan","Compare iPhone devices","Roaming in Turkey"],source:"Answers from stc website content",chat:"Chat with stc AI",chatHint:"Your stc AI assistant",tour:"How it works",tourTitle:"Your next step, made simpler.",steps:[["Ask in your own words","Tell us your budget, the device you want, or what you need help with."],["Explore relevant results","Discover plans, devices and services, with links to their details."],["Keep the conversation going","Ask follow-up questions or continue with stc AI. No sign-in needed."]],newLine:"Find your plan",newLineSub:"Prepaid & postpaid",devices:"Explore devices",devicesSub:"Phones, tablets & more",internet:"Connect your home",internetSub:"5G & fiber internet",offers:"Discover more",offersSub:"Offers & rewards",menuHelp:"Not sure where to start?",menuCopy:"Tell stc AI what matters to you.",menuAction:"Find my match",allDevices:"All devices",mobileTitle:"Explore stc",newLineAction:"Get a new line",skip:"Skip to content"},
 ar:{personal:"الأفراد",business:"الأعمال",investors:"المستثمرون",sustainability:"الاستدامة",help:"مركز المساعدة",track:"تتبع طلبي",civil:"تحديث البطاقة المدنية",language:"English",login:"تسجيل الدخول",pay:"الدفع السريع",cart:"سلة التسوق",menu:"فتح القائمة",close:"إغلاق القائمة",navigation:"التنقل الرئيسي",utility:"روابط مفيدة",eyebrow:"بحث stc بالذكاء الاصطناعي",title:"سؤال صغير.",accent:"عالم من الإمكانيات.",description:"جهازك القادم، باقتك المناسبة، وأكثر. فقط اسأل ذكاء stc.",label:"عمّ تبحث اليوم؟",placeholder:"اسأل عن الباقات والأجهزة والعروض والمزيد…",submit:"ابحث بالذكاء الاصطناعي",trigger:"اسأل stc AI أي شيء…",popular:"الأكثر طلبًا",open:"افتح بحث stc الذكي",try:"جرّب أن تسأل",suggestions:["ابحث عن باقة مسبقة الدفع","قارن أجهزة آيفون","التجوال في تركيا"],source:"إجابات من محتوى موقع stc",chat:"تحدث مع stc AI",chatHint:"مساعدك الذكي من stc",tour:"كيف يعمل؟",tourTitle:"خطوتك القادمة أصبحت أسهل.",steps:[["اسأل بطريقتك","أخبرنا بميزانيتك، أو الجهاز الذي تريده، أو ما تحتاج المساعدة فيه."],["اكتشف نتائج تناسبك","تصفح الباقات والأجهزة والخدمات مع روابط للتفاصيل."],["واصل المحادثة","اطرح المزيد من الأسئلة أو تابع مع stc AI. لا تحتاج إلى تسجيل الدخول."]],newLine:"اختر باقتك",newLineSub:"مسبق وآجل الدفع",devices:"اكتشف الأجهزة",devicesSub:"هواتف وأجهزة لوحية وأكثر",internet:"إنترنت منزلك",internetSub:"5G والألياف الضوئية",offers:"اكتشف المزيد",offersSub:"العروض والمكافآت",menuHelp:"لا تعرف من أين تبدأ؟",menuCopy:"أخبر ذكاء stc بما يهمك.",menuAction:"ابحث عمّا يناسبني",allDevices:"جميع الأجهزة",mobileTitle:"اكتشف stc",newLineAction:"احصل على خط جديد",skip:"انتقل إلى المحتوى"}
};

export default function SiteHeader({nav,lang,routes,onAction,onNavigate,business=false,homePage=false,askInPage=false,trackHref}) {
 const account=useAccount();
 const t=copy[lang],ar=lang==="ar";
 const [menu,setMenu]=useState(null),[mobileOpen,setMobileOpen]=useState(false),[tour,setTour]=useState(false),[query,setQuery]=useState(""),[aiExpanded,setAiExpanded]=useState(false);
 const aiInput=useRef(null),aiTrigger=useRef(null);
 const header=useRef(null),mobileDialog=useRef(null),mobileTrigger=useRef(null),navButtons=useRef([]);
 const mainNav=nav.mainNav||[];
 const searchHref=value=>`/${lang}/ai-search${value?`?q=${encodeURIComponent(value)}`:""}`;
 const localHref=value=>{
  if(!value)return `/${lang}`;
  try {const url=new URL(value,"https://www.stc.com.kw");if(["www.stc.com.kw","stc.com.kw"].includes(url.hostname)){const p=url.pathname.replace(/^\/stckw(?=\/)/,"").replace(/\/$/,"");return p+url.search+url.hash;}return value;}catch{return `/${lang}`;}
 };
 const visit=(event,href)=>{
  if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
  event.preventDefault();setMenu(null);setMobileOpen(false);onNavigate(localHref(href));
 };
 const link=(href,text,props={})=>{
  const {key,...attributes}=props;
  return href?.startsWith("/business/")&&!routes.some(route=>route.path===href)
   ?<button key={key} type="button" onClick={()=>onNavigate(`https://www.stc.com.kw${href}`)} {...attributes}>{text}</button>
   :<a key={key} href={localHref(href)} onClick={event=>visit(event,href)} {...attributes}>{text}</a>;
 };
 const switchLanguage=()=>{
  const other=ar?"en":"ar",target=location.pathname.replace(/\/(en|ar)(?=\/|$)/,`/${other}`);
  location.href=(routes.some(route=>route.path===target)?target:`/${other}`)+location.search+location.hash;
 };
 const openChat=()=>{setMobileOpen(false);window.dispatchEvent(new Event("stc-ai-open-chat"));};
 const askChat=(q,event)=>{if(!askInPage&&!/\b(customi[sz]e|build|create|design|make)\b.*\bplans?\b|\bcustom plan\b|\bown plan\b|\bplan builder\b/i.test(q||""))return; /* plan customization always continues in the chat */event?.preventDefault();setAiExpanded(false);setMobileOpen(false);window.dispatchEvent(new CustomEvent("stc-ai-open-chat",{detail:q?.trim()?{query:q.trim()}:{}}));};
 const closeMenu=()=>{setMenu(null);if(menu!==null)navButtons.current[menu]?.focus();};
 useEffect(()=>{
  const outside=event=>{if(!header.current?.contains(event.target)){setMenu(null);setAiExpanded(false);}};
  const escape=event=>{if(event.key==="Escape"){setMenu(previous=>{if(previous!==null)navButtons.current[previous]?.focus();return null;});setTour(false);setAiExpanded(open=>{if(open)aiTrigger.current?.focus();return false;});}
   // "/" opens stc AI search from anywhere on the page (unless the visitor is typing).
   if(event.key==="/"&&!event.ctrlKey&&!event.metaKey&&!/^(input|textarea|select)$/i.test(event.target.tagName)&&!event.target.isContentEditable&&aiTrigger.current){event.preventDefault();setMenu(null);setAiExpanded(true);}};
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
 },[]);
 useEffect(()=>{
  if(!mobileOpen)return;
  const dialog=mobileDialog.current,overflow=document.body.style.overflow;
  dialog.showModal();document.body.style.overflow="hidden";
  const media=matchMedia("(min-width:1100px)"),resize=()=>{if(media.matches)setMobileOpen(false);};
  media.addEventListener("change",resize);
  return()=>{dialog.close();document.body.style.overflow=overflow;media.removeEventListener("change",resize);mobileTrigger.current?.focus();};
 },[mobileOpen]);
 useEffect(()=>{if(aiExpanded)requestAnimationFrame(()=>aiInput.current?.focus({preventScroll:true}));},[aiExpanded]);
 const openMenu=index=>{setAiExpanded(false);setMenu(index);};
 const quickLinks=[
  {icon:"sim",title:t.newLine,subtitle:t.newLineSub,href:`/${lang}/gnl`},
  {icon:"device",title:t.devices,subtitle:t.devicesSub,href:`/${lang}/e-store/grid/all`},
  {icon:"wifi",title:t.internet,subtitle:t.internetSub,href:`/${lang}/compare-internet-solution`},
  {icon:"gift",title:t.offers,subtitle:t.offersSub,href:`/${lang}/latest-offers`}
 ];
 const utilityLinks=[[`/${lang}/helpcenter`,t.help],[trackHref||`/${lang}/e-store`,t.track],[`/${lang}/update-civil-id`,t.civil]];
 const companyLinks=[[`/${lang}`,t.personal],[`/business/${lang}`,t.business],[`/${lang}/about/investor-relations`,t.investors],[`/${lang}/sustainability`,t.sustainability]];
 return <header className={styles.header} ref={header} dir={ar?"rtl":"ltr"} data-testid="stc-discovery-header">
  <a className={styles.skip} href="#stc-page-content">{t.skip}</a>
  <div className={styles.utility}><div className={styles.container}>
   <nav aria-label={ar?"أقسام stc":"stc audiences"} className={styles.audiences}>{companyLinks.map(([href,text],i)=>link(href,text,{key:href,className:(business?i===1:i===0)?styles.selected:"",...(i===(business?1:0)?{"aria-current":"true"}:{})}))}</nav>
   <nav className={styles.utilityLinks} aria-label={t.utility}>{utilityLinks.map(([href,text])=>link(href,text,{key:href}))}<button className={styles.language} onClick={switchLanguage} lang={ar?"en":"ar"}><Icon name="globe"/>{t.language}</button></nav>
  </div></div>
  <div className={styles.navigation} onMouseLeave={()=>setMenu(null)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setMenu(null);}}>
   <div className={`${styles.container} ${styles.navRow}`}>
    {link(`/${lang}`,<img src="/icons/stc-logo-purple.svg" width="67" height="34" alt="stc"/>,{className:styles.logo,"aria-label":ar?"stc الكويت - الرئيسية":"stc Kuwait home","data-testid":"estore-header-logo"})}
    <nav className={styles.mainNav} aria-label={t.navigation}>{mainNav.map((item,index)=>item.items?.length?<button type="button" key={index} ref={el=>navButtons.current[index]=el} id={`stc-nav-${index}`} aria-expanded={menu===index} aria-controls={`stc-nav-panel-${index}`} onPointerEnter={event=>{if(event.pointerType==="mouse"&&!aiExpanded)setMenu(index);}} onClick={event=>setMenu(event.detail>0?index:menu===index?null:index)} onKeyDown={event=>{if(event.key==="ArrowDown"){event.preventDefault();setMenu(index);requestAnimationFrame(()=>document.querySelector(`#stc-nav-panel-${index} a`)?.focus());}}}>{item.title}<Icon name="chevron"/></button>:link(item.href,<>{item.title}{item.badgeText&&<span className={styles.badge}>{item.badgeText}</span>}</>,{key:index,onPointerEnter:()=>setMenu(null)}))}</nav>
    {homePage&&<button type="button" ref={aiTrigger} className={`${styles.aiTrigger} ${aiExpanded?styles.isOpen:""}`} aria-expanded={aiExpanded} aria-controls="stc-home-ai" aria-label={t.open} onClick={()=>{setMenu(null);setAiExpanded(value=>!value);}}>
     <AiMark/><span className={styles.aiTriggerText}>{t.trigger}</span><kbd aria-hidden="true">/</kbd>
    </button>}
    <div className={styles.actions}>
     {link(`/${lang}/estore/cart`,<Icon name="bag"/>,{className:styles.cart,"aria-label":t.cart,"data-testid":"estore-header-cart"})}
     {link(`/${lang}/payment-channels`,<><Icon name="card"/><span>{t.pay}</span></>,{className:styles.pay,"aria-label":t.pay,"data-testid":"quickpay-header-nav"})}
     <button type="button" className={styles.login} data-testid="login-nav-sign-in" onClick={onAction} aria-label={account?.preferredName?`Signed in as ${account.name}`:t.login}><Icon name="user"/><span>{lang==="en"&&account?(account.preferredName?`Hi, ${account.preferredName}`:"My account"):t.login}</span></button>
     {homePage&&<button type="button" className={styles.aiMobile} aria-expanded={aiExpanded} aria-controls="stc-home-ai" aria-label={t.open} onClick={()=>{setMenu(null);setAiExpanded(value=>!value);}}><AiMark/></button>}
     <button type="button" className={styles.mobileToggle} ref={mobileTrigger} onClick={()=>setMobileOpen(true)} aria-label={t.menu} aria-haspopup="dialog" aria-expanded={mobileOpen}><Icon name="menu"/></button>
    </div>
   </div>
   {menu!==null&&mainNav[menu]?.items?.length>0&&<div className={styles.mega} id={`stc-nav-panel-${menu}`} aria-labelledby={`stc-nav-${menu}`}><div className={`${styles.container} ${styles.megaInner}`}>
    <div className={styles.megaGroups}>{mainNav[menu].items.map((group,index)=><section key={index}><h3>{group.title}</h3>{group.items.map((item,index)=>link(item.href,<>{item.text}<Icon name="arrow"/></>,{key:index}))}{menu===2&&index===0&&link(`/${lang}/e-store/grid/all`,<>{t.allDevices}<Icon name="arrow"/></>)}</section>)}</div>
    <aside className={styles.megaPrompt}><AiMark/><strong>{t.menuHelp}</strong><p>{t.menuCopy}</p><a href={searchHref()}>{t.menuAction}<Icon name="arrow"/></a></aside>
    <button className={styles.megaClose} onClick={closeMenu} aria-label={t.close}><Icon name="close"/></button>
   </div></div>}
  </div>
  {homePage&&aiExpanded&&<section className={styles.aiPanel} id="stc-home-ai" aria-labelledby="stc-discovery-title">
   <div className={`${styles.container} ${styles.aiGrid}`}>
    <div className={styles.intro}>
     <div className={styles.eyebrow}><span aria-hidden="true"/> {t.eyebrow}</div>
     <h2 id="stc-discovery-title">{t.title} <span>{t.accent}</span></h2>
     <p>{t.description}</p>
     <ol className={styles.aiSteps}>{t.steps.map(([title,text],i)=><li key={title}><span>{String(i+1).padStart(2,"0")}</span><div><strong>{title}</strong><small>{text}</small></div></li>)}</ol>
    </div>
    <div className={styles.searchArea}>
     <label className={styles.aiLabel} htmlFor="stc-header-query">{t.label}</label>
     <form className={styles.searchForm} action={`/${lang}/ai-search`} method="get" role="search" aria-label={t.eyebrow} onSubmit={event=>{event.stopPropagation();if(!query.trim()){event.preventDefault();aiInput.current?.focus();return;}askChat(query,event);}}>
      <span className={styles.searchMark}><AiMark/></span><input ref={aiInput} type="search" id="stc-header-query" name="q" placeholder={t.placeholder} value={query} onChange={event=>setQuery(event.target.value)} maxLength={500} required autoComplete="off"/><button type="submit" disabled={!query.trim()}><span>{t.submit}</span><Icon name="arrow"/></button>
     </form>
     <div className={styles.suggestions}><span>{t.try}</span>{t.suggestions.map(text=><a href={searchHref(text)} key={text} onClick={event=>askChat(text,event)}>{text}<Icon name="arrow"/></a>)}</div>
     <div className={styles.searchFooter}><span><Icon name="check"/>{t.source}</span><button type="button" onClick={()=>{setAiExpanded(false);openChat();}} title={t.chatHint}><Icon name="chat"/>{t.chat}<Icon name="arrow"/></button></div>
    </div>
    <nav className={styles.aiLinks} aria-label={ar?"اكتشف منتجات stc":"Discover stc products"}>
     <p>{t.popular}</p>
     {quickLinks.map(item=>link(item.href,<><span className={styles.quickIcon}><Icon name={item.icon}/></span><span><strong>{item.title}</strong><small>{item.subtitle}</small></span><Icon name="arrow" className={styles.quickArrow}/></>,{key:item.icon}))}
    </nav>
    <button type="button" className={styles.aiClose} onClick={()=>{setAiExpanded(false);aiTrigger.current?.focus();}} aria-label={t.close}><Icon name="close"/></button>
   </div>
  </section>}
  <dialog ref={mobileDialog} className={styles.mobileDialog} aria-labelledby="stc-mobile-title" onCancel={event=>{event.preventDefault();setMobileOpen(false);}}>
   <div className={styles.mobileHead}><img src="/icons/stc-logo-purple.svg" width="58" height="30" alt="stc"/><strong id="stc-mobile-title">{t.mobileTitle}</strong><button type="button" onClick={()=>setMobileOpen(false)} aria-label={t.close}><Icon name="close"/></button></div>
   <div className={styles.mobileBody}><a className={styles.mobileSearch} href={searchHref()}><AiMark/><span>{t.eyebrow}<small>{t.label}</small></span><Icon name="arrow"/></a>
    <nav aria-label={t.navigation}>{mainNav.map((item,index)=>item.items?.length?<details key={index}><summary>{item.title}<Icon name="chevron"/></summary>{item.items.map((group,i)=><section key={i}><h3>{group.title}</h3>{group.items.map((entry,j)=>link(entry.href,entry.text,{key:j}))}</section>)}</details>:link(item.href,item.title,{key:index,className:styles.mobileNavLink}))}</nav>
    <a className={styles.mobileConversion} href={`/${lang}/gnl`}>{t.newLineAction}<Icon name="arrow"/></a>
    <div className={styles.mobileUtilities}>{[...utilityLinks,...companyLinks.slice(2)].map(([href,text])=>link(href,text,{key:href}))}<button type="button" onClick={openChat}>{t.chat}<Icon name="chat"/></button><button type="button" onClick={switchLanguage}><Icon name="globe"/>{t.language}</button></div>
   </div>
  </dialog>
 </header>;
}

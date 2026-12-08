"use client";
import {useEffect,useRef,useState} from "react";
import NewLineFlow from "./NewLineFlow";
import SiteHeader from "./SiteHeader";
import {AiChatWidget} from "./AiExperience";
import {AccountPanel} from "./account";
import "./checkout/checkout.css";
import {HelpCenter,KnowledgeBase} from "./SupportExperience";
import YouthExperience from "./YouthExperience";

const cls=(name,suffix)=>`[class*="${name}"][class*="__${suffix}"]`;
const labels={
 en:{close:"Close",search:"Search",aiTitle:"Find stc Kuwait plans, devices and offers",aiSearch:"Search prepaid, postpaid, 5G internet, devices and services",aiAction:"Search with AI",demo:"Local demonstration",notice:"This is a local design preview. Payments, purchases, sign-in and account changes are not connected.",official:"Open the official STC website",menu:"Menu",results:"Search results",none:"No matching pages",chat:"How can we help?",help:"Browse support information or visit STC’s official support channels.",invalid:"Enter a valid mobile number or Civil ID (8–12 digits).",planDetails:"Plan details",included:"Included benefits",services:"Free services",commitment:"Benefits with commitment",addons:"Add-ons",terms:"Terms and conditions",activation:"Activation",duration:"Duration",price:"Price",options:"Duration options",countries:"Available Countries",coverage:"Destinations included with this roaming bundle"},
 ar:{close:"إغلاق",search:"بحث",aiTitle:"اكتشف باقات وأجهزة وعروض stc الكويت",aiSearch:"ابحث عن مسبق الدفع وآجل الدفع وإنترنت 5G والأجهزة والخدمات",aiAction:"ابحث بالذكاء الاصطناعي",demo:"نسخة تجريبية محلية",notice:"هذه نسخة محلية لعرض التصميم. خدمات الدفع والشراء وتسجيل الدخول وتعديل الحساب غير متصلة.",official:"فتح موقع stc الرسمي",menu:"القائمة",results:"نتائج البحث",none:"لا توجد صفحات مطابقة",chat:"كيف يمكننا مساعدتك؟",help:"تصفح معلومات الدعم أو قم بزيارة قنوات الدعم الرسمية لدى stc.",invalid:"أدخل رقم موبايل أو رقم مدني صحيحاً (من 8 إلى 12 رقماً).",planDetails:"تفاصيل الباقة",included:"المزايا المشمولة",services:"الخدمات المجانية",commitment:"المزايا مع الالتزام",addons:"الإضافات",terms:"الشروط والأحكام",activation:"التفعيل",duration:"المدة",price:"السعر",options:"خيارات المدة",countries:"الدول المتاحة",coverage:"الوجهات المشمولة في باقة التجوال هذه"}
};
const clean=value=>String(value??"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
const normalized=value=>clean(value).normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"");
const detailWords=new Set(["details","detail","moredetails","viewdetails","التفاصيل","تفاصيل","عرضالتفاصيل","المزيد"]);
function displayPrice(price){
 if(!price)return "";
 if(typeof price==="string"||typeof price==="number")return String(price);
 const value=price.sellingPrice??price.value??price.startingPriceValue??price.amount;
 return [price.currency,value,price.period||price.label].filter(x=>x!==null&&x!==undefined&&x!=="").join(" ");
}
function displayValidity(validity){return clean(validity?.label||[validity?.value,validity?.unit].filter(Boolean).join(" "));}
function benefitItems(value){
 const list=Array.isArray(value)?value:value&&typeof value==="object"?Object.values(value).flat():[];
 return list.flatMap(item=>{
  if(!item)return [];
  if(typeof item==="string")return [{name:item,value:""}];
  if(Array.isArray(item))return benefitItems(item);
  if(item.items||item.benefits)return benefitItems(item.items||item.benefits);
  return [{name:clean(item.name||item.title||item.label||item.key),value:clean(item.value??item.description??item.text??item.subTitle??"")}];
 }).filter(item=>item.name||item.value);
}
function PlanDetails({plan,lang,onClose,dialogRef}){
 const t=labels[lang],variant=plan?.selectedVariant;
 const benefits=benefitItems(plan?.details?.length?plan.details:plan?.benefits);
 const commitment=benefitItems(plan?.commitmentBenefits).filter(item=>!benefits.some(x=>normalized(x.name+x.value)===normalized(item.name+item.value)));
 const special=benefitItems(plan?.specialBenefits),addons=benefitItems(plan?.addons);
 const properties=benefitItems(plan?.properties);
 const services=benefitItems(plan?.freeServices);
 const sections=[
  [t.included,[...benefits,...properties,...special]],
  [t.commitment,commitment],
  [t.services,services],
  [t.addons,addons]
 ].filter(([,items])=>items.length);
 const price=displayPrice(variant?.amount||plan?.price),validity=displayValidity(variant?.validity||plan?.validity);
 return <dialog ref={dialogRef} className="local-plan-dialog" data-testid="plan-details-dialog" onCancel={onClose}>
  <button className="local-close" onClick={onClose} aria-label={t.close}>×</button>
  <div className="local-plan-dialog__head"><span>{t.planDetails}</span><h2>{plan?.title}</h2>{plan?.subtitle&&<p>{plan.subtitle}</p>}</div>
  <div className="local-plan-facts">{validity&&<div><small>{t.duration}</small><strong>{validity}</strong></div>}{price&&<div><small>{t.price}</small><strong>{price}</strong></div>}{variant?.amount?.discountPercentage&&<div><small>{lang==="ar"?"الخصم":"Discount"}</small><strong>{variant.amount.discountPercentage}%</strong></div>}</div>
  {sections.map(([title,items])=><section key={title}><h3>{title}</h3><ul>{items.map((item,i)=><li key={i}><span>{item.name}</span>{item.value&&<strong>{item.value}</strong>}</li>)}</ul></section>)}
  {plan?.upselling?.length>0&&<section><h3>{t.options}</h3><ul>{plan.upselling.slice().sort((a,b)=>(a.validity?.value||0)-(b.validity?.value||0)).map((item,i)=><li key={i}><span>{displayValidity(item.validity)}</span><strong>{displayPrice(item.amount)}{item.amount?.discountPercentage?` · ${item.amount.discountPercentage}% ${lang==="ar"?"خصم":"off"}`:""}</strong></li>)}</ul></section>}
  {(plan?.activation?.code||plan?.activation?.smsNumber)&&<section><h3>{t.activation}</h3><p>{[plan.activation.code,plan.activation.smsNumber].filter(Boolean).join(" · ")}</p></section>}
  {plan?.terms&&<section><h3>{t.terms}</h3><p>{clean(plan.terms)}</p></section>}
 </dialog>;
}
function Markup({html,onClick,onMouseOver,extraClass=""}){
 return <div className={`local-fragment ${extraClass}`} onClick={onClick} onMouseOver={onMouseOver} dangerouslySetInnerHTML={{__html:html}}/>;
}
function Hero({html,lang,onAction}){
 const ref=useRef(null);
 useEffect(()=>{
  const el=ref.current,swiper=el.querySelector(".swiper"),track=swiper?.querySelector(".swiper-wrapper");
  if(!track)return;
  const slides=[...track.children],dots=[...el.querySelectorAll(".swiper-pagination-bullet")];let index=0,paused=false,startX=0;
  function show(n){
   index=(n+slides.length)%slides.length;
   track.style.transform=`translate3d(${(lang==="ar"?1:-1)*index*swiper.clientWidth}px,0,0)`;
   track.style.transitionDuration="400ms";
   slides.forEach((s,i)=>{s.style.width=swiper.clientWidth+"px";s.classList.toggle("swiper-slide-active",i===index);});
   dots.forEach((d,i)=>{d.classList.toggle("swiper-pagination-bullet-active",i===index);d.setAttribute("aria-label",`${i+1}`);d.setAttribute("role","button");d.tabIndex=0;});
  }
  const listeners=dots.map((d,i)=>{const fn=()=>show(i);const key=e=>{if(e.key==="Enter"||e.key===" ")fn();};d.addEventListener("click",fn);d.addEventListener("keydown",key);return()=>{d.removeEventListener("click",fn);d.removeEventListener("keydown",key);};});
  const enter=()=>paused=true,leave=()=>paused=false,down=e=>startX=e.clientX,up=e=>{if(Math.abs(e.clientX-startX)>45)show(index+(e.clientX<startX?1:-1)*(lang==="ar"?-1:1));};
  swiper.addEventListener("mouseenter",enter);swiper.addEventListener("mouseleave",leave);swiper.addEventListener("pointerdown",down);swiper.addEventListener("pointerup",up);
  const observer=new ResizeObserver(()=>show(index));observer.observe(swiper);show(0);
  const timer=setInterval(()=>{if(!paused&&!document.hidden)show(index+1)},6500);
  return()=>{clearInterval(timer);observer.disconnect();listeners.forEach(f=>f());swiper.removeEventListener("mouseenter",enter);swiper.removeEventListener("mouseleave",leave);swiper.removeEventListener("pointerdown",down);swiper.removeEventListener("pointerup",up);};
 },[html,lang]);
 return <div className="local-fragment" ref={ref}><Markup html={html} onClick={onAction}/></div>;
}
function LatestOffers({html,offers,onNavigate}){
 return <Markup html={html} onClick={e=>{const b=e.target.closest("button");if(b){const buttons=[...e.currentTarget.querySelectorAll("button")];onNavigate(offers[buttons.indexOf(b)]?.button?.href);}}}/>;
}
function TrendingDevices({html,tabs,onAction}){
 const [tab,setTab]=useState(0);
 return <Markup html={tab?tabs[tab].html:html} extraClass="local-horizontal" onClick={e=>{
  const b=e.target.closest('button[data-testid^="estore-device-tab-"]');
  if(b){setTab(["smartphone","tablet","router","gaming","accessory"].indexOf(b.dataset.testid.replace("estore-device-tab-","")));return;}
  const color=e.target.closest('[data-testid^="estore-device-card-color-"]');
  if(color){e.preventDefault();const card=color.closest("a");card.querySelectorAll('[data-testid^="estore-device-card-color-"]').forEach(x=>x.style.outline="");color.style.outline="2px solid #4f008c";return;}
  if(e.target.closest("button"))onAction(e);
 }}/>;
}
function Vouchers({html,data,lang,onNavigate}){
 const [category,setCategory]=useState("All"),ref=useRef(null);
 useEffect(()=>{
  const root=ref.current,track=root.querySelector(cls("StcB2cTabCarousel","carouselParent")+" .swiper-wrapper");
  if(!track)return;
  const template=track.firstElementChild?.cloneNode(true);if(!template)return;
  const items=data.items.filter(x=>category==="All"||x.category===category).slice(0,12);
  track.replaceChildren(...items.map(item=>{
   const slide=template.cloneNode(true),img=slide.querySelector("img"),title=slide.querySelector(cls("StcVoucherCard","title"))||slide.querySelector("span");
   if(img){img.src=item.cardImage?.url||"";img.alt=item.title;}
   if(title)title.textContent=item.title;
   // Each voucher opens a local preview; no purchasing or customer API is invoked.
   slide.dataset.voucher=item.title;slide.dataset.brandId=item.brandId;slide.setAttribute("role","link");slide.tabIndex=0;
   return slide;
  }));
  root.querySelectorAll("button").forEach((b,i)=>{const active=data.tabs[i]?.category===category;b.classList.forEach(c=>{if(c.endsWith("__active"))b.classList.remove(c);});if(active)b.classList.add("StcVoucherTabCarousal-module-scss-module__M3-tQq__active");b.setAttribute("aria-pressed",String(active));});
 },[category,html,data]);
 return <div className="local-fragment local-horizontal" ref={ref}><Markup html={html} onClick={e=>{
  const b=e.target.closest("button");if(b){const index=[...e.currentTarget.querySelectorAll("button")].indexOf(b);setCategory(data.tabs[index]?.category||"All");}
  const v=e.target.closest("[data-voucher]");if(v)onNavigate(`/${lang}/voucher?${new URLSearchParams({brandId:v.dataset.brandId,voucherName:v.dataset.voucher})}`);
 }}/></div>;
}
function VoucherPage({data,page,lang}){
 const [category,setCategory]=useState("All"),[selected,setSelected]=useState(null),[region,setRegion]=useState(0),[denomination,setDenomination]=useState(0),[type,setType]=useState(""),[step,setStep]=useState("offers"),dialogRef=useRef(null);
 const ar=lang==="ar",tabs=data.tabs||[],items=(data.items||[]).filter(item=>category==="All"||item.category.toLowerCase()===category.toLowerCase()),regions=selected?.region?.regions||[],activeRegion=regions[region]||regions[0],types=activeRegion?.type?.types||[],offers=(activeRegion?.denominationList||[]).filter(item=>!types.length||item.type?.some(value=>value.type===type)),offer=offers[denomination]||offers[0],priced=typeof offer?.amount==="number"&&Number.isFinite(offer.amount);
 const media=value=>String(value?.url||value||"").replace(/^https:\/\/www\.stc\.com\.kw/,"");
 const amountLabel=value=>String(value?.regionalBoxValue||value?.denominationName||"").replace(/^\$\$/,"$");
 const open=(item,query=new URLSearchParams())=>{
  const r=Math.max(0,item.region.regions.findIndex(value=>query.has("regionId")?value.regionId===query.get("regionId"):String(value.brandId)===query.get("brandId"))),active=item.region.regions[r],requested=active.denominationList.find(value=>String(value.denominationId)===query.get("denominationId")),kind=active.type?.types?.find(value=>value.type===query.get("type"))?.type||requested?.type?.[0]?.type||active.type?.types?.[0]?.type||"",list=active.denominationList.filter(value=>!active.type?.types?.length||value.type?.some(entry=>entry.type===kind));
  setSelected(item);setRegion(r);setType(kind);setDenomination(Math.max(0,list.findIndex(value=>String(value.denominationId)===query.get("denominationId"))));setStep("offers");
 };
 const close=()=>{setSelected(null);setStep("offers");history.replaceState(null,"",`/${lang}/voucher`);};
 useEffect(()=>{
  const restore=()=>{const query=new URLSearchParams(location.search),group=query.get("voucherGroupId"),name=query.get("voucherName"),id=query.get("brandId"),item=(data.items||[]).find(entry=>group?entry.voucherGroupId===group:name?normalized(entry.title)===normalized(name):entry.region?.regions?.some(value=>String(value.brandId)===id));if(item)open(item,query);else setSelected(null);};
  restore();window.addEventListener("popstate",restore);return()=>window.removeEventListener("popstate",restore);
 },[data]);
 useEffect(()=>{
  if(!selected)return;
  const dialog=dialogRef.current,previous=document.activeElement,overflow=document.body.style.overflow;
  dialog.showModal();document.body.style.overflow="hidden";
  return()=>{dialog.close();document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus();};
 },[selected]);
 useEffect(()=>{
  if(!selected||!activeRegion)return;
  const query=new URLSearchParams({voucherGroupId:selected.voucherGroupId,brandId:String(activeRegion.brandId),regionId:activeRegion.regionId});
  if(offer)query.set("denominationId",String(offer.denominationId));if(type)query.set("type",type);
  history.replaceState(null,"",`/${lang}/voucher?${query}`);
 },[selected,activeRegion,offer,type,lang]);
 return <main className="local-voucher-page" dir={ar?"rtl":"ltr"}>
  {data.banner?.desktop&&<picture className="local-voucher-banner"><source media="(max-width:767px)" srcSet={data.banner.mobile||data.banner.desktop}/><img src={data.banner.desktop} alt={ar?"وصول فوري وخيارات لا تنتهي مع بطاقات الهدايا":"Instant access, endless options with gift cards"}/></picture>}
  <section className="local-voucher-catalogue">
   <h1>{ar?"البطاقات الإلكترونية":"eVoucher"}</h1>
   <div className="local-voucher-tabs" role="tablist" aria-label={ar?"فئات البطاقات":"Voucher categories"}>{tabs.map((tab,index)=><button key={tab.category} id={`voucher-tab-${tab.category}`} role="tab" aria-selected={category===tab.category} aria-controls="voucher-catalogue-panel" tabIndex={category===tab.category?0:-1} onKeyDown={event=>{const offset=event.key==="ArrowRight"?(ar?-1:1):event.key==="ArrowLeft"?(ar?1:-1):0;if(offset){event.preventDefault();const next=tabs[(index+offset+tabs.length)%tabs.length];setCategory(next.category);document.getElementById(`voucher-tab-${next.category}`)?.focus();}}} onClick={()=>setCategory(tab.category)}>{tab.title}</button>)}</div>
   <div id="voucher-catalogue-panel" className="local-voucher-grid" role="tabpanel" aria-labelledby={`voucher-tab-${category}`}>{items.map(item=><button key={item.voucherGroupId} className="local-voucher-card" onClick={()=>open(item)} data-testid={`local-voucher-${item.voucherGroupId}`} aria-label={`${item.title} — ${ar?"عرض العروض":"View offers"}`}><span>{item.title}</span><img src={media(item.cardImage)} alt={item.title} loading="lazy"/></button>)}</div>
  </section>
  <Markup html={page.sections?.slice(-2).join("")||""}/>
  {selected&&<dialog ref={dialogRef} className="local-voucher-drawer" aria-labelledby="voucher-title" onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target===event.currentTarget){const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)close();}}}>
   <header className="local-voucher-drawer-top"><button onClick={close} aria-label={ar?"إغلاق":"Close"}>×</button>{step!=="offers"&&<button onClick={()=>setStep("offers")}>{ar?"العودة":"Back"}</button>}</header>
   <div className="local-voucher-scroll"><div className="local-voucher-drawer-head" style={{background:selected.colorCode||"#1d252d"}}><img src={media(selected.teaserImage||selected.cardImage)} alt=""/><h2 id="voucher-title">{selected.title}</h2></div>
   <div className="local-voucher-drawer-body">{step==="offers"?<>
    {activeRegion?.description&&<p>{activeRegion.description}</p>}
    {regions.length>0&&<section><h3>{selected.region?.label||(ar?"المنطقة":"Region")}</h3><div>{regions.map((item,index)=><button key={`${item.brandId}-${item.regionId}`} aria-pressed={region===index} onClick={()=>{setRegion(index);setType(item.type?.types?.[0]?.type||"");setDenomination(0);}}>{item.regionName}</button>)}</div></section>}
    {types.length>0&&<section><h3>{activeRegion.type.label||(ar?"نوع البطاقة":"Card type")}</h3><div>{types.map(item=><button key={item.type} aria-pressed={type===item.type} onClick={()=>{setType(item.type);setDenomination(0);}}>{item.label}</button>)}</div></section>}
    <section><h3>{activeRegion?.amountLabel||(ar?"القيمة":"Amount")}</h3><div>{offers.map((item,index)=><button key={item.denominationId} aria-pressed={denomination===index} data-denomination-id={item.denominationId} onClick={()=>setDenomination(index)}>{amountLabel(item)}</button>)}</div>{!offers.length&&<p>{ar?"لا تتوفر خيارات في هذه الفئة حالياً.":"No options are currently listed for this type."}</p>}</section>
   </>:step==="checkout"?<form id="voucher-demo-checkout" onSubmit={event=>{event.preventDefault();event.stopPropagation();if(event.currentTarget.reportValidity())setStep("complete");}}>
    <h3>{ar?"تفاصيل الطلب":"Order details"}</h3><p>{selected.title} · {activeRegion.regionName} · {amountLabel(offer)}</p>
    <p className="local-voucher-demo-note">{ar?"تجربة محلية فقط. لن يتم تحصيل أي مبلغ أو إرسال بطاقة إلكترونية. لا يتم إرسال بياناتك أو حفظها.":"Local demo only. You will not be charged or receive a voucher code. Your details are not sent or saved."}</p>
    <label>{ar?"رقم الموبايل":"Mobile number"}<input name="mobile" autoComplete="tel-national" inputMode="tel" pattern="[0-9]{8}" maxLength={8} required placeholder={ar?"رقم كويتي من 8 أرقام":"8-digit Kuwait number"}/></label>
    <label>{ar?"البريد الإلكتروني (اختياري)":"Email address (optional)"}<input name="email" type="email" autoComplete="email"/></label>
   </form>:<div className="local-voucher-demo-complete" role="status"><span aria-hidden="true">✓</span><h3>{ar?"اكتملت التجربة":"Preview complete"}</h3><p>{ar?"تمت تجربة خطوات الطلب محلياً. لم تتم عملية شراء أو دفع، ولم يتم إصدار بطاقة.":"You have completed the local order preview. No purchase or payment was made and no voucher was issued."}</p></div>}</div></div>
   <footer><span aria-live="polite"><small>{ar?"المبلغ الإجمالي":"total amount"}</small><strong>{priced?`${offer.currency||"KD"} ${offer.amount}`:(ar?"السعر غير متوفر":"Price unavailable")}</strong></span>{step==="offers"?<button disabled={!priced} onClick={()=>setStep("checkout")}>{ar?"شراء":"buy"}</button>:step==="checkout"?<button type="submit" form="voucher-demo-checkout">{ar?"إكمال التجربة":"Complete demo"}</button>:<button onClick={close}>{ar?"متابعة التصفح":"Continue browsing"}</button>}</footer>
  </dialog>}
 </main>;
}
function ContentPage({data,onAction,plans=[],lang="en"}){
 const ref=useRef(null);
 const [coverage,setCoverage]=useState(null),t=labels[lang];
 useEffect(()=>{
  const headers=ref.current.querySelectorAll('[class*="StcAccordion"][class*="__header"]');
  headers.forEach((el,i)=>{
   const content=el.nextElementSibling;
   if(!content)return;
   el.setAttribute("role","button");el.tabIndex=0;
   content.id=`faq-content-${i}`;el.setAttribute("aria-controls",content.id);
   el.setAttribute("aria-expanded","false");
  });
  const keydown=e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches('[class*="StcAccordion"][class*="__header"]')){e.preventDefault();e.target.click();}};
  const element=ref.current;element.addEventListener("keydown",keydown);
  const hash=location.hash.slice(1).toUpperCase();
  if(hash&&hash!=="ALLSERVICES"){
   const buttons=[...element.querySelectorAll('[class*="StcCwsTabs"][class*="tabAnchorItem"]')];
   const target=buttons.find(button=>hash==="SUBSCRIPTIONS"?normalized(button.textContent).includes("subscription")||clean(button.textContent).includes("الاشتراك"):normalized(button.textContent).includes("buynowpaylater")||clean(button.textContent).includes("ادفع"));
   target?.click();
  }
  return()=>element.removeEventListener("keydown",keydown);
 },[data]);
 const interact=e=>{
  const countryLink=e.target.closest('a[aria-label="Available Countries"],a[aria-label="الدول المتاحة"]');
  if(countryLink){e.preventDefault();e.stopPropagation();const card=countryLink.closest('[class*="StcCwsCardBundle"]'),title=clean(card?.querySelector("h5")?.textContent),plan=plans.find(item=>normalized(item.title)===normalized(title));setCoverage(plan||{title,countries:[],countryCodes:[]});return;}
  const tab=e.target.closest('[class*="StcCwsTabs"][class*="tabAnchorItem"]');
  if(tab){
   e.preventDefault();
   const root=e.currentTarget;
   const selected=clean(tab.textContent);
   root.querySelectorAll('[class*="StcCwsTabs"][class*="tabAnchorItem"]').forEach(button=>{
    const active=button===tab;
    [...button.classList].filter(name=>name.includes("tabAnchorItemActive")).forEach(name=>button.classList.remove(name));
    if(active){const base=[...button.classList].find(name=>name.includes("tabAnchorItem")&&!name.includes("Active"));const activeClass=base?.replace("tabAnchorItem","tabAnchorItemActive");if(activeClass)button.classList.add(activeClass);}
    button.setAttribute("aria-pressed",String(active));
   });
   const all=/^all services$/i.test(selected)||selected==="كل الخدمات"||selected==="جميع الخدمات";
   root.querySelectorAll('[class*="StcCwsVasCardServices"][class*="card_"]').forEach(card=>{
    const category=clean(card.querySelector('[class*="cardCategory"]')?.textContent);
    const column=card.closest('[class*="col-"]')||card;
    column.hidden=!all&&normalized(category)!==normalized(selected);
   });
   const hash=all?"ALLSERVICES":normalized(selected).includes("subscription")||selected.includes("الاشتراك")?"SUBSCRIPTIONS":"BUYNOWPAYLATER";
   history.replaceState(null,"",`#${hash}`);
   return;
  }
  onAction(e);
 };
 return <><main className={data.mainClass} ref={ref}><div className={data.wrapperClass}>{data.sections.map((html,i)=><Markup key={i} html={html} onClick={interact} extraClass="local-content-section"/>)}</div></main>{coverage&&<div className="local-country-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setCoverage(null);}}><section className="local-country-dialog" role="dialog" aria-modal="true" aria-labelledby="country-dialog-title"><button className="local-close" onClick={()=>setCoverage(null)} aria-label={t.close}>×</button><small>stc roam</small><h2 id="country-dialog-title">{t.countries}</h2><p>{coverage.title}</p><strong>{t.coverage}</strong><div>{(coverage.countries||[]).map(country=><span key={country}>{country}</span>)}</div>{!coverage.countries?.length&&<p>{lang==="ar"?"لم تتوفر أسماء الوجهات في بيانات الباقة المحفوظة.":"Destination names were not included in the captured plan data."}</p>}</section></div>}</>;
}
function LoginDrawer({lang,onClose}){
 if(lang==="en")return <div className="ck-login-back" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><aside className="ck-login" role="dialog" aria-modal="true" aria-label="Sign in"><button type="button" className="ck-login-x" onClick={onClose} aria-label="Close">×</button><span className="ck-login-logo">stc</span><h2>Sign in to stc</h2><AccountPanel onClose={onClose}/></aside></div>;
 return <LegacyLoginDrawer lang={lang} onClose={onClose}/>;
}
function LegacyLoginDrawer({lang,onClose}){
 const [method,setMethod]=useState("otp"),[step,setStep]=useState("credentials"),[mobile,setMobile]=useState(""),[code,setCode]=useState(""),[error,setError]=useState("");
 const ar=lang==="ar";
 const submit=e=>{
  e.preventDefault();e.stopPropagation();setError("");
  if(step==="success")return;
  if(mobile!=="51745295"){setError(ar?"استخدم رقم الاختبار 51745295":"Use test mobile number 51745295");return;}
  if(method==="otp"&&step==="credentials"){setStep("otp");return;}
  if(code!=="1234"){setError(ar?"رمز الاختبار هو 1234":"The test code is 1234");return;}
  setStep("success");
 };
 return <div className="local-login-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><aside className="local-login" role="dialog" aria-modal="true" aria-label={ar?"تسجيل الدخول":"Login"} dir={ar?"rtl":"ltr"}>
  <button className="local-close" onClick={onClose} aria-label={ar?"إغلاق":"Close"}>×</button>
  <span className="local-login-logo">stc</span>
  {step==="success"?<div className="local-login-success"><b>✓</b><h2>{ar?"تم تسجيل الدخول":"You’re signed in"}</h2><p>{ar?"تم تسجيل الدخول إلى النسخة المحلية بنجاح.":"The local test login completed successfully."}</p><button onClick={onClose}>{ar?"متابعة":"Continue"}</button></div>:<><h2>{ar?"مرحباً بك":"Welcome back"}</h2><p>{ar?"سجّل الدخول إلى حسابك في stc":"Sign in to your stc account"}</p>
   <div className="local-login-tabs"><button className={method==="otp"?"active":""} onClick={()=>{setMethod("otp");setStep("credentials");setCode("");setError("");}}>{ar?"رمز التحقق":"OTP"}</button><button className={method==="password"?"active":""} onClick={()=>{setMethod("password");setStep("credentials");setCode("");setError("");}}>{ar?"كلمة المرور":"Password"}</button></div>
   <form onSubmit={submit}>
    <label>{ar?"رقم الموبايل":"Mobile number"}<input autoFocus={step==="credentials"} inputMode="numeric" value={mobile} disabled={step==="otp"} onChange={e=>setMobile(e.target.value.replace(/\D/g,"").slice(0,8))} placeholder="51745295"/></label>
    {(method==="password"||step==="otp")&&<label>{step==="otp"?(ar?"رمز التحقق":"OTP code"):(ar?"كلمة المرور":"Password")}<input autoFocus={step==="otp"} type={method==="password"?"password":"text"} inputMode="numeric" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,4))} placeholder="1234"/></label>}
    {error&&<p className="local-login-error" role="alert">{error}</p>}
    <button type="submit">{method==="otp"&&step==="credentials"?(ar?"إرسال الرمز":"Send OTP"):(ar?"تسجيل الدخول":"Sign in")}</button>
    {step==="otp"&&<button type="button" className="local-login-link" onClick={()=>{setStep("credentials");setCode("");}}>{ar?"تغيير رقم الموبايل":"Change mobile number"}</button>}
   </form>
   <small>{ar?"للاختبار: الرقم 51745295 والرمز أو كلمة المرور 1234":"Test access: mobile 51745295 and OTP or password 1234"}</small>
  </>}
 </aside></div>;
}
const deviceHref=(item,lang)=>{try{return new URL(lang==="ar"?(item.urlAr||item.url):item.url).pathname;}catch{return `/${lang}/e-store/grid/all`;}};
function DeviceCatalogue({items,lang}){
 const ar=lang==="ar",[query,setQuery]=useState(""),[brand,setBrand]=useState("All"),[category,setCategory]=useState("All"),[payment,setPayment]=useState("All"),[sort,setSort]=useState("newest"),[shown,setShown]=useState(24),[filtersOpen,setFiltersOpen]=useState(false);
 useEffect(()=>{const selected=new URLSearchParams(location.search).get("filter");if(selected)setBrand(selected.trim());const type=location.pathname.split("/").at(-1);if(type&&type!=="all")setCategory(type.toUpperCase());},[]);
 const brands=["All",...new Set(items.map(item=>item.brand).filter(Boolean))].sort(),categories=["All",...new Set(items.map(item=>item.category).filter(Boolean))].sort();
 const priceNumber=item=>Number(String(item.cashPrice||item.startPrice||item.zeedPrice||"").match(/[\d.]+/)?.[0]||99999);
 const filtered=items.filter(item=>{const haystack=`${item.brand} ${item.title||item.deviceName} ${item.category}`.toLowerCase();return(!query||haystack.includes(query.toLowerCase()))&&(brand==="All"||item.brand===brand)&&(category==="All"||item.category===category)&&(payment==="All"||(payment==="Cash"&&item.cashPrice)||(payment==="Plan"&&item.startPrice)||(payment==="Zeed"&&item.zeedPrice));}).sort((a,b)=>sort==="low"?priceNumber(a)-priceNumber(b):sort==="high"?priceNumber(b)-priceNumber(a):String(b.label||"").localeCompare(String(a.label||"")));
 const setFilter=(setter,value)=>{setter(value);setShown(24);};
 const categoryLabels={All:ar?"الكل":"All",SMARTPHONE:ar?"الهواتف الذكية":"Smartphones",TABLET:ar?"الأجهزة اللوحية":"Tablets",ROUTER:ar?"أجهزة الراوتر":"Routers",GAMING:ar?"الألعاب":"Gaming",ACCESSORY:ar?"الإكسسوارات":"Accessories",SMART_TV:ar?"الشاشات الذكية":"Smart TVs"};
 return <main className="local-device-page stc-device-catalogue"><nav className="stc-device-breadcrumb" aria-label={ar?"مسار الصفحة":"Breadcrumb"}><a href={`/${lang}`}>{ar?"الرئيسية":"HOME"}</a><span>›</span><a href={`/${lang}/e-store`}>{ar?"المتجر الإلكتروني":"E-STORE"}</a><span>›</span><b>{ar?"جميع الأجهزة":"ALL DEVICES"}</b></nav><header className="stc-device-heading"><div><h1>{ar?"تسوق الأجهزة":"Shop devices"}</h1><p>{ar?"اكتشف أحدث الهواتف والأجهزة والملحقات من stc.":"Discover the latest phones, devices and accessories from stc."}</p></div><label className="stc-device-search"><span aria-hidden="true">⌕</span><input value={query} onChange={event=>setFilter(setQuery,event.target.value)} placeholder={ar?"ابحث باسم الجهاز أو العلامة التجارية":"Search by device or brand"}/></label></header><nav className="stc-device-categories" aria-label={ar?"أنواع الأجهزة":"Device types"}>{categories.map(value=><button key={value} className={category===value?"is-active":""} onClick={()=>setFilter(setCategory,value)}>{categoryLabels[value]||value.replaceAll("_"," ")}</button>)}</nav><div className="stc-device-mobile-tools"><button onClick={()=>setFiltersOpen(value=>!value)}>{ar?"التصفية":"Filter"} <span>{filtersOpen?"−":"+"}</span></button><label>{ar?"الترتيب":"Sort"}<select value={sort} onChange={event=>setSort(event.target.value)}><option value="newest">{ar?"الأحدث":"Newest"}</option><option value="low">{ar?"السعر: من الأقل":"Price: low to high"}</option><option value="high">{ar?"السعر: من الأعلى":"Price: high to low"}</option></select></label></div><div className="stc-device-layout"><aside className={filtersOpen?"is-open":""}><div className="stc-filter-title"><h2>{ar?"تصفية حسب":"Filter by"}</h2><button onClick={()=>{setBrand("All");setPayment("All");setCategory("All");}}>{ar?"مسح الكل":"Clear all"}</button></div><label>{ar?"العلامة التجارية":"Brand"}<select value={brand} onChange={event=>setFilter(setBrand,event.target.value)}>{brands.map(value=><option key={value}>{value}</option>)}</select></label><label>{ar?"طريقة الدفع":"Payment option"}<select value={payment} onChange={event=>setFilter(setPayment,event.target.value)}>{["All","Cash","Plan","Zeed"].map(value=><option key={value} value={value}>{ar?({All:"الكل",Cash:"نقداً",Plan:"مع باقة",Zeed:"Zeed"}[value]):value}</option>)}</select></label><div className="stc-filter-note">{ar?"يمكنك اختيار الجهاز ثم مراجعة الألوان والسعة وخيارات الدفع.":"Select a device to review colours, capacity and payment options."}</div></aside><section className="stc-device-results"><div className="local-device-count"><strong>{filtered.length}</strong> {ar?"نتيجة":"results."}<label>{ar?"الترتيب حسب":"Sort by"}<select value={sort} onChange={event=>setSort(event.target.value)}><option value="newest">{ar?"الأحدث":"Newest"}</option><option value="low">{ar?"السعر: من الأقل إلى الأعلى":"Price: low to high"}</option><option value="high">{ar?"السعر: من الأعلى إلى الأقل":"Price: high to low"}</option></select></label></div><div className="local-device-grid">{filtered.slice(0,shown).map(item=>{const title=ar?(item.titleAr||item.title):(item.title||item.deviceName),out=String(item.availability).toUpperCase()==="OUT_OF_STOCK";return <article key={item.id} className={out?"is-out-of-stock":""}><a className="local-device-image" href={deviceHref(item,lang)}>{item.label&&<b>{item.label}</b>}{item.image&&<img src={item.image} alt={title} loading="lazy"/>}</a><div className="local-device-card-body"><small>{item.brand}</small><h2><a href={deviceHref(item,lang)}>{title}</a></h2><div className="stc-device-swatches" aria-label={ar?"الألوان المتوفرة":"Available colours"}><i/><i/><i/></div><div className="local-device-pricing">{item.startPrice&&<span><small>{ar?"ابتداءً من":"Starting from"}</small><strong>{item.startPrice}</strong></span>}{item.cashPrice&&<span><small>{ar?"السعر نقداً":"Cash price"}</small><strong>{item.cashPrice}</strong></span>}{item.zeedPrice&&<span><small>Zeed</small><strong>{item.zeedPrice}</strong></span>}</div><a className="stc-device-view" href={deviceHref(item,lang)}>{out?(ar?"عرض التفاصيل":"View details"):(ar?"اشتر الآن":"Buy now")}<span>→</span></a></div></article>})}</div>{shown<filtered.length&&<button className="local-device-more" onClick={()=>setShown(value=>value+24)}>{ar?"عرض المزيد":"Show more"}</button>}</section></div></main>;
}
function DevicePlanCard({offer,selected,onSelect,ar}){
 const commitments=offer.commitment||[],[period,setPeriod]=useState(commitments[0]?.period||24),[expanded,setExpanded]=useState(false),active=commitments.find(value=>value.period===period)||commitments[0],total=active?Number(active.parentPlanPrice||0)+Number(active.deviceRent||0):0,benefits=offer.benifits||offer.benefits||[];
 if(!active)return null;
 return <article className={`stc-device-plan-card${selected?" is-selected":""}`} onClick={()=>onSelect({offer,commitment:active,total})}><h3>{offer.name}</h3><div className="stc-device-plan-price"><strong><small>KD</small>{Number.isInteger(total)?total:total.toFixed(3)}</strong><span>{ar?"/ شهرياً":"/ month"}</span></div><small>{ar?"الجهاز + الباقة":"device + plan"}</small><div className="stc-device-commitments">{commitments.map(value=><button type="button" className={value.period===period?"is-active":""} key={value.period} onClick={event=>{event.stopPropagation();setPeriod(value.period);onSelect({offer,commitment:value,total:Number(value.parentPlanPrice||0)+Number(value.deviceRent||0)});}}>{value.period} {ar?"شهراً":"months"}</button>)}</div><div className="stc-device-benefits">{benefits.slice(0,expanded?benefits.length:4).map((benefit,index)=><div key={`${benefit.id||benefit.label}-${index}`}>{benefit.icon?<img src={benefit.icon} alt=""/>:<span aria-hidden="true">✓</span>}<strong>{benefit.value}</strong><small>{benefit.label}</small></div>)}</div>{offer.freeServices?.length>0&&<div className="stc-device-services">{offer.freeServices.map((service,index)=><img key={`${service.name}-${index}`} src={service.icon} alt={service.name}/>)}</div>}{benefits.length>4&&<button type="button" className="stc-device-view-more" onClick={event=>{event.stopPropagation();setExpanded(value=>!value);}}>{expanded?(ar?"عرض أقل":"−view less"):(ar?"عرض المزيد":"+view more")}</button>}</article>;
}
function DeviceStockForm({itemName,color,capacity,lang,onClose}){
 const ar=lang==="ar",[form,setForm]=useState({name:"",mobile:"",civilId:""}),[busy,setBusy]=useState(false),[error,setError]=useState(""),[ticket,setTicket]=useState(null),requestId=useRef(null),update=key=>event=>setForm(value=>({...value,[key]:event.target.value}));
 async function submit(event){event.preventDefault();if(busy)return;setBusy(true);setError("");requestId.current||=crypto.randomUUID();try{const query=`Stock notification: ${itemName} — ${color||"default colour"} — ${capacity||"default capacity"}`,comments=`Civil ID: ${form.civilId}`;const response=await fetch("/api/support",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:form.name,mobile:form.mobile,email:"",query,comments,history:[],requestId:requestId.current})}),data=await response.json();if(!response.ok)throw new Error(data.error||(ar?"تعذر حفظ الطلب.":"We couldn't save your request."));setTicket(data.ticket);}catch(reason){setError(reason.message);}finally{setBusy(false);}}
 return <div className="stc-stock-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}><section className="stc-stock-dialog" role="dialog" aria-modal="true" aria-labelledby="stock-title"><button type="button" className="stc-stock-close" onClick={onClose} aria-label={ar?"إغلاق":"Close"}>×</button>{ticket?<div className="stc-stock-success" role="status"><span>✓</span><h2>{ar?"تم تسجيل طلب التنبيه":"Stock alert request saved"}</h2><p>{ar?"سنتواصل معك عند توفر الجهاز المحدد.":"We’ll contact you when this exact device configuration is available."}</p><strong>{ticket.id}</strong><button type="button" onClick={onClose}>{ar?"تم":"Done"}</button></div>:<form onSubmit={submit}><small>stc {ar?"تنبيه التوفر":"STOCK ALERT"}</small><h2 id="stock-title">{ar?"أبلغني عند التوفر":"Notify me when available"}</h2><p><b>{itemName}</b><br/>{color} · {capacity}</p><label>{ar?"الاسم الكامل":"Full name"}<input required minLength="2" maxLength="100" value={form.name} onChange={update("name")} autoComplete="name"/></label><label>{ar?"رقم الموبايل":"Mobile number"}<input required inputMode="tel" pattern="[+0-9 ()-]{8,20}" maxLength="20" value={form.mobile} onChange={update("mobile")} placeholder="+965" autoComplete="tel"/></label><label>{ar?"الرقم المدني":"Civil ID"}<input required inputMode="numeric" pattern="[0-9]{12}" maxLength="12" value={form.civilId} onChange={event=>setForm(value=>({...value,civilId:event.target.value.replace(/\D/g,"").slice(0,12)}))}/></label>{error&&<p className="stc-stock-error" role="alert">{error}</p>}<button type="submit" disabled={busy}>{busy?(ar?"جارٍ الحفظ…":"Saving…"):(ar?"إرسال الطلب":"Submit request")}</button><small>{ar?"ستُستخدم بياناتك فقط لمتابعة توفر الجهاز.":"Your details will only be used for this stock request."}</small></form>}</section></div>;
}
function DeviceDetail({item,lang}){
 const ar=lang==="ar",title=ar?(item.titleAr||item.title):(item.title||item.deviceName),variantData=item.variants?.[lang]||item.variants||{},capacities=variantData.capacities||[],initialCapacity=capacities.find(capacity=>capacity.label)||capacities[0],[selectedStorage,setSelectedStorage]=useState(initialCapacity?.label||""),[selectedColor,setSelectedColor]=useState(initialCapacity?.colors?.[0]?.name||""),[purchaseTab,setPurchaseTabRaw]=useState("plan"),[selectedPlan,setSelectedPlan]=useState(null),[stockForm,setStockForm]=useState(false);
 const activeCapacity=capacities.find(capacity=>capacity.label===selectedStorage)||capacities[0],colors=activeCapacity?.colors||[],activeColor=colors.find(color=>color.name===selectedColor)||colors[0],selectedOutOfStock=activeColor?activeColor.available===false:String(variantData.availability||item.availability).toUpperCase()==="OUT_OF_STOCK";
 const purchase=variantData.purchaseByItemCode?.[activeColor?.itemCode]||{},planOrder=["Youth 11","Youth 22","Always ON KD 35","Always ON KD 45"],offers=(purchase.plans?.data?.data?.offers||[]).filter(offer=>offer.commitment?.length).sort((a,b)=>{const ai=planOrder.indexOf(a.name),bi=planOrder.indexOf(b.name);return(ai<0?99:ai)-(bi<0?99:bi);}),zeedOffers=Array.isArray(purchase.zeed?.data?.data)?purchase.zeed.data.data:[],tabs=[offers.length&&"plan",zeedOffers.length&&"zeed",item.cashPrice&&"cash"].filter(Boolean);
 const setPurchaseTab=tab=>{setPurchaseTabRaw(tab);if(tab==="cash"){const cash=Number(String(item.cashPrice||"").match(/[\d.]+/)?.[0]||0);setSelectedPlan(cash?{cash:true,total:cash}:null);}else if(tab==="zeed")setSelectedPlan(null);else{const offer=offers[0],commitment=offer?.commitment?.[0];setSelectedPlan(commitment?{offer,commitment,total:Number(commitment.parentPlanPrice||0)+Number(commitment.deviceRent||0)}:null);}};
 const galleryImages=[...new Set([activeColor?.image,...(activeColor?.gallery||[]),...(variantData.gallery||[]),item.image].filter(Boolean))],displayImage=activeColor?.image||galleryImages[0]||item.image,specs=(variantData.specs||[]).map(spec=>[spec.title,spec.value]).filter(([,value])=>value),capacityLabel=variantData.capacityLabel||variantData.labels?.capacitySubtitle||(ar?"السعة":"storage"),colorLabel=variantData.colorLabel||variantData.labels?.colorSubtitle||(ar?"اللون":"color"),categoryLabel=String(item.category||"all").replaceAll("_"," ");
 useEffect(()=>{const tab=tabs[0]||"plan",offer=offers[0],commitment=offer?.commitment?.[0],cash=Number(String(item.cashPrice||"").match(/[\d.]+/)?.[0]||0);setPurchaseTab(tab);setSelectedPlan(commitment?{offer,commitment,total:Number(commitment.parentPlanPrice||0)+Number(commitment.deviceRent||0)}:tab==="cash"&&cash?{cash:true,total:cash}:null);},[activeColor?.itemCode]);
 const continueToCart=()=>{
  const cash=Number(String(item.cashPrice||"").match(/[\d.]+/)?.[0]||0),period=selectedPlan?.commitment?.period||selectedPlan?.zeed?.period||null;
  const cart={version:1,addedAt:new Date().toISOString(),lang,deviceId:item.id,title,brand:item.brand||"",category:item.category||"",image:displayImage||"",productPath:location.pathname,itemCode:activeColor?.itemCode||"",color:activeColor?.name||"",colorCode:activeColor?.code||"",capacity:activeCapacity?.label||"",purchaseType:purchaseTab,planName:purchaseTab==="plan"?(selectedPlan?.offer?.name||""):"",period:purchaseTab==="cash"?null:period,parentPlanPrice:purchaseTab==="plan"?Number(selectedPlan?.commitment?.parentPlanPrice||0):0,deviceRent:purchaseTab==="cash"?0:Number(selectedPlan?.commitment?.deviceRent||selectedPlan?.zeed?.deviceRent||0),monthlyTotal:purchaseTab==="cash"?0:Number(selectedPlan?.total||0),cashPrice:cash};
  sessionStorage.setItem("stc-device-cart",JSON.stringify(cart));
  window.dispatchEvent(new CustomEvent("stc:analytics",{detail:{event:"device_added_to_cart",device_id:item.id,device_name:title,item_code:cart.itemCode,color:cart.color,capacity:cart.capacity,purchase_type:purchaseTab,plan_name:cart.planName,period:cart.period,destination_url:`${location.origin}/${lang}/estore/cart`}}));
  location.href=`/${lang}/estore/cart`;
 };
 useEffect(()=>{const link=document.querySelector(".stc-device-purchase-footer>a");if(!link)return;link.href=`/${lang}/estore/cart`;const click=event=>{event.preventDefault();continueToCart();};link.addEventListener("click",click);return()=>link.removeEventListener("click",click);});
 return <main className="local-device-detail stc-product-detail"><nav className="stc-device-breadcrumb" aria-label={ar?"مسار الصفحة":"Breadcrumb"}><a href={`/${lang}`}>{ar?"الرئيسية":"HOME"}</a><span>›</span><a href={`/${lang}/e-store/grid/${String(item.category||"all").toLowerCase()}`}>{ar?"الأجهزة":categoryLabel}</a><span>›</span><b>{title}</b></nav><section className="stc-product-main"><div className="stc-product-gallery"><div className="stc-product-thumbs">{galleryImages.slice(0,6).map((image,index)=><button className={image===displayImage?"is-active":""} key={`${image}-${index}`} onClick={()=>{const color=colors.find(value=>value.image===image||value.gallery?.includes(image));if(color)setSelectedColor(color.name);}}><img src={image} alt=""/></button>)}</div><div className="local-device-detail-image">{item.label&&<b>{item.label}</b>}{displayImage&&<img src={displayImage} alt={title}/>}</div></div><div className="local-device-detail-copy"><small>{item.brand}</small><h1>{title}</h1><div className={`stc-product-status${selectedOutOfStock?" is-out":""}`}>{selectedOutOfStock?(variantData.labels?.outOfStock||(ar?"غير متوفر حالياً":"out of stock")):(variantData.labels?.instock||(ar?"متوفر":"in stock"))}</div>{selectedOutOfStock&&<button className="stc-notify-button" onClick={()=>setStockForm(true)}>{variantData.labels?.notifyMe||(ar?"أبلغني عند التوفر":"notify me")}</button>}<a className="stc-product-spec-link" href="#stc-device-specs">{ar?"عرض المواصفات التفصيلية":"View detailed specifications"} <span>↓</span></a><div className="stc-product-config"><h2>{ar?"إعدادات الجهاز":"Device configurations"}</h2>{colors.length>0&&<fieldset><legend>{colorLabel} : <b>{activeColor?.name}</b></legend><ul className="stc-config-options color">{colors.map(color=><li className={`${activeColor?.name===color.name?"is-active":""}${color.available===false?" is-unavailable":""}`} key={`${color.name}-${color.code}`}><button aria-label={`${colorLabel} ${color.name}${color.available===false?` — ${ar?"غير متوفر":"out of stock"}`:""}`} title={`${color.name}${color.available===false?` — ${ar?"غير متوفر":"out of stock"}`:""}`} onClick={()=>setSelectedColor(color.name)} style={{"--swatch":color.code}}><i/></button></li>)}</ul></fieldset>}{capacities.some(capacity=>capacity.label)&&<fieldset><legend>{capacityLabel}</legend><ul className="stc-config-options storage">{capacities.filter(capacity=>capacity.label).map(capacity=><li className={`${selectedStorage===capacity.label?"is-active":""}${capacity.available===false?" is-unavailable":""}`} key={capacity.label}><button onClick={()=>{setSelectedStorage(capacity.label);setSelectedColor(capacity.colors?.[0]?.name||"");}}>{capacity.label}</button></li>)}</ul></fieldset>}</div>{!selectedOutOfStock&&tabs.length>0&&<section className="stc-purchase-options"><h2>{ar?"خيارات الشراء":"purchase options"}</h2><div className="stc-purchase-tabs">{tabs.map(tab=><button type="button" className={purchaseTab===tab?"is-active":""} key={tab} onClick={()=>setPurchaseTab(tab)}>{tab==="plan"?(ar?"مع باقة":"with plan"):tab==="zeed"?(ar?"مع zeed":"with zeed"):(ar?"نقداً":"cash")}</button>)}</div>{purchaseTab==="plan"&&<div className="stc-device-plan-grid">{offers.map(offer=><DevicePlanCard key={offer.id} offer={offer} ar={ar} selected={selectedPlan?.offer?.id===offer.id} onSelect={setSelectedPlan}/>)}</div>}{purchaseTab==="zeed"&&<div><h3 className="stc-zeed-title">{ar?"اشترِ عبر zeed مع باقتك الحالية وادفع بأقساط مرنة!":"buy as zeed with your current package and pay in flexible installments!"}</h3><div className="stc-zeed-grid">{zeedOffers.map(offer=><button type="button" key={`${offer.period}-${offer.deviceRent}`} onClick={()=>setSelectedPlan({zeed:offer,total:Number(offer.deviceRent)})}><b>{offer.period} {ar?"شهراً":"months"}</b><strong>+KD {offer.deviceRent}<small>{ar?"/ شهرياً":"/ month"}</small></strong></button>)}</div></div>}{purchaseTab==="cash"&&<div className="stc-cash-option"><small>{ar?"السعر نقداً":"Cash price"}</small><strong>{item.cashPrice}</strong></div>}</section>}{!selectedOutOfStock&&selectedPlan&&<footer className="stc-device-purchase-footer"><div><strong>{selectedPlan.zeed?"+":""}KD {selectedPlan.total}</strong><span>{ar?"/ شهرياً":"/ month"}</span><small>{ar?`لمدة ${selectedPlan.commitment?.period||selectedPlan.zeed?.period} شهراً`:`for ${selectedPlan.commitment?.period||selectedPlan.zeed?.period} months`}</small></div><a href={`/${lang}/e-store`}>{ar?"متابعة":"Continue"}</a>{selectedPlan.offer&&<small>{ar?"قد يتم تطبيق دفعة مقدمة للفواتير الشهرية عند الدفع":"advance payment of monthly bills may apply at checkout"}</small>}</footer>}</div></section>{variantData.features?.length>0&&<section className="local-device-features"><h2>{variantData.featureTitle||(ar?"أهم الميزات":"Top features")}</h2><div>{variantData.features.map((feature,index)=><article key={feature.title||index}>{feature.image?.src&&<img src={feature.image.src} alt=""/>}<h3>{feature.title}</h3>{feature.description&&<p>{feature.description}</p>}</article>)}</div></section>}<section className="local-device-specs" id="stc-device-specs"><h2>{variantData.specTitle||(ar?"مواصفات الجهاز":"Device Specs")}</h2><div>{specs.map(([name,value])=><article key={name}><small>{name}</small><strong>{value}</strong></article>)}</div></section>{stockForm&&<DeviceStockForm itemName={title} color={activeColor?.name} capacity={activeCapacity?.label} lang={lang} onClose={()=>setStockForm(false)}/>}</main>;
}
export default function Site({home,page,lang,routes,plans=[],business=false,devices=[],device=null,vouchers=null,supportFaqs=null,routePath="",roamingFaqs=[]}){
 const [mobile,setMobile]=useState(false),[modal,setModal]=useState(null),[planModal,setPlanModal]=useState(null),[login,setLogin]=useState(false);
 const dialog=useRef(null),planDialog=useRef(null),t=labels[lang],view=mobile?home.mobile:home.desktop;
 useEffect(()=>{
  document.documentElement.lang=lang;document.documentElement.dir=lang==="ar"?"rtl":"ltr";document.documentElement.className=view.htmlClass;
  const m=matchMedia("(max-width:767px)"),update=()=>setMobile(m.matches);update();m.addEventListener("change",update);return()=>m.removeEventListener("change",update);
 },[lang,view.htmlClass]);
 useEffect(()=>{if(modal)dialog.current?.showModal();else dialog.current?.close();},[modal]);
 useEffect(()=>{if(planModal&&!planDialog.current?.open)planDialog.current?.showModal();},[planModal]);
 function navigate(href){
  if(!href)return;
  const u=new URL(href,"https://www.stc.com.kw");
  if(["www.stc.com.kw",location.hostname].includes(u.hostname)&&(routes.some(r=>r.path===u.pathname.replace(/\/$/,""))||/^\/(en|ar)\/ai-search$/.test(u.pathname)))location.href=u.pathname+u.search+u.hash;
  else setModal({title:t.demo,url:u.href});
 }
 function action(e){
  if(e.target.closest(".ck-login,.acc"))return; // the sign-in panel handles its own buttons
  const interactive=e.target.closest("a,button,[role='button']");
  const clicked=interactive||e.target;
  const clickedText=normalized(clicked?.textContent);
  const durationTab=e.target.closest('[class*="filterTab"]');
  if(durationTab){
   e.preventDefault();
   const tabs=[...durationTab.parentElement.children];
   tabs.forEach(tab=>{const active=tab===durationTab;tab.setAttribute("aria-pressed",String(active));[...tab.classList].filter(name=>name.includes("activeFilterTab")).forEach(name=>tab.classList.remove(name));});
   const activeClass=[...durationTab.classList].find(name=>name.includes("filterTab"))?.replace("filterTab","activeFilterTab");
   if(activeClass)durationTab.classList.add(activeClass);
   e.currentTarget.dataset.planDuration=clean(durationTab.textContent);
   return;
  }
  if(clicked&&detailWords.has(clickedText)){
   e.preventDefault();
   const card=clicked.closest('[class*="Card"][class*="root"],[class*="Card"][class*="Root"],[class*="Bundle"][class*="root"],[class*="bundleCard"],[class*="planCard"]')||clicked.parentElement?.parentElement;
   const cardText=normalized(card?.textContent||e.currentTarget.textContent);
   const cardTitle=normalized(card?.querySelector('[class*="__header"],[class*="__title"],h2,h3,h4')?.textContent);
   const selectedDuration=e.currentTarget.dataset.planDuration||clean(e.currentTarget.querySelector('[class*="activeFilterTab"]')?.textContent);
   const matches=plans.filter(plan=>cardText.includes(normalized(plan.title))).sort((a,b)=>{
    const aExact=normalized(a.title)===cardTitle?1:0,bExact=normalized(b.title)===cardTitle?1:0;
    return bExact-aExact||normalized(b.title).length-normalized(a.title).length;
   });
   const plan=matches[0];
   if(plan){
    const wanted=Number((selectedDuration.match(/\d+/)||[])[0]);
    const selectedVariant=wanted&&wanted!==Number(plan.validity?.value)?plan.upselling?.find(item=>Number(item.validity?.value)===wanted):null;
    setPlanModal({...plan,selectedVariant});
    return;
   }
  }
  const button=e.target.closest("button"),test=button?.dataset.testid||"";
  if(test==="login-nav-sign-in"||e.target.closest('[data-testid="login-nav-sign-in-mobile"]')){setLogin(true);return;}
  if(test==="quickpay-starter-submit"){
   const input=e.currentTarget.querySelector('input[name="quickpay-number"]');
   const valid=/^\d{8,12}$/.test(input?.value||"");
   if(!valid){input?.setCustomValidity(t.invalid);input?.reportValidity();input?.addEventListener("input",()=>input.setCustomValidity(""),{once:true});return;}
   setModal({title:t.demo,url:"https://www.stc.com.kw/"+lang+"/payment-channels"});return;
  }
  if(test==="switch-to-stc-nav-link"){navigate(`/${lang}/switch-to-stc`);return;}
  if(test==="gnl-buy-now"){navigate(`/${lang}/gnl`);return;}
  if(e.target.closest('[class*="languageWrapper"]'))return;
  const accordion=e.target.closest('[class*="accordionHeader"],[class*="questionWrapper"],[class*="Accordion"][class*="__header"]');
  if(accordion){const expanded=accordion.parentElement.classList.toggle("local-expanded");accordion.setAttribute("aria-expanded",String(expanded));return;}
  if(button){
   const text=button.textContent.trim();
   const destinations=[...new Set((page?.actionLinks||[]).filter(x=>x.text.trim()===text).map(x=>x.href))];
   const carousel=button.closest('[class*="ContentCarousel"][class*="__root"]');
   if(destinations.length>1&&carousel){
    const matchingButtons=[...carousel.querySelectorAll("button")].filter(item=>item.textContent.trim()===text);
    const index=matchingButtons.indexOf(button);
    if(index>=0&&destinations[index]){navigate(destinations[index]);return;}
   }
   if(destinations.length===1){
    if(destinations[0].startsWith("#"))document.getElementById(destinations[0].slice(1))?.scrollIntoView({behavior:"smooth"});
    else navigate(destinations[0]);
    return;
   }
  }
  if(button){
   if(button?.closest('[class*="StcPromotionalBanner"]')){navigate(`/${lang}/compare-internet-solution`);return;}
   setModal({title:t.demo,url:`https://www.stc.com.kw/${lang}`});
  }
 }
 const css=[...new Set([...view.cssPaths,...(page?.cssPaths||[])])];
 return <div className="local-fragment" onSubmit={e=>{if(e.target.closest?.(".acc,.ak-scope"))return;e.preventDefault();setModal({title:t.demo,url:`https://www.stc.com.kw/${lang}`});}}>
  {css.map(href=><link key={href} rel="stylesheet" href={href}/>)}
  <SiteHeader nav={business&&page.legacyNav?.areas?{mainNav:page.legacyNav.areas}:home.nav} lang={lang} routes={routes} onAction={action} onNavigate={navigate} business={business} homePage={!business&&routePath===`/${lang}`}/>
  <div id="stc-page-content" tabIndex={-1}>
  {page?.youthExperience?<YouthExperience data={page.youthExperience} lang={lang}/>:supportFaqs&&routePath===`/${lang}/knowledge-base`?<KnowledgeBase lang={lang} categories={supportFaqs}/>:supportFaqs&&routePath===`/${lang}/helpcenter`?<HelpCenter lang={lang} categories={supportFaqs}/>:vouchers?<VoucherPage data={vouchers} page={page} lang={lang}/>:device?<DeviceDetail item={device} lang={lang}/>:devices.length?<DeviceCatalogue items={devices} lang={lang}/>:page&&!page.gnl?<ContentPage data={page} onAction={action} plans={plans} lang={lang}/>:<main className={view.mainClass}><div className={view.wrapperClass}>
   <Hero html={view.sections[0]} lang={lang} onAction={action}/>
   <LatestOffers html={view.sections[1]} offers={home.offers} onNavigate={navigate}/>
   <TrendingDevices html={view.sections[2]} tabs={home.deviceTabs} onAction={action}/>
   <Markup html={view.sections[3]}/>
   <Vouchers html={view.sections[4]} data={home.vouchers} lang={lang} onNavigate={navigate}/>
   <Markup html={view.sections[5]} onClick={action}/>
   <Markup html={view.sections[6]} extraClass="local-horizontal"/>
   <Markup html={view.sections[7]}/>
  </div></main>}
  </div>
  <Markup html={business&&page.footer?page.footer:view.footer}/>
  {page?.gnl&&<NewLineFlow data={page.gnl} lang={lang} onClose={()=>location.href=`/${lang}`}/>}
  <AiChatWidget lang={lang}/>
  {login&&<LoginDrawer lang={lang} onClose={()=>setLogin(false)}/>} 
  <dialog ref={dialog} className="local-dialog" onCancel={()=>setModal(null)}><button className="local-close" onClick={()=>setModal(null)} aria-label={t.close}>×</button><h2>{modal?.title}</h2><p>{t.notice}</p><a href={modal?.url} target="_blank" rel="noopener noreferrer">{t.official} ↗</a></dialog>
  {planModal&&<PlanDetails plan={planModal} lang={lang} dialogRef={planDialog} onClose={()=>{planDialog.current?.close();setPlanModal(null);}}/>}
 </div>;
}

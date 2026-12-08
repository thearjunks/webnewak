"use client";

import {useMemo,useState} from "react";
import SiteHeader from "./SiteHeader";
import {AccountPanel,useAccount} from "./account";
import {AiChatWidget} from "./AiExperience";
import "./QitafPartners.css";

const copy={
 en:{eyebrow:"QITAF REWARDS",title:"Discover Qitaf exclusive partners",intro:"Choose from a range of brands and redeem your Qitaf points for exclusive discounts from our partners across Kuwait.",partners:"partners",all:"All",loginTitle:"Make every point count",loginCopy:"Log in to check your Qitaf points, unlock eligible offers and activate your reward.",login:"Log in to check points",signed:"Check points & activate",offer:"Available offers",terms:"View terms",hide:"Hide terms",points:"points",current:"Current points and eligibility are shown after login.",visit:"Visit partner",redeem:"How to redeem",steps:[["Choose a partner","Browse the Qitaf partners and pick your preferred brand."],["Select your reward","Choose the offer you would like to redeem using your Qitaf points."],["Confirm & enjoy","Confirm the redemption and enjoy your reward instantly."]],faq:"Frequently asked questions",faqs:[["Are there registration fees for Qitaf?","No. Joining Qitaf is free."],["How can I check my Qitaf points?","Check in the mystc app or on stc.com.kw, send Q to 999, or dial *9991#."],["Do I earn points when I partially pay my invoice?","Yes, provided the mobile line is not suspended."],["When can I redeem my points?","Prepaid and postpaid customers can redeem once they have at least 50 points."]],help:"Need help?",helpCopy:"Our support channels are ready to help with Qitaf.",helpLinks:[["Help center","/en/helpcenter"],["Find us","/en/find-us"],["Call 102","tel:102"]],close:"Close",signIn:"Sign in to stc",empty:"Log in to see the current point cost and complete offer terms."},
 ar:{eyebrow:"مكافآت قطاف",title:"اكتشف شركاء قطاف الحصريين",intro:"اختر من مجموعة متنوعة من العلامات التجارية واستبدل نقاط قطاف بخصومات حصرية لدى شركائنا في الكويت.",partners:"شريك",all:"الكل",loginTitle:"استفد من كل نقطة",loginCopy:"سجّل الدخول لمعرفة رصيد نقاط قطاف والعروض المتاحة لك وتفعيل مكافأتك.",login:"سجّل الدخول لمعرفة النقاط",signed:"تحقق من النقاط وفعّل العرض",offer:"العروض المتاحة",terms:"عرض الشروط",hide:"إخفاء الشروط",points:"نقطة",current:"يظهر رصيد النقاط والأهلية بعد تسجيل الدخول.",visit:"زيارة الشريك",redeem:"طريقة الاستبدال",steps:[["اختر شريكاً","تصفح قائمة شركاء قطاف واختر علامتك المفضلة."],["اختر مكافأتك","اختر العرض الذي ترغب باستبداله باستخدام نقاط قطاف."],["أكد واستمتع","أكد عملية الاستبدال واستمتع بمكافأتك فوراً."]],faq:"الأسئلة الشائعة",faqs:[["هل توجد رسوم للتسجيل في قطاف؟","لا، الانضمام إلى قطاف مجاني."],["كيف أتحقق من نقاط قطاف؟","تحقق عبر تطبيق mystc أو موقع stc.com.kw، أو أرسل Q إلى 999، أو اطلب *9991#."],["هل أكسب نقاطاً عند سداد جزء من الفاتورة؟","نعم، بشرط ألا يكون خط الهاتف موقوفاً."],["متى يمكنني استبدال النقاط؟","يمكن لعملاء الدفع المسبق والآجل الاستبدال عند امتلاك 50 نقطة على الأقل."]],help:"تحتاج مساعدة؟",helpCopy:"قنوات الدعم لدينا جاهزة لمساعدتك في قطاف.",helpLinks:[["مركز المساعدة","/ar/helpcenter"],["ابحث عنا","/ar/find-us"],["اتصل على 102","tel:102"]],close:"إغلاق",signIn:"تسجيل الدخول إلى stc",empty:"سجّل الدخول لمعرفة تكلفة النقاط الحالية وشروط العرض كاملة."}
};

function Login({lang,onClose}){const t=copy[lang];return <div className="qitaf-login-back" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><aside className="qitaf-login" role="dialog" aria-modal="true" aria-label={t.signIn}><button type="button" onClick={onClose} aria-label={t.close}>×</button><strong className="qitaf-login-logo">stc</strong><h2>{t.signIn}</h2><AccountPanel onClose={onClose}/></aside></div>}

export default function QitafPartners({lang,nav,routes,categories}){
 const t=copy[lang],account=useAccount(),names=Object.keys(categories),[active,setActive]=useState(names[0]),[selected,setSelected]=useState(null),[expanded,setExpanded]=useState(null),[login,setLogin]=useState(false);
 const partners=categories[active]||[];
 const count=useMemo(()=>Object.values(categories).reduce((sum,list)=>sum+list.length,0),[categories]);
 const activate=()=>setLogin(true);
 return <div className="qitaf-page">
  <SiteHeader nav={nav} lang={lang} routes={routes} onAction={activate} onNavigate={href=>{location.href=href;}}/>
  <main id="main-content">
   <section className="qitaf-hero"><div><span>{t.eyebrow}</span><h1>{t.title}</h1><p>{t.intro}</p></div><a href={`/${lang}/qitaf-rewards`}>{lang==="ar"?"اكتشف قطاف":"Explore Qitaf"}<b>→</b></a></section>
   <section className="qitaf-catalogue" aria-label={t.title}>
    <div className="qitaf-tabs" role="tablist" aria-label={t.title}>{names.map((name,index)=><button key={name} type="button" role="tab" aria-selected={active===name} className={active===name?"is-active":""} onClick={()=>{setActive(name);setSelected(null);}}><i aria-hidden="true">{["◇","✈","▣","▤","♧","♡"][index]}</i><span>{name}</span><small>{categories[name].length}</small></button>)}</div>
    <div className="qitaf-count"><strong>{partners.length}</strong> {t.partners}<span>{count} {t.all}</span></div>
    <div className="qitaf-grid">{partners.map((partner,index)=><article className="qitaf-card" key={`${active}-${partner.name}`}>
      <button type="button" className="qitaf-card-main" onClick={()=>setSelected(partner)} aria-label={`${partner.name}: ${partner.offer||t.offer}`}>
       <div className="qitaf-image">{partner.offer&&<b>{partner.offer}</b>}<img src={partner.image} alt={partner.name} loading={index<8?"eager":"lazy"}/></div>
       <h2>{partner.name}</h2><p>{partner.description}</p>
      </button>
     </article>)}</div>
   </section>
   <section className="qitaf-account"><div><span>{t.eyebrow}</span><h2>{t.loginTitle}</h2><p>{t.loginCopy}</p></div><button type="button" onClick={activate}>{account?t.signed:t.login}<b>→</b></button></section>
   <section className="qitaf-redeem"><span>{t.eyebrow}</span><h2>{t.redeem}</h2><div>{t.steps.map((step,index)=><article key={step[0]}><b>{index+1}</b><h3>{step[0]}</h3><p>{step[1]}</p></article>)}</div></section>
   <section className="qitaf-faq"><span>{t.eyebrow}</span><h2>{t.faq}</h2><div>{t.faqs.map(([question,answer])=><details key={question}><summary>{question}<b>+</b></summary><p>{answer}</p></details>)}</div></section>
   <section className="qitaf-help"><div><h2>{t.help}</h2><p>{t.helpCopy}</p></div><nav>{t.helpLinks.map(([label,href])=><a key={href} href={href}>{label}<b>→</b></a>)}</nav></section>
  </main>
  <footer className="qitaf-footer"><a href={`/${lang}`}><img src="/icons/stc-logo-purple.svg" alt="stc"/></a><p>{lang==="ar"?"شركة اتصالات عالمية المستوى تقدم خدمات ومنصات مبتكرة لعملائها في الكويت.":"A world-class digital leader delivering innovative services and platforms to customers across Kuwait."}</p><small>© 2026 stc Kuwait</small></footer>
  {selected&&<div className="qitaf-detail-back" onMouseDown={e=>e.target===e.currentTarget&&setSelected(null)}><aside className="qitaf-detail" role="dialog" aria-modal="true" aria-label={selected.name}><button className="qitaf-detail-close" type="button" onClick={()=>setSelected(null)} aria-label={t.close}>×</button><div className="qitaf-detail-brand"><img src={selected.image} alt=""/><div><span>{active}</span><h2>{selected.name}</h2><p>{selected.description}</p></div></div><h3>{t.offer}</h3>{selected.offers?.length?selected.offers.map((offer,index)=><article className="qitaf-offer" key={`${offer.title}-${index}`}><header><strong>{offer.title}</strong>{offer.points!=null&&<b>{offer.points} {t.points}</b>}</header><button type="button" onClick={()=>setExpanded(expanded===index?null:index)}>{expanded===index?t.hide:t.terms}</button>{expanded===index&&<p>{offer.terms}</p>}</article>):<article className="qitaf-offer"><header><strong>{selected.offer||t.offer}</strong></header><p>{t.empty}</p></article>}<p className="qitaf-current">{t.current}</p><div className="qitaf-detail-actions"><button type="button" onClick={activate}>{account?t.signed:t.login}</button>{selected.merchantUrl&&<a href={selected.merchantUrl} target="_blank" rel="noreferrer">{t.visit}</a>}</div></aside></div>}
  {login&&<Login lang={lang} onClose={()=>setLogin(false)}/>}<AiChatWidget lang={lang}/>
 </div>;
}

"use client";
import {useEffect,useMemo,useState} from "react";

const copy={
 en:{categories:"Categories",knowledge:"Knowledge Base",search:"Search questions and answers",empty:"No matching questions found.",help:"Need help?",call:"For assistance call 102",whatsapp:"WhatsApp us on +965 500 55102",helpTitle:"How can we help you?",refund:"Refund",refundText:"If you have an outstanding balance and would like to request a refund, you may initiate a request here.",request:"Request refund",support:"Support",find:"Find us",faq:"FAQs",most:"Most searched",all:"See all",helpLink:"Explore all questions"},
 ar:{categories:"قائمة المواضيع",knowledge:"قاعدة المعلومات",search:"ابحث في الأسئلة والإجابات",empty:"لم يتم العثور على أسئلة مطابقة.",help:"تحتاج للمساعدة؟",call:"للمساعدة اتصل على 102",whatsapp:"تواصل معنا عبر الواتساب على 96550055102+",helpTitle:"كيف يمكننا مساعدتك؟",refund:"الإسترداد",refundText:"في حال أردت استرداد مدفوعات مقدمة سواء من رصيدك أو فاتورتك، يمكنك طلب الاسترداد من هنا.",request:"قدم الطلب",support:"الدعم",find:"أين تجدنا",faq:"الأسئلة الشائعة",most:"الأكثر بحثاً",all:"اعرض الكل",helpLink:"استكشف جميع الأسئلة"}
};
const strip=value=>String(value||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();

export function KnowledgeBase({lang,categories}){
 const t=copy[lang],ar=lang==="ar",segments=useMemo(()=>categories.filter(item=>!item.featured),[categories]),[active,setActive]=useState(0),[query,setQuery]=useState(""),[open,setOpen]=useState(-1);
 const category=segments[active]||segments[0],faqs=useMemo(()=>{const q=query.trim().toLocaleLowerCase();return !q?(category?.faqs||[]):categories.flatMap(item=>item.faqs.map(faq=>({...faq,category:item.title}))).filter(faq=>`${faq.question} ${faq.answer}`.toLocaleLowerCase().includes(q));},[categories,category,query]);
 useEffect(()=>{const apply=()=>{const params=new URLSearchParams(location.search),requested=params.get("q")||"",hash=decodeURIComponent(location.hash.slice(1)),index=segments.findIndex(item=>item.id===hash);if(requested)setQuery(requested);else if(index>=0)setActive(index);setOpen(-1);};apply();addEventListener("hashchange",apply);return()=>removeEventListener("hashchange",apply);},[segments]);
 return <main className="support-kb" dir={ar?"rtl":"ltr"}>
  <section className="support-kb__hero"><div><small>stc help</small><h1>{t.knowledge}</h1><p>{ar?"إجابات موثوقة من مركز مساعدة stc، مرتبة حسب الخدمة.":"Verified answers from stc Help, organized by service."}</p></div><label><span aria-hidden="true">⌕</span><input value={query} onChange={event=>{setQuery(event.target.value);setOpen(-1);}} placeholder={t.search}/></label></section>
  <div className="support-kb__layout">
   <aside><h2>{t.categories}</h2><div role="tablist" aria-orientation="vertical">{segments.map((item,index)=><button key={item.id} id={item.id} role="tab" aria-selected={!query&&active===index} onClick={()=>{setActive(index);setQuery("");setOpen(-1);}}><img src={item.image} alt=""/><span>{item.title}</span><b>{item.faqs.length}</b></button>)}</div></aside>
   <section className="support-kb__answers"><header><div><small>{query?(ar?"نتائج البحث":"Search results"):category?.title}</small><h2>{t.knowledge}</h2></div><span>{faqs.length}</span></header>{faqs.length?<div className="support-kb__list">{faqs.map((faq,index)=>{const expanded=open===index;return <article key={`${faq.question}-${index}`} className={expanded?"is-open":""}><button aria-expanded={expanded} aria-controls={`faq-answer-${index}`} onClick={()=>setOpen(expanded?-1:index)}><span>{faq.question}</span><i aria-hidden="true">{expanded?"−":"+"}</i></button><div id={`faq-answer-${index}`} hidden={!expanded}><div dangerouslySetInnerHTML={{__html:faq.answerHtml}}/>{query&&faq.category&&<small>{faq.category}</small>}</div></article>;})}</div>:<p className="support-kb__empty">{t.empty}</p>}</section>
  </div>
  <section className="support-kb__contact"><div><small>{t.help}</small><strong>{t.call}</strong></div><a href="tel:102">102</a><a href="https://wa.me/96550055102" target="_blank" rel="noopener noreferrer">{t.whatsapp}</a></section>
 </main>;
}

export function HelpCenter({lang,categories}){
 const t=copy[lang],ar=lang==="ar",segments=categories.filter(item=>!item.featured),featured=(categories.find(item=>item.featured)?.faqs||[]).slice(0,6);
 return <main className="support-home" dir={ar?"rtl":"ltr"}>
  <section className="support-home__hero"><small>stc help</small><h1>{t.helpTitle}</h1><form action={`/${lang}/knowledge-base`}><input name="q" placeholder={t.search}/><button>{ar?"بحث":"Search"}</button></form></section>
  <section className="support-home__cards"><article><span aria-hidden="true">↙</span><h2>{t.refund}</h2><p>{t.refundText}</p><button type="button">{t.request}</button></article><article><span aria-hidden="true">☎</span><h2>{t.support}</h2><a href="tel:102">{t.call}</a><a href="https://wa.me/96550055102" target="_blank" rel="noopener noreferrer">{t.whatsapp}</a><a href={`/${lang}/find-us`}>{t.find}</a></article><article><span aria-hidden="true">?</span><h2>{t.faq}</h2><p>{ar?"تصفح الإجابات حسب نوع الخدمة واحصل على المعلومة بسرعة.":"Browse answers by service and find the right information quickly."}</p><a className="support-home__primary" href={`/${lang}/knowledge-base`}>{t.helpLink}</a></article></section>
  <section className="support-home__categories"><header><div><small>{t.knowledge}</small><h2>{ar?"تصفح حسب الخدمة":"Browse by service"}</h2></div><a href={`/${lang}/knowledge-base`}>{t.all}</a></header><div>{segments.map(item=><a key={item.id} href={`/${lang}/knowledge-base#${item.id}`}><img src={item.image} alt=""/><strong>{item.title}</strong><span>{item.faqs.length}</span></a>)}</div></section>
  <section className="support-home__popular"><header><div><small>{t.knowledge}</small><h2>{t.most}</h2></div><a href={`/${lang}/knowledge-base`}>{t.all}</a></header><div>{featured.map((faq,index)=><details key={faq.question} open={index===0}><summary>{faq.question}<span>+</span></summary><p>{strip(faq.answer)}</p></details>)}</div></section>
 </main>;
}

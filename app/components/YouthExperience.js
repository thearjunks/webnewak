"use client";

import {useState} from "react";

function Hero({image, alt}) {
  return <picture className="youth-page__hero">
    <source media="(max-width: 767px)" srcSet={image.mobile || image.desktop}/>
    <source media="(max-width: 1199px)" srcSet={image.tablet || image.desktop}/>
    <img src={image.desktop} alt={alt}/>
  </picture>;
}

function ReferralForm({data, ar}) {
  const [submitted, setSubmitted] = useState(false);
  const [tracking, setTracking] = useState("");
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    setTracking(`YTH-${new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Kuwait", year: "numeric", month: "2-digit", day: "2-digit"}).format(new Date()).replaceAll("-", "")}-${String(Date.now()).slice(-5)}`);
    setSubmitted(true);
  }
  if (submitted) return <section className="youth-referral__success" aria-live="polite">
    <span aria-hidden="true">✓</span>
    <h2>{data.success.title}</h2>
    <p>{data.success.description}</p>
    <small>{ar ? "رقم التتبع" : "Tracking number"}</small>
    <strong>{tracking}</strong>
    <button type="button" onClick={()=>setSubmitted(false)}>{ar ? "إرسال طلب آخر" : "Submit another request"}</button>
  </section>;
  return <form className="youth-referral__form" onSubmit={submit}>
    <small>{ar ? "شارك youth" : "SHARE YOUTH"}</small>
    <h2>{ar ? "أدخل تفاصيل الترشيح" : "Enter referral details"}</h2>
    <p>{ar ? "هذه نسخة محلية للعرض. لن يتم إرسال بياناتك إلى stc." : "This is a local demonstration. Your details are not sent to stc."}</p>
    {data.fields.map((field, index)=><label key={`${field.label}-${index}`}>
      <span>{field.label}</span>
      <input type={field.type === "number" ? "tel" : "text"} name={`referral-${index}`} placeholder={field.placeholder} required={field.required} inputMode={field.type === "number" ? "numeric" : undefined} pattern={field.type === "number" ? "[0-9]{8}" : undefined}/>
    </label>)}
    <button type="submit">{data.button}</button>
  </form>;
}

function Partners({data, ar}) {
  return <main className="youth-page youth-partners" dir={ar ? "rtl" : "ltr"}>
    <Hero image={data.hero} alt={data.title}/>
    <section className="youth-page__intro">
      <small>{ar ? "youth من stc" : "YOUTH FROM STC"}</small>
      <h1>{data.title}</h1>
      <p>{data.description}</p>
    </section>
    <section className="youth-partners__video">
      <header><small>{ar ? "دليل سريع" : "QUICK GUIDE"}</small><h2>{data.video.title}</h2></header>
      <div><iframe src={data.video.src} title={data.video.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen/></div>
    </section>
  </main>;
}

function Referral({data, ar}) {
  return <main className="youth-page youth-referral" dir={ar ? "rtl" : "ltr"}>
    <Hero image={data.hero} alt={data.title}/>
    <section className="youth-referral__lead">
      <div dangerouslySetInnerHTML={{__html: data.intro}}/>
      <ReferralForm data={data.form} ar={ar}/>
    </section>
    <section className="youth-referral__about" dangerouslySetInnerHTML={{__html: data.about}}/>
    <section className="youth-referral__faq">
      <header><img src={data.faqIcon} alt=""/><div><small>{ar ? "كل ما تحتاج معرفته" : "EVERYTHING YOU NEED TO KNOW"}</small><h2>{data.faqTitle}</h2></div></header>
      <div>{data.faqs.map((item, index)=><details key={item.title} open={index === 0}><summary>{item.title}<span>+</span></summary><p>{item.body}</p></details>)}</div>
    </section>
  </main>;
}

export default function YouthExperience({data, lang}) {
  const ar = lang === "ar";
  return data.kind === "partners" ? <Partners data={data} ar={ar}/> : <Referral data={data} ar={ar}/>;
}

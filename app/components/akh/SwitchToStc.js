"use client";

import {useState} from "react";
import {AkhShell,PageHero,Steps,MoreServices,HelpStrip,SectionHead,Rail,Icon,Arrow,Field,PhoneInput,DigitsInput,Done,validMobile,validCivil,formatMobile,useNotify} from "./AkhUI";

const PROVIDERS=["Zain","Ooredoo","Virgin Mobile","Other"];
const BENEFITS=[["bolt","5G Advanced network","Faster speeds and lower latency on supported devices."],["switch","Keep your number","No need to tell friends and family a new number."],["star","Tailored plans","Prepaid and postpaid plans for every budget."],["gift","Exclusive benefits","qitaf rewards, entertainment and more."]];

export function SwitchForm(){
 const notify=useNotify();
 const [form,setForm]=useState({name:"",contact:"",civil:"",current:"",provider:"",plan:"postpaid"}),[errors,setErrors]=useState({}),[agree,setAgree]=useState(false),[done,setDone]=useState(false);
 const set=key=>value=>setForm(previous=>({...previous,[key]:value}));
 const submit=event=>{
  event.preventDefault();
  const e={};
  if(form.name.trim().split(/\s+/).length<2)e.name="Enter your full name.";
  if(!validMobile(form.contact))e.contact="Enter an 8-digit Kuwait contact number.";
  if(!validCivil(form.civil))e.civil="Enter your 12-digit Civil ID number.";
  if(!validMobile(form.current))e.current="Enter the number you want to keep.";
  if(!form.provider)e.provider="Choose your current provider.";
  if(!agree)e.agree="Please confirm you’re the owner of this number.";
  setErrors(e);
  if(!Object.keys(e).length){setDone(true);notify("Request checked. Continue on stc.com.kw to submit it.");}
 };
 if(done)return <div className="akp-panel"><Done title="Your switch request is ready" actions={<><a className="akh-btn akh-btn-coral" href="https://www.stc.com.kw/en/switch-to-stc" target="_blank" rel="noopener noreferrer">Submit on stc.com.kw<Arrow/></a><button type="button" className="akh-btn akh-btn-outline" onClick={()=>setDone(false)}>Edit details</button></>}>
  <dl className="akp-summary"><div><dt>Number to keep</dt><dd>{formatMobile(form.current)}</dd></div><div><dt>Moving from</dt><dd>{form.provider}</dd></div><div><dt>Interested in</dt><dd>{form.plan==="postpaid"?"Postpaid":"Prepaid"}</dd></div><div><dt>Contact</dt><dd>{form.name} · {formatMobile(form.contact)}</dd></div></dl>
  <p className="akh-note">This preview doesn’t send your details. Submit the request on stc’s official website to start your switch.</p>
 </Done></div>;
 return <form className="akp-panel" onSubmit={submit} noValidate aria-labelledby="akp-switch-form-title">
  <div className="akp-panel-head"><h2 id="akp-switch-form-title">Request your switch</h2><p>Takes less than a minute.</p></div>
  <div className="akp-form-grid">
   <Field label="Full name" id="akp-sw-name" error={errors.name} className="is-full"><div className={`akh-field ${errors.name?"has-error":""}`}><input id="akp-sw-name" autoComplete="name" value={form.name} onChange={event=>set("name")(event.target.value)} placeholder="Enter your name" aria-invalid={!!errors.name}/></div></Field>
   <Field label="Contact number" id="akp-sw-contact" error={errors.contact}><PhoneInput id="akp-sw-contact" value={form.contact} onChange={set("contact")} error={errors.contact}/></Field>
   <Field label="Civil ID" id="akp-sw-civil" error={errors.civil}><DigitsInput id="akp-sw-civil" value={form.civil} onChange={set("civil")} error={errors.civil} max={12} placeholder="12 digits"/></Field>
   <Field label="Number you want to keep" id="akp-sw-current" error={errors.current}><PhoneInput id="akp-sw-current" value={form.current} onChange={set("current")} error={errors.current}/></Field>
   <Field label="Current network provider" id="akp-sw-provider" error={errors.provider}><div className={`akh-field akp-select ${errors.provider?"has-error":""}`}><select id="akp-sw-provider" value={form.provider} onChange={event=>set("provider")(event.target.value)}><option value="">Select</option>{PROVIDERS.map(p=><option key={p}>{p}</option>)}</select><Icon name="chev"/></div></Field>
  </div>
  <fieldset className="akp-fieldset"><legend>I’m interested in</legend><div className="akh-budget">{[["postpaid","Postpaid"],["prepaid","Prepaid"]].map(([id,label])=><button key={id} type="button" aria-pressed={form.plan===id} onClick={()=>set("plan")(id)}>{label}</button>)}</div></fieldset>
  <label className="akh-compare-toggle akp-agree"><input type="checkbox" checked={agree} onChange={event=>setAgree(event.target.checked)}/><span>I confirm I own this number and agree to the <a href="/en/terms-and-conditions" target="_blank">terms and conditions</a>.</span></label>
  {errors.agree&&<p className="akh-error">{errors.agree}</p>}
  <button className="akh-btn akh-btn-coral akh-wide" type="submit">Request switch<Arrow/></button>
 </form>;
}

export default function SwitchToStc({nav,routes,plans,prepaid}){
 const [type,setType]=useState("postpaid");
 const list=type==="postpaid"?plans:prepaid;
 return <AkhShell nav={nav} routes={routes}>
  <PageHero crumb="Switch to stc" eyebrow="Switch to stc" title="Switch to stc and keep your number" lead="Switching has never been easier. Keep your current number and get the full stc experience: great connectivity, tailored plans and exclusive benefits." aside={<SwitchForm/>}>
   <ul className="akp-ticks">{["Keep your current number","Simple online request","Choose prepaid or postpaid"].map(item=><li key={item}><Icon name="check"/>{item}</li>)}</ul>
  </PageHero>
  <section className="akh-section" aria-labelledby="akp-why"><div className="akh-shell">
   <SectionHead id="akp-why" eyebrow="Why switch" title="More reasons to join stc"/>
   <div className="akp-feature-grid">{BENEFITS.map(([icon,title,copy])=><article key={title} className="akp-feature"><span className="akp-card-icon"><Icon name={icon}/></span><h3>{title}</h3><p>{copy}</p></article>)}</div>
  </div></section>
  <Steps title="How switching works" items={[{title:"Send your request",copy:"Fill in your details and the number you want to keep."},{title:"Verify your identity",copy:"Confirm your details with your Civil ID."},{title:"Keep your number",copy:"Your number moves to stc and you choose your plan."}]}/>
  <section className="akh-section akp-plans-preview" aria-labelledby="akp-sw-plans"><div className="akh-shell">
   <SectionHead id="akp-sw-plans" eyebrow="Plans for switchers" title="Pick a plan for your number" href={type==="postpaid"?"/en/postpaid-plans":"/en/prepaid-plans"} label="See all plans"/>
   <div className="akh-budget akp-gap-b" role="group" aria-label="Plan type">{[["postpaid","Postpaid"],["prepaid","Prepaid"]].map(([id,label])=><button key={id} type="button" aria-pressed={type===id} onClick={()=>setType(id)}>{label}</button>)}</div>
   <Rail label="plans">{list.map(plan=><article key={plan.id} className="akp-mini-plan"><small>{type}</small><h3>{plan.title}</h3><p className="akp-mini-price"><span>KD</span>{plan.price}<em>/ month</em></p><ul>{plan.benefits.filter(b=>!/price|renew|valid/i.test(b.label)).slice(0,3).map(b=><li key={b.label}><Icon name="check"/>{String(b.value).replace(/​/g,"")} <small>{b.label}</small></li>)}</ul><a className="akh-btn akh-btn-outline akh-wide" href={plan.href}>View plan<Arrow/></a></article>)}</Rail>
  </div></section>
  <MoreServices current="switch"/>
  <HelpStrip/>
 </AkhShell>;
}

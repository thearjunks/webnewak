"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import {AkhShell,PageHero,MoreServices,HelpStrip,Icon,Arrow,Field,PhoneInput,DigitsInput,Done,validMobile,validCivil,formatMobile,useNotify,OFFICIAL} from "./AkhUI";

const STEPS=["Line type","Plan","SIM & delivery","Your details","Review"];
const GOVS=["Capital","Hawalli","Farwaniya","Ahmadi","Jahra","Mubarak Al-Kabeer"];
const clean=value=>String(value||"").replace(/​/g,"");
const benefitLine=plan=>plan.description||plan.benefits?.filter(b=>!/price|renew/i.test(b.label)).slice(0,3).map(b=>`${clean(b.value)} ${b.label.toLowerCase()}`).join(" · ");

function Stepper({step,onJump}){
 return <ol className="akp-stepper" aria-label="Progress">{STEPS.map((label,i)=><li key={label} className={i<step?"is-done":i===step?"is-current":""} aria-current={i===step?"step":undefined}>
  <button type="button" disabled={i>step} onClick={()=>onJump(i)}><span>{i<step?<Icon name="check"/>:i+1}</span><small>{label}</small></button>
 </li>)}</ol>;
}

function Summary({line,plan,sim,delivery}){
 return <aside className="akp-panel akp-sum" aria-label="Your selection">
  <p className="akh-eyebrow">Your new line</p>
  {line?<>
   <dl className="akp-summary">
    <div><dt>Line type</dt><dd>{line.title}</dd></div>
    <div><dt>Plan</dt><dd>{plan?plan.title:<span className="akh-muted">Not chosen yet</span>}</dd></div>
    {plan?.validity&&<div><dt>Validity</dt><dd>{plan.validity}</dd></div>}
    <div><dt>SIM</dt><dd>{sim?(sim==="esim"?"eSIM":"Physical SIM"):<span className="akh-muted">Not chosen yet</span>}</dd></div>
    {sim==="physical"&&delivery&&<div><dt>Get it by</dt><dd>{delivery==="delivery"?"Home delivery":"Store pickup"}</dd></div>}
    {plan&&<div className="is-total"><dt>{line.id==="travel"?"Bundle price":line.id==="prepaid"?"Plan price":"Monthly"}</dt><dd>KD {plan.price}</dd></div>}
   </dl>
  </>:<p className="akh-muted">Choose a line type to start. Your selection will appear here.</p>}
  <p className="akp-hint"><Icon name="shield"/>Identity verification and payment happen securely on stc.com.kw.</p>
 </aside>;
}

function Flow({lines}){
 const notify=useNotify(),top=useRef(null);
 const [step,setStep]=useState(0),[lineId,setLineId]=useState(null),[planId,setPlanId]=useState(null),[sim,setSim]=useState(null),[delivery,setDelivery]=useState("delivery");
 const [form,setForm]=useState({name:"",civil:"",mobile:"",gov:"",area:""}),[errors,setErrors]=useState({}),[agree,setAgree]=useState(false),[done,setDone]=useState(false);
 const line=lines.find(item=>item.id===lineId),plan=line?.plans.find(item=>item.id===planId);
 useEffect(()=>{const p=new URLSearchParams(location.search);const type=p.get("type");if(lines.some(l=>l.id===type)){setLineId(type);setStep(1);}if(p.get("sim")==="esim")setSim("esim");},[lines]);
 const go=next=>{setStep(next);setErrors({});requestAnimationFrame(()=>top.current?.scrollIntoView({behavior:"smooth",block:"start"}));};
 const set=key=>value=>setForm(previous=>({...previous,[key]:value}));
 const validateSim=()=>{const e={};if(!sim)e.sim="Choose a SIM type.";if(sim==="physical"&&delivery==="delivery"&&!form.gov)e.gov="Choose your governorate.";if(sim==="physical"&&delivery==="delivery"&&form.area.trim().length<2)e.area="Enter your area.";setErrors(e);return !Object.keys(e).length;};
 const validateDetails=()=>{const e={};if(form.name.trim().split(/\s+/).length<2)e.name="Enter your full name as on your Civil ID.";if(!validCivil(form.civil))e.civil="Enter your 12-digit Civil ID number.";if(!validMobile(form.mobile))e.mobile="Enter an 8-digit Kuwait contact number.";setErrors(e);return !Object.keys(e).length;};
 const officialHref=`${OFFICIAL}/en/gnl?${new URLSearchParams({type:line?.flow||"",...(plan?.sourceId?{plan:plan.sourceId}:{})})}`;
 const pickLine=id=>{setLineId(id);setPlanId(null);const chosen=lines.find(l=>l.id===id);if(chosen?.esimOnly)setSim("esim");go(1);};

 return <section className="akh-section akp-flow" aria-labelledby="akp-flow-title" ref={top}><div className="akh-shell">
  <header className="akh-head"><div><p className="akh-eyebrow">Get a new line</p><h2 id="akp-flow-title">{done?"Your request is ready":STEPS[step]==="Line type"?"Choose your line type":STEPS[step]==="Plan"?line?.id==="travel"?"Choose your roaming bundle":`Choose your ${line?.id==="youth"?"youth":line?.title.toLowerCase()} plan`:STEPS[step]==="SIM & delivery"?"How would you like your SIM?":STEPS[step]==="Your details"?"Tell us about you":"Review your request"}</h2></div></header>
  {!done&&<Stepper step={step} onJump={go}/>}
  <div className="akp-flow-grid">
   <div className="akp-flow-main">
    {done?<Done title="All set — continue on stc.com.kw" actions={<><a className="akh-btn akh-btn-coral" href={officialHref} target="_blank" rel="noopener noreferrer">Continue to verify & pay<Arrow/></a><button type="button" className="akh-btn akh-btn-outline" onClick={()=>{setDone(false);setStep(0);setLineId(null);setPlanId(null);setSim(null);setAgree(false);}}>Start again</button></>}>
     <p>Your <strong>{line.title} · {plan.title}</strong> request for <strong>{form.name}</strong> ({formatMobile(form.mobile)}) is ready. Continue on stc.com.kw to verify your identity, pick your number and pay.</p>
     <p className="akh-note">This preview doesn’t submit orders or store your details. Identity verification, number selection and payment are completed on stc’s official website.</p>
    </Done>

    :step===0?<div className="akp-option-grid">{lines.map(item=>{const from=Math.min(...item.plans.map(p=>Number(p.price)));return <button key={item.id} type="button" className="akp-option" aria-pressed={lineId===item.id} onClick={()=>pickLine(item.id)}>
      <span className="akp-option-icon"><Icon name={item.icon}/></span><strong>{item.title}</strong><small>{item.brand}</small><p>{item.copy}</p><b>From KD {from}<Arrow/></b></button>;})}</div>

    :step===1?<>
     <div className="akp-plan-list" role="radiogroup" aria-label={`${line.title} plans`}>{line.plans.map(item=><label key={item.id} className={`akp-plan-row ${planId===item.id?"is-selected":""}`}>
      <input type="radio" name="akp-plan" checked={planId===item.id} onChange={()=>setPlanId(item.id)}/>
      <span className="akp-radio" aria-hidden="true"/>
      <div><strong>{item.title}</strong>{item.validity&&<em>{item.validity}</em>}{/popular/i.test(item.badge||"")&&<i className="akp-badge">Most popular</i>}<small>{benefitLine(item)}</small></div>
      <span className="akp-plan-price"><small>KD</small>{item.price}<em>{line.id==="travel"?"bundle":line.id==="prepaid"?"/ plan":"/ month"}</em></span>
     </label>)}</div>
     <div className="akp-nav"><button type="button" className="akh-btn akh-btn-outline" onClick={()=>go(0)}><Icon name="left"/>Back</button><button type="button" className="akh-btn akh-btn-coral" disabled={!plan} onClick={()=>go(2)}>Continue<Arrow/></button></div>
    </>

    :step===2?<>
     <div className="akp-option-grid is-two">{[["physical","Physical SIM","sim","Delivered to your door or picked up at a store."],["esim","eSIM","esim","Activate instantly on an eSIM-compatible phone."]].map(([id,title,icon,copy])=><button key={id} type="button" className="akp-option" aria-pressed={sim===id} disabled={line.esimOnly&&id==="physical"} onClick={()=>setSim(id)}><span className="akp-option-icon"><Icon name={icon}/></span><strong>{title}</strong><p>{line.esimOnly&&id==="physical"?"Not available for this line type.":copy}</p></button>)}</div>
     {errors.sim&&<p className="akh-error">{errors.sim}</p>}
     {sim==="physical"&&<div className="akp-sub">
      <div className="akh-budget" role="group" aria-label="Delivery option">{[["delivery","Home delivery"],["pickup","Pick up at a store"]].map(([id,label])=><button key={id} type="button" aria-pressed={delivery===id} onClick={()=>setDelivery(id)}>{label}</button>)}</div>
      {delivery==="delivery"?<div className="akp-form-grid">
       <Field label="Governorate" id="akp-gov" error={errors.gov}><div className={`akh-field akp-select ${errors.gov?"has-error":""}`}><select id="akp-gov" value={form.gov} onChange={event=>set("gov")(event.target.value)}><option value="">Select governorate</option>{GOVS.map(g=><option key={g}>{g}</option>)}</select><Icon name="chev"/></div></Field>
       <Field label="Area" id="akp-area" error={errors.area}><div className={`akh-field ${errors.area?"has-error":""}`}><input id="akp-area" value={form.area} onChange={event=>set("area")(event.target.value)} placeholder="e.g. Salmiya" autoComplete="address-level2"/></div></Field>
      </div>:<p className="akp-hint"><Icon name="store"/>You can choose your store when you complete the order. <a className="akh-link" href="/en/ak-find-us">See store locations<Arrow/></a></p>}
     </div>}
     {sim==="esim"&&<p className="akp-hint akp-sub"><Icon name="esim"/>Make sure your phone supports eSIM. <a className="akh-link" href="/en/ak-esim">Check compatibility<Arrow/></a></p>}
     <div className="akp-nav"><button type="button" className="akh-btn akh-btn-outline" onClick={()=>go(1)}><Icon name="left"/>Back</button><button type="button" className="akh-btn akh-btn-coral" onClick={()=>validateSim()&&go(3)}>Continue<Arrow/></button></div>
    </>

    :step===3?<form noValidate onSubmit={event=>{event.preventDefault();if(validateDetails())go(4);}}>
     <div className="akp-form-grid">
      <Field label="Full name" id="akp-name" error={errors.name} className="is-full"><div className={`akh-field ${errors.name?"has-error":""}`}><input id="akp-name" autoComplete="name" value={form.name} onChange={event=>set("name")(event.target.value)} placeholder="As shown on your Civil ID" aria-invalid={!!errors.name}/></div></Field>
      <Field label="Civil ID number" id="akp-civil" error={errors.civil}><DigitsInput id="akp-civil" value={form.civil} onChange={set("civil")} error={errors.civil} max={12} placeholder="12 digits"/></Field>
      <Field label="Contact number" id="akp-mobile" error={errors.mobile} hint="We’ll use this to contact you about your order."><PhoneInput id="akp-mobile" value={form.mobile} onChange={set("mobile")} error={errors.mobile}/></Field>
     </div>
     <div className="akp-nav"><button type="button" className="akh-btn akh-btn-outline" onClick={()=>go(2)}><Icon name="left"/>Back</button><button type="submit" className="akh-btn akh-btn-coral">Review request<Arrow/></button></div>
    </form>

    :<>
     <div className="akp-review">
      {[["Line",`${line.title} · ${plan.title}`,0],["Plan details",benefitLine(plan)||"—",1],["SIM",sim==="esim"?"eSIM":`Physical SIM · ${delivery==="delivery"?`Delivery to ${form.area}, ${form.gov}`:"Store pickup"}`,2],["Your details",`${form.name} · Civil ID ending ${form.civil.slice(-4)} · ${formatMobile(form.mobile)}`,3]].map(([label,value,target])=><div key={label}><dt>{label}</dt><dd>{value}</dd><button type="button" className="akh-link" onClick={()=>go(target)}>Edit</button></div>)}
     </div>
     <label className="akh-compare-toggle akp-agree"><input type="checkbox" checked={agree} onChange={event=>setAgree(event.target.checked)}/><span>I agree to the <a href="/en/terms-and-conditions" target="_blank">terms and conditions</a>.</span></label>
     <div className="akp-nav"><button type="button" className="akh-btn akh-btn-outline" onClick={()=>go(3)}><Icon name="left"/>Back</button><button type="button" className="akh-btn akh-btn-coral" disabled={!agree} onClick={()=>{setDone(true);notify("Request ready. Continue on stc.com.kw to complete it.");}}>Confirm request<Arrow/></button></div>
    </>}
   </div>
   <Summary line={line} plan={plan} sim={sim} delivery={delivery}/>
  </div>
 </div></section>;
}

export default function NewLine({nav,routes,lines}){
 const counts=useMemo(()=>lines.length,[lines]);
 return <AkhShell nav={nav} routes={routes}>
  <PageHero crumb="Get a new line" eyebrow="New line" title="Get a new stc line" lead="Pick a line type and plan, choose a SIM or eSIM, and get connected on stc’s 5G network." image="/cdn/images/Always_on_mob_370x350_en_1dc807ca21_5bb602d2c3.avif">
   <ul className="akp-ticks">{[`${counts} line types to choose from`,"SIM delivery, store pickup or instant eSIM","Prepaid plans with no commitment"].map(item=><li key={item}><Icon name="check"/>{item}</li>)}</ul>
   <div className="akh-hero-ctas"><a className="akh-btn akh-btn-coral" href="#akp-flow-title">Start now<Arrow/></a><a className="akh-btn akh-btn-ghost" href="/en/ak-switch-to-stc">Keep my number instead</a></div>
  </PageHero>
  <Flow lines={lines}/>
  <MoreServices current="new-line"/>
  <HelpStrip/>
 </AkhShell>;
}

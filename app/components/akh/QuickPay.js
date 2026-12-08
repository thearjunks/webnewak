"use client";

import {useEffect,useState} from "react";
import {AkhShell,PageHero,Steps,FaqList,MoreServices,HelpStrip,Tabs,Icon,Arrow,Field,PhoneInput,DigitsInput,Done,validMobile,validCivil,formatMobile,useNotify,APPS,OFFICIAL} from "./AkhUI";

const MODES=[{id:"bill",label:"Pay bill"},{id:"recharge",label:"Recharge"},{id:"terminated",label:"Terminated line"}];
const IDS=[{id:"mobile",label:"Mobile number"},{id:"civil",label:"Civil ID"},{id:"contract",label:"Contract no."}];
const AMOUNTS={bill:[5,10,15,20,30,50],recharge:[1,2,3,5,10,20],terminated:[10,20,30,50,75,100]};
const COPY={
 bill:{title:"Pay your bill",lead:"Pay your bills faster and safer with Quick Pay from stc. No login needed.",button:"Pay bill"},
 recharge:{title:"Recharge your line",lead:"Top up your voice or internet line in a few simple steps.",button:"Recharge"},
 terminated:{title:"Restart your line",lead:"Settle the outstanding amount to restart your services again.",button:"Pay now"},
};

export function PayCard({initial}){
 const notify=useNotify();
 const [mode,setMode]=useState(initial),[idType,setIdType]=useState("mobile"),[value,setValue]=useState(""),[line,setLine]=useState("voice");
 const [amount,setAmount]=useState(null),[custom,setCustom]=useState(""),[errors,setErrors]=useState({}),[done,setDone]=useState(null);
 useEffect(()=>{setMode(initial);},[initial]);
 useEffect(()=>{setAmount(null);setCustom("");setErrors({});setDone(null);if(mode==="recharge")setIdType("mobile");},[mode]);
 const total=custom?Number(custom):amount;
 const checkId=()=>idType==="mobile"?validMobile(value):idType==="civil"?validCivil(value):/^\d{5,15}$/.test(value);
 const idError={mobile:"Enter an 8-digit Kuwait mobile number starting with 4, 5, 6 or 9.",civil:"Enter your 12-digit Civil ID number.",contract:"Enter your contract number (digits only)."}[idType];
 const submit=event=>{
  event.preventDefault();
  const next={};
  if(!checkId())next.value=idError;
  if(!total||total<1||total>500)next.amount="Choose an amount, or enter one between KD 1 and KD 500.";
  setErrors(next);
  if(!Object.keys(next).length){setDone({value,total});notify("Details checked. Continue securely on stc.com.kw.");}
 };
 const shown=idType==="mobile"?formatMobile(done?.value||""):done?.value;
 return <div className="akp-panel akp-pay" id="akp-pay">
  <Tabs label="What would you like to do?" items={MODES} value={mode} onChange={setMode} variant="is-segment"/>
  <div className="akp-panel-head"><h2>{COPY[mode].title}</h2><p>{COPY[mode].lead}</p></div>
  {done?<Done title="Ready to pay" actions={<><a className="akh-btn akh-btn-coral" href={`${OFFICIAL}/en/payment-channels`} target="_blank" rel="noopener noreferrer">Continue to secure payment<Arrow/></a><button type="button" className="akh-btn akh-btn-outline" onClick={()=>setDone(null)}>Edit details</button></>}>
   <dl className="akp-summary">
    <div><dt>Service</dt><dd>{MODES.find(item=>item.id===mode).label}{mode==="recharge"?` · ${line==="voice"?"Voice line":"Internet line"}`:""}</dd></div>
    <div><dt>{IDS.find(item=>item.id===idType).label}</dt><dd>{shown}</dd></div>
    <div className="is-total"><dt>Amount</dt><dd>KD {done.total}</dd></div>
   </dl>
   <p className="akh-note">This preview doesn’t take payments. You’ll complete the payment on stc’s official website.</p>
  </Done>:
  <form onSubmit={submit} noValidate>
   {mode==="recharge"?<fieldset className="akp-fieldset"><legend>Line type</legend><div className="akh-choice">{[["voice","Voice line","calls"],["data","Internet line","data"]].map(([id,label,icon])=><button key={id} type="button" aria-pressed={line===id} onClick={()=>setLine(id)}><Icon name={icon}/>{label}</button>)}</div></fieldset>
   :<fieldset className="akp-fieldset"><legend>Pay using</legend><div className="akh-budget">{IDS.map(item=><button key={item.id} type="button" aria-pressed={idType===item.id} onClick={()=>{setIdType(item.id);setValue("");setErrors({});}}>{item.label}</button>)}</div></fieldset>}
   <Field label={IDS.find(item=>item.id===idType).label} id="akp-pay-id" error={errors.value}>
    {idType==="mobile"?<PhoneInput id="akp-pay-id" value={value} onChange={setValue} error={errors.value}/>
    :<DigitsInput id="akp-pay-id" value={value} onChange={setValue} error={errors.value} max={idType==="civil"?12:15} placeholder={idType==="civil"?"12-digit Civil ID":"Contract number"}/>}
   </Field>
   <fieldset className="akp-fieldset"><legend>Amount (KD)</legend>
    <div className="akh-chips">{AMOUNTS[mode].map(item=><button type="button" key={item} aria-pressed={!custom&&amount===item} onClick={()=>{setAmount(item);setCustom("");}}>KD {item}</button>)}</div>
    <div className={`akh-field akp-gap ${errors.amount?"has-error":""}`}><span>KD</span><input aria-label="Other amount in KD" inputMode="decimal" placeholder="Other amount" value={custom} onChange={event=>setCustom(event.target.value.replace(/[^\d.]/g,"").slice(0,6))} aria-invalid={!!errors.amount}/></div>
    {errors.amount&&<p className="akh-error">{errors.amount}</p>}
   </fieldset>
   <button className="akh-btn akh-btn-coral akh-wide" type="submit">{COPY[mode].button}{total?` · KD ${total}`:""}<Arrow/></button>
   <p className="akh-secure"><Icon name="shield"/>You’ll complete payment securely on stc’s official channels.</p>
  </form>}
 </div>;
}

export default function QuickPay({nav,routes,faqs}){
 const [initial,setInitial]=useState("bill");
 useEffect(()=>{const tab=new URLSearchParams(location.search).get("tab");if(MODES.some(item=>item.id===tab))setInitial(tab);},[]);
 return <AkhShell nav={nav} routes={routes}>
  <PageHero crumb="Quick Pay" eyebrow="Quick Pay" title="Bill payment and recharge" lead="Pay a bill, recharge a prepaid line or restart a terminated line in seconds. No login needed." aside={<PayCard initial={initial}/>}>
   <ul className="akp-ticks">{["Pay for any stc number","Voice and internet recharge","Restart terminated lines"].map(item=><li key={item}><Icon name="check"/>{item}</li>)}</ul>
  </PageHero>
  <Steps eyebrow="Quick Pay" title="Done in three steps" items={[{title:"Enter the number",copy:"Use a mobile number, Civil ID or contract number."},{title:"Choose an amount",copy:"Pick a quick amount or type your own."},{title:"Pay securely",copy:"Complete payment on stc’s official payment page."}]}/>
  <section className="akh-section akp-ways" aria-labelledby="akp-ways-title"><div className="akh-shell">
   <header className="akh-head"><div><p className="akh-eyebrow">More ways to pay</p><h2 id="akp-ways-title">Pay or recharge your way</h2></div></header>
   <div className="akp-card-grid">
    <article className="akp-card"><span className="akp-card-icon"><Icon name="phone"/></span><h3>mystc app</h3><p>Pay bills, recharge and track your usage any time.</p><div className="akh-apps">{APPS.slice(0,2).map(([name,href,img])=><a key={name} href={href} target="_blank" rel="noopener noreferrer"><img src={img} alt={`Get mystc on ${name}`}/></a>)}</div></article>
    <article className="akp-card"><span className="akp-card-icon"><Icon name="topup"/></span><h3>Recharge code</h3><p>Have a recharge card? Dial the code from your stc line:</p><code className="akp-code">*500*recharge code#</code></article>
    <article className="akp-card"><span className="akp-card-icon"><Icon name="store"/></span><h3>stc stores</h3><p>Pay in person at any stc store across Kuwait.</p><a className="akh-link" href="/en/ak-find-us">Find a store<Arrow/></a></article>
   </div>
  </div></section>
  <FaqList items={faqs}/>
  <MoreServices current="pay"/>
  <HelpStrip/>
 </AkhShell>;
}

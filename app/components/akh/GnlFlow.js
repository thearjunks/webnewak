"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {Icon,Arrow,validMobile,validCivil,formatMobile,OFFICIAL} from "./AkhUI";

/* Get a new line — the complete journey, modelled on stc's mobile flow:
   line type → plan (with details + longer-plan upsell) → number & SIM → identity → contact → address → review → payment.
   This is a preview: nothing is reserved, verified, charged or sent. */

const AREAS={
 "Capital":["Kuwait City","Sharq","Qibla","Mirqab","Dasman","Bneid Al-Gar","Shuwaikh","Abdullah Al-Salem","Adailiya","Daiya","Dasma","Faiha","Kaifan","Khaldiya","Mansouriya","Nuzha","Qadsiya","Qortuba","Rawda","Shamiya","Surra","Yarmouk","Sulaibikhat","Doha","Granada"],
 "Hawalli":["Hawalli","Salmiya","Jabriya","Bayan","Mishref","Rumaithiya","Salwa","Shaab","Shuhada","Hittin","Salam","Zahra","Siddiq","Mubarak Al-Abdullah"],
 "Farwaniya":["Farwaniya","Khaitan","Jleeb Al-Shuyoukh","Abdullah Al-Mubarak","Andalous","Ardiya","Ashbeliya","Dhajeej","Omariya","Rabiya","Rai","Rehab","Riggae","Sabah Al-Nasser","Firdous"],
 "Ahmadi":["Ahmadi","Fahaheel","Mangaf","Abu Halifa","Fintas","Mahboula","Eqaila","Riqqa","Hadiya","Sabahiya","Ali Sabah Al-Salem","Sabah Al-Ahmad","Wafra","Khairan"],
 "Jahra":["Jahra","Saad Al-Abdullah","Qasr","Naeem","Oyoun","Taima","Waha","Jaber Al-Ahmad","Sulaibiya","Abdali"],
 "Mubarak Al-Kabeer":["Mubarak Al-Kabeer","Qurain","Adan","Qusour","Sabah Al-Salem","Messila","Abu Futaira","Fnaitees","Abu Al-Hasaniya"],
};
const GROUPS=[["Prepaid",["prepaid"]],["Postpaid",["internet","postpaid","youth"]],["Roaming",["travel"]]];
const LINE_LABEL={prepaid:["Mobile Plans","go"],internet:["Internet Plans","Full 5G"],postpaid:["Mobile Plans","Always On"],youth:["youth Plans","youth"],travel:["Traveler eSIM","Roaming bundles"]};
const DURATIONS=[[1,"1 Month",0],[3,"3 Months",15],[6,"6 Months",30],[12,"12 Months",40]];
const TIERS=["Purple","Gold","Silver","Bronze"];
const VERIFY=[
 {id:"mobileid",title:"Kuwait Mobile ID",copy:"verify your identity via the Kuwait Mobile ID app.",icon:"phone",primary:true},
 {id:"civil",title:"scan Kuwait Civil ID",copy:"for Kuwait citizens and residents",icon:"id"},
 {id:"gcc",title:"scan GCC ID",copy:"if you’re a GCC citizen",icon:"globe"},
 {id:"passport",title:"scan passport",copy:"if you’re a GCC resident/visitor",icon:"contact"},
 {id:"amniya",title:"scan Amniya ID",copy:"if you’re non Kuwaiti",icon:"id"},
];
const PAY=[["card","credit / debit","pay"],["knet","KNET","shield"],["gpay","Google Pay","phone"]];
const PROGRESS={option:0,number:0,verify:1,mobileid:1,scan:1,contact:1,address:1,review:2,payment:2};
const money=value=>Number(value).toLocaleString("en",{minimumFractionDigits:Number.isInteger(Number(value))?0:2,maximumFractionDigits:2});
const clean=value=>String(value||"").replace(/​/g,"").trim();
const benefitIcon=label=>/min|call/i.test(label)?"calls":/sms/i.test(label)?"sms":/valid|commit/i.test(label)?"clock":/renew|price/i.test(label)?"switch":/roam/i.test(label)?"globe":/social|entertain|tv|anghami/i.test(label)?"star":"data";

/* Deterministic sample numbers so server and client render the same list. */
function sampleNumbers(seed=7){
 let x=seed;const rnd=()=>((x=(x*48271)%2147483647)/2147483647);
 const d=()=>Math.floor(rnd()*10),pre=()=>["5","6","9"][Math.floor(rnd()*3)];
 const out=[];
 for(let i=0;i<14;i++)out.push({n:`${pre()}${Array.from({length:7},d).join("")}`,tier:"Purple"});
 for(let i=0;i<8;i++){const a=d(),b=d();out.push({n:`${pre()}${a}${a}${a}${b}${b}${b}${b}`.slice(0,8),tier:"Gold"});}
 for(let i=0;i<8;i++){const a=d(),b=d();out.push({n:`${pre()}${d()}${a}${b}${a}${b}${a}${b}`,tier:"Silver"});}
 for(let i=0;i<8;i++){const a=d();out.push({n:`${pre()}${d()}${d()}${d()}${d()}${a}${a}${a}`,tier:"Bronze"});}
 return out;
}

function useCountdown(seconds,active){
 const [left,setLeft]=useState(seconds);
 useEffect(()=>{if(!active)return;setLeft(seconds);const start=Date.now();const t=setInterval(()=>setLeft(Math.max(0,seconds-Math.floor((Date.now()-start)/1000))),1000);return()=>clearInterval(t);},[active,seconds]);
 return left;
}
const mmss=s=>`${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;

function Sheet({onClose,children,label}){
 useEffect(()=>{const k=e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();onClose();}};document.addEventListener("keydown",k,true);return()=>document.removeEventListener("keydown",k,true);},[onClose]);
 return <div className="gnl-sheet-wrap" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className="gnl-sheet" role="dialog" aria-label={label}><span className="gnl-grab" aria-hidden="true"/>{children}</div></div>;
}

function PlanCard({plan,line,onBuy,onDetails}){
 return <article className="gnl-card">
  <header>{plan.subtitle&&<small>{plan.subtitle}</small>}<strong>{plan.title}</strong>{plan.discount>0&&<i className="gnl-off">{plan.discount}% off</i>}</header>
  <ul>{(plan.benefits?.length?plan.benefits:[]).slice(0,4).map((b,i)=><li key={i}><Icon name={benefitIcon(b.label)}/><b>{clean(b.value)}</b><span>{b.label}</span></li>)}</ul>
  {plan.description&&<p className="gnl-desc">{plan.description}</p>}
  {plan.services?.length>0&&<div className="gnl-services">{plan.services.map(s=><img key={s.name} src={s.icon} alt={s.name} title={s.name}/>)}</div>}
  <footer>
   <div className="gnl-price">{plan.original>plan.price&&<s>KD {money(plan.original)}</s>}<span><small>KD</small>{money(plan.price)}</span>{line.id!=="prepaid"&&line.id!=="travel"&&<em>/month</em>}</div>
   <div className="gnl-card-actions"><button type="button" className="gnl-link" onClick={onDetails}>details</button><button type="button" className="gnl-outline" onClick={onBuy}>buy now</button></div>
  </footer>
 </article>;
}

export default function GnlFlow({lines,durations,initial,onExit,embedded=false}){
 const [screen,setScreen]=useState("type"),[lineId,setLineId]=useState(null),[months,setMonths]=useState(1),[travelFilter,setTravelFilter]=useState("All");
 const [plan,setPlan]=useState(null),[sheet,setSheet]=useState(null),[upsellPick,setUpsellPick]=useState(null);
 const numbers=useMemo(()=>sampleNumbers(),[]);
 const [number,setNumber]=useState(numbers[0].n),[tier,setTier]=useState("Purple"),[numQuery,setNumQuery]=useState(""),[sim,setSim]=useState("physical");
 const [verify,setVerify]=useState(null),[verified,setVerified]=useState(false);
 const [contact,setContact]=useState({mobile:"",email:""}),[address,setAddress]=useState({gov:"",area:"",block:"",street:"",avenue:"",building:"",floor:""});
 const [errors,setErrors]=useState({}),[payWith,setPayWith]=useState("knet"),[agree,setAgree]=useState(false),[summaryOpen,setSummaryOpen]=useState(false);
 const history=useRef([]),body=useRef(null);
 const line=lines.find(l=>l.id===lineId);
 const inOrder=screen in PROGRESS;
 const orderLeft=useCountdown(15*60,inOrder&&screen!=="done");
 const qrLeft=useCountdown(5*60,screen==="mobileid");

 const go=useCallback(next=>{history.current.push(screen);setScreen(next);setErrors({});setSheet(null);requestAnimationFrame(()=>body.current?.scrollTo({top:0}));},[screen]);
 const back=()=>{if(sheet){setSheet(null);return;}const prev=history.current.pop();if(prev)setScreen(prev);else onExit?.();};
 const restart=()=>{history.current=[];setScreen("type");setLineId(null);setPlan(null);setVerify(null);setVerified(false);setAgree(false);};

 useEffect(()=>{if(!initial)return;if(initial.sim)setSim(initial.sim);const l=lines.find(x=>x.id===initial.line);if(!l)return;setLineId(l.id);history.current=["type"];
  const p=initial.plan&&(l.id==="prepaid"?(durations?.[1]||[]).find(x=>x.sourceId===initial.plan||x.title===initial.plan):l.plans.find(x=>x.sourceId===initial.plan||x.id===initial.plan));
  if(p){setPlan(p);history.current=["type","plans"];setScreen("option");}else setScreen("plans");},[initial,lines,durations]);
 useEffect(()=>{if(line?.esimOnly)setSim("esim");},[line]);

 const planList=line?(line.id==="prepaid"&&durations?(durations[months]||[]):line.id==="travel"&&travelFilter!=="All"?line.plans.filter(p=>p.validity===travelFilter):line.plans):[];
 const longer=plan&&line?.id==="prepaid"&&plan.months===1&&durations?[3,6,12].map(m=>(durations[m]||[]).find(p=>p.title===plan.title)).filter(Boolean):[];
 const choose=p=>{setPlan(p);setSheet(null);const opts=line.id==="prepaid"&&p.months===1&&durations?[3,6,12].map(m=>(durations[m]||[]).find(x=>x.title===p.title)).filter(Boolean):[];if(opts.length){setUpsellPick(null);setSheet("upsell");}else go("option");};
 const isPrepaid=line&&(line.id==="prepaid"||line.id==="travel");
 const needsAddress=sim==="physical";
 const total=plan?plan.price:0;

 const validateContact=()=>{const e={};if(!validMobile(contact.mobile))e.mobile="Enter an 8-digit Kuwait mobile number.";if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email))e.email="Enter a valid email address.";setErrors(e);return !Object.keys(e).length;};
 const validateAddress=()=>{const e={};["gov","area","block","street","building"].forEach(k=>{if(!String(address[k]).trim())e[k]="Required";});setErrors(e);return !Object.keys(e).length;};

 const titles={type:"get a new number",plans:"get a new number",option:"get a new number",number:"number selection",verify:"verify identity",mobileid:"Kuwait Mobile ID",scan:"scan your ID",contact:"contact details",address:"address",review:"review order",payment:"payment",done:"order summary"};
 const filteredNumbers=numbers.filter(x=>x.tier===tier&&(!numQuery||x.n.includes(numQuery)));

 let content,footer=null;
 if(screen==="type"){
  content=<><h2 className="gnl-h">choose your line type</h2><p className="gnl-sub">what’s better for you?</p>
   {GROUPS.map(([group,ids])=>{const items=ids.map(id=>lines.find(l=>l.id===id)).filter(Boolean);return items.length?<section key={group} className="gnl-group"><h3>{group}</h3>
    {items.map(l=>{const [title,sub]=LINE_LABEL[l.id];const from=Math.min(...(l.id==="prepaid"&&durations?.[1]?durations[1]:l.plans).map(p=>Number(p.price)));return <button key={l.id} type="button" className={`gnl-row ${l.id==="travel"?"is-soft":""}`} onClick={()=>{setLineId(l.id);setMonths(1);setTravelFilter("All");go("plans");}}>
     <span className="gnl-row-icon"><Icon name={l.id==="travel"?"plane":l.id==="internet"?"data":"sim"}/></span><span><strong>{title}</strong><small>{sub} · from KD {money(from)}</small></span><Icon name="arrow"/></button>;})}
   </section>:null;})}</>;
 } else if(screen==="plans"){
  const travelTabs=line.id==="travel"?["All",...new Set(line.plans.map(p=>p.validity))]:[];
  content=<><h2 className="gnl-h">select your {line.id==="travel"?"roaming bundle":"base plan"}</h2><p className="gnl-sub">browse the available plans and choose the one that fits your needs.</p>
   {line.id==="prepaid"&&durations&&<div className="gnl-chips" role="tablist" aria-label="Plan duration">{DURATIONS.filter(([m])=>durations[m]?.length).map(([m,label,off])=><button key={m} role="tab" type="button" aria-selected={months===m} onClick={()=>setMonths(m)}>{label}{off>0&&<i>{off}% off</i>}</button>)}</div>}
   {travelTabs.length>0&&<div className="gnl-chips" role="tablist" aria-label="Bundle validity">{travelTabs.map(t=><button key={t} role="tab" type="button" aria-selected={travelFilter===t} onClick={()=>setTravelFilter(t)}>{t}</button>)}</div>}
   <div className="gnl-cards">{planList.map(p=><PlanCard key={p.id} plan={{...p,subtitle:p.subtitle||p.validity}} line={line} onBuy={()=>choose(p)} onDetails={()=>{setPlan(p);setSheet("details");}}/>)}</div></>;
 } else if(screen==="option"){
  content=<><h2 className="gnl-h is-small">select your option</h2>
   <div className="gnl-box is-active"><div className="gnl-box-head"><div><strong>get a new number</strong><small>your new number</small></div><button type="button" className="gnl-link is-coral" onClick={()=>go("number")}>change</button></div>
    <p className="gnl-number">{number}</p>
    <div className="gnl-radios" role="radiogroup" aria-label="SIM type">{[["physical","physical SIM"],["esim","eSIM"]].map(([id,label])=><label key={id} className={line.esimOnly&&id==="physical"?"is-disabled":""}><input type="radio" name="gnl-sim" checked={sim===id} disabled={line.esimOnly&&id==="physical"} onChange={()=>setSim(id)}/><span/>{label}</label>)}</div>
    {sim==="esim"&&<p className="gnl-note"><Icon name="esim"/>Make sure your phone supports eSIM before you continue.</p>}
   </div></>;
  footer=<button type="button" className="gnl-cta" onClick={()=>go("verify")}>continue</button>;
 } else if(screen==="number"){
  content=<><p className="gnl-label">your number</p><p className="gnl-number is-big">{number}</p>
   <label className="gnl-label" htmlFor="gnl-num-search">search for your desired number</label>
   <div className="gnl-search"><Icon name="search"/><input id="gnl-num-search" inputMode="numeric" value={numQuery} onChange={e=>setNumQuery(e.target.value.replace(/\D/g,"").slice(0,8))} placeholder="e.g. 777"/></div>
   <div className="gnl-chips" role="tablist" aria-label="Number category">{TIERS.map(t=><button key={t} role="tab" type="button" aria-selected={tier===t} onClick={()=>setTier(t)}>{t}</button>)}</div>
   <ul className="gnl-numbers" role="listbox" aria-label="Available numbers">{filteredNumbers.length?filteredNumbers.map(x=><li key={x.n} role="option" aria-selected={number===x.n} tabIndex={0} onClick={()=>setNumber(x.n)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setNumber(x.n);}}}>
    <Icon name="sim"/><span><strong>{x.n}</strong><small className={`is-${x.tier.toLowerCase()}`}>{x.tier}</small></span>{number===x.n?<Icon name="check" className="gnl-tick"/>:<b>{x.tier==="Purple"?"FREE":"special"}</b>}</li>):<li className="gnl-empty">No numbers match “{numQuery}”.</li>}</ul>
   <p className="gnl-note"><Icon name="help"/>Sample numbers for this preview. Special numbers are priced at checkout.</p></>;
  footer=<button type="button" className="gnl-cta" onClick={back}>continue</button>;
 } else if(screen==="verify"){
  content=<><h2 className="gnl-h is-small">verify your identity</h2><p className="gnl-sub">select a verification option below:</p>
   {VERIFY.filter(v=>v.primary).map(v=><button key={v.id} type="button" className={`gnl-verify is-primary ${verify===v.id?"is-selected":""}`} onClick={()=>{setVerify(v.id);go("mobileid");}}><span className="gnl-verify-icon"><Icon name={v.icon}/></span><span><strong>{v.title}</strong><small>{v.copy}</small></span></button>)}
   <p className="gnl-or"><span>or</span></p>
   <div className="gnl-list">{VERIFY.filter(v=>!v.primary).map(v=><button key={v.id} type="button" className="gnl-verify" onClick={()=>{setVerify(v.id);go("scan");}}><span className="gnl-verify-icon"><Icon name={v.icon}/></span><span><strong>{v.title}</strong><small>{v.copy}</small></span><Icon name="arrow"/></button>)}</div>
   {verified&&<p className="gnl-ok"><Icon name="check"/>Identity step completed with {VERIFY.find(v=>v.id===verify)?.title}.</p>}</>;
  footer=verified?<button type="button" className="gnl-cta" onClick={()=>go("contact")}>continue</button>:null;
 } else if(screen==="mobileid"){
  content=<><h2 className="gnl-h is-small">authenticate your Civil ID</h2><p className="gnl-sub is-muted">You need the Kuwait Mobile ID app. Please scan the code below.</p>
   <div className="gnl-qr"><svg viewBox="0 0 29 29" aria-label="Sample QR code (preview only)" role="img">{Array.from({length:29*29}).map((_,i)=>{const x=i%29,y=Math.floor(i/29);const finder=(a,b)=>x>=a&&x<a+7&&y>=b&&y<b+7&&(x===a||x===a+6||y===b||y===b+6||(x>=a+2&&x<=a+4&&y>=b+2&&y<=b+4));const inF=(a,b)=>x>=a&&x<a+8&&y>=b&&y<b+8;const on=finder(0,0)||finder(22,0)||finder(0,22)||(!inF(0,0)&&!inF(21,0)&&!inF(0,21)&&((x*7+y*13+x*y)%5<2));return on?<rect key={i} x={x} y={y} width="1" height="1"/>:null;})}</svg>
    <p>please scan this code using a device that has Kuwait Mobile ID installed to proceed.</p></div>
   <ol className="gnl-steps">{["open Kuwait Mobile ID app and login","select authenticate & sign tab","tap on scan QR button, then scan above QR code","approve the stc authentication request","after authentication, return to this device and continue the process"].map((s,i)=><li key={s}><b>{i+1}</b>{s}</li>)}</ol>
   <p className="gnl-timer">remaining time <b>{mmss(qrLeft)}</b></p>
   <p className="gnl-note"><Icon name="help"/>Preview only — this code isn’t linked to a real authentication request.</p></>;
  footer=qrLeft>0?<button type="button" className="gnl-cta" onClick={()=>{setVerified(true);history.current.pop();setScreen("contact");}}>I’ve approved it · continue</button>:<button type="button" className="gnl-cta" onClick={()=>{setScreen("verify");setTimeout(()=>{setScreen("mobileid");},0);}}>generate a new code</button>;
 } else if(screen==="scan"){
  const v=VERIFY.find(x=>x.id===verify);
  content=<><h2 className="gnl-h is-small">{v.title}</h2><p className="gnl-sub">{v.copy}</p>
   <div className="gnl-scan"><span><Icon name={v.icon}/></span><p>Place your document on a flat surface in good light. Make sure all four corners are visible and the text is clear.</p></div>
   <ul className="gnl-check">{["Use the original document, not a copy","Avoid glare and shadows","Keep the document inside the frame"].map(x=><li key={x}><Icon name="check"/>{x}</li>)}</ul>
   <p className="gnl-note"><Icon name="help"/>Document scanning isn’t active in this preview — no images are captured.</p></>;
  footer=<button type="button" className="gnl-cta" onClick={()=>{setVerified(true);history.current.pop();setScreen("contact");}}>continue</button>;
 } else if(screen==="contact"){
  content=<><h2 className="gnl-h">how do we contact you?</h2>
   <div className={`gnl-line-field ${errors.mobile?"has-error":""}`}><Icon name="phone"/><label className="akh-sr" htmlFor="gnl-mobile">mobile number</label><span>+965</span><input id="gnl-mobile" inputMode="numeric" autoComplete="tel-national" placeholder="mobile number *" value={contact.mobile} onChange={e=>setContact({...contact,mobile:e.target.value.replace(/\D/g,"").slice(0,8)})} aria-invalid={!!errors.mobile}/></div>
   {errors.mobile&&<p className="akh-error">{errors.mobile}</p>}
   <div className={`gnl-line-field ${errors.email?"has-error":""}`}><Icon name="contact"/><label className="akh-sr" htmlFor="gnl-email">email address</label><input id="gnl-email" type="email" autoComplete="email" placeholder="email address *" value={contact.email} onChange={e=>setContact({...contact,email:e.target.value.trim()})} aria-invalid={!!errors.email}/></div>
   {errors.email&&<p className="akh-error">{errors.email}</p>}</>;
  footer=<button type="button" className="gnl-cta" disabled={!contact.mobile||!contact.email} onClick={()=>validateContact()&&go(needsAddress?"address":"review")}>continue</button>;
 } else if(screen==="address"){
  const row=(key,label,req,input)=> <div className={`gnl-addr ${errors[key]?"has-error":""}`}><label htmlFor={`gnl-${key}`}>{label}{req&&<i>*</i>}</label>{input}</div>;
  const txt=(key,label,req,mode)=>row(key,label,req,<input id={`gnl-${key}`} inputMode={mode} value={address[key]} onChange={e=>{setAddress({...address,[key]:e.target.value});setErrors(({[key]:_,...rest})=>rest);}} placeholder={req?"required":"optional"}/>);
  content=<><h2 className="gnl-h is-small">confirm address details</h2><p className="gnl-sub">we will deliver your SIM here</p>
   <div className="gnl-addr-list">
    {row("gov","governorate",true,<select id="gnl-gov" value={address.gov} onChange={e=>{setAddress({...address,gov:e.target.value,area:""});setErrors(({gov:_,...rest})=>rest);}}><option value="">select</option>{Object.keys(AREAS).map(g=><option key={g}>{g}</option>)}</select>)}
    {row("area","city/area",true,<select id="gnl-area" value={address.area} disabled={!address.gov} onChange={e=>{setAddress({...address,area:e.target.value});setErrors(({area:_,...rest})=>rest);}}><option value="">{address.gov?"select":"choose governorate first"}</option>{(AREAS[address.gov]||[]).map(a=><option key={a}>{a}</option>)}</select>)}
    {txt("block","block",true,"numeric")}{txt("street","street",true)}{txt("avenue","avenue",false)}{txt("building","building",true)}{txt("floor","floor",false,"numeric")}
   </div>{Object.keys(errors).length>0&&<p className="akh-error" role="alert">Please fill in the required fields marked in red.</p>}</>;
  footer=<button type="button" className="gnl-cta" onClick={()=>validateAddress()&&go("review")}>continue</button>;
 } else if(screen==="review"){
  const section=(title,target,rows)=> <section className="gnl-review"><header><h3>{title}</h3><button type="button" className="gnl-link is-coral" onClick={()=>{setScreen(target);}}>edit</button></header><dl>{rows.filter(Boolean).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>;
  content=<><h2 className="gnl-h is-small">review your order</h2>
   {section("your plan","plans",[["plan",plan.title],["line type",`${LINE_LABEL[line.id][0]} · ${LINE_LABEL[line.id][1]}`],(plan.subtitle||plan.validity)&&["validity",plan.subtitle||plan.validity],...(plan.benefits||[]).filter(b=>!/validity|renew/i.test(b.label)).slice(0,3).map(b=>[b.label,clean(b.value)])])}
   {section("your number","option",[["number",number],["SIM type",sim==="esim"?"eSIM":"physical SIM"]])}
   {section("your details","contact",[["identity",VERIFY.find(v=>v.id===verify)?.title||"—"],["mobile",formatMobile(contact.mobile)],["email",contact.email]])}
   {needsAddress?section("delivery address","address",[["address",`${address.area}, ${address.gov}`],["block / street",`Block ${address.block}, ${address.street}${address.avenue?`, Avenue ${address.avenue}`:""}`],["building",`${address.building}${address.floor?`, floor ${address.floor}`:""}`]])
    :<section className="gnl-review"><header><h3>eSIM activation</h3></header><p className="gnl-sub">You’ll get your eSIM activation details after payment.</p></section>}
   <section className="gnl-total"><div><span>{plan.title}{plan.months>1?` · ${plan.months} months`:""}</span><b>KD {money(plan.original||plan.price)}</b></div>{plan.discount>0&&<div className="is-saving"><span>discount ({plan.discount}%)</span><b>− KD {money(plan.original-plan.price)}</b></div>}<div className="is-total"><span>amount to be paid</span><b>KD {money(total)}</b></div></section>
   <label className="gnl-agree"><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/><span>I agree to the <a href="/en/terms-and-conditions" target="_blank">terms and conditions of stc</a></span></label></>;
  footer=<button type="button" className="gnl-cta" disabled={!agree} onClick={()=>go("payment")}>proceed to payment</button>;
 } else if(screen==="payment"){
  content=<div className="gnl-pay">
   <section><h3>amount to be paid</h3><p className="gnl-amount"><small>KD</small>{money(total)}</p></section>
   <section><h3>pay for</h3><div className="gnl-payfor"><span><strong>{number}</strong><small>{isPrepaid?"PREPAID":"POSTPAID"}</small></span><b>KD {money(total)}</b></div></section>
   <section><h3>Pay With</h3><div className="gnl-methods" role="radiogroup" aria-label="Payment method">{PAY.map(([id,label,icon])=><label key={id} className={payWith===id?"is-selected":""}><input type="radio" name="gnl-pay" checked={payWith===id} onChange={()=>setPayWith(id)}/><span className="gnl-method-icon"><Icon name={icon}/></span>{label}</label>)}</div>
    <p className="gnl-terms">by paying you agree to our <a href="/en/terms-and-conditions" target="_blank">terms and conditions of stc</a></p></section>
  </div>;
  footer=<button type="button" className="gnl-cta" onClick={()=>go("done")}>confirm to pay KD {money(total)}</button>;
 } else if(screen==="done"){
  content=<div className="gnl-done"><span className="akh-pay-check"><Icon name="check"/></span><h2 className="gnl-h">your order is ready</h2>
   <p className="gnl-sub">You’ve completed every step of the new line journey.</p>
   <dl className="gnl-done-list"><div><dt>plan</dt><dd>{plan.title}</dd></div><div><dt>number</dt><dd>{number}</dd></div><div><dt>SIM</dt><dd>{sim==="esim"?"eSIM":"physical SIM · home delivery"}</dd></div><div><dt>pay with</dt><dd>{PAY.find(p=>p[0]===payWith)[1]}</dd></div><div className="is-total"><dt>total</dt><dd>KD {money(total)}</dd></div></dl>
   <p className="gnl-note is-warn"><Icon name="help"/>This is a preview: no payment was taken, no number was reserved and no order was sent. To get your line, complete the order on stc.com.kw.</p>
   <a className="akh-btn akh-btn-coral akh-wide" href={`${OFFICIAL}/en/gnl`} target="_blank" rel="noopener noreferrer">Complete on stc.com.kw<Arrow/></a>
   <button type="button" className="akh-btn akh-btn-outline akh-wide" onClick={restart}>Start a new order</button>
  </div>;
 }

 return <div className={`gnl ${embedded?"is-embedded":""}`}>
  <header className="gnl-top">
   <button type="button" className="gnl-back" onClick={back} aria-label={screen==="type"&&!history.current.length?"Close":"Back"}><Icon name="left"/></button>
   {inOrder&&screen!=="number"&&screen!=="mobileid"&&screen!=="scan"?<ol className="gnl-progress" aria-label="Order progress">{["your plan","your details","confirm"].map((p,i)=><li key={p} className={i<=PROGRESS[screen]?"is-on":""} aria-current={i===PROGRESS[screen]?"step":undefined}>{p}</li>)}</ol>:<h2 className="gnl-title">{titles[screen]}</h2>}
  </header>
  <div className="gnl-body" ref={body}>{content}</div>
  {inOrder&&<div className={`gnl-summary ${summaryOpen?"is-open":""}`}>
   <button type="button" onClick={()=>setSummaryOpen(!summaryOpen)} aria-expanded={summaryOpen}><span><strong>order summary</strong><small>remaining time</small></span><span className={`gnl-clock ${orderLeft<120?"is-low":""}`}><Icon name="clock"/>{Math.floor(orderLeft/60)}m {String(orderLeft%60).padStart(2,"0")}s</span><Icon name="chev"/></button>
   {summaryOpen&&plan&&<dl><div><dt>{plan.title}</dt><dd>KD {money(plan.price)}</dd></div><div><dt>number</dt><dd>{number}</dd></div><div><dt>SIM</dt><dd>{sim==="esim"?"eSIM":"physical SIM"}</dd></div></dl>}
  </div>}
  {inOrder&&orderLeft===0?<div className="gnl-expired" role="alert"><Icon name="clock"/><strong>Your session has expired</strong><p>Your number is no longer held. Start again to choose a new one.</p><button type="button" className="gnl-cta" onClick={restart}>start again</button></div>:footer&&<div className="gnl-foot">{footer}</div>}

  {sheet==="details"&&plan&&<Sheet onClose={()=>setSheet(null)} label={`${plan.title} details`}>
   <button type="button" className="gnl-sheet-x" onClick={()=>setSheet(null)} aria-label="Close"><Icon name="close"/></button>
   <h3>{plan.title}</h3><p className="gnl-sub is-muted">{line.id==="prepaid"?"prepaid • 5G":line.id==="travel"?`roaming • ${plan.validity}`:`postpaid • ${LINE_LABEL[line.id][1]}`}</p>
   <dl className="gnl-details">{(plan.details||plan.benefits||[]).map((b,i)=><div key={i}><dt>{b.label}</dt><dd>{clean(b.value)}</dd></div>)}{plan.description&&<div><dt>includes</dt><dd>{plan.description}</dd></div>}{plan.services?.length>0&&<div><dt>free services</dt><dd className="gnl-services">{plan.services.map(s=><img key={s.name} src={s.icon} alt={s.name}/>)}</dd></div>}</dl>
   <div className="gnl-details-total"><span>{plan.title}</span><b>KD {money(plan.price)}{line.id==="prepaid"||line.id==="travel"?"":"/month"}</b></div>
   <button type="button" className="gnl-cta" onClick={()=>choose(plan)}>continue</button>
  </Sheet>}
  {sheet==="upsell"&&plan&&<Sheet onClose={()=>{setSheet(null);go("option");}} label="Save more with a longer plan">
   <h3>save more with a longer plan</h3><p className="gnl-sub is-muted">upgrade to a multi-month bundle and enjoy even bigger savings</p>
   <div className="gnl-upsell" role="radiogroup" aria-label="Longer plans">{longer.map(p=><label key={p.id} className={upsellPick===p.id?"is-selected":""}><input type="radio" name="gnl-upsell" checked={upsellPick===p.id} onChange={()=>setUpsellPick(p.id)}/>
    <span><strong>{p.months}-months plan</strong><span><s>KD {money(p.original)}</s> <b>KD {money(p.price)}</b></span><small>equal to KD {money(p.price/p.months)}/month</small></span>
    <em><i>save {p.discount}%</i><i>KD {money(p.original-p.price)}</i></em></label>)}</div>
   <button type="button" className="gnl-link is-coral gnl-nothanks" onClick={()=>{setSheet(null);go("option");}}>no thanks</button>
   <button type="button" className="gnl-cta" disabled={!upsellPick} onClick={()=>{setPlan(longer.find(p=>p.id===upsellPick));setMonths(longer.find(p=>p.id===upsellPick).months);go("option");}}>continue</button>
  </Sheet>}
 </div>;
}

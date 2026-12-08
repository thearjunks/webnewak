"use client";

import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {Icon,Arrow,validMobile,formatMobile,OFFICIAL} from "./AkhUI";
import {saveOrder} from "./TrackOrder";

/* "Get a new line" studio — a full-screen, five-stage journey with a live preview of the line being built.
   Uses the captured stc catalogue (plans, durations, discounts, stores). Preview only: nothing is reserved, verified,
   charged or sent. Only non-personal choices (line, plan, number, SIM) are remembered on this device. */

const STAGES=[["start","Your line"],["plan","Plan"],["number","Number & SIM"],["details","Your details"],["pay","Review & pay"]];
const LINES={
 prepaid:{label:"Prepaid",brand:"go",icon:"sim",tone:"purple",pitch:"No commitment. Recharge when you need."},
 postpaid:{label:"Postpaid",brand:"Always ON",icon:"calls",tone:"coral",pitch:"More minutes and data, one monthly bill."},
 internet:{label:"5G Internet",brand:"FULL 5G",icon:"data",tone:"night",pitch:"Data-only plans for your router or tablet."},
 youth:{label:"youth",brand:"youth plans",icon:"star",tone:"sun",pitch:"Extra social data for young customers."},
 travel:{label:"Traveller eSIM",brand:"Roaming bundles",icon:"plane",tone:"teal",pitch:"A prepaid data eSIM for your trip."},
};
const DURATIONS=[[1,"1 month",0],[3,"3 months",15],[6,"6 months",30],[12,"12 months",40]];
const USE=[["phone","Calls & data","calls"],["data","Data only","data"],["travel","Travelling","plane"]];
const NEED=[["light","Light","Social & messaging",50],["regular","Regular","Streaming most days",200],["heavy","Heavy","Gaming, video, hotspot",500],["max","Unlimited","Never think about it",Infinity]];
const PAY_TYPE=[["prepaid","Prepaid","No commitment"],["postpaid","Postpaid","Monthly bill"]];
const TIERS=[["Purple","Standard numbers","Free"],["Gold","Repeating digits","Special"],["Silver","Alternating pairs","Special"],["Bronze","Triple ending","Special"]];
const SIMS=[["esim","eSIM","Activate instantly on an eSIM phone","esim"],["delivery","Home delivery","Physical SIM delivered to you","home"],["pickup","Store pickup","Collect from an stc store","store"]];
const IDS=[["mobileid","Kuwait Mobile ID","Fastest — approve in the app","phone"],["civil","Kuwait Civil ID","Scan your card","id"],["gcc","GCC ID","For GCC citizens","globe"],["passport","Passport","For GCC residents and visitors","contact"]];
export const PAYS=[["knet","KNET","/cdn/images/Knet_859551b8f5.svg"],["card","Credit / debit card","/cdn/images/dc_CC_Card_2d42bd1282.png"],["gpay","Google Pay","/cdn/images/Google_Pay_bafbeb2160.svg"]];
export const AREAS={"Capital":["Kuwait City","Sharq","Qibla","Dasman","Shuwaikh","Abdullah Al-Salem","Adailiya","Daiya","Dasma","Faiha","Kaifan","Khaldiya","Mansouriya","Nuzha","Qadsiya","Qortuba","Rawda","Shamiya","Surra","Yarmouk","Sulaibikhat"],"Hawalli":["Hawalli","Salmiya","Jabriya","Bayan","Mishref","Rumaithiya","Salwa","Shaab","Shuhada","Hittin","Salam","Zahra","Siddiq"],"Farwaniya":["Farwaniya","Khaitan","Jleeb Al-Shuyoukh","Abdullah Al-Mubarak","Andalous","Ardiya","Ashbeliya","Dhajeej","Omariya","Rabiya","Rai","Rehab","Riggae","Sabah Al-Nasser"],"Ahmadi":["Ahmadi","Fahaheel","Mangaf","Abu Halifa","Fintas","Mahboula","Eqaila","Riqqa","Hadiya","Sabahiya","Ali Sabah Al-Salem","Sabah Al-Ahmad","Wafra","Khairan"],"Jahra":["Jahra","Saad Al-Abdullah","Qasr","Naeem","Oyoun","Taima","Waha","Jaber Al-Ahmad","Sulaibiya"],"Mubarak Al-Kabeer":["Mubarak Al-Kabeer","Qurain","Adan","Qusour","Sabah Al-Salem","Messila","Abu Futaira","Fnaitees"]};
const DRAFT="akh-gnl-draft-v2";

const money=v=>Number(v).toLocaleString("en",{minimumFractionDigits:Number.isInteger(Number(v))?0:2,maximumFractionDigits:2});
const clean=v=>String(v||"").replace(/​/g,"").trim();
const gb=text=>{const s=String(text||"");if(/unlimited/i.test(s))return Infinity;const tb=s.match(/(\d+(?:\.\d+)?)\s*TB/i);if(tb)return Number(tb[1])*1000;const g=s.match(/(\d+(?:\.\d+)?)\s*GB/i);return g?Number(g[1]):0;};
const dataOf=plan=>{const b=(plan.benefits||[]).find(x=>/internet/i.test(x.label));if(b)return gb(b.value);return gb(plan.description||plan.title);};
const dataText=plan=>{const v=dataOf(plan);return v===Infinity?"Unlimited":v>=1000?`${v/1000} TB`:v?`${v} GB`:"";};
const mins=plan=>clean((plan.benefits||[]).find(x=>/min/i.test(x.label))?.value);
const iconFor=label=>/min|call/i.test(label)?"calls":/sms/i.test(label)?"sms":/valid|commit/i.test(label)?"clock":/renew|price/i.test(label)?"switch":/roam/i.test(label)?"globe":/social|entertain|tv|anghami/i.test(label)?"star":"data";
const store=(key,value)=>{try{value==null?localStorage.removeItem(key):localStorage.setItem(key,JSON.stringify(value));}catch{}};
const restore=key=>{try{return JSON.parse(localStorage.getItem(key)||"null");}catch{return null;}};

function numbersFor(seed){
 let x=seed*7919+13;const r=()=>((x=(x*48271)%2147483647)/2147483647),d=()=>Math.floor(r()*10),p=()=>["5","6","9"][Math.floor(r()*3)];
 const out=[];
 for(let i=0;i<12;i++)out.push({n:`${p()}${Array.from({length:7},d).join("")}`,tier:"Purple"});
 for(let i=0;i<8;i++){const a=d(),b=d();out.push({n:`${p()}${a}${a}${a}${b}${b}${b}${b}`,tier:"Gold"});}
 for(let i=0;i<8;i++){const a=d(),b=d();out.push({n:`${p()}${d()}${a}${b}${a}${b}${a}${b}`,tier:"Silver"});}
 for(let i=0;i<8;i++){const a=d();out.push({n:`${p()}${d()}${d()}${d()}${d()}${a}${a}${a}`,tier:"Bronze"});}
 return out;
}
const pretty=n=>String(n).replace(/(\d{4})(\d{4})/,"$1 $2");

function useHold(active){
 const [left,setLeft]=useState(900);
 useEffect(()=>{if(!active){setLeft(900);return;}const start=Date.now();const t=setInterval(()=>setLeft(Math.max(0,900-Math.floor((Date.now()-start)/1000))),1000);return()=>clearInterval(t);},[active]);
 return left;
}

/* The live card that builds up as the visitor chooses. */
function LineCard({line,plan,number,sim,stage,hold,total,perMonth}){
 const meta=line?LINES[line.id]:null;
 return <div className={`gs-card tone-${meta?.tone||"purple"}`}>
  <div className="gs-card-top"><img src="/icons/stc-logo-purple.svg" alt="stc"/><span>{meta?meta.label:"New line"}</span></div>
  <div className="gs-chip" aria-hidden="true"><i/><i/><i/><i/></div>
  <p className="gs-card-number">{number?pretty(number):"•••• ••••"}</p>
  <div className="gs-card-rows">
   <div><small>Plan</small><strong>{plan?plan.title:"—"}</strong></div>
   <div><small>SIM</small><strong>{sim?SIMS.find(s=>s[0]===sim)[1]:"—"}</strong></div>
  </div>
  <div className="gs-card-foot">
   {plan?<span className="gs-card-price"><small>KD</small>{money(total)}{perMonth?<em>/ month</em>:plan.months>1?<em>for {plan.months} months</em>:null}</span>:<span className="gs-card-hint">Your line builds here as you choose</span>}
   {hold!=null&&<span className={`gs-hold ${hold<120?"is-low":""}`}><Icon name="clock"/>held {Math.floor(hold/60)}:{String(hold%60).padStart(2,"0")}</span>}
  </div>
  <ol className="gs-card-steps" aria-label="Progress">{STAGES.map(([id],i)=><li key={id} className={i<stage?"is-done":i===stage?"is-on":""}/>)}</ol>
 </div>;
}

export default function GnlStudio({lines,durations,stores=[],initial,onExit,onTrack}){
 const [stage,setStage]=useState(0);
 const [lineId,setLineId]=useState(null),[months,setMonths]=useState(1),[planId,setPlanId]=useState(null),[open,setOpen]=useState(null),[compare,setCompare]=useState([]),[showCompare,setShowCompare]=useState(false);
 const [mode,setMode]=useState("pick"),[quiz,setQuiz]=useState({use:null,need:null,pay:null});
 const [seed,setSeed]=useState(1),[tier,setTier]=useState("Purple"),[q,setQ]=useState(""),[qMode,setQMode]=useState("any"),[number,setNumber]=useState(null);
 const [sim,setSim]=useState(null),[pickGov,setPickGov]=useState(""),[pickStore,setPickStore]=useState("");
 const [idType,setIdType]=useState(null),[verified,setVerified]=useState(false);
 const [contact,setContact]=useState({mobile:"",email:""}),[addr,setAddr]=useState({gov:"",area:"",block:"",street:"",avenue:"",building:"",floor:"",notes:""});
 const [payWith,setPayWith]=useState("knet"),[agree,setAgree]=useState(false),[done,setDone]=useState(false),[errors,setErrors]=useState({}),[draft,setDraft]=useState(null),[sheet,setSheet]=useState(false),[orderRef,setOrderRef]=useState(null);
 const main=useRef(null);
 const line=lines.find(l=>l.id===lineId);
 const planPool=line?(line.id==="prepaid"&&durations?.[months]?durations[months]:line.plans):[];
 const allPlans=useMemo(()=>[...lines.flatMap(l=>l.plans),...Object.values(durations||{}).flat()],[lines,durations]);
 const plan=allPlans.find(p=>p.id===planId)||null;
 const numbers=useMemo(()=>numbersFor(seed),[seed]);
 const hold=useHold(!!number&&!done);
 const perMonth=line&&!["prepaid","travel"].includes(line.id);
 const total=plan?plan.price:0;
 const storeList=stores.filter(s=>s.type==="store"&&(!pickGov||s.governorate===pickGov));

 // Start from a Subscribe button or a saved draft.
 useEffect(()=>{
  if(initial?.line){const l=lines.find(x=>x.id===initial.line);if(!l)return;setLineId(l.id);if(initial.sim==="esim")setSim("esim");
   const p=initial.plan&&[...(l.id==="prepaid"?durations?.[1]||[]:[]),...l.plans].find(x=>x.sourceId===initial.plan||x.id===initial.plan);
   if(p){setPlanId(p.id);setStage(2);}else setStage(1);return;}
  const saved=restore(DRAFT);if(saved?.lineId)setDraft(saved);
 },[initial,lines,durations]);
 useEffect(()=>{if(!done&&lineId)store(DRAFT,{lineId,planId,months,number,sim,stage,at:Date.now()});},[lineId,planId,months,number,sim,stage,done]);
 useEffect(()=>{if(line?.esimOnly)setSim("esim");},[line]);
 useEffect(()=>{main.current?.scrollTo({top:0,behavior:"smooth"});setErrors({});setSheet(false);},[stage]);
 useEffect(()=>{if(!showCompare&&!sheet)return;const k=e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();setShowCompare(false);setSheet(false);}};document.addEventListener("keydown",k,true);return()=>document.removeEventListener("keydown",k,true);},[showCompare,sheet]);

 const go=next=>setStage(next);
 const unerr=key=>setErrors(e=>{if(!e[key])return e;const {[key]:_,...rest}=e;return rest;});
 const resume=()=>{setLineId(draft.lineId);setMonths(draft.months||1);setPlanId(draft.planId);setNumber(draft.number);setSim(draft.sim);setStage(Math.min(draft.stage||1,2));setDraft(null);};
 const startOver=()=>{store(DRAFT,null);setDraft(null);setStage(0);setLineId(null);setPlanId(null);setNumber(null);setSim(null);setIdType(null);setVerified(false);setAgree(false);setDone(false);setCompare([]);};

 /* Plan matcher: picks the cheapest plan that covers the data need, from the captured catalogue. */
 const match=useMemo(()=>{
  if(!quiz.use||(!quiz.need&&quiz.use!=="travel")||(quiz.use==="phone"&&!quiz.pay))return null;
  const id=quiz.use==="travel"?"travel":quiz.use==="data"?"internet":quiz.pay==="prepaid"?"prepaid":"postpaid";
  const l=lines.find(x=>x.id===id);if(!l)return null;
  const pool=id==="prepaid"&&durations?.[1]?durations[1]:l.plans;
  if(id==="travel")return {line:l,plan:[...pool].sort((a,b)=>a.price-b.price)[0]};
  const need=NEED.find(n=>n[0]===quiz.need)[3];
  const fits=pool.filter(p=>dataOf(p)>=need).sort((a,b)=>a.price-b.price);
  return {line:l,plan:fits[0]||[...pool].sort((a,b)=>dataOf(b)-dataOf(a))[0]};
 },[quiz,lines,durations]);

 const choosePlan=p=>{setPlanId(p.id);setOpen(null);};
 const filteredNumbers=numbers.filter(x=>x.tier===tier&&(!q||(qMode==="start"?x.n.startsWith(q):qMode==="end"?x.n.endsWith(q):x.n.includes(q))));
 const toggleCompare=p=>setCompare(c=>c.includes(p.id)?c.filter(x=>x!==p.id):c.length>=3?c:[...c,p.id]);

 const validDetails=()=>{
  const e={};
  if(!verified)e.id="Choose a way to verify your identity.";
  if(!validMobile(contact.mobile))e.mobile="Enter an 8-digit Kuwait mobile number.";
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email))e.email="Enter a valid email address.";
  if(sim==="delivery")["gov","area","block","street","building"].forEach(k=>{if(!String(addr[k]).trim())e[k]="Required";});
  if(sim==="pickup"&&!pickStore)e.store="Choose a store.";
  setErrors(e);return !Object.keys(e).length;
 };
 const canNext=[!!plan||false,!!plan,!!number&&!!sim,true,agree][stage];
 const next=()=>{
  if(stage===0){go(plan?2:1);return;}
  if(stage===3){if(validDetails())go(4);return;}
  if(stage===4){
   const ref=`PRV-${String(Math.floor(100000+Math.random()*900000))}`;const st=stores.find(s=>s.id===pickStore);
   saveOrder({ref,placedAt:Date.now(),plan:`${plan.title}${plan.months>1?` · ${plan.months} months`:""}`,line:LINES[line.id].label,number:pretty(number),sim,where:sim==="pickup"?st?.place||"":sim==="delivery"?`${addr.area}, ${addr.gov}`:"",total,mobile:contact.mobile});
   setOrderRef(ref);setDone(true);store(DRAFT,null);return;}
  go(stage+1);
 };
 const nextLabel=["Continue","Choose number & SIM","Continue to your details","Review order",`Pay KD ${money(total)}`][stage];

 /* ---------- Stage views ---------- */
 const Start=<div className="gs-stage">
  <header className="gs-head"><p className="gs-kicker">Step 1 of 5</p><h2>What kind of line do you need?</h2><p>Pick a line type, or answer three quick questions and we’ll match a plan for you.</p></header>
  {draft&&<div className="gs-resume" role="status"><Icon name="clock"/><span><strong>Pick up where you left off?</strong><small>{LINES[draft.lineId]?.label}{draft.number?` · ${pretty(draft.number)}`:""}</small></span><button type="button" className="akh-btn akh-btn-coral" onClick={resume}>Resume</button><button type="button" className="gs-text" onClick={()=>{store(DRAFT,null);setDraft(null);}}>Dismiss</button></div>}
  <div className="gs-mode" role="tablist" aria-label="How to start">{[["pick","I know what I want"],["quiz","Help me choose"]].map(([id,label])=><button key={id} role="tab" type="button" aria-selected={mode===id} onClick={()=>setMode(id)}>{id==="quiz"&&<Icon name="star"/>}{label}</button>)}</div>
  {mode==="pick"?<div className="gs-types">{lines.map(l=>{const m=LINES[l.id],pool=l.id==="prepaid"&&durations?.[1]?durations[1]:l.plans,from=Math.min(...pool.map(p=>Number(p.price)));return <button key={l.id} type="button" className={`gs-type tone-${m.tone}`} aria-pressed={lineId===l.id} onClick={()=>{setLineId(l.id);setPlanId(null);setMonths(1);setCompare([]);go(1);}}>
   <span className="gs-type-icon"><Icon name={m.icon}/></span><strong>{m.label}</strong><small>{m.brand}</small><p>{m.pitch}</p><b>from <em>KD {money(from)}</em><Arrow/></b></button>;})}</div>
  :<div className="gs-quiz">
   <fieldset><legend><span>1</span>What’s the line for?</legend><div className="gs-options">{USE.map(([id,label,icon])=><button key={id} type="button" aria-pressed={quiz.use===id} onClick={()=>setQuiz({use:id,need:null,pay:null})}><Icon name={icon}/>{label}</button>)}</div></fieldset>
   {quiz.use&&quiz.use!=="travel"&&<fieldset><legend><span>2</span>How much data do you use?</legend><div className="gs-options is-four">{NEED.map(([id,label,hint])=><button key={id} type="button" aria-pressed={quiz.need===id} onClick={()=>setQuiz({...quiz,need:id})}><strong>{label}</strong><small>{hint}</small></button>)}</div></fieldset>}
   {quiz.use==="phone"&&quiz.need&&<fieldset><legend><span>3</span>How would you like to pay?</legend><div className="gs-options">{PAY_TYPE.map(([id,label,hint])=><button key={id} type="button" aria-pressed={quiz.pay===id} onClick={()=>setQuiz({...quiz,pay:id})}><strong>{label}</strong><small>{hint}</small></button>)}</div></fieldset>}
   <div className="gs-match" aria-live="polite">{match?.plan?<>
    <span className="gs-match-badge"><Icon name="star"/>Your best match</span>
    <div className="gs-match-body"><div><small>{LINES[match.line.id].label}</small><h3>{match.plan.title}</h3><p>{[dataText(match.plan)&&`${dataText(match.plan)} data`,mins(match.plan)&&`${mins(match.plan)} local mins`,match.plan.validity].filter(Boolean).join(" · ")||match.plan.description}</p></div>
     <span className="gs-match-price"><small>KD</small>{money(match.plan.price)}</span></div>
    <div className="gs-match-actions"><button type="button" className="akh-btn akh-btn-coral" onClick={()=>{setLineId(match.line.id);setMonths(match.plan.months||1);setPlanId(match.plan.id);go(2);}}>Choose this plan<Arrow/></button><button type="button" className="akh-btn akh-btn-outline" onClick={()=>{setLineId(match.line.id);setMonths(1);setPlanId(match.plan.id);go(1);}}>See similar plans</button></div>
   </>:<p className="gs-muted">Answer the questions to see your match.</p>}</div>
  </div>}
 </div>;

 const PlanStage=line&&<div className="gs-stage">
  <header className="gs-head"><p className="gs-kicker">Step 2 of 5 · {LINES[line.id].label}</p><h2>Choose your plan</h2><p>{line.id==="prepaid"?"Pay for longer and save up to 40%. Prices are per plan; the monthly equivalent is shown under each.":line.id==="travel"?"Pick a bundle for the length of your trip.":"All prices are per month."}</p></header>
  <div className="gs-plan-tools">
   {line.id==="prepaid"&&durations&&<div className="gs-seg" role="tablist" aria-label="Plan length">{DURATIONS.filter(([m])=>durations[m]?.length).map(([m,label,off])=><button key={m} role="tab" type="button" aria-selected={months===m} onClick={()=>{setMonths(m);setPlanId(null);}}>{label}{off>0&&<i>−{off}%</i>}</button>)}</div>}
   <button type="button" className="gs-text" onClick={()=>{setLineId(null);go(0);}}><Icon name="switch"/>Change line type</button>
  </div>
  <div className="gs-plans" role="radiogroup" aria-label="Plans">{planPool.map(p=>{const selected=planId===p.id,popular=/popular/i.test(p.badge||""),data=dataText(p);return <article key={p.id} className={`gs-plan ${selected?"is-selected":""} ${popular?"is-popular":""}`}>
   {popular&&<span className="gs-ribbon">Most popular</span>}
   <button type="button" className="gs-plan-main" role="radio" aria-checked={selected} onClick={()=>choosePlan(p)}>
    <span className="gs-radio" aria-hidden="true"/>
    <span className="gs-plan-name"><strong>{p.title}</strong><small>{p.subtitle||p.validity||(perMonth?"Monthly plan":"")}</small></span>
    {data&&<span className="gs-data"><b>{data}</b><small>data</small></span>}
    <span className="gs-plan-price">{p.original>p.price&&<s>KD {money(p.original)}</s>}<span><small>KD</small>{money(p.price)}</span>{p.months>1?<em>KD {money(p.price/p.months)}/mo</em>:perMonth?<em>/ month</em>:null}</span>
   </button>
   <div className="gs-plan-meta">
    {p.discount>0&&<span className="gs-save">Save KD {money(p.original-p.price)}</span>}
    {(p.benefits||[]).filter(b=>!/internet|renew|validity/i.test(b.label)).slice(0,3).map((b,i)=><span key={i} className="gs-pill"><Icon name={iconFor(b.label)}/>{clean(b.value)} {b.label}</span>)}
    {p.description&&<span className="gs-pill">{p.description}</span>}
    <span className="gs-plan-links"><button type="button" className="gs-text" aria-expanded={open===p.id} onClick={()=>setOpen(open===p.id?null:p.id)}>{open===p.id?"Hide details":"Details"}</button><label className="gs-cmp"><input type="checkbox" checked={compare.includes(p.id)} disabled={!compare.includes(p.id)&&compare.length>=3} onChange={()=>toggleCompare(p)}/>Compare</label></span>
   </div>
   {open===p.id&&<dl className="gs-details">{(p.details||p.benefits||[]).map((b,i)=><div key={i}><dt>{b.label}</dt><dd>{clean(b.value)}</dd></div>)}{p.services?.length>0&&<div><dt>free services</dt><dd className="gs-services">{p.services.map(s=><img key={s.name} src={s.icon} alt={s.name} title={s.name}/>)}</dd></div>}</dl>}
  </article>;})}</div>
  {compare.length>0&&<div className="gs-compare-bar"><span>{compare.length} selected to compare</span><button type="button" className="akh-btn akh-btn-outline" disabled={compare.length<2} onClick={()=>setShowCompare(true)}>Compare {compare.length}</button><button type="button" className="gs-text" onClick={()=>setCompare([])}>Clear</button></div>}
  {showCompare&&<div className="gs-overlay" onMouseDown={e=>e.target===e.currentTarget&&setShowCompare(false)}><div className="gs-dialog" role="dialog" aria-label="Compare plans"><button type="button" className="gs-x" onClick={()=>setShowCompare(false)} aria-label="Close"><Icon name="close"/></button><h3>Compare plans</h3>
   <div className="gs-table"><table><thead><tr><th/>{compare.map(id=>{const p=allPlans.find(x=>x.id===id);return <th key={id}>{p.title}<strong>KD {money(p.price)}</strong></th>;})}</tr></thead>
    <tbody>{[...new Set(compare.flatMap(id=>(allPlans.find(x=>x.id===id).details||allPlans.find(x=>x.id===id).benefits||[]).map(b=>b.label.toLowerCase())))].map(label=><tr key={label}><th>{label}</th>{compare.map(id=>{const b=(allPlans.find(x=>x.id===id).details||allPlans.find(x=>x.id===id).benefits||[]).find(x=>x.label.toLowerCase()===label);return <td key={id}>{b?clean(b.value):"—"}</td>;})}</tr>)}</tbody>
    <tfoot><tr><td/>{compare.map(id=><td key={id}><button type="button" className="akh-btn akh-btn-coral" onClick={()=>{setPlanId(id);setShowCompare(false);}}>Choose</button></td>)}</tr></tfoot></table></div></div></div>}
 </div>;

 const NumberStage=<div className="gs-stage">
  <header className="gs-head"><p className="gs-kicker">Step 3 of 5</p><h2>Pick your number and SIM</h2><p>Choose a number you’ll remember, then how you’d like to get your SIM.</p></header>
  <section className="gs-panel">
   <div className="gs-panel-head"><h3>Your number</h3><button type="button" className="gs-text" onClick={()=>setSeed(seed+1)}><Icon name="switch"/>Show me more</button></div>
   <div className="gs-tiers" role="tablist" aria-label="Number type">{TIERS.map(([id,hint,price])=><button key={id} role="tab" type="button" aria-selected={tier===id} className={`tier-${id.toLowerCase()}`} onClick={()=>setTier(id)}><strong>{id}</strong><small>{hint}</small><em>{price}</em></button>)}</div>
   <div className="gs-numsearch"><div className="akh-field"><Icon name="search"/><input inputMode="numeric" aria-label="Search numbers" placeholder="Favourite digits, e.g. 777" value={q} onChange={e=>setQ(e.target.value.replace(/\D/g,"").slice(0,8))}/></div>
    <div className="akh-budget" role="group" aria-label="Search position">{[["any","Anywhere"],["start","Starts with"],["end","Ends with"]].map(([id,l])=><button key={id} type="button" aria-pressed={qMode===id} onClick={()=>setQMode(id)}>{l}</button>)}</div></div>
   <div className="gs-numbers" role="radiogroup" aria-label="Available numbers">{filteredNumbers.length?filteredNumbers.map(x=><button key={x.n} type="button" role="radio" aria-checked={number===x.n} className={`tier-${x.tier.toLowerCase()}`} onClick={()=>setNumber(x.n)}><strong>{pretty(x.n)}</strong><small>{x.tier==="Purple"?"Free":"Special"}</small>{number===x.n&&<Icon name="check"/>}</button>):<p className="gs-muted">No numbers match. Try other digits or “Show me more”.</p>}</div>
   <p className="gs-note"><Icon name="help"/>Sample numbers for this preview. Special numbers are priced at checkout on stc.com.kw.</p>
  </section>
  <section className="gs-panel">
   <div className="gs-panel-head"><h3>How would you like your SIM?</h3></div>
   <div className="gs-sims">{SIMS.map(([id,label,hint,icon])=>{const off=line?.esimOnly&&id!=="esim";return <button key={id} type="button" aria-pressed={sim===id} disabled={off} onClick={()=>setSim(id)}><span><Icon name={icon}/></span><strong>{label}</strong><small>{off?"Not available for this line":hint}</small></button>;})}</div>
   {sim==="esim"&&<p className="gs-note"><Icon name="esim"/>Not sure your phone supports eSIM? Dial *#06# — if you see an EID, it does.</p>}
   {sim==="pickup"&&<div className="gs-pickup"><div className="akh-field akp-select"><label className="akh-sr" htmlFor="gs-pgov">Governorate</label><select id="gs-pgov" value={pickGov} onChange={e=>{setPickGov(e.target.value);setPickStore("");}}><option value="">All governorates</option>{Object.keys(AREAS).map(g=><option key={g}>{g}</option>)}</select><Icon name="chev"/></div>
    <div className="gs-stores">{storeList.slice(0,8).map(s=><button key={s.id} type="button" aria-pressed={pickStore===s.id} onClick={()=>setPickStore(s.id)}><Icon name="store"/><span><strong>{s.place}</strong><small>{s.area} · {s.hours}</small></span>{pickStore===s.id&&<Icon name="check"/>}</button>)}</div></div>}
  </section>
 </div>;

 const fieldErr=k=>errors[k]?"has-error":"";
 const DetailsStage=<div className="gs-stage">
  <header className="gs-head"><p className="gs-kicker">Step 4 of 5</p><h2>Tell us it’s you</h2><p>Verify your identity once, then add your contact{sim==="delivery"?" and delivery":""} details.</p></header>
  <section className="gs-panel">
   <div className="gs-panel-head"><h3><span className="gs-n">1</span>Verify your identity</h3>{verified&&<span className="gs-ok"><Icon name="check"/>Verified</span>}</div>
   <div className="gs-ids">{IDS.map(([id,label,hint,icon])=><button key={id} type="button" aria-pressed={idType===id} onClick={()=>{setIdType(id);setVerified(false);}}><span><Icon name={icon}/></span><strong>{label}</strong><small>{hint}</small></button>)}</div>
   {idType==="mobileid"&&!verified&&<div className="gs-verify"><div className="gs-qr" role="img" aria-label="Sample QR code, preview only">{Array.from({length:121}).map((_,i)=>{const x=i%11,y=Math.floor(i/11),f=(a,b)=>x>=a&&x<a+3&&y>=b&&y<b+3;return <i key={i} className={f(0,0)||f(8,0)||f(0,8)||((x*3+y*5+x*y)%4===0)?"on":""}/>;})}</div>
    <ol><li>Open the Kuwait Mobile ID app</li><li>Tap Authenticate &amp; Sign, then scan this code</li><li>Approve the stc request</li></ol>
    <button type="button" className="akh-btn akh-btn-coral" onClick={()=>{setVerified(true);unerr("id");}}>I’ve approved it</button></div>}
   {idType&&idType!=="mobileid"&&!verified&&<div className="gs-verify is-scan"><span><Icon name="id"/></span><p>Hold your {IDS.find(x=>x[0]===idType)[1]} flat in good light, with all four corners in view.</p><button type="button" className="akh-btn akh-btn-coral" onClick={()=>{setVerified(true);unerr("id");}}>Scan document</button></div>}
   {errors.id&&<p className="akh-error">{errors.id}</p>}
   <p className="gs-note"><Icon name="help"/>Preview only: no code is linked to a real request and no images are captured.</p>
  </section>
  <section className="gs-panel">
   <div className="gs-panel-head"><h3><span className="gs-n">2</span>How do we reach you?</h3></div>
   <div className="gs-grid">
    <div className="gs-f"><label htmlFor="gs-mobile">Mobile number</label><div className={`akh-field akh-phone ${fieldErr("mobile")}`}><span>+965</span><input id="gs-mobile" inputMode="numeric" autoComplete="tel-national" placeholder="5XXX XXXX" value={contact.mobile} onChange={e=>{setContact({...contact,mobile:e.target.value.replace(/\D/g,"").slice(0,8)});unerr("mobile");}}/></div>{errors.mobile&&<p className="akh-error">{errors.mobile}</p>}</div>
    <div className="gs-f"><label htmlFor="gs-email">Email</label><div className={`akh-field ${fieldErr("email")}`}><input id="gs-email" type="email" autoComplete="email" placeholder="name@example.com" value={contact.email} onChange={e=>{setContact({...contact,email:e.target.value.trim()});unerr("email");}}/></div>{errors.email&&<p className="akh-error">{errors.email}</p>}</div>
   </div>
  </section>
  {sim==="delivery"&&<section className="gs-panel">
   <div className="gs-panel-head"><h3><span className="gs-n">3</span>Where should we deliver?</h3></div>
   <div className="gs-grid is-three">
    <div className="gs-f"><label htmlFor="gs-gov">Governorate *</label><div className={`akh-field akp-select ${fieldErr("gov")}`}><select id="gs-gov" value={addr.gov} onChange={e=>{setAddr({...addr,gov:e.target.value,area:""});unerr("gov");}}><option value="">Select</option>{Object.keys(AREAS).map(g=><option key={g}>{g}</option>)}</select><Icon name="chev"/></div></div>
    <div className="gs-f"><label htmlFor="gs-area">Area *</label><div className={`akh-field akp-select ${fieldErr("area")}`}><select id="gs-area" value={addr.area} disabled={!addr.gov} onChange={e=>{setAddr({...addr,area:e.target.value});unerr("area");}}><option value="">{addr.gov?"Select":"Governorate first"}</option>{(AREAS[addr.gov]||[]).map(a=><option key={a}>{a}</option>)}</select><Icon name="chev"/></div></div>
    {[["block","Block *","numeric"],["street","Street *"],["avenue","Avenue"],["building","Building *"],["floor","Floor / flat","text"]].map(([k,label,mode])=><div key={k} className="gs-f"><label htmlFor={`gs-${k}`}>{label}</label><div className={`akh-field ${fieldErr(k)}`}><input id={`gs-${k}`} inputMode={mode} value={addr[k]} onChange={e=>{setAddr({...addr,[k]:e.target.value});unerr(k);}}/></div></div>)}
    <div className="gs-f is-wide"><label htmlFor="gs-notes">Delivery notes</label><div className="akh-field"><input id="gs-notes" placeholder="e.g. call on arrival" value={addr.notes} onChange={e=>setAddr({...addr,notes:e.target.value})}/></div></div>
   </div>{["gov","area","block","street","building"].some(k=>errors[k])&&<p className="akh-error">Please complete the required address fields.</p>}
  </section>}
  {sim==="pickup"&&errors.store&&<p className="akh-error">{errors.store} Go back to step 3 to pick one.</p>}
 </div>;

 const chosenStore=stores.find(s=>s.id===pickStore);
 const PayStage=plan&&<div className="gs-stage">
  <header className="gs-head"><p className="gs-kicker">Step 5 of 5</p><h2>Review and pay</h2><p>Check everything once more. You can edit any part.</p></header>
  <div className="gs-review">
   <section className="gs-receipt">
    <h3>Order summary</h3>
    {[["Line",`${LINES[line.id].label} · ${plan.title}`,1],["Number",`${pretty(number)} (${numbers.find(n=>n.n===number)?.tier||"Purple"})`,2],["SIM",sim==="pickup"?`Store pickup · ${chosenStore?.place||""}`:sim==="delivery"?`Home delivery · ${addr.area}, ${addr.gov}`:"eSIM",2],["Identity",IDS.find(x=>x[0]===idType)?.[1]||"—",3],["Contact",`${formatMobile(contact.mobile)} · ${contact.email}`,3]].map(([k,v,s])=><div key={k} className="gs-rline"><span>{k}</span><strong>{v}</strong><button type="button" className="gs-text" onClick={()=>go(s)}>Edit</button></div>)}
    <div className="gs-sum"><div><span>{plan.title}{plan.months>1?` · ${plan.months} months`:""}</span><b>KD {money(plan.original||plan.price)}</b></div>{plan.discount>0&&<div className="is-save"><span>Discount {plan.discount}%</span><b>− KD {money(plan.original-plan.price)}</b></div>}<div className="is-total"><span>Total to pay</span><b>KD {money(total)}</b></div></div>
   </section>
   <section className="gs-panel">
    <div className="gs-panel-head"><h3>Pay with</h3></div>
    <div className="gs-paymethods" role="radiogroup" aria-label="Payment method">{PAYS.map(([id,label,logo])=><label key={id} className={payWith===id?"is-on":""}><input type="radio" name="gs-pay" checked={payWith===id} onChange={()=>setPayWith(id)}/><span className="gs-paylogo"><img src={logo} alt=""/></span>{label}<i className="gs-payradio" aria-hidden="true"/></label>)}</div>
    <label className="gs-agree"><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/><span>I agree to the <a href="/en/terms-and-conditions" target="_blank">stc terms and conditions</a></span></label>
    <p className="gs-note"><Icon name="shield"/>Preview: the Pay button completes this demo journey only. No payment is taken.</p>
   </section>
  </div>
 </div>;

 const Done=plan&&<div className="gs-stage gs-done">
  <span className="gs-done-icon"><Icon name="check"/></span>
  <h2>You’ve built your new line</h2>
  <p>Preview order <strong>{orderRef}</strong>. Here’s what happens next on stc.com.kw, where your order is completed for real.</p>
  <ol className="gs-timeline">{[["Order placed","You complete payment securely on stc.com.kw."],["Identity confirmed","Your Kuwait Mobile ID or document check is approved."],[sim==="esim"?"eSIM sent":"SIM on its way",sim==="esim"?"You receive your eSIM activation details.":sim==="pickup"?`Ready to collect at ${chosenStore?.place||"your store"}.`:`Delivered to ${addr.area}, ${addr.gov}.`],["You’re live",`Start using ${pretty(number)} on the stc network.`]].map(([t,c],i)=><li key={t} className={i===0?"is-on":""}><span>{i+1}</span><div><strong>{t}</strong><small>{c}</small></div></li>)}</ol>
  <p className="gs-note is-warn"><Icon name="help"/>This is a preview. No payment was taken, no number was reserved and no order was sent.</p>
  <div className="gs-done-actions"><a className="akh-btn akh-btn-coral" href={`${OFFICIAL}/en/gnl`} target="_blank" rel="noopener noreferrer">Complete on stc.com.kw<Arrow/></a>{onTrack&&<button type="button" className="akh-btn akh-btn-outline" onClick={()=>onTrack(orderRef)}>Track this order</button>}<button type="button" className="akh-btn akh-btn-outline" onClick={startOver}>Build another line</button><button type="button" className="gs-text" onClick={onExit}>Back to homepage</button></div>
 </div>;

 const view=done?Done:[Start,PlanStage||Start,NumberStage,DetailsStage,PayStage||Start][stage];
 const showFooter=!done&&stage>0;

 return <div className="gs" role="dialog" aria-modal="true" aria-label="Get a new line">
  <header className="gs-top">
   <img src="/icons/stc-logo-purple.svg" alt="stc" className="gs-logo"/>
   <ol className="gs-steps" aria-label="Steps">{STAGES.map(([id,label],i)=><li key={id} className={done||i<stage?"is-done":i===stage?"is-on":""}><button type="button" disabled={done||i>stage||(i===1&&!line)} onClick={()=>go(i)} aria-current={i===stage?"step":undefined}><span>{done||i<stage?<Icon name="check"/>:i+1}</span><small>{label}</small></button></li>)}</ol>
   <button type="button" className="gs-x" onClick={onExit} aria-label="Close"><Icon name="close"/></button>
  </header>
  <div className="gs-body">
   <main className="gs-main" ref={main}>{view}</main>
   <aside className={`gs-side ${sheet?"is-open":""}`} aria-label="Your new line">
    <LineCard line={line} plan={plan} number={number} sim={sim} stage={done?5:stage} hold={number&&!done?hold:null} total={total} perMonth={perMonth}/>
    {plan&&<ul className="gs-side-facts">{[dataText(plan)&&["data",`${dataText(plan)} data`],mins(plan)&&["calls",`${mins(plan)} local minutes`],plan.validity&&["clock",plan.validity],plan.discount>0&&["star",`You save KD ${money(plan.original-plan.price)}`]].filter(Boolean).map(([i,t])=><li key={t}><Icon name={i}/>{t}</li>)}</ul>}
    <p className="gs-side-help">Questions? <button type="button" className="gs-text" onClick={()=>window.dispatchEvent(new Event("stc-ai-open-chat"))}>Ask stc AI</button> or call <a href="tel:102">102</a>.</p>
   </aside>
  </div>
  {showFooter&&<footer className="gs-foot">
   <button type="button" className="gs-mini" onClick={()=>setSheet(!sheet)} aria-expanded={sheet}><span>{plan?plan.title:"Your line"}</span><strong>{plan?`KD ${money(total)}`:"—"}</strong><Icon name="chev"/></button>
   <button type="button" className="akh-btn akh-btn-outline gs-back" onClick={()=>go(stage===2&&!line?0:stage-1)}><Icon name="left"/>Back</button>
   <button type="button" className="akh-btn akh-btn-coral gs-next" disabled={!canNext} onClick={next}>{nextLabel}<Arrow/></button>
  </footer>}
 </div>;
}

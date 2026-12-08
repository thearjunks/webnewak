"use client";

import {useEffect,useMemo,useRef,useState} from "react";
import {Icon,Arrow,Tabs,SERVICES,APPS} from "./AkhUI";
import GnlStudio from "./GnlStudio";
import TrackOrder from "./TrackOrder";
import {PayCard} from "./QuickPay";
import {SwitchForm} from "./SwitchToStc";
import {BASE,CHECKS} from "./Esim";
import {BuyView,minPrice} from "./Vouchers";
import {WEBSITE_STEPS,BRANCH_STEPS,MOBILE_ID,UPDATE_URL} from "./CivilId";
import {isOpen,kuwaitMinutes,mapsHref} from "./FindUs";

/* Every homepage quick action opens here, in a panel on the same page — no page change. */
const EXTRA={track:{title:"Track my order",copy:"Orders and deliveries",icon:"clock"},tradein:{title:"Trade-in",copy:"Old device to stc credit",icon:"switch"}};
const WIDE={tradein:"is-medium",track:"is-medium",vouchers:"is-wide",stores:"is-medium",civil:"is-medium",switch:"is-medium",esim:"is-medium"};

function EsimPanel({onNewLine}){
 const [check,setCheck]=useState("any"),[done,setDone]=useState([]);
 const current=CHECKS.find(c=>c.id===check);
 return <div className="svp-stack">
  <p className="svp-lead">Go digital with an eSIM in less than a minute. Activate instantly and manage multiple lines on one device.</p>
  <div className="svp-options">
   <button type="button" onClick={onNewLine}><img src={`${BASE}/1602661600349/eSIM-banner-231024-_Buy-card-460x288.webp`} alt=""/><span><strong>Buy a new eSIM</strong><small>Get a new eSIM in 10 seconds with FREE activation.</small></span><Arrow/></button>
   <a href={APPS[0][1]} target="_blank" rel="noopener noreferrer"><img src={`${BASE}/1602661600323/eSIM-banner-231024-_switch-card-460x288.webp`} alt=""/><span><strong>Switch to eSIM</strong><small>Move your physical SIM to eSIM in the mystc app or at a store.</small></span><Arrow/></a>
   <button type="button" onClick={()=>window.dispatchEvent(new Event("stc-ai-open-chat"))}><img src={`${BASE}/1602661600470/eSIM-banner-231024-_chat-card-460x288.webp`} alt=""/><span><strong>Chat with us</strong><small>Need help getting your eSIM? Ask stc AI any time.</small></span><Arrow/></button>
  </div>
  <section className="svp-card"><h3>Does my phone support eSIM?</h3>
   <Tabs label="Phone brand" items={CHECKS.map(c=>({id:c.id,label:c.label}))} value={check} onChange={id=>{setCheck(id);setDone([]);}}/>
   <ol className="akp-checklist">{current.steps.map((s,i)=><li key={s}><label><input type="checkbox" checked={done.includes(i)} onChange={()=>setDone(d=>d.includes(i)?d.filter(x=>x!==i):[...d,i])}/><span className="akp-check" aria-hidden="true"><Icon name="check"/></span><span>{s}</span></label></li>)}</ol>
   <div className="akp-progress" aria-live="polite">{done.length===current.steps.length?<><Icon name="check"/>You’re ready for eSIM. <button type="button" className="akh-link" onClick={onNewLine}>Get one now<Arrow/></button></>:<span className="akh-muted">{done.length}/{current.steps.length} steps checked</span>}</div>
  </section>
 </div>;
}

function VoucherPanel({vouchers,initial}){
 const [cat,setCat]=useState("All"),[query,setQuery]=useState(""),[active,setActive]=useState(()=>initial?.group?vouchers.items.find(i=>i.id===initial.group)||null:null);
 const items=vouchers.items.filter(i=>(cat==="All"||i.category.toLowerCase()===cat.toLowerCase())&&(!query.trim()||i.title.toLowerCase().includes(query.trim().toLowerCase())));
 if(active)return <BuyView item={active} onBack={()=>setActive(null)}/>;
 return <div className="svp-stack">
  <div className="akh-field akp-search"><Icon name="search"/><input type="search" aria-label="Search eVouchers" placeholder="Search brands, e.g. PlayStation" value={query} onChange={e=>setQuery(e.target.value)}/></div>
  <Tabs label="Category" items={vouchers.tabs.map(t=>({id:t.category,label:t.title}))} value={cat} onChange={setCat}/>
  <p className="akp-count" aria-live="polite">{items.length} {items.length===1?"brand":"brands"}</p>
  <div className="svp-vouchers">{items.map(i=><button key={i.id} type="button" className="akp-voucher" onClick={()=>setActive(i)}><span className="akp-voucher-art"><img src={i.card} alt="" loading="lazy"/></span><small>{i.category}</small><strong>{i.title}</strong><em>From KD {minPrice(i)}</em><b>Buy now<Arrow/></b></button>)}</div>
 </div>;
}

function CivilPanel({onStores}){
 const [channel,setChannel]=useState("website"),[ticked,setTicked]=useState([]);
 const steps=channel==="website"?WEBSITE_STEPS:BRANCH_STEPS,progress=Math.round(ticked.length/steps.length*100);
 return <div className="svp-stack">
  <p className="svp-lead">Update your Civil ID information in a few simple steps to avoid line disconnection. Update every time you renew your Civil ID.</p>
  <section className="svp-card"><h3>Before you start</h3>
   <ul className="akp-req-list"><li><span><Icon name="id"/></span><div><strong>Valid Civil ID</strong><small>Your current, unexpired Civil ID.</small></div></li><li><span><Icon name="phone"/></span><div><strong>Kuwait Mobile ID app</strong><small>You must be registered on the app.</small></div></li></ul>
   <div className="akh-apps">{MOBILE_ID.map(([name,href,img])=><a key={name} href={href} target="_blank" rel="noopener noreferrer"><img src={img} alt={`Get Kuwait Mobile ID on ${name}`}/></a>)}</div>
  </section>
  <div className="akh-budget" role="group" aria-label="How to update">{[["website","On the website"],["branch","At a branch"]].map(([id,l])=><button key={id} type="button" aria-pressed={channel===id} onClick={()=>{setChannel(id);setTicked([]);}}>{l}</button>)}</div>
  <div className="akp-progress-bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Steps completed"><i style={{width:`${progress}%`}}/></div>
  <ol className="akp-checklist is-numbered">{steps.map((s,i)=><li key={s}><label><input type="checkbox" checked={ticked.includes(i)} onChange={()=>setTicked(t=>t.includes(i)?t.filter(x=>x!==i):[...t,i])}/><span className="akp-check" aria-hidden="true"><b>{i+1}</b><Icon name="check"/></span><span>{s}</span></label></li>)}</ol>
  {channel==="website"?<a className="akh-btn akh-btn-coral akh-wide" href={UPDATE_URL} target="_blank" rel="noopener noreferrer">Update my Civil ID<Arrow/></a>:<button type="button" className="akh-btn akh-btn-coral akh-wide" onClick={onStores}>Find a store<Arrow/></button>}
 </div>;
}

function StoresPanel({stores,governorates}){
 const [query,setQuery]=useState(""),[gov,setGov]=useState("All"),[openNow,setOpenNow]=useState(false),[allDay,setAllDay]=useState(false),[now,setNow]=useState(null),[visible,setVisible]=useState(15);
 useEffect(()=>{setNow(kuwaitMinutes());const t=setInterval(()=>setNow(kuwaitMinutes()),60000);return()=>clearInterval(t);},[]);
 const list=useMemo(()=>stores.filter(s=>(gov==="All"||s.governorate===gov)&&(!allDay||/24\s*hours/i.test(s.hours))&&(!openNow||now==null||isOpen(s.hours,now))&&(!query.trim()||`${s.name} ${s.governorate}`.toLowerCase().includes(query.trim().toLowerCase()))),[stores,gov,allDay,openNow,now,query]);
 return <div className="svp-stack">
  <div className="akh-field akp-search"><Icon name="search"/><input type="search" aria-label="Search by area or mall" placeholder="Search by area or mall" value={query} onChange={e=>{setQuery(e.target.value);setVisible(15);}}/></div>
  <div className="akh-field akp-select"><label className="akh-sr" htmlFor="svp-gov">Governorate</label><select id="svp-gov" value={gov} onChange={e=>{setGov(e.target.value);setVisible(15);}}><option value="All">All governorates</option>{governorates.map(g=><option key={g}>{g}</option>)}</select><Icon name="chev"/></div>
  <div className="akh-budget" role="group" aria-label="Opening hours"><button type="button" aria-pressed={openNow} onClick={()=>setOpenNow(!openNow)}><i className="akp-dot"/>Open now</button><button type="button" aria-pressed={allDay} onClick={()=>setAllDay(!allDay)}>Open 24 hours</button></div>
  <p className="akp-count" aria-live="polite">{list.length} locations</p>
  <div className="akp-loc-list">{list.slice(0,visible).map(s=>{const open=now==null?null:isOpen(s.hours,now);return <article key={s.id} className="akp-store"><div className="akp-store-main"><span className="akp-store-icon"><Icon name={s.type==="partner"?"gift":"store"}/></span><span className="akp-store-text"><strong>{s.place}</strong><small>{s.area} · {s.governorate}</small><span className="akp-store-meta">{open!=null&&<em className={open?"is-open":"is-closed"}>{open?"Open now":"Closed"}</em>}<span><Icon name="clock"/>{s.hours}</span></span></span></div><div className="akp-store-actions"><a href={mapsHref(s)} target="_blank" rel="noopener noreferrer" className="akh-link">Directions<Arrow/></a>{s.type==="partner"&&<span className="akp-tag">Partner outlet</span>}</div></article>;})}</div>
  {visible<list.length&&<button type="button" className="akh-btn akh-btn-outline akh-wide" onClick={()=>setVisible(visible+15)}>Show more ({list.length-visible} left)</button>}
 </div>;
}

const TRADE_BRANCHES=["Hawally","Marina","Airport","Jahra Manar Mall","Jahra Awtad Mall","Bairaq, Farwaniyah","Mahboula","Avenues Phase 4","Avenues Booth","360 Mall","Airport T4 Branch","Al Khairan Mall","Subah Al Nasser Co-op","Jabriya"];
function TradeInPanel({initial,onStores}){
 const [tab,setTab]=useState(initial?.tab==="branches"?"branches":"how"),[q,setQ]=useState("");
 return <div className="svp-stack">
  <p className="svp-lead">Bring your old smartphone or tablet to an stc branch and trade it in for credit on your stc account. It’s available to all existing and new customers, and your data stays secure.</p>
  <Tabs label="Trade-in" items={[{id:"how",label:"How it works"},{id:"branches",label:`Branches (${TRADE_BRANCHES.length})`}]} value={tab} onChange={setTab}/>
  {tab==="how"?<>
   <ol className="svp-steps">{[["Prepare your device","Log out of iCloud and Find my iPhone, back up, and delete your personal data."],["Bring it to a branch","There’s no need for the box, headphones or charger."],["We evaluate it","Device functionality, battery, screen condition, and scratches or dents."],["Get your credit","The agreed value is credited to your stc account."]].map(([t,c],i)=><li key={t}><span>{i+1}</span><div><strong>{t}</strong><small>{c}</small></div></li>)}</ol>
   <section className="svp-card"><h3>Use your credit for</h3><div className="akh-own-uses is-dark">{["A new commitment","Cash devices","Bill settlement","Credit in your stc account"].map(u=><span key={u}>{u}</span>)}</div></section>
   <button type="button" className="akh-btn akh-btn-coral akh-wide" onClick={()=>setTab("branches")}>Find a trade-in branch<Arrow/></button>
  </>:<>
   <div className="akh-field akp-search"><Icon name="search"/><input type="search" aria-label="Search branches" placeholder="Search branches" value={q} onChange={e=>setQ(e.target.value)}/></div>
   <div className="akp-loc-list">{TRADE_BRANCHES.filter(b=>b.toLowerCase().includes(q.trim().toLowerCase())).map(b=><article key={b} className="akp-store"><div className="akp-store-main"><span className="akp-store-icon"><Icon name="store"/></span><span className="akp-store-text"><strong>{b}</strong><small>Trade-in available</small></span></div><div className="akp-store-actions"><a className="akh-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`stc ${b} Kuwait`)}`} target="_blank" rel="noopener noreferrer">Directions<Arrow/></a></div></article>)}</div>
   <button type="button" className="akh-btn akh-btn-outline akh-wide" onClick={onStores}>See all stc stores and hours</button>
  </>}
 </div>;
}

export default function ServicePanel({service,data,initial,onClose,onSwitch}){
 const box=useRef(null);
 const meta=SERVICES.find(s=>s.id===service)||EXTRA[service]||{title:"Get a new line",icon:"sim"};
 useEffect(()=>{
  const prev=document.activeElement,overflow=document.body.style.overflow;document.body.style.overflow="hidden";
  requestAnimationFrame(()=>box.current?.querySelector("button,a[href],input,select")?.focus());
  const key=e=>{if(e.key==="Escape"&&!e.defaultPrevented)onClose();if(e.key==="Tab"){const n=[...box.current.querySelectorAll("button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),[tabindex='0']")].filter(x=>x.offsetParent);if(!n.length)return;if(e.shiftKey&&document.activeElement===n[0]){e.preventDefault();n.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===n.at(-1)){e.preventDefault();n[0].focus();}}};
  document.addEventListener("keydown",key);
  return()=>{document.removeEventListener("keydown",key);document.body.style.overflow=overflow;prev?.focus?.();};
 },[onClose,service]);
 const gnl=service==="new-line";
 let body;
 if(gnl)return <div ref={box} className="svp-full"><GnlStudio lines={data.lines} durations={data.durations} stores={data.stores} initial={initial} onExit={onClose} onTrack={ref=>onSwitch("track",{ref})}/></div>;
 else if(service==="pay"||service==="topup")body=<PayCard initial={service==="topup"?"recharge":"bill"}/>;
 else if(service==="switch")body=<div className="svp-stack"><p className="svp-lead">Keep your current number and get the full stc experience: great connectivity, tailored plans and exclusive benefits.</p><SwitchForm/></div>;
 else if(service==="esim")body=<EsimPanel onNewLine={()=>onSwitch("new-line",{line:"prepaid",sim:"esim"})}/>;
 else if(service==="vouchers")body=<VoucherPanel vouchers={data.vouchers} initial={initial}/>;
 else if(service==="civil")body=<CivilPanel onStores={()=>onSwitch("stores")}/>;
 else if(service==="track")body=<TrackOrder initial={initial}/>;
 else if(service==="tradein")body=<TradeInPanel initial={initial} onStores={()=>onSwitch("stores")}/>;
 else if(service==="stores")body=<StoresPanel stores={data.stores} governorates={data.governorates}/>;
 return <div className="svp-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}>
  <aside ref={box} className={`svp ${gnl?"is-gnl":WIDE[service]||""}`} role="dialog" aria-modal="true" aria-label={meta.title}>
   {gnl?<button type="button" className="svp-x is-floating" onClick={onClose} aria-label="Close"><Icon name="close"/></button>
   :<header className="svp-head"><span className="svp-icon"><Icon name={meta.icon}/></span><div><h2>{meta.title}</h2><small>{meta.copy}</small></div><button type="button" className="svp-x" onClick={onClose} aria-label="Close"><Icon name="close"/></button></header>}
   <div className={gnl?"svp-gnl":"svp-body"}>{body}</div>
  </aside>
 </div>;
}

"use client";

import {useEffect,useMemo,useState} from "react";
import {AkhShell,PageHero,MoreServices,HelpStrip,Icon,Arrow} from "./AkhUI";

/* Parse published hours such as "10:00AM – 10:00PM", "10 AM - 3 PM", "10:00AM - 01:30PM & 04:00PM - 10:00PM" or "24 Hours". */
const toMinutes=value=>{const m=String(value).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);if(!m)return null;let h=Number(m[1])%12;if(/pm/i.test(m[3]))h+=12;return h*60+Number(m[2]||0);};
function ranges(hours){
 if(/24\s*hours/i.test(hours))return [[0,1440]];
 return hours.split("&").map(part=>part.split(/\s*[–-]\s*/)).map(([a,b])=>{const s=toMinutes(a),e=toMinutes(b);if(s==null||e==null)return null;return [s,e<=s?e+1440:e];}).filter(Boolean);
}
export const isOpen=(hours,minutes)=>ranges(hours).some(([s,e])=>(minutes>=s&&minutes<e)||(minutes+1440>=s&&minutes+1440<e));
export const kuwaitMinutes=()=>{const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuwait",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());return Number(parts.find(p=>p.type==="hour").value)*60+Number(parts.find(p=>p.type==="minute").value);};
export const mapsHref=store=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`stc ${store.place} ${store.area} Kuwait`)}`;
const embedHref=store=>`https://www.google.com/maps?q=${encodeURIComponent(`stc ${store.place} ${store.area} Kuwait`)}&output=embed`;

function Locator({stores,governorates}){
 const [query,setQuery]=useState(""),[gov,setGov]=useState("All"),[type,setType]=useState("all"),[openNow,setOpenNow]=useState(false),[allDay,setAllDay]=useState(false);
 const [now,setNow]=useState(null),[selected,setSelected]=useState(stores[0]?.id),[visible,setVisible]=useState(12);
 useEffect(()=>{const tick=()=>setNow(kuwaitMinutes());tick();const timer=setInterval(tick,60000);return()=>clearInterval(timer);},[]);
 useEffect(()=>setVisible(12),[query,gov,type,openNow,allDay]);
 const list=useMemo(()=>{
  const q=query.trim().toLowerCase();
  return stores.filter(s=>(gov==="All"||s.governorate===gov)&&(type==="all"||s.type===type)&&(!allDay||/24\s*hours/i.test(s.hours))&&(!openNow||now==null||isOpen(s.hours,now))&&(!q||`${s.name} ${s.governorate}`.toLowerCase().includes(q)));
 },[stores,query,gov,type,openNow,allDay,now]);
 const store=stores.find(s=>s.id===selected)||list[0];
 const counts=Object.fromEntries(governorates.map(g=>[g,stores.filter(s=>s.governorate===g).length]));
 const reset=()=>{setQuery("");setGov("All");setType("all");setOpenNow(false);setAllDay(false);};
 return <section className="akh-section akp-locator" aria-labelledby="akp-loc-title"><div className="akh-shell">
  <header className="akh-head"><div><p className="akh-eyebrow">Store locator</p><h2 id="akp-loc-title">{stores.length} locations across Kuwait</h2></div></header>
  <div className="akp-toolbar">
   <div className="akh-field akp-search"><Icon name="search"/><input type="search" aria-label="Search by area or mall" placeholder="Search by area or mall, e.g. Avenues" value={query} onChange={event=>setQuery(event.target.value)}/></div>
   <div className="akh-field akp-select"><label className="akh-sr" htmlFor="akp-gov-filter">Governorate</label><select id="akp-gov-filter" value={gov} onChange={event=>setGov(event.target.value)}><option value="All">All governorates</option>{governorates.filter(g=>counts[g]).map(g=><option key={g} value={g}>{g} ({counts[g]})</option>)}</select><Icon name="chev"/></div>
  </div>
  <div className="akp-filters">
   <div className="akh-budget" role="group" aria-label="Location type">{[["all","All locations"],["store","stc stores"],["partner","Partner outlets"]].map(([id,label])=><button key={id} type="button" aria-pressed={type===id} onClick={()=>setType(id)}>{label}</button>)}</div>
   <div className="akh-budget" role="group" aria-label="Opening hours"><button type="button" aria-pressed={openNow} onClick={()=>setOpenNow(!openNow)}><i className="akp-dot"/>Open now</button><button type="button" aria-pressed={allDay} onClick={()=>setAllDay(!allDay)}>Open 24 hours</button></div>
  </div>
  <p className="akp-count" aria-live="polite">{list.length} {list.length===1?"location":"locations"} found{gov!=="All"?` in ${gov}`:""}</p>
  <div className="akp-loc-grid">
   <div className="akp-loc-list">
    {list.length?list.slice(0,visible).map(s=>{const open=now==null?null:isOpen(s.hours,now);return <article key={s.id} className={`akp-store ${store?.id===s.id?"is-selected":""}`}>
     <button type="button" className="akp-store-main" onClick={()=>setSelected(s.id)} aria-pressed={store?.id===s.id}>
      <span className="akp-store-icon"><Icon name={s.type==="partner"?"gift":"store"}/></span>
      <span className="akp-store-text"><strong>{s.place}</strong><small>{s.area} · {s.governorate}</small>
       <span className="akp-store-meta">{open!=null&&<em className={open?"is-open":"is-closed"}>{open?"Open now":"Closed"}</em>}<span><Icon name="clock"/>{s.hours}</span></span></span>
     </button>
     <div className="akp-store-actions"><a href={mapsHref(s)} target="_blank" rel="noopener noreferrer" className="akh-link">Directions<Arrow/></a>{s.type==="partner"&&<span className="akp-tag">Partner outlet</span>}</div>
    </article>;}):<div className="akh-empty"><Icon name="search"/><p>No locations match your filters.</p><button type="button" className="akh-btn akh-btn-outline" onClick={reset}>Clear filters</button></div>}
    {visible<list.length&&<button type="button" className="akh-btn akh-btn-outline akh-wide" onClick={()=>setVisible(visible+12)}>Show more ({list.length-visible} left)</button>}
   </div>
   <div className="akp-map">{store&&<><iframe key={store.id} title={`Map of ${store.name}`} src={embedHref(store)} loading="lazy" referrerPolicy="no-referrer-when-downgrade"/>
    <div className="akp-map-card"><strong>{store.place}</strong><small>{store.area} · {store.governorate}</small><span><Icon name="clock"/>Hours: {store.hours}</span><a className="akh-btn akh-btn-coral" href={mapsHref(store)} target="_blank" rel="noopener noreferrer">Get directions<Arrow/></a></div></>}</div>
  </div>
  <p className="akh-footnote">Opening hours are as published on the stc website and may change on public holidays.</p>
 </div></section>;
}

export default function FindUs({nav,routes,stores,governorates}){
 const allDay=stores.filter(s=>/24\s*hours/i.test(s.hours)).length;
 return <AkhShell nav={nav} routes={routes}>
  <PageHero crumb="Find a store" eyebrow="Find us" title="Find an stc store near you" lead="Search by area or mall, filter by governorate and see which locations are open right now.">
   <ul className="akp-stat-row"><li><strong>{stores.length}</strong><small>Locations</small></li><li><strong>{governorates.filter(g=>g!=="Other areas").length}</strong><small>Governorates</small></li><li><strong>{allDay}</strong><small>Open 24 hours</small></li></ul>
  </PageHero>
  <Locator stores={stores} governorates={governorates}/>
  <MoreServices current="stores"/>
  <HelpStrip/>
 </AkhShell>;
}

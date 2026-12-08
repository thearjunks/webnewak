"use client";
import {useEffect,useState} from "react";

/* "Best offers" strip for stc AI: shown while products or an answer take a moment, so the wait is useful.
   Data is the captured homepage promotions (/api/assistant/offers), fetched once per language and cached. */
const store={};
export function prefetchOffers(lang="en"){
 const l=lang==="ar"?"ar":"en";
 store[l] ||= fetch(`/api/assistant/offers?lang=${l}`).then(r=>r.ok?r.json():{offers:[]}).then(d=>Array.isArray(d.offers)?d.offers:[]).catch(()=>{delete store[l];return [];});
 return store[l];
}
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,section_id:"ak-chat",journey_name:"ai_guided_assistant",...detail}}));}catch{}};

export default function OfferRail({lang="en",title,compact=false}){
 const ar=lang==="ar",[offers,setOffers]=useState(null);
 useEffect(()=>{let on=true;prefetchOffers(lang).then(list=>{if(on)setOffers(list);});return()=>{on=false;};},[lang]);
 useEffect(()=>{if(offers?.length)track("assistant_offers_shown",{count:offers.length});},[offers]);
 if(!offers?.length)return null;
 return <section className={`ako ${compact?"is-compact":""}`} aria-label={(title||null)||(ar?"أفضل العروض":"Best offers")} dir={ar?"rtl":"ltr"}>
  {title!==false&&<p className="ako-title"><span aria-hidden="true">★</span>{title||(ar?"أفضل العروض لك الآن":"Today’s best offers")}</p>}
  <div className="ako-rail">{offers.map(o=><a key={o.id} className="ako-card" href={o.href} onClick={()=>track("assistant_offer_click",{offer:o.title})}>
   <img src={o.mobileImage||o.image} alt="" loading="lazy"/>
   <span className="ako-body">{o.eyebrow&&<small>{o.eyebrow}</small>}<strong>{o.title}</strong>{o.description&&<em>{o.description}</em>}<b>{o.action||(ar?"اكتشف":"Explore")} →</b></span>
  </a>)}</div>
 </section>;
}

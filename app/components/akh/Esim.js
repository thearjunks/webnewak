"use client";

import {useState} from "react";
import {AkhShell,PageHero,FaqList,MoreServices,HelpStrip,SectionHead,Tabs,Icon,Arrow,APPS} from "./AkhUI";

export const BASE="/media/cws/sites/stckw";
const BENEFITS=[
 ["Instant connectivity",`${BASE}/1602661598287/eSIM-banner-231024_Instant-connectivity-80x80.svg`,"Activate your number in minutes, without waiting for a SIM card."],
 ["Multiple devices",`${BASE}/1602661598542/eSIM-banner-231024_Multiple-devices-80x80.svg`,"Manage multiple lines on a single device."],
 ["Online activation",`${BASE}/1602661598585/eSIM-banner-231024_Online-activations-80x80.svg`,"Set it up online, wherever you are."],
 ["Fully secured",`${BASE}/1602661598820/eSIM-banner-231024_Fully-secure-80x80.svg`,"Your eSIM is built into your phone and can’t be removed."],
 ["No damage or loss",`${BASE}/1602661599019/eSIM-banner-231024_no-damage-80x80.svg`,"Nothing to lose, swap or break."],
];
export const CHECKS=[
 {id:"any",label:"Any phone",steps:["Open your phone’s dialler.","Dial *#06#.","If you see an EID number, your phone supports eSIM."]},
 {id:"iphone",label:"iPhone",steps:["Open Settings › General › About.","Scroll down to find “Digital SIM” or “EID”.","If it’s listed, your iPhone supports eSIM."]},
 {id:"samsung",label:"Samsung",steps:["Open Settings › Connections › SIM manager.","Look for “Add eSIM”.","If the option is there, your Galaxy supports eSIM."]},
 {id:"pixel",label:"Google Pixel",steps:["Open Settings › Network & internet › SIMs.","Tap “Add SIM” or “Download a SIM instead”.","If the option is there, your Pixel supports eSIM."]},
];

export default function Esim({nav,routes,faqs}){
 const [check,setCheck]=useState("any"),[done,setDone]=useState([]);
 const current=CHECKS.find(item=>item.id===check);
 const toggle=i=>setDone(list=>list.includes(i)?list.filter(x=>x!==i):[...list,i]);
 return <AkhShell nav={nav} routes={routes}>
  <PageHero crumb="eSIM" eyebrow="eSIM" title="Go digital with an eSIM in less than a minute" lead="Upgrade to eSIM in a few simple steps. Activate your number instantly and stay connected without swapping physical SIM cards." image="/media/cws/sites/stckw/1602661600349/eSIM-banner-231024-_Buy-card-460x288.webp">
   <div className="akh-hero-ctas"><a className="akh-btn akh-btn-coral" href="/en/ak-gnl?sim=esim">Buy a new eSIM<Arrow/></a><a className="akh-btn akh-btn-ghost" href="#akp-esim-options">Switch my SIM to eSIM</a></div>
  </PageHero>

  <section className="akh-section" aria-labelledby="akp-esim-why"><div className="akh-shell">
   <SectionHead id="akp-esim-why" eyebrow="Why eSIM" title="Everything a SIM does, without the card"/>
   <div className="akp-feature-grid is-five">{BENEFITS.map(([title,icon,copy])=><article key={title} className="akp-feature"><img src={icon} alt="" className="akp-feature-img"/><h3>{title}</h3><p>{copy}</p></article>)}</div>
  </div></section>

  <section className="akh-section akp-soft" id="akp-esim-options" aria-labelledby="akp-esim-ways"><div className="akh-shell">
   <SectionHead id="akp-esim-ways" eyebrow="Get started" title="Choose how you want to go eSIM"/>
   <div className="akp-card-grid">
    <article className="akp-card is-media"><img src={`${BASE}/1602661600323/eSIM-banner-231024-_switch-card-460x288.webp`} alt=""/><div><h3>Switch to eSIM</h3><p>Move your physical SIM to eSIM in just a few steps, using the mystc app or at any stc store.</p><div className="akp-card-actions"><a className="akh-btn akh-btn-outline" href={APPS[0][1]} target="_blank" rel="noopener noreferrer">Get mystc app</a><a className="akh-link" href="/en/ak-find-us">Find a store<Arrow/></a></div></div></article>
    <article className="akp-card is-media"><img src={`${BASE}/1602661600349/eSIM-banner-231024-_Buy-card-460x288.webp`} alt=""/><div><h3>Buy a new eSIM</h3><p>Get a new eSIM in 10 seconds with FREE activation.</p><div className="akp-card-actions"><a className="akh-btn akh-btn-coral" href="/en/ak-gnl?sim=esim">Get a new line<Arrow/></a></div></div></article>
    <article className="akp-card is-media"><img src={`${BASE}/1602661600470/eSIM-banner-231024-_chat-card-460x288.webp`} alt=""/><div><h3>Chat with us</h3><p>Need more help getting your eSIM? Contact us any time.</p><div className="akp-card-actions"><button type="button" className="akh-btn akh-btn-outline" onClick={()=>window.dispatchEvent(new Event("stc-ai-open-chat"))}>Chat with stc AI</button><a className="akh-link" href="https://wa.me/96550055102" target="_blank" rel="noopener noreferrer">WhatsApp<Arrow/></a></div></div></article>
   </div>
  </div></section>

  <section className="akh-section" aria-labelledby="akp-esim-check"><div className="akh-shell akp-split">
   <div><p className="akh-eyebrow">Compatibility</p><h2 id="akp-esim-check">Does my phone support eSIM?</h2><p className="akh-lead">Most recent smartphones do. Choose your phone and follow the steps to check in under a minute.</p>
    <p className="akp-hint"><Icon name="help"/>Using an iPhone? You’ll need an eSIM for 5G Advanced.</p></div>
   <div className="akp-panel">
    <Tabs label="Phone brand" items={CHECKS.map(item=>({id:item.id,label:item.label}))} value={check} onChange={id=>{setCheck(id);setDone([]);}}/>
    <ol className="akp-checklist">{current.steps.map((step,i)=><li key={step}><label><input type="checkbox" checked={done.includes(i)} onChange={()=>toggle(i)}/><span className="akp-check" aria-hidden="true"><Icon name="check"/></span><span>{step}</span></label></li>)}</ol>
    <div className="akp-progress" aria-live="polite">{done.length===current.steps.length?<><Icon name="check"/>Great — if you found it, you’re ready for eSIM. <a className="akh-link" href="/en/ak-gnl?sim=esim">Get one now<Arrow/></a></>:<span className="akh-muted">{done.length}/{current.steps.length} steps checked</span>}</div>
   </div>
  </div></section>

  <FaqList items={faqs}/>
  <MoreServices current="esim"/>
  <HelpStrip/>
 </AkhShell>;
}

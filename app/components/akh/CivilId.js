"use client";

import {useState} from "react";
import {AkhShell,PageHero,FaqList,MoreServices,HelpStrip,SectionHead,Tabs,Icon,Arrow,OFFICIAL} from "./AkhUI";

const BASE="/media/cws/sites/stckw";
export const WEBSITE_STEPS=[
 "Click on “Update My Civil ID”.",
 "Enter your Civil ID number.",
 "You’ll receive a notification on your “Kuwait Mobile ID” app.",
 "Log in to the “Kuwait Mobile ID” app on your phone.",
 "Select “Authentication & Sign” from the bottom menu.",
 "Accept “Authentication” from Kuwait Telecommunication Company (stc).",
 "Enter your “Kuwait Mobile ID” app PIN to complete the request.",
 "Return to the stc website — you’ll be redirected to the confirmation screen.",
 "Confirm your information and your data will be updated.",
];
export const BRANCH_STEPS=["Find your nearest stc store.","Bring your valid Civil ID.","Our team will update your information for you."];
const FAQS=[
 {question:"Who needs to update their information?",answer:"Everyone with a mobile line has to update their information as per the instructions given by Kuwait’s Ministry of Communications."},
 {question:"What will happen if I fail to update?",answer:"Failing to update your Civil ID information with stc will lead to the disconnection of your line."},
 {question:"How can I update my Civil ID information?",answer:"You can use the website or visit a branch. It only takes a few simple steps."},
 {question:"How frequently should I update?",answer:"Every time you renew your Civil ID, you must update your information to enjoy continuous service. When your ID expires, we’ll send you an SMS reminder."},
];
export const MOBILE_ID=[["App Store","https://apps.apple.com/us/app/kuwait-mobile-id-%D9%87%D9%88%D9%8A%D8%AA%D9%8A/id1449712307","/cdn/images/App_store_en_1_0279e67706.svg"],["Google Play","https://play.google.com/store/apps/details?id=kw.gov.paci.PACIMobileID","/cdn/images/Google_play_en_1_8944fd5e69.svg"]];
export const UPDATE_URL=`${OFFICIAL}/en/update-civil-id`;

export default function CivilId({nav,routes}){
 const [channel,setChannel]=useState("website"),[ticked,setTicked]=useState([]);
 const steps=channel==="website"?WEBSITE_STEPS:BRANCH_STEPS;
 const toggle=i=>setTicked(list=>list.includes(i)?list.filter(x=>x!==i):[...list,i]);
 const progress=Math.round(ticked.length/steps.length*100);
 return <AkhShell nav={nav} routes={routes}>
  <PageHero crumb="Update Civil ID" eyebrow="Keep your line active" title="Update your Civil ID in a few simple steps" lead="Based on the decision issued by the Communications and Information Technology Regulatory Authority, please update your Civil ID information to avoid line disconnection."
   aside={<div className="akp-panel akp-req">
    <h2>Before you start</h2>
    <ul className="akp-req-list"><li><span><Icon name="id"/></span><div><strong>Valid Civil ID</strong><small>Your current, unexpired Civil ID.</small></div></li><li><span><Icon name="phone"/></span><div><strong>Kuwait Mobile ID app</strong><small>You must be registered on the app.</small></div></li></ul>
    <div className="akh-apps">{MOBILE_ID.map(([name,href,img])=><a key={name} href={href} target="_blank" rel="noopener noreferrer"><img src={img} alt={`Get Kuwait Mobile ID on ${name}`}/></a>)}</div>
    <a className="akh-btn akh-btn-coral akh-wide" href={UPDATE_URL} target="_blank" rel="noopener noreferrer">Update my Civil ID<Arrow/></a>
   </div>}>
   <div className="akp-alert"><Icon name="clock"/><span>Update every time you renew your Civil ID.</span></div>
  </PageHero>

  <section className="akh-section" aria-labelledby="akp-civil-how"><div className="akh-shell">
   <SectionHead id="akp-civil-how" eyebrow="How to update" title="Choose how you’d like to update" copy="Tick each step as you go — we’ll keep track of your progress."/>
   <div className="akp-channel">{[["website","Website",`${BASE}/1602637894970/website.svg`,"Online with Kuwait Mobile ID"],["branch","Branch",`${BASE}/1602637895862/branch.svg`,"In person at any stc store"]].map(([id,title,img,copy])=><button key={id} type="button" aria-pressed={channel===id} onClick={()=>{setChannel(id);setTicked([]);}}><img src={img} alt=""/><span><strong>{title}</strong><small>{copy}</small></span></button>)}</div>
   <div className="akp-guide">
    <div className="akp-progress-bar" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Steps completed"><i style={{width:`${progress}%`}}/></div>
    <ol className="akp-checklist is-numbered">{steps.map((step,i)=><li key={step}><label><input type="checkbox" checked={ticked.includes(i)} onChange={()=>toggle(i)}/><span className="akp-check" aria-hidden="true"><b>{i+1}</b><Icon name="check"/></span><span>{step}</span></label></li>)}</ol>
    <div className="akp-guide-foot">{channel==="website"?<><span className="akh-muted">Ready? It only takes a few minutes.</span><a className="akh-btn akh-btn-coral" href={UPDATE_URL} target="_blank" rel="noopener noreferrer">Update my Civil ID<Arrow/></a></>:<><span className="akh-muted">stc stores are located in every governorate.</span><a className="akh-btn akh-btn-coral" href="/en/ak-find-us">Find a store<Arrow/></a></>}</div>
   </div>
  </div></section>

  <FaqList items={FAQS}/>
  <MoreServices current="civil"/>
  <HelpStrip/>
 </AkhShell>;
}

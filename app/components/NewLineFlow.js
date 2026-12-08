"use client";
import {useEffect,useRef,useState} from "react";

export default function NewLineFlow({data,lang,onClose}){
 const [line,setLine]=useState(null),[variant,setVariant]=useState(0),[selected,setSelected]=useState(null);
 const ref=useRef(null),roaming=useRef(null),ar=lang==="ar";
 const screen=data.screens[line];
 const html=line?(screen?.variants[variant]||screen?.html||data.start):data.start;
 function back(){if(selected)setSelected(null);else if(line){setLine(null);setVariant(0);}else onClose();}
 useEffect(()=>{
  const previous=document.body.style.overflow;document.body.style.overflow="hidden";
  return()=>{document.body.style.overflow=previous;};
 },[]);
 useEffect(()=>{
  const el=ref.current;
  el.querySelectorAll('[data-testid^="gnl-choose-line-type-"],[class*="__filterTab"],[data-local-plan],[class$="__bundleCard"]').forEach(x=>{x.tabIndex=0;x.setAttribute("role","button");});
  el.querySelector("button,a,[tabindex='0']")?.focus();
  const key=e=>{
   if(e.key==="Escape"){e.preventDefault();back();}
   if((e.key==="Enter"||e.key===" ")&&e.target.getAttribute("role")==="button"){e.preventDefault();e.target.click();}
   if(e.key==="Tab"){
    const focusable=[...el.querySelectorAll('button,a[href],input,[tabindex="0"]')].filter(x=>x.getBoundingClientRect().height>0);
    const first=focusable[0],last=focusable.at(-1);
    if(e.shiftKey&&e.target===first){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&e.target===last){e.preventDefault();first?.focus();}
   }
  };
  el.addEventListener("keydown",key);
  return()=>el.removeEventListener("keydown",key);
 },[html,selected,line]);
 function click(e){
  const type=e.target.closest('[data-testid^="gnl-choose-line-type-"]');
  if(type){const key=type.dataset.testid.replace("gnl-choose-line-type-","");if(data.screens[key]){setLine(key);setVariant(0);}return;}
  const filter=e.target.closest('[class*="GNLChooseBundleScreen"][class*="__filterTab"]');
  if(filter){setVariant([...ref.current.querySelectorAll('[class*="GNLChooseBundleScreen"][class*="__filterTab"]')].indexOf(filter));return;}
  const roamFilter=e.target.closest('[class*="GNLChooseRoamingBundleScreen"][class*="__filterTab"]');
  if(roamFilter){
   const filters=[...ref.current.querySelectorAll('[class*="GNLChooseRoamingBundleScreen"][class*="__filterTab"]')],index=filters.indexOf(roamFilter);
   const activeClass=filters.flatMap(x=>[...x.classList]).find(x=>x.endsWith("__activeFilterTab"));
   filters.forEach(x=>{if(activeClass)x.classList.toggle(activeClass,x===roamFilter);x.setAttribute("aria-pressed",String(x===roamFilter));});
   ref.current.querySelectorAll('[class$="__bundleGroup"]').forEach(group=>group.hidden=index!==0&&group.querySelector('[class$="__bundleGroupTitle"]')?.textContent.trim()!==roamFilter.textContent.trim());
   return;
  }
  const roamCard=e.target.closest('[class*="GNLChooseRoamingBundleScreen"][class$="__bundleCard"]');
  if(roamCard){
   roaming.current=roamCard.outerHTML;
   ref.current.querySelectorAll('[class$="__bundleCard"]').forEach(x=>{x.style.outline=x===roamCard?"2px solid #4f008c":"";x.setAttribute("aria-pressed",String(x===roamCard));});
   const proceed=ref.current.querySelector('[class*="__footerAction"] button');
   if(proceed){proceed.disabled=false;[...proceed.classList].filter(c=>c.includes("__disabled")).forEach(c=>proceed.classList.remove(c));}
   return;
  }
  if(e.target.closest('[class*="__footerAction"] button')&&roaming.current){setSelected(roaming.current);return;}
  const choose=e.target.closest('[data-testid^="gnl-choose-this-plan-"],[data-testid^="gnl-bundle-more-info-"],[data-local-plan]');
  if(choose){
   e.preventDefault();
   const card=choose.hasAttribute("data-local-plan")?choose:choose.closest('[class*="Card"][class*="__root"]')||choose.parentElement.parentElement;
   const copy=card.cloneNode(true);copy.querySelectorAll("button,a").forEach(x=>x.remove());
   setSelected(copy.outerHTML);return;
  }
  if(e.target.closest('[class*="StcScreenHeader"] button,[class*="StcMultiStepFormHeader"] button'))back();
 }
 return <div className="local-gnl-overlay" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <aside className="local-gnl" ref={ref} role="dialog" aria-modal="true" aria-label={ar?"احصل على رقم جديد":"Get a new line"} onClick={click}>
   {selected?<div className="local-gnl-review">
    <button onClick={back} aria-label={ar?"رجوع":"Back"}>{ar?"رجوع ←":"← Back"}</button>
    <h2>{ar?"الباقة المختارة":"Selected plan"}</h2>
    <div dangerouslySetInnerHTML={{__html:selected}}/>
    <p>{ar?"هذه معاينة محلية للباقات المحفوظة. طلب الخط والتحقق من الهوية والدفع متاحة على موقع stc الرسمي.":"This is a local preview of the captured plans. Line orders, identity verification and payment are available on the official stc website."}</p>
    <a href={`https://www.stc.com.kw/${lang}/gnl`} target="_blank" rel="noopener noreferrer">{ar?"متابعة على موقع stc الرسمي":"Continue on the official stc website"} ↗</a>
   </div>:<div className="local-fragment" dangerouslySetInnerHTML={{__html:html}}/>}
  </aside>
 </div>;
}

"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {saveCart} from "../checkout/cart";
import AkBot3D from "../AkBot3D";
import "./pdp.css";

/*
 Product page (new design prototype), device-first and plan-first:
 - Top: gallery beside a complete buy panel (colour, storage, how to buy, term, plan, live total + calculation, add to cart),
   so a visitor can buy without scrolling.
 - Below: a dedicated plans section (all plans, side-by-side comparison, one-click "add with this plan"), then
   features, specs and FAQ for those still deciding.
 Every price is computed from the captured stc offer data (plan price + monthly device rent per term), the same numbers
 the cart and checkout use; "Add to cart" hands the exact selection to /en/estore/cart.
*/
const kd=n=>Number.isInteger(n)?String(n):Number(n).toFixed(3).replace(/\.?0+$/,"");
const SERVICE={angami:"Anghami","vas-osn-plus":"OSN+","stc TV":"stc TV",Viu:"Viu"};
const track=(event,detail={})=>{try{window.dispatchEvent(new CustomEvent("stc:analytics",{detail:{event,page:"pdp",...detail}}));}catch{}};
// opens stc AI with the page context: it starts with a brief of this device and the current selection, then continues the journey
const askAI=(question,context)=>{track("pdp_ask_ai",{question});window.dispatchEvent(new CustomEvent("akb-ask",{detail:{question,context}}));};
const gb=v=>{const m=String(v||"").match(/([\d.]+)\s*(TB|GB)/i);return m?Number(m[1])*(/tb/i.test(m[2])?1024:1):/unlimited/i.test(v)?1e6:0;};
const benefit=(p,re)=>p.benefits.find(b=>re.test(b.label))?.value||"";

const ICONS={
 shape:<path d="M7 3h7a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H7zM7 3v18M4 6v12"/>,
 screen:<path d="M3 5h8v14H3zM13 5h8v14h-8zM11 12h2"/>,
 ai:<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z"/>,
 camera:<path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"/>,
 battery:<path d="M3 8h15v8H3zM18 11h3v2h-3M6 11h7v2H6z"/>,
 shield:<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z M8.5 12l2.5 2.5 4.5-5"/>,
 truck:<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>,
 id:<path d="M3 5h18v14H3zM7 10h4M7 14h6M15 9h3v5h-3z"/>,
 track:<path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/>,
 check:<path d="M5 12.5l4.5 4.5L19 7.5"/>,
 play:<path d="M8 5l11 7-11 7z"/>,
 percent:<path d="M6 18L18 6M7.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM16.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"/>,
 arrow:<path d="M5 12h14M13 6l6 6-6 6"/>,
 chev:<path d="M6 9l6 6 6-6"/>,
 data:<path d="M4 18h3v-4H4zM10.5 18h3V10h-3zM17 18h3V6h-3z"/>,
 phone:<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>,
 globe:<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 2.5 15.3 0 18M12 3c-2.5 2.7-2.5 15.3 0 18"/>,
};
const Icon=({name,className="pdp-i"})=><svg className={className} viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;

export default function ProductPage({device,content}){
 const caps=device.capacities;
 const [capLabel,setCap]=useState(caps[0].label);
 const cap=caps.find(c=>c.label===capLabel)||caps[0];
 const firstBuyable=c=>(c.colours.find(x=>x.status!=="out_of_stock")||c.colours[0]).name;
 const [colourName,setColour]=useState(firstBuyable(caps[0]));
 const colour=cap.colours.find(c=>c.name===colourName)||cap.colours[0];
 const plans=useMemo(()=>[...cap.plans].sort((a,b)=>a.price-b.price),[cap]);
 const methods=[plans.length&&"plan",cap.zeed.length&&"zeed",cap.cashEligible&&"cash"].filter(Boolean);
 const [method,setMethod]=useState(methods[0]||"cash");
 const terms=[...new Set(plans.flatMap(p=>p.terms.map(t=>t.months)))].sort((a,b)=>a-b);
 const [months,setMonths]=useState(terms.at(-1)||24);
 const [planId,setPlanId]=useState(plans[0]?.id);
 const [zeedMonths,setZeedMonths]=useState(cap.zeed.at(-1)?.months);
 const [view,setView]=useState("device"),[calc,setCalc]=useState(false),[specsOpen,setSpecsOpen]=useState(false),[faq,setFaq]=useState(0),[bar,setBar]=useState(false);
 const buyBtn=useRef(null);

 // keep every choice valid when storage changes
 useEffect(()=>{if(!cap.colours.some(c=>c.name===colourName))setColour(firstBuyable(cap));if(!methods.includes(method))setMethod(methods[0]);if(!cap.zeed.some(z=>z.months===zeedMonths))setZeedMonths(cap.zeed.at(-1)?.months);},[capLabel]);

 const priceOf=(p,m=months)=>{const t=p.terms.find(x=>x.months===m)||p.terms.at(-1);return {months:t.months,rent:t.rent,monthly:p.price+t.rent};};
 const plan=plans.find(p=>p.id===planId)||plans[0];
 const zeed=cap.zeed.find(z=>z.months===zeedMonths)||cap.zeed.at(-1);
 const fromOf=c=>Math.min(...c.plans.flatMap(p=>p.terms.map(t=>p.price+t.rent)));
 const fromMonthly=Math.min(...caps.map(fromOf)),fromZeed=Math.min(...caps.flatMap(c=>c.zeed.map(z=>z.rent)));
 const lowest=plans.length?plans.reduce((a,b)=>priceOf(b).monthly<priceOf(a).monthly?b:a):null;
 const mostData=plans.length?plans.reduce((a,b)=>gb(benefit(b,/internet/i))>gb(benefit(a,/internet/i))?b:a):null;
 const soldOut=colour.status==="out_of_stock",preorder=colour.status==="preorder";

 const sel=method==="plan"&&plan?{kind:"plan",title:plan.name,...priceOf(plan)}
  :method==="zeed"&&zeed?{kind:"zeed",title:"zeed on your current line",months:zeed.months,monthly:zeed.rent}
  :{kind:"cash",title:"Device only",cash:cap.cash};

 const addToCart=(from,override)=>{
  if(soldOut)return;
  const m=override||{method,planId:plan?.id,months:sel.months};
  const purchase=m.method==="plan"?{type:"plan",planId:m.planId,months:m.months}:m.method==="zeed"?{type:"zeed",months:zeed.months}:{type:"cash"};
  saveCart({route:device.route,capacity:cap.label,colour:colour.name,purchase,number:"standard",from:"product"});
  track("device_added_to_cart",{from,device_id:device.id,colour:colour.name,capacity:cap.label,purchase_type:purchase.type,plan_id:purchase.planId||"",period:purchase.months||null});
  location.href="/en/estore/cart";
 };
 const aiContext=()=>({type:"device",route:device.route,name:content.name,colour:colour.name,capacity:cap.label,brief:[
  content.intro,
  content.highlights.map(h=>`${h.value} ${h.label}`).join(" · "),
  `${colour.name}, ${cap.label}${ram?` (${ram})`:""}: ${colour.status==="out_of_stock"?"out of stock":colour.status==="preorder"?"pre-order":"in stock"}`,
  `With a plan from KD ${kd(fromOf(cap))}/mo${cap.zeed.length?`, 0% zeed from KD ${kd(Math.min(...cap.zeed.map(z=>z.rent)))}/mo`:""}${cap.cashEligible?`, or KD ${kd(cap.cash)} outright`:""}`,
  sel.cash?`You’ve picked: device only, KD ${kd(sel.cash)}`:`You’ve picked: ${sel.title}, KD ${kd(sel.monthly)}/mo for ${sel.months} months`,
  "Every Always ON plan includes stc TV, OSN+, Viu and Anghami"]});
 const ask=question=>askAI(question,aiContext());
 const go=id=>{document.getElementById(id)?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});};
 const pick=c=>{setView("device");setColour(c.name);};

 // sticky buy bar appears once the panel's own "Add to cart" button has scrolled away
 useEffect(()=>{
  let raf=0;const check=()=>{raf=0;const r=buyBtn.current?.getBoundingClientRect();setBar(Boolean(r&&(r.bottom<0||r.top>innerHeight)&&scrollY>300));};
  const on=()=>{if(!raf)raf=requestAnimationFrame(check);};
  addEventListener("scroll",on,{passive:true});addEventListener("resize",on);check();
  return()=>{cancelAnimationFrame(raf);removeEventListener("scroll",on);removeEventListener("resize",on);};
 },[]);
 useEffect(()=>{document.documentElement.classList.toggle("pdp-bar-on",bar);return()=>document.documentElement.classList.remove("pdp-bar-on");},[bar]); // lifts the stc AI launcher above the bar

 const gallery=[...new Map(cap.colours.map(c=>[c.image,c])).values()];
 const mainImage=view==="campaign"?content.campaign.image:colour.image||device.image;
 const ram=content.ram?.[cap.label];
 const benefitLabels=[...new Set(plans.flatMap(p=>p.benefits.map(b=>b.label)))];
 const priceLine=sel.cash?`KD ${kd(sel.cash)}`:`KD ${kd(sel.monthly)}/mo`;

 const CTA=({from,refEl,className=""})=>soldOut
  ?<button type="button" ref={refEl} className={`pdp-btn ${className}`} onClick={()=>ask(`Notify me when the ${content.name} ${colour.name} ${cap.label} is back in stock`)}>Notify me when available</button>
  :<button type="button" ref={refEl} className={`pdp-btn ${className}`} onClick={()=>addToCart(from)}>{preorder?"Pre-order now":"Add to cart"}<Icon name="arrow"/></button>;

 return <main className="pdp" data-ask-ai>
  <nav className="pdp-crumbs" aria-label="Breadcrumb"><a href="/en">Home</a><span>/</span><a href="/en/e-store/grid/smartphone">Smartphones</a><span>/</span><b>{content.name}</b></nav>

  {/* ================= device + buy panel ================= */}
  <section className="pdp-top" aria-labelledby="pdp-title">
   <div className="pdp-left">
    <div className="pdp-gallery">
     <div className={`pdp-stage ${view==="campaign"?"is-campaign":""}`}>
      {device.badge&&<span className="pdp-badge">{/new/i.test(device.badge)?"New":device.badge}</span>}
      <img key={mainImage} src={mainImage} alt={view==="campaign"?content.campaign.alt:`${content.name} in ${colour.name}`}/>
     </div>
     <div className="pdp-thumbs" role="group" aria-label="Product images">
      {gallery.map(c=><button type="button" key={c.image} className={view==="device"&&colour.image===c.image?"is-on":""} onClick={()=>pick(c)} aria-label={`Show ${c.name}`}><img src={c.image} alt=""/></button>)}
      <button type="button" className={view==="campaign"?"is-on":""} onClick={()=>setView("campaign")} aria-label="Show campaign image"><img src={content.campaign.image} alt=""/></button>
     </div>
    </div>
    <ul className="pdp-highlights">{content.highlights.map(h=><li key={h.label}><strong>{h.value}</strong><span>{h.label}</span></li>)}</ul>
    <a className="pdp-textlink" href="#pdp-specs" onClick={e=>{e.preventDefault();setSpecsOpen(true);go("pdp-specs");}}>View all specifications <Icon name="arrow"/></a>
   </div>

   <div className="pdp-panel">
    <header className="pdp-title">
     <small className="pdp-eyebrow">{content.eyebrow}</small>
     <h1 id="pdp-title">{content.name}</h1>
     <p className="pdp-tagline">{content.tagline}</p>
     <div className="pdp-meta"><span className={`pdp-stock ${soldOut?"is-out":preorder?"is-pre":""}`}><i/>{soldOut?"Out of stock":preorder?"Pre-order":"In stock"}</span><span className="pdp-from">From <b>KD {kd(fromMonthly)}/mo</b> with a plan</span></div>
    </header>

    <ul className="pdp-perks">
     <li><Icon name="play"/><span>stc TV, OSN+, Viu & Anghami included</span></li>
     <li><Icon name="percent"/><span>0% zeed from KD {kd(fromZeed)}/mo</span></li>
     <li><Icon name="truck"/><span>Delivery or store pickup</span></li>
     <li><Icon name="id"/><span>Secure Civil ID checkout</span></li>
    </ul>

    <div className="pdp-block">
     <h2 className="pdp-bh">Colour <b>{colour.name}</b></h2>
     <div className="pdp-swatches">{cap.colours.map(c=><button type="button" key={c.name} className={c.name===colour.name?"is-on":""} style={{"--sw":c.code||"#ddd"}} onClick={()=>pick(c)} aria-label={`${c.name}${c.status==="out_of_stock"?", out of stock":""}`} aria-pressed={c.name===colour.name}><i/><span>{c.name}</span></button>)}</div>
    </div>

    <div className="pdp-block">
     <h2 className="pdp-bh">Storage {ram&&<em>{ram}</em>}</h2>
     <div className="pdp-storage">{caps.map(c=>{const m=fromOf(c);return <button type="button" key={c.label} className={c.label===cap.label?"is-on":""} aria-pressed={c.label===cap.label} onClick={()=>setCap(c.label)}><strong>{c.label}</strong><span>{Number.isFinite(m)?`from KD ${kd(m)}/mo`:`KD ${kd(c.cash)}`}</span></button>;})}</div>
    </div>

    <div className="pdp-block">
     <h2 className="pdp-bh">How would you like to buy?</h2>
     <div className="pdp-seg" role="radiogroup" aria-label="How to buy">
      {methods.includes("plan")&&<button type="button" role="radio" aria-checked={method==="plan"} className={method==="plan"?"is-on":""} onClick={()=>{setMethod("plan");track("pdp_method",{method:"plan"});}}><b>New plan</b><small>Device + plan</small></button>}
      {methods.includes("zeed")&&<button type="button" role="radio" aria-checked={method==="zeed"} className={method==="zeed"?"is-on":""} onClick={()=>{setMethod("zeed");track("pdp_method",{method:"zeed"});}}><b>Keep my plan</b><small>0% zeed</small></button>}
      {methods.includes("cash")&&<button type="button" role="radio" aria-checked={method==="cash"} className={method==="cash"?"is-on":""} onClick={()=>{setMethod("cash");track("pdp_method",{method:"cash"});}}><b>Device only</b><small>Pay in full</small></button>}
     </div>
    </div>

    {method==="plan"&&<div className="pdp-block">
     <div className="pdp-bh-row"><h2 className="pdp-bh">Recommended plans</h2>
      <div className="pdp-terms" role="radiogroup" aria-label="Commitment">{terms.map(m=><button type="button" role="radio" aria-checked={m===months} key={m} className={m===months?"is-on":""} onClick={()=>setMonths(m)}>{m} months</button>)}</div></div>
     <div className="pdp-planlist" role="radiogroup" aria-label="Plans">{plans.map(p=>{const pr=priceOf(p),on=p.id===plan.id;return <button type="button" role="radio" aria-checked={on} key={p.id} className={`pdp-planrow ${on?"is-on":""}`} onClick={()=>{setPlanId(p.id);track("pdp_plan_selected",{plan:p.name,months:pr.months,monthly:pr.monthly});}}>
      <i className="pdp-radio" aria-hidden="true"/>
      <span className="pdp-planrow-main"><b>{p.name}{p===mostData&&<em>Most data</em>}{p===lowest&&p!==mostData&&<em className="is-alt">Lowest price</em>}</b>
       <span className="pdp-planrow-spec"><span><Icon name="data"/>{benefit(p,/internet/i)}</span><span><Icon name="phone"/>{benefit(p,/min/i)} mins</span>{benefit(p,/roaming/i)&&<span><Icon name="globe"/>{benefit(p,/roaming/i)} roaming</span>}</span></span>
      <span className="pdp-planrow-price"><strong>KD {kd(pr.monthly)}</strong><small>/mo</small></span>
     </button>;})}</div>
     <button type="button" className="pdp-textlink" onClick={()=>go("pdp-plans")}>Compare all plan details <Icon name="arrow"/></button>
    </div>}

    {method==="zeed"&&<div className="pdp-block">
     <h2 className="pdp-bh">Monthly instalments <em>0% interest</em></h2>
     <div className="pdp-zeed" role="radiogroup" aria-label="Instalments">{cap.zeed.map(z=><button type="button" role="radio" aria-checked={z.months===zeed.months} key={z.months} className={z.months===zeed.months?"is-on":""} onClick={()=>setZeedMonths(z.months)}><span>{z.months} months</span><strong>KD {kd(z.rent)}<small>/mo</small></strong></button>)}</div>
     <p className="pdp-note">Added to your current stc bill. Your plan and number stay the same.</p>
    </div>}

    {method==="cash"&&<div className="pdp-block"><p className="pdp-note">One payment, no commitment. Pair it with any stc plan whenever you like.</p></div>}

    {/* live total */}
    <div className="pdp-totalbox">
     <div className="pdp-totalrow">
      <div><small>{sel.cash?"Total":"Total monthly"}</small><strong>{sel.cash?`KD ${kd(sel.cash)}`:<>KD {kd(sel.monthly)}<span>/mo</span></>}</strong>{!sel.cash&&<em>for {sel.months} months</em>}</div>
      <button type="button" className="pdp-calc" aria-expanded={calc} onClick={()=>setCalc(v=>!v)}>{calc?"Hide":"Show"} calculation <Icon name="chev" className={`pdp-i ${calc?"is-up":""}`}/></button>
     </div>
     {calc&&<dl className="pdp-calcbox">
      <div><dt>{content.name}, {colour.name}, {cap.label}</dt><dd>{sel.kind==="plan"?`KD ${kd(sel.rent)}/mo`:sel.kind==="zeed"?`KD ${kd(sel.monthly)}/mo`:`KD ${kd(sel.cash)}`}</dd></div>
      {sel.kind==="plan"&&<div><dt>{plan.name} plan</dt><dd>KD {kd(plan.price)}/mo</dd></div>}
      {sel.kind!=="cash"&&<div><dt>Term</dt><dd>{sel.months} months</dd></div>}
      {sel.kind!=="cash"&&<div className="is-sum"><dt>Total over {sel.months} months</dt><dd>KD {kd(sel.monthly*sel.months)}</dd></div>}
      {sel.kind!=="cash"&&<p>An advance payment of monthly bills may apply at checkout.</p>}
     </dl>}
     <CTA from="panel" refEl={buyBtn} className="is-wide"/>
     <button type="button" className="pdp-ask" onClick={()=>ask(`Which plan suits me best with the ${content.name}?`)}><AkBot3D size={40} still/><span><b>Need help choosing?</b> Ask stc AI</span></button>
    </div>
   </div>
  </section>

  {/* ================= section tabs ================= */}
  <nav className="pdp-tabs" aria-label="On this page">{[["pdp-plans","Plans"],["pdp-features","Features"],["pdp-specs","Specifications"],["pdp-faq","FAQ"]].map(([id,label])=><a key={id} href={`#${id}`} onClick={e=>{e.preventDefault();go(id);}}>{label}</a>)}</nav>

  {/* ================= plans ================= */}
  <section className="pdp-plans-sec" id="pdp-plans" aria-labelledby="pdp-plans-title">
   <header className="pdp-head"><small>Plans for {content.name}</small><h2 id="pdp-plans-title">One monthly price. Phone and plan together.</h2><p>Prices for {cap.label}. Pick a term, then add the {content.name} with the plan that fits you.</p></header>
   <div className="pdp-plans-tools">
    <div className="pdp-terms is-lg" role="radiogroup" aria-label="Commitment">{terms.map(m=><button type="button" role="radio" aria-checked={m===months} key={m} className={m===months?"is-on":""} onClick={()=>setMonths(m)}>{m} months</button>)}</div>
    <div className="pdp-storage-mini" role="radiogroup" aria-label="Storage">{caps.map(c=><button type="button" role="radio" aria-checked={c.label===cap.label} key={c.label} className={c.label===cap.label?"is-on":""} onClick={()=>setCap(c.label)}>{c.label}</button>)}</div>
   </div>
   <div className="pdp-plans">{plans.map(p=>{const pr=priceOf(p),on=method==="plan"&&p.id===plan.id;return <article key={p.id} className={`pdp-plan ${p===mostData?"is-feature":""} ${on?"is-on":""}`}>
    {(p===lowest||p===mostData)&&<span className="pdp-tag">{p===mostData?"Most data":"Lowest price"}</span>}
    <h3>{p.name}</h3>
    <div className="pdp-plan-price"><strong><small>KD</small>{kd(pr.monthly)}</strong><span>/mo for {pr.months} months</span></div>
    <p className="pdp-split">Plan KD {kd(p.price)} + device KD {kd(pr.rent)}</p>
    <ul>{p.benefits.map(b=><li key={b.label}><Icon name="check"/><span><b>{b.value}</b> {b.label}</span></li>)}</ul>
    {p.freeServices.length>0&&<div className="pdp-free"><small>Included at no extra cost</small><span>{p.freeServices.map(s=><i key={s}>{SERVICE[s]||s}</i>)}</span></div>}
    <div className="pdp-plan-cta">
     <button type="button" className={`pdp-btn ${p===mostData?"":"is-ghost"}`} disabled={soldOut} onClick={()=>{setMethod("plan");setPlanId(p.id);addToCart("plans_section",{method:"plan",planId:p.id,months:pr.months});}}>Add with this plan</button>
     <small>Total KD {kd(pr.monthly*pr.months)} over {pr.months} months</small>
    </div>
   </article>;})}</div>

   <div className="pdp-compare" role="region" aria-label="Plan comparison" tabIndex={0}><table>
    <caption>Compare plans · {cap.label} · {months} months</caption>
    <thead><tr><th scope="col">Plan</th>{plans.map(p=><th scope="col" key={p.id}>{p.name}</th>)}</tr></thead>
    <tbody>
     <tr className="is-strong"><th scope="row">Monthly total</th>{plans.map(p=><td key={p.id}>KD {kd(priceOf(p).monthly)}</td>)}</tr>
     <tr><th scope="row">Plan + device</th>{plans.map(p=><td key={p.id}>KD {kd(p.price)} + {kd(priceOf(p).rent)}</td>)}</tr>
     {benefitLabels.map(l=><tr key={l}><th scope="row">{l}</th>{plans.map(p=><td key={p.id}>{p.benefits.find(b=>b.label===l)?.value||"–"}</td>)}</tr>)}
     <tr><th scope="row">Entertainment</th>{plans.map(p=><td key={p.id}>{p.freeServices.map(s=>SERVICE[s]||s).join(", ")||"–"}</td>)}</tr>
     <tr><th scope="row">Total over term</th>{plans.map(p=><td key={p.id}>KD {kd(priceOf(p).monthly*priceOf(p).months)}</td>)}</tr>
    </tbody></table></div>

   <div className="pdp-alt">
    {cap.zeed.length>0&&<article><span><Icon name="percent"/></span><div><h3>Happy with your plan?</h3><p>Get the {content.name} on 0% zeed from <b>KD {kd(Math.min(...cap.zeed.map(z=>z.rent)))}/mo</b>, added to your current line.</p></div><button type="button" className="pdp-btn is-ghost" onClick={()=>{setMethod("zeed");go("pdp-title");}}>Choose zeed</button></article>}
    {cap.cashEligible&&<article><span><Icon name="check"/></span><div><h3>Prefer to pay once?</h3><p>Buy the device outright for <b>KD {kd(cap.cash)}</b>, no commitment.</p></div><button type="button" className="pdp-btn is-ghost" onClick={()=>{setMethod("cash");go("pdp-title");}}>Device only</button></article>}
   </div>
  </section>

  {/* ================= campaign ================= */}
  <section className="pdp-offer" aria-label={content.tagline}>
   <div className="pdp-offer-copy"><small>Only with stc</small><h2>{content.tagline}</h2><p>{content.intro}</p>
    <button type="button" className="pdp-btn is-light" onClick={()=>go("pdp-title")}>Get yours <Icon name="arrow"/></button></div>
   <button type="button" className="pdp-offer-img" onClick={()=>go("pdp-title")} aria-label="Get yours"><img src={content.campaign.image} alt={content.campaign.alt} loading="lazy"/></button>
  </section>

  {/* ================= features ================= */}
  <section className="pdp-features" id="pdp-features" aria-labelledby="pdp-feat-title">
   <header className="pdp-head is-light"><small>Why you’ll love it</small><h2 id="pdp-feat-title">Made to unfold more</h2></header>
   <div className="pdp-feature-grid">{content.features.map(f=><article key={f.title}><span><Icon name={f.icon}/></span><h3>{f.title}</h3><p>{f.text}</p></article>)}</div>
  </section>

  {/* ================= how buying works ================= */}
  <section className="pdp-how" aria-labelledby="pdp-how-title">
   <header className="pdp-head"><small>Easy from start to finish</small><h2 id="pdp-how-title">How buying works</h2></header>
   <ol><li><i>1</i><b>Choose</b><span>Pick your colour, storage and plan. Everything carries to your cart.</span></li>
    <li><i>2</i><b>Verify</b><span>Sign in with your mobile and a one-time code, or verify with your Civil ID.</span></li>
    <li><i>3</i><b>Receive</b><span>Home delivery or store pickup. Follow every step on order tracking.</span></li></ol>
  </section>

  {/* ================= specs ================= */}
  <section className="pdp-specs" id="pdp-specs" aria-labelledby="pdp-specs-title">
   <header className="pdp-head"><small>Technical details</small><h2 id="pdp-specs-title">Specifications</h2></header>
   <div className={`pdp-spec-grid ${specsOpen?"is-open":""}`}>{content.specGroups.map(g=><article key={g.title}><h3>{g.title}</h3><dl>{g.rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></article>)}</div>
   <button type="button" className="pdp-textlink" aria-expanded={specsOpen} onClick={()=>setSpecsOpen(v=>!v)}>{specsOpen?"Show fewer specs":"Show all specs"} <Icon name="chev" className={`pdp-i ${specsOpen?"is-up":""}`}/></button>
   <p className="pdp-source">Specifications from {content.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a>)}. Prices, plans and stock from stc.</p>
  </section>

  {/* ================= FAQ + final CTA ================= */}
  <section className="pdp-faq" id="pdp-faq" aria-labelledby="pdp-faq-title">
   <header className="pdp-head"><small>Good to know</small><h2 id="pdp-faq-title">Questions, answered</h2></header>
   <div className="pdp-qas">{content.faqs.map((f,i)=><div key={f.q} className={`pdp-qa ${faq===i?"is-open":""}`}><h3><button type="button" aria-expanded={faq===i} aria-controls={`pdp-a${i}`} onClick={()=>setFaq(faq===i?-1:i)}>{f.q}<Icon name="chev"/></button></h3><p id={`pdp-a${i}`} hidden={faq!==i}>{f.a}</p></div>)}</div>
   <div className="pdp-final"><img src={colour.image||device.image} alt=""/><div><h2>Ready to unfold?</h2><p>{colour.name} · {cap.label} · {sel.title} · {priceLine}</p></div><CTA from="final" className="is-light"/></div>
  </section>

  {/* ================= sticky buy bar ================= */}
  <div className={`pdp-bar ${bar?"is-on":""}`} aria-hidden={!bar}>
   <img src={colour.image||device.image} alt=""/>
   <div><strong>{content.name}</strong><span>{colour.name} · {cap.label} · {sel.title}</span></div>
   <b className="pdp-bar-price">{sel.cash?`KD ${kd(sel.cash)}`:<>KD {kd(sel.monthly)}<small>/mo</small></>}</b>
   <button type="button" className="pdp-btn" tabIndex={bar?0:-1} onClick={()=>soldOut?go("pdp-title"):addToCart("sticky_bar")}>{soldOut?"Options":"Add to cart"}</button>
  </div>
 </main>;
}

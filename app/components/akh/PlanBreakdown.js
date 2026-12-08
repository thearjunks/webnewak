"use client";
import {money} from "./planPricing";
import "./plan-builder.css";

/* Price breakdown for Customize Your Plan, shared by the page builder and the stc AI chat (same look, same numbers). */
const P={"gift": "M4 10h16v11H4zM3 6h18v4H3zM12 6v15M12 6C5 7 5 1 9 3l3 3Zm0 0c7 1 7-5 3-3l-3 3Z", "help": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2-12a2.5 2.5 0 1 1 4 2c-2 1-2 2-2 3m0 3h.01", "sim": "M8 3h8l4 4v14H4V7zM8 11h8v6H8zM12 11v6"};
const Icon=({name})=> <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name]}/></svg>;
export default function Breakdown({price,onEdit,compact=false}){
 if(!price.ready)return <div className="pb-sum-empty"><Icon name="sim"/><p>Pick a plan to see your price build up here.</p></div>;
 const groups=[...new Set(price.rows.map(r=>r.group))];
 return <div className={`pb-break ${compact?"is-compact":""}`}>
  {groups.map(g=><div key={g} className="pb-break-group">
   <div className="pb-break-head"><span>{g}</span>{onEdit&&<button type="button" className="pb-edit" onClick={()=>onEdit(g==="Plan"?"plan":"options")}>Edit</button>}</div>
   {price.rows.filter(r=>r.group===g).map(r=><div key={r.id} className={`pb-row is-${r.billing}`}>
    <span><strong>{r.label}</strong><small>{r.detail}</small></span>
    <b>{r.billing==="checkout"?"At checkout":r.amount==null?"":r.amount<0?`− KD ${money(-r.amount)}`:r.amount===0?(r.id==="fulfilment"?"—":"Included"):`${r.from?"from ":""}KD ${money(r.amount)}`}{r.billing==="monthly"&&r.amount>0?<em>/mo</em>:null}</b>
   </div>)}
  </div>)}
  <div className="pb-totals">
   <div className="pb-total"><span>Due today</span><strong aria-live="polite">KD {money(price.dueToday)}</strong></div>
   {price.monthly>0&&<div className="pb-sub"><span>Then monthly</span><b>KD {money(price.monthly)}</b></div>}
   {price.renewal&&<div className="pb-sub"><span>Renews every {price.renewal.every>1?`${price.renewal.every} months`:"month"}</span><b>KD {money(price.renewal.amount)}</b></div>}
   {price.commitment&&<div className="pb-sub"><span>Commitment</span><b>{price.commitment}</b></div>}
   {price.savings>0&&<div className="pb-save"><Icon name="gift"/>You save KD {money(price.savings)}</div>}
  </div>
  {!compact&&price.notes.map(n=><p key={n} className="pb-note"><Icon name="help"/>{n}</p>)}
 </div>;
}

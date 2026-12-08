"use client";
import {useState} from "react";

/*
 stc AI recharge & bill payment: understanding what the customer typed (typos, spacing, Arabic keywords, numbers
 written with spaces or +965), plus the chat cards for one line or several lines on a Civil ID.
*/
const kd=n=>Number.isInteger(n)?String(n):Number(n).toFixed(3).replace(/\.?0+$/,"");
export const fmtMobile=m=>`${m.slice(0,4)} ${m.slice(4)}`;

// small edit distance, so "recahrge", "rechage", "bil", "postpiad" still match
function lev(a,b){if(Math.abs(a.length-b.length)>2)return 9;const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);}
 return d[a.length][b.length];}
// Avoid common conversational words such as "does" and "will" being fuzzy-matched
// to payment terms ("dues" and "bill"). Their explicit typo variants are already listed.
const EXACT_ONLY=new Set(["bill","bills","dues"]);
const like=(w,words)=>words.some(k=>w===k||(!EXACT_ONLY.has(k)&&w.length>=4&&k.length>=4&&lev(w,k)<=(k.length>=7?2:1)));
const RECHARGE=["recharge","recharging","topup","refill","reload","recharged","شحن","تعبئة","تعبئه","اشحن"];
const BILL=["bill","bills","bil","bils","invoice","outstanding","dues","settle","fatoora","فاتورة","فاتوره","فواتير","سداد","مستحقات"];
const PREPAID=["prepaid","مسبق","مسبقة"],POSTPAID=["postpaid","فاتورة"];

/* Returns null when the message isn't about recharge / bill payment, else
   {intent:"recharge"|"bill"|null, lineType, mobile, civilId, all, problem} */
export function parsePay(raw,{expecting=false}={}){
 const q=String(raw||"").toLowerCase()
  .replace(/(\d)[\s.-]+(?=\d)/g,"$1")                       // "5174 5295", "5174-5295"
  .replace(/\btop[\s-]*up\b/g,"topup").replace(/\bre[\s-]+charge/g,"recharge")
  .replace(/\bpre[\s-]+paid\b/g,"prepaid").replace(/\bpost[\s-]+paid\b/g,"postpaid");
 const words=q.split(/[^a-z0-9؀-ۿ]+/).filter(Boolean);
 const digits=[...q.matchAll(/(?:\+|00)?\d+/g)].map(m=>m[0].replace(/^(?:\+|00)/,"")).map(d=>d.replace(/^965(?=\d{8}$)/,""));
 const mobile=digits.find(d=>/^[4569]\d{7}$/.test(d))||"",civilId=digits.find(d=>/^\d{12}$/.test(d))||"";
 const odd=!mobile&&!civilId&&digits.find(d=>d.length>=6&&d.length<=13);
 const prepaid=words.some(w=>like(w,PREPAID)),postpaid=words.some(w=>like(w,POSTPAID))&&!prepaid;
 const recharge=words.some(w=>like(w,RECHARGE))||/\btop ?up|\bcharge (my|the|this)\b/.test(q);
 const bill=words.some(w=>like(w,BILL))||((prepaid||postpaid)&&/\b(pay|paying|payment)\b/.test(q))||((mobile||civilId)&&/\b(pay|paying|payment)\b/.test(q))||/\b(pay|paying|payment|pymnt|paymnt)\b.*\b(line|number|mobile|account|due|postpaid|prepaid)\b|\bquick ?pay\b|\bamount due\b|\bpending (bill|payment)\b|\bi owe\b/.test(q);
 const plansTalk=/\b(plans?|bundles?|offers?|packages?|packs?)\b/.test(q)&&!mobile&&!civilId&&!bill;
 const isPay=((recharge||bill)&&!(plansTalk&&recharge))||Boolean(civilId&&/\bcivil|\bid\b|البطاقة|المدني/.test(q));
 if(!isPay&&!(expecting&&(mobile||civilId||odd||prepaid||postpaid)))return null;
 return {intent:recharge&&!bill?"recharge":bill&&!recharge?"bill":recharge?"recharge":null,
  lineType:prepaid?"prepaid":postpaid?"postpaid":null,mobile,civilId,
  all:/\b(all|every|each)\b.*\b(numbers?|lines?)\b|\b(numbers|lines)\b.*\ball\b/.test(q),
  problem:odd?(odd.length<8?`That number has ${odd.length} digits. Kuwait mobile numbers have 8 digits, and a Civil ID has 12. Could you check it?`:odd.length===8?`${odd} doesn’t look like a Kuwait mobile number (they start with 4, 5, 6 or 9). Could you check it?`:`That number has ${odd.length} digits. A Civil ID has 12 digits and a mobile number has 8. Could you check it?`):""};
}

const Tag=({type})=><span className={`akpy-tag is-${type}`}>{type==="prepaid"?"Prepaid":"Postpaid"}</span>;

/* One line: number, type, what's due, pay / recharge. Prepaid can change the recharge amount. */
export function PayLine({line,onPay,done}){
 const pre=line.type==="prepaid",[amount,setAmount]=useState(line.amount),[busy,setBusy]=useState(false);
 const options=pre?[...new Set([line.amount,3,5,10,20])].sort((a,b)=>a-b):[];
 return <article className="akg-card akpy-card">
  <header><div><small>{pre?"Prepaid recharge":"Postpaid bill payment"}</small><Tag type={line.type}/></div></header>
  <div className="akpy-num"><small>Mobile number</small><strong>{fmtMobile(line.mobile)}</strong><span>{pre?"Active prepaid line":"Postpaid line"} · {line.product}</span></div>
  <div className="akpy-due"><div><small>{pre?"Recharge amount":"Amount due"}</small><span>{pre?(amount===line.amount?"Based on your active bundle":"Your chosen amount"):"Pending bill"}</span></div><strong>KD {kd(amount)}</strong></div>
  {pre&&<div className="akpy-amounts" role="radiogroup" aria-label="Recharge amount">{options.map(v=><button type="button" role="radio" aria-checked={v===amount} key={v} className={v===amount?"is-on":""} disabled={done} onClick={()=>setAmount(v)}>KD {v}</button>)}</div>}
  <button type="button" className="akg-btn akpy-cta" disabled={busy||done} onClick={async()=>{setBusy(true);try{await onPay([{mobile:line.mobile,...(pre?{amount}:{})}],amount);}finally{setBusy(false);}}}>{done?"Payment link created":pre?`Recharge now · KD ${kd(amount)}`:`Pay bill now · KD ${kd(amount)}`}</button>
 </article>;
}

/* Several lines (Civil ID): choose the numbers, see the total, pay all or the selected ones. */
export function PayLines({lines,onPay,done}){
 const payable=lines.filter(l=>l.amount>0),[sel,setSel]=useState(()=>new Set(payable.map(l=>l.mobile))),[busy,setBusy]=useState(false);
 const chosen=payable.filter(l=>sel.has(l.mobile)),total=Math.round(chosen.reduce((s,l)=>s+l.amount,0)*1000)/1000,all=chosen.length===payable.length;
 const word=chosen.every(l=>l.type==="prepaid")?"Recharge":chosen.every(l=>l.type==="postpaid")?"Pay":"Pay";
 const toggle=m=>setSel(s=>{const n=new Set(s);n.has(m)?n.delete(m):n.add(m);return n;});
 return <article className="akg-card akpy-card">
  <header><div><strong>Your associated mobile numbers</strong><small>Select the number(s) you want to recharge or pay for.</small></div></header>
  <ul className="akpy-list">{lines.map(l=>{const off=!(l.amount>0);return <li key={l.mobile}><label className={off?"is-off":""}>
   <input type="checkbox" checked={sel.has(l.mobile)} disabled={off||done} onChange={()=>toggle(l.mobile)}/>
   <span className="akpy-li"><b>{fmtMobile(l.mobile)}</b><span><Tag type={l.type}/> {l.type==="prepaid"?"Recharge amount":"Outstanding bill"}</span></span>
   <strong>{off?"Nothing due":`KD ${kd(l.amount)}`}</strong></label></li>;})}</ul>
  <div className="akpy-due"><div><small>Selected total</small><span>{chosen.length} of {payable.length} number{payable.length>1?"s":""}</span></div><strong>KD {kd(total)}</strong></div>
  <button type="button" className="akg-btn akpy-cta" disabled={busy||done||!chosen.length} onClick={async()=>{setBusy(true);try{await onPay(chosen.map(l=>({mobile:l.mobile})),total);}finally{setBusy(false);}}}>
   {done?"Payment link created":!chosen.length?"Select at least one number":all&&payable.length>1?`${word} all · KD ${kd(total)}`:`Continue to payment · KD ${kd(total)}`}</button>
 </article>;
}

"use client";
import {useEffect,useRef,useState} from "react";
/* Shared helpers and small SVG charts for the CRM. No chart library: every chart is a few lines of SVG. */
export async function api(url,body,method){
 const r=await fetch(url,{method:method||(body?"POST":"GET"),credentials:"same-origin",headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined,cache:"no-store"});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||"Request failed."),{status:r.status});return d;
}
export const KW="Asia/Kuwait";
export const hm=v=>v?new Intl.DateTimeFormat("en-GB",{timeZone:KW,hour:"2-digit",minute:"2-digit"}).format(new Date(v)):"";
export const dayFmt=v=>v?new Intl.DateTimeFormat("en-GB",{timeZone:KW,day:"2-digit",month:"short"}).format(new Date(v)):"";
export const ago=v=>{if(!v)return "";const s=Math.max(0,(Date.now()-new Date(v))/1000);return s<60?"now":s<3600?`${Math.floor(s/60)}m`:s<86400?`${Math.floor(s/3600)}h`:`${Math.floor(s/86400)}d`;};
export const dur=s=>s==null?"–":s<90?`${s}s`:s<5400?`${Math.round(s/60)}m`:`${(s/3600).toFixed(1)}h`;
export function useInterval(fn,ms){const r=useRef(fn);r.current=fn;useEffect(()=>{const t=setInterval(()=>r.current(),ms);return()=>clearInterval(t);},[ms]);}
export function useLoad(url,ms=0,deps=[]){
 const [data,setData]=useState(null),[error,setError]=useState("");
 const load=()=>api(url).then(d=>{setData(d);setError("");}).catch(e=>setError(e.message));
 useEffect(()=>{setData(null);load();},[url,...deps]);useInterval(()=>{if(ms)load();},ms||3600000);
 return [data,error,load,setData];
}
const ICONS={
 dash:"M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z",chat:"M4 4h16v12H8l-4 4z",users:"M16 11a3 3 0 100-6 3 3 0 000 6zM8 11a3 3 0 100-6 3 3 0 000 6zm0 2c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4zm8 0c-.3 0-.7 0-1 .1 1.2.9 2 2 2 3.9v2h7v-2c0-2.7-5.3-4-8-4z",bot:"M12 2a1 1 0 011 1v2h4a3 3 0 013 3v8a3 3 0 01-3 3H7a3 3 0 01-3-3V8a3 3 0 013-3h4V3a1 1 0 011-1zM9 11a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm6 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z",agent:"M12 2a6 6 0 016 6v3h1a2 2 0 012 2v3a2 2 0 01-2 2h-1v1a3 3 0 01-3 3h-3v-2h3a1 1 0 001-1V8a4 4 0 10-8 0v8H5a2 2 0 01-2-2v-3a2 2 0 012-2h1V8a6 6 0 016-6z",route:"M6 3a3 3 0 00-.9 5.9V15a3 3 0 103 3h6.8A3 3 0 1018 15.1 3 3 0 0015 18H8.1v-3.1A3 3 0 009 8.9V8.8l6 0a3 3 0 100-2l-6 0A3 3 0 006 3z",chart:"M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z",gear:"M12 8a4 4 0 100 8 4 4 0 000-8zm9 4l-2 .6a7 7 0 01-.6 1.4l1 1.8-1.6 1.6-1.8-1a7 7 0 01-1.4.6L14 21h-4l-.6-2a7 7 0 01-1.4-.6l-1.8 1-1.6-1.6 1-1.8A7 7 0 015 14l-2-.6v-2.3l2-.6a7 7 0 01.6-1.4l-1-1.8 1.6-1.6 1.8 1A7 7 0 019.4 5L10 3h4l.6 2a7 7 0 011.4.6l1.8-1 1.6 1.6-1 1.8c.3.4.5.9.6 1.4l2 .6z",bell:"M12 22a2.5 2.5 0 002.5-2.5h-5A2.5 2.5 0 0012 22zm7-6V11a7 7 0 00-5.5-6.8V3a1.5 1.5 0 00-3 0v1.2A7 7 0 005 11v5l-2 2v1h18v-1z",search:"M10 3a7 7 0 105.2 11.7l5 5 1.4-1.4-5-5A7 7 0 0010 3zm0 2a5 5 0 110 10 5 5 0 010-10z",plus:"M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z",sun:"M12 7a5 5 0 100 10 5 5 0 000-10zm0-5h1v3h-1zm0 17h1v3h-1zM2 11.5h3v1H2zm17 0h3v1h-3z",moon:"M20 14a8 8 0 01-10-10 8 8 0 1010 10z",menu:"M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z",send:"M2 21l21-9L2 3v7l15 2-15 2z",bolt:"M13 2L4 14h6l-1 8 9-12h-6z",phone:"M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11 11 0 003.5.56 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.2.2 2.4.56 3.5a1 1 0 01-.25 1z",cal:"M7 2h2v2h6V2h2v2h3v18H4V4h3zm-1 7v11h12V9z",star:"M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.5 5.8 21l1.4-7L2 9.3l7-.8z",x:"M5 5l14 14M19 5L5 19",chev:"M9 6l6 6-6 6",note:"M5 3h14v14l-4 4H5zm9 14v3l3-3z",flag:"M5 3h2v18H5zm3 1h11l-2 4 2 4H8z",pause:"M6 4h4v16H6zm8 0h4v16h-4z",check:"M4 12l5 5L20 6",swap:"M7 7h11l-3-3 1.4-1.4L22 8l-5.6 5.4L15 12l3-3H7zm10 10H6l3 3-1.4 1.4L2 16l5.6-5.4L9 12l-3 3h11z",clip:"M16.5 6v10.5a4 4 0 01-8 0V5a2.5 2.5 0 015 0v10a1 1 0 01-2 0V6H10v9.5a2.5 2.5 0 005 0V5a4 4 0 00-8 0v11.5a5.5 5.5 0 0011 0V6z",globe:"M12 2a10 10 0 100 20 10 10 0 000-20zm0 2c1.5 2 2.4 4.2 2.5 7h-5c.1-2.8 1-5 2.5-7zM4.3 13h3.2c.1 1.7.5 3.3 1.3 4.9A8 8 0 014.3 13zm0-2a8 8 0 014.5-5.9C8 6.7 7.6 8.3 7.5 11zm15.4 0h-3.2c-.1-2.7-.5-4.3-1.3-5.9a8 8 0 014.5 5.9zM16.5 13h3.2a8 8 0 01-4.5 4.9c.8-1.600 1.200-3.200 1.300-4.900z"
};
export const Icon=({n,s=18})=><svg className="cx-i" width={s} height={s} viewBox="0 0 24 24" fill={["x","check"].includes(n)?"none":"currentColor"} stroke={["x","check"].includes(n)?"currentColor":"none"} strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d={ICONS[n]||ICONS.dash}/></svg>;
const HUES=[262,200,150,28,330,180,50,300];
export const hue=s=>HUES[[...String(s||"?")].reduce((a,c)=>a+c.charCodeAt(0),0)%HUES.length];
export function Avatar({name,size=34,status,ai}){
 const t=ai?"AI":String(name||"?").trim().split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase()||"?";
 return <span className={`cx-av ${ai?"is-ai":""}`} style={{width:size,height:size,fontSize:size*.38,"--h":hue(name)}} title={name}>{t}{status&&<i className={`cx-dot s-${status}`}/>}</span>;
}
export const Pill=({tone="n",children})=><span className={`cx-pill t-${tone}`}>{children}</span>;
/* ---- charts ---- */
export function Spark({data,color="var(--c1)",w=96,h=32,fill=true}){
 const v=data?.length>1?data:[0,0];const max=Math.max(...v,1),min=Math.min(...v,0),dx=w/(v.length-1);
 const pts=v.map((y,i)=>[i*dx,h-3-(y-min)/(max-min||1)*(h-6)]),d=pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join("");
 return <svg className="cx-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">{fill&&<path d={`${d}L${w} ${h}L0 ${h}Z`} fill={color} opacity=".14"/>}<path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
export function Area({data,labels,color="var(--c1)",h=150}){
 const w=520,v=data?.length>1?data:[0,0],max=Math.max(...v,1),dx=(w-20)/(v.length-1),pts=v.map((y,i)=>[10+i*dx,h-22-(y/max)*(h-40)]);
 const d=pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join("");const [tip,setTip]=useState(null);
 return <svg className="cx-area" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Trend" onMouseLeave={()=>setTip(null)}>
  {[0,.5,1].map(f=><line key={f} x1="10" x2={w-10} y1={h-22-f*(h-40)} y2={h-22-f*(h-40)} className="cx-gl"/>)}
  <path d={`${d}L${w-10} ${h-22}L10 ${h-22}Z`} fill={color} opacity=".16"/><path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" className="cx-draw"/>
  {pts.map((p,i)=><circle key={i} cx={p[0]} cy={p[1]} r={tip===i?5:2.5} fill={color} onMouseEnter={()=>setTip(i)}/>)}
  {labels&&[...new Set([0,Math.floor(v.length/2),v.length-1])].map(i=><text key={i} x={pts[i][0]} y={h-5} textAnchor="middle" className="cx-axis">{labels[i]}</text>)}
  {tip!=null&&<g><rect x={Math.min(w-80,pts[tip][0]-36)} y={Math.max(2,pts[tip][1]-34)} rx="6" width="72" height="24" className="cx-tip"/><text x={Math.min(w-80,pts[tip][0]-36)+36} y={Math.max(2,pts[tip][1]-34)+16} textAnchor="middle" className="cx-tiptext">{labels?.[tip]} · {v[tip]}</text></g>}
 </svg>;
}
export function Donut({parts,size=140,center,sub}){
 const total=parts.reduce((a,p)=>a+p.v,0)||1,R=52,C=2*Math.PI*R;let off=0;
 return <div className="cx-donut"><svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label="Breakdown"><circle cx="70" cy="70" r={R} className="cx-ring"/>
  {parts.map(p=>{const len=p.v/total*C,el=<circle key={p.label} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${Math.max(0,len-2)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" className="cx-seg"><title>{p.label}: {p.v}</title></circle>;off+=len;return el;})}
  <text x="70" y="70" textAnchor="middle" className="cx-dn">{center}</text><text x="70" y="88" textAnchor="middle" className="cx-ds">{sub}</text></svg>
  <ul>{parts.map(p=><li key={p.label}><i style={{background:p.color}}/>{p.label}<b>{p.v}</b></li>)}</ul></div>;
}
export function Funnel({steps}){
 const max=Math.max(1,steps[0]?.v||1);
 return <div className="cx-funnel">{steps.map((s,i)=><div key={s.label} className="cx-fstep" style={{"--w":`${Math.max(14,s.v/max*100)}%`,"--i":i}}><span>{s.label}</span><b>{s.v}</b><em>{i?`${steps[i-1].v?Math.round(s.v/steps[i-1].v*100):0}%`:"100%"}</em></div>)}</div>;
}
export function Gauge({value,label,color="var(--c2)"}){
 const v=Math.max(0,Math.min(100,value||0)),R=46,C=Math.PI*R;
 return <div className="cx-gauge"><svg viewBox="0 0 120 70" role="img" aria-label={`${label} ${v}%`}><path d="M14 64a46 46 0 0192 0" className="cx-ring" fill="none" strokeWidth="12" strokeLinecap="round"/><path d="M14 64a46 46 0 0192 0" fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${v/100*C} ${C}`} className="cx-draw"/><text x="60" y="58" textAnchor="middle" className="cx-dn">{v}%</text></svg><small>{label}</small></div>;
}
export function Heat({rows,cols,cell}){
 const max=Math.max(1,...rows.flatMap(r=>cols.map(c=>cell(r,c))));
 return <div className="cx-heat" style={{"--cols":cols.length}}><span/>{cols.map(c=><small key={c}>{c}</small>)}{rows.map(r=><HeatRow key={r.key} r={r} cols={cols} cell={cell} max={max}/>)}</div>;
}
const HeatRow=({r,cols,cell,max})=><><b>{r.label}</b>{cols.map(c=>{const v=cell(r,c);return <i key={c} title={`${r.label} · ${c}: ${v}`} style={{"--a":v/max}}>{v||""}</i>;})}</>;
export function Bars({rows,color="var(--c1)"}){const max=Math.max(1,...rows.map(r=>r.v));return <ul className="cx-bars">{rows.map(r=><li key={r.label}><span title={r.label}>{r.label}</span><i><u style={{width:`${Math.max(3,r.v/max*100)}%`,background:r.color||color}}/></i><b>{r.v}</b></li>)}</ul>;}
export function Empty({icon="chat",title,children}){return <div className="cx-empty"><svg viewBox="0 0 120 80" aria-hidden="true"><rect x="10" y="14" width="76" height="46" rx="12" className="cx-e1"/><rect x="34" y="28" width="76" height="40" rx="12" className="cx-e2"/><circle cx="52" cy="48" r="3.5" className="cx-e3"/><circle cx="68" cy="48" r="3.5" className="cx-e3"/><circle cx="84" cy="48" r="3.5" className="cx-e3"/></svg><b>{title}</b>{children&&<p>{children}</p>}</div>;}
export function Toast({msg,onDone}){useEffect(()=>{if(!msg)return;const t=setTimeout(onDone,3200);return()=>clearTimeout(t);},[msg]);return msg?<div className="cx-toast" role="status">{msg}</div>:null;}

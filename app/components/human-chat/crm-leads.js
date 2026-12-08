"use client";
import {useEffect,useMemo,useState} from "react";
import {Avatar,Empty,Icon,Pill,ago,api,dayFmt,hm,useInterval} from "./crm-ui";

const HEAT={Hot:"r",Warm:"o",Cold:"b"};
const Score=({v})=><span className="cx-score" title={`Lead score ${v}`}><i style={{width:`${v}%`}}/><b>{v}</b></span>;
const leadUrl=(view,days,q,extra="")=>`/api/admin/crm/leads?view=${view}&days=${days}&q=${encodeURIComponent(q)}${extra}`;

/* ---- lead drawer: everything a telesales agent needs on one lead ---- */
function Drawer({id,user,agents,toast,close,reload,go}){
 const [d,setD]=useState(null),[note,setNote]=useState(""),[fu,setFu]=useState({dueAt:"",kind:"callback",note:""});
 const load=()=>api(`/api/admin/crm/leads/${id}`).then(setD).catch(e=>toast(e.message));useEffect(()=>{setD(null);load();},[id]);
 const act=async b=>{try{setD(await api(`/api/admin/crm/leads/${id}`,b));reload();return true;}catch(e){toast(e.message);return false;}};
 const l=d?.lead,mgr=["admin","manager"].includes(user.role);
 return <div className="cx-drawer" role="dialog" aria-label="Lead details"><button className="cx-scrim" aria-label="Close" onClick={close}/>
  <div className="cx-dp"><button className="cx-x" onClick={close} aria-label="Close"><Icon n="x"/></button>{!l?<div className="cx-skel"><i/><i/></div>:<>
   <div className="cx-pcard"><Avatar name={l.name} size={64}/><h3>{l.name}</h3><small>+965 {l.mobile}{l.email?` · ${l.email}`:""}</small><div><Pill tone={HEAT[l.heat]}>{l.heat} · {l.score}</Pill> <Pill tone="b">{l.status}</Pill></div>
    <div className="cx-qa"><a className="cx-btn" href={`tel:+965${l.mobile}`}><Icon n="phone" s={15}/>Call</a>{l.conversationId&&<button className="cx-btn is-ghost" onClick={()=>go(`conversations/all?c=${l.conversationId}`)}><Icon n="chat" s={15}/>Open chat</button>}</div></div>
   <h4>Status & outcome</h4><div className="cx-chips">{(["New","Contacted","Qualified","Converted","Closed"]).map(s=><button key={s} className={`cx-chip ${l.status===s?"is-on":""}`} onClick={()=>act({status:s})}>{s}</button>)}</div>
   <div className="cx-chips">{[["won","Won"],["interested","Interested"],["no_answer","No answer"],["lost","Lost"]].map(([k,t])=><button key={k} className="cx-chip" onClick={()=>act({outcome:k}).then(ok=>ok&&toast(`Outcome recorded: ${t}`))}>{t}</button>)}</div>
   <h4>Owner</h4><div className="cx-own"><b>{l.assignee||"Unassigned"}</b>{(!l.assignee||mgr)&&<button className="cx-btn is-ghost" onClick={()=>act({assignee:"me"})}>Assign to me</button>}{mgr&&<select aria-label="Assign to" value={l.assignee} onChange={e=>act({assignee:e.target.value})}><option value="">Unassigned</option>{(agents||[]).filter(a=>a.active&&["sales","manager","admin"].includes(a.role)).map(a=><option key={a.name} value={a.name}>{a.displayName}</option>)}</select>}</div>
   <h4>Requirements</h4><ul className="cx-req">{l.answers.map(a=><li key={a.label}><small>{a.label}</small>{a.value}</li>)}<li><small>Source</small>{l.formId} · {l.team}{l.campaign?` · ${l.campaign}`:""}</li></ul>
   <h4>Sales notes</h4><form className="cx-cin" onSubmit={async e=>{e.preventDefault();if(note.trim()&&await act({note})){setNote("");toast("Note saved");}}}><input value={note} onChange={e=>setNote(e.target.value)} placeholder="Add a note…" maxLength={1000}/><button className="cx-send" aria-label="Save note"><Icon n="send" s={16}/></button></form>
   <ul className="cx-notes">{d.notes.map((n,i)=><li key={i}><b>{n.author}</b>{n.text}<em>{n.createdAtKuwait}</em></li>)}</ul>
   <h4>Schedule a callback</h4><form className="cx-fu2" onSubmit={async e=>{e.preventDefault();try{await api("/api/admin/crm/followups",{...fu,dueAt:new Date(fu.dueAt).toISOString(),leadId:l.id});toast("Callback scheduled");setFu({dueAt:"",kind:"callback",note:""});load();}catch(x){toast(x.message);}}}>
    <select value={fu.kind} onChange={e=>setFu({...fu,kind:e.target.value})}><option>callback</option><option>follow-up</option><option>reminder</option></select><input type="datetime-local" required value={fu.dueAt} onChange={e=>setFu({...fu,dueAt:e.target.value})}/><input value={fu.note} placeholder="Note" onChange={e=>setFu({...fu,note:e.target.value})}/><button className="cx-btn">Add</button></form>
   {d.followups?.filter(f=>!f.done).map(f=><p key={f.id} className="cx-mut"><Icon n="cal" s={13}/> {f.kind} · {f.dueAtKuwait} {f.note}</p>)}
  </>}</div></div>;
}

/* ---- pipeline: drag a card to another column to change its status ---- */
function Pipeline({rows,statuses,onMove,open}){
 const [over,setOver]=useState("");
 return <div className="cx-kan">{statuses.map(s=>{const items=rows.filter(r=>r.status===s);return <section key={s} className={`cx-col ${over===s?"is-over":""}`} onDragOver={e=>{e.preventDefault();setOver(s);}} onDragLeave={()=>setOver("")} onDrop={e=>{e.preventDefault();setOver("");const id=e.dataTransfer.getData("text/plain");if(id)onMove(id,s);}}>
  <header><b>{s}</b><span>{items.length}</span></header>
  {items.map(r=><article key={r.id} draggable onDragStart={e=>e.dataTransfer.setData("text/plain",r.id)} onClick={()=>open(r.id)} tabIndex={0} onKeyDown={e=>e.key==="Enter"&&open(r.id)}>
   <div><Avatar name={r.name} size={28}/><b>{r.name}</b><Pill tone={HEAT[r.heat]}>{r.heat}</Pill></div><p>{(r.answers[0]?.value||r.formId).slice(0,70)}</p><footer><Score v={r.score}/><small>{r.assignee||"unassigned"}</small>{r.pending>0&&<Icon n="cal" s={13}/>}<em>{ago(r.createdAt)}</em></footer></article>)}
  {!items.length&&<p className="cx-mut">Drop a lead here</p>}</section>;})}</div>;
}
/* ---- follow-up calendar ---- */
function Calendar({toast,reload}){
 const [d,setD]=useState(null),[m,setM]=useState(()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),1);}),[sel,setSel]=useState(null);
 const load=()=>api("/api/admin/crm/followups?state=open").then(setD).catch(e=>toast(e.message));useEffect(()=>{load();},[]);useInterval(load,30000);
 const days=useMemo(()=>{const first=m.getDay(),n=new Date(m.getFullYear(),m.getMonth()+1,0).getDate();return [...Array(first).fill(null),...Array.from({length:n},(_,i)=>i+1)];},[m]);
 const by=useMemo(()=>{const o={};for(const f of d?.rows||[]){const t=new Date(f.dueAt);if(t.getMonth()===m.getMonth()&&t.getFullYear()===m.getFullYear())(o[t.getDate()]??=[]).push(f);}return o;},[d,m]);
 const list=sel?by[sel]||[]:(d?.rows||[]).slice(0,12);
 return <div className="cx-cal"><div className="cx-calg"><header><button onClick={()=>setM(new Date(m.getFullYear(),m.getMonth()-1,1))} aria-label="Previous month">‹</button><b>{m.toLocaleString("en-GB",{month:"long",year:"numeric"})}</b><button onClick={()=>setM(new Date(m.getFullYear(),m.getMonth()+1,1))} aria-label="Next month">›</button></header>
  <div className="cx-days">{["S","M","T","W","T","F","S"].map((x,i)=><small key={i}>{x}</small>)}{days.map((n,i)=>n?<button key={i} className={`${by[n]?"has":""} ${sel===n?"is-on":""} ${n===new Date().getDate()&&m.getMonth()===new Date().getMonth()?"today":""}`} onClick={()=>setSel(sel===n?null:n)}>{n}{by[n]&&<i>{by[n].length}</i>}</button>:<span key={i}/>)}</div></div>
  <div className="cx-callist"><h3>{sel?`${sel} ${m.toLocaleString("en-GB",{month:"short"})}`:"Upcoming"}</h3>{list.length?list.map(f=><div key={f.id} className={`cx-fi ${f.overdue?"is-over":""}`}><Icon n={f.kind==="callback"?"phone":"cal"} s={16}/><span><b>{f.leadName||f.leadId||f.kind}</b><small>{f.dueAtKuwait} · {f.owner}{f.note?` · ${f.note}`:""}</small></span><button className="cx-btn is-ghost" onClick={async()=>{try{await api(`/api/admin/crm/followups/${f.id}`,{outcome:"Done"});toast("Marked done");load();reload?.();}catch(e){toast(e.message);}}}>Done</button></div>):<Empty title="Nothing scheduled">Add callbacks from a lead or chat.</Empty>}</div></div>;
}
export function Leads({view,user,agents,toast,go,refreshCounts}){
 const [q,setQ]=useState(""),[days,setDays]=useState(90),[status,setStatus]=useState(""),[data,setData]=useState(null),[open,setOpen]=useState(""),[err,setErr]=useState("");
 const v=view==="pipeline"||view==="assign"?"all":view==="calendar"?"followups":view;
 const load=()=>api(leadUrl(v==="all"?(view==="assign"?"unassigned":"all"):v,days,q,status?`&status=${status}`:"")).then(d=>{setData(d);setErr("");}).catch(e=>setErr(e.message));
 useEffect(()=>{setData(null);const t=setTimeout(load,q?250:0);return()=>clearTimeout(t);},[view,q,days,status]);useInterval(load,10000);
 const move=async(id,s)=>{const r=data.rows.find(x=>x.id===id);if(!r||r.status===s)return;setData({...data,rows:data.rows.map(x=>x.id===id?{...x,status:s}:x)});try{await api(`/api/admin/crm/leads/${id}`,{status:s});toast(`${r.name} → ${s}`);refreshCounts();}catch(e){toast(e.message);}load();};
 const assign=async(id,a)=>{try{await api(`/api/admin/crm/leads/${id}`,{assignee:a});toast("Lead assigned");load();refreshCounts();}catch(e){toast(e.message);}};
 const mgr=["admin","manager"].includes(user.role),T={all:"All leads",new:"New leads",qualified:"Qualified leads",followups:"Follow-ups",pipeline:"Lead pipeline",assign:"Lead assignment",calendar:"Follow-up calendar",mine:"My leads"};
 return <div className="cx-page"><div className="cx-head"><div><h1>{T[view]||"Leads"}</h1><p>{data?`${data.total} leads`:"Loading…"} · AI-qualified leads are created from chat forms and routed to Sales.</p></div>
  <div className="cx-tools"><label className="cx-search"><Icon n="search" s={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search leads" aria-label="Search leads"/></label>
   <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{(data?.statuses||[]).map(s=><option key={s}>{s}</option>)}</select>
   <select aria-label="Period" value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,30,90,365].map(d=><option key={d} value={d}>{d} days</option>)}</select>
   <a className="cx-btn is-ghost" href={`/api/admin/crm/leads?format=csv&days=${days}`}>Export CSV</a></div></div>
  <div className="cx-subnav">{[["all","Table"],["pipeline","Pipeline"],["calendar","Calendar"],...(mgr?[["assign","Assignment"]]:[])].map(([k,t])=><button key={k} className={view===k||(k==="all"&&["new","qualified","mine","followups"].includes(view))?"is-on":""} onClick={()=>go(`leads/${k}`)}>{t}</button>)}</div>
  {err&&<p className="cx-err">{err}</p>}
  {view==="calendar"?<Calendar toast={toast} reload={refreshCounts}/>:!data?<div className="cx-skel"><i/><i/><i/></div>:view==="pipeline"?<Pipeline rows={data.rows} statuses={data.statuses} onMove={move} open={setOpen}/>
   :data.rows.length?<div className="cx-table"><table><thead><tr><th>Lead</th><th>Interest</th><th>Score</th><th>Status</th><th>Owner</th><th>Created</th></tr></thead><tbody>{data.rows.map(r=><tr key={r.id} onClick={()=>setOpen(r.id)} tabIndex={0} onKeyDown={e=>e.key==="Enter"&&setOpen(r.id)}>
    <td><span className="cx-who"><Avatar name={r.name} size={32}/><span><b>{r.name}</b><small>{r.mobile}</small></span></span></td><td>{(r.answers[0]?.value||r.formId).slice(0,60)}<small>{r.journey}</small></td><td><Score v={r.score}/> <Pill tone={HEAT[r.heat]}>{r.heat}</Pill></td><td><Pill tone="b">{r.status}</Pill></td>
    <td onClick={e=>e.stopPropagation()}>{view==="assign"&&mgr?<select aria-label="Assign" value={r.assignee} onChange={e=>assign(r.id,e.target.value)}><option value="">Unassigned</option>{(agents||[]).filter(a=>a.active&&["sales","manager","admin"].includes(a.role)).map(a=><option key={a.name} value={a.name}>{a.displayName}</option>)}</select>:r.assignee||<small>–</small>}</td><td>{r.createdAtKuwait}</td></tr>)}</tbody></table></div>
   :<Empty title="No leads in this view">Leads arrive when customers submit a form in the chat.</Empty>}
  {open&&<Drawer id={open} user={user} agents={agents} toast={toast} close={()=>setOpen("")} reload={()=>{load();refreshCounts();}} go={go}/>}</div>;
}
/* ---- customer profiles ---- */
export function Customers({toast,go}){
 const [q,setQ]=useState(""),[d,setD]=useState(null),[sel,setSel]=useState(""),[p,setP]=useState(null);
 useEffect(()=>{const t=setTimeout(()=>api(`/api/admin/crm/customers?q=${encodeURIComponent(q)}`).then(setD).catch(e=>toast(e.message)),250);return()=>clearTimeout(t);},[q]);
 useEffect(()=>{if(!sel)return setP(null);api(`/api/admin/crm/customers/${sel}`).then(setP).catch(e=>toast(e.message));},[sel]);
 return <div className="cx-page"><div className="cx-head"><div><h1>Customer profiles</h1><p>One record per mobile number across chats, leads and notes.</p></div><label className="cx-search"><Icon n="search" s={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Name, mobile or email" aria-label="Search customers"/></label></div>
  <div className="cx-split"><div className="cx-cust">{!d?<div className="cx-skel"><i/><i/></div>:d.rows.length?d.rows.map(r=><button key={r.mobile||r.name} className={sel===r.mobile?"is-on":""} onClick={()=>setSel(r.mobile)}><Avatar name={r.name} size={38}/><span><b>{r.name}</b><small>{r.mobile} · {r.leads} lead{r.leads>1?"s":""} · {r.chats} chat{r.chats===1?"":"s"}</small></span>{r.converted>0&&<Pill tone="g">Customer</Pill>}</button>):<Empty title="No customers yet"/>}</div>
   <div className="cx-custp">{!p?<Empty title="Select a customer">Profile, requirements, previous chats and notes appear here.</Empty>:<><div className="cx-pcard"><Avatar name={p.customer.name} size={64}/><h3>{p.customer.name}</h3><small>+965 {p.customer.mobile}{p.customer.email?` · ${p.customer.email}`:""}</small><small>First seen {p.customer.firstSeen}</small></div>
    {p.interests.length>0&&<div className="cx-chips">{p.interests.map(i=><span key={i} className="cx-chip">{i}</span>)}</div>}
    <h4>Leads</h4>{p.leads.map(l=><p key={l.id} className="cx-mut"><Pill tone="b">{l.status}</Pill> {l.id} · {l.requirements.slice(0,90)}</p>)}
    <h4>Chats</h4>{p.chats.map(c=><button key={c.id} className="cx-prev" onClick={()=>go(`conversations/all?c=${c.id}`)}><b>{c.journey}</b><small>{c.status}</small><em>{c.startedAtKuwait}</em></button>)}
    <h4>Notes</h4>{p.notes.map((n,i)=><p key={i} className="cx-mut"><b>{n.author}</b> {n.text}</p>)}</>}</div></div></div>;
}

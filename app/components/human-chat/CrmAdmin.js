"use client";
import {useCallback,useEffect,useRef,useState} from "react";

/*
 AK-home3 CRM (admin). Every number, conversation and lead on these pages is read from the backend (/api/admin/crm/*),
 nothing is computed or stored in the browser. Support and admin accounts can use it; chats can be taken over from here.
*/
async function api(url,body){const r=await fetch(url,{method:body?"POST":"GET",credentials:"same-origin",headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined,cache:"no-store"});const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||"Unable to load."),{status:r.status});return d;}
const KW="Asia/Kuwait";
const day=v=>new Intl.DateTimeFormat("en-GB",{timeZone:KW,dateStyle:"medium"}).format(new Date(v));
const hm=v=>new Intl.DateTimeFormat("en-GB",{timeZone:KW,hour:"2-digit",minute:"2-digit"}).format(new Date(v));
const when=v=>`${day(v)} ${hm(v)}`;
const STATUS_CLASS={"Active":"is-active","Waiting for agent":"is-wait","With agent":"is-agent","Completed":"is-done","Abandoned":"is-gone"};
const Pill=({s})=><span className={`crm-pill ${STATUS_CLASS[s]||""}`}>{s}</span>;
function Bars({rows,label="name",value="n",sub}){const max=Math.max(1,...rows.map(r=>r[value]));return rows.length?<ul className="ak-cx-bars">{rows.map(r=><li key={r[label]}><span title={r[label]}>{r[label]}</span><i style={{width:`${Math.max(3,r[value]/max*100)}%`}}/><b>{r[value]}{sub?<small> {sub(r)}</small>:null}</b></li>)}</ul>:<p className="ak-cx-none">Nothing yet.</p>;}

/* ---------- dashboard ---------- */
function Dashboard({go}){
 const [days,setDays]=useState(30),[d,setD]=useState(null),[error,setError]=useState("");
 const load=useCallback(()=>api(`/api/admin/crm/dashboard?days=${days}`).then(setD).catch(e=>setError(e.message)),[days]);
 useEffect(()=>{load();const t=setInterval(load,30000);return()=>clearInterval(t);},[load]);
 if(!d)return <p>{error||"Loading…"}</p>;
 const k=d.kpis,maxDay=Math.max(1,...d.daily.map(x=>x.n));
 const cards=[["Total conversations",k.total,"Initiated in the period"],["Completed",k.completed,"Ended or idle for 30 min"],["Active now",k.active,"Chat in progress"],["Abandoned",k.abandoned,"Left without finishing"],
  ["Chatbot only",k.chatbotOnly,"No person involved"],["Handed to a person",k.handedOver,`${k.handoverRate}% of chats · ${k.handovers} handovers`],["Human agent replied",k.agentReplied,`${k.agentMessages} agent messages`],["Waiting for an agent",k.waiting,"Needs someone now"],
  ["Questions answered",k.answered,`${k.answerRate}% answer rate`],["Unanswered",k.unanswered,"Needs content or a person"],["Customer messages",k.customerMessages,`${k.botMessages} bot replies`],["Leads",k.leads,`${k.newLeads} new · ${k.leadConversion}% of chats`]];
 return <div className="crm-dash">
  <div className="ak-cx-head"><div><h2>CRM dashboard</h2><p>All chatbot and agent activity, read live from the backend.</p></div><label>Period<select value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,30,90,365].map(x=><option key={x} value={x}>Last {x} days</option>)}</select></label><button onClick={load}>Refresh</button></div>
  {error&&<p className="ak-cx-error" role="alert">{error}</p>}
  <div className="ak-cx-kpis">{cards.map(([a,b,c])=><article key={a}><small>{a}</small><strong>{b}</strong><em>{c}</em></article>)}</div>
  <div className="ak-cx-grid">
   <article><h3>Journey analytics</h3><p className="ak-cx-note">Which journeys start the most conversations.</p>
    {d.journeys.length?<div className="ak-cx-table"><table><thead><tr><th>Journey</th><th>Chats</th><th>Messages</th><th>Leads</th><th>Handovers</th><th>Unanswered</th><th></th></tr></thead><tbody>{d.journeys.map(j=><tr key={j.name}><td>{j.name}</td><td><b>{j.conversations}</b></td><td>{j.messages}</td><td>{j.leads}</td><td>{j.handovers}</td><td>{j.unanswered}</td><td><button className="crm-link" onClick={()=>go("conversations",{journey:j.name})}>View chats</button></td></tr>)}</tbody></table></div>:<p className="ak-cx-none">Nothing yet.</p>}</article>
   <article><h3>Most asked questions</h3><p className="ak-cx-note">Customer messages, grouped by wording.</p>
    {d.questions.length?<ol className="ak-cx-list">{d.questions.map(q=><li key={q.norm}><span dir="auto">{q.sample}<small>{q.answered} answered · {q.unanswered} unanswered · last {when(q.last)}</small></span><b>{q.n}</b></li>)}</ol>:<p className="ak-cx-none">Nothing yet.</p>}</article>
   <article><h3>Unanswered questions</h3><p className="ak-cx-note">Candidates for new knowledge content.</p>
    {d.unansweredQs.length?<ol className="ak-cx-list">{d.unansweredQs.map(q=><li key={q.norm}><span dir="auto">{q.sample}<small>last {when(q.last)}</small></span><b>{q.n}</b></li>)}</ol>:<p className="ak-cx-none">Nothing unanswered.</p>}</article>
   <article><h3>Conversations per day</h3>
    {d.daily.length?<ul className="ak-cx-bars">{d.daily.slice(-14).map(x=><li key={x.day}><span>{x.day}</span><i style={{width:`${Math.max(3,x.n/maxDay*100)}%`}}/><b>{x.n}</b></li>)}</ul>:<p className="ak-cx-none">Nothing yet.</p>}</article>
   <article><h3>Conversation insights</h3><dl className="ak-cx-dl">
    <div><dt>Chatbot interactions</dt><dd>{k.botMessages} replies in {k.chatbotOnly} chatbot-only chats</dd></div>
    <div><dt>Human-agent interactions</dt><dd>{k.agentMessages} messages in {k.agentReplied} chats</dd></div>
    <div><dt>Handovers (bot → person)</dt><dd>{k.handovers} ({k.handedOver} chats, {k.handoverRate}%)</dd></div>
    <div><dt>Being handled now</dt><dd>{k.withAgent} with an agent · {k.waiting} waiting</dd></div></dl></article>
   <article><h3>Leads</h3><p className="ak-cx-note">Generic and website forms completed in the chat.</p>
    <div className="crm-chips">{d.leadStatuses.map(s=>{const r=d.leadsByStatus.find(x=>x.status===s);return <button key={s} className="crm-chip" onClick={()=>go("leads",{status:s})}>{s} <b>{r?.n||0}</b></button>;})}</div>
    <h4>By form</h4><Bars rows={d.leadsByForm}/></article>
  </div></div>;
}

/* ---------- conversations (chat board) ---------- */
function Thread({id,me,onChanged,openLead}){
 const [d,setD]=useState(null),[text,setText]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),feed=useRef(null),last=useRef(0),stick=useRef(true);
 useEffect(()=>{let stop=false;setD(null);last.current=0;setError("");
  const tick=async(first)=>{try{const r=await api(`/api/admin/crm/conversations/${id}?after=${first?0:last.current}`);if(stop)return;
   if(first)setD(r);else setD(p=>p&&{...r,messages:[...p.messages,...r.messages]});if(r.messages.length)last.current=r.messages.at(-1).id;if(!first&&r.messages.length)onChanged?.();}catch(e){if(!stop)setError(e.message);}};
  tick(true);const t=setInterval(()=>tick(false),5000);return()=>{stop=true;clearInterval(t);};},[id]);// eslint-disable-line
 useEffect(()=>{const f=feed.current;if(f&&stick.current)f.scrollTop=f.scrollHeight;},[d?.messages?.length]);
 async function act(body){setBusy(true);setError("");try{const r=await api(`/api/admin/crm/conversations/${id}`,body);last.current=r.messages.at(-1)?.id||0;setD(r);if(body.action==="reply")setText("");onChanged?.();}catch(e){setError(e.message);}finally{setBusy(false);}}
 if(!d)return <div className="crm-thread crm-empty">{error||"Loading…"}</div>;
 const c=d.conversation,mine=c.mode==="agent"&&c.assignee===me,items=[];let prevDay="";
 for(const m of d.messages){const dd=day(m.createdAt);if(dd!==prevDay){items.push({sep:dd});prevDay=dd;}items.push(m);}
 return <section className="crm-thread" aria-label="Conversation">
  <header><div><strong>{c.customer||"Guest customer"}</strong>{c.mobile&&<span dir="ltr"> · {c.mobile}</span>}<small>{c.journey} · {c.lang==="ar"?"Arabic":"English"} · started {c.startedAtKuwait}</small></div><Pill s={c.status}/></header>
  <div className="crm-meta"><span>{c.customerMsgs} customer · {c.botMsgs} bot · {c.agentMsgs} agent messages</span><span>{c.answered} answered / {c.unanswered} unanswered</span>{c.assignee&&<span>Handled by {c.assignee}</span>}{d.rating&&<span>Rating {d.rating.rating}{d.rating.comment&&` “${d.rating.comment}”`}</span>}
   {d.lead&&<button className="crm-link" onClick={()=>openLead(d.lead.id)}>Lead {d.lead.id} · {d.lead.status}</button>}</div>
  <div className="crm-feed" ref={feed} onScroll={e=>{const f=e.currentTarget;stick.current=f.scrollHeight-f.scrollTop-f.clientHeight<60;}} role="log" aria-live="polite">
   {items.map((m,i)=>m.sep?<div className="crm-sep" key={`s${i}`}><span>{m.sep}</span></div>:
    m.role==="system"?<div className="crm-sys" key={m.id}>{m.text} · {hm(m.createdAt)}</div>:
    <div className={`crm-row is-${m.role}`} key={m.id}><div className="crm-b"><small>{m.role==="customer"?(c.customer||"Customer"):m.role==="bot"?"stc AI":`${m.author||"Agent"} (agent)`}</small><p dir="auto">{m.text}</p><time>{hm(m.createdAt)}{m.role==="customer"&&m.answered===false&&<i> · unanswered</i>}</time></div></div>)}
   {!items.length&&<p className="ak-cx-none">No messages.</p>}
  </div>
  {error&&<p className="ak-cx-error" role="alert">{error}</p>}
  <footer>
   {c.mode==="agent"?<form onSubmit={e=>{e.preventDefault();if(text.trim())act({action:"reply",text});}}><textarea rows={2} maxLength={1000} placeholder={mine?"Reply to the customer…":`${c.assignee} is handling this chat`} value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();if(text.trim())act({action:"reply",text});}}} disabled={busy}/><button className="ak-cx-primary" disabled={busy||!text.trim()}>Send</button></form>
    :<p className="ak-cx-note">The digital consultant is answering. Take over to reply as a person.</p>}
   <div className="crm-actions">{c.mode!=="agent"?<button className="ak-cx-primary" disabled={busy} onClick={()=>act({action:"take"})}>Take over chat</button>:<button disabled={busy} onClick={()=>act({action:"release"})}>Return to chatbot</button>}
    {c.status!=="Completed"&&<button disabled={busy} onClick={()=>act({action:"close"})}>Close chat</button>}</div>
  </footer></section>;
}
function Conversations({me,preset,openLead}){
 const [f,setF]=useState({q:"",status:"",journey:"",days:30,...(preset||{})}),[list,setList]=useState(null),[sel,setSel]=useState(preset?.id||""),[page,setPage]=useState(1),[error,setError]=useState("");
 const load=useCallback(()=>{const p=new URLSearchParams({...Object.fromEntries(Object.entries(f).filter(([,v])=>v!=="")),page});api(`/api/admin/crm/conversations?${p}`).then(r=>{setList(r);setError("");}).catch(e=>setError(e.message));},[f,page]);
 useEffect(()=>{load();const t=setInterval(load,15000);return()=>clearInterval(t);},[load]);
 const set=k=>e=>{setF(x=>({...x,[k]:e.target.value}));setPage(1);};
 return <div className={`crm-board${sel?" has-sel":""}`}>
  <aside className="crm-list" aria-label="Conversations">
   <div className="crm-filters"><input type="search" placeholder="Search name, number, text, lead…" value={f.q} onChange={set("q")} aria-label="Search conversations"/>
    <select value={f.status} onChange={set("status")} aria-label="Status"><option value="">All statuses</option>{(list?.statuses||[]).map(s=><option key={s}>{s}</option>)}</select>
    <select value={f.journey} onChange={set("journey")} aria-label="Journey"><option value="">All journeys</option>{(list?.journeys||[]).map(s=><option key={s}>{s}</option>)}</select>
    <select value={f.days} onChange={set("days")} aria-label="Period">{[1,7,30,90,365].map(x=><option key={x} value={x}>{x===1?"Today":`Last ${x} days`}</option>)}</select></div>
   {error&&<p className="ak-cx-error">{error}</p>}
   <ul>{(list?.rows||[]).map(c=><li key={c.id}><button className={sel===c.id?"is-sel":""} onClick={()=>setSel(c.id)}>
    <span className="crm-avatar" aria-hidden="true">{(c.customer||"G")[0].toUpperCase()}</span>
    <span className="crm-li"><b dir="auto">{c.customer||"Guest customer"}</b><small dir="auto">{c.preview||"—"}</small><em>{c.journey} · {when(c.lastAt)}</em></span>
    <span className="crm-side"><Pill s={c.status}/>{c.leadId&&<i>Lead</i>}{c.handovers>0&&<i>Handover</i>}</span></button></li>)}
    {list&&!list.rows.length&&<li className="ak-cx-none">No conversations match.</li>}</ul>
   {list&&list.total>list.pageSize&&<div className="crm-pager"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>{page} / {Math.ceil(list.total/list.pageSize)} · {list.total} chats</span><button disabled={page*list.pageSize>=list.total} onClick={()=>setPage(p=>p+1)}>Next</button></div>}
  </aside>
  {sel?<div className="crm-pane"><button className="crm-back" onClick={()=>setSel("")}>← All conversations</button><Thread id={sel} me={me} onChanged={load} openLead={openLead}/></div>:<div className="crm-thread crm-empty">Select a conversation to read the full chat, including handovers between the chatbot and agents.</div>}
 </div>;
}

/* ---------- leads ---------- */
function Leads({me,preset,openChat}){
 const [f,setF]=useState({q:"",status:"",assignee:"",days:30,...(preset||{})}),[list,setList]=useState(null),[sel,setSel]=useState(preset?.id||""),[det,setDet]=useState(null),[note,setNote]=useState(""),[page,setPage]=useState(1),[error,setError]=useState("");
 const load=useCallback(()=>{const p=new URLSearchParams({...Object.fromEntries(Object.entries(f).filter(([,v])=>v!=="")),page});api(`/api/admin/crm/leads?${p}`).then(r=>{setList(r);setError("");}).catch(e=>setError(e.message));},[f,page]);
 useEffect(()=>{load();const t=setInterval(load,20000);return()=>clearInterval(t);},[load]);
 useEffect(()=>{if(!sel){setDet(null);return;}api(`/api/admin/crm/leads/${sel}`).then(setDet).catch(e=>setError(e.message));},[sel]);
 const set=k=>e=>{setF(x=>({...x,[k]:e.target.value}));setPage(1);};
 async function act(body){setError("");try{const r=await api(`/api/admin/crm/leads/${sel}`,body);setDet(r);if(body.note!==undefined)setNote("");load();}catch(e){setError(e.message);}}
 const csv=`/api/admin/crm/leads?${new URLSearchParams({...Object.fromEntries(Object.entries(f).filter(([k,v])=>v!==""&&k!=="id")),format:"csv"})}`;
 const l=det?.lead;
 return <div className="crm-leads">
  <div className="ak-cx-head"><div><h2>Leads</h2><p>Generic and website forms collected by the chatbot, for the telesales team to follow up.</p></div><a className="crm-btn" href={csv}>Export CSV</a></div>
  {list&&<div className="crm-chips"><button className={`crm-chip${!f.status?" is-on":""}`} onClick={()=>{setF(x=>({...x,status:""}));setPage(1);}}>All <b>{Object.values(list.counts).reduce((a,b)=>a+b,0)}</b></button>{list.statuses.map(s=><button key={s} className={`crm-chip${f.status===s?" is-on":""}`} onClick={()=>{setF(x=>({...x,status:s}));setPage(1);}}>{s} <b>{list.counts[s]}</b></button>)}</div>}
  <div className="crm-filters crm-filters-row"><input type="search" placeholder="Search name, mobile, email, reference, comments…" value={f.q} onChange={set("q")} aria-label="Search leads"/>
   <select value={f.assignee} onChange={set("assignee")} aria-label="Owner"><option value="">All owners</option><option value="none">Unassigned</option><option value={me}>Mine</option></select>
   <select value={f.days} onChange={set("days")} aria-label="Period">{[7,30,90,365].map(x=><option key={x} value={x}>Last {x} days</option>)}</select></div>
  {error&&<p className="ak-cx-error" role="alert">{error}</p>}
  <div className={`crm-split${sel?" has-sel":""}`}>
   <div className="ak-cx-table"><table><thead><tr><th>Reference</th><th>Name</th><th>Mobile</th><th>Email</th><th>Comments / requirements</th><th>Status</th><th>Owner</th><th>Received</th></tr></thead><tbody>
    {(list?.rows||[]).map(r=><tr key={r.id} className={sel===r.id?"is-sel":""} onClick={()=>setSel(r.id)} tabIndex={0} onKeyDown={e=>{if(e.key==="Enter")setSel(r.id);}}><td>{r.id}</td><td dir="auto">{r.name||"—"}</td><td dir="ltr">{r.mobile||"—"}</td><td dir="ltr">{r.email||"—"}</td><td dir="auto" className="crm-clip">{r.answers.map(a=>a.value).join(" · ")||"—"}</td><td><span className={`crm-pill st-${r.status}`}>{r.status}</span></td><td>{r.assignee||"—"}</td><td>{when(r.createdAt)}</td></tr>)}
    {list&&!list.rows.length&&<tr><td colSpan={8} className="ak-cx-none">No leads match.</td></tr>}</tbody></table>
    {list&&list.total>list.pageSize&&<div className="crm-pager"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>{page} / {Math.ceil(list.total/list.pageSize)} · {list.total} leads</span><button disabled={page*list.pageSize>=list.total} onClick={()=>setPage(p=>p+1)}>Next</button></div>}</div>
   {sel&&<aside className="crm-detail" aria-label="Lead details"><button className="crm-back" onClick={()=>setSel("")}>← All leads</button>
    {!l?<p>Loading…</p>:<>
     <h3>{l.id}</h3><p className="ak-cx-note">{l.formId} · {l.team||"Telesales"} · {l.createdAtKuwait}</p>
     <dl className="ak-cx-dl"><div><dt>Name</dt><dd dir="auto">{l.name||"—"}</dd></div><div><dt>Contact number</dt><dd dir="ltr">{l.mobile?<a href={`tel:+965${l.mobile}`}>+965 {l.mobile}</a>:"—"}</dd></div><div><dt>Email</dt><dd dir="ltr">{l.email?<a href={`mailto:${l.email}`}>{l.email}</a>:"—"}</dd></div>
      {l.answers.map(a=><div key={a.label}><dt>{a.label}</dt><dd dir="auto">{a.value}</dd></div>)}</dl>
     <div className="crm-form"><label>Status<select value={l.status} onChange={e=>act({status:e.target.value})}>{det.statuses.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Owner<span className="crm-inline"><input value={l.assignee} readOnly placeholder="Unassigned"/>{l.assignee!==me?<button onClick={()=>act({assignee:"me"})}>Assign to me</button>:<button onClick={()=>act({assignee:""})}>Unassign</button>}</span></label></div>
     {l.conversationId&&<button className="crm-btn" onClick={()=>openChat(l.conversationId)}>View conversation</button>}
     <h4>Follow-up notes</h4><form className="crm-note" onSubmit={e=>{e.preventDefault();if(note.trim())act({note});}}><textarea rows={2} maxLength={1000} placeholder="e.g. Called customer, will decide Friday" value={note} onChange={e=>setNote(e.target.value)}/><button className="ak-cx-primary" disabled={!note.trim()}>Add note</button></form>
     <ul className="crm-notes">{det.notes.map((n,i)=><li key={i}><b>{n.author}</b><small>{n.createdAtKuwait}</small><p dir="auto">{n.text}</p></li>)}{!det.notes.length&&<li className="ak-cx-none">No notes yet.</li>}</ul></>}</aside>}
  </div></div>;
}

export default function CrmAdmin({user,children}){
 const [tab,setTab]=useState("dashboard"),[preset,setPreset]=useState({}),[key,setKey]=useState(0);
 const go=(t,p={})=>{setPreset(p);setKey(k=>k+1);setTab(t);};
 const tabs=[["dashboard","Dashboard"],["conversations","Conversations"],["leads","Leads"],["ai","AI consultant"]];
 return <div className="crm">
  <nav className="crm-tabs" aria-label="CRM sections">{tabs.map(([id,label])=><button key={id} className={tab===id?"is-on":""} aria-current={tab===id?"page":undefined} onClick={()=>go(id)}>{label}</button>)}</nav>
  {tab==="dashboard"&&<Dashboard go={go}/>}
  {tab==="conversations"&&<Conversations key={key} me={user.name} preset={preset} openLead={id=>go("leads",{id})}/>}
  {tab==="leads"&&<Leads key={key} me={user.name} preset={preset} openChat={id=>go("conversations",{id})}/>}
  {tab==="ai"&&children}
 </div>;
}

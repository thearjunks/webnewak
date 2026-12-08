"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {Avatar,Empty,Icon,Pill,ago,api,hm,useInterval} from "./crm-ui";

/* Three-panel inbox: conversation list, live chat, customer CRM panel. Permissions are enforced by the API; the buttons only mirror them. */
const VIEW_TITLE={all:"All conversations",active:"Active chats",ai:"AI conversations",human:"Human agent conversations",waiting:"Waiting for agent",unassigned:"Unassigned",resolved:"Resolved",archived:"Archived",mine:"My chats"};
const STATUS_TONE={"Active":"g","Waiting for agent":"o","With agent":"b","On hold":"y","Completed":"n","Abandoned":"r"};
const PRIO={urgent:"r",high:"o",normal:"n",low:"n"};
export const who=c=>c.customer||(c.mobile?`•••${c.mobile.slice(-3)}`:"Guest "+c.id.slice(0,4));
function Row({c,on,pick}){
 return <button className={`cx-row ${on?"is-on":""} ${c.unread?"is-unread":""}`} onClick={()=>pick(c.id)}>
  <Avatar name={who(c)} size={40} status={c.status==="With agent"?"online":c.status==="Waiting for agent"?"busy":c.status==="Active"?"away":"offline"}/>
  <span className="cx-rowb"><span className="cx-rowt"><b>{who(c)}</b><em>{ago(c.lastAt)}</em></span>
   <span className="cx-rowp">{c.customerTyping?<i className="cx-typing-txt">typing…</i>:(c.preview||"…").slice(0,70)}</span>
   <span className="cx-rowm"><Pill tone={c.mode==="agent"?"b":"g"}>{c.mode==="agent"?"Human":"AI"}</Pill><Pill tone={STATUS_TONE[c.status]||"n"}>{c.status}</Pill>{c.priority!=="normal"&&<Pill tone={PRIO[c.priority]}>{c.priority}</Pill>}{c.department&&<small>{c.department}</small>}{c.assignee&&<small>@{c.assignee}</small>}</span></span>
  {c.unread>0&&<span className="cx-unread">{c.unread}</span>}</button>;
}
function Bubble({m}){
 const k=m.role;if(k==="system")return <div className="cx-sys">{m.text}</div>;
 if(k==="note")return <div className="cx-note"><Icon n="note" s={14}/><span><b>Internal note · {m.author||"staff"}</b>{m.text}<small>{hm(m.createdAt)}</small></span></div>;
 const right=k==="agent",label=k==="customer"?"Customer":k==="bot"?"AI consultant":m.author||"Agent";
 return <div className={`cx-msg is-${k} ${right?"is-right":""}`}><Avatar name={k==="bot"?"AI":label} ai={k==="bot"} size={28}/><div><small>{label} · {hm(m.createdAt)}{k==="customer"&&m.answered===false?" · AI could not answer":""}</small><p>{m.text}</p></div></div>;
}
export function Inbox({view,user,sel,setSel,agents,toast,refreshCounts}){
 const [q,setQ]=useState(""),[f,setF]=useState({status:"",priority:"",department:""}),[list,setList]=useState(null),[err,setErr]=useState("");
 const loadList=useCallback(()=>{const p=new URLSearchParams({view:view==="mine"?"mine":view,q,days:90,...Object.fromEntries(Object.entries(f).filter(([,v])=>v))});return api(`/api/admin/crm/conversations?${p}`).then(setList).catch(e=>setErr(e.message));},[view,q,f]);
 useEffect(()=>{setList(null);const t=setTimeout(loadList,q?250:0);return()=>clearTimeout(t);},[loadList]);useInterval(loadList,5000);
 return <div className={`cx-inbox ${sel?"has-sel":""}`}>
  <aside className="cx-list"><div className="cx-listh"><h2>{VIEW_TITLE[view]||"Conversations"}</h2><span>{list?.total??"…"}</span></div>
   <label className="cx-search"><Icon n="search" s={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search name, number, message…" aria-label="Search conversations"/></label>
   <div className="cx-filters"><select aria-label="Priority" value={f.priority} onChange={e=>setF({...f,priority:e.target.value})}><option value="">Any priority</option>{["urgent","high","normal","low"].map(p=><option key={p}>{p}</option>)}</select><select aria-label="Department" value={f.department} onChange={e=>setF({...f,department:e.target.value})}><option value="">Any department</option>{["Sales","Customer Support","Technical Support"].map(p=><option key={p}>{p}</option>)}</select></div>
   <div className="cx-rows">{err&&<p className="cx-err">{err}</p>}{!list?<div className="cx-skel"><i/><i/><i/></div>:list.rows.length?list.rows.map(c=><Row key={c.id} c={c} on={sel===c.id} pick={setSel}/>):<Empty title="No conversations here">New chats from AK-home3 appear instantly.</Empty>}</div></aside>
  {sel?<Thread id={sel} user={user} agents={agents} toast={toast} back={()=>setSel("")} refresh={()=>{loadList();refreshCounts();}}/>:<section className="cx-thread is-blank"><Empty title="Select a conversation">Pick a chat on the left to read it live, take it over and see the customer's CRM profile.</Empty></section>}
 </div>;
}
function Thread({id,user,agents,toast,back,refresh}){
 const [d,setD]=useState(null),[err,setErr]=useState(""),[text,setText]=useState(""),[mode,setMode]=useState("reply"),[ai,setAi]=useState(null),[busy,setBusy]=useState(false),[tr,setTr]=useState(false),[canned,setCanned]=useState([]),[replay,setReplay]=useState(null);
 const end=useRef(null),typed=useRef(0),mgr=["admin","manager"].includes(user.role);
 const load=useCallback(()=>api(`/api/admin/crm/conversations/${id}`).then(r=>{setD(r);setErr("");}).catch(e=>setErr(e.message)),[id]);
 useEffect(()=>{setD(null);setAi(null);setReplay(null);setText("");load();api(`/api/admin/crm/conversations/${id}`,{action:"seen"}).catch(()=>{});},[id]);
 useInterval(load,3000);
 useEffect(()=>{const el=end.current?.parentElement;if(el)el.scrollTop=el.scrollHeight;},[d?.messages?.length,replay]);
 useEffect(()=>{api("/api/admin/crm/canned").then(r=>setCanned(r.rows)).catch(()=>{});},[]);
 if(!d)return <section className="cx-thread"><div className="cx-skel"><i/><i/><i/></div>{err&&<p className="cx-err">{err}</p>}</section>;
 const c=d.conversation,mine=c.assignee===user.name,canAct=mgr||mine,live=c.mode==="agent";
 const act=async(body,msg)=>{setBusy(true);try{const r=await api(`/api/admin/crm/conversations/${id}`,body);setD(r);if(msg)toast(msg);refresh();return r;}catch(e){toast(e.message);}finally{setBusy(false);}};
 const send=async e=>{e?.preventDefault();const t=text.trim();if(!t)return;if(mode==="note"){await act({action:"note",text:t});}else await act({action:"reply",text:t});setText("");};
 const onType=v=>{setText(v);if(mode==="reply"&&live&&Date.now()-typed.current>2500){typed.current=Date.now();api(`/api/admin/crm/conversations/${id}`,{action:"typing"}).catch(()=>{});}};
 const sugg=async()=>{setAi({loading:true});try{setAi(await api(`/api/admin/crm/conversations/${id}/ai`));}catch(e){setAi({error:e.message});}};
 const msgs=replay==null?d.messages:d.messages.slice(0,replay);
 const play=()=>{let n=0;setReplay(0);const t=setInterval(()=>{n++;setReplay(n);if(n>=d.messages.length){clearInterval(t);setTimeout(()=>setReplay(null),1500);}},450);};
 return <>
  <section className="cx-thread">
   <header className="cx-th"><button className="cx-back" onClick={back} aria-label="Back to list"><Icon n="chev" s={18}/></button><Avatar name={who(c)} size={42} status={live?"online":"away"}/>
    <div><h2>{who(c)}</h2><span><Pill tone={STATUS_TONE[c.status]||"n"}>{c.status}</Pill><Pill tone={live?"b":"g"}>{live?`Human · ${c.assignee}`:"AI consultant"}</Pill><small>{c.journey} · {c.lang==="ar"?"Arabic":"English"}{c.department?` · ${c.department}`:""}</small></span></div>
    <div className="cx-acts">
     {!live&&c.status!=="Completed"&&<button className="cx-btn" disabled={busy} onClick={()=>act({action:"take"},"You are now handling this chat. The AI is silent.")}><Icon n="bolt" s={15}/>Take over</button>}
     {live&&canAct&&<><button className="cx-btn is-ghost" disabled={busy} onClick={()=>act({action:c.status==="On hold"?"resume":"hold"})}><Icon n="pause" s={14}/>{c.status==="On hold"?"Resume":"Hold"}</button><button className="cx-btn is-ghost" disabled={busy} onClick={()=>act({action:"release"},"Handed back to the AI.")}><Icon n="bot" s={14}/>Return to AI</button></>}
     {canAct&&c.status!=="Completed"&&<TransferMenu agents={agents} onGo={b=>act({action:"transfer",...b},"Transferred.")}/>}
     {(canAct||mgr)&&c.status!=="Completed"&&<button className="cx-btn is-ok" disabled={busy} onClick={()=>act({action:"resolve"},"Conversation resolved.")}><Icon n="check" s={15}/>Resolve</button>}
     {c.status==="Completed"&&<button className="cx-btn is-ghost" onClick={()=>act({action:"reopen"})}>Reopen</button>}
     <button className="cx-btn is-ghost" onClick={play} title="Replay this conversation">▶ Replay</button>
    </div></header>
   {err&&<p className="cx-err">{err}</p>}
   <div className="cx-msgs" aria-live="polite">{msgs.length?msgs.map(m=><Bubble key={m.id} m={m}/>):<Empty title="No messages yet"/>}{c.customerTyping&&<div className="cx-msg is-customer"><div><p className="cx-dots"><i/><i/><i/></p></div></div>}<div ref={end}/></div>
   {c.status==="Waiting for agent"&&!live&&<div className="cx-banner"><Icon n="bell" s={16}/>The customer is waiting for {c.department||"an agent"}{c.waitingSec?` (${Math.round(c.waitingSec/60)} min)`:""}. Take over to reply. The AI keeps helping until you do.</div>}
   {ai&&<div className="cx-ai"><header><b><Icon n="bot" s={15}/> AI suggestions</b><button onClick={()=>setAi(null)} aria-label="Close"><Icon n="x" s={13}/></button></header>
    {ai.loading?<p>Thinking…</p>:ai.error?<p className="cx-err">{ai.error}</p>:<><p className="cx-sum">{ai.summary}</p>{ai.suggestions.length?ai.suggestions.map((s,i)=><button key={i} className="cx-sug" onClick={()=>{setMode("reply");setText(s.text);}}><Pill tone="b">{s.kind}</Pill>{s.text.slice(0,200)}</button>):<p>No grounded suggestion for the last question. Write a verified answer yourself.</p>}</>}</div>}
   <form className="cx-compose" onSubmit={send}>
    <div className="cx-ctabs"><button type="button" className={mode==="reply"?"is-on":""} onClick={()=>setMode("reply")}>Reply</button><button type="button" className={mode==="note"?"is-on":""} onClick={()=>setMode("note")}>Internal note</button>
     <button type="button" onClick={sugg}><Icon n="bot" s={14}/> Suggest</button>
     {canned.length>0&&<select aria-label="Canned responses" value="" onChange={e=>{const r=canned.find(x=>String(x.id)===e.target.value);if(r){setMode("reply");setText(r.text);}}}><option value="">Canned replies</option>{canned.filter(x=>x.lang===c.lang||!x.lang).map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>}</div>
    <div className="cx-cin"><textarea value={text} rows={2} disabled={mode==="reply"&&(!live||!canAct)} onChange={e=>onType(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}}} placeholder={mode==="note"?"Private note (the customer never sees this)…":live&&canAct?"Write to the customer…":"Take over this chat to reply"}/>
     <button className="cx-send" disabled={busy||!text.trim()} aria-label="Send"><Icon n="send" s={18}/></button></div></form>
  </section>
  <Profile d={d} user={user} toast={toast} reload={load} act={act} jump={id=>{}}/>
 </>;
}
function TransferMenu({agents,onGo}){
 const [o,setO]=useState(false),[dept,setDept]=useState("Sales"),[ag,setAg]=useState("");
 const list=(agents||[]).filter(a=>a.kind==="agent"&&a.active&&a.department===dept);
 return <span className="cx-pop"><button type="button" className="cx-btn is-ghost" onClick={()=>setO(!o)}><Icon n="swap" s={14}/>Transfer</button>
  {o&&<div className="cx-menu"><label>Department<select value={dept} onChange={e=>{setDept(e.target.value);setAg("");}}>{["Sales","Customer Support","Technical Support"].map(x=><option key={x}>{x}</option>)}</select></label>
   <label>Agent<select value={ag} onChange={e=>setAg(e.target.value)}><option value="">Auto-assign / queue</option>{list.map(a=><option key={a.name} value={a.name}>{a.displayName} · {a.effectiveStatus}</option>)}</select></label>
   <button className="cx-btn" onClick={()=>{onGo({department:dept,agent:ag});setO(false);}}>Transfer chat</button></div>}</span>;
}
function Profile({d,user,toast,reload,act}){
 const c=d.conversation,l=d.lead,[tab,setTab]=useState("info"),[tag,setTag]=useState(""),[fu,setFu]=useState({dueAt:"",kind:"callback",note:""});
 const jr=[...new Set(d.messages.filter(m=>m.journey).map(m=>m.journey))];
 const sum=async()=>{};
 return <aside className="cx-prof"><div className="cx-pcard"><Avatar name={who(c)} size={64} status={c.mode==="agent"?"online":"away"}/><h3>{who(c)}</h3><small>{l?.mobile?`+965 ${l.mobile}`:"Guest visitor"}{l?.email?` · ${l.email}`:""}</small>
   <div className="cx-pmeta"><span><b>{c.customerMsgs}</b>customer</span><span><b>{c.botMsgs}</b>AI</span><span><b>{c.agentMsgs}</b>agent</span></div></div>
  <nav className="cx-ptabs">{[["info","Profile"],["follow","Follow-up"],["history","History"]].map(([k,t])=><button key={k} className={tab===k?"is-on":""} onClick={()=>setTab(k)}>{t}</button>)}</nav>
  {tab==="info"&&<div className="cx-pbody">
   <label>Priority<select value={c.priority} onChange={e=>act({action:"priority",priority:e.target.value})}>{["urgent","high","normal","low"].map(p=><option key={p}>{p}</option>)}</select></label>
   <div className="cx-tags">{c.tags.map(t=><button key={t} className="cx-chip" onClick={()=>act({action:"tags",tags:c.tags.filter(x=>x!==t)})}>{t} ×</button>)}<form onSubmit={e=>{e.preventDefault();if(tag.trim()){act({action:"tags",tags:[...c.tags,tag]});setTag("");}}}><input value={tag} onChange={e=>setTag(e.target.value)} placeholder="+ tag" aria-label="Add tag"/></form></div>
   <h4>Customer journey</h4><ol className="cx-journey">{[["Started",c.startedAt],...jr.map(j=>[j,null]),...(c.handoverAt?[["Handover → "+(c.department||"agent"),c.handoverAt]]:[]),...(l?[["Lead "+l.id,null]]:[]),...(c.status==="Completed"?[["Resolved",null]]:[])].map(([t,w],i)=><li key={i}><i/><span>{t}</span>{w&&<em>{hm(w)}</em>}</li>)}</ol>
   {l?<><h4>Lead</h4><div className="cx-lead"><Pill tone={l.status==="Converted"?"g":"b"}>{l.status}</Pill> {l.id}<div className="cx-chips">{["New","Contacted","Qualified","Converted","Closed"].map(s=><button key={s} className={`cx-chip ${l.status===s?"is-on":""}`} onClick={async()=>{try{await api(`/api/admin/crm/leads/${l.id}`,{status:s});toast(`Lead marked ${s}`);reload();}catch(e){toast(e.message);}}}>{s}</button>)}</div></div></>:<p className="cx-mut">No lead yet. A lead is created when the customer submits a form.</p>}
   {c.handoverReason&&<p className="cx-mut"><b>Handover reason:</b> {c.handoverReason}</p>}
   {d.rating&&<p className="cx-mut"><b>CSAT:</b> {"★".repeat(Number(d.rating.rating))} {d.rating.comment}</p>}
  </div>}
  {tab==="follow"&&<form className="cx-pbody" onSubmit={async e=>{e.preventDefault();try{await api("/api/admin/crm/followups",{...fu,dueAt:new Date(fu.dueAt).toISOString(),leadId:l?.id||"",convId:c.id});toast("Reminder scheduled");setFu({dueAt:"",kind:"callback",note:""});}catch(x){toast(x.message);}}}>
   <label>Type<select value={fu.kind} onChange={e=>setFu({...fu,kind:e.target.value})}><option>callback</option><option>follow-up</option><option>reminder</option></select></label>
   <label>When<input type="datetime-local" required value={fu.dueAt} onChange={e=>setFu({...fu,dueAt:e.target.value})}/></label><label>Note<input value={fu.note} onChange={e=>setFu({...fu,note:e.target.value})} maxLength={300}/></label><button className="cx-btn">Schedule</button></form>}
  {tab==="history"&&<div className="cx-pbody">{d.previous.length?d.previous.map(p=><a key={p.id} className="cx-prev" href={`#/conversations/all?c=${p.id}`}><b>{p.journey}</b><small>{p.status}</small><em>{ago(p.startedAt)}</em></a>):<p className="cx-mut">No earlier chats for this customer.</p>}
   <h4>Staff notes</h4>{d.messages.filter(m=>m.role==="note").map(m=><p key={m.id} className="cx-mut"><b>{m.author}</b> {m.text}</p>)}</div>}
 </aside>;
}

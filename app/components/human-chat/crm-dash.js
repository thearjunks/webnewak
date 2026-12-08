"use client";
import {useEffect,useMemo,useState} from "react";
import {Area,Avatar,Bars,Donut,Empty,Funnel,Gauge,Heat,Icon,Pill,Spark,ago,api,dur,hm,useInterval} from "./crm-ui";

/* Role dashboards. Every widget reads backend data; nothing here is invented. The "AI insights" are plain rules over those numbers. */
const safe=p=>p.catch(()=>null);
function useBundle(days,role){
 const [b,setB]=useState(null);
 const load=async()=>{const mgr=role==="admin"||role==="manager",lead=mgr||role==="sales";
  const [dash,rep,agents,fu,convs,leads]=await Promise.all([api(`/api/admin/crm/dashboard?days=${days}`),mgr?safe(api(`/api/admin/crm/reports?days=${days}`)):null,safe(api(`/api/admin/crm/agents?days=${days}`)),safe(api("/api/admin/crm/followups?state=open")),safe(api("/api/admin/crm/conversations?view=active&days=7")),lead?safe(api(`/api/admin/crm/leads?days=${days}`)):null]);
  setB({dash,rep,agents,fu,convs,leads});};
 useEffect(()=>{setB(null);load().catch(()=>setB({}));},[days,role]);useInterval(()=>load().catch(()=>{}),20000);return b;
}
const C=["var(--c1)","var(--c2)","var(--c3)","var(--c4)","var(--c5)"];
export const WIDGETS={
 kpis:{title:"Key numbers",span:12,render:({b,go})=>{const k=b.dash.kpis,d=b.dash.daily.map(x=>x.n);
  const t=[["Conversations",k.total,d,"chat","conversations/all"],["Handed to a person",k.handedOver,d.map((_,i)=>Math.round(d[i]*k.handoverRate/100)),"agent","conversations/human"],["Leads",k.leads,b.dash.daily.map(x=>Math.round(x.n*k.leadConversion/100)),"users","leads/all"],["Answer rate",`${k.answerRate}%`,d,"bot","ai/performance"]];
  return <div className="cx-kpis">{t.map(([l,v,s,i,to],n)=><button key={l} className="cx-kpi" style={{"--k":C[n]}} onClick={()=>go(to)}><span className="cx-kico"><Icon n={i}/></span><small>{l}</small><strong>{v}</strong><Spark data={s} color={C[n]}/></button>)}</div>;}},
 live:{title:"Live now",span:6,render:({b,inbox,go})=>{const k=b.dash.kpis,items=[["Active chats",k.active,"is-live","conversations/active"],["Waiting for an agent",inbox?.waiting??k.waiting,"is-wait","conversations/waiting"],["With an agent",k.withAgent,"is-agent","conversations/human"],["Agents online",inbox?.agentsOnline??0,"is-on","agents/availability"]];
  return <div className="cx-live">{items.map(([l,v,c,to])=><button key={l} className={c} onClick={()=>go(to)}><b>{v}</b><span>{l}</span><i/></button>)}</div>;}},
 trend:{title:"Conversations per day",span:6,render:({b})=>{const d=b.dash.daily;return d.length?<Area data={d.map(x=>x.n)} labels={d.map(x=>x.day.slice(5))}/>:<Empty title="No conversations yet">Chats from AK-home3 appear here as they happen.</Empty>;}},
 mix:{title:"AI vs human",span:4,render:({b})=>{const k=b.dash.kpis,ai=k.chatbotOnly,hu=k.handedOver,ab=k.abandoned;return <Donut size={150} center={k.total} sub="chats" parts={[{label:"AI only",v:ai,color:C[0]},{label:"With a person",v:hu,color:C[1]},{label:"Abandoned",v:ab,color:C[3]}]}/>;}},
 funnel:{title:"Sales funnel",span:4,render:({b})=>{const k=b.dash.kpis,l=Object.fromEntries((b.dash.leadsByStatus||[]).map(r=>[r.status,r.n]));const q=(l.Qualified||0)+(l.Converted||0);return <Funnel steps={[{label:"Conversations",v:k.total},{label:"Leads",v:k.leads},{label:"Contacted+",v:k.leads-(l.New||0)},{label:"Qualified",v:q},{label:"Converted",v:l.Converted||0}]}/>;}},
 sla:{title:"Service levels",span:4,render:({b})=>{const r=b.rep;if(!r)return <Gauge value={b.dash.kpis.answerRate} label="AI answer rate"/>;return <div className="cx-gauges"><Gauge value={r.response.slaFirstResponsePct} label={`First reply ≤ ${r.response.targets.firstResponseMin}m`}/><Gauge value={r.response.slaResolutionPct} color="var(--c1)" label={`Resolved ≤ ${r.response.targets.resolutionMin}m`}/><Gauge value={r.csat.average?Math.round(r.csat.average*20):0} color="var(--c4)" label={`CSAT ${r.csat.average??"–"}/5`}/></div>;}},
 leaders:{title:"Agent leaderboard",span:4,render:({b})=>{const a=(b.agents?.rows||[]).filter(x=>x.chats||x.leads).sort((x,y)=>y.resolved+y.converted*2-x.resolved-x.converted*2).slice(0,5);
  return a.length?<ol className="cx-lead">{a.map((x,i)=><li key={x.name}><em>{i+1}</em><Avatar name={x.displayName} size={30} status={x.effectiveStatus}/><span>{x.displayName}<small>{x.roleLabel}</small></span><b>{x.resolved} <small>resolved</small></b><b>{x.converted} <small>won</small></b></li>)}</ol>:<Empty title="No agent activity yet">Resolved chats and converted leads rank here.</Empty>;}},
 heat:{title:"Agent workload",span:4,render:({b})=>{const a=(b.agents?.rows||[]).filter(x=>x.kind==="agent"||x.chats);return a.length?<Heat rows={a.map(x=>({key:x.name,label:x.displayName.split(" ")[0],x}))} cols={["Open","Done","Leads","Won"]} cell={(r,c)=>({Open:r.x.openChats,Done:r.x.resolved,Leads:r.x.leads,Won:r.x.converted})[c]||0}/>:<Empty title="No agents">Create agents in Settings.</Empty>;}},
 presence:{title:"Team presence",span:4,render:({b,go})=>{const a=b.agents?.rows||[];return <div className="cx-presence">{a.map(x=><button key={x.name} onClick={()=>go("agents/availability")}><Avatar name={x.displayName} status={x.effectiveStatus} size={40}/><span>{x.displayName.split(" ")[0]}<small>{x.effectiveStatus}</small></span></button>)}{!a.length&&<Empty title="No team yet"/>}</div>;}},
 insights:{title:"AI insights",span:4,render:({b})=>{const k=b.dash.kpis,j=[...b.dash.journeys].sort((a,c)=>c.conversations-a.conversations)[0],u=b.dash.unansweredQs[0],ins=[];
  if(j)ins.push(["flag",`${j.name} is the busiest topic: ${j.conversations} chats, ${j.handovers} handed to a person.`]);
  if(u)ins.push(["bot",`The most common unanswered question (${u.n}×): “${u.sample.slice(0,70)}”. Add it to the knowledge base.`]);
  ins.push(["agent",k.handoverRate>=30?`Handover rate is ${k.handoverRate}%: review the AI's weakest topics.`:`Only ${k.handoverRate}% of chats needed a person; the AI is carrying the load.`]);
  if(k.waiting)ins.push(["bolt",`${k.waiting} customer${k.waiting>1?"s are":" is"} waiting for an agent right now.`]);
  return <ul className="cx-ins">{ins.map(([i,t])=><li key={t}><Icon n={i} s={16}/>{t}</li>)}</ul>;}},
 ticker:{title:"Live activity",span:4,render:({b,go})=>{const r=b.convs?.rows||[];return r.length?<ul className="cx-ticker">{r.slice(0,7).map(c=><li key={c.id} onClick={()=>go(`conversations/all?c=${c.id}`)}><Avatar name={c.customer||c.journey} size={26}/><span><b>{c.customer||"Guest"}</b> · {c.journey}<small>{c.status}{c.assignee?` · ${c.assignee}`:""}</small></span><em>{ago(c.lastAt)}</em></li>)}</ul>:<Empty title="Quiet right now">New chats appear here live.</Empty>;}},
 journeys:{title:"Topics",span:4,render:({b})=><Bars rows={b.dash.journeys.slice(0,7).map(j=>({label:j.name,v:j.conversations}))}/>},
 unanswered:{title:"Unanswered questions",span:6,render:({b})=>b.dash.unansweredQs.length?<ul className="cx-q">{b.dash.unansweredQs.slice(0,7).map(q=><li key={q.norm}><b>{q.n}×</b>{q.sample}</li>)}</ul>:<Empty title="Nothing unanswered">The AI answered every question in this period.</Empty>},
 queue:{title:"Incoming handovers",span:6,render:({b,go,act})=>{const r=(b.convs?.rows||[]).filter(c=>c.status==="Waiting for agent");return r.length?<ul className="cx-queue">{r.slice(0,6).map(c=><li key={c.id}><Avatar name={c.customer||"Guest"} size={34}/><span><b>{c.customer||"Guest"}</b><small>{c.department||"–"} · {c.handoverReason||c.journey}</small></span><Pill tone={c.priority==="urgent"||c.priority==="high"?"r":"n"}>{c.priority}</Pill><button className="cx-btn" onClick={()=>act(c.id)}>Take over</button></li>)}</ul>:<Empty title="No one is waiting">Handover requests land here instantly.</Empty>;}},
 pipeline:{title:"Lead pipeline",span:6,render:({b,go})=>{const l=b.leads?.counts||{},st=b.leads?.statuses||[];return <div className="cx-minipipe">{st.map((s,i)=><button key={s} onClick={()=>go("leads/pipeline")} style={{"--k":C[i%5]}}><b>{l[s]||0}</b><span>{s}</span></button>)}</div>;}},
 followups:{title:"Follow-ups due",span:6,render:({b,go,reload})=>{const r=b.fu?.rows||[];return r.length?<ul className="cx-fu">{r.slice(0,6).map(f=><li key={f.id} className={f.overdue?"is-over":""}><Icon n={f.kind==="callback"?"phone":"cal"} s={16}/><span><b>{f.leadName||f.leadId||"Reminder"}</b><small>{f.kind} · {f.dueAtKuwait||f.dueAt}{f.note?` · ${f.note}`:""}</small></span><button className="cx-btn is-ghost" onClick={async()=>{await api(`/api/admin/crm/followups/${f.id}`,{outcome:"Done"});reload();}}>Done</button></li>)}</ul>:<Empty title="No reminders">Schedule callbacks from any lead or chat.</Empty>;}},
 tickets:{title:"Support queue",span:6,render:({b,go})=>{const r=(b.convs?.rows||[]).filter(c=>["Waiting for agent","With agent","On hold"].includes(c.status));const by=p=>r.filter(c=>c.priority===p).length;
  return <><div className="cx-prio">{[["urgent","r"],["high","o"],["normal","b"],["low","n"]].map(([p,t])=><span key={p} className={`t-${t}`}><b>{by(p)}</b>{p}</span>)}</div>{r.filter(c=>["urgent","high"].includes(c.priority)).slice(0,4).map(c=><button key={c.id} className="cx-esc" onClick={()=>go(`conversations/all?c=${c.id}`)}><Icon n="flag" s={15}/>{c.customer||"Guest"} · {c.journey}<em>{ago(c.handoverAt||c.lastAt)}</em></button>)}</>;}}
};
const LAYOUTS={
 admin:["kpis","live","trend","mix","funnel","sla","leaders","heat","insights","presence","ticker","journeys"],
 ai:["kpis","mix","unanswered","journeys","insights","ticker"],
 agent:["live","queue","tickets","sla","presence","ticker","followups"],
 sales:["kpis","pipeline","funnel","queue","followups","leaders","insights"],
 support:["live","queue","tickets","mix","presence","ticker","followups"]
};
export const dashKind=(role,page)=>page==="ai"?"ai":page==="agent"?"agent":role==="sales"?"sales":["support","technical"].includes(role)?"support":"admin";
const TITLE={admin:"Administrator overview",ai:"AI consultant",agent:"Human agent workspace",sales:"Telesales dashboard",support:"Customer support dashboard"};
export function Dashboard({user,kind,go,inbox,act}){
 const [days,setDays]=useState(30),[edit,setEdit]=useState(false),key=`crm-widgets-${kind}`;
 const [ids,setIds]=useState(LAYOUTS[kind]);
 useEffect(()=>{try{const s=JSON.parse(localStorage.getItem(key));if(Array.isArray(s))setIds(s.filter(i=>WIDGETS[i]));else setIds(LAYOUTS[kind]);}catch{setIds(LAYOUTS[kind]);}},[key]);
 const save=n=>{setIds(n);try{localStorage.setItem(key,JSON.stringify(n));}catch{}};
 const b=useBundle(days,user.role),[drag,setDrag]=useState(null);
 const reload=()=>{setDays(d=>d);};
 if(!b)return <div className="cx-skel"><i/><i/><i/><i/></div>;
 if(!b.dash)return <Empty title="Could not load the dashboard">Check your connection and sign in again.</Empty>;
 const hidden=Object.keys(WIDGETS).filter(i=>!ids.includes(i));
 const move=(i,d)=>{const n=[...ids],j=i+d;if(j<0||j>=n.length)return;[n[i],n[j]]=[n[j],n[i]];save(n);};
 const drop=to=>{if(drag==null||drag===to)return;const n=[...ids],[m]=n.splice(drag,1);n.splice(to,0,m);save(n);setDrag(null);};
 return <div className="cx-dash">
  <div className="cx-head"><div><h1>{TITLE[kind]}</h1><p>Hello {user.displayName||user.name}. Live data, refreshed every 20 seconds.</p></div>
   <div className="cx-tools"><select aria-label="Period" value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,30,90].map(d=><option key={d} value={d}>Last {d} days</option>)}</select>
    <button className={`cx-btn ${edit?"":"is-ghost"}`} onClick={()=>setEdit(!edit)}>{edit?"Done":"Customize"}</button></div></div>
  {edit&&<div className="cx-addbar"><span>Drag widgets to reorder or use the arrows. Add:</span>{hidden.map(i=><button key={i} className="cx-chip" onClick={()=>save([...ids,i])}><Icon n="plus" s={13}/>{WIDGETS[i].title}</button>)}<button className="cx-chip" onClick={()=>save(LAYOUTS[kind])}>Reset</button></div>}
  <div className="cx-grid">{ids.map((id,i)=>{const w=WIDGETS[id];return <section key={id} className={`cx-card span-${w.span} ${edit?"is-edit":""}`} draggable={edit} onDragStart={()=>setDrag(i)} onDragOver={e=>edit&&e.preventDefault()} onDrop={()=>drop(i)}>
   {id!=="kpis"&&<header><h3>{w.title}</h3>{edit&&<span className="cx-wtools"><button aria-label="Move left" onClick={()=>move(i,-1)}>‹</button><button aria-label="Move right" onClick={()=>move(i,1)}>›</button><button aria-label="Remove" onClick={()=>save(ids.filter(x=>x!==id))}><Icon n="x" s={14}/></button></span>}</header>}
   {id==="kpis"&&edit&&<span className="cx-wtools is-float"><button onClick={()=>move(i,1)}>›</button><button onClick={()=>save(ids.filter(x=>x!==id))}><Icon n="x" s={14}/></button></span>}
   {w.render({b,go,inbox,act,reload})}</section>;})}</div></div>;
}

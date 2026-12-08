"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {Avatar,Icon,Pill,Toast,ago,api,useInterval} from "./crm-ui";
import {Dashboard,dashKind} from "./crm-dash";
import {Inbox} from "./crm-inbox";
import {Customers,Leads} from "./crm-leads";
import {Agents,Canned,Departments,Monitoring,Reports,Settings} from "./crm-team";
import "./crm-app.css";

/* AK-home3 CRM shell: grouped collapsible sidebar, hash routes, command bar (Ctrl+K), notification centre, presence, themes.
   Route = "#/<section>/<view>?c=<conversation>". Visibility here is cosmetic; the API enforces every permission. */
const MGR=["admin","manager"];
const NAV=[
 {g:"Dashboard",i:"dash",items:[["overview","Dashboard overview"],["performance","Performance analytics","m"],["activity","Activity reports","m"]],key:"dashboard"},
 {g:"Conversations",i:"chat",key:"conversations",items:[["all","All conversations"],["active","Active chats"],["ai","AI conversations"],["human","Human agent conversations"],["waiting","Waiting for agent","waiting"],["unassigned","Unassigned conversations","unassigned"],["resolved","Resolved conversations"],["archived","Archived conversations"]]},
 {g:"Leads & Customers",i:"users",key:"leads",need:"leads",items:[["all","All leads"],["new","New leads","newLeads"],["qualified","Qualified leads"],["followups","Follow-ups","followupsDue"],["customers","Customer profiles"],["assign","Lead assignment","m"],["pipeline","Lead pipeline"],["calendar","Follow-up calendar"]]},
 {g:"AI Consultant",i:"bot",key:"ai",items:[["chat","AI chat management"],["training","Training & knowledge base"],["monitoring","AI response monitoring"],["handover","AI handover rules"],["performance","AI performance"],["suggested","Suggested responses"]]},
 {g:"Human Agents",i:"agent",key:"agents",items:[["live","Agent live chat","mine"],["availability","Agent availability"],["assignments","Agent assignments"],["telesales","Telesales team"],["support","Customer support team"],["performance","Agent performance"]]},
 {g:"Departments & Routing",i:"route",key:"departments",items:[["sales","Sales department"],["support","Customer support"],["technical","Technical support"],["auto","Automatic assignment"],["escalation","Escalation rules"]]},
 {g:"Reports & Analytics",i:"chart",key:"reports",need:"m",items:[["conversations","Conversation reports"],["sales","Sales conversion"],["aihuman","AI vs human performance"],["response","Response time reports"],["productivity","Agent productivity"]]},
 {g:"Settings",i:"gear",key:"settings",items:[["general","General settings"],["widget","Chat widget settings"],["notifications","Notifications"],["roles","User roles & permissions"],["integrations","Integrations"]]}
];
const parse=()=>{const h=(typeof location!=="undefined"?location.hash:"").replace(/^#\/?/,""),[p,qs]=h.split("?"),[s,v]=p.split("/");return {s:s||"dashboard",v:v||"",c:new URLSearchParams(qs||"").get("c")||""};};
const canSee=(n,user)=>{const m=MGR.includes(user.role),lead=m||user.role==="sales";if(n.need==="m"&&!m)return false;if(n.need==="leads"&&!lead)return false;return true;};
const itemOk=(it,user)=>!(it[2]==="m"&&!MGR.includes(user.role));

export default function CrmShell({user,onSignOut,renderLegacy}){
 const [r,setR]=useState({s:"dashboard",v:"overview",c:""}),[collapsed,setCollapsed]=useState(false),[hidden,setHidden]=useState(false),[mobile,setMobile]=useState(false),[theme,setTheme]=useState("light"),[inbox,setInbox]=useState(null),[toast,setToast]=useState(""),
  [cmd,setCmd]=useState(false),[bell,setBell]=useState(false),[fab,setFab]=useState(false),[agents,setAgents]=useState([]),[events,setEvents]=useState([]),[prefs,setPrefsS]=useState({sound:true,desktop:false,ticker:true}),[me,setMe]=useState("online");
 const prev=useRef(null),seenIds=useRef(new Set());
 useEffect(()=>{const on=()=>setR(parse());on();addEventListener("hashchange",on);return()=>removeEventListener("hashchange",on);},[]);
 useEffect(()=>{try{const t=localStorage.getItem("crm-theme");setTheme(t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));setCollapsed(localStorage.getItem("crm-collapsed")==="1");setHidden(localStorage.getItem("crm-hidden")==="1");const p=JSON.parse(localStorage.getItem("crm-prefs"));if(p)setPrefsS(x=>({...x,...p}));}catch{}},[]);
 const setThemeP=t=>{setTheme(t);try{localStorage.setItem("crm-theme",t);}catch{}};
 const setPrefs=p=>{setPrefsS(p);try{localStorage.setItem("crm-prefs",JSON.stringify(p));}catch{}};
 const go=useCallback(to=>{location.hash="#/"+to;setMobile(false);setCmd(false);setBell(false);},[]);
 const say=useCallback(m=>setToast(m),[]);
 const ping=useCallback(text=>{setEvents(e=>[{text,at:new Date().toISOString()},...e].slice(0,25));say(text);
  try{if(prefs.sound){const a=new (window.AudioContext||window.webkitAudioContext)(),o=a.createOscillator(),g=a.createGain();o.connect(g);g.connect(a.destination);o.frequency.value=720;g.gain.value=.05;o.start();o.stop(a.currentTime+.12);}
   if(prefs.desktop&&Notification.permission==="granted")new Notification("stc CRM",{body:text});}catch{}},[prefs,say]);
 const refreshCounts=useCallback(()=>api(`/api/admin/crm/inbox?status=${me}`).then(n=>{
  const p=prev.current;if(p){if(n.unassigned>p.unassigned)ping("New customer waiting for an agent");if(n.newLeads>p.newLeads)ping("New lead received");if(n.followupsDue>p.followupsDue)ping("A follow-up is due");if(n.unread>p.unread)ping("New customer message");}
  prev.current=n;setInbox(n);}).catch(e=>{if(e.status===401)onSignOut(true);}),[me,ping,onSignOut]);
 useEffect(()=>{refreshCounts();},[me]);useInterval(refreshCounts,6000);
 useEffect(()=>{api("/api/admin/crm/agents?days=30").then(d=>setAgents(d.rows)).catch(()=>{});},[r.s]);
 useEffect(()=>{const k=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();setCmd(c=>!c);}if(e.key==="Escape"){setCmd(false);setBell(false);}};addEventListener("keydown",k);return()=>removeEventListener("keydown",k);},[]);
 const act=async id=>{try{await api(`/api/admin/crm/conversations/${id}`,{action:"take"});say("You are handling this chat");go(`conversations/mine?c=${id}`);}catch(e){say(e.message);}};
 const nav=useMemo(()=>NAV.filter(n=>canSee(n,user)),[user]);
 const status=s=>{setMe(s);say(`You are ${s}`);};
 const section=r.s,view=r.v||(NAV.find(n=>n.key===section)?.items[0][0])||"";
 const legacy=renderLegacy?renderLegacy(user.role):null;
 let body;
 if(section==="dashboard"){body=view==="performance"||view==="activity"?<Reports view={view} toast={say}/>:<Dashboard user={user} kind={dashKind(user.role,"")} go={go} inbox={inbox} act={act}/>;}
 else if(section==="conversations")body=<Inbox view={view} user={user} sel={r.c} setSel={c=>go(`conversations/${view}${c?`?c=${c}`:""}`)} agents={agents} toast={say} refreshCounts={refreshCounts}/>;
 else if(section==="leads")body=view==="customers"?<Customers toast={say} go={go}/>:<Leads view={view} user={user} agents={agents} toast={say} go={go} refreshCounts={refreshCounts}/>;
 else if(section==="ai")body=view==="performance"?<Dashboard user={user} kind="ai" go={go} inbox={inbox} act={act}/>:view==="monitoring"?<Monitoring go={go}/>:view==="handover"?<Departments view="escalation" user={user} toast={say} go={go} act={act}/>:view==="suggested"?<Canned user={user} toast={say}/>:<div className="cx-page"><div className="cx-head"><div><h1>{view==="training"?"Training & knowledge base":"AI chat management"}</h1><p>Knowledge coverage, conversation quality and consultant settings.</p></div></div><div className="cx-legacy">{legacy}</div></div>;
 else if(section==="agents")body=view==="live"?<Inbox view="mine" user={user} sel={r.c} setSel={c=>go(`agents/live${c?`?c=${c}`:""}`)} agents={agents} toast={say} refreshCounts={refreshCounts}/>:<Agents view={view} user={user} toast={say} go={go} setStatus={status} me={me}/>;
 else if(section==="departments")body=<Departments view={view} user={user} toast={say} go={go} act={act}/>;
 else if(section==="reports")body=MGR.includes(user.role)?<Reports view={view} toast={say}/>:<div className="cx-page"><p>Reports are available to managers and administrators.</p></div>;
 else if(section==="settings")body=<Settings view={view} user={user} toast={say} theme={theme} setTheme={setThemeP} prefs={prefs} setPrefs={setPrefs}>{legacy}</Settings>;
 else body=<Dashboard user={user} kind={dashKind(user.role,"")} go={go} inbox={inbox} act={act}/>;
 const badge=k=>k&&k!=="m"&&inbox?inbox[k]||0:0;
 const bellCount=(inbox?.unassigned||0)+(inbox?.followupsDue||0)+(inbox?.unread||0);
 const full=section==="conversations"||(section==="agents"&&view==="live");
 return <div className={`cx ${collapsed?"is-collapsed":""} ${hidden?"is-hidden":""} ${mobile?"is-mobile-open":""}`} data-theme={theme}>
  <aside className="cx-side"><div className="cx-brand"><span className="cx-logo">stc</span><div><b>AK-home3</b><small>Engagement CRM</small></div><button className="cx-hide" aria-label="Hide menu" title="Hide menu" onClick={()=>{setHidden(true);setMobile(false);try{localStorage.setItem("crm-hidden","1");}catch{}}}>‹</button></div>
   <nav aria-label="CRM navigation">{nav.map(n=><div key={n.key} className={`cx-grp ${section===n.key?"is-on":""}`}><button className="cx-gh" onClick={()=>{setCollapsed(false);go(`${n.key}/${n.items.find(i=>itemOk(i,user))[0]}`);}} title={n.g}><Icon n={n.i}/><span>{n.g}</span>{n.key==="conversations"&&(inbox?.unassigned||0)>0&&<em className="cx-badge">{inbox.unassigned}</em>}</button>
    {section===n.key&&<ul>{n.items.filter(i=>itemOk(i,user)).filter(i=>!(n.key==="leads"&&i[0]==="assign"&&!MGR.includes(user.role))).map(([k,t,b])=><li key={k}><button className={view===k?"is-on":""} onClick={()=>go(`${n.key}/${k}`)}>{t}{badge(b)>0&&<em className="cx-badge">{badge(b)}</em>}</button></li>)}</ul>}</div>)}</nav>
   <div className="cx-sidef"><button onClick={()=>{setCollapsed(!collapsed);try{localStorage.setItem("crm-collapsed",collapsed?"0":"1");}catch{}}} aria-label="Collapse sidebar"><Icon n="menu"/><span>Collapse</span></button></div></aside>
  <div className="cx-main">
   <header className="cx-top"><button className="cx-burger" onClick={()=>{if(matchMedia("(max-width:860px)").matches)setMobile(!mobile);else{const h=!hidden;setHidden(h);try{localStorage.setItem("crm-hidden",h?"1":"0");}catch{}}}} aria-label={hidden?"Show menu":"Hide menu"} aria-expanded={!hidden} title={hidden?"Show menu":"Hide menu"}><Icon n="menu"/></button>
    <button className="cx-cmdbtn" onClick={()=>setCmd(true)}><Icon n="search" s={15}/><span>Search or jump to…</span><kbd>Ctrl K</kbd></button>
    {prefs.ticker&&inbox&&<div className="cx-tick" aria-live="off"><span className="cx-pulse"/><span>{[`${inbox.waiting} waiting`,`${inbox.agentsOnline} agents online`,`${inbox.mine} in my queue`,`${inbox.followupsDue} follow-ups due`].join("  ·  ")}</span></div>}
    <div className="cx-topr">
     {user.kind==="agent"&&<select className={`cx-status s-${me}`} aria-label="My availability" value={me} onChange={e=>status(e.target.value)}>{["online","busy","away","offline"].map(s=><option key={s}>{s}</option>)}</select>}
     <button className="cx-ibtn" onClick={()=>setThemeP(theme==="dark"?"light":"dark")} aria-label="Toggle dark mode"><Icon n={theme==="dark"?"sun":"moon"}/></button>
     <span className="cx-bellw"><button className="cx-ibtn" onClick={()=>setBell(!bell)} aria-label="Notifications"><Icon n="bell"/>{bellCount>0&&<em className="cx-badge is-dot">{bellCount}</em>}</button>
      {bell&&<div className="cx-notif"><header><b>Notifications</b><button onClick={()=>setEvents([])}>Clear</button></header>
       {[["Customers waiting",inbox?.unassigned,"conversations/unassigned"],["Follow-ups due",inbox?.followupsDue,"leads/followups"],["New leads",inbox?.newLeads,"leads/new"],["Unread in my chats",inbox?.unread,"agents/live"]].filter(x=>x[1]>0).map(([t,n,to])=><button key={t} onClick={()=>go(to)}><b>{n}</b>{t}</button>)}
       {events.map((e,i)=><p key={i}><Icon n="bolt" s={13}/>{e.text}<em>{ago(e.at)}</em></p>)}{!events.length&&!bellCount&&<p className="cx-mut">You're all caught up.</p>}</div>}</span>
     <span className="cx-me"><Avatar name={user.displayName||user.name} size={34} status={me==="offline"&&user.kind!=="agent"?"online":me}/><span><b>{user.displayName||user.name}</b><small>{user.roleLabel||user.role}</small></span><button className="cx-so" onClick={()=>onSignOut()}>Sign out</button></span></div></header>
   <main className={`cx-body ${full?"is-full":""}`} key={section+view}>{body}</main></div>
  <div className="cx-fab"><div className={fab?"is-open":""}>{[["Search","search",()=>setCmd(true)],["Waiting chats","chat",()=>go("conversations/waiting")],["New callback","phone",()=>go("leads/calendar")],["Toggle theme",theme==="dark"?"sun":"moon",()=>setThemeP(theme==="dark"?"light":"dark")]].map(([t,i,fn])=><button key={t} onClick={()=>{fn();setFab(false);}} aria-label={t} title={t}><Icon n={i} s={17}/><span>{t}</span></button>)}</div><button className="cx-fabm" onClick={()=>setFab(!fab)} aria-label="Quick actions"><Icon n={fab?"x":"bolt"} s={22}/></button></div>
  {cmd&&<Command nav={nav} user={user} go={go} close={()=>setCmd(false)} theme={()=>setThemeP(theme==="dark"?"light":"dark")} out={()=>onSignOut()}/>}
  <Toast msg={toast} onDone={()=>setToast("")}/></div>;
}
function Command({nav,user,go,close,theme,out}){
 const [q,setQ]=useState(""),[hits,setHits]=useState({c:[],l:[]}),[i,setI]=useState(0),ref=useRef(null);
 useEffect(()=>{ref.current?.focus();},[]);
 const base=useMemo(()=>[...nav.flatMap(n=>n.items.filter(x=>itemOk(x,user)).map(([k,t])=>({t:`${n.g} › ${t}`,to:`${n.key}/${k}`,i:n.i}))),{t:"Toggle dark / light mode",fn:theme,i:"moon"},{t:"Sign out",fn:out,i:"x"}],[nav,user]);
 useEffect(()=>{if(q.trim().length<2){setHits({c:[],l:[]});return;}const t=setTimeout(async()=>{const [c,l]=await Promise.all([api(`/api/admin/crm/conversations?q=${encodeURIComponent(q)}&days=365`).catch(()=>({rows:[]})),MGR.includes(user.role)||user.role==="sales"?api(`/api/admin/crm/leads?q=${encodeURIComponent(q)}&days=365`).catch(()=>({rows:[]})):{rows:[]}]);setHits({c:c.rows.slice(0,4),l:l.rows.slice(0,4)});},200);return()=>clearTimeout(t);},[q]);
 const items=[...base.filter(x=>x.t.toLowerCase().includes(q.toLowerCase())).slice(0,8),...hits.c.map(c=>({t:`Chat · ${c.customer||"Guest"} · ${c.journey}`,to:`conversations/all?c=${c.id}`,i:"chat"})),...hits.l.map(x=>({t:`Lead · ${x.name} · ${x.id}`,to:"leads/all",i:"users"}))];
 const run=it=>{if(it.fn){it.fn();close();}else go(it.to);};
 return <div className="cx-cmd" role="dialog" aria-label="Command bar"><button className="cx-scrim" aria-label="Close" onClick={close}/><div><label><Icon n="search"/><input ref={ref} value={q} onChange={e=>{setQ(e.target.value);setI(0);}} placeholder="Jump to a page, chat or lead…" onKeyDown={e=>{if(e.key==="ArrowDown"){e.preventDefault();setI(Math.min(items.length-1,i+1));}if(e.key==="ArrowUp"){e.preventDefault();setI(Math.max(0,i-1));}if(e.key==="Enter"&&items[i])run(items[i]);}}/><kbd>Esc</kbd></label>
  <ul>{items.map((it,n)=><li key={it.t+n}><button className={n===i?"is-on":""} onMouseEnter={()=>setI(n)} onClick={()=>run(it)}><Icon n={it.i} s={16}/>{it.t}</button></li>)}{!items.length&&<li className="cx-mut">No matches</li>}</ul></div></div>;
}

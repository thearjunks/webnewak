"use client";
import {useCallback,useEffect,useState} from "react";
import CrmWorkspace from "./CrmWorkspace";
import "./consultant-admin.css";

/*
 Admin dashboard: AK-home3 digital consultant. Knowledge base, conversations, sales funnel, AI configuration and
 improvement suggestions (reviewed by a person; nothing is applied to the AI automatically).
 Support agents can read it; only administrators can change the greeting and conversation starters.
*/
const L={
 en:{title:"AI digital consultant",lead:"Knowledge coverage, conversation quality and assisted sales for the AK-home3 consultant.",period:"Period",days:d=>`Last ${d} days`,refresh:"Refresh",
  kpi:{conversations:"Conversations",aiFailures:"AI service failures",leads:"Leads",leadCompletion:"Lead form completion",messages:"Messages",averageResponseMs:"Avg response",unansweredRate:"Unanswered",escalationRate:"Escalated to a person",abandonmentRate:"Abandoned",conversationToPurchase:"Chat → purchase",checkoutCompletion:"Checkout completion",recommendationAcceptance:"Recommendation accepted",csat:"Satisfaction (1–5)",assistedOrders:"Assisted orders (preview)",arabicShare:"Arabic messages"},
  funnel:"Sales journey",events:"Journey events",signals:"What customers asked for",intent:"Intent",sentiment:"Sentiment",stage:"Purchase stage",display:"Answer layout",unanswered:"Unanswered questions",lowRated:"Low-rated answers",none:"Nothing yet.",
  knowledge:"Knowledge base",indexed:"Indexed records",built:"Last sync",model:"Vector model",changes:"Last sync changes",history:"Sync history",coverage:"Website coverage",empty:"Records without text",dupes:"Duplicate titles",resync:"Re-run the content sync on the server with: npm run ai:knowledge-build (then restart).",
  ai:"AI configuration",llm:"Language model",keyOk:"API key configured",keyMissing:"API key missing: answers will fail",emb:"Embeddings",integrations:"Integrations",suggest:"Improvement suggestions",suggestLead:"Generated from the data above. Review before changing content or behaviour.",
  config:"Greeting & conversation starters",intro:"Introduction",starters:"Starters (label → message sent)",save:"Save",reset:"Reset to defaults",saved:"Saved.",readOnly:"Only administrators can change these settings.",add:"Add starter",remove:"Remove",products:"Most selected products",tickets:"Support requests",open:"open"},
};
const pct=v=>v==null?"—":`${v}%`,fmt=(k,v)=>v==null?"—":k==="averageResponseMs"?`${(v/1000).toFixed(1)} s`:/Rate|Share|Purchase|Completion|Acceptance/.test(k)?pct(v):String(v);
const date=v=>v?new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuwait",dateStyle:"medium",timeStyle:"short"}).format(new Date(v)):"—";
async function api(url,body,method){const r=await fetch(url,{method:method||(body?"POST":"GET"),credentials:"same-origin",headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined,cache:"no-store"});const d=await r.json();if(!r.ok)throw Object.assign(new Error(d.error||"Unable to load."),{status:r.status});return d;}
function Bars({rows}){const max=Math.max(1,...rows.map(r=>r.n));return rows.length?<ul className="ak-cx-bars">{rows.map(r=><li key={r.name}><span>{r.name.replaceAll("_"," ")}</span><i style={{width:`${Math.max(3,r.n/max*100)}%`}}/><b>{r.n}</b></li>)}</ul>:<p className="ak-cx-none">{L.en.none}</p>;}

export default function ConsultantAdmin({role}){
 const t=L.en,[days,setDays]=useState(30),[data,setData]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(false),[draft,setDraft]=useState(null),[notice,setNotice]=useState(""),admin=role==="admin";
 const load=useCallback(async()=>{setLoading(true);setError("");try{const d=await api(`/api/admin/consultant?days=${days}`);setData(d);setDraft(JSON.parse(JSON.stringify(d.config)));}catch(e){setError(e.message);}finally{setLoading(false);}},[days]);
 useEffect(()=>{load();},[load]);
 async function save(reset){setNotice("");setError("");try{const c=await api("/api/admin/consultant/config",reset?{reset:true}:draft,"PUT");setDraft(c);setData(d=>({...d,config:c}));setNotice(t.saved);}catch(e){setError(e.message);}}
 if(!data)return <section className="ak-cx">{error?<p className="ak-cx-error" role="alert">{error}</p>:<p>{loading?"Loading…":""}</p>}</section>;
 const k=data.knowledge,maxFunnel=Math.max(1,...data.salesSteps.map(s=>data.funnel[s].sessions));
 const setStarter=(lang,i,key,v)=>setDraft(d=>{const n=JSON.parse(JSON.stringify(d));n.starters[lang][i][key]=v;return n;});
 return <section className="ak-cx">
  <header className="ak-cx-head"><div><h2>{t.title}</h2><p>{t.lead}</p></div><label>{t.period}<select value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,30,90].map(d=><option key={d} value={d}>{t.days(d)}</option>)}</select></label><button onClick={load} disabled={loading}>{t.refresh}</button></header>
  {error&&<p className="ak-cx-error" role="alert">{error}</p>}
  <div className="ak-cx-kpis">{Object.entries(data.kpis).filter(([key])=>t.kpi[key]).map(([key,v])=><article key={key}><small>{t.kpi[key]}</small><strong>{fmt(key,v)}</strong></article>)}</div>
  <div className="ak-cx-grid">
   <article><h3>{t.funnel}</h3><ol className="ak-cx-funnel">{data.salesSteps.map(s=><li key={s}><span>{s.replaceAll("_"," ")}</span><i style={{width:`${Math.max(2,data.funnel[s].sessions/maxFunnel*100)}%`}}/><b>{data.funnel[s].sessions}</b></li>)}</ol>
    <p className="ak-cx-note">{t.tickets}: {data.tickets.created} ({data.tickets.open} {t.open}) · Orders: {data.orders.created} created, {data.orders.paid} paid (preview)</p></article>
   <article><h3>{t.suggest}</h3><p className="ak-cx-note">{t.suggestLead}</p>{data.suggestions.length?<ul className="ak-cx-suggest">{data.suggestions.map((s,i)=><li key={i}><b>{s.area}</b>{s.text}</li>)}</ul>:<p className="ak-cx-none">{t.none}</p>}</article>
   <article><h3>{t.signals}</h3><div className="ak-cx-split">{["intent","sentiment","stage","display"].map(key=><div key={key}><h4>{t[key]}</h4><Bars rows={data.signals[key]}/></div>)}</div></article>
   <article><h3>{t.unanswered}</h3>{data.unanswered.length?<ol className="ak-cx-list">{data.unanswered.map(u=><li key={u.query}><span>{u.query}<small>{date(u.last)}</small></span><b>{u.n}</b></li>)}</ol>:<p className="ak-cx-none">{t.none}</p>}
    <h3>{t.lowRated}</h3>{data.lowRated.length?<ol className="ak-cx-list">{data.lowRated.map((u,i)=><li key={i}><span>{u.query}{u.comment&&<small>“{u.comment}”</small>}</span><b>{u.rating}</b></li>)}</ol>:<p className="ak-cx-none">{t.none}</p>}</article>
   <article><h3>{t.knowledge}</h3>{k.error?<p className="ak-cx-error">{k.error}</p>:<dl className="ak-cx-dl">
    <div><dt>{t.indexed}</dt><dd>{k.indexed} ({Object.entries(k.byLanguage).map(([l,n])=>`${l.toUpperCase()} ${n}`).join(" · ")})</dd></div>
    <div><dt>{t.built}</dt><dd>{date(k.builtAt)}{k.ageDays!=null&&` (${k.ageDays} d ago)`}</dd></div>
    <div><dt>{t.model}</dt><dd>{k.model||"—"}</dd></div>
    <div><dt>{t.changes}</dt><dd>{k.changes?`+${k.changes.added} new · ${k.changes.changed} changed · −${k.changes.removed} removed · ${k.changes.rejected} rejected`:"—"}</dd></div>
    <div><dt>{t.empty} / {t.dupes}</dt><dd>{k.emptyText} / {k.duplicateTitles}</dd></div>
    {k.coverage&&<div><dt>{t.coverage}</dt><dd>{k.coverage.capturedWithSearchableText} of {k.coverage.capturedPages} captured pages searchable · {k.coverage.localRoutes} local routes</dd></div>}
    <div><dt>By type</dt><dd>{Object.entries(k.byKind).map(([n,c])=>`${n} ${c}`).join(" · ")}</dd></div></dl>}
    {k.history?.length>0&&<><h4>{t.history}</h4><ol className="ak-cx-list">{k.history.map(h=><li key={h.builtAt}><span>{date(h.builtAt)}</span><b>{h.documents}</b></li>)}</ol></>}
    <p className="ak-cx-note">{t.resync}</p></article>
   <article><h3>{t.ai}</h3><dl className="ak-cx-dl"><div><dt>{t.llm}</dt><dd>{data.ai.model} · {data.ai.configured?t.keyOk:t.keyMissing}</dd></div><div><dt>{t.emb}</dt><dd>{data.ai.embeddings}</dd></div>
    {Object.entries(data.ai.integrations).map(([n,v])=><div key={n}><dt>{n.toUpperCase()}</dt><dd>{v}</dd></div>)}</dl>
    {data.products.length>0&&<><h4>{t.products}</h4><Bars rows={data.products}/></>}</article>
  </div>
  <article className="ak-cx-leads"><h3>Leads &amp; telesales queue <small className="ak-cx-note">({data.leads.open} new)</small></h3><p className="ak-cx-note">Website lead forms completed in the chat (definitions from the stc CMS). Stored locally for the sales team; not yet sent to the stc lead / ticket system. Contact details are masked.</p>
   {data.leads.byForm.length||Object.keys(data.leads.funnel).length?<div className="ak-cx-table"><table><thead><tr><th>Form</th><th>Started</th><th>Submitted</th><th>Success</th><th>Failed</th><th>Saved</th></tr></thead><tbody>
    {[...new Set([...Object.keys(data.leads.funnel),...data.leads.byForm.map(r=>r.formId)])].map(id=>{const f=data.leads.funnel[id]||{},saved=data.leads.byForm.filter(r=>r.formId===id).reduce((s,r)=>s+r.n,0);return <tr key={id}><td>{id}</td><td>{f.started||0}</td><td>{f.submitted||0}</td><td>{f.success||0}</td><td>{f.failed||0}</td><td>{saved}</td></tr>;})}</tbody></table></div>:<p className="ak-cx-none">{t.none}</p>}
   {data.leads.recent.length>0&&<><h4>Latest leads</h4><div className="ak-cx-table"><table><thead><tr><th>Reference</th><th>Form</th><th>Name</th><th>Contact</th><th>Details</th><th>Team</th><th>Received</th><th>Status</th></tr></thead><tbody>{data.leads.recent.map(l=><tr key={l.id}><td>{l.id}</td><td>{l.formId}</td><td dir="auto">{l.name}</td><td dir="ltr">{l.mobile}{l.email&&<small> · {l.email}</small>}</td><td dir="auto">{l.answers.map(a=>`${a.label}: ${a.value}`).join(" · ")||"—"}</td><td>{l.team||"—"}</td><td>{l.createdAtKuwait}</td><td><select aria-label={`Status of ${l.id}`} value={l.status} onChange={async e=>{const status=e.target.value;try{await api(`/api/admin/consultant/leads/${l.id}`,{status},"PATCH");setData(d=>({...d,leads:{...d.leads,recent:d.leads.recent.map(x=>x.id===l.id?{...x,status}:x)}}));}catch(x){setError(x.message);}}}>{data.leads.statuses.map(s=><option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table></div></>}
  </article>
  {draft&&<article className="ak-cx-config"><h3>{t.config}</h3>{!admin&&<p className="ak-cx-note">{t.readOnly}</p>}
   {["en","ar"].map(lang=><fieldset key={lang} disabled={!admin} dir={lang==="ar"?"rtl":"ltr"}><legend>{lang==="en"?"English":"العربية"}</legend>
    <label>{t.intro}<textarea rows={3} maxLength={500} value={draft.intro[lang]} onChange={e=>setDraft(d=>({...d,intro:{...d.intro,[lang]:e.target.value}}))}/></label>
    <p className="ak-cx-note">{t.starters}</p>{draft.starters[lang].map((s,i)=><div className="ak-cx-starter" key={i}><input aria-label="Label" maxLength={60} value={s.label} onChange={e=>setStarter(lang,i,"label",e.target.value)}/><input aria-label="Message" maxLength={200} value={s.prompt} onChange={e=>setStarter(lang,i,"prompt",e.target.value)}/><button type="button" onClick={()=>setDraft(d=>{const n=JSON.parse(JSON.stringify(d));n.starters[lang].splice(i,1);return n;})}>{t.remove}</button></div>)}
    {draft.starters[lang].length<8&&<button type="button" onClick={()=>setDraft(d=>{const n=JSON.parse(JSON.stringify(d));n.starters[lang].push({label:"",prompt:""});return n;})}>{t.add}</button>}</fieldset>)}
   {admin&&<div className="ak-cx-actions"><button className="ak-cx-primary" onClick={()=>save(false)}>{t.save}</button><button onClick={()=>save(true)}>{t.reset}</button>{notice&&<span role="status">{notice}</span>}</div>}</article>}
 </section>;
}

/* /en/AK-home3/admin: sign in with an authorized stc AI support or admin account (same accounts as /admin/ai). */
export function ConsultantWorkspace(){return <CrmWorkspace legacy={role=><ConsultantAdmin role={role}/>}/>;}

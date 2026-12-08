"use client";
import {useCallback,useEffect,useState} from "react";

/* "Notify me" requests: who is waiting for which device, colour and storage, and where each request stands.
   Civil IDs are masked; admins can reveal one (audited). Staff contact customers and mark them Notified. */
const L={
 en:{title:"Stock alerts",lead:"Customers waiting for an out-of-stock device. Requests move to “Back in stock” automatically when the captured catalogue shows the colour and storage available again. Contact the customer, then mark it Notified.",search:"Find a reference, customer or device",all:"All statuses",ref:"Reference",customer:"Customer",device:"Device",civil:"Civil ID",status:"Status",created:"Registered · Kuwait time",empty:"No stock alerts match these filters.",reveal:"Reveal",hide:"Hide",save:"Save",changed:n=>`${n} request${n>1?"s":""} moved to Back in stock after the latest stock check.`,refresh:"Refresh"},
 ar:{title:"تنبيهات توفر الأجهزة",lead:"عملاء ينتظرون توفر جهاز. تنتقل الطلبات تلقائياً إلى «متوفر مجدداً» عند توفر اللون والسعة في الدليل. تواصل مع العميل ثم حدّث الحالة.",search:"ابحث برقم الطلب أو العميل أو الجهاز",all:"كل الحالات",ref:"رقم الطلب",customer:"العميل",device:"الجهاز",civil:"الرقم المدني",status:"الحالة",created:"تاريخ التسجيل · توقيت الكويت",empty:"لا توجد تنبيهات تطابق هذه الخيارات.",reveal:"إظهار",hide:"إخفاء",save:"حفظ",changed:n=>`تم نقل ${n} طلب إلى «متوفر مجدداً» بعد آخر فحص للمخزون.`,refresh:"تحديث"}
};
const date=(v,lang)=>v?new Intl.DateTimeFormat(lang==="ar"?"ar-KW":"en-GB",{timeZone:"Asia/Kuwait",dateStyle:"medium",timeStyle:"short"}).format(new Date(v)):"—";
async function api(url,body,method){const r=await fetch(url,{method:method||(body?"POST":"GET"),credentials:"same-origin",headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined,cache:"no-store"});const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||"Request failed."),{status:r.status});return d;}

export default function StockAlerts({lang="en",role}){
 const t=L[lang],[data,setData]=useState(null),[filters,setFilters]=useState({status:"",search:""}),[search,setSearch]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(""),[revealed,setRevealed]=useState({}),[draft,setDraft]=useState({});
 const load=useCallback(async()=>{setError("");try{setData(await api("/api/admin/stock-alerts?"+new URLSearchParams(filters)));}catch(e){setError(e.message);}},[filters]);
 useEffect(()=>{load();},[load]);
 async function save(id){setBusy(id);setError("");try{await api(`/api/admin/stock-alerts/${id}`,{status:draft[id]},"PATCH");setDraft(d=>{const n={...d};delete n[id];return n;});await load();}catch(e){setError(e.message);}finally{setBusy("");}}
 async function reveal(id){if(revealed[id]){setRevealed(r=>{const n={...r};delete n[id];return n;});return;}setBusy(id);try{const {civilId}=await api(`/api/admin/stock-alerts/${id}/civil-id`,{});setRevealed(r=>({...r,[id]:civilId}));setTimeout(()=>setRevealed(r=>{const n={...r};delete n[id];return n;}),30000);}catch(e){setError(e.message);}finally{setBusy("");}}
 return <section className="ak-admin-stock">
  <div className="ak-admin-request-heading"><h2>{t.title}</h2><small>{(data?.statuses||[]).map(s=>`${s}: ${data?.counts?.[s]||0}`).join(" · ")}</small></div>
  <p className="ak-admin-stock-lead">{t.lead}</p>
  {data?.changed>0&&<p role="status" className="ak-admin-notice">{t.changed(data.changed)}</p>}
  {error&&<p role="alert" className="ak-admin-error">{error}</p>}
  <form className="ak-admin-filters" onSubmit={e=>{e.preventDefault();setFilters({...filters,search});}}>
   <label><span className="ak-admin-sr">{t.search}</span><input value={search} placeholder={t.search} onChange={e=>setSearch(e.target.value)}/></label><button type="submit">⌕</button>
   <label><span className="ak-admin-sr">{t.status}</span><select value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}><option value="">{t.all}</option>{data?.statuses.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
   <button type="button" onClick={load}>{t.refresh} ↻</button>
  </form>
  <div className="ak-admin-table-wrap"><table><thead><tr><th>{t.ref}</th><th>{t.customer}</th><th>{t.device}</th><th>{t.civil}</th><th>{t.status}</th><th>{t.created}</th></tr></thead>
   <tbody>{data?.alerts.map(a=><tr key={a.id}>
    <td><strong>{a.id}</strong></td>
    <td><strong>{a.name}</strong><small dir="ltr"><a href={`tel:${a.mobile}`}>{a.mobile}</a></small><small><a href={`mailto:${a.email}`}>{a.email}</a></small></td>
    <td><strong>{a.device}</strong><small>{a.capacity} · {a.colour}</small></td>
    <td><span dir="ltr">{revealed[a.id]||a.civilMasked}</span>{role==="admin"&&<button type="button" className="ak-admin-mini" disabled={busy===a.id} onClick={()=>reveal(a.id)}>{revealed[a.id]?t.hide:t.reveal}</button>}</td>
    <td><select aria-label={`${t.status} ${a.id}`} value={draft[a.id]??a.status} onChange={e=>setDraft(d=>({...d,[a.id]:e.target.value}))}>{data.statuses.map(s=><option key={s} value={s}>{s}</option>)}</select>{draft[a.id]&&draft[a.id]!==a.status&&<button type="button" className="ak-admin-mini" disabled={busy===a.id} onClick={()=>save(a.id)}>{t.save}</button>}</td>
    <td>{date(a.createdAt,lang)}<small>{a.updatedAt!==a.createdAt?`↻ ${date(a.updatedAt,lang)}`:""}</small></td>
   </tr>)}</tbody></table></div>
  {data&&!data.alerts.length&&<div className="ak-admin-empty">{t.empty}</div>}
 </section>;
}

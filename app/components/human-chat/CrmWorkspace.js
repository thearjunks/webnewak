"use client";
import {useEffect,useState} from "react";
import CrmShell from "./CrmApp";
import {api} from "./crm-ui";
import "./crm-app.css";
/* Sign-in for the CRM: agents (their own accounts) and the existing stc AI support/admin users share one form. */
export default function CrmWorkspace({legacy}){
 const [s,setS]=useState(null),[cred,setCred]=useState({name:"",password:""}),[err,setErr]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{api("/api/admin/crm-session").then(setS).catch(e=>setErr(e.message));},[]);
 async function signIn(e){e.preventDefault();setBusy(true);setErr("");try{const r=await api("/api/admin/crm-session",cred);setS({user:r.user});setCred({name:"",password:""});}catch(x){setErr(x.message);}finally{setBusy(false);}}
 async function out(silent){try{await api("/api/admin/crm-session",{},"DELETE");}catch{}setS({user:null});if(silent===true)setErr("Your session expired. Sign in again.");}
 if(!s)return <main className="cx-login"><p>{err||"Loading…"}</p></main>;
 if(!s.user)return <main className="cx-login" data-theme="dark"><div className="cx-lorb"/><form onSubmit={signIn}><span className="cx-logo">stc</span><h1>Engagement CRM</h1><p>AI + human live chat, leads and telesales for AK-home3.</p>
  <label>Username<input autoComplete="username" required value={cred.name} onChange={e=>setCred(c=>({...c,name:e.target.value}))}/></label><label>Password<input type="password" autoComplete="current-password" required value={cred.password} onChange={e=>setCred(c=>({...c,password:e.target.value}))}/></label>
  {err&&<p className="cx-err" role="alert">{err}</p>}<button className="cx-btn" disabled={busy}>{busy?"Signing in…":"Sign in"}</button></form></main>;
 return <CrmShell user={s.user} onSignOut={out} renderLegacy={legacy}/>;
}

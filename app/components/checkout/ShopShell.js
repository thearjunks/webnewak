"use client";
import {useState} from "react";
import SiteHeader from "../SiteHeader";
import {AiChatWidget} from "../AiExperience";
import {AccountPanel} from "../account";
import "./checkout.css";

/* Page frame for the cart and order tracking: site header (with working sign-in), content and the stc AI chat. */
export default function ShopShell({nav,routes,children}){
 const [login,setLogin]=useState(false);
 return <div className="stc-checkout-page">
  <SiteHeader nav={nav} lang="en" routes={routes} onAction={()=>setLogin(true)} onNavigate={href=>{location.href=href;}}/>
  {children}
  <AiChatWidget lang="en"/>
  {login&&<div className="ck-login-back" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setLogin(false);}}><aside className="ck-login" role="dialog" aria-modal="true" aria-label="Sign in"><button type="button" className="ck-login-x" onClick={()=>setLogin(false)} aria-label="Close">×</button><span className="ck-login-logo">stc</span><h2>Sign in to stc</h2><AccountPanel onClose={()=>setLogin(false)}/></aside></div>}
 </div>;
}

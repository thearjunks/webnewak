"use client";
import Script from "next/script";
import {useEffect} from "react";
import {safeAnalyticsEvent} from "../lib/analytics-events";

const gaId=process.env.NEXT_PUBLIC_GA4_ID||"";
const csId=process.env.NEXT_PUBLIC_CONTENTSQUARE_TAG_ID||"";
const adjustToken=process.env.NEXT_PUBLIC_ADJUST_APP_TOKEN||"";
const adjustEnvironment=process.env.NEXT_PUBLIC_ADJUST_ENVIRONMENT==="production"?"production":"sandbox";
const adjustEvents=(()=>{try{const value=JSON.parse(process.env.NEXT_PUBLIC_ADJUST_EVENT_TOKENS||"{}");return value&&typeof value==="object"?value:{};}catch{return {};}})();

export default function AnalyticsBridge(){
 useEffect(()=>{
  const forward=event=>{
   const {event:name,params}=safeAnalyticsEvent(event.detail||{});
   if(gaId&&typeof window.gtag==="function")window.gtag("event",name,params);
   window._uxa=window._uxa||[];
   if(csId)window._uxa.push(["trackDynamicVariable",{key:"stc_event",value:name}]);
   const eventToken=adjustEvents[name];if(adjustToken&&eventToken&&typeof window.Adjust?.trackEvent==="function")window.Adjust.trackEvent({eventToken});
  };
  window.addEventListener("stc:analytics",forward);
  window.addEventListener("akh-track",forward);
  return()=>{window.removeEventListener("stc:analytics",forward);window.removeEventListener("akh-track",forward);};
 },[]);
 return <>
  {gaId&&<><Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`} strategy="afterInteractive"/><Script id="stc-ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${gaId.replace(/[^A-Za-z0-9_-]/g,"")}',{send_page_view:true});`}</Script></>}
  {csId&&<Script src={`https://t.contentsquare.net/uxa/${encodeURIComponent(csId)}.js`} strategy="lazyOnload"/>}
  {adjustToken&&<Script src="https://cdn.adjust.com/adjust-5.8.0.min.js" strategy="afterInteractive" onLoad={()=>window.Adjust?.initSdk?.({appToken:adjustToken,environment:adjustEnvironment})}/>}
 </>;
}

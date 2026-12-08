"use client";
import {useEffect,useSyncExternalStore} from "react";
import {redactConversationText} from "../lib/conversation-privacy";
import {emitChatEvent} from "../lib/chat-analytics";

const KEY="stc-ak-session-v3",LIMIT=300000;
const EMPTY={id:"",messages:[],busy:false,expired:false,updatedAt:0};
let state=EMPTY,loaded=false,controller=null,timer=null;
const listeners=new Set();
const subscribe=callback=>{listeners.add(callback);return()=>listeners.delete(callback);};
const uid=()=>crypto.randomUUID();
function emit(next){state=next;try{sessionStorage.setItem(KEY,JSON.stringify({...state,busy:false,messages:state.messages.slice(-40)}));}catch{}listeners.forEach(fn=>fn());schedule();}
function schedule(){clearTimeout(timer);if(state.updatedAt&&state.messages.length&&!state.expired)timer=setTimeout(()=>{controller?.abort();emit({...state,busy:false,expired:true});},Math.max(0,LIMIT-(Date.now()-state.updatedAt)));}
function load(){if(loaded)return;loaded=true;try{const saved=JSON.parse(sessionStorage.getItem(KEY)||"null");if(saved?.id&&Array.isArray(saved.messages))state={...EMPTY,...saved,busy:false,expired:Date.now()-saved.updatedAt>=LIMIT};}catch{}if(!state.id)state={...EMPTY,id:uid()};listeners.forEach(fn=>fn());schedule();}
function touch(){if(!state.expired&&state.messages.length)emit({...state,updatedAt:Date.now()});}
function reset(){controller?.abort();try{sessionStorage.removeItem("akg-thread-v1");sessionStorage.removeItem("akg-thread-v2");}catch{} // ending the conversation also clears the guided thread
 emit({...EMPTY,id:uid(),updatedAt:Date.now()});}
async function send(query,lang,channel,action){
 const value=String(query).trim().slice(0,500);if(!value||state.busy||state.expired)return;
 const sessionId=state.id,history=state.messages.slice(-10).map(message=>({role:message.role,text:message.text,sourceIds:(message.sources||[]).map(source=>source.id)}));
 emitChatEvent("chatbot_message_sent",{session_id:sessionId,language:lang});
 if(action?.type==="select")emitChatEvent("chatbot_product_viewed",{session_id:sessionId,product_id:action.productId,language:lang});
 controller=new AbortController();const activeController=controller;
 emit({...state,messages:[...state.messages,{id:uid(),role:"user",text:redactConversationText(value),at:new Date().toISOString()}],busy:true,updatedAt:Date.now()});
 try{
  const response=await fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:value,lang,history,channel,sessionId,action}),signal:AbortSignal.any([activeController.signal,AbortSignal.timeout(45000)])});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(result.error|| (lang==="ar"?"تعذر إكمال الطلب. حاول مرة أخرى.":"We couldn't complete that request. Please try again."));
  if(state.id!==sessionId||state.expired)return;
  emitChatEvent("chatbot_intent_detected",{session_id:sessionId,language:lang,category:result.conversation?.domain||result.intent?.topic||"general",step:result.conversation?.step||"answer"});
  if(result.noAnswer)emitChatEvent("chatbot_fallback_triggered",{session_id:sessionId,language:lang,outcome:result.blockedBy?.length?"integration_blocked":"unresolved"});
  if(action?.type==="select")emitChatEvent(result.layout==="devices"?"chatbot_device_selected":"chatbot_plan_selected",{session_id:sessionId,product_id:action.productId,language:lang});
  emit({...state,busy:false,updatedAt:Date.now(),messages:[...state.messages,{...result,id:result.messageId||uid(),role:"assistant",at:new Date().toISOString(),text:result.answer||"",query:redactConversationText(value),sources:(result.sources||[]).filter(source=>!/(?:^|\/)sitemap(?:[/?#]|$)/i.test(source.url||""))}]});
 }catch(error){if(activeController.signal.aborted||state.id!==sessionId)return;const message=error.name==="TimeoutError"?(lang==="ar"?"استغرق الطلب وقتاً أطول من المتوقع. حاول مجدداً.":"That request took too long. Please try again."):error.message;emit({...state,busy:false,updatedAt:Date.now(),messages:[...state.messages,{id:uid(),role:"assistant",text:redactConversationText(message),error:true,query:redactConversationText(value)}]});}
}
export default function useAkSession(lang,channel="search"){
 const value=useSyncExternalStore(subscribe,()=>state,()=>EMPTY);
 useEffect(()=>{load();},[]);
 return {...value,send:(query,action)=>send(query,lang,channel,action),reset,touch};
}

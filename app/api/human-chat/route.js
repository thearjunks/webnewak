import {randomUUID} from "node:crypto";
import {humanConversation,offlineAnswer} from "../../lib/human-conversation";
import {apiError,cleanHistory,fail,jsonResponse,rateLimit,readJson,recordAiEvent} from "../../lib/support-store";
import {currentCustomer} from "../../lib/shop-store";
import {LINES} from "../../lib/pay-store";
import {recordSignals} from "../../lib/consultant-store";
import {agentMode,logCustomer,logExchange} from "../../lib/crm-store";
export const runtime="nodejs";
export async function POST(request){
 const started=performance.now(),messageId=randomUUID();let event,history=[];
 try{
  rateLimit(request,"human-chat",30);
  const body=await readJson(request),query=String(body.query||"").trim();
  if(!query||query.length>500)throw fail("Please enter a message of up to 500 characters.");
  if(!/^[a-zA-Z0-9_-]{8,128}$/.test(body.sessionId||""))throw fail("Start a new conversation and try again.");
  const lang=body.lang==="ar"?"ar":"en";
  event={id:messageId,query,lang,channel:"chat",sessionId:body.sessionId};
  // who the customer is comes from the signed-in session, never from the browser; the selected device is chat context only
  const me=currentCustomer(request),line=me&&LINES.find(l=>l.mobile===me.mobile);
  const context={status:me?(me.kind==="account"||line?"existing":"verified guest"):"unknown",name:me?.preferredName||"",line:line?.type||"",product:line?.product||"",journey:body.journey&&typeof body.journey==="object"?body.journey:{}};
  // a person has taken over this chat in the CRM: keep the customer's message for them and do not answer as the bot
  if(agentMode(body.sessionId)){logCustomer(body.sessionId,{query,lang,customer:me&&{name:me.preferredName||me.name,mobile:me.mobile}});return jsonResponse({agentMode:true,answer:"",messageId});}
  history=cleanHistory(body.history);
  const result=await humanConversation({query,history,lang,context});
  event.lang=result.lang||lang;
  recordAiEvent({...event,result,latencyMs:performance.now()-started});
  try{recordSignals(messageId,body.sessionId,result);}catch{}
  let crm={};try{crm=logExchange(body.sessionId,{query,lang,customer:me&&{name:me.preferredName||me.name,mobile:me.mobile},result});}catch{}
  return jsonResponse({...result,messageId,offer:crm.offer||""});
 }catch(error){
  if(event)try{recordAiEvent({...event,failed:true,latencyMs:performance.now()-started});}catch{}
  if(error.message==="AI_UNAVAILABLE"&&event){try{const offline=await offlineAnswer({query:event.query,lang:event.lang,history});let crm={};try{crm=logExchange(event.sessionId,{query:event.query,lang:event.lang,result:offline});}catch{}return jsonResponse({...offline,messageId,offer:crm.offer||""});}catch{}}
  if(error.message==="AI_UNAVAILABLE")return jsonResponse({error:"The AI service is temporarily unavailable. Your message is kept so you can retry, or contact support."},503);
  return apiError(error);
 }
}

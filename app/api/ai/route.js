import {answerFromKnowledge,searchKnowledge} from "../../lib/ai-knowledge";
import {draftTicketQuery} from "../../lib/support-draft";
import fs from "node:fs/promises";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {salesConversation} from "../../lib/sales-conversation";
import {conversationOwner,readConversation,saveConversation} from "../../lib/conversation-store";
import {redactConversationText} from "../../lib/conversation-privacy";
import {apiError,cleanHistory,fail,jsonResponse,rateLimit,readJson,recordAiEvent} from "../../lib/support-store";

export const runtime="nodejs";
export async function GET(request){
 try{
 const params=new URL(request.url).searchParams,query=params.get("q")?.trim()||"",lang=params.get("lang")==="ar"?"ar":"en";
 rateLimit(request,"ai-suggestions",180);
 if(query.length>500)throw fail("Keep the search under 500 characters.");
 if(params.get("facets")==="1"){
  const catalogue=JSON.parse(await fs.readFile(path.join(process.cwd(),"data","ai","catalog.json"),"utf8"));
  const devices=(catalogue.devices||[]).filter(item=>String(item.status).toUpperCase()!=="REMOVED"&&String(item.internalStatus).toUpperCase()!=="REMOVED");
  const brands=[...new Set(devices.map(item=>item.brand).filter(Boolean).map(brand=>brand.toUpperCase()==="HONOR"?"HONOR":brand))].sort();
  const categories=[...new Set(devices.map(item=>item.category).filter(Boolean))];
  const planTypes=[...new Set((catalogue.plans||[]).map(item=>item.category).filter(Boolean))];
  return jsonResponse({brands,categories,planTypes});
 }
 if(query.length<2)return jsonResponse({suggestions:[]});
 const rows=await searchKnowledge(query,lang,6);
 return jsonResponse({suggestions:rows.map(row=>row.title)});
 }catch(error){return apiError(error);}
}
export async function POST(request){
 const started=performance.now(),messageId=randomUUID();let event;
 try{
  const body=await readJson(request),query=String(body.query||"").trim(),lang=body.lang==="ar"?"ar":"en";
  rateLimit(request,"ai-answers",60);
  if(!query.length||query.length>500)throw fail(lang==="ar"?"اكتب سؤالاً واضحاً (حتى 500 حرف).":"Enter a clear question (up to 500 characters).");
  event={id:messageId,query:redactConversationText(query),lang,channel:body.channel,sessionId:body.sessionId};
  const history=cleanHistory(body.history).map(turn=>({...turn,text:redactConversationText(turn.text)}));
  const owner=conversationOwner(request),id=body.sessionId||randomUUID(),state=readConversation(owner.id,id);
  const {result,state:next}=await salesConversation({query,lang,history,state,action:body.action});
  const version=saveConversation(owner.id,id,next,state.version);
  if(result.noAnswer)result.ticketDraft=draftTicketQuery({query,history,lang});
  recordAiEvent({...event,result,latencyMs:performance.now()-started});
  return jsonResponse({...result,conversation:{...result.conversation,version},total:result.sources?.length||0,grounded:result.grounded??Boolean(result.sources?.length),messageId},200,owner.cookie?{"Set-Cookie":owner.cookie}:{});
 }catch(error){if(event)try{recordAiEvent({...event,failed:true,latencyMs:performance.now()-started});}catch{}return apiError(error);}
}

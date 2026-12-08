import {apiError,assertSameOrigin,fail,jsonResponse,readJson} from "../../../../lib/support-store";
import {createAgent,getSettings,isManager,requireAdmin,requireCrm,requireManager,updateAgent,updateSettings,AGENT_STATUSES} from "../../../../lib/crm-core";
import {conversationAction,conversationDetail,crmDashboard,leadAction,leadCsv,leadDetail,listConversations,listLeads} from "../../../../lib/crm-store";
import {agentsOverview,auditTrail,completeFollowup,createFollowup,customerDetail,inbox,listCanned,listCustomers,listFollowups,reports,saveCanned,suggestReplies} from "../../../../lib/crm-ops";
export const runtime="nodejs";
/*
 CRM API. Every call needs a CRM session (agent or support/admin) and permissions are enforced HERE, not in the UI:
 - everyone signed in: dashboard, inbox, conversations (read), notes, follow-ups (own), canned (read), agents (read), settings (read)
 - the agent handling a chat (or a manager): reply, hold, transfer, resolve, release
 - telesales + managers: leads, customers · managers: reports, audit, assignments · admins: agents, settings
*/
const query=request=>Object.fromEntries(new URL(request.url).searchParams);
const salesOrManager=a=>{if(!isManager(a)&&a.role!=="sales")throw fail("Leads and customers are available to telesales agents and managers.",403);return a;};
export async function GET(request,{params}){
 try{const actor=requireCrm(request),[kind,id,sub]=(await params).path,q=query(request);
  switch(kind){
   case "dashboard":return jsonResponse(crmDashboard({days:q.days}));
   case "inbox":return jsonResponse({...inbox(actor,q.status),actor});
   case "conversations":
    if(id&&sub==="ai")return jsonResponse(await suggestReplies(id));
    return jsonResponse(id?conversationDetail(id,q.after):listConversations(q,actor));
   case "leads":
    salesOrManager(actor);
    if(!id&&q.format==="csv")return new Response("﻿"+leadCsv(q,actor),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="stc-leads-${new Date().toISOString().slice(0,10)}.csv"`,"Cache-Control":"no-store"}});
    return jsonResponse(id?leadDetail(id):listLeads(q,false,actor));
   case "customers":salesOrManager(actor);return jsonResponse(id?customerDetail(id):listCustomers(q));
   case "followups":return jsonResponse(listFollowups(q,actor));
   case "canned":return jsonResponse(listCanned(q.department||""));
   case "agents":return jsonResponse(agentsOverview(q.days));
   case "reports":requireManager(actor);return jsonResponse(reports(q.days));
   case "settings":return jsonResponse({settings:getSettings(),statuses:AGENT_STATUSES});
   case "audit":requireManager(actor);return jsonResponse(auditTrail());
  }
  return jsonResponse({error:"Not found."},404);
 }catch(error){return apiError(error);}
}
export async function POST(request,{params}){
 try{assertSameOrigin(request);const actor=requireCrm(request),[kind,id]=(await params).path,body=await readJson(request,8192);
  switch(kind){
   case "conversations":if(id)return jsonResponse(conversationAction(id,body,actor));break;
   case "leads":if(id)return jsonResponse(leadAction(id,body,actor));break;
   case "followups":return jsonResponse(id?completeFollowup(id,body,actor):createFollowup(body,actor));
   case "canned":return jsonResponse(saveCanned(body,actor));
   case "agents":requireAdmin(actor);return jsonResponse(id?updateAgent(id,body,actor.name):createAgent(body,actor.name));
   case "settings":return jsonResponse({settings:updateSettings(body,actor)});
   case "status":return jsonResponse(inbox(actor,body.status));
  }
  return jsonResponse({error:"Not found."},404);
 }catch(error){return apiError(error);}
}

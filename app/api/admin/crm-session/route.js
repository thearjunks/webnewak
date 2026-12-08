import {agentCookie,agentToken,crmActor,listAgents,loginAgent,logoutAgent} from "../../../lib/crm-core";
import {apiError,cookieToken,jsonResponse,loginSupport,logoutSupport,rateLimit,readJson,sessionCookie,supportConfigured} from "../../../lib/support-store";
export const runtime="nodejs";
/* CRM sign-in: CRM agent accounts (own cookie) or the existing stc AI support / admin accounts (same as /admin/ai). */
export async function GET(request){try{const user=crmActor(request);return jsonResponse({configured:supportConfigured()||listAgents().length>0,user});}catch(error){return apiError(error);}}
export async function POST(request){
 try{
  const body=await readJson(request,2048);rateLimit(request,"crm-login",30,600000);rateLimit(request,"crm-login:"+String(body.name).slice(0,80).toLowerCase(),8,600000);
  try{const s=loginAgent(body.name,body.password);return jsonResponse({user:s.user},200,{"Set-Cookie":agentCookie(request,s.token)});}
  catch(e){if(e.status&&e.status!==401)throw e;}
  const s=loginSupport(body.name,body.password); // throws "Invalid username or password." when neither matches
  return jsonResponse({user:{id:s.user.id,name:s.user.name,displayName:s.user.name,role:s.user.role==="admin"?"admin":"manager",department:"All",kind:"support"}},200,{"Set-Cookie":sessionCookie(s.token,request)});
 }catch(error){return apiError(error);}
}
export async function DELETE(request){
 try{await readJson(request,128);logoutAgent(agentToken(request));logoutSupport(cookieToken(request));const h=new Headers();h.append("Set-Cookie",agentCookie(request,"",true));h.append("Set-Cookie",sessionCookie("",request,true));return Response.json({ok:true},{headers:h});}catch(error){return apiError(error);}
}

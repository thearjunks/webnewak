import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {conversationOwner,trackTicketReceipt} from "../../../lib/conversation-store";
export const runtime="nodejs";
export async function POST(request){
 try{
  const body=await readJson(request,1024);rateLimit(request,"ticket-track",20);
  const owner=conversationOwner(request);
  return jsonResponse({ticket:trackTicketReceipt(owner.id,String(body.reference||"").trim().toUpperCase())});
 }catch(error){return apiError(error);}
}

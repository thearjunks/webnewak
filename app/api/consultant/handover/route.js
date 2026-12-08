import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {currentCustomer} from "../../../lib/shop-store";
import {requestHuman} from "../../../lib/crm-store";
export const runtime="nodejs";
/* "Chat with a human agent": routes the chat to the right department and assigns or queues it. */
export async function POST(request){try{rateLimit(request,"consultant-handover",20);const body=await readJson(request,1024),me=currentCustomer(request);return jsonResponse(requestHuman(body.sessionId,{lang:body.lang,customer:me&&{name:me.preferredName||me.name,mobile:me.mobile}}));}catch(error){return apiError(error);}}

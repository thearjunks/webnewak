import {apiError,jsonResponse,rateLimit} from "../../../lib/support-store";
import {pollConversation} from "../../../lib/crm-store";
export const runtime="nodejs";
/* The chat widget asks for replies from a human agent (and handover notices) after the last message it has seen. */
export async function GET(request){try{rateLimit(request,"consultant-poll",120);const q=new URL(request.url).searchParams;return jsonResponse(pollConversation(q.get("sessionId"),q.get("after")));}catch(error){return apiError(error);}}

import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {customerTyping} from "../../../lib/crm-store";
export const runtime="nodejs";
export async function POST(request){try{rateLimit(request,"consultant-typing",240);const body=await readJson(request,256);return jsonResponse(customerTyping(body.sessionId));}catch(error){return apiError(error);}}

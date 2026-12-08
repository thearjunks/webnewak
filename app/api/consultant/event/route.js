import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {recordFunnel} from "../../../lib/consultant-store";
export const runtime="nodejs";
/* Journey analytics from the chat: allow-listed event names, hashed session, no personal data. */
export async function POST(request){try{rateLimit(request,"consultant-event",240);const body=await readJson(request,1024);return jsonResponse(recordFunnel(body));}catch(error){return apiError(error);}}

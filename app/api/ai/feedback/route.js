import {apiError,jsonResponse,rateLimit,readJson,saveAiFeedback,saveConversationFeedback} from "../../../lib/support-store";
export const runtime="nodejs";
export async function POST(request){try{const body=await readJson(request,8192);rateLimit(request,"feedback",60);return jsonResponse(body.kind==="conversation"?saveConversationFeedback(body):saveAiFeedback(body));}catch(error){return apiError(error);}}

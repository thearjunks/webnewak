import {apiError,jsonResponse,readJson,requireSupport,updateSupportTicket} from "../../../../lib/support-store";
export const runtime="nodejs";
export async function PATCH(request,{params}){try{const actor=requireSupport(request),body=await readJson(request,2048),{id}=await params;return jsonResponse(updateSupportTicket(id,body,actor));}catch(error){return apiError(error);}}

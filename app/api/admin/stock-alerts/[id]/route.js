import {apiError,jsonResponse,readJson,requireSupport,updateStockAlert} from "../../../../lib/support-store";
export const runtime="nodejs";
export async function PATCH(request,{params}){try{const actor=requireSupport(request),body=await readJson(request,1024),{id}=await params;return jsonResponse(updateStockAlert(id,body,actor));}catch(error){return apiError(error);}}

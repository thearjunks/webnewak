import {apiError,jsonResponse} from "../../../lib/support-store";
import {getOrder} from "../../../lib/shop-store";
export const runtime="nodejs";
export async function GET(request,{params}){try{const {id}=await params;return jsonResponse({order:getOrder(request,id)});}catch(e){return apiError(e);}}

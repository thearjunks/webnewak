import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {trackOrder} from "../../../lib/shop-store";
export const runtime="nodejs";
export async function POST(request){try{const body=await readJson(request,1024);rateLimit(request,"order-track",30);return jsonResponse({order:trackOrder(request,body)});}catch(e){return apiError(e);}}

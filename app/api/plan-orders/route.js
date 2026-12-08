import {apiError,jsonResponse,rateLimit,readJson} from "../../lib/support-store";
import {createPlanOrder} from "../../lib/shop-store";
export const runtime="nodejs";
/* Customize Your Plan: create the order (signed-in or Civil ID verified); pay with /api/orders/{id}/pay. */
export async function POST(request){try{const body=await readJson(request,16384);rateLimit(request,"plan-orders",40);return jsonResponse({order:await createPlanOrder(request,body)},201);}catch(e){return apiError(e);}}

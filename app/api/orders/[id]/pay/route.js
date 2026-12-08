import {apiError,jsonResponse,rateLimit,readJson} from "../../../../lib/support-store";
import {payOrder} from "../../../../lib/shop-store";
export const runtime="nodejs";
/* Demo payment: no card details are collected and nothing is charged. */
export async function POST(request,{params}){try{const body=await readJson(request,1024);rateLimit(request,"pay",20);const {id}=await params;return jsonResponse({order:payOrder(request,id,body)});}catch(e){return apiError(e);}}

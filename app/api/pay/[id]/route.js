import {apiError,assertSameOrigin,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {getPayRequest,payRequest} from "../../../lib/pay-store";
export const runtime="nodejs";
export async function GET(request,{params}){try{rateLimit(request,"pay-get",120);return jsonResponse(getPayRequest((await params).id));}catch(e){return apiError(e);}}
/* Demo payment: {method, outcome:"approve"} */
export async function POST(request,{params}){try{assertSameOrigin(request);rateLimit(request,"pay-confirm",30);return jsonResponse(payRequest((await params).id,await readJson(request,1024)));}catch(e){return apiError(e);}}

import {apiError,assertSameOrigin,jsonResponse,rateLimit,readJson} from "../../lib/support-store";
import {createPayRequest} from "../../lib/pay-store";
export const runtime="nodejs";
/* Create a payment request for the chosen lines; returns the deep link to the payment screen. */
export async function POST(request){
 try{assertSameOrigin(request);rateLimit(request,"pay-create",30);return jsonResponse(createPayRequest(await readJson(request,4096)),201);}
 catch(e){return apiError(e);}
}

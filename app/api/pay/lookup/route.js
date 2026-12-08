import {apiError,assertSameOrigin,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {customerCookie} from "../../../lib/shop-store";
import {lookup} from "../../../lib/pay-store";
export const runtime="nodejs";
/* Find a line by mobile number, or all lines on a Civil ID (after a one-time code). */
export async function POST(request){
 try{assertSameOrigin(request);rateLimit(request,"pay-lookup",30);const body=await readJson(request,2048);
  const {token,...result}=lookup(request,body);
  return jsonResponse(result,200,token?{"Set-Cookie":customerCookie(token,request)}:{});}
 catch(e){return apiError(e);}
}

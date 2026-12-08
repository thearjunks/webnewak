import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {customerCookie,requestOtp,verifyOtp} from "../../../lib/shop-store";
export const runtime="nodejs";
/* {mobile} sends a code; {mobile, otp} signs in. */
export async function POST(request){
 try{const body=await readJson(request,1024);rateLimit(request,body.otp?"otp-verify":"otp-send",body.otp?20:8);
  if(!body.otp)return jsonResponse(requestOtp(body));
  const {token,customer}=verifyOtp(body);return jsonResponse({customer},200,{"Set-Cookie":customerCookie(token,request)});}
 catch(e){return apiError(e);}
}

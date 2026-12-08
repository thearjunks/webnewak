import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {approveCivilAuth,customerCookie,startCivilAuth} from "../../../lib/shop-store";
export const runtime="nodejs";
/* {civilId,...} starts a Civil ID approval request; {authId, decision} completes it (demo of the Kuwait Mobile ID approval). */
export async function POST(request){
 try{const body=await readJson(request,2048);rateLimit(request,"civil-auth",15);
  if(!body.authId)return jsonResponse(startCivilAuth(body),201);
  const {token,customer}=approveCivilAuth(body);return jsonResponse({customer},200,{"Set-Cookie":customerCookie(token,request)});}
 catch(e){return apiError(e);}
}

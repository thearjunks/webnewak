import {apiError,assertSameOrigin,jsonResponse} from "../../../lib/support-store";
import {currentCustomer,customerCookie,signOutCustomer} from "../../../lib/shop-store";
export const runtime="nodejs";
/* Who is signed in (used by the chatbot greeting and checkout). */
export async function GET(request){try{return jsonResponse({customer:currentCustomer(request)});}catch(e){return apiError(e);}}
export async function DELETE(request){try{assertSameOrigin(request);signOutCustomer(request);return jsonResponse({ok:true},200,{"Set-Cookie":customerCookie("",request,true)});}catch(e){return apiError(e);}}

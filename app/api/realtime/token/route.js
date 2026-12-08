import {currentCustomer} from "../../../lib/shop-store";
import {assertSameOrigin,apiError,jsonResponse,rateLimit} from "../../../lib/support-store";
import {createRealtimeClientSecret} from "../../../lib/realtime";
import {recordOperationalEvent} from "../../../lib/operational-monitor";

export const runtime="nodejs";
export async function POST(request){
 try{assertSameOrigin(request);rateLimit(request,"realtime-token",10,60000);const customer=currentCustomer(request),body=await request.json().catch(()=>({})),lang=body.lang==="ar"?"ar":"en";const identity=customer?.mobile||request.headers.get("x-forwarded-for")?.split(",")[0]||request.headers.get("user-agent")||"anonymous";const secret=await createRealtimeClientSecret({identity,lang});await recordOperationalEvent("realtime_session_created",{lang,authenticated:Boolean(customer),model:secret.model});return jsonResponse(secret,201);}catch(error){await recordOperationalEvent("realtime_session_failed",{status:error.status||500});return apiError(error);}
}

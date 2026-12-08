import {currentCustomer} from "../../../lib/shop-store";
import {assertSameOrigin,apiError,fail,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {fetchCustomerEligibility} from "../../../lib/stc-integrations";
import {recordOperationalEvent} from "../../../lib/operational-monitor";

export const runtime="nodejs";
const clean=value=>String(value??"").replace(/[\x00-\x1f<>]/g," ").trim().slice(0,120);
export async function POST(request){
 try{assertSameOrigin(request);rateLimit(request,"customer-eligibility",20);const customer=currentCustomer(request);if(!customer||customer.kind!=="account"||!customer.mobile)throw fail("Sign in to your stc account to check eligibility.",401);const body=await readJson(request),offerId=clean(body.offerId),consentId=clean(body.consentId);if(!offerId||!consentId)throw fail("Choose an offer and confirm consent before checking eligibility.");const upstream=await fetchCustomerEligibility({customerRef:customer.mobile,offerId,consentId});const result={eligible:upstream.eligible===true,reasonCode:clean(upstream.reasonCode),offerId};await recordOperationalEvent("eligibility_checked",{offerId,eligible:result.eligible});return jsonResponse(result);}catch(error){await recordOperationalEvent("eligibility_check_failed",{status:error.status||500});return apiError(error);}
}

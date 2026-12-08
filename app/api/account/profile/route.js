import {apiError,jsonResponse} from "../../../lib/support-store";
import {currentCustomer} from "../../../lib/shop-store";
import {LINES} from "../../../lib/pay-store";
export const runtime="nodejs";
/*
 Who is signed in, masked, plus their line type for personalised device offers.
 ponytail: line type and product come from the preview line records (pay-store LINES); swap for the CRM / billing
 profile API (STC_ELIGIBILITY_URL in lib/stc-integrations.js) when it is authorised.
*/
export async function GET(request){
 try{
  const c=currentCustomer(request);if(!c)return jsonResponse({customer:null});
  const line=LINES.find(l=>l.mobile===c.mobile);
  return jsonResponse({customer:{kind:c.kind,name:c.name,preferredName:c.preferredName||c.name.split(" ")[0]||"",mobileMasked:c.mobileMasked,
   civilMasked:line?.civilId?`•••• •••• ${line.civilId.slice(-4)}`:c.civilVerified?"Verified":"",
   line:line?{type:line.type,product:line.product}:null},source:"preview",note:"Preview line data. Not connected to stc billing."});
 }catch(e){return apiError(e);}
}

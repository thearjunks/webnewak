import {apiError,jsonResponse,rateLimit,readJson,stockAlertStatus} from "../../../lib/support-store";
import {syncStock} from "../../../lib/stock-sync";
export const runtime="nodejs";
/* Track a request: reference + registered mobile number. */
export async function POST(request){
 try{const body=await readJson(request,2048);rateLimit(request,"notify-status",20);await syncStock();return jsonResponse({alert:stockAlertStatus(body)});}
 catch(error){return apiError(error);}
}

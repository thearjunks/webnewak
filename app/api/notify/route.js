import {apiError,createStockAlert,jsonResponse,rateLimit,readJson} from "../../lib/support-store";
import {findVariant} from "../../lib/device-offers";
export const runtime="nodejs";
/* Register interest in an out-of-stock device colour/storage. Returns only a receipt with the reference number. */
export async function POST(request){
 try{const body=await readJson(request,8192);rateLimit(request,"notify",10);
  const result=createStockAlert(body,await findVariant(String(body.route||""),String(body.capacity||""),String(body.colour||"")));
  return jsonResponse({alert:result.alert,duplicate:Boolean(result.duplicate)},result.replayed?200:201);}
 catch(error){return apiError(error);}
}

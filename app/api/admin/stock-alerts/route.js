import {apiError,jsonResponse,requireSupport,stockAlertsDashboard} from "../../../lib/support-store";
import {syncStock} from "../../../lib/stock-sync";
export const runtime="nodejs";
export async function GET(request){
 try{requireSupport(request);const changed=await syncStock(),params=new URL(request.url).searchParams;
  return jsonResponse({...stockAlertsDashboard({status:params.get("status")||"",search:params.get("search")||""}),changed});}
 catch(error){return apiError(error);}
}

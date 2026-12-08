import {apiError,jsonResponse} from "../../../lib/support-store";
import {requireCrm} from "../../../lib/crm-core";
import {consultantDashboard} from "../../../lib/consultant-store";
export const runtime="nodejs";
export async function GET(request){try{requireCrm(request);return jsonResponse(await consultantDashboard({days:new URL(request.url).searchParams.get("days")}));}catch(error){return apiError(error);}}

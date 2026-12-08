import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {logClient} from "../../../lib/crm-store";
export const runtime="nodejs";
/* Messages of the guided journeys the widget runs itself (customer and bot roles only; digit runs are redacted). */
export async function POST(request){try{rateLimit(request,"consultant-log",120);return jsonResponse(logClient(await readJson(request,20000)));}catch(error){return apiError(error);}}

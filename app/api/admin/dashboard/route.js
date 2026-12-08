import {apiError,jsonResponse,requireSupport,supportDashboard} from "../../../lib/support-store";
export const runtime="nodejs";
export async function GET(request){try{requireSupport(request);const params=new URL(request.url).searchParams;return jsonResponse(supportDashboard({status:params.get("status"),search:params.get("search"),assignee:params.get("assignee"),page:params.get("page")}));}catch(error){return apiError(error);}}

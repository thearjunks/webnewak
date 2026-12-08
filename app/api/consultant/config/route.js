import {apiError,jsonResponse} from "../../../lib/support-store";
import {consultantConfig} from "../../../lib/consultant-store";
export const runtime="nodejs";
/* Public: welcome intro and conversation starters (admin-configurable). */
export async function GET(){try{return jsonResponse(consultantConfig());}catch(error){return apiError(error);}}

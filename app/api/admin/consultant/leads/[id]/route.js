import {apiError,assertSameOrigin,jsonResponse,readJson} from "../../../../../lib/support-store";
import {requireCrm} from "../../../../../lib/crm-core";
import {updateLead} from "../../../../../lib/lead-forms";
export const runtime="nodejs";
export async function PATCH(request,{params}){try{assertSameOrigin(request);const actor=requireCrm(request);const {id}=await params;return jsonResponse(updateLead(id,await readJson(request,512),actor));}catch(error){return apiError(error);}}

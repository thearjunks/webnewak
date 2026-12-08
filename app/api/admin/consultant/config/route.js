import {apiError,assertSameOrigin,jsonResponse,readJson} from "../../../../lib/support-store";
import {requireCrm,requireManager} from "../../../../lib/crm-core";
import {resetConsultantConfig,updateConsultantConfig} from "../../../../lib/consultant-store";
export const runtime="nodejs";
export async function PUT(request){try{assertSameOrigin(request);const actor=requireManager(requireCrm(request));const body=await readJson(request,16384);return jsonResponse(body.reset?resetConsultantConfig(actor):updateConsultantConfig(body,actor));}catch(error){return apiError(error);}}

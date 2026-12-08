import {apiError,assertSameOrigin,jsonResponse,requireSupport,revealCivilId} from "../../../../../lib/support-store";
export const runtime="nodejs";
/* Admins only; every reveal is written to the audit log. */
export async function POST(request,{params}){try{assertSameOrigin(request);const actor=requireSupport(request),{id}=await params;return jsonResponse(revealCivilId(id,actor));}catch(error){return apiError(error);}}

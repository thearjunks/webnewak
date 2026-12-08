import {apiError,jsonResponse,rateLimit,readJson} from "../../../lib/support-store";
import {leadForms,submitLead} from "../../../lib/lead-forms";
export const runtime="nodejs";
/* Website lead forms for the AK-home3 consultant: definitions (GET) and submissions (POST). */
export async function GET(request){try{const lang=new URL(request.url).searchParams.get("lang")==="ar"?"ar":"en";return jsonResponse({forms:(await leadForms(lang)).map(({team,...f})=>f)});}catch(error){return apiError(error);}}
export async function POST(request){try{rateLimit(request,"consultant-lead",10,600000);const body=await readJson(request,8192);return jsonResponse(await submitLead(body));}catch(error){if(error.fields)return jsonResponse({error:error.message,fields:error.fields},400);return apiError(error);}}

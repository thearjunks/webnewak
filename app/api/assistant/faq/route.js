import {apiError,jsonResponse,rateLimit} from "../../../lib/support-store";
import {kbAnswer,kbById,looksLikeQuestion} from "../../../lib/kb";
export const runtime="nodejs";
/* GET ?q=question (&lang=en|ar) or ?id=faq id → the matching Knowledge Base answer, or {match:null}. */
export async function GET(request){
 try{rateLimit(request,"kb",120);const u=new URL(request.url),lang=u.searchParams.get("lang")==="ar"?"ar":"en",id=u.searchParams.get("id"),q=u.searchParams.get("q")||"";
  if(id)return jsonResponse({match:await kbById(id.slice(0,120),lang)});
  return jsonResponse({question:looksLikeQuestion(q),match:q.trim()?await kbAnswer(q,lang):null});}
 catch(e){return apiError(e);}
}

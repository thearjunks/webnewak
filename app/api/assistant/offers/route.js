import {getHomepageOffers} from "../../../lib/homepage-content";

/* Best offers for stc AI: a small, fast list (captured homepage promotions) shown while slower product data loads. */
export const runtime="nodejs";
const cache=new Map();
export async function GET(request){
 const lang=new URL(request.url).searchParams.get("lang")==="ar"?"ar":"en";
 try{if(!cache.has(lang))cache.set(lang,(await getHomepageOffers(lang)).slice(0,6));
  return Response.json({offers:cache.get(lang)},{headers:{"Cache-Control":"public, max-age=600"}});}
 catch{cache.delete(lang);return Response.json({offers:[]},{status:503});}
}

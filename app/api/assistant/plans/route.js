import {load} from "../../../components/akh/loaders";
/* The plan hub and stores used by Customize Your Plan, for the chatbot's customize flow. */
export const runtime="nodejs";
let cache=null;
export async function GET(){
 try{cache ||= await Promise.all([load.plansHub(),load.stores()]).then(([{plansHub},{stores}])=>({hub:plansHub,stores}));return Response.json(cache,{headers:{"Cache-Control":"public, max-age=600"}});}
 catch{cache=null;return Response.json({error:"Plan data is unavailable right now."},{status:503});}
}

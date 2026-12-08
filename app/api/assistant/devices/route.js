import {deviceShop} from "../../../lib/device-offers";
/* Devices, colours, storage, recorded stock and the plans each storage option can be bought on. */
export const runtime="nodejs";
export async function GET(){
 try{return Response.json(await deviceShop(),{headers:{"Cache-Control":"public, max-age=600"}});}
 catch{return Response.json({error:"Device data is unavailable right now."},{status:503});}
}

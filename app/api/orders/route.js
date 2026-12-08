import {apiError,jsonResponse,rateLimit,readJson} from "../../lib/support-store";
import {createOrder,listOrders,priceSelection} from "../../lib/shop-store";
export const runtime="nodejs";
/* {item} only: price a cart selection from the catalogue. With delivery etc.: create the order (signed-in or Civil ID verified). */
export async function POST(request){
 try{const body=await readJson(request,8192);rateLimit(request,"orders",40);
  if(body.quote)return jsonResponse({quote:await priceSelection(body.item)});
  return jsonResponse({order:await createOrder(request,body)},201);}
 catch(e){return apiError(e);}
}
/* The signed-in customer's orders. */
export async function GET(request){try{return jsonResponse({orders:listOrders(request)});}catch(e){return apiError(e);}}

import {apiError,jsonResponse} from "../../../lib/support-store";
import {savedAddress} from "../../../lib/shop-store";
export const runtime="nodejs";
/* The signed-in customer's saved delivery address (for pre-filling the in-chat checkout). */
export async function GET(request){try{return jsonResponse({address:savedAddress(request)});}catch(e){return apiError(e);}}

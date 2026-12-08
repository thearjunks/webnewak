/* One cart for the whole site: the chatbot and the product page both put the device selection here. */
export const CART_KEY="stc-cart-v2",LEGACY_KEY="stc-device-cart";
export function saveCart(sel){try{sessionStorage.setItem(CART_KEY,JSON.stringify({...sel,savedAt:Date.now()}));}catch{}}
export function clearCart(){try{sessionStorage.removeItem(CART_KEY);sessionStorage.removeItem(LEGACY_KEY);}catch{}}
const clean=value=>String(value||"").trim().slice(0,160),key=value=>clean(value).toLowerCase().replace(/[^a-z0-9]+/g,"");
/* Shareable entry point, for example:
 /en/estore/cart?device=iphone-18-pro&storage=512%20GB&colour=Burgundy&purchase=plan&plan=Always%20ON%20KD%2035&term=24&number=existing
 Invalid or unavailable choices are safely corrected by Checkout.normalise after catalogue loading. */
export function cartFromDeepLink(params,devices){
 const get=name=>clean(params?.get?.(name)),deviceKey=get("device")||get("product");if(!deviceKey)return null;
 const d=devices.find(item=>key(item.id)===key(deviceKey)||key(item.route)===key(deviceKey)||key(item.route?.split("/").at(-1))===key(deviceKey));if(!d)return null;
 const capacityKey=get("storage")||get("capacity"),cap=d.capacities.find(item=>key(item.label)===key(capacityKey))||d.capacities[0];
 const colourKey=get("colour")||get("color"),colour=cap.colours.find(item=>key(item.name)===key(colourKey))?.name||colourKey||cap.colours[0]?.name;
 const requestedType=(get("purchase")||get("option")||"plan").toLowerCase(),type=["plan","zeed","cash"].includes(requestedType)?requestedType:"plan";
 const months=Number(get("term")||get("months"))||undefined,planKey=get("plan"),plan=cap.plans.find(item=>key(item.id)===key(planKey)||key(item.name)===key(planKey));
 const number=get("number").toLowerCase()==="existing"?"existing":"standard";
 return {route:d.route,capacity:cap.label,colour,purchase:type==="plan"?{type,planId:plan?.id||planKey||undefined,months}:type==="zeed"?{type,months}:{type},number,from:"deeplink"};
}
/* Selection: {route, capacity, colour, purchase:{type:"plan"|"zeed"|"cash", planId?, months?}, number, from} */
export function readCart(devices){
 let mine=null,legacy=null;try{mine=JSON.parse(sessionStorage.getItem(CART_KEY)||"null");legacy=JSON.parse(sessionStorage.getItem(LEGACY_KEY)||"null");}catch{}
 if(legacy&&(!mine||Date.parse(legacy.addedAt||0)>(mine.savedAt||0))){
  // product page cart (Site.js): map names to catalogue ids
  const route=(legacy.productPath||"").replace(/^\/ar\//,"/en/"),d=devices.find(x=>x.route===route),cap=d?.capacities.find(c=>c.label===legacy.capacity)||d?.capacities[0];
  const plan=cap?.plans.find(p=>p.name===legacy.planName),type=legacy.purchaseType==="zeed"?"zeed":legacy.purchaseType==="cash"?"cash":"plan";
  if(d)return {route,capacity:cap?.label,colour:legacy.color,purchase:type==="plan"?{type,planId:plan?.id,months:Number(legacy.period)||undefined}:type==="zeed"?{type,months:Number(legacy.period)||undefined}:{type},number:"standard",from:"product"};
 }
 return mine;
}

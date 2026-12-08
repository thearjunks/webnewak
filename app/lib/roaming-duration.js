export const validityDays=value=>Number(String(value||"").match(/\d+/)?.[0])||0;
export function roamingDataGB(bundle){
 const text=String(bundle?.data||"");if(/unlimited/i.test(text))return Infinity;
 const gb=Number(text.match(/([\d.]+)\s*GB/i)?.[1])||0;return /per day/i.test(text)?gb*validityDays(bundle.validity):gb;
}
export function roamingDurations(bundles=[]){return [...new Set(bundles.map(bundle=>validityDays(bundle.validity)).filter(Boolean))].sort((a,b)=>a-b);}
export function roamingForDuration(bundles=[],travelDays){
 const days=Number(travelDays),available=roamingDurations(bundles);if(!days||!available.length)return bundles;
 const validity=available.find(value=>value>=days)||available.at(-1);
 return bundles.filter(bundle=>validityDays(bundle.validity)===validity).sort((a,b)=>a.price-b.price);
}
export function roamingDataOptions(bundles=[]){return [...new Set(bundles.map(roamingDataGB).filter(value=>value>0))].sort((a,b)=>a-b);}
export function roamingForData(bundles=[],requiredGB){
 const wanted=requiredGB==="unlimited"?Infinity:Number(requiredGB);if(!wanted)return bundles;
 const available=roamingDataOptions(bundles),selected=available.find(value=>value>=wanted)??available.at(-1);
 return bundles.filter(bundle=>roamingDataGB(bundle)===selected).sort((a,b)=>a.price-b.price);
}

import fs from "node:fs/promises";
import path from "node:path";

/*
 Device shop data for stc AI: every captured device with its colours, storage options, recorded stock,
 cash price, zeed instalments and the plans each storage option can be bought on (monthly device rent per
 commitment length). Built only from captured stc website data; nothing here is invented or live.
*/
const read=name=>fs.readFile(path.join(process.cwd(),"data",name+".json"),"utf8").then(JSON.parse);
const tidy=v=>String(v??"").replace(/\s+/g," ").trim();
const amount=v=>{const n=Number(String(v??"").replace(/[^\d.]/g,""));return Number.isFinite(n)&&n>0?n:null;};
const titleBrand=v=>{const s=tidy(v);return /^[A-Z]{4,}$/.test(s)?s[0]+s.slice(1).toLowerCase():s;};
export const capacityGb=label=>{const m=String(label||"").match(/(\d+(?:\.\d+)?)\s*(TB|GB)/i);return m?Number(m[1])*(/tb/i.test(m[2])?1024:1):0;};

/* Stock of one colour as recorded: in stock, pre-order, or out of stock. */
export function colourStatus(colour,devicePreorder=false){
 if(colour.available&&Number(colour.qty??1)>0)return "in_stock";
 if(colour.preorder||devicePreorder)return "preorder";
 return "out_of_stock";
}
export const buyable=status=>status==="in_stock"||status==="preorder";

export function shapeDevice(route,v,{purchase={},listing=null,catalogue={},image=""}={}){
 const lines=String(listing?.text||"").split("\n").map(tidy).filter(Boolean);
 const preorder=/pre-?order/i.test(listing?.text||"")||v.availability==="PRE_ORDER";
 const capacities=(v.capacities||[]).map(cap=>{
  const sourceColours=cap.colors?.length?cap.colors:[{name:"",available:cap.available,qty:cap.qty,itemCode:cap.itemCode}];
  const offer=sourceColours.map(c=>purchase[c.itemCode]).find(Boolean)||null,data=offer?.plans?.data?.data||{};
  const plans=(data.offers||[]).map(o=>{
   const terms=(o.commitment||[]).map(t=>({months:Number(t.period),rent:Number(t.deviceRent)})).filter(t=>t.months>0&&Number.isFinite(t.rent)).sort((a,b)=>a.months-b.months);
   const price=amount(o.commitment?.[0]?.parentPlanPrice)??amount(o.name);
   return {id:tidy(o.id),name:tidy(o.name),price,youth:/youth/i.test(o.name||""),
    benefits:(o.benifits||o.benefits||[]).map(b=>({label:tidy(b.label),value:tidy(b.value)})).filter(b=>b.label&&b.value),
    freeServices:(o.freeServices||[]).map(s=>tidy(s?.name||s?.label||s?.title||"")).filter(Boolean),terms};
  }).filter(p=>p.price&&p.terms.length);
  const zeed=(offer?.zeed?.data?.data||[]).map(z=>({months:Number(z.period),rent:Number(z.deviceRent),plan:tidy(z.parentPlan)})).filter(z=>z.months>0&&Number.isFinite(z.rent)).sort((a,b)=>a.months-b.months);
  const cash=amount(cap.standalonePrice)||amount(sourceColours.find(c=>amount(c.price))?.price);
  return {label:tidy(cap.label)||"Standard",gb:capacityGb(cap.label),cash,cashEligible:Boolean(data.cashEligibility)&&Boolean(cash),
   colours:sourceColours.map(c=>({name:tidy(c.name)||"Standard",code:/^#[0-9a-f]{3,8}$/i.test(c.code||"")?c.code:"",image:c.image||"",status:colourStatus(c,preorder)})),
   plans,zeed,capturedAt:offer?.capturedAt||""};
 }).filter(c=>c.colours.length);
 return {id:route.split("/").pop(),route,title:tidy(v.title||catalogue.title||lines[1]),brand:titleBrand(catalogue.brand||lines[0]),
  type:tidy(v.itemType||route.split("/")[3]).toUpperCase(),image:image||v.gallery?.[0]||"",
  badge:/^(new|pre-?order|hot|sale|offer)$/i.test(lines.at(-1)||"")?lines.at(-1):"",
  specs:(v.specs||[]).map(s=>({label:tidy(s.title),value:tidy(s.value)})).filter(s=>s.label&&s.value),capacities};
}

let cache=null;
export async function deviceShop(){
 if(cache)return cache;
 const [catalogue,images,variants,purchase,listing]=await Promise.all([read("ai/catalog"),read("ai/device-images"),read("ai/device-variants"),read("ai/device-purchase-options"),read("ai/live-device-list")]);
 const byRoute=new Map((catalogue.devices||[]).map(d=>{try{return [new URL(d.url).pathname,d];}catch{return ["",d];}}));
 const listed=new Map((Array.isArray(listing)?listing:[]).map(x=>[x.href,x]));
 const devices=Object.entries(variants.devices||{}).filter(([route])=>route.startsWith("/en/product/")).map(([route,v])=>{const c=byRoute.get(route)||{};
  return shapeDevice(route,v,{purchase:purchase.items||{},listing:listed.get(route),catalogue:c,image:images[c.id]||""});}).filter(d=>d.title&&d.capacities.length);
 cache={updatedAt:purchase.updatedAt||variants.updatedAt||"",devices};
 return cache;
}
export async function findVariant(route,capacity,colour){
 const {devices}=await deviceShop(),device=devices.find(d=>d.route===route),cap=device?.capacities.find(c=>c.label===capacity),col=cap?.colours.find(c=>c.name===colour);
 return device&&cap&&col?{device,capacity:cap,colour:col}:null;
}

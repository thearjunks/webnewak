import fs from "node:fs/promises";
import path from "node:path";

function sourcePath(source){
 try{return new URL(source.url).pathname.replace(/\/$/,"")||"/";}catch{return "";}
}

export async function getPagePlans(routePath){
 const catalogue=JSON.parse(await fs.readFile(path.join(process.cwd(),"data","catalogue","plans.json"),"utf8"));
 const countryData=JSON.parse(await fs.readFile(path.join(process.cwd(),"app","lib","ai-country-intention.json"),"utf8"));
 const lang=routePath.startsWith("/ar/")?"ar":"en",displayNames=new Intl.DisplayNames([lang],{type:"region"}),preferred={"1":"US","7":"RU","44":"GB"},isoByCode=new Map();
 for(const [iso,code] of Object.entries(countryData.countries||{}))if(!isoByCode.has(String(code)))isoByCode.set(String(code),iso);
 for(const [code,iso] of Object.entries(preferred))isoByCode.set(code,iso);
 const sourceRoute=routePath.replace(/\/roaming-bundles$/,"/roaming-bundles-gcc");
 return catalogue.plans.filter(plan=>plan.sources?.some(source=>sourcePath(source)===sourceRoute)).map(plan=>{
  const countryCodes=(plan.raw?.countryCode||[]).map(String),countries=[...new Set(countryCodes.map(code=>isoByCode.get(code)).filter(Boolean).map(iso=>displayNames.of(iso)).filter(Boolean))];
  return ({
  id:plan.id,
  sourceId:plan.sourceId,
  title:plan.title,
  subtitle:plan.subtitle,
  planType:plan.planType,
  price:plan.price,
  validity:plan.validity,
  benefits:plan.benefits,
  terms:plan.terms,
  activation:plan.activation,
  details:plan.raw?.details||plan.raw?.planDetails||[],
  commitmentBenefits:Array.isArray(plan.raw?.benefits)?plan.raw.benefits:[],
  specialBenefits:plan.raw?.specialBenefits||[],
  freeServices:plan.raw?.freeServices||[],
  addons:plan.raw?.addons||[],
  upselling:plan.raw?.upselling||[],
  properties:plan.raw?.properties||[],
  benefitsTitle:plan.raw?.benefitsTitle||null,
  serviceType:plan.raw?.serviceType||"",
  countryCodes,
  countries,
  image:plan.raw?.webIconUrl||plan.raw?.mobileIconUrl||"",
  seeMoreTitle:plan.raw?.seeMoreTextHeading||"",
  seeMoreHtml:plan.raw?.seeMoreText||""
 });});
}

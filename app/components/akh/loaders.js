import fs from "node:fs/promises";
import path from "node:path";
import {readData} from "./server.js";
import {getHomepageContent} from "../../lib/homepage-content.js";
import {getPagePlans} from "../../lib/page-plans.js";

// Each loader returns only public, captured stc website data for one redesigned page.
const text=html=>String(html||"").replace(/<[^>]+>/g,"|").replace(/&amp;/g,"&").replace(/&nbsp;/g," ").replace(/&#39;|&rsquo;/g,"’").split("|").map(item=>item.replace(/\s+/g," ").trim()).filter(Boolean);
const faqPick=async(pattern,limit=6,ids)=>{
 const groups=await readData(path.join("ai","faqs-en.json")),seen=new Set(),out=[];
 for(const group of groups){if(ids&&!ids.includes(group.id))continue;for(const item of group.faqs){if(!pattern.test(item.question)||seen.has(item.question)||!item.answer||item.answer.length>520)continue;seen.add(item.question);out.push({question:item.question,answer:item.answer});}}
 return out.slice(0,limit);
};
const planGroups=async()=>(await getHomepageContent("en")).planGroups;

// Postpaid boosters & add-ons, parsed from the captured stc page /en/booster-add-ons (international, local minutes, internet and roaming boosters).
async function postpaidAddons(){
 const page=await readData("en--booster-add-ons.json");
 const html=String(page.sections?.[0]||"");
 const strip=v=>tidy(String(v||"").replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&nbsp;/g," "));
 const panels=[["intl","international","stcpp26-panel-intl"],["local","local","stcpp26-panel-local"],["internet","internet","stcpp26-panel-internet"],["roaming","roaming","stcpp26-roam-gcc-panel","gcc"],["roaming","roaming","stcpp26-roam-global-panel","global"],["roaming","roaming","stcpp26-roam-turkey-panel","turkey"]];
 const ids=panels.map(x=>x[2]),out=[];
 for(const [kind,,id,zone] of panels){
  const start=html.indexOf(`id="${id}"`);if(start<0)continue;
  const ends=ids.map(x=>html.indexOf(`id="${x}"`)).filter(i=>i>start);
  const chunk=html.slice(start,ends.length?Math.min(...ends):undefined);
  chunk.split('<div class="stcpp26-card">').slice(1).forEach((card,n)=>{
   const head=strip(card.match(/stcpp26-card-title">([\s\S]*?)<\/div>/)?.[1]);
   const [main,more=""]=card.split('<details');
   const rows=part=>[...part.matchAll(/<div class="stcpp26-feature-row">([\s\S]*?)(?=<div class="stcpp26-feature-row">|<div class="stcpp26-price">|<\/div><\/details>|<details|$)/g)].map(m=>{
    const tip=strip(m[1].match(/stcpp26-tooltip">([\s\S]*?)<\/span>/)?.[1]);
    const spans=[...m[1].replace(/<div class="stcpp26-country-wrapper">[\s\S]*$/,"").matchAll(/<span[^>]*>([\s\S]*?)<\/span>/g)].map(x=>strip(x[1])).filter(Boolean);
    const value=spans[0]||strip(m[1].replace(/<div class="stcpp26-country-wrapper">[\s\S]*$/,""));
    if(!value)return null;
    if(tip)return {label:"coverage",value:spans[1]?`${spans[0]} ${spans[1]}: ${tip}`:tip};
    return {label:spans[1]||"coverage",value};
   }).filter(Boolean);
   const details=rows(main),extra=rows(more);
   const price=Number(strip(card.match(/stcpp26-amount">([\s\S]*?)<\/div>/)?.[1]).replace(/[^\d.]/g,""))||0;
   const act=strip(card.match(/activation code:<\/span>([\s\S]*?)<br/)?.[1]);
   const app=card.match(/href="(https:\/\/connect\.stc\.com\.kw[^"]+)"/)?.[1]?.replace(/&amp;/g,"&");
   const first=details[0];
   const title=kind==="roaming"?head:kind==="intl"?`${first?.value} ${/gcc/i.test(first?.label)?"mins to GCC":"international mins"}`:kind==="local"?`${first?.value} ${first?.label}`:`${first?.value} ${first?.label}`;
   const validity=[...details,...extra].find(d=>/validity/i.test(d.label))?.value||"";
   out.push({id:`pa-${kind}-${zone||""}-${n}-${act.replace(/\W+/g,"")}`,kind,zone:zone||null,title:tidy(title),subtitle:validity?`valid ${validity}`:"",price,
    details:[...details,...(act?[{label:"Activation",value:act}]:[])],extra,extraTitle:extra.length?"More benefits":"",activate:act,app,source:"/en/booster-add-ons"});
  });
 }
 return out;
}


function youthPlans(screen){
 const t=text(screen?.html||screen?.variants?.[0]),out=[];
 t.forEach((item,i)=>{if(/^MONTHLY \d+ Uth$/i.test(item)&&t[i+2]==="KD"){const price=t[i+3];if(!out.some(p=>p.price===price))out.push({id:`youth-${price}`,title:`youth ${price}`,price,description:t[i+1],benefits:[],href:"/en/youth-postpaid-plans",flow:"post_voice_youth"});}});
 return out;
}
function travellerBundles(screen){
 const t=text(screen?.html||screen?.variants?.[0]),out=[],duration=/^\d+ days?$/;
 let current=null;
 for(let i=0;i<t.length;i++){
  if(duration.test(t[i])&&!duration.test(t[i+1]||"")){current=t[i];continue;}
  if(current&&/unlimited|GB/i.test(t[i])&&t[i+2]==="KD"){out.push({id:`travel-${out.length}`,validity:current,title:t[i],description:t[i+1],price:t[i+3],benefits:[]});i+=3;}
 }
 return out;
}

const GOVERNORATES={
 "Capital":["Kuwait City","Qibla","Shamiya","Daiya","Sharq","Sulaibekhat","Shuwaikh","Rawda","Adailiya","Shuhada","Dasma"],
 "Hawalli":["Hawally","Salmiya","Bayan","Jabriya","Mishref","Salwa","Salam","Rumaithiya"],
 "Farwaniya":["Farwaniya","Khaitan","Jleeb Al-Shuyoukh","Ardiya Industrial","Andalous","Abdullah Al-Mubarak","Rai","Dhajeej","Sabah Al-Nasser","Terminal 1","Ardiya"],
 "Ahmadi":["Fahaheel","Mangaf","Eqaila","Mahboula","Ahmadi","Sabah Al-Ahmad","Sabah Al-Ahmad Al-Marine","Sabahiya","South Sabahiyah","Ali Sabah Al-Salem"],
 "Jahra":["Jahra","Saad Al-Abdullah","Jaber Al-Ahmed Co","Jahra Industerial","Sulaibeya"],
 "Mubarak Al-Kabeer":["Qurain","Adan","Sabah Al-Salem","Mubarak Al-Kabeer","Aswaq Al-Qurain"],
};
const governorateOf=area=>Object.entries(GOVERNORATES).find(([,areas])=>areas.includes(area))?.[0]||"Other areas";

const localImg=url=>String(url||"").replace(/^https?:\/\/(?:www\.)?stc\.com\.kw/i,"").replace(/^https?:\/\/cws\.stc\.com\.kw/i,"/media/cws");
const tidy=value=>String(value||"").replace(/\u200b/g,"").replace(/\s+/g," ").trim();
// Prepaid "go" plans by duration (1, 3, 6, 12 months), with the published discount applied exactly as on stc.com.kw.
async function prepaidDurations(){
 const {plans}=await readData(path.join("catalogue","plans.json")),seen=new Set(),out={};
 for(const plan of plans){
  const raw=plan.raw;
  if(plan.language!=="en"||!/^go \d+$/i.test(tidy(plan.title))||!raw?.amount?.sellingPrice||!raw?.validity?.value)continue;
  const key=`${raw.data?.equipId||plan.sourceId}`;if(seen.has(key))continue;seen.add(key);
  const months=Number(raw.validity.value),original=Number(raw.amount.sellingPrice),discount=Number(raw.amount.discountPercentage||0);
  const price=Math.round(original*(100-discount))/100;
  (out[months]||=[]).push({id:key,sourceId:key,title:tidy(plan.title),subtitle:tidy(raw.data?.subTitle),months,price,original,discount,
   benefits:(raw.benefits||[]).map(b=>({label:tidy(b.name),value:tidy(b.value)})),
   details:(raw.details||raw.benefits||[]).map(b=>({label:tidy(b.name),value:tidy(b.value)})),
   services:(raw.freeServices||[]).map(item=>({name:tidy(item.name),icon:localImg(item.icon||item.thumbnail)}))});
 }
 for(const list of Object.values(out))list.sort((a,b)=>a.price-b.price||a.subtitle.localeCompare(b.subtitle));
 return out;
}

export const load={
 faqs:async()=>({faqs:await faqPick(/recharge|balance|bill|invoice|pay as you go/i,6,["help-center-faq-category-prepaid","help-center-faq-category-postpaid","helpcenter-most-searched"])}),

 gnl:async()=>{
  const [groups,page]=await Promise.all([planGroups(),readData("en--gnl.json")]);
  const pick=id=>groups.find(group=>group.id===id)?.items||[];
  const durations=await prepaidDurations();
  return {durations,lines:[
   {id:"prepaid",title:"Prepaid",brand:"go",copy:"No commitment. Recharge when you need.",flow:"prep_voice",icon:"sim",plans:pick("prepaid")},
   {id:"postpaid",title:"Postpaid",brand:"Always ON",copy:"Monthly plans with more minutes and data.",flow:"post_voice",icon:"calls",plans:pick("postpaid")},
   {id:"internet",title:"Internet",brand:"FULL 5G",copy:"Data-only plans for your router or tablet.",flow:"post_data",icon:"data",plans:pick("internet")},
   {id:"youth",title:"youth",brand:"youth plans",copy:"Made for young customers, with extra social data.",flow:"post_voice_youth",icon:"star",plans:youthPlans(page.gnl?.screens?.post_voice_youth)},
   {id:"travel",title:"Traveller eSIM",brand:"Roaming bundles",copy:"A prepaid eSIM with data bundles for your trip.",flow:"prep_voice_roaming",icon:"plane",plans:travellerBundles(page.gnl?.screens?.prep_voice_roaming),esimOnly:true},
  ].filter(line=>line.plans.length)};
 },

 switch:async()=>{const groups=await planGroups();return {plans:groups.find(group=>group.id==="postpaid")?.items||[],prepaid:groups.find(group=>group.id==="prepaid")?.items||[]};},

 esim:async()=>({faqs:await faqPick(/new SIM card|SIMs 5G and 4G/i,4)}),

 voucher:async()=>{
  const data=await readData(path.join("ai","vouchers-en.json"));
  return {banner:data.banner,tabs:data.tabs,items:data.items.map(item=>({
   id:item.voucherGroupId,title:item.title,category:(item.category||"Others").replace(/^\w/,c=>c.toUpperCase()),color:item.colorCode,
   card:item.cardImage?.url,logo:item.teaserImage?.url,banner:item.vouchersBanner?.url,
   regions:(item.region?.regions||[]).map(region=>({id:region.regionId,name:region.regionName,description:region.description,
    values:(region.denominationList||[]).filter(value=>Number(value.amount)>0).map(value=>({id:value.denominationId,label:String(value.regionalBoxValue||value.denominationName).replace(/^\$\$/,"$"),amount:Number(value.amount)}))})).filter(region=>region.values.length),
  })).filter(item=>item.regions.length)};
 },

 civil:async()=>({}),

 // Every plan family for the homepage plan hub, straight from the captured stc plan pages (benefits, commitment benefits, free services, terms).
 plansHub:async()=>{
  const [groups,durations,page]=await Promise.all([planGroups(),prepaidDurations(),readData("en--gnl.json")]);
  const badgeOf=id=>groups.flatMap(g=>g.items).find(p=>p.sourceId===id)?.badge||"";
  const norm=list=>(list||[]).map(b=>({label:tidy(b.label||b.name),value:tidy(b.value)})).filter(b=>b.value&&b.value!=="-"&&b.value!=="N/A");
  const num=v=>Number(String(v??"").replace(/[^\d.]/g,""))||0;
  const read=async(route,map)=>(await getPagePlans(`/en/${route}`)).map(p=>{
   const details=norm(p.details?.length?p.details:p.benefits),extra=norm(p.commitmentBenefits).filter(b=>!details.some(d=>d.label===b.label&&d.value===b.value));
   return {id:p.id,sourceId:p.sourceId,title:tidy(p.title),subtitle:tidy(p.subtitle),badge:badgeOf(p.sourceId),price:num(p.price?.value??p.price?.sellingPrice),
    details,extra,extraTitle:extra.length?tidy(p.benefitsTitle)||"More benefits":"",services:(p.freeServices||[]).map(x=>({name:tidy(x.name),icon:localImg(x.icon||x.thumbnail)})),
    notes:String(p.terms||"").match(/<li>([\s\S]*?)<\/li>/g)?.map(x=>tidy(x.replace(/<[^>]+>/g," ")))||[],source:`/en/${route}`,...map?.(p)};
  });
  const [postaddons,postpaid,internet,youth,vip,home,aman,fiber,prepaidAll]=await Promise.all([postpaidAddons(),read("postpaid-plans"),read("postpaid-internet-plans"),read("youth-postpaid-plans"),read("vip-postpaid-plans"),read("home-internet-5G-plans"),read("baity-5g-aman"),read("home-internet-Fiber-plans"),getPagePlans("/en/prepaid-plans")]);
  const addons=prepaidAll.filter(p=>p.planType==="add-on"&&!/GCC|Global|Turkey/i.test(p.title)).map(p=>{const t=tidy(p.title),kind=/GB$/i.test(t)?"data":/mins/i.test(t)?"minutes":"validity";
   return {id:p.id,sourceId:p.sourceId,title:t,kind,price:num(p.price?.display),details:(p.benefits||[]).map(b=>({label:"",value:tidy(b.value)})),source:"/en/prepaid-plans"};}).sort((a,b)=>a.kind.localeCompare(b.kind)||a.price-b.price);
  const {roaming}=await load.roaming();
  const travel=travellerBundles(page.gnl?.screens?.prep_voice_roaming);
  const sort=list=>[...list].sort((a,b)=>a.price-b.price);
  return {plansHub:{
   tabs:[
    {id:"prepaid",label:"Prepaid",audience:"new",note:"go plans · no commitment",source:"/en/prepaid-plans"},
    {id:"postpaid",label:"Postpaid",audience:"new",note:"Always ON voice plans",source:"/en/postpaid-plans"},
    {id:"internet",label:"Postpaid internet",audience:"new",note:"FULL 5G data plans",source:"/en/postpaid-internet-plans"},
    {id:"youth",label:"youth",audience:"new",note:"For young customers",source:"/en/youth-postpaid-plans"},
    {id:"travel",label:"Traveller eSIM",audience:"new",note:"New to stc? Data for your trip",source:"/en/roaming-bundles"},
    {id:"roaming",label:"Roaming bundles",audience:"existing",note:"For existing stc lines",source:"/en/roaming-bundles"},
    {id:"postaddons",label:"Add-ons",audience:"existing",note:"Postpaid boosters for existing stc lines",source:"/en/booster-add-ons"},
    {id:"home",label:"Home 5G",audience:"new",note:"baity 5G outdoor router + mesh",source:"/en/home-internet-5G-plans"},
    {id:"aman",label:"baity 5G aman",audience:"new",note:"Home internet + security cameras",source:"/en/baity-5g-aman"},
    {id:"fiber",label:"Fiber",audience:"new",note:"Fiber speeds for gaming homes",source:"/en/home-internet-Fiber-plans"},
    {id:"vip",label:"VIP tamayouz",audience:"new",note:"Premium postpaid",source:"/en/vip-postpaid-plans"},
   ],
   plans:{postpaid:sort(postpaid),internet:sort(internet),youth:sort(youth),vip,home:sort(home),aman:sort(aman),fiber:sort(fiber),
    travel:travel.map(t=>({id:t.id,title:t.title,subtitle:t.validity,price:Number(t.price),details:[{label:"Internet",value:t.title.replace(/^(GCC|Turkey|Global)\s*/i,"")||t.title},{label:"Validity",value:t.validity},{label:"Coverage",value:t.description}],source:"/en/roaming-bundles"})),
    roaming:roaming.bundles.map(b=>({id:b.id,title:b.title,subtitle:`${b.zoneLabel} · ${b.type==="prepaid"?"Prepaid":"Postpaid"}`,type:b.type,zone:b.zone,price:b.price,activate:b.activate,deactivate:b.deactivate,
     details:[{label:"Internet",value:b.data},{label:"Validity",value:b.validity},{label:"Activation",value:b.activate},{label:"De-activation",value:b.deactivate}].filter(x=>x.value),notes:b.notes,countries:b.countries.length})),
    addons,postaddons},
   durations,
  }};
 },

 // Roaming bundles from the three captured roaming pages, with the destinations each one covers.
 roaming:async()=>{
  const zones=[["gcc","/en/roaming-bundles","GCC"],["global","/en/roaming-bundles-global","Global"],["turkey","/en/roaming-bundles-turkey","Türkiye"]];
  const bundles=[];
  for(const [zone,route,label] of zones){
   for(const plan of await getPagePlans(route)){
    const get=re=>tidy((plan.benefits||[]).find(b=>re.test(b.label))?.value);
    bundles.push({id:plan.id,zone,zoneLabel:label,title:tidy(plan.title),type:plan.serviceType==="PREPAID"?"prepaid":"postpaid",
     price:Number(plan.price?.value||0),validity:tidy(plan.validity),data:get(/^internet/i),activate:get(/^activation code/i),deactivate:get(/^de-?activation/i),
     autoRenew:/auto/i.test((plan.benefits||[]).map(b=>b.label).join(" "))&&plan.serviceType!=="PREPAID",
     notes:String(plan.terms||"").match(/<li>([\s\S]*?)<\/li>/g)?.map(x=>tidy(x.replace(/<[^>]+>/g," ")))||[],
     countries:plan.countries||[]});
   }
  }
  const countries=[...new Set(bundles.flatMap(b=>b.countries))].sort((a,b)=>a.localeCompare(b));
  return {roaming:{bundles,countries}};
 },

 stores:async()=>{
  const page=await readData("en--find-us.json");
  const html=page.sections.map(item=>typeof item==="string"?item:JSON.stringify(item)).join(" ");
  const seen=new Map();
  for(const match of html.matchAll(/<span title="([^"]+)" class="StcListItem-styles__label[\s\S]*?Today ([^<]+)</g)){
   const name=match[1].replace(/&amp;/g,"&").replace(/\s+/g," ").trim(),hours=match[2].replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
   if(seen.has(name.toLowerCase()))continue;
   const [area,...rest]=name.split(" - "),place=rest.join(" - ")||area;
   const partner=/sultan|eureka|lulu/i.test(place);
   seen.set(name.toLowerCase(),{id:`store-${seen.size}`,name,area:area.trim(),place:place.trim(),hours,governorate:governorateOf(area.trim()),type:partner?"partner":"store"});
  }
  return {stores:[...seen.values()],governorates:[...Object.keys(GOVERNORATES),"Other areas"]};
 },
};

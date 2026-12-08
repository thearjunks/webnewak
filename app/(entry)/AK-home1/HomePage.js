import "./ak-home1.css";
import "../../ai.css";
import "../../ak.css";
import "../../components/akh/akh-pages.css";
import "../../components/akh/service-panel.css";
import "../../components/akh/gnl-studio.css";
import "../../components/akh/plan-builder.css";
import {load} from "../../components/akh/loaders";
import fs from "node:fs/promises";
import path from "node:path";
import AkHome1 from "./AkHome1";
import {getHomepageContent} from "../../lib/homepage-content";

export const metadata={
 title:"stc Kuwait | Mobile Plans, Devices, Home Internet & Roaming",
 description:"Compare stc Kuwait prepaid, postpaid, youth and 5G internet plans, shop the latest devices with zeed, get home 5G or fiber, and find roaming bundles for 150+ countries.",
 openGraph:{title:"stc Kuwait | Mobile Plans, Devices, Home Internet & Roaming",description:"Plans, devices, home internet, roaming and offers from stc Kuwait.",siteName:"stc Kuwait",type:"website",locale:"en_KW"},
 robots:{index:false,follow:false}
};

const readJson=file=>fs.readFile(path.join(process.cwd(),"data",file),"utf8").then(JSON.parse);
const norm=value=>decodeURIComponent(value).toLowerCase().replace(/\.[a-z0-9]+$/,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
// Some captured device images were saved under a different local folder; resolve them by file name so cards never show a broken image.
async function resolveDeviceImages(groups){
 const dir=path.join(process.cwd(),"public","media","devices");
 const files=await fs.readdir(dir).catch(()=>[]);
 const exists=src=>fs.access(path.join(process.cwd(),"public",decodeURIComponent(src.split("?")[0]))).then(()=>true,()=>false);
 for(const group of groups)for(const device of group.items){
  if(!device.image||await exists(device.image))continue;
  const key=norm(device.image.split("/").pop()),hit=files.find(file=>norm(file).startsWith(key));
  if(hit)device.image=`/media/devices/${hit}`;
 }
}
const SITE="https://www.stc.com.kw";
const abs=url=>!url?undefined:/^https?:/.test(url)?url:`${SITE}${url.startsWith("/")?"":"/"}${url}`;
const kd=v=>{const n=Number(String(v??"").replace(/[^\d.]/g,""));return Number.isFinite(n)&&n>0?n:null;};
// Structured data so search engines understand the page: the organisation, its FAQs, and the plans and devices with KD prices.
function structuredData(content){
 const hub=content.services.plansHub,org={"@type":"Organization","@id":`${SITE}/#org`,name:"stc Kuwait",url:SITE,logo:`${SITE}/favicon.ico`,
  sameAs:["https://instagram.com/stc_kwt","https://x.com/STC_KWT","https://www.facebook.com/stc.kwt/","https://www.youtube.com/channel/UC1JDVmKXd15ZjNT1Z5SlfmQ","https://www.linkedin.com/company/stckuwait","https://www.tiktok.com/@stc_kwt"],
  contactPoint:[{"@type":"ContactPoint",telephone:"+965-102",contactType:"customer service",areaServed:"KW",availableLanguage:["en","ar"]}]};
 const families=[["prepaid","Prepaid",hub.durations[1]||[],"/en/prepaid-plans"],...hub.tabs.filter(t=>["postpaid","internet","youth","home","aman","fiber","vip"].includes(t.id)).map(t=>[t.id,t.label,hub.plans[t.id]||[],t.source])];
 const plans=families.flatMap(([id,label,list,source])=>list.filter(p=>kd(p.price)).map(p=>({"@type":"Product",name:`${p.title} (${label})`,category:`${label} plan`,brand:{"@type":"Brand",name:"stc"},
  description:(p.details||[]).filter(d=>!/price/i.test(d.label)).slice(0,4).map(d=>`${d.value} ${d.label}`.trim()).join(", "),
  offers:{"@type":"Offer",price:kd(p.price),priceCurrency:"KWD",availability:"https://schema.org/InStock",url:abs(source),seller:{"@id":`${SITE}/#org`},
   ...(id==="prepaid"?{}:{priceSpecification:{"@type":"UnitPriceSpecification",price:kd(p.price),priceCurrency:"KWD",unitCode:"MON",referenceQuantity:{"@type":"QuantitativeValue",value:1,unitCode:"MON"}}})}})));
 const devices=content.deviceGroups.flatMap(g=>g.items).filter(d=>kd(d.price||d.cashPrice)).map(d=>({"@type":"Product",name:d.title,brand:d.brand?{"@type":"Brand",name:d.brand}:undefined,image:abs(d.image),url:abs(d.href),
  offers:{"@type":"Offer",priceCurrency:"KWD",price:kd(d.cashPrice||d.price),availability:"https://schema.org/InStock",url:abs(d.href),seller:{"@id":`${SITE}/#org`},
   ...(!d.cashPrice&&/\/mo/i.test(d.price)?{priceSpecification:{"@type":"UnitPriceSpecification",price:kd(d.price),priceCurrency:"KWD",unitCode:"MON",referenceQuantity:{"@type":"QuantitativeValue",value:1,unitCode:"MON"}}}:{})}}));
 const list=(name,items)=>({"@type":"ItemList",name,numberOfItems:items.length,itemListElement:items.map((item,i)=>({"@type":"ListItem",position:i+1,item}))});
 return {"@context":"https://schema.org","@graph":[org,
  {"@type":"WebSite","@id":`${SITE}/#website`,url:SITE,name:"stc Kuwait",publisher:{"@id":`${SITE}/#org`},inLanguage:"en",potentialAction:{"@type":"SearchAction",target:`${SITE}/en/ai-search?q={search_term_string}`,"query-input":"required name=search_term_string"}},
  {"@type":"WebPage",name:metadata.title,description:metadata.description,isPartOf:{"@id":`${SITE}/#website`},about:{"@id":`${SITE}/#org`},inLanguage:"en"},
  {"@type":"FAQPage",mainEntity:(content.faqs||[]).flatMap(g=>g.items).map(q=>({"@type":"Question",name:q.question,acceptedAnswer:{"@type":"Answer",text:q.answer}}))},
  list("stc Kuwait mobile and home internet plans",plans),
  list("Trending devices at stc Kuwait",devices)]};
}
const minPrice=group=>group?.items?.length?Math.min(...group.items.map(item=>Number(item.price)).filter(Number.isFinite)):null;

// Editorial copy for each hero slide. Prices are derived from the captured plan catalogue, never typed by hand.
function heroCopy(content){
 const prepaid=minPrice(content.planGroups.find(group=>group.id==="prepaid"));
 const internet=minPrice(content.planGroups.find(group=>group.id==="internet"));
 return {
  "iPhone Duo":{eyebrow:"New arrival",copy:"A new way to iPhone, available now at stc. Choose a monthly plan or spread the cost with zeed.",cta:"Shop iPhone Duo",
   image:"/cdn/images/apple_2026_banners_2_20_10_2026_2_1015_600_02_58088d4f9e.avif",mobileImage:"/cdn/images/apple_2026_banners_2_20_10_2026_2_340x350_04_ddc16aa03d.avif"},
  "iPhone 18 Pro":{eyebrow:"Apple",copy:"Explore colours, storage options and monthly pricing for the latest iPhone Pro models.",cta:"Shop iPhone 18 Pro"},
  "Galaxy Z series":{eyebrow:"Samsung",copy:"A new shape unfolds. Discover the latest Galaxy Z foldables with flexible ways to pay.",cta:"Shop Galaxy Z"},
  "baity 5G aman":{eyebrow:"Smart home",copy:"Keep an eye on what matters with smart security cameras, powered by baity 5G.",cta:"Discover baity 5G aman"},
  "go prepaid plans":{eyebrow:"Prepaid",copy:prepaid?`No commitment, more freedom. go prepaid plans start from KD ${prepaid} a month.`:"No commitment, more freedom with go prepaid plans.",cta:"View go plans"},
  "FULL 5G plans":{eyebrow:"5G internet",copy:internet?`Stay connected at home and on the move with FULL 5G plans from KD ${internet} a month.`:"Stay connected at home and on the move with FULL 5G plans.",cta:"View FULL 5G plans"},
 };
}

// Loads every captured section once; AK-home1 and AK-home2 render the same content in different layouts.
export async function loadHome(){
 const [content,home,routes,faqs]=await Promise.all([
  getHomepageContent("en"),
  readJson("en.json"),
  readJson("routes.json"),
  readJson(path.join("ai","faqs-en.json"))
 ]);
 await resolveDeviceImages(content.deviceGroups);
 const copy=heroCopy(content);
 content.heroSlides=Object.keys(copy).map(title=>{
  const slide=content.heroSlides.find(item=>item.title===title);
  return slide?{...slide,...copy[title],image:copy[title].image||slide.image,mobileImage:copy[title].mobileImage||slide.mobileImage}:null;
 }).filter(Boolean);
 const faqOrder=[["helpcenter-most-searched","Most searched"],["help-center-faq-category-prepaid","Prepaid"],["help-center-faq-category-postpaid","Postpaid"],["help-center-faq-category-roaming","Roaming"],["help-center-faq-category-5gadvanced","5G Advanced"],["help-center-faq-category-baity5g","baity 5G"]];
 content.faqs=faqOrder.map(([id,title])=>{
  const group=faqs.find(item=>item.id===id);
  return group&&{id,title,items:group.faqs.filter(item=>item.answer&&item.answer.length<520).slice(0,5).map(item=>({question:item.question,answer:item.answer}))};
 }).filter(group=>group?.items.length);
 // Offer cards use clean product shots from the captured device catalogue, so each card shows the product clearly instead of a mostly empty campaign crop.
 const productShots={"Watch Series 12":"/media/devices/Watch-Series-12-Milanese-bronze-14132e51c3.jpg","Galaxy Z series":"/media/devices/Galaxy_ZFold8_E-store-Lavender-5d7e465e3d.avif","Google Fitbit Air":"/media/devices/Google-Fitbit-700x700-no-Tag3-ade781586d.avif"};
 content.offers=content.offers.map(offer=>({...offer,productImage:productShots[offer.title]||null,promo:/latest offers/i.test(offer.title)}));
 const [gnl,vouchers,stores,roaming,hub]=await Promise.all([load.gnl(),load.voucher(),load.stores(),load.roaming(),load.plansHub()]);
 content.services={...gnl,vouchers,...stores,...roaming,...hub};
 content.planStarts=Object.fromEntries(content.planGroups.map(group=>[group.id,minPrice(group)]));
 const ld=JSON.stringify(structuredData(content)).replace(/</g,"\\u003c");
 return {content,nav:home.nav,routes,ld};
}

export default async function Page(){
 const {content,nav,routes,ld}=await loadHome();
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:ld}}/><AkHome1 content={content} nav={nav} routes={routes}/></>;
}

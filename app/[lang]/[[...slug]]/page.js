import {readWebsiteContent as read} from "../../lib/website-content";
import {notFound} from "next/navigation";
import Site from "../../components/Site";
import {getPagePlans} from "../../lib/page-plans";
import routes from "../../../data/routes.json";

async function deviceData(){
 const [catalogue,images,variantData,purchaseData]=await Promise.all([read("ai/catalog"),read("ai/device-images"),read("ai/device-variants"),read("ai/device-purchase-options")]);
 const attachPurchase=detail=>detail&&({...detail,purchaseByItemCode:Object.fromEntries((detail.capacities||[]).flatMap(capacity=>(capacity.colors||[]).map(color=>[color.itemCode,purchaseData.items?.[color.itemCode]]).filter(([,purchase])=>purchase)))});
 return (catalogue.devices||[]).map(item=>{let enPath="",arPath="";try{enPath=new URL(item.url).pathname;arPath=new URL(item.urlAr||item.url).pathname;}catch{}return {...item,image:images[item.id]||item.imageUrl||"",variants:{en:attachPurchase(variantData.devices?.[enPath]||null),ar:attachPurchase(variantData.devices?.[arPath]||variantData.devices?.[enPath]||null)}};});
}
function localDevicePath(item,lang){try{return new URL(lang==="ar"?(item.urlAr||item.url):item.url).pathname;}catch{return "";}}
export async function generateStaticParams(){
 const devicePaths=(await deviceData()).flatMap(item=>["en","ar"].map(lang=>localDevicePath(item,lang))).filter(Boolean);
 return [...new Set([...routes.map(r=>r.path),...devicePaths])].filter(r=>/^\/(en|ar)(\/|$)/.test(r)).map(r=>{const[,lang,...slug]=r.split("/");return {lang,slug};});
}
export const dynamicParams=false;
export async function generateMetadata({params}){
 const {lang,slug=[]}=await params;
 if(slug.join("/")==="knowledge-base")return {title:lang==="ar"?"قاعدة المعلومات | stc الكويت":"Knowledge Base | stc Kuwait",description:lang==="ar"?"إجابات stc الكويت حسب الخدمة":"stc Kuwait answers organized by service"};
 if(slug.join("/")==="helpcenter")return {title:lang==="ar"?"مركز المساعدة والدعم | stc الكويت":"Help Center | stc Kuwait",description:lang==="ar"?"الدعم والأسئلة الشائعة من stc الكويت":"Support and frequently asked questions from stc Kuwait"};
 const route=routes.find(r=>r.path==="/"+[lang,...slug].join("/"));
 return {title:(route?.title||"stc")+" | Local preview"};
}
export default async function Page({params}){
 const {lang,slug=[]}=await params;
 const routePath="/"+[lang,...slug].join("/"),devices=await deviceData(),device=devices.find(item=>localDevicePath(item,lang)===routePath);
 if(!["en","ar"].includes(lang)||(!routes.some(r=>r.path===routePath)&&!device))notFound();
 const home=await read(lang);
 const page=slug.length&&routes.some(r=>r.path===routePath)?await read([lang,...slug].join("--")):null;
 const catalogue=/^\/(en|ar)\/e-store\/grid\//.test(routePath)?devices.filter(item=>String(item.status).toUpperCase()!=="REMOVED"&&String(item.internalStatus).toUpperCase()!=="REMOVED"):[];
 const vouchers=routePath===`/${lang}/voucher`?await read(`ai/vouchers-${lang}`):null;
 const supportFaqs=[`/${lang}/knowledge-base`,`/${lang}/helpcenter`].includes(routePath)?await read(`ai/faqs-${lang}`):null;
 const roaming=/^\/(en|ar)\/roaming-bundles(?:-global|-turkey)?$/.test(routePath),faqData=roaming?await read(`ai/faqs-${lang}`):null,roamingFaqs=faqData?.find(item=>item.title.toLowerCase()==="roaming")?.faqs||[];
 return <Site home={home} page={page} lang={lang} routes={routes} plans={await getPagePlans(routePath)} devices={catalogue} device={device} vouchers={vouchers} supportFaqs={supportFaqs} routePath={routePath} roamingFaqs={roamingFaqs}/>;
}

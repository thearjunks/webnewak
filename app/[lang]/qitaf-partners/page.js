import fs from "node:fs";
import path from "node:path";
import {notFound} from "next/navigation";
import QitafPartners from "../../components/QitafPartners";

export const dynamicParams=false;
export function generateStaticParams(){return [{lang:"en"},{lang:"ar"}];}

const read=name=>JSON.parse(fs.readFileSync(path.join(process.cwd(),"data",name),"utf8"));

export async function generateMetadata({params}){
 const {lang}=await params;
 return {title:lang==="ar"?"شركاء قطاف | stc الكويت":"Qitaf partners | stc Kuwait",description:lang==="ar"?"اكتشف شركاء قطاف واستبدل نقاطك بمكافآت وعروض حصرية.":"Discover Qitaf partners and redeem your points for exclusive rewards and offers."};
}

export default async function QitafPartnersPage({params}){
 const {lang}=await params;
 if(!["en","ar"].includes(lang))notFound();
 const catalogue=read("ai/qitaf-partners.json");
 const site=read(`${lang}.json`);
 const routes=read("routes.json");
 return <QitafPartners lang={lang} nav={site.nav} routes={routes} categories={catalogue.categories[lang]}/>;
}

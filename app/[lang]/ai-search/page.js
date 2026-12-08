import {notFound} from "next/navigation";
import AiExperience from "../../components/AiExperience";

export function generateStaticParams(){return [{lang:"en"},{lang:"ar"}];}
export const dynamicParams=false;
export async function generateMetadata({params}){const {lang}=await params;return {title:lang==="ar"?"بحث stc بالذكاء الاصطناعي":"stc AI Search"};}
export default async function AiSearchPage({params}){const {lang}=await params;if(!["en","ar"].includes(lang))notFound();return <AiExperience lang={lang}/>;}

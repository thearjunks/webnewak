import {notFound} from "next/navigation";
import HomePage2, {metadata} from "../../(entry)/AK-home2/HomePage2";
export {metadata};
export const dynamicParams=false;
export function generateStaticParams(){return [{lang:"en"}];}
export default async function Page({params}){
 const {lang}=await params;
 if(lang!=="en")notFound();
 return <HomePage2/>;
}

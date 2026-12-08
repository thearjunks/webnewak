import {notFound} from "next/navigation";
import HomePage, {metadata} from "../../(entry)/AK-home1/HomePage";
export {metadata};
export const dynamicParams=false;
export function generateStaticParams(){return [{lang:"en"}];}
export default async function Page({params}){
 const {lang}=await params;
 if(lang!=="en")notFound();
 return <HomePage/>;
}

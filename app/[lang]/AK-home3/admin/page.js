import {notFound} from "next/navigation";
import {ConsultantWorkspace} from "../../../components/human-chat/ConsultantAdmin";
export const metadata={title:"AK-home3 AI consultant admin | stc Kuwait",robots:{index:false,follow:false}};
export const dynamicParams=false;
export function generateStaticParams(){return [{lang:"en"}];}
export default async function Page({params}){const {lang}=await params;if(lang!=="en")notFound();return <ConsultantWorkspace/>;}

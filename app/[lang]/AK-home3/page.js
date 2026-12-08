import {notFound} from "next/navigation";
import HomePage,{metadata as homeMetadata} from "../../(entry)/AK-home1/HomePage";
import HumanChatMode from "../../components/human-chat/Mode";
export const metadata={...homeMetadata,title:"stc Kuwait | Conversational discovery"};
export const dynamicParams=false;
export function generateStaticParams(){return [{lang:"en"}];}
export default async function Page({params}){
 const {lang}=await params;if(lang!=="en")notFound();
 return <HumanChatMode><HomePage/></HumanChatMode>;
}

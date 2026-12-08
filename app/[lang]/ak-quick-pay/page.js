import {notFound,redirect} from "next/navigation";

// Quick actions now open as panels on the homepage; this address forwards there so old links keep working.
export const dynamicParams=false;
export function generateStaticParams(){return [{lang:"en"}];}
export default async function Page({params,searchParams}){
 const {lang}=await params;
 if(lang!=="en")notFound();
 const tab=(await searchParams)?.tab;
 const id=tab==="recharge"?"topup":"pay";
 redirect(`/en/AK-home1#service-${id}`);
}

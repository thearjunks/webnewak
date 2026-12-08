import {readWebsiteContent as read} from "../../../lib/website-content";
import {notFound} from "next/navigation";
import Site from "../../../components/Site";
import {getPagePlans} from "../../../lib/page-plans";
import routes from "../../../../data/routes.json";

export function generateStaticParams(){
 return routes.filter(r=>r.path.startsWith("/business/")).map(r=>{const[,,lang,...slug]=r.path.split("/");return {lang,slug};});
}
export const dynamicParams=false;
export async function generateMetadata({params}){
 const {lang,slug=[]}=await params;
 const route=routes.find(r=>r.path==="/"+["business",lang,...slug].join("/"));
 return {title:(route?.title||"solutions by stc")+" | Local preview"};
}
export default async function Page({params}){
 const {lang,slug=[]}=await params;
 if(!["en","ar"].includes(lang)||!routes.some(r=>r.path==="/"+["business",lang,...slug].join("/")))notFound();
 const routePath="/"+["business",lang,...slug].join("/");
 return <Site home={await read(lang)} page={await read(["business",lang,...slug].join("--"))} lang={lang} routes={routes} plans={await getPagePlans(routePath)} business/>;
}

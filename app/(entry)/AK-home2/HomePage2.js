import "../AK-home1/ak-home1.css";
import "../../ai.css";
import "../../ak.css";
import "../../components/akh/akh-pages.css";
import "../../components/akh/service-panel.css";
import "../../components/akh/gnl-studio.css";
import "../../components/akh/plan-builder.css";
import "./ak-home2.css";
import AkHome2 from "./AkHome2";
import {loadHome,metadata as base} from "../AK-home1/HomePage";

export const metadata={...base,title:"stc Kuwait | Plans, Devices, Home Internet & Roaming in One Place"};

export default async function HomePage2(){
 const {content,nav,routes,ld}=await loadHome();
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:ld}}/><AkHome2 content={content} nav={nav} routes={routes}/></>;
}

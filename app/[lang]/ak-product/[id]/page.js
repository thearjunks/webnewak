import fs from "node:fs/promises";
import path from "node:path";
import {notFound} from "next/navigation";
import ShopShell from "../../../components/checkout/ShopShell";
import ProductPage from "../../../components/pdp/ProductPage";
import {deviceShop} from "../../../lib/device-offers";
import routes from "../../../../data/routes.json";

/*
 New product page design (prototype). Prices, stock and plans come from the same captured device data the cart
 uses (device-offers), so what the visitor picks here is exactly what they see at checkout. Marketing content per
 device lives in data/pdp/<id>.json; adding that file is all a device needs to use this design.
 ponytail: Z Fold8 only for now; add data/pdp/<id>.json + the id below to roll out to more devices.
*/
const READY=["z-fold8"];
export const dynamicParams=false;
export function generateStaticParams(){return READY.map(id=>({lang:"en",id}));}
const content=id=>fs.readFile(path.join(process.cwd(),"data","pdp",`${id}.json`),"utf8").then(JSON.parse);

export async function generateMetadata({params}){
 const {id}=await params;const c=await content(id).catch(()=>null);
 return {title:c?`${c.name} | Buy with a plan, zeed or cash | stc Kuwait`:"stc Kuwait",description:c?.intro,robots:{index:false,follow:false}};
}
export default async function Page({params}){
 const {lang,id}=await params;
 if(lang!=="en"||!READY.includes(id))notFound();
 const [c,{devices}]=await Promise.all([content(id),deviceShop()]);
 const device=devices.find(d=>d.route===c.route);
 if(!device)notFound();
 const home=JSON.parse(await fs.readFile(path.join(process.cwd(),"data","en.json"),"utf8"));
 return <ShopShell nav={home.nav} routes={routes}><ProductPage device={device} content={c}/></ShopShell>;
}

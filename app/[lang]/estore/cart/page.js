import fs from "node:fs/promises";
import path from "node:path";
import {notFound} from "next/navigation";
import ShopShell from "../../../components/checkout/ShopShell";
import Checkout from "../../../components/checkout/Checkout";
import routes from "../../../../data/routes.json";

// One cart for the site: the chatbot and the product pages both arrive here (the earlier preview cart was DeviceCheckout).
export const metadata={title:"Shopping cart | stc Kuwait local preview",robots:{index:false,follow:false}};
export const dynamicParams=false;
export function generateStaticParams(){return [{lang:"en"}];}
export default async function Page({params}){
 const {lang}=await params;
 if(lang!=="en")notFound();
 const home=JSON.parse(await fs.readFile(path.join(process.cwd(),"data","en.json"),"utf8"));
 return <ShopShell nav={home.nav} routes={routes}><Checkout/></ShopShell>;
}

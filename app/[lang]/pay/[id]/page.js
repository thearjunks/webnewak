import fs from "node:fs/promises";
import path from "node:path";
import {notFound} from "next/navigation";
import ShopShell from "../../../components/checkout/ShopShell";
import PayScreen from "../../../components/pay/PayScreen";
import routes from "../../../../data/routes.json";

// Payment screen opened from the stc AI recharge / bill payment journey (deep link /en/pay/PAY-…).
export const dynamic="force-dynamic";
export const metadata={title:"Payment | stc Kuwait local preview",robots:{index:false,follow:false}};
export default async function Page({params}){
 const {lang,id}=await params;
 if(lang!=="en"||!/^PAY-[0-9A-F]{16}$/.test(id))notFound();
 const home=JSON.parse(await fs.readFile(path.join(process.cwd(),"data","en.json"),"utf8"));
 return <ShopShell nav={home.nav} routes={routes}><PayScreen id={id}/></ShopShell>;
}

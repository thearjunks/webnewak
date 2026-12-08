import {redirect} from "next/navigation";
export const dynamicParams=false;
export function generateStaticParams(){return [{lang:"en"}];}
export default function Page(){redirect("/en/estore/cart");}

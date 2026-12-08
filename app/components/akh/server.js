import fs from "node:fs/promises";
import path from "node:path";

// Shared server-side loaders for the redesigned (AK) pages. They read the same captured, public data as the rest of the clone.
export const readData=file=>fs.readFile(path.join(process.cwd(),"data",file),"utf8").then(JSON.parse);
export async function shellData(){
 const [home,routes]=await Promise.all([readData("en.json"),readData("routes.json")]);
 return {nav:home.nav,routes};
}
export const enOnly={dynamicParams:false,params:[{lang:"en"}]};
export const pageMeta=(title,description)=>({title:`${title} | stc Kuwait`,description,robots:{index:false,follow:false}});

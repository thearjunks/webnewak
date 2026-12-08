import fs from "node:fs/promises";
import path from "node:path";

const catalogue=JSON.parse(await fs.readFile("data/ai/catalog.json","utf8"));
const devices=(catalogue.devices||[]).filter(item=>item.imageUrl&&String(item.status).toUpperCase()!=="REMOVED"&&String(item.internalStatus).toUpperCase()!=="REMOVED");
const destination=path.join(process.cwd(),"public","ai-device-images");
await fs.mkdir(destination,{recursive:true});
const manifest={};let cursor=0,downloaded=0,failed=0;
await Promise.all(Array.from({length:8},async()=>{
 for(;;){
  const item=devices[cursor++];if(!item)return;
  try{
   const response=await fetch(item.imageUrl,{signal:AbortSignal.timeout(30000)});
   const type=response.headers.get("content-type")||"";
   if(!response.ok||!type.startsWith("image/"))throw new Error(String(response.status));
   const ext=type.includes("png")?".png":type.includes("jpeg")?".jpg":type.includes("avif")?".avif":".webp";
   const filename=`${String(item.id).replace(/[^a-z0-9_-]/gi,"-")}${ext}`;
   await fs.writeFile(path.join(destination,filename),Buffer.from(await response.arrayBuffer()));
   manifest[item.id]=`/ai-device-images/${filename}`;downloaded++;
  }catch{failed++;}
 }
}));
const capturedFallbacks={
 dev_8:"/media/cws/sites/stckw/1602673442828/HUAWEI-Pura-90s-Series-700x7007.avif",
 dev_9:"/media/cws/sites/stckw/1602673442217/HUAWEI-Pura-90s-Series-700x7008.avif",
 dev_10:"/media/cws/sites/stc/en_US/Galaxy_ZFold8_E-store-Lavender.avif",
 dev_11:"/media/cws/sites/stc/en_US/mmGalaxy_ZFold8_ultra_E-store-Violet-Shadow.avif",
 dev_12:"/media/cws/sites/stc/en_US/Galaxy_ZFlip8_E-store-Pink.avif"
};
for(const [id,local] of Object.entries(capturedFallbacks))if(!manifest[id])manifest[id]=local;
await fs.writeFile("data/ai/device-images.json",JSON.stringify(manifest,null,2));
console.log({devices:devices.length,downloaded,failed});

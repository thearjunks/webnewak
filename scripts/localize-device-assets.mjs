import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const root=process.cwd(),variantPath=path.join(root,"data/ai/device-variants.json"),cataloguePath=path.join(root,"data/ai/catalog.json"),imagePath=path.join(root,"data/ai/device-images.json"),output=path.join(root,"public/media/devices");
const [variantData,catalogue,existingImages]=await Promise.all([variantPath,cataloguePath,imagePath].map(async file=>JSON.parse(await fs.readFile(file,"utf8"))));
await fs.mkdir(output,{recursive:true});
const urls=new Set();
for(const device of Object.values(variantData.devices||{})){
 for(const url of device.gallery||[])if(/^https?:/.test(url))urls.add(url);
 for(const capacity of device.capacities||[])for(const color of capacity.colors||[]){if(/^https?:/.test(color.image))urls.add(color.image);for(const url of color.gallery||[])if(/^https?:/.test(url))urls.add(url);}
 for(const feature of device.features||[])if(/^https?:/.test(feature.image?.src||""))urls.add(feature.image.src);
}
for(const device of catalogue.devices||[])if(/^https?:/.test(device.imageUrl||""))urls.add(device.imageUrl);
const mapping=new Map(),safeName=url=>{const parsed=new URL(url),ext=path.extname(parsed.pathname)||".img",base=decodeURIComponent(path.basename(parsed.pathname,ext)).replace(/[^a-zA-Z0-9._-]+/g,"-").slice(0,80)||"asset",hash=crypto.createHash("sha1").update(url).digest("hex").slice(0,10);return `${base}-${hash}${ext}`;};
let downloaded=0,reused=0,failed=[];
async function copy(url){const name=safeName(url),destination=path.join(output,name),local=`/media/devices/${name}`;try{await fs.access(destination);reused++;mapping.set(url,local);return;}catch{}try{const response=await fetch(url);if(!response.ok)throw new Error(`HTTP ${response.status}`);await fs.writeFile(destination,Buffer.from(await response.arrayBuffer()));downloaded++;mapping.set(url,local);}catch(error){failed.push({url,error:String(error.message||error)});}}
const list=[...urls];for(let index=0;index<list.length;index+=12)await Promise.all(list.slice(index,index+12).map(copy));
const local=url=>mapping.get(url)||url;
for(const device of Object.values(variantData.devices||{})){
 device.gallery=(device.gallery||[]).map(local);
 for(const capacity of device.capacities||[])for(const color of capacity.colors||[]){color.image=local(color.image);color.gallery=(color.gallery||[]).map(local);}
 for(const feature of device.features||[])if(feature.image?.src)feature.image.src=local(feature.image.src);
}
for(const device of catalogue.devices||[]){if(device.imageUrl)device.imageUrl=local(device.imageUrl);existingImages[device.id]=local(device.imageUrl||existingImages[device.id]||"");}
await Promise.all([fs.writeFile(variantPath,JSON.stringify(variantData,null,2)+"\n"),fs.writeFile(cataloguePath,JSON.stringify(catalogue,null,2)+"\n"),fs.writeFile(imagePath,JSON.stringify(existingImages,null,2)+"\n")]);
console.log({assets:list.length,downloaded,reused,failed:failed.length,devices:catalogue.devices.length});
if(failed.length)await fs.writeFile(path.join(root,"reference/device-audit-20261025/asset-failures.json"),JSON.stringify(failed,null,2));

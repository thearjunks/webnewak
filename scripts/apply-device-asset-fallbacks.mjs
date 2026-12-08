import fs from "node:fs/promises";
import path from "node:path";

const root=process.cwd(),variantPath=path.join(root,"data/ai/device-variants.json"),cataloguePath=path.join(root,"data/ai/catalog.json"),imagePath=path.join(root,"data/ai/device-images.json");
const [variants,catalogue,images]=await Promise.all([variantPath,cataloguePath,imagePath].map(async file=>JSON.parse(await fs.readFile(file,"utf8"))));
const replacements={
 "https://cws.stc.com.kw/sites/stc/en_US/iPhone_duo_White_image-700x7005.avif":"/media/cws/sites/stc/en_US/iPhone_duo_White_image-700x7005.avif",
 "https://cws.stc.com.kw/sites/stc/en_US/iPhone_duo_Sky_image-700x7006.avif":"/media/cws/sites/stc/en_US/iPhone_duo_Sky_image-700x7006.avif",
 "https://cws.stc.com.kw/sites/stc/en_US/ocean-band-grey.avif":"/media/devices/ocean-band-grey-1df51faea5.avif",
 "https://cws.stc.com.kw/sites/stc/en_US/new-trail-loop-sand.avif":"/media/devices/new-trail-loop-sand-3ffd650d16.avif",
 "https://cws.stc.com.kw/sites/stc/en_US/sand.avif":""
};
const local=value=>Object.hasOwn(replacements,value)?replacements[value]:value;
for(const device of Object.values(variants.devices||{})){device.gallery=(device.gallery||[]).map(local);for(const capacity of device.capacities||[])for(const color of capacity.colors||[]){color.image=local(color.image);color.gallery=(color.gallery||[]).map(local);}}
for(const device of catalogue.devices||[]){device.imageUrl=local(device.imageUrl);images[device.id]=local(images[device.id]);}
await Promise.all([fs.writeFile(variantPath,JSON.stringify(variants,null,2)+"\n"),fs.writeFile(cataloguePath,JSON.stringify(catalogue,null,2)+"\n"),fs.writeFile(imagePath,JSON.stringify(images,null,2)+"\n")]);
console.log({replacements:Object.keys(replacements).length});

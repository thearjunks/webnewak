import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const root=process.cwd(),dataPath=path.join(root,"data","ai","qitaf-partners.json"),output=path.join(root,"public","qitaf-partners");
const data=JSON.parse(await fs.readFile(dataPath,"utf8"));
await fs.mkdir(output,{recursive:true});
const urls=[...new Set(Object.values(data.categories).flatMap(groups=>Object.values(groups).flatMap(items=>items.map(item=>item.image).filter(value=>/^https?:/.test(value)))))];
const local=new Map();let failed=0;
for(const url of urls){
 try{
  const response=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0"},signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error(String(response.status));
  const type=response.headers.get("content-type")||"",extension=type.includes("svg")?".svg":type.includes("png")?".png":type.includes("jpeg")?".jpg":type.includes("webp")?".webp":path.extname(new URL(url).pathname)||".img";
  if(!type.startsWith("image/"))throw new Error(type||"not an image");
  const name=crypto.createHash("sha1").update(url).digest("hex").slice(0,16)+extension;
  await fs.writeFile(path.join(output,name),Buffer.from(await response.arrayBuffer()));local.set(url,`/qitaf-partners/${name}`);
 }catch(error){failed++;console.error("Failed",url,error.message);}
}
for(const groups of Object.values(data.categories))for(const items of Object.values(groups))for(const item of items)if(local.has(item.image)){item.sourceImage=item.image;item.image=local.get(item.image);}
await fs.writeFile(dataPath,JSON.stringify(data,null,2)+"\n");
console.log(JSON.stringify({unique:urls.length,localized:local.size,failed}));

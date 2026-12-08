import fs from "node:fs/promises";
import path from "node:path";
const root=path.resolve("reference");
const source=path.join(root,"pages"),target=path.join(root,"quarantined-overlap");
await fs.mkdir(target,{recursive:true});
let count=0;
for(const file of await fs.readdir(source)){
 const from=path.resolve(source,file),to=path.resolve(target,file);
 if(!from.startsWith(source+path.sep)||!to.startsWith(target+path.sep))throw Error("Invalid capture path");
 const data=JSON.parse(await fs.readFile(from,"utf8"));
 const lang=file.startsWith("ar--")?"ar":"en";
 if(data.source||(data.lang&&data.lang!==lang)){
  await fs.rename(from,to);count++;
 }
}
console.log({quarantined:count,retained:(await fs.readdir(source)).length});

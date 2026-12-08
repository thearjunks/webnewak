import fs from "node:fs/promises";
import {parseSource,walk,isPlan} from "./plan-data.mjs";
const shapes=new Map();
for(const file of await fs.readdir("reference/source")){
 const html=await fs.readFile("reference/source/"+file,"utf8");
 for(const {value}of parseSource(html))walk(value,(v,path)=>{
  if(Array.isArray(v)||isPlan(v))return;
  const keys=Object.keys(v);
  if(!keys.some(k=>/price|amount|fee|tariff/i.test(k))||!keys.some(k=>/title|name|label/i.test(k)))return;
  const key=keys.sort().join("|");
  if(!shapes.has(key))shapes.set(key,{count:0,file,path,sample:v});
  shapes.get(key).count++;
 });
}
await fs.writeFile("reference/plans/unclassified-shapes.json",JSON.stringify([...shapes.values()],null,2));
console.log([...shapes.values()].map(x=>({count:x.count,file:x.file,path:x.path,sample:JSON.stringify(x.sample).slice(0,1800)})));

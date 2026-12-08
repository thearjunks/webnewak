import fs from "node:fs/promises";
import {parseSource,walk} from "./plan-data.mjs";
import {exclusionReason} from "./scope.mjs";
const pages=[];
for(const file of await fs.readdir("reference/source")){
 const path="/"+file.replace(/\.html$/,"").replaceAll("--","/");
 if(exclusionReason("https://www.stc.com.kw"+path))continue;
 const html=await fs.readFile("reference/source/"+file,"utf8"),fragments=new Set();
 // Server-rendered HTML also contains RSC text chunks that are not JSON records.
 if(/class=["'][^"']*\b(?:padd-uniq-card|plan-card|pricing-card|package-card|roaming-card)\b/i.test(html))fragments.add(html);
 for(const {value}of parseSource(html))walk(value,v=>{
  for(const x of Object.values(v))if(typeof x==="string"&&/<(?:div|section|table|article)[\s>]/i.test(x)&&/\bKD\b|KWD|د\.?\s*ك|دينار/i.test(x))fragments.add(x);
 });
 if(fragments.size)pages.push({path,fragments:[...fragments]});
}
await fs.writeFile("reference/plans/html-fragments.json",JSON.stringify(pages));
console.log({pages:pages.length,fragments:pages.reduce((n,p)=>n+p.fragments.length,0)});

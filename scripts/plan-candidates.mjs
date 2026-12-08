import fs from "node:fs/promises";
import {exclusionReason} from "./scope.mjs";
const pages=[];
for(const file of await fs.readdir("reference/source")){
 const html=await fs.readFile("reference/source/"+file,"utf8");
 const path="/"+file.replace(/\.html$/,"").replaceAll("--","/");
 if(exclusionReason("https://www.stc.com.kw"+path))continue;
 const title=html.match(/<title[^>]*>(.*?)<\/title>/s)?.[1]||"";
 if(/404|Page Not Found|Access Denied/i.test(title))continue;
 const types=[...new Set([...html.matchAll(/(?:\\?"type\\?"\s*:\s*\\?")([^"\\]+)/g)].map(m=>m[1]).filter(t=>/plan|bundle|roaming|offer|pricing|tariff/i.test(t)))];
 const named=/plan|prepaid|postpaid|roaming|bundle|baity|fiber|internet|foz|zeed|add-on|addon|5g|voice|data-sim|gnl/i.test(path);
 if(types.length||named)pages.push({path,title,types,priority:/\/(prepaid-plans|postpaid-plans|postpaid-internet-plans|youth-postpaid-plans|vip-postpaid-plans|home-internet|roaming-bundles|gnl)/.test(path)?0:1});
}
pages.sort((a,b)=>a.priority-b.priority||a.path.localeCompare(b.path));
await fs.mkdir("reference/plans",{recursive:true});
await fs.writeFile("reference/plans/candidates.json",JSON.stringify(pages,null,2));
console.log({count:pages.length,pages:pages.map(p=>({path:p.path,types:p.types}))});

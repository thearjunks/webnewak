import fs from "node:fs/promises";
import {exclusionReason} from "./scope.mjs";

const xml=await fs.readFile("reference/sitemap.xml","utf8");
const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1].replaceAll("&amp;","&"));
urls.push("https://www.stc.com.kw/en/gnl","https://www.stc.com.kw/ar/gnl");
for(const lang of ["en","ar"]){
 const home=JSON.parse(await fs.readFile(`data/${lang}.json`,"utf8"));
 const walk=value=>{
  if(!value||typeof value!=="object")return;
  for(const [key,v] of Object.entries(value)){
   if(key==="href"&&typeof v==="string")urls.push(new URL(v,"https://www.stc.com.kw").href);
   else if(typeof v==="object")walk(v);
  }
 };
 walk(home.nav);
 for(const html of [home.desktop.header,home.desktop.footer,...home.desktop.sections])
  for(const m of html.matchAll(/href="([^"]+)"/g))try{urls.push(new URL(m[1].replaceAll("&amp;","&"),"https://www.stc.com.kw").href)}catch{}
}
const included=new Map(),excluded=new Map();
for(const value of urls){
 const url=new URL(value);
 if(!/\/(?:en|ar)(?:\/|$)/.test(url.pathname))continue;
 const route=url.pathname.replace(/\/$/,"");
 const reason=exclusionReason(url.href);
 if(reason){excluded.set(route,{path:route,reason});continue;}
 const current=included.get(route)||{path:route,source:"https://www.stc.com.kw"+route,queries:[]};
 if(url.search&&!current.queries.includes(url.search))current.queries.push(url.search);
 included.set(route,current);
}
const captured=JSON.parse(await fs.readFile("data/routes.json","utf8"));
const pages=[...included.values()].map(p=>({...p,status:captured.some(c=>c.path===p.path)?"captured":"pending"}));
await fs.writeFile("reference/route-inventory.json",JSON.stringify({scope:"English and Arabic public site, excluding news and disclosure details",pages,excluded:[...excluded.values()]},null,2));
console.log({included:pages.length,captured:pages.filter(p=>p.status==="captured").length,pending:pages.filter(p=>p.status==="pending").length,excluded:excluded.size});

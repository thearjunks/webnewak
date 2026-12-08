import fs from "node:fs/promises";
import path from "node:path";

const root=process.cwd(),cataloguePath=path.join(root,"data","catalogue","plans.json"),catalogue=JSON.parse(await fs.readFile(cataloguePath,"utf8"));
const routePath=path.join(root,"data","routes.json"),routes=JSON.parse(await fs.readFile(routePath,"utf8"));
const slugs=["roaming-bundles-global","roaming-bundles-turkey"];
const fixTabs=(html,lang)=>{let index=0;return html.replace(/<a\b[^>]*class="tab-link"[^>]*>[\s\S]*?<\/a>/gi,tag=>{
 const slug=["roaming-bundles","roaming-bundles-global","roaming-bundles-turkey"][index++%3];
 const label=lang==="ar"?["دول الخليج","حول العالم","تركيا"][(index-1)%3]:["GCC","Global","Turkey"][(index-1)%3];
 const linked=tag.replace(/^<a\b([^>]*)>/i,(_,attrs)=>`<a${attrs.replace(/\s+href="[^"]*"/gi,"")} href="/${lang}/${slug}">`);
 return linked.replace(/(<span\b[^>]*>)[\s\S]*?(<\/span>)/i,`$1${label}$2`);
});};
const localByUrl=new Map();
for(const plan of catalogue.plans){
 const source=(plan.sources||[]).find(item=>/^https:\/\/www\.stc\.com\.kw\/(?:en|ar)\/roaming-bundles/.test(item.url));
 if(!source)continue;
 for(const key of ["webIconUrl","mobileIconUrl"]){
  const value=plan.raw?.[key];if(!value||value.startsWith("/"))continue;
  const url=new URL(value),local=`/media/cws${url.pathname}`;localByUrl.set(value,local);plan.raw[key]=local;
  const destination=path.join(root,"public",local);
  try{await fs.access(destination);}catch{const response=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw new Error(`${url}: ${response.status}`);await fs.mkdir(path.dirname(destination),{recursive:true});await fs.writeFile(destination,Buffer.from(await response.arrayBuffer()));}
 }
}
await fs.writeFile(cataloguePath,JSON.stringify(catalogue,null,2));
for(const lang of ["en","ar"])for(const slug of slugs){
 const route=`/${lang}/${slug}`,title=slug.endsWith("turkey")?(lang==="ar"?"باقات التجوال في تركيا":"Turkey roaming bundles"):(lang==="ar"?"باقات التجوال حول العالم":"Global roaming bundles");
 if(!routes.some(item=>item.path===route))routes.push({path:route,title});
 const base=JSON.parse(await fs.readFile(path.join(root,"data",`${lang}--roaming-bundles.json`),"utf8"));
 const capture=JSON.parse(await fs.readFile(path.join(root,"reference","roaming-20261025",`${lang}--${slug}.json`),"utf8"));
 let html=capture.mainHtml.replace(/^<main[^>]*>/i,"").replace(/<\/main>$/i,"").replace(/<head[\s\S]*?<\/head>/gi,"").replace(/<script\b[\s\S]*?<\/script>/gi,"").replace(/<noscript\b[\s\S]*?<\/noscript>/gi,"");
 html=fixTabs(html.replaceAll("https://cws.stc.com.kw/","/media/cws/").replaceAll("https://www.stc.com.kw/cdn/","/cdn/").replace(new RegExp(`https://www\\.stc\\.com\\.kw/${lang}/`,`g`),`/${lang}/`),lang);
 await fs.writeFile(path.join(root,"data",`${lang}--${slug}.json`),JSON.stringify({...base,title,sections:[html]},null,2));
}
for(const lang of ["en","ar"]){
 const file=path.join(root,"data",`${lang}--roaming-bundles.json`),data=JSON.parse(await fs.readFile(file,"utf8"));
 data.sections=(data.sections||[]).map(html=>fixTabs(html,lang));
 await fs.writeFile(file,JSON.stringify(data,null,2));
}
routes.sort((a,b)=>a.path.localeCompare(b.path));await fs.writeFile(routePath,JSON.stringify(routes));
console.log(JSON.stringify({routes:routes.length,localizedImages:localByUrl.size},null,2));

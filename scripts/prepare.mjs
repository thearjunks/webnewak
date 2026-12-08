import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import {exclusionReason} from "./scope.mjs";

const root=process.cwd(),assetMap=new Map(),allRoutes=new Set(["/en","/ar"]);
const pageFiles=(await fs.readdir("reference/pages").catch(()=>[])).filter(file=>file.endsWith(".json")&&!exclusionReason("/"+file.replace(".json","").replaceAll("--","/")));
for(const file of pageFiles)allRoutes.add("/"+file.replace(".json","").replaceAll("--","/"));
await fs.mkdir("data",{recursive:true});
await fs.mkdir("public/styles",{recursive:true});
function asset(raw,base="https://www.stc.com.kw/"){
 let u;
 try{u=new URL(raw.replaceAll("&amp;","&"),base);}catch{return raw;}
 if(/^\/STCForward\.woff2?$/.test(u.pathname))return "/fonts/STCForward_Regular-s.2jbco29n2ovmj.woff2";
 if(!["www.stc.com.kw","cws.stc.com.kw"].includes(u.hostname)||!/\.(avif|webp|png|jpe?g|gif|svg|ico|woff2?|ttf|otf|mp4|html?|css)$/i.test(u.pathname))return raw;
 const local=/\.(woff2?|ttf|otf)$/i.test(u.pathname)?"/fonts/"+path.basename(u.pathname):u.hostname==="www.stc.com.kw"?u.pathname:"/media/cws"+u.pathname;
 assetMap.set(u.href,local);return local;
}
function cleanHtml(html,document=false,base="https://www.stc.com.kw/"){
 return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"")
 .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi,m=>document?m:"")
 .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi,"")
 .replace(/\snonce="[^"]*"/g,"")
 .replace(/\son\w+="[^"]*"/gi,"")
 .replace(/\b(src|srcset)="([^"]+)"/g,(m,k,v)=>`${k}="${v.split(",").map(x=>{const [u,...tail]=x.trim().split(/\s+/);return [asset(u,base),...tail].join(" ");}).join(",")}"`)
 .replace(/url\((['"]?)([^)'"]+)\1\)/g,(m,q,u)=>`url(${q}${asset(u,base)}${q})`)
 .replace(/href="([^"]+)"/g,(m,value)=>{
  const v=value.replaceAll("&amp;","&");if(/^(tel:|mailto:|#)/.test(v))return m;
  if(/\.(?:css|woff2?|ttf|otf)(?:\?|$)/i.test(v))return `href="${asset(v,base)}"`;
  try{
   const u=new URL(v,base),p=u.pathname.replace(/\/$/,"");
   if(u.hostname==="www.stc.com.kw"){
    if(allRoutes.has(p))return `href="${p}${u.search}${u.hash}"`;
    const lang=p.split("/").find(part=>part==="en"||part==="ar")||(/\/ar(?:\/|$)/.test(new URL(base).pathname)?"ar":"en");
    if(/\/iphone-duo$/.test(p))return `href="/${lang}/product/SMARTPHONE/iphone-duo"`;
    if(/\/iphone-18-series$/.test(p))return `href="/${lang}/product/SMARTPHONE/iphone-18-pro"`;
    if(/\/voucher$/.test(p))return `href="/${lang}/voucher"`;
    if(/\/product\//.test(p))return `href="/${lang}/e-store"`;
    if(/\/estore\/cart$/.test(p))return `href="/${lang}/e-store"`;
    if(/^\/business\//.test(p))return `href="/${lang}"`;
    return `href="/${lang}"`;
   }
   if(value.startsWith("/"))return `href="${u.href}" data-official-link="true" target="_blank" rel="noopener noreferrer"`;
  }catch{}
  return m;
 })
 .replace(/loading="lazy"/g,'loading="eager"');
}
function records(scripts){
 let text="";
 for(const s of scripts||[])try{const a=JSON.parse(s.slice(19,-1));if(a[0]===1)text+=a[1]}catch{}
 const out={};for(const line of text.split("\n")){const i=line.indexOf(":");try{out[line.slice(0,i)]=JSON.parse(line.slice(i+1))}catch{}}
 return out;
}
function find(obj,predicate){
 if(!obj||typeof obj!=="object")return;
 if(predicate(obj))return obj;
 for(const v of Object.values(obj)){const result=find(v,predicate);if(result)return result;}
}
function rewriteObject(obj){
 if(typeof obj==="string")return /^(https?:\/\/|\/)/.test(obj)?asset(obj):obj;
 if(Array.isArray(obj))return obj.map(rewriteObject);
 if(obj&&typeof obj==="object")return Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,rewriteObject(v)]));
 return obj;
}
async function pack(c){
 const cssPaths=[];
 for(const sheet of c.css||[]){
  const css=(sheet.text||"").replace(/url\((['"]?)([^)'"]+)\1\)/g,(m,q,u)=>`url("${asset(u,sheet.href||"https://www.stc.com.kw/")}")`);
  if(!css)continue;
  const name=crypto.createHash("sha256").update(css).digest("hex").slice(0,16)+".css";
  await fs.writeFile("public/styles/"+name,css);cssPaths.push("/styles/"+name);
 }
 const actionLinks=[];
 function links(value){
  if(!value||typeof value!=="object")return;
  if(typeof value.href==="string"&&typeof (value.text||value.title||value.label)==="string")
   actionLinks.push({text:value.text||value.title||value.label,href:value.href});
  for(const v of Object.values(value))if(v&&typeof v==="object")links(v);
 }
 links(records(c.scripts));
 const gnl=c.gnl?{start:cleanHtml(c.gnl.start),screens:Object.fromEntries(Object.entries(c.gnl.screens).map(([key,value])=>[key,{html:cleanHtml(value.html),variants:value.variants.map(html=>cleanHtml(html))}]))}:null;
 return {title:c.title,lang:c.lang,dir:c.dir,htmlClass:c.htmlClass,header:cleanHtml(c.header||""),footer:cleanHtml(c.footer||""),mainClass:c.mainClass,wrapperClass:c.wrapperClass,sections:c.sections.map(html=>cleanHtml(html)).filter(Boolean),cssPaths,actionLinks,gnl,legacyNav:c.legacyNav};
}
const routeIndex=[];
for(const lang of ["en","ar"]){
 const d=JSON.parse(await fs.readFile(`reference/${lang}/desktop.json`,"utf8"));
 const m=JSON.parse(await fs.readFile(`reference/${lang}/mobile.json`,"utf8"));
 const r=records(d.scripts);
 const nav=find(r,x=>Array.isArray(x.mainNav)&&x.topNav);
 const offers=find(r,x=>x.type==="StcOfferCarousal"&&Array.isArray(x.items));
 const vouchers=find(r,x=>x.type==="StcVoucherTabCarousal"&&Array.isArray(x.items));
 const tabs=JSON.parse(await fs.readFile(`reference/${lang}/tabs.json`,"utf8"));
 const voucherData={tabs:vouchers.tabs,items:vouchers.items.map(v=>({title:v.title,category:v.category,cardImage:v.cardImage,brandId:v.region?.regions?.[0]?.brandId}))};
 const floating=await fs.readFile(`reference/${lang}/widget.html`,"utf8").catch(()=>"");
 const p={desktop:await pack(d),mobile:await pack(m),floating:cleanHtml(floating),nav:rewriteObject(nav),offers:rewriteObject(offers?.items||[]),vouchers:rewriteObject(voucherData),deviceTabs:tabs[0].slice(0,5).map(x=>({title:x.title,html:cleanHtml(x.html)}))};
 await fs.writeFile(`data/${lang}.json`,JSON.stringify(p));
 routeIndex.push({path:`/${lang}`,title:d.title});
}
for(const file of pageFiles){
 const c=JSON.parse(await fs.readFile("reference/pages/"+file,"utf8"));
 await fs.writeFile("data/"+file,JSON.stringify(await pack(c)));
 routeIndex.push({path:"/"+file.replace(".json","").replaceAll("--","/"),title:c.title});
}
await fs.writeFile("data/routes.json",JSON.stringify(routeIndex));
await fs.writeFile("reference/assets.json",JSON.stringify([...assetMap].map(([url,local])=>({url,local})),null,2));
console.log({routes:routeIndex.length,assets:assetMap.size});
const failures=[];
let n=0;
await Promise.all(Array.from({length:8},async()=>{
 for(;;){
  const item=[...assetMap][n++];if(!item)return;
  const [url,local]=item,dest=path.join(root,"public",local);
  try{await fs.access(dest);continue;}catch{}
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(30000)});
   const html=/\.html?$/i.test(new URL(url).pathname),css=/\.css$/i.test(new URL(url).pathname);
   if(!r.ok||(!html&&r.headers.get("content-type")?.includes("text/html")))throw new Error(`${r.status} ${r.headers.get("content-type")}`);
   let bytes=Buffer.from(await r.arrayBuffer());
   if(html)bytes=Buffer.from(cleanHtml(bytes.toString("utf8"),true,url));
   if(css)bytes=Buffer.from(bytes.toString("utf8").replace(/url\((['"]?)([^)'"]+)\1\)/g,(m,q,u)=>`url("${asset(u,url)}")`));
   await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes);
  }catch(e){failures.push({url,local,error:e.message});}
 }
}));
await fs.writeFile("reference/asset-failures.json",JSON.stringify(failures,null,2));
console.log({downloaded:assetMap.size-failures.length,failed:failures.length});

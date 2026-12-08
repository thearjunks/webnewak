import fs from "node:fs/promises";

const ORIGIN="https://www.stc.com.kw",MAX_PAGES=2500,CONCURRENCY=8;
const routes=JSON.parse(await fs.readFile("data/routes.json","utf8"));
const captured=new Set(routes.map(item=>item.path.replace(/\/$/,"")||"/"));
const seeds=["/en","/ar",...captured].map(path=>new URL(path,ORIGIN).href);
const queue=[],queued=new Set(),pages=new Map(),deepLinks=new Map(),external=new Map();
const asset=/\.(?:avif|bmp|css|csv|docx?|eot|gif|ico|jpe?g|js|json|map|mp3|mp4|pdf|png|pptx?|svg|ttf|txt|webm|webp|woff2?|xlsx?|xml|zip)$/i;
const decode=value=>String(value||"").replaceAll("&amp;","&").replaceAll("\\u0026","&").replaceAll("\\/","/");
const clean=url=>{url.hash="";if(url.pathname.length>1)url.pathname=url.pathname.replace(/\/+$/g,"");return url;};
function internal(url){return /^(?:www\.)?stc\.com\.kw$/i.test(url.hostname)&&(/^\/(?:en|ar)(?:\/|$)/.test(url.pathname)||/^\/business\/(?:en|ar)(?:\/|$)/.test(url.pathname));}
function enqueue(href,from="seed",depth=0){
 let url;try{url=new URL(decode(href),ORIGIN);}catch{return;}
 if(!/^https?:$/.test(url.protocol)||asset.test(url.pathname))return;
 if(!internal(url)){if(url.hostname&&url.hostname!=="www.stc.com.kw")external.set(url.href.split("#")[0],{url:url.href.split("#")[0],foundOn:from});return;}
 const hash=url.hash,query=url.search,baseUrl=new URL(url.href);baseUrl.search="";baseUrl.hash="";const base=clean(baseUrl).href,key=`${base}${query}${hash}`;
 if(query||hash)deepLinks.set(key,{url:key,baseUrl:base,query,anchor:decodeURIComponent(hash.replace(/^#/,"")),foundOn:from});
 if(!queued.has(base)&&depth<=8&&queued.size<MAX_PAGES){queued.add(base);queue.push({url:base,from,depth});}
}
for(const seed of seeds)enqueue(seed,"project route",0);

function linksFrom(html){
 const values=[];
 for(const pattern of [/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi,/"href"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/gi])for(const match of html.matchAll(pattern))values.push(decode(match[1]));
 return values;
}
function titleOf(html){return decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim());}
async function inspect(item){
 const started=Date.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
 try{
  const response=await fetch(item.url,{redirect:"follow",headers:{"user-agent":"Mozilla/5.0 (compatible; stc-local-link-audit/1.0)",accept:"text/html,application/xhtml+xml"},signal:controller.signal});
  const type=response.headers.get("content-type")||"",html=type.includes("text/html")?await response.text():"";
  const finalUrl=clean(new URL(response.url)).href,record={url:item.url,finalUrl,status:response.status,ok:response.ok,title:titleOf(html),language:/\/ar(?:\/|$)/.test(new URL(finalUrl).pathname)?"Arabic":"English",captured:captureFor(item.url),foundOn:item.from,responseMs:Date.now()-started};
  pages.set(item.url,record);
  if(html)for(const href of linksFrom(html))enqueue(href,finalUrl,item.depth+1);
 }catch(error){pages.set(item.url,{url:item.url,finalUrl:"",status:0,ok:false,title:"",language:/\/ar(?:\/|$)/.test(new URL(item.url).pathname)?"Arabic":"English",captured:captureFor(item.url),foundOn:item.from,responseMs:Date.now()-started,error:error.name==="AbortError"?"Timeout":error.message});}
 finally{clearTimeout(timer);}
}
function captureFor(href){const url=new URL(href),path=url.pathname.replace(/\/$/,"")||"/";return captured.has(path)?"Yes":"No";}

let cursor=0;
async function worker(){while(cursor<queue.length&&pages.size<MAX_PAGES){const item=queue[cursor++];await inspect(item);}}
await Promise.all(Array.from({length:CONCURRENCY},worker));
for(let round=0;round<2;round++){
 const failed=[...pages.values()].filter(item=>item.status===0).map(item=>({url:item.url,from:item.foundOn,depth:0}));
 if(!failed.length)break;
 for(let index=0;index<failed.length;index+=CONCURRENCY)await Promise.all(failed.slice(index,index+CONCURRENCY).map(inspect));
}

// Validate discovered deep-link bases and external destinations without multiplying requests.
for(const item of deepLinks.values())item.baseStatus=pages.get(item.baseUrl)?.status||0;
const output={generatedAt:new Date().toISOString(),method:"Live navigation crawl from English and Arabic home pages plus captured project routes; sitemap not used.",projectPath:process.cwd(),summary:{internalPages:pages.size,livePages:[...pages.values()].filter(item=>item.ok).length,brokenPages:[...pages.values()].filter(item=>!item.ok).length,deepLinks:deepLinks.size,externalLinks:external.size,capturedRoutes:captured.size},pages:[...pages.values()].sort((a,b)=>a.url.localeCompare(b.url)),deepLinks:[...deepLinks.values()].sort((a,b)=>a.url.localeCompare(b.url)),external:[...external.values()].sort((a,b)=>a.url.localeCompare(b.url))};
await fs.mkdir("reference",{recursive:true});
await fs.writeFile("reference/live-link-inventory.json",JSON.stringify(output,null,2));
console.log(JSON.stringify(output.summary));

import fs from "node:fs/promises";
import path from "node:path";
import {normalizeQuery} from "./ai-intention.js";

let snapshot;
let checkedAt=0;
const STOP=new Set("a an and are can do does find for from how i in is link me my of on or page please see show stc tell the to what where which with you your about need want".split(" "));
const words=value=>[...new Set(normalizeQuery(value).split(/\s+/).filter(word=>word.length>1&&!STOP.has(word)))];
const chunks=text=>{const result=[];for(let start=0;start<text.length&&result.length<32;start+=3000)result.push(text.slice(start,start+3400));return result;};
async function load(){
 const file=path.join(process.cwd(),"data","catalogue","pages.json");
 const stat=await fs.stat(file);
 if(snapshot?.mtime===stat.mtimeMs)return snapshot.rows;
 const [pages,routes]=await Promise.all([fs.readFile(file,"utf8").then(JSON.parse),fs.readFile(path.join(process.cwd(),"data","routes.json"),"utf8").then(JSON.parse)]);
 const local=new Set(routes.map(route=>route.path)),rows=[];
 for(const page of pages){
  if(!/^\/(?:en|ar)\//.test(page.path)||/\/(?:sitemap|product\/|e-store\/)/i.test(page.path)||local.has(page.path))continue;
  const raw=page.allPageText||page.pageText||page.additionalPageText||"";
  const clean=String(raw).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi," ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
  if(clean.length<80)continue;
  for(const [index,text] of chunks(clean).entries())rows.push({id:`captured:${page.path}:${index}`,title:page.title||page.path,url:`https://www.stc.com.kw${page.path}`,category:"Website page",kind:"page",excerpt:text,details:{sourceType:"captured-page",localPage:false},search:normalizeQuery(`${page.title||""} ${text}`)});
 }
 snapshot={mtime:stat.mtimeMs,rows};return rows;
}
export async function searchHumanPages(query,lang="en",limit=5){
 if(Date.now()-checkedAt>60000){checkedAt=Date.now();try{await load();}catch(error){checkedAt=0;throw error;}}
 const terms=words(query);if(!terms.length)return [];
 const rows=snapshot?.rows||[];const selected=[];const count=new Map();
 for(const row of rows){if(!row.id.startsWith(`captured:/${lang}/`))continue;
  const title=normalizeQuery(row.title),matches=terms.filter(word=>row.search.includes(word));
  const titleMatches=matches.filter(word=>title.includes(word));
  if(matches.length<Math.max(1,Math.ceil(terms.length*.7))||(!titleMatches.length&&!row.search.includes(normalizeQuery(query))))continue;
  selected.push({row,score:matches.length*8+titleMatches.length*16+(row.search.includes(normalizeQuery(query))?20:0)});
 }
 selected.sort((a,b)=>b.score-a.score);
 return selected.filter(({row})=>{const page=row.url,n=count.get(page)||0;count.set(page,n+1);return n<2;}).slice(0,limit).map(({row})=>{const {search,...source}=row;return source;});
}
export async function humanPageCoverage(){
 const file=path.join(process.cwd(),"data","catalogue","pages.json"),pages=JSON.parse(await fs.readFile(file,"utf8")),routes=JSON.parse(await fs.readFile(path.join(process.cwd(),"data","routes.json"),"utf8"));
 const local=new Set(routes.map(route=>route.path));
 const content=pages.filter(page=>String(page.allPageText||page.pageText||page.additionalPageText||"").trim().length>=80);
 return {uniquePagePaths:new Set([...local,...pages.map(page=>page.path)]).size,capturedPages:pages.length,localRoutes:routes.length,capturedWithSearchableText:content.length,capturedWithoutSearchableText:pages.length-content.length,additionalSearchablePages:content.filter(page=>!local.has(page.path)).length,missingContentPaths:pages.filter(page=>!String(page.allPageText||page.pageText||page.additionalPageText||"").trim()).map(page=>page.path)};
}
export async function humanPageDocuments(){
 await load();
 return snapshot.rows.map(({search,...source})=>source);
}

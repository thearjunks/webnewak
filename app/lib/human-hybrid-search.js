import fs from "node:fs";
import path from "node:path";
import {DatabaseSync} from "node:sqlite";
import {normalizeQuery} from "./ai-intention.js";

const DB=path.join(process.cwd(),"data","ai","human-knowledge.sqlite");
const MODEL="text-embedding-3-small";
const stop=new Set("a an and are can do does for from how i in is me my of on or please show stc tell the to what where which with you your".split(" "));
let database;
const vectorRows=new WeakMap();
const terms=value=>[...new Set(normalizeQuery(value).split(/\s+/).filter(word=>word.length>1&&!stop.has(word)))];
const cosine=(a,b)=>{let dot=0,aa=0,bb=0;for(let i=0;i<a.length;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}return dot/(Math.sqrt(aa*bb)||1);};
export function openHybridDatabase(file=DB){
 if(database&&file===DB)return database;
 if(!fs.existsSync(/*turbopackIgnore: true*/ file))return null;
 const db=new DatabaseSync(file,{readOnly:true});
 if(file===DB)database=db;
 return db;
}
function localVector(value){
 const vector=new Float32Array(256),words=terms(value);
 const add=(token,weight)=>{let hash=2166136261;for(const char of token)hash=Math.imul(hash^char.charCodeAt(0),16777619);vector[(hash>>>0)%256]+=weight;};
 words.forEach(word=>{add(`w:${word}`,2);for(let i=0;i<word.length-2;i++)add(`c:${word.slice(i,i+3)}`,0.35);});
 return [...vector];
}
export async function embedText(input,key=process.env.OPENAI_API_KEY){
 if(process.env.HUMAN_EMBEDDING_PROVIDER!=="openai")return (Array.isArray(input)?input:[input]).map(localVector);
 if(!key)throw new Error("OPENAI_API_KEY is needed for model embeddings.");
 const response=await fetch("https://api.openai.com/v1/embeddings",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({model:MODEL,dimensions:256,input}),signal:AbortSignal.timeout(20000)});
 if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(`Embedding service returned ${response.status}: ${String(error.error?.message||"unknown error").slice(0,180)}`);}
 return (await response.json()).data.map(row=>row.embedding);
}
export async function searchHybridKnowledge(query,lang="en",limit=6,{db=openHybridDatabase(),embed=embedText}={}){
 if(!db||!terms(query).length)return [];
 const search=terms(query).map(word=>`"${word.replaceAll('"','')}"`).join(" OR ");
 const wanted=terms(query);
 const keyword=db.prepare("SELECT d.*, bm25(documents_fts, 7, 1) AS score FROM documents_fts JOIN documents d ON d.id=documents_fts.id WHERE documents_fts MATCH ? AND d.lang=? ORDER BY score LIMIT 40").all(search,lang).filter(row=>{
  const haystack=` ${normalizeQuery(`${row.title} ${row.excerpt}`)} `;
  return wanted.filter(word=>haystack.includes(` ${word} `)).length>=Math.max(1,Math.ceil(wanted.length*.6));
 }).slice(0,24);
 let semantic=[];
 try{
  const [queryVector]=await embed(query);
  if(queryVector){
   if(!vectorRows.has(db))vectorRows.set(db,db.prepare("SELECT id,lang,title,embedding FROM documents WHERE embedding IS NOT NULL").all().map(row=>({...row,vector:new Float32Array(row.embedding.buffer,row.embedding.byteOffset,row.embedding.byteLength/4)})));
   semantic=vectorRows.get(db).filter(row=>row.lang===lang&&row.vector.length===queryVector.length).map(row=>({id:row.id,score:cosine(queryVector,row.vector),title:normalizeQuery(row.title)})).filter(row=>row.score>.5&&(wanted.some(word=>row.title.includes(word))||row.score>.78)).sort((a,b)=>b.score-a.score).slice(0,24);
  }
 }catch{ /* Keyword retrieval remains available when embeddings are offline. */ }
 const ranks=new Map();
 keyword.forEach((row,index)=>ranks.set(row.id,(ranks.get(row.id)||0)+1/(60+index)));
 semantic.forEach((row,index)=>ranks.set(row.id,(ranks.get(row.id)||0)+1/(60+index)));
 const byId=new Map(keyword.map(row=>[row.id,row]));
 const get=db.prepare("SELECT * FROM documents WHERE id=?");
 return [...ranks].sort((a,b)=>b[1]-a[1]).slice(0,limit).map(([id])=>{
  const row=byId.get(id)||get.get(id);
  return {id:row.id,title:row.title,url:row.url,kind:row.kind,category:row.category,excerpt:row.excerpt,details:JSON.parse(row.details||"{}")};
 });
}

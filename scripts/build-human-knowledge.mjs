import fs from "node:fs/promises";
import path from "node:path";
import {DatabaseSync} from "node:sqlite";
import {publicCatalogueSources} from "../app/lib/ai-knowledge.js";
import {humanPageDocuments} from "../app/lib/human-page-search.js";
import {embedText} from "../app/lib/human-hybrid-search.js";

const project=process.cwd(),target=path.join(project,"data","ai","human-knowledge.sqlite"),temporary=target+".building";
const env=await fs.readFile(path.join(project,".env.local"),"utf8").catch(()=>"");
const key=process.env.OPENAI_API_KEY||env.match(/^OPENAI_API_KEY=(.*)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g,"");
if(process.env.HUMAN_EMBEDDING_PROVIDER==="openai"&&!key)throw new Error("OPENAI_API_KEY is needed for model embeddings.");
const catalogue=(await Promise.all(["en","ar"].map(publicCatalogueSources))).flat();
const captured=await humanPageDocuments();
const records=[...new Map([...catalogue,...captured].filter(row=>row.id&&/^\/(en|ar)\//.test(row.url)||row.url?.startsWith("https://www.stc.com.kw/")).filter(row=>!/\/sitemap(?:[?#]|$)/i.test(row.url)).map(row=>[row.id,row])).values()];
// validation: a record needs a title or text and a source URL before it is published to the index
const rejected=records.filter(row=>!row.url||!(String(row.title||"").trim()||String(row.excerpt||"").trim()));
for(const row of rejected)records.splice(records.indexOf(row),1);
// change detection against the index being replaced (content version history)
const fingerprint=row=>JSON.stringify([row.title||"",row.url||"",row.excerpt||"",typeof row.details==="string"?row.details:JSON.stringify(row.details||{})]);
let previous=new Map();
try{const old=new DatabaseSync(target,{readOnly:true});previous=new Map(old.prepare("SELECT id,title,url,excerpt,details FROM documents").all().map(row=>[row.id,fingerprint(row)]));old.close();}catch{}
const current=new Map(records.map(row=>[row.id,fingerprint(row)]));
const changes={added:[...current.keys()].filter(id=>!previous.has(id)).length,changed:[...current].filter(([id,f])=>previous.has(id)&&previous.get(id)!==f).length,removed:[...previous.keys()].filter(id=>!current.has(id)).length,rejected:rejected.length,
 sample:{added:[...current.keys()].filter(id=>!previous.has(id)).slice(0,20),changed:[...current].filter(([id,f])=>previous.has(id)&&previous.get(id)!==f).map(([id])=>id).slice(0,20),removed:[...previous.keys()].filter(id=>!current.has(id)).slice(0,20)}};
await fs.rm(temporary,{force:true});
const db=new DatabaseSync(temporary);
db.exec("CREATE TABLE documents (id TEXT PRIMARY KEY, lang TEXT NOT NULL, title TEXT, url TEXT, kind TEXT, category TEXT, excerpt TEXT, details TEXT, embedding BLOB); CREATE VIRTUAL TABLE documents_fts USING fts5(id UNINDEXED, title, body, tokenize='unicode61'); CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT)");
const insert=db.prepare("INSERT INTO documents VALUES (?,?,?,?,?,?,?,?,?)"),fts=db.prepare("INSERT INTO documents_fts (id,title,body) VALUES (?,?,?)");
let count=0;
try{
 for(let start=0;start<records.length;start+=40){
  const batch=records.slice(start,start+40),inputs=batch.map(row=>`${row.title||""}\n${row.category||""}\n${row.excerpt||""}`.slice(0,5000));
  const vectors=await embedText(inputs,key);
  if(vectors?.length!==batch.length)throw new Error(`Embedding count mismatch at ${start}`);
  db.exec("BEGIN");
  try{for(let i=0;i<batch.length;i++){
   const row=batch[i],lang=new URL(row.url,"https://www.stc.com.kw").pathname.split("/")[1],vector=Buffer.from(Float32Array.from(vectors[i]).buffer);
   insert.run(row.id,lang,row.title||"",row.url,row.kind||"page",row.category||"",row.excerpt||"",JSON.stringify(row.details||{}),vector);
   fts.run(row.id,row.title||"",inputs[i]);count++;
  }db.exec("COMMIT");}catch(error){db.exec("ROLLBACK");throw error;}
  console.log(`Indexed ${count}/${records.length}`);
 }
 db.prepare("INSERT INTO metadata VALUES (?,?)").run("builtAt",new Date().toISOString());
 db.prepare("INSERT INTO metadata VALUES (?,?)").run("model",process.env.HUMAN_EMBEDDING_PROVIDER==="openai"?"text-embedding-3-small:256":"local-word-trigram:256");
 db.prepare("INSERT INTO metadata VALUES (?,?)").run("documents",String(count));
 db.prepare("INSERT INTO metadata VALUES (?,?)").run("changes",JSON.stringify(changes));
}catch(error){db.close();await fs.rm(temporary,{force:true});throw error;}
db.close();
await fs.rm(target,{force:true});
await fs.rename(temporary,target);
const historyFile=path.join(project,"data","ai","knowledge-sync-history.json");
const history=JSON.parse(await fs.readFile(historyFile,"utf8").catch(()=>"[]"));
history.unshift({builtAt:new Date().toISOString(),documents:count,added:changes.added,changed:changes.changed,removed:changes.removed,rejected:changes.rejected});
await fs.writeFile(historyFile,JSON.stringify(history.slice(0,50),null,1));
console.log(`Hybrid SQL, keyword, and vector index ready: ${count} public records (+${changes.added} new, ${changes.changed} changed, -${changes.removed} removed, ${changes.rejected} rejected)`);

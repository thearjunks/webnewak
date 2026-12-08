import fs from 'node:fs/promises';
import path from 'node:path';
const paths=new Set();
for(const lang of ['en','ar']){
 const data=JSON.parse(await fs.readFile(`data/ai/vouchers-${lang}.json`,'utf8'));
 Object.values(data.banner||{}).forEach(value=>paths.add(value));
 for(const item of data.items)for(const name of ['cardImage','teaserImage'])if(item[name]?.url)paths.add(item[name].url);
}
let downloaded=0;
for(const source of paths){
 const pathname=new URL(source,'https://www.stc.com.kw').pathname,file=path.join('public',pathname);
 try{const bytes=await fs.readFile(file);if(bytes.length>20&&!bytes.toString('utf8',0,100).toLowerCase().includes('<!doctype html'))continue;}catch{}
 const response=await fetch(new URL(source,'https://www.stc.com.kw'),{signal:AbortSignal.timeout(20000)});
 if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))throw new Error(`${source}: ${response.status}`);
 await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,Buffer.from(await response.arrayBuffer()));downloaded++;
}
console.log({assets:paths.size,downloaded});

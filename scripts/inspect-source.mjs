import fs from "node:fs/promises";
const counts={},pages=[];
for(const file of await fs.readdir("reference/source")){
 const html=await fs.readFile("reference/source/"+file,"utf8");
 const m=html.match(/window\.__PRELOADED_STATE__\s*=\s*(.*?)<\/script>/s);
 if(!m)continue;
 try{
  const state=JSON.parse(m[1].replace(/;\s*$/,""));
  const content=Object.values(state.content||{}).flatMap(c=>c.data?.content||[]);
  for(const c of content)counts[c.type]=(counts[c.type]||0)+1;
  pages.push({file,types:content.map(c=>c.type)});
 }catch{}
}
console.log(Object.entries(counts).sort((a,b)=>b[1]-a[1]));
console.log({pages:pages.length,onlyHTML:pages.filter(p=>p.types.length&&p.types.every(t=>t==="StcCwsB2CHTML")).map(p=>p.file)});

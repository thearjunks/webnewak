import fs from "node:fs/promises";
const summaries=[],keyCounts={};
for(const file of await fs.readdir("reference/source")){
 const html=await fs.readFile("reference/source/"+file,"utf8");
 const m=html.match(/window\.__PRELOADED_STATE__\s*=\s*(.*?)<\/script>/s);
 if(!m)continue;
 try{
  const state=JSON.parse(m[1].replace(/;\s*$/,""));
  const hits=[];
  function walk(v,path,depth=0){
   if(!v||typeof v!=="object"||depth>25)return;
   if(!Array.isArray(v)){
    const keys=Object.keys(v),planKeys=keys.filter(k=>/bundleEquipId|planName|monthlyFee|planPrice|bundleName|planId|benefits|benifits/i.test(k));
    if(planKeys.length){hits.push({path,keys,preview:Object.fromEntries(Object.entries(v).filter(([k,v])=>/name|title|price|amount|validity|id$/i.test(k)&&typeof v!=="object"))});for(const k of planKeys)keyCounts[k]=(keyCounts[k]||0)+1;}
   }
   for(const [k,x] of Object.entries(v))if(!/navigation|footer|auth|token/i.test(k))walk(x,path+"."+k,depth+1);
  }
  walk(state,"state");
  if(hits.length)summaries.push({file,hits});
 }catch{}
}
await fs.writeFile("reference/plan-source-shapes.json",JSON.stringify(summaries,null,2));
console.log({pages:summaries.length,keyCounts,samples:summaries.slice(0,3)});

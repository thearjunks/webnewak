import fs from "node:fs/promises";
for(const file of ["en--postpaid-plans.html","en--home-internet-Fiber-plans.html","business--en--postpaid-plans.html","en--roaming-bundles.html"]){
 const html=await fs.readFile("reference/source/"+file,"utf8");
 const records=[];
 const m=html.match(/window\.__PRELOADED_STATE__\s*=\s*(.*?)<\/script>/s);
 if(m)try{records.push(JSON.parse(m[1].replace(/;\s*$/,"")).content)}catch{}
 const stream=[...html.matchAll(/self\.__next_f\.push\((.*?)\)<\/script>/gs)].map(m=>{try{return JSON.parse(m[1])[1]||""}catch{return ""}}).join("");
 for(const line of stream.split("\n"))try{records.push(JSON.parse(line.slice(line.indexOf(":")+1)))}catch{}
 const hits=[];
 function walk(x,path){
  if(!x||typeof x!=="object")return;
  if(x.type&&/plan|bundle|pricing|offer/i.test(x.type))hits.push({path,object:x});
  for(const [k,v]of Object.entries(x))walk(v,path+"."+k);
 }
 walk(records,"");
 console.log(file,JSON.stringify(hits).slice(0,6500));
}

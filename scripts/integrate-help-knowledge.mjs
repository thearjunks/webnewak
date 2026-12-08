import fs from "node:fs/promises";
import path from "node:path";

const root=process.cwd();
const source=path.join(root,"reference","help-knowledge");
const output=path.join(root,"data","ai");
await fs.mkdir(output,{recursive:true});
for(const lang of ["en","ar"]){
 const categories=JSON.parse(await fs.readFile(path.join(source,`faqs-${lang}.json`),"utf8"));
 const popular=JSON.parse(await fs.readFile(path.join(source,`helpcenter-popular-${lang}.json`),"utf8"));
 categories.push({id:"helpcenter-most-searched",title:lang==="ar"?"الأكثر بحثاً":"Most searched",image:categories[0]?.image||"",featured:true,faqs:popular});
 for(const category of categories){
  const url=new URL(category.image);
  const local=`/media/cws${url.pathname}`;
  category.image=local;
  const destination=path.join(root,"public",local);
  try{await fs.access(destination);}catch{
   const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
   if(!response.ok)throw new Error(`${url}: ${response.status}`);
   await fs.mkdir(path.dirname(destination),{recursive:true});
   await fs.writeFile(destination,Buffer.from(await response.arrayBuffer()));
  }
 }
 await fs.writeFile(path.join(output,`faqs-${lang}.json`),JSON.stringify(categories,null,2));
 const placeholder={title:lang==="ar"?"قاعدة المعلومات":"Knowledge Base",lang,dir:lang==="ar"?"rtl":"ltr",htmlClass:"",header:"",footer:"",mainClass:"",wrapperClass:"",sections:[],cssPaths:[],actionLinks:[],gnl:null};
 await fs.writeFile(path.join(root,"data",`${lang}--knowledge-base.json`),JSON.stringify(placeholder));
}
const routesPath=path.join(root,"data","routes.json"),routes=JSON.parse(await fs.readFile(routesPath,"utf8"));
for(const lang of ["en","ar"]){
 const route=`/${lang}/knowledge-base`;
 if(!routes.some(item=>item.path===route))routes.push({path:route,title:lang==="ar"?"قاعدة المعلومات":"Knowledge Base"});
}
routes.sort((a,b)=>a.path.localeCompare(b.path));
await fs.writeFile(routesPath,JSON.stringify(routes));
const faqs={};
for(const lang of ["en","ar"]){const data=JSON.parse(await fs.readFile(path.join(output,`faqs-${lang}.json`),"utf8"));faqs[lang]=data.reduce((sum,item)=>sum+item.faqs.length,0);}
console.log(JSON.stringify({routes:routes.length,faqs},null,2));

import fs from "node:fs/promises";
import path from "node:path";

const root=process.cwd();
const routes=JSON.parse(await fs.readFile(path.join(root,"data/routes.json"),"utf8"));

for(const lang of ["en","ar"]){
 const source=JSON.parse(await fs.readFile(path.join(root,`data/${lang}--postpaid-plans.json`),"utf8"));
 const title=lang==="ar"?"إضافات وبوسترات الدفع الآجل":"Postpaid boosters and add-ons";
 const page={...source,title,sections:[source.sections[3]],gnl:null};
 await fs.writeFile(path.join(root,`data/${lang}--booster-add-ons.json`),`${JSON.stringify(page)}\n`);
 const routePath=`/${lang}/booster-add-ons`;
 if(!routes.some(route=>route.path===routePath))routes.push({path:routePath,title});
}

routes.sort((a,b)=>a.path.localeCompare(b.path));
await fs.writeFile(path.join(root,"data/routes.json"),`${JSON.stringify(routes)}\n`);

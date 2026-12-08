import fs from "node:fs/promises";
const file="reference/plans/candidates.json",pages=JSON.parse(await fs.readFile(file,"utf8"));
const inventory=JSON.parse(await fs.readFile("reference/route-inventory.json","utf8")).pages;
const htmlPages=JSON.parse(await fs.readFile("reference/plans/html-page-text.json","utf8"));
for(const p of [...inventory.filter(p=>/\/product\//.test(p.path)),...htmlPages]){
 if(!pages.some(x=>x.path===p.path))pages.push({path:p.path,priority:2,reason:/\/product\//.test(p.path)?"Device bundle offers":"Published pricing content"});
}
await fs.writeFile(file,JSON.stringify(pages,null,2));
console.log({pages:pages.length});

import fs from "node:fs/promises";
const c=JSON.parse(await fs.readFile("reference/pages/en--prepaid-plans.json","utf8"));
let text="";
for(const s of c.scripts||[])try{const a=JSON.parse(s.slice(19,-1));if(a[0]===1)text+=a[1]}catch{}
const records=[];for(const line of text.split("\n"))try{records.push(JSON.parse(line.slice(line.indexOf(":")+1)))}catch{}
function walk(value){
 if(!value||typeof value!=="object")return;
 if(value.type&&/Tab|Plan/.test(value.type))console.log(JSON.stringify(value).slice(0,2000));
 for(const v of Object.values(value))if(v&&typeof v==="object")walk(v);
}
walk(records);
console.log(c.sections[2].slice(0,4200));

import fs from "node:fs/promises";
for(const file of ["en--postpaid-plans","en--prepaid-plans","en--roaming-bundles"]){
 const d=JSON.parse(await fs.readFile(`data/${file}.json`,"utf8"));
 console.log(file);
 for(const s of d.sections){
  console.log(s.slice(0,160));
  console.log([...s.matchAll(/<(?:button|input|select|summary)\b[^>]*>/g)].map(x=>x[0]).slice(0,8));
  console.log([...s.matchAll(/class="([^"]*(?:[Aa]ccordion|[Qq]uestion|[Aa]nswer)[^"]*)"/g)].map(x=>x[1]).slice(0,12));
 }
}

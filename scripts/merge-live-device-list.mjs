import fs from "node:fs/promises";

const cataloguePath=new URL("../data/ai/catalog.json",import.meta.url);
const livePath=new URL("../data/ai/live-device-list.json",import.meta.url);
const catalogue=JSON.parse(await fs.readFile(cataloguePath,"utf8"));
const live=JSON.parse(await fs.readFile(livePath,"utf8"));
const pathname=value=>{try{return new URL(value,"https://www.stc.com.kw").pathname.toLowerCase();}catch{return "";}};
const existing=new Map((catalogue.devices||[]).flatMap(item=>[item.url,item.urlAr].filter(Boolean).map(url=>[pathname(url),item])));
const amount=(text,label)=>text.match(new RegExp(`${label}\\s*\\nKD\\s*([0-9.]+)`,"i"))?.[1]||"";
catalogue.devices=live.map((row,index)=>{
 const path=pathname(row.href),saved=existing.get(path),lines=row.text.split("\n").map(value=>value.trim()).filter(Boolean),brand=lines[0]||saved?.brand||"",title=lines[1]||saved?.title||"Device",category=(row.href.match(/\/product\/([^/]+)\//i)?.[1]||saved?.category||"DEVICE").toUpperCase();
 const plan=amount(row.text,"From"),zeed=amount(row.text,"Zeed"),cash=row.text.match(/Price:\s*\nKD\s*\n?([0-9.]+)/i)?.[1]||"",slug=row.href.split("/").filter(Boolean).at(-1);
 return {...saved,id:saved?.id||`live_${index+1}_${slug}`,status:"LISTED",internalStatus:"ACTIVE",label:/pre-order/i.test(row.text)?"pre-order":/\bnew\b/i.test(row.text)?"new":saved?.label||"",category,brand,deviceName:title,title:saved?.title||title,titleAr:saved?.titleAr||title,description:saved?.description||`${brand} ${title} listed in the stc Kuwait guest device catalogue.`,startPrice:plan?`From KD${plan} /mo`:saved?.startPrice||"",price:plan?`From KD${plan} /mo`:saved?.price||"",zeedPrice:zeed?`Zeed KD${zeed} /mo`:saved?.zeedPrice||"",cashPrice:cash?`Price: KD ${cash}`:saved?.cashPrice||"",detailCashOfferPrice:cash||saved?.detailCashOfferPrice||"",url:`https://www.stc.com.kw${row.href}`,urlAr:`https://www.stc.com.kw${row.href.replace(/^\/en\//,"/ar/")}`,imageUrl:row.img||saved?.imageUrl||""};
});
await fs.writeFile(cataloguePath,JSON.stringify(catalogue,null,2));
console.log(`Merged ${catalogue.devices.length} guest devices.`);

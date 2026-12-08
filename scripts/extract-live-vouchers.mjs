import fs from "node:fs/promises";

function extract(html){
 const array=name=>{
  const marker=`\\"${name}\\":[`,markerAt=html.indexOf(marker);
  if(markerAt<0)throw new Error(`Voucher ${name} was not found`);
  const start=markerAt+marker.length-1;
  let depth=0,end=-1;
  for(let i=start;i<html.length;i++){
   if(html[i]==="[")depth++;
   if(html[i]==="]"&&!--depth){end=i+1;break;}
  }
  if(end<0)throw new Error(`Voucher ${name} was incomplete`);
  return JSON.parse(JSON.parse(`"${html.slice(start,end)}"`));
 };
 return {tabs:array("tabs"),items:array("items")};
}

for(const lang of ["en","ar"]){
 const html=await fs.readFile(new URL(`../reference/voucher/${lang}-live.html`,import.meta.url),"utf8");
 const data=extract(html);
 for(const item of data.items){
  const category=data.tabs.find(tab=>tab.category.toLowerCase()===String(item.category).toLowerCase());
  if(category&&category.category!==item.category){item.sourceCategory=item.category;item.category=category.category;}
  for(const value of Object.values(item))if(value?.url?.startsWith("https://www.stc.com.kw/")){
   value.sourceUrl=value.url;
   value.url=new URL(value.url).pathname;
  }
 }
 const banner={desktop:html.match(/stc_Gift_Cards_Banner_1920_x_490_[\w]+\.webp/)?.[0],mobile:html.match(/stc_Gift_Cards_Banner_390_x_350_[\w]+\.webp/)?.[0]};
 for(const [key,value] of Object.entries(banner))if(value)banner[key]="/cdn/images/"+value;
 await fs.writeFile(new URL(`../data/ai/vouchers-${lang}.json`,import.meta.url),JSON.stringify({source:`https://www.stc.com.kw/${lang}/voucher`,capturedAt:new Date().toISOString(),banner,...data},null,2)+"\n");
 console.log(lang,JSON.stringify({tabs:data.tabs?.length,items:data.items?.length,regions:data.items?.reduce((n,item)=>n+(item.region?.regions?.length||0),0),denominations:data.items?.reduce((n,item)=>n+(item.region?.regions?.reduce((m,region)=>m+(region.denominationList?.length||0),0)||0),0)}));
}

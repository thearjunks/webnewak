import assert from "node:assert/strict";

const origin="http://127.0.0.1:3400";
const response=await fetch(`${origin}/en/AK-home1`);
assert.equal(response.status,200,"AK-home1 must load");
const html=await response.text();
const hrefs=[...html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map(match=>match[1]);
const local=[...new Set(hrefs.filter(href=>href.startsWith("/")).map(href=>new URL(href,origin).href))];
const results=[];
for(let index=0;index<local.length;index+=12){
 const batch=local.slice(index,index+12);
 results.push(...await Promise.all(batch.map(async url=>{try{const check=await fetch(url,{redirect:"manual"});return {url,status:check.status};}catch(error){return {url,status:0,error:error.message};}})));
}
const failed=results.filter(item=>item.status!==200&&![301,302,303,307,308].includes(item.status));
assert.deepEqual(failed,[],`Broken local links: ${JSON.stringify(failed)}`);
console.log(JSON.stringify({page:response.status,uniqueLocalLinks:local.length,verified:results.length,failed:failed.length}));

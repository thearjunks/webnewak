import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

for(const lang of ['en','ar']) test(`${lang} vouchers include every category, offer and usable local image`,()=>{
 const data=JSON.parse(fs.readFileSync(`data/ai/vouchers-${lang}.json`,'utf8'));
 assert.equal(data.items.length,62);
 assert.deepEqual(data.tabs.map(x=>x.category),['All','Gaming','Entertainment','Shopping','Others']);
 assert.equal(new Set(data.items.map(x=>x.voucherGroupId)).size,data.items.length);
 for(const source of Object.values(data.banner)){assert.ok(source.startsWith('/cdn/images/'));assert.ok(fs.statSync(path.join('public',source)).size>100);}
 let offers=0;
 for(const item of data.items){
  assert.ok(data.tabs.some(x=>x.category===item.category),item.title);
  assert.ok(item.region.regions.length,`${item.title} has regions`);
  for(const name of ['cardImage','teaserImage']){
   const source=item[name]?.url;
   assert.ok(source,`${item.title}: ${name}`);
   const asset=path.join('public',new URL(source,'https://www.stc.com.kw').pathname);
   const bytes=fs.readFileSync(asset);
   assert.ok(bytes.length>20,asset);
   assert.ok(!bytes.toString('utf8',0,100).toLowerCase().includes('<!doctype html'),asset);
   if(asset.endsWith('.svg'))assert.ok(bytes.toString().includes('<svg'),asset);
  }
  for(const region of item.region.regions){
   assert.ok(region.denominationList.length,`${item.title}/${region.regionId}`);
   for(const offer of region.denominationList){
    offers++;
    assert.ok(offer.amount===null||(Number.isFinite(offer.amount)&&offer.amount>=0),`${item.title}/${offer.denominationId} price`);
    assert.ok(offer.regionalBoxValue||offer.denominationName);
    assert.ok(offer.denominationId);
    if(region.type?.types?.length)assert.ok(offer.type.some(t=>region.type.types.some(r=>r.type===t.type)),`${item.title}/${offer.denominationId} type`);
   }
  }
 }
 assert.equal(offers,lang==='en'?670:664);
});

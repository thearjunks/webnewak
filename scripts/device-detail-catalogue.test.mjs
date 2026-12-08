import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";

const catalogue=JSON.parse(await fs.readFile("data/ai/catalog.json","utf8")),variants=JSON.parse(await fs.readFile("data/ai/device-variants.json","utf8")),purchases=JSON.parse(await fs.readFile("data/ai/device-purchase-options.json","utf8"));
test("all 109 devices have complete bilingual detail payloads",()=>{
 assert.equal(catalogue.devices.length,109);
 assert.equal(Object.keys(variants.devices).length,218);
 for(const device of catalogue.devices)for(const url of [device.url,device.urlAr]){
  const pathname=new URL(url).pathname,detail=variants.devices[pathname];
  assert.ok(detail,`missing ${pathname}`);
  assert.ok(detail.gallery.length,`missing gallery ${pathname}`);
  assert.ok(detail.capacities.length,`missing capacity/case size ${pathname}`);
  assert.ok(detail.specs.length,`missing Device Specs ${pathname}`);
  for(const capacity of detail.capacities){
   const keys=capacity.colors.map(color=>`${color.name}|${color.code}`.toLowerCase());
   assert.equal(new Set(keys).size,keys.length,`duplicate colour swatches ${pathname} ${capacity.label}`);
  }
 }
});
test("every localized device image exists",async()=>{
 const assets=new Set();
 for(const detail of Object.values(variants.devices)){
  for(const image of detail.gallery||[])if(image)assets.add(image);
  for(const capacity of detail.capacities||[])for(const color of capacity.colors||[]){if(color.image)assets.add(color.image);for(const image of color.gallery||[])if(image)assets.add(image);}
 }
 for(const image of assets){assert.ok(image.startsWith("/"),`external device asset ${image}`);await fs.access(path.join("public",image));}
});
test("Apple Watch Ultra 4 matches live colours, case size and specifications",()=>{
 const watch=variants.devices["/en/product/ACCESSORY/apple-watch-ultra-4"];
 assert.equal(watch.capacityLabel,"case sizes");
 assert.deepEqual(watch.capacities.map(item=>item.label),["49 mm"]);
 assert.deepEqual(watch.capacities[0].colors.map(color=>color.name),["Burgundy","Grey","Sand","Black","Desert"]);
 assert.deepEqual(watch.specs.map(spec=>spec.title),["Case Size","Connectivity","Processor Chip","Battery"]);
});
test("all captured device purchase records are successful and source-backed",()=>{
 const rows=Object.values(purchases.items);
 assert.equal(rows.length,136);
 assert.equal(rows.filter(row=>row.error).length,0);
 assert.equal(rows.filter(row=>row.plans?.status===200).length,136);
 assert.equal(rows.filter(row=>row.zeed?.status===200).length,136);
 assert.equal(new Set(rows.map(row=>row.route)).size,103);
});
test("iPhone 18 Pro has exact stock, plans and Zeed prices for every capacity",()=>{
 const phone=variants.devices["/en/product/SMARTPHONE/iphone-18-pro"];
 assert.deepEqual(phone.capacities.map(item=>item.label),["256 GB","512 GB","1 TB","2 TB"]);
 assert.deepEqual(phone.capacities[0].colors.map(color=>[color.name,color.available]),[["Burgundy",true],["Glacier",false],["Silver",false],["Black",false]]);
 const expected={"256 GB":[[24,23],[36,16.5]],"512 GB":[[36,18.5],[24,26]],"1 TB":[[36,22.5],[24,31]],"2 TB":[[24,41],[36,28.5]]};
 for(const capacity of phone.capacities){
  const purchase=purchases.items[capacity.colors[0].itemCode],plans=purchase.plans.data.data.offers.filter(offer=>offer.commitment?.length).map(offer=>offer.name);
  assert.deepEqual(plans.sort(),["Always ON KD 35","Always ON KD 45","Youth 11","Youth 22"].sort(),capacity.label);
  assert.deepEqual(purchase.zeed.data.data.map(offer=>[offer.period,Number(offer.deviceRent)]),expected[capacity.label],capacity.label);
 }
});

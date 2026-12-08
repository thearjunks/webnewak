import assert from "node:assert/strict";
import {deviceShop} from "../app/lib/device-offers.js";
import {parseShop,apply,next,brandsOf,findDevice,offersFor,resolvePurchase,alternatives} from "../app/components/human-chat/commerce-flow.js";
const {devices}=await deviceShop();
const route=t=>devices.find(d=>d.title===t).route;
// intents
assert.ok(parseShop("I need a device",{devices}).device);
assert.ok(parseShop("where is my iPhone order?",{devices}).track);
assert.equal(parseShop("track ORD-2026-000012",{devices}).track.orderId,"ORD-2026-000012");
assert.equal(parseShop("show me samsng phones",{devices}).brand,"Samsung");
assert.equal(findDevice("iphone17 pro max",devices).title,"iPhone 17 Pro Max");
assert.equal(findDevice("i want the iphone 17",devices).title,"iPhone 17");
assert.equal(parseShop("what is stc zeed?",{devices}).device,undefined);
// variant validation
let j=apply({},parseShop("iphone 18 pro 256gb burgandy",{devices}));
assert.equal(j.route,route("iPhone 18 Pro"));assert.equal(j.capacity,"256 GB");assert.equal(j.colour,"Burgundy");
assert.equal(next(j,devices).widget.type,"customer");
let k=apply(j,parseShop("actually 3 TB",{devices,journey:j}));assert.equal(next(k,devices).widget.type,"variant");assert.match(next(k,devices).say,/doesn't come in 3 TB/);
k=apply(j,parseShop("make it silver",{devices,journey:j}));assert.equal(k.colour,"Silver");assert.match(next(k,devices).say,/out of stock/);
assert.ok(alternatives(devices.find(d=>d.route===j.route),"256 GB","Silver").every(a=>a.capacity&&a.colour));
// customer + offers
j=apply(j,{customer:"existing"});assert.equal(next(j,devices).widget.type,"signin");
j=apply(j,{me:{name:"Priya Thanagarasa",preferredName:"Priya",line:{type:"postpaid",product:"Always ON KD 25"}}});
const n=next(j,devices);assert.equal(n.widget.type,"offers");assert.match(n.say,/Priya/);
const o=offersFor(devices.find(d=>d.route===j.route),"256 GB",j);assert.ok(o.plans.length&&o.kind==="postpaid");
assert.equal(resolvePurchase({type:"plan",price:o.plans[0].price,months:0},o).planId,o.plans[0].id);
assert.equal(offersFor(devices.find(d=>d.route===j.route),"256 GB",{customer:"guest",me:{}}).plans.length,0);
// changing colour keeps the customer, clears the purchase
j=apply(j,{purchase:{type:"cash"}});const c=apply(j,parseShop("black instead",{devices,journey:j}));assert.ok(c.me&&!c.purchase);
console.log("commerce-flow: ok");
{const p=parseShop("samsung phones under 100 kd",{devices});assert.equal(p.brand,"Samsung");assert.equal(p.budget,100);
 const r=apply({purchase:{type:"cash"},quote:{},order:{}},{purchase:undefined});assert.ok(!r.purchase&&!r.order);console.log("budget/reset: ok");}
assert.equal(parseShop("I need a new phone",{devices}).brand,undefined);assert.ok(parseShop("I need a new phone",{devices}).device);
assert.equal(findDevice("iphone 17 pro",devices).title,"iPhone 17 Pro");
console.log("generic words: ok");
{let j=apply({},parseShop("galaxy s26 256gb",{devices}));const n=next(j,devices);assert.match(n.say,/out of stock in every colour/);assert.ok(n.widget.alts.every(a=>a.capacity==="512 GB"));
 j=apply({},parseShop("iphone 17 256gb black",{devices}));assert.match(next(j,devices).say,/out of stock in every option/);console.log("stock alternatives: ok");}
{let j=apply({},parseShop("galaxy a57 256gb navy",{devices}));j=apply(j,parseShop("512gb",{devices,journey:j}));assert.equal(j.capacity,"256 GB");assert.match(next(j,devices).say,/kept 256 GB/);console.log("keeps valid choice: ok");}
{const j={flow:"device",route:route("iPhone 18 Pro")};const p=parseShop("whats the cheapest roaming plan for turkey",{devices,journey:j});assert.ok(!p.purchase&&!p.device);
 assert.equal(parseShop("the KD 35 plan for 24 months",{devices,journey:j}).purchase.price,35);console.log("other products: ok");}

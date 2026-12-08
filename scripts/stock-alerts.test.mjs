import test,{after,before} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import os from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {civilIdValid,closeSupportStore,configureSupportUser,createStockAlert,revealCivilId,stockAlertStatus,stockAlertsDashboard,syncStockAlerts,updateStockAlert} from "../app/lib/support-store.js";
import {colourStatus,deviceShop,findVariant,shapeDevice} from "../app/lib/device-offers.js";

const dataDir=mkdtempSync(path.join(os.tmpdir(),"ak-stock-test-")),previousDir=process.env.AK_DATA_DIR;
before(()=>{process.env.AK_DATA_DIR=dataDir;});
after(()=>{closeSupportStore();if(previousDir===undefined)delete process.env.AK_DATA_DIR;else process.env.AK_DATA_DIR=previousDir;try{rmSync(dataDir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}catch{} /* ponytail: Windows can hold the SQLite file briefly; temp dir cleanup is best-effort */});
const withCheck=base=>{const w=[2,1,6,3,7,9,10,5,8,4,2],c=11-w.reduce((s,x,i)=>s+x*Number(base[i]),0)%11;return c<10?base+c:null;};
const civil=["29001011234","29505052345","30012123456","28807070001"].map(withCheck).find(Boolean);
const variant={device:{route:"/en/product/SMARTPHONE/test-phone",title:"Test Phone"},capacity:{label:"256 GB"},colour:{name:"Black"}};
const body=extra=>({name:"Test Customer",mobile:"51745295",email:"customer@example.test",civilId:civil,consent:true,requestId:randomUUID(),...extra});

test("Civil ID validation needs 12 digits, a real date and the check digit",()=>{
 assert.ok(civil&&civilIdValid(civil));
 assert.equal(civilIdValid(civil.slice(0,11)),false);
 assert.equal(civilIdValid(civil.slice(0,11)+((Number(civil[11])+1)%10)),false);
 assert.equal(civilIdValid("290130112345"),false); // month 13
 assert.equal(civilIdValid("190101123456"),false); // century digit
});

test("device shop joins colours, storage, recorded stock and plans per storage",async()=>{
 const {devices,updatedAt}=await deviceShop();
 assert.ok(devices.length>50&&updatedAt);
 const duo=devices.find(d=>d.id==="iphone-duo");
 assert.ok(duo.capacities.length>1);
 const plans=duo.capacities[0].plans;assert.ok(plans.length>0);
 for(const p of plans){assert.ok(p.price>0);assert.ok(p.terms.every(t=>t.months>0&&t.rent>=0));}
 assert.ok(duo.capacities.every(c=>c.colours.every(x=>["in_stock","preorder","out_of_stock"].includes(x.status))));
 assert.equal(colourStatus({available:false,qty:0}),"out_of_stock");
 assert.equal(colourStatus({available:true,qty:3}),"in_stock");
 assert.equal(colourStatus({available:false,preorder:true}),"preorder");
 const shaped=shapeDevice("/en/product/X/y",{title:"Y",capacities:[{label:"128 GB",colors:[{name:"Blue",available:false,qty:0,itemCode:"a"}]}]},{});
 assert.deepEqual(shaped.capacities[0].plans,[]);
 assert.equal(await findVariant("/en/product/SMARTPHONE/iphone-duo","9 TB","Night sky"),null);
});

test("notify-me request stores an encrypted Civil ID and gives a trackable reference",()=>{
 const first=createStockAlert(body(),variant);
 assert.match(first.alert.id,/^NM-\d{4}-\d{6}$/);assert.equal(first.alert.status,"Registered");
 const raw=new DatabaseSync(path.join(dataDir,"support.sqlite")).prepare("SELECT civilId,civilLast4 FROM stock_alerts WHERE id=?").get(first.alert.id);
 assert.ok(!raw.civilId.includes(civil)&&raw.civilId.startsWith("v1:"));assert.equal(raw.civilLast4,civil.slice(-4));
 assert.ok(readFileSync(path.join(dataDir,"pii.key"),"utf8").length>=40);
 // same number + same variant while waiting: same reference
 const again=createStockAlert(body(),variant);assert.equal(again.alert.id,first.alert.id);assert.equal(again.duplicate,true);
 // retries with the same request id are idempotent; changed payload is refused
 const id=randomUUID(),other={...variant,colour:{name:"White"}};
 const a=createStockAlert(body({requestId:id}),other),b=createStockAlert(body({requestId:id}),other);assert.equal(a.alert.id,b.alert.id);
 assert.throws(()=>createStockAlert(body({requestId:id,email:"x@example.test"}),other),/already used/);
 assert.throws(()=>createStockAlert(body({civilId:"123"}),variant),/Civil ID/);
 assert.throws(()=>createStockAlert(body({consent:false}),variant),/agree/);
 assert.throws(()=>createStockAlert(body(),null),/catalogue/);
});

test("status lookup needs the registered mobile and never returns personal details",()=>{
 const {alert}=createStockAlert(body({mobile:"60001111"}),{...variant,colour:{name:"Blue"}});
 const status=stockAlertStatus({reference:alert.id.toLowerCase(),mobile:"+965 6000 1111"});
 assert.equal(status.status,"Registered");assert.equal(status.history[0].status,"Registered");
 assert.equal(JSON.stringify(status).includes("60001111"),false);assert.equal("civilId" in status||"email" in status,false);
 assert.throws(()=>stockAlertStatus({reference:alert.id,mobile:"60009999"}),e=>e.status===404);
});

test("stock sync, staff updates and audited admin-only Civil ID reveal",()=>{
 const admin=configureSupportUser({name:"stock-admin",password:"a-long-test-password-1",role:"admin"}),agent=configureSupportUser({name:"stock-agent",password:"a-long-test-password-2",role:"support"});
 const {alert}=createStockAlert(body({mobile:"99887766"}),{...variant,colour:{name:"Gold"}});
 assert.ok(syncStockAlerts(row=>row.colour==="Gold")>=1);
 assert.equal(stockAlertStatus({reference:alert.id,mobile:"99887766"}).status,"Back in stock");
 updateStockAlert(alert.id,{status:"Notified"},agent);
 const s=stockAlertStatus({reference:alert.id,mobile:"99887766"});assert.deepEqual(s.history.map(h=>h.status),["Registered","Back in stock","Notified"]);
 const board=stockAlertsDashboard({search:alert.id});assert.equal(board.alerts[0].civilMasked.endsWith(civil.slice(-4)),true);assert.equal("civilId" in board.alerts[0],false);
 assert.throws(()=>revealCivilId(alert.id,agent),e=>e.status===403);
 assert.equal(revealCivilId(alert.id,admin).civilId,civil);
 assert.throws(()=>updateStockAlert(alert.id,{status:"Lost"},agent),/valid status/);
});

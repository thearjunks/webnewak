import test,{after,before} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import os from "node:os";
import path from "node:path";
import {randomUUID} from "node:crypto";
import {closeSupportStore} from "../app/lib/support-store.js";
import {CUSTOMER_COOKIE,approveCivilAuth,createOrder,currentCustomer,getOrder,payOrder,requestOtp,startCivilAuth,trackOrder,verifyOtp} from "../app/lib/shop-store.js";
import {deviceShop} from "../app/lib/device-offers.js";
import {cartFromDeepLink} from "../app/components/checkout/cart.js";

const dir=mkdtempSync(path.join(os.tmpdir(),"ak-shop-test-")),prev=process.env.AK_DATA_DIR;
before(()=>{process.env.AK_DATA_DIR=dir;});
after(()=>{closeSupportStore();if(prev===undefined)delete process.env.AK_DATA_DIR;else process.env.AK_DATA_DIR=prev;rmSync(dir,{recursive:true,force:true});});
const req=token=>new Request("http://127.0.0.1:3400/api/orders",{headers:token?{cookie:`${CUSTOMER_COOKIE}=${token}`}:{}});
const civil=(()=>{for(const base of ["29001011234","29505052345","30012123456","28807070001"]){const w=[2,1,6,3,7,9,10,5,8,4,2],c=11-w.reduce((s,x,i)=>s+x*Number(base[i]),0)%11;if(c<10)return base+c;}})();
const login=(mobile,otp)=>{requestOtp({mobile});return verifyOtp({mobile,otp});};
async function buyableItem(){const {devices}=await deviceShop();for(const d of devices)for(const c of d.capacities){const col=c.colours.find(x=>x.status==="in_stock");if(col&&c.plans.length)return {route:d.route,capacity:c.label,colour:col.name,plan:c.plans[0],cap:c};}}
const delivery={method:"delivery",governorate:"Hawalli",area:"Salmiya",block:"10",street:"Salem Al Mubarak",house:"12"};

test("cart deep links preselect a complete device journey",async()=>{
 const {devices}=await deviceShop(),device=devices.find(item=>item.id==="iphone-18-pro"),capacity=device.capacities.find(item=>item.label==="512 GB"),plan=capacity.plans.find(item=>item.name==="Always ON KD 35");
 const params=new URLSearchParams({device:"iphone-18-pro",storage:"512 GB",colour:"Burgundy",purchase:"plan",plan:"Always ON KD 35",term:"24",number:"existing"});
 assert.deepEqual(cartFromDeepLink(params,devices),{route:device.route,capacity:"512 GB",colour:"Burgundy",purchase:{type:"plan",planId:plan.id,months:24},number:"existing",from:"deeplink"});
 assert.equal(cartFromDeepLink(new URLSearchParams({device:"not-a-device"}),devices),null);
});

test("test accounts sign in with their OTP and get their preferred name",()=>{
 for(const [mobile,otp,name] of [["51745295","1234","Arjun"],["66247474","1234","Ramzan"],["65701769","1234","Priya"],["50002343","123","Ramya"]]){
  const {token,customer}=login(mobile,otp);assert.equal(customer.preferredName,name);assert.equal(currentCustomer(req(token)).preferredName,name);}
 requestOtp({mobile:"51745295"});
 assert.throws(()=>verifyOtp({mobile:"51745295",otp:"9999"}),e=>e.status===401);
 for(let i=0;i<4;i++)try{verifyOtp({mobile:"51745295",otp:"9999"});}catch{}
 assert.throws(()=>verifyOtp({mobile:"51745295",otp:"1234"}),e=>e.status===429); // locked after 5 wrong codes
 requestOtp({mobile:"99999999"});assert.throws(()=>verifyOtp({mobile:"99999999",otp:"5555"}),e=>e.status===401); // wrong code
 const any=verifyOtp({mobile:"99999999",otp:"1234"});assert.equal(any.customer.preferredName,"");assert.ok(any.token); // preview: 1234 signs in any number
 assert.equal(currentCustomer(req("0".repeat(64))),null);
});

test("guests verify with Civil ID approval; declined or expired requests don't sign in",()=>{
 assert.throws(()=>startCivilAuth({civilId:"123",guest:true}),/Civil ID/);
 assert.throws(()=>startCivilAuth({civilId:civil,guest:true,name:"Solo",mobile:"51234567",email:"a@b.co"}),/full name/);
 const {authId}=startCivilAuth({civilId:civil,guest:true,name:"Guest Buyer",mobile:"51234567",email:"guest@example.test"});
 const {token,customer}=approveCivilAuth({authId});assert.equal(customer.kind,"guest");assert.equal(customer.preferredName,"Guest");assert.equal(customer.civilVerified,true);
 assert.throws(()=>approveCivilAuth({authId}),e=>e.status===410); // single use
 const second=startCivilAuth({civilId:civil});assert.throws(()=>approveCivilAuth({authId:second.authId,decision:"decline"}),e=>e.status===401);
 assert.ok(token);
});

test("orders are priced on the server, paid (demo) and tracked by the owner or order number + mobile",async()=>{
 const item=await buyableItem();assert.ok(item,"needs an in-stock device with plans");
 const {token}=login("65701769","1234");
 await assert.rejects(()=>createOrder(req(),{requestId:randomUUID(),item:{}}),e=>e.status===401);
 const term=item.plan.terms[0];
 const order=await createOrder(req(token),{requestId:randomUUID(),item:{route:item.route,capacity:item.capacity,colour:item.colour,purchase:{type:"plan",planId:item.plan.id,months:term.months},price:0.001},number:"standard",delivery});
 assert.match(order.id,/^ORD-\d{4}-\d{6}$/);assert.equal(order.purchase.monthly,item.plan.price+term.rent);assert.equal(order.amountDue,item.plan.price+term.rent);
 assert.equal(order.number.type,"standard");assert.equal(order.contact.name,"Priya Thanagarasa");assert.equal(order.paid,false);
 assert.throws(()=>payOrder(req(token),order.id,{method:"knet",outcome:"decline"}),e=>e.status===402);
 const paid=payOrder(req(token),order.id,{method:"knet",outcome:"approve"});assert.equal(paid.paid,true);assert.match(paid.payment.reference,/^PAY-/);assert.equal(paid.status,"Payment confirmed");
 const other=login("51745295","1234").token;assert.throws(()=>getOrder(req(other),order.id),e=>e.status===404);
 assert.equal(trackOrder(req(),{orderId:order.id.toLowerCase(),mobile:"65701769"}).timeline[1].done,true);
 assert.throws(()=>trackOrder(req(),{orderId:order.id,mobile:"51745295"}),e=>e.status===404);
 await assert.rejects(()=>createOrder(req(token),{requestId:randomUUID(),item:{route:item.route,capacity:item.capacity,colour:item.colour,purchase:{type:"plan",planId:"nope",months:24}},delivery}),/plan/);
 await assert.rejects(()=>createOrder(req(token),{requestId:randomUUID(),item:{route:item.route,capacity:item.capacity,colour:item.colour,purchase:{type:"plan",planId:item.plan.id,months:term.months}},delivery:{method:"delivery",governorate:"Hawalli"}}),/area/);
 const {devices}=await deviceShop(),oos=devices.find(d=>d.capacities.every(c=>c.colours.every(x=>x.status==="out_of_stock")));
 await assert.rejects(()=>createOrder(req(token),{requestId:randomUUID(),item:{route:oos.route,capacity:oos.capacities[0].label,colour:oos.capacities[0].colours[0].name,purchase:{type:"cash"}},delivery}),e=>e.status===409);
});

test("customized plan orders are priced with the page's own rules, paid and tracked",async()=>{
 const {createPlanOrder}=await import("../app/lib/shop-store.js");
 const {load}=await import("../app/components/akh/loaders.js");
 const {priceOf,normalise,defaultConfig,plansFor}=await import("../app/components/akh/planPricing.js");
 const {plansHub:hub}=await load.plansHub(),{stores}=await load.stores();
 const plan=plansFor(hub,"prepaid")[0],config=normalise(hub,{...defaultConfig("prepaid",plan.id,3),lines:2,fulfilment:"pickup",store:stores.find(s=>s.type==="store").id});
 const expected=priceOf(hub,config);
 const {token}=login("51745295","1234");
 await assert.rejects(()=>createPlanOrder(req(),{requestId:randomUUID(),config}),e=>e.status===401);
 const order=await createPlanOrder(req(token),{requestId:randomUUID(),config:{...config,price:0.001}});
 assert.equal(order.kind,"plan");assert.equal(order.amountDue,expected.dueToday);assert.ok(order.summary.length>=1);assert.equal(order.contact.name,"Arjun Sajimon");
 await assert.rejects(()=>createPlanOrder(req(token),{requestId:randomUUID(),config:{...config,fulfilment:"delivery"},details:{gov:"Hawalli"}}),/delivery address/);
 await assert.rejects(()=>createPlanOrder(req(token),{requestId:randomUUID(),config:{...config,store:"nope"}}),/store/);
 const paid=payOrder(req(token),order.id,{method:"gpay",outcome:"approve"});assert.equal(paid.paid,true);
 const t=trackOrder(req(),{orderId:order.id,mobile:"51745295"});assert.equal(t.kind,"plan");assert.equal(t.timeline[2].label,"Preparing your order");
 const esim=await createPlanOrder(req(token),{requestId:randomUUID(),config:{...config,fulfilment:"esim"},details:{email:"arjun@example.test"}});
 assert.equal(esim.timeline[3].label,"eSIM QR code sent");
});

test("in-chat checkout resolves AI and guided plans to the orderable catalogue plan",async()=>{
 const {load}=await import("../app/components/akh/loaders.js");
 const {resolvePlan}=await import("../app/lib/plan-checkout.js");
 const {normalise,priceOf}=await import("../app/components/akh/planPricing.js");
 const {plansHub:hub}=await load.plansHub();
 const three=resolvePlan(hub,{family:"prepaid",id:"plan:not-in-hub",title:"go 9",price:"KD 27"});
 assert.equal(three.months,3);assert.equal(priceOf(hub,normalise(hub,{family:"prepaid",planId:three.planId,months:3,lines:1,addons:{},extras:{},number:"Purple",fulfilment:"esim"})).dueToday,22.95);
 assert.equal(resolvePlan(hub,{family:"prepaid",title:"go 9",price:"KD 9"}).months,1);
 const post=resolvePlan(hub,{family:"postpaid",id:"plan:en-cfb5a508c20642e4",title:"Always ON KD 10",price:"KD 10"});assert.equal(post.planId,"en-cfb5a508c20642e4");
 assert.equal(resolvePlan(hub,{family:"postpaid",title:"Always ON KD 16"}).title,"Always ON KD 16");
 assert.equal(resolvePlan(hub,{family:"roaming",title:"anything"}),null);
});

test("signed-in customers get their saved delivery address; guests get none",async()=>{
 const {savedAddress}=await import("../app/lib/shop-store.js");
 assert.throws(()=>savedAddress(req(null)),e=>e.status===401);
 const {token}=login("66247474","1234");
 const a=savedAddress(req(token));assert.equal(a.gov,"Capital");assert.equal(a.area,"Sharq");assert.equal(a.source,"account");
 const unknown=login("98765432","1234");assert.equal(savedAddress(req(unknown.token)),null);
});

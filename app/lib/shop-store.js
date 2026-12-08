import {randomBytes,timingSafeEqual} from "node:crypto";
import {civilIdValid,cleanText as text,fail,hashValue as hash,kuwaitTime,sealValue as seal,storeDb as db,storeTransaction as transaction} from "./support-store.js";
import {buyable,deviceShop} from "./device-offers.js";
import {DEMO_ACCOUNTS} from "./demo-accounts.js";
import {load} from "../components/akh/loaders.js";
import {requireDemoEnvironment} from "./transaction-boundary.js";
import {FULFILMENT,NUMBER_TYPES,familyOf,money,normalise as normalisePlan,priceOf} from "../components/akh/planPricing.js";

/*
 Customer sign-in, device orders and (demo) payment for the stc AI checkout.
 - Existing customers: registered mobile + OTP, or Civil ID with approval (Kuwait Mobile ID style).
 - Guests: Civil ID approval is required before payment.
 - Orders are priced here from the captured catalogue, never from the browser.
 Nothing is sent to stc, no SMS is sent and no money is taken: OTPs are the test codes and payment is simulated.
*/
export const CUSTOMER_COOKIE="stc_customer";
const SESSION_MS=2*60*60*1000,OTP_MS=5*60*1000,CIVIL_MS=3*60*1000;
const mobileOf=v=>{const d=String(v||"").replace(/\D/g,"").replace(/^965(?=\d{8}$)/,"");return /^[4569]\d{7}$/.test(d)?d:"";};
const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y);};
const firstName=n=>String(n||"").trim().split(/\s+/)[0]||"";
const publicCustomer=row=>row&&({kind:row.kind,name:row.name,preferredName:row.preferred,mobile:row.mobile,mobileMasked:row.mobile?`+965 ${row.mobile.slice(0,2)}•• ••${row.mobile.slice(-2)}`:"",civilVerified:Boolean(row.civilLast4),email:row.email});

function startSession(store,{kind,mobile="",name="",preferred="",civilLast4="",email=""}){
 const token=randomBytes(32).toString("hex");store.prepare("DELETE FROM customer_sessions WHERE expires<?").run(Date.now());
 store.prepare("INSERT INTO customer_sessions(token,kind,mobile,name,preferred,civilLast4,email,expires) VALUES(?,?,?,?,?,?,?,?)").run(hash(token),kind,mobile,name,preferred,civilLast4,email,Date.now()+SESSION_MS);
 return token;
}
export function customerCookie(token,request,clear=false){const https=new URL(request.url).protocol==="https:"||(process.env.AK_TRUST_PROXY==="1"&&request.headers.get("x-forwarded-proto")==="https");return `${CUSTOMER_COOKIE}=${clear?"":token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${clear?0:SESSION_MS/1000}${https?"; Secure":""}`;}
const tokenOf=request=>request.headers.get("cookie")?.split(";").map(v=>v.trim()).find(v=>v.startsWith(CUSTOMER_COOKIE+"="))?.slice(CUSTOMER_COOKIE.length+1)||"";
function sessionRow(request){const token=tokenOf(request);if(!/^[a-f0-9]{64}$/.test(token))return null;return db().prepare("SELECT * FROM customer_sessions WHERE token=? AND expires>?").get(hash(token),Date.now())||null;}
export const currentCustomer=request=>publicCustomer(sessionRow(request));
export function signOutCustomer(request){const token=tokenOf(request);if(token)db().prepare("DELETE FROM customer_sessions WHERE token=?").run(hash(token));}

/* ---------- mobile + OTP ---------- */
export function requestOtp(body){
 requireDemoEnvironment();
 const mobile=mobileOf(body.mobile);if(!mobile)throw fail("Enter your 8-digit Kuwait mobile number.");
 // same answer whether or not the number is registered (no account discovery)
 db().prepare("INSERT INTO otp_requests(mobile,attempts,expires) VALUES(?,0,?) ON CONFLICT(mobile) DO UPDATE SET attempts=0,expires=excluded.expires").run(mobile,Date.now()+OTP_MS);
 return {sent:true,mobileMasked:`+965 ${mobile.slice(0,2)}•• ••${mobile.slice(-2)}`,expiresIn:OTP_MS/1000};
}
const PREVIEW_OTP="1234";
export function verifyOtp(body){
 requireDemoEnvironment();
 const mobile=mobileOf(body.mobile),code=String(body.otp||"").replace(/\D/g,"");
 if(!mobile||!/^\d{3,6}$/.test(code))throw fail("Enter the code we sent to your mobile.");
 const result=transaction(store=>{
  const row=store.prepare("SELECT * FROM otp_requests WHERE mobile=?").get(mobile);
  if(!row||row.expires<Date.now())throw fail("This code has expired. Request a new one.",410);
  if(row.attempts>=5)throw fail("Too many attempts. Request a new code.",429);
  // Preview: 1234 signs in any mobile number (demo accounts also keep their own code). Name is asked later if unknown.
  const account=DEMO_ACCOUNTS.find(a=>a.mobile===mobile);
  if(!same(PREVIEW_OTP,code)&&!(account&&same(account.otp,code)))return {wrong:true};
  store.prepare("DELETE FROM otp_requests WHERE mobile=?").run(mobile);
  const name=account?.name||"",preferred=account?.preferred||"";
  const token=startSession(store,{kind:"account",mobile,name,preferred});
  return {token,customer:publicCustomer({kind:"account",mobile,name,preferred,civilLast4:"",email:""})};
 });
 // a wrong code is counted outside the transaction (a thrown error would roll the count back)
 if(result.wrong){db().prepare("UPDATE otp_requests SET attempts=attempts+1 WHERE mobile=?").run(mobile);throw fail("That code isn’t right. Check it and try again.",401);}
 return result;
}

/* ---------- Civil ID with approval ---------- */
export function startCivilAuth(body){
 requireDemoEnvironment();
 const civilId=String(body.civilId||"").replace(/\s/g,""),guest=body.guest===true;
 // Preview sign-in: any 12 digits start the simulated approval (the real Kuwait Mobile ID service validates identity).
 if(!/^\d{12}$/.test(civilId))throw fail("Enter a valid 12-digit Civil ID number.");
 let name="",mobile="",email="";
 if(guest){name=text(body.name,101);mobile=mobileOf(body.mobile);email=text(body.email,255);
  if(name.split(/\s+/).length<2||name.length<4||/[<>\x00-\x1f]/.test(name))throw fail("Enter your full name (first and last name).");
  if(!mobile)throw fail("Enter an 8-digit Kuwait mobile number.");
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))throw fail("Enter a valid email address.");}
 const id=randomBytes(16).toString("hex");
 db().prepare("DELETE FROM civil_auth WHERE expires<?").run(Date.now());
 db().prepare("INSERT INTO civil_auth(id,civilId,civilLast4,name,mobile,email,status,expires) VALUES(?,?,?,?,?,?,?,?)").run(id,seal(civilId),civilId.slice(-4),name,mobile,email,"pending",Date.now()+CIVIL_MS);
 return {authId:id,expiresIn:CIVIL_MS/1000};
}
/* Demo stand-in for the approval in the Kuwait Mobile ID app. */
export function approveCivilAuth(body){
 requireDemoEnvironment();
 const id=text(body.authId,64);if(!/^[a-f0-9]{32}$/.test(id))throw fail("Start the Civil ID check again.");
 return transaction(store=>{
  const row=store.prepare("SELECT * FROM civil_auth WHERE id=?").get(id);
  if(!row||row.expires<Date.now())throw fail("The approval request expired. Start the Civil ID check again.",410);
  if(body.decision==="decline"){store.prepare("DELETE FROM civil_auth WHERE id=?").run(id);throw fail("The approval was declined.",401);}
  store.prepare("DELETE FROM civil_auth WHERE id=?").run(id);
  const kind=row.name?"guest":"civil",session={kind,mobile:row.mobile,name:row.name,preferred:firstName(row.name),civilLast4:row.civilLast4,email:row.email};
  return {token:startSession(store,session),customer:publicCustomer(session)};
 });
}

/* ---------- orders ---------- */
const DELIVERY=["delivery","pickup"],GOVS=["Capital","Hawalli","Farwaniya","Ahmadi","Jahra","Mubarak Al-Kabeer"],PAY=["knet","card","applepay","gpay"];
export async function priceSelection(item){
 const {devices,updatedAt}=await deviceShop(),d=devices.find(x=>x.route===item?.route),cap=d?.capacities.find(c=>c.label===item?.capacity),col=cap?.colours.find(c=>c.name===item?.colour);
 if(!d||!cap||!col)throw fail("This device option isn’t in the catalogue any more. Choose it again.");
 if(!buyable(col.status))throw fail(`The ${d.title} ${cap.label} in ${col.name} is out of stock right now.`,409);
 const p=item.purchase||{};let line;
 if(p.type==="plan"){const plan=cap.plans.find(x=>x.id===p.planId),term=plan?.terms.find(t=>t.months===Number(p.months));if(!plan||!term)throw fail("Choose a plan and commitment length for this device.");
  line={type:"plan",planId:plan.id,planName:plan.name,planPrice:plan.price,months:term.months,deviceRent:term.rent,monthly:plan.price+term.rent,dueToday:plan.price+term.rent,benefits:plan.benefits.slice(0,6)};}
 else if(p.type==="zeed"){const z=cap.zeed.find(x=>x.months===Number(p.months));if(!z)throw fail("Choose a zeed instalment length.");line={type:"zeed",months:z.months,deviceRent:z.rent,monthly:z.rent,dueToday:z.rent,parentPlan:z.plan};}
 else if(p.type==="cash"){if(!cap.cashEligible)throw fail("Cash purchase isn’t available for this option.");line={type:"cash",monthly:0,dueToday:cap.cash,cash:cap.cash};}
 else throw fail("Choose how you’d like to pay for the device.");
 return {device:{route:d.route,title:d.title,brand:d.brand,image:col.image||d.image},capacity:cap.label,colour:col.name,stock:col.status,purchase:line,pricesRecordedAt:updatedAt};
}
export async function createOrder(request,body){
 requireDemoEnvironment();
 const customer=sessionRow(request);if(!customer)throw fail("Sign in or verify your Civil ID to continue.",401);
 if(!customer.civilLast4&&customer.kind!=="account")throw fail("Verify your Civil ID to continue.",401);
 const requestId=text(body.requestId,129);if(!/^[A-Za-z0-9_-]{16,128}$/.test(requestId))throw fail("A valid request reference is required.");
 const priced=await priceSelection(body.item);
 const number=body.number==="existing"&&customer.mobile?{type:"existing",mobile:customer.mobile}:{type:"standard"};
 const d=body.delivery||{},method=DELIVERY.includes(d.method)?d.method:"";if(!method)throw fail("Choose delivery or store pickup.");
 const fulfilment=method==="pickup"?{method,governorate:GOVS.includes(d.governorate)?d.governorate:""}:{method,governorate:GOVS.includes(d.governorate)?d.governorate:"",area:text(d.area,60),block:text(d.block,10),street:text(d.street,80),house:text(d.house,40),notes:text(d.notes,200)};
 if(!fulfilment.governorate)throw fail("Choose a governorate.");
 if(method==="delivery"&&(!fulfilment.area||!fulfilment.block||!fulfilment.street||!fulfilment.house))throw fail("Enter the area, block, street and house for delivery.");
 const contact={name:customer.name||text(body.contactName,101),mobile:customer.mobile||mobileOf(body.contactMobile),email:customer.email||text(body.contactEmail,255)};
 if(!contact.name||contact.name.split(/\s+/).length<2)throw fail("Enter the full name for this order.");
 if(!contact.mobile)throw fail("Enter a contact mobile number for this order.");
 const payload={...priced,number,fulfilment,customer:{kind:customer.kind,civilVerified:Boolean(customer.civilLast4)}};
 return transaction(store=>{
  return orderView(insertOrder(store,{requestId,session:customer.token,contact,payload,amountDue:priced.purchase.dueToday,monthly:priced.purchase.monthly}));
 });
}
function insertOrder(store,{requestId,session,contact,payload,amountDue,monthly}){
 const existing=store.prepare("SELECT * FROM orders WHERE requestId=?").get(requestId);if(existing)return existing;
 const at=new Date().toISOString(),year=new Intl.DateTimeFormat("en",{timeZone:"Asia/Kuwait",year:"numeric"}).format(new Date(at)),counter=`ORD-${year}`;
 store.prepare("INSERT INTO counters(year,value) VALUES(?,1) ON CONFLICT(year) DO UPDATE SET value=value+1").run(counter);
 const id=`ORD-${year}-${String(store.prepare("SELECT value FROM counters WHERE year=?").get(counter).value).padStart(6,"0")}`;
 store.prepare("INSERT INTO orders(id,requestId,session,mobile,name,email,payload,amountDue,monthly,status,payment,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,requestId,session,contact.mobile,contact.name,contact.email,JSON.stringify(payload),amountDue,monthly,"Awaiting payment","",at,at);
 return store.prepare("SELECT * FROM orders WHERE id=?").get(id);
}
/* Customize Your Plan order: priced on the server with the same rules as the page (planPricing). */
export async function createPlanOrder(request,body){
 requireDemoEnvironment();
 const customer=sessionRow(request);if(!customer)throw fail("Sign in or verify your Civil ID to continue.",401);
 const requestId=text(body.requestId,129);if(!/^[A-Za-z0-9_-]{16,128}$/.test(requestId))throw fail("A valid request reference is required.");
 const [{plansHub:hub},{stores}]=await Promise.all([load.plansHub(),load.stores()]);
 const raw=body.config||{};if(!familyOf(raw.family))throw fail("Choose a plan type.");
 const config=normalisePlan(hub,{family:raw.family,planId:String(raw.planId||""),months:Number(raw.months)||1,lines:Number(raw.lines)||1,addons:raw.addons&&typeof raw.addons==="object"?raw.addons:{},extras:raw.extras&&typeof raw.extras==="object"?raw.extras:{},number:String(raw.number||"Purple"),fulfilment:String(raw.fulfilment||""),store:String(raw.store||""),gov:String(raw.gov||"")});
 const price=priceOf(hub,config);if(!price.ready)throw fail("Choose a plan to continue.");
 const d=body.details||{},ful=FULFILMENT[config.fulfilment];if(!ful)throw fail("Choose how you’d like to get your SIM.");
 const store=config.fulfilment==="pickup"?stores.find(x=>x.id===config.store):null;if(config.fulfilment==="pickup"&&!store)throw fail("Choose the store where you’ll collect it.");
 const address={gov:text(d.gov,40),area:text(d.area,60),block:text(d.block,10),street:text(d.street,80),building:text(d.building,40),floor:text(d.floor,20),notes:text(d.notes,200)};
 if(config.fulfilment==="delivery"&&(!address.gov||!address.area||!/^\d{1,3}$/.test(address.block)||!address.street||!address.building))throw fail("Enter your delivery address: governorate, area, block, street and building.");
 const contact={name:customer.name||text(d.name,101),mobile:customer.mobile||mobileOf(d.mobile),email:customer.email||text(d.email,255)};
 if(!contact.name||contact.name.split(/\s+/).length<2)throw fail("Enter your full name.");if(!contact.mobile)throw fail("Enter your contact number.");
 if(config.fulfilment==="esim"&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email||text(d.email,255)))throw fail("Enter the email for your eSIM QR code.");
 const number=NUMBER_TYPES.find(n=>n.id===config.number)||NUMBER_TYPES[0],months=config.family==="prepaid"&&config.months>1?` · ${config.months} months`:"";
 const payload={kind:"plan",device:{title:`${price.plan.title}${months}`,brand:price.family.label,image:""},capacity:"Standard",colour:`${price.lines>1?`${price.lines} ${price.family.kind==="travel"?"travellers":"lines"} · `:""}${number.label} number`,
  stock:"in_stock",config,rows:price.rows,purchase:{type:"customplan",monthly:price.monthly,dueToday:price.dueToday,renewal:price.renewal,commitment:price.commitment},number:{type:number.id==="Purple"?"standard":"special",label:number.label},
  fulfilment:{method:config.fulfilment,governorate:config.fulfilment==="pickup"?store.governorate:address.gov,store:store?.place||store?.name||"",...(config.fulfilment==="delivery"?address:{})},customer:{kind:customer.kind,civilVerified:Boolean(customer.civilLast4)},pricesRecordedAt:""};
 return orderView(transaction(store_=>insertOrder(store_,{requestId,session:customer.token,contact,payload,amountDue:price.dueToday,monthly:price.monthly})));
}
const STEP_MS=2*60*1000;
function orderView(row){
 const payload=JSON.parse(row.payload),paid=Boolean(row.paidAt),since=paid?Date.now()-new Date(row.paidAt).getTime():0,deliver=payload.fulfilment.method==="delivery";
 const esim=payload.fulfilment.method==="esim",later=esim?["Preparing your eSIM","eSIM QR code sent","Line activated"]:["Preparing your order",deliver?"Out for delivery":"Ready for pickup",deliver?"Delivered":"Collected"];
 // ponytail: demo progress (one step every 2 minutes after payment); connect the real fulfilment system to replace it
 const timeline=[{label:"Order placed",done:true,at:row.createdAt},{label:"Payment confirmed",done:paid,at:row.paidAt},...later.map((label,i)=>({label,done:paid&&since>=(i+1)*STEP_MS,at:paid&&since>=(i+1)*STEP_MS?new Date(new Date(row.paidAt).getTime()+(i+1)*STEP_MS).toISOString():null}))];
 const pu=payload.purchase,summary=payload.kind==="plan"?payload.rows.filter(r=>r.amount>0||r.billing==="checkout").map(r=>`${r.label}: ${r.billing==="checkout"?"priced at checkout":`KD ${money(r.amount)}${r.billing==="monthly"?"/mo":r.billing==="once"?" one-time":""}`}`)
  :[pu.type==="plan"?`${pu.planName} · ${pu.months} months · KD ${money(pu.monthly)}/mo`:pu.type==="zeed"?`zeed · ${pu.months} months · KD ${money(pu.monthly)}/mo`:`Cash · KD ${money(pu.cash)}`];
 return {id:row.id,kind:payload.kind||"device",summary,status:paid?timeline.filter(s=>s.done).at(-1).label:row.status,paid,amountDue:row.amountDue,monthly:row.monthly,payment:row.payment?JSON.parse(row.payment):null,createdAt:row.createdAt,createdAtKuwait:kuwaitTime(row.createdAt),
  contact:{name:row.name,mobileMasked:`+965 ${row.mobile.slice(0,2)}•• ••${row.mobile.slice(-2)}`},...payload,timeline:timeline.map(s=>({...s,atKuwait:s.at?kuwaitTime(s.at):""}))};
}
const ownOrder=(request,id)=>{const s=sessionRow(request),row=/^ORD-\d{4}-\d{6,}$/.test(id||"")&&db().prepare("SELECT * FROM orders WHERE id=?").get(id);if(!row||!s||(row.session!==s.token&&!(s.mobile&&row.mobile===s.mobile)))throw fail("Order not found.",404);return row;};
export const getOrder=(request,id)=>orderView(ownOrder(request,id));
/* Demo payment gateway: nothing is charged. */
export function payOrder(request,id,body){
 requireDemoEnvironment();
 const row=ownOrder(request,id);if(row.paidAt)return orderView(row);
 const method=PAY.includes(body.method)?body.method:"";if(!method)throw fail("Choose a payment method.");
 if(body.outcome!=="approve")throw fail("The payment was cancelled or declined. You haven’t been charged. Try again or choose another method.",402);
 const at=new Date().toISOString(),payment={method,reference:`PAY-${randomBytes(4).toString("hex").toUpperCase()}`,amount:row.amountDue,at};
 db().prepare("UPDATE orders SET status='Paid',payment=?,paidAt=?,updatedAt=? WHERE id=? AND paidAt IS NULL").run(JSON.stringify(payment),at,at,id);
 return orderView(db().prepare("SELECT * FROM orders WHERE id=?").get(id));
}
/* The signed-in customer's orders, newest first (order tracking in the chat). */
export function listOrders(request){
 const s=sessionRow(request);if(!s)throw fail("Sign in to see your orders.",401);
 return db().prepare("SELECT * FROM orders WHERE session=? OR (?<>'' AND mobile=?) ORDER BY createdAt DESC LIMIT 20").all(s.token,s.mobile||"",s.mobile||"").map(orderView)
  .map(v=>({id:v.id,kind:v.kind,summary:v.summary,status:v.status,paid:v.paid,amountDue:v.amountDue,monthly:v.monthly,device:v.device,capacity:v.capacity,colour:v.colour,purchase:v.purchase,fulfilment:{method:v.fulfilment.method,governorate:v.fulfilment.governorate},timeline:v.timeline,createdAtKuwait:v.createdAtKuwait}));
}
/* Track with order number + mobile number (or as the signed-in owner). */
/* Saved delivery address for the signed-in customer: their latest delivery order, else the demo account's sample address.
   Only ever for the customer's own session; nothing is returned to guests. */
export function savedAddress(request){
 const s=sessionRow(request);if(!s)throw fail("Sign in to use your saved address.",401);
 const rows=s.mobile?db().prepare("SELECT payload FROM orders WHERE mobile=? ORDER BY createdAt DESC LIMIT 20").all(s.mobile):[];
 for(const r of rows){const f=JSON.parse(r.payload||"{}").fulfilment||{};if(f.method==="delivery"&&f.area)return {gov:f.gov||f.governorate||"",area:f.area,block:f.block||"",street:f.street||"",building:f.building||f.house||"",floor:f.floor||"",source:"last_order"};}
 const demo=DEMO_ACCOUNTS.find(a=>a.mobile===s.mobile)?.address;
 return demo?{...demo,source:"account"}:null;
}
export function trackOrder(request,body){
 const id=text(body.orderId,40).toUpperCase();if(!/^ORD-\d{4}-\d{6,}$/.test(id))throw fail("Enter your order number, for example ORD-2026-000001.");
 const s=sessionRow(request),mobile=mobileOf(body.mobile),row=db().prepare("SELECT * FROM orders WHERE id=?").get(id);
 if(!row||!((mobile&&row.mobile===mobile)||(s&&(row.session===s.token||(s.mobile&&row.mobile===s.mobile)))))throw fail("We couldn’t find an order with that number and mobile number.",404);
 const v=orderView(row);return {id:v.id,kind:v.kind,summary:v.summary,status:v.status,device:v.device,capacity:v.capacity,colour:v.colour,purchase:v.purchase,fulfilment:{method:v.fulfilment.method,governorate:v.fulfilment.governorate},timeline:v.timeline,createdAtKuwait:v.createdAtKuwait};
}

import fs from "node:fs/promises";
import path from "node:path";
import {randomBytes} from "node:crypto";
import {publicCatalogueSources} from "./ai-knowledge.js";
import {civilIdValid} from "./civil-id.js";
import {currentCustomer} from "./shop-store.js";
import {LINES} from "./pay-store.js";
import {cleanText as text,fail,kuwaitTime,sealValue as seal,storeDb as db,storeTransaction as transaction} from "./support-store.js";

/*
 AK-home3 consultant: self-service journeys beyond devices and plans, all on preview services.
 - Catalogue (static): roaming bundles, add-ons / boosters, vouchers, plans and home internet, read from the
   website catalogue (publicCatalogueSources). Prices are always taken from here, never from the browser.
 - Service orders (roaming, add-on, voucher): order → preview payment → reference SRV-YYYY-NNNNNN.
 - Requests: eSIM activation, Civil ID update, ownership claim / setup → reference per type.
 - Wallet: payment methods (no card numbers are ever collected), AutoPay rules, linked social accounts.
 - Qitaf: membership status and joining.
 ponytail: the stc BSS / payment / CRM / Qitaf APIs aren't connected; everything here is stored in the local support
 database and every response says preview. Replace the functions below with the real adapters (lib/stc-integrations.js).
*/
const PREVIEW="Preview: not a real transaction";
const money=n=>Math.round(Number(n)*1000)/1000;
const priceOf=s=>{const m=String(s||"").match(/(\d+(?:\.\d+)?)/);return m?Number(m[1]):null;};
const reference=(prefix,table)=>{const year=String(new Date().getFullYear()),n=db().prepare(`SELECT count(*) AS n FROM ${table} WHERE id LIKE ?`).get(`${prefix}-${year}-%`).n+1;return `${prefix}-${year}-${String(n).padStart(6,"0")}`;};
function tables(){
 db().exec(`CREATE TABLE IF NOT EXISTS consultant_service_orders(id TEXT PRIMARY KEY,requestId TEXT NOT NULL UNIQUE,itemId TEXT NOT NULL,kind TEXT NOT NULL,title TEXT NOT NULL,detail TEXT NOT NULL,amount REAL NOT NULL,mobile TEXT NOT NULL,status TEXT NOT NULL,method TEXT NOT NULL,payRef TEXT NOT NULL,createdAt TEXT NOT NULL,paidAt TEXT);
  CREATE TABLE IF NOT EXISTS consultant_requests(id TEXT PRIMARY KEY,requestId TEXT NOT NULL UNIQUE,type TEXT NOT NULL,mobile TEXT NOT NULL,payload TEXT NOT NULL,status TEXT NOT NULL,createdAt TEXT NOT NULL,updatedAt TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS consultant_wallet(mobile TEXT PRIMARY KEY,methods TEXT NOT NULL,autopay TEXT NOT NULL,socials TEXT NOT NULL,qitaf TEXT NOT NULL,updatedAt TEXT NOT NULL);`);
 return db();
}
const me=request=>{const c=currentCustomer(request);if(!c)throw fail("Please verify your number first.",401);return c;};
const lineOf=mobile=>LINES.find(l=>l.mobile===mobile)||null;
const rid=v=>{const s=String(v||"");if(!/^[A-Za-z0-9_-]{16,128}$/.test(s))throw fail("Please reload and try again.");return s;};

/* ---------- catalogue ---------- */
const FAMILIES={
 roaming:s=>s.kind==="plan"&&s.category==="roaming",
 addons:s=>s.kind==="plan"&&s.category==="add-on",
 prepaid:s=>s.kind==="plan"&&s.category==="prepaid",
 postpaid:s=>s.kind==="plan"&&s.category==="postpaid"&&!/youth|vip/i.test(`${s.title} ${s.url}`),
 youth:s=>s.kind==="plan"&&/youth/i.test(`${s.title} ${s.url}`),
 vip:s=>s.kind==="plan"&&/\bvip\b/i.test(`${s.title} ${s.url}`),
 internet:s=>s.kind==="plan"&&s.category==="postpaid-internet",
 home:s=>s.kind==="plan"&&["home-5g","home-fiber","plans"].includes(s.category),
 vouchers:s=>s.kind==="voucher",
 partners:s=>s.kind==="partner"
};
export async function catalogue({family,lang="en",region="",line=""}){
 const pick=FAMILIES[family];if(!pick)throw fail("Unknown catalogue.");
 let rows=(await publicCatalogueSources(lang==="ar"?"ar":"en")).filter(pick);
 if(family==="roaming"){
  if(region)rows=rows.filter(s=>region==="turkey"?/turkey|تركيا/i.test(`${s.title} ${s.url}`):region==="gcc"?/gcc|الخليج/i.test(`${s.title} ${s.url}`):!/turkey|تركيا|gcc|الخليج/i.test(`${s.title} ${s.url}`));
  if(line)rows=rows.filter(s=>!s.details?.serviceType||s.details.serviceType.toUpperCase().includes(line.toUpperCase()));
 }
 const seen=new Set();rows=rows.filter(s=>{const k=`${s.title}|${s.details?.price||""}|${s.details?.validity||""}`;if(seen.has(k))return false;seen.add(k);return true;});
 return rows.slice(0,family==="vouchers"?60:24).map(s=>({id:s.id,title:s.title,url:s.url,kind:s.kind,category:s.category,details:s.details}));
}
async function item(id,lang){const s=(await publicCatalogueSources(lang==="ar"?"ar":"en")).find(x=>x.id===id);if(!s)throw fail("This item is no longer in the catalogue.",404);return s;}

/* ---------- service orders: roaming bundle, add-on / booster, voucher ---------- */
export async function createServiceOrder(request,body){
 const requestId=rid(body.requestId),s=await item(String(body.itemId||""),body.lang);
 const kind=s.kind==="voucher"?"voucher":s.category==="roaming"?"roaming":s.category==="add-on"?"addon":"";
 if(!kind)throw fail("This item can't be bought in the chat. Ask me to connect you with our telesales team.");
 let amount,detail,mobile;
 if(kind==="voucher"){
  const region=(s.details.regions||[]).find(r=>r.name===body.region)||(s.details.regions||[])[0];
  const offer=region?.offers?.find(o=>Number(o.amount)===Number(body.amount)&&(o.currency||"KD")==="KD");
  if(!offer)throw fail("Choose one of the listed card values.");
  const qty=Math.max(1,Math.min(5,Number(body.qty)||1));
  mobile=String(body.recipient||"").replace(/\D/g,"").replace(/^(?:00)?965(?=\d{8}$)/,"");if(!/^[4569]\d{7}$/.test(mobile))throw fail("Enter the 8-digit number that should receive the voucher code.");
  amount=money(Number(offer.amount)*qty);detail=`${region.name} · ${offer.label||`KD ${offer.amount}`} × ${qty}`;
 }else{
  const c=me(request),line=lineOf(c.mobile),type=String(s.details.serviceType||"").toUpperCase();
  if(kind==="roaming"&&type&&line&&!type.includes(line.type.toUpperCase()))throw fail(`This bundle is for ${type.toLowerCase()} lines and your number is ${line.type}. Choose a ${line.type} bundle.`);
  amount=priceOf(s.details.price);if(!(amount>0))throw fail("This item has no listed price. Our telesales team can help with it.");
  mobile=c.mobile;detail=[s.details.validity,s.details.data].filter(Boolean).join(" · ");
 }
 if(body.total!=null&&money(body.total)!==amount)throw fail(`The price is now KD ${amount}. Please review it before paying.`,409);
 return transaction(()=>{const t=tables(),old=t.prepare("SELECT * FROM consultant_service_orders WHERE requestId=?").get(requestId);if(old)return view(old);
  const id=reference("SRV","consultant_service_orders"),now=new Date().toISOString();
  t.prepare("INSERT INTO consultant_service_orders VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,requestId,s.id,kind,text(s.title,120),text(detail,160),amount,mobile,"Awaiting payment","","",now,null);
  return view(t.prepare("SELECT * FROM consultant_service_orders WHERE id=?").get(id));});
}
const activation=s=>(s.details?.benefits||[]).find(b=>/activation code|send .* to 102/i.test(b))||"";
function view(r){return {id:r.id,kind:r.kind,title:r.title,detail:r.detail,amount:r.amount,mobileMasked:`${r.mobile.slice(0,2)}•• ••${r.mobile.slice(-2)}`,status:r.status,paid:r.status==="Paid",method:r.method,payRef:r.payRef,createdAtKuwait:kuwaitTime(r.createdAt),preview:PREVIEW};}
const METHODS=["knet","card","applepay","gpay","saved"];
export async function payServiceOrder(body){
 const t=tables(),r=t.prepare("SELECT * FROM consultant_service_orders WHERE id=?").get(String(body.id||""));if(!r)throw fail("Order not found.",404);
 if(r.status==="Paid")return {...view(r),activation:activation(await item(r.itemId,"en").catch(()=>({})))};
 if(!METHODS.includes(body.method))throw fail("Choose how you'd like to pay.");
 if(body.outcome!=="approve")throw fail("The payment didn't go through. You haven't been charged.",402);
 t.prepare("UPDATE consultant_service_orders SET status='Paid',method=?,payRef=?,paidAt=? WHERE id=? AND status<>'Paid'").run(body.method,`TX-${randomBytes(4).toString("hex").toUpperCase()}`,new Date().toISOString(),r.id);
 const paid=t.prepare("SELECT * FROM consultant_service_orders WHERE id=?").get(r.id);
 return {...view(paid),activation:activation(await item(r.itemId,"en").catch(()=>({})))};
}

/* ---------- requests: eSIM, Civil ID update, ownership ---------- */
function saveRequest(type,prefix,mobile,payload,requestId,status="Submitted"){
 return transaction(()=>{const t=tables(),old=t.prepare("SELECT * FROM consultant_requests WHERE requestId=?").get(requestId);if(old)return req(old);
  const id=reference(prefix,"consultant_requests"),now=new Date().toISOString();
  t.prepare("INSERT INTO consultant_requests VALUES(?,?,?,?,?,?,?,?)").run(id,requestId,type,mobile,JSON.stringify(payload),status,now,now);
  return req(t.prepare("SELECT * FROM consultant_requests WHERE id=?").get(id));});
}
function req(r){const p=JSON.parse(r.payload);delete p.civilId;return {id:r.id,type:r.type,status:r.status,mobileMasked:`${r.mobile.slice(0,2)}•• ••${r.mobile.slice(-2)}`,...p,createdAtKuwait:kuwaitTime(r.createdAt),preview:PREVIEW};}
const DEVICES=["iphone","samsung","pixel","other"];
export function esimRequest(request,body){
 const c=me(request),device=DEVICES.includes(body.device)?body.device:"";if(!device)throw fail("Choose your phone type.");
 if(body.compatible!==true)throw fail("Please confirm your phone supports eSIM (it shows an EID number).");
 const code=`LPA:1$preview.esim.stc.com.kw$${randomBytes(6).toString("hex").toUpperCase()}`;
 return saveRequest("esim","ESIM",c.mobile,{device,activationCode:code,delivery:"Shown here and sent by email in production"},rid(body.requestId),"QR issued (preview)");
}
export function civilIdRequest(request,body){
 const c=me(request),civil=String(body.civilId||"").replace(/\D/g,"");if(!civilIdValid(civil))throw fail("Enter a valid 12-digit Civil ID.");
 const expiry=String(body.expiry||"");if(!/^\d{4}-\d{2}-\d{2}$/.test(expiry)||Date.parse(expiry)<=Date.now())throw fail("Enter the new Civil ID expiry date (it must be in the future).");
 if(body.approved!==true)throw fail("Approve the request in Kuwait Mobile ID first.");
 return saveRequest("civil_id","CIV",c.mobile,{civilId:seal(civil),civilLast4:civil.slice(-4),expiry},rid(body.requestId),"Updated (preview)");
}
export function ownershipRequest(request,body){
 const c=me(request);
 if(body.action==="setup"){
  const t=tables(),r=t.prepare("SELECT * FROM consultant_requests WHERE id=? AND type='ownership'").get(String(body.id||""));if(!r)throw fail("Ownership request not found.",404);
  const p=JSON.parse(r.payload);if(p.newOwner!==c.mobile)throw fail("Only the new owner can complete this transfer.",403);
  const email=text(body.email,160);if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))throw fail("Enter a valid email address.");
  t.prepare("UPDATE consultant_requests SET payload=?,status=?,updatedAt=? WHERE id=?").run(JSON.stringify({...p,email,contact:["sms","email","call"].includes(body.contact)?body.contact:"sms",setupDone:true}),"Ownership set up (preview)",new Date().toISOString(),r.id);
  return req(t.prepare("SELECT * FROM consultant_requests WHERE id=?").get(r.id));
 }
 const number=String(body.number||"").replace(/\D/g,"");if(!/^[4569]\d{7}$/.test(number))throw fail("Enter the 8-digit number you want to take ownership of.");
 if(number===c.mobile)throw fail("You already own this number.");
 if(String(body.ownerOtp||"")!=="1234")throw fail("The current owner's code is incorrect. (Preview code: 1234)");
 return saveRequest("ownership","OWN",number,{number:`${number.slice(0,2)}•• ••${number.slice(-2)}`,newOwner:c.mobile,newOwnerName:c.name,ownerConsent:"verified (preview code)"},rid(body.requestId),"Transfer approved (preview)");
}

/* ---------- wallet: payment methods, AutoPay, social accounts; Qitaf ---------- */
function wallet(mobile){const t=tables(),r=t.prepare("SELECT * FROM consultant_wallet WHERE mobile=?").get(mobile);return r?{methods:JSON.parse(r.methods),autopay:JSON.parse(r.autopay),socials:JSON.parse(r.socials),qitaf:JSON.parse(r.qitaf)}:{methods:[],autopay:null,socials:[],qitaf:null};}
function saveWallet(mobile,w){tables().prepare("INSERT INTO consultant_wallet VALUES(?,?,?,?,?,?) ON CONFLICT(mobile) DO UPDATE SET methods=excluded.methods,autopay=excluded.autopay,socials=excluded.socials,qitaf=excluded.qitaf,updatedAt=excluded.updatedAt").run(mobile,JSON.stringify(w.methods),JSON.stringify(w.autopay),JSON.stringify(w.socials),JSON.stringify(w.qitaf),new Date().toISOString());return {...w,line:lineOf(mobile)?{type:lineOf(mobile).type,product:lineOf(mobile).product}:null,preview:PREVIEW};}
const BRANDS=["Visa","Mastercard","KNET"];
export function walletAction(request,body){
 const c=me(request),w=wallet(c.mobile),line=lineOf(c.mobile);
 switch(body.action){
  case "get":return saveWallet(c.mobile,w);
  case "addCard":{ // the bank's hosted page tokenises the card; the chat never sees or stores a card number
   const brand=BRANDS.includes(body.brand)?body.brand:"";if(!brand)throw fail("Choose the card type.");
   if(body.outcome!=="approve")throw fail("The bank didn't confirm the card. Nothing was saved.",402);
   if(w.methods.length>=5)throw fail("You can save up to 5 payment methods.");
   w.methods.push({id:`PM-${randomBytes(4).toString("hex").toUpperCase()}`,brand,last4:String(1000+(randomBytes(2).readUInt16BE()%9000)),label:`${brand} (preview token)`,default:!w.methods.length});return saveWallet(c.mobile,w);}
  case "removeCard":{w.methods=w.methods.filter(m=>m.id!==body.id);if(w.autopay&&!w.methods.some(m=>m.id===w.autopay.methodId))w.autopay=null;if(w.methods.length&&!w.methods.some(m=>m.default))w.methods[0].default=true;return saveWallet(c.mobile,w);}
  case "autopay":{
   if(body.enabled===false){w.autopay=null;return saveWallet(c.mobile,w);}
   const m=w.methods.find(x=>x.id===body.methodId);if(!m)throw fail("Choose a saved payment method first.");
   const type=line?.type||"postpaid",rule=type==="prepaid"?{type,amount:[3,5,10,20].includes(Number(body.amount))?Number(body.amount):5,below:[1,2,3].includes(Number(body.below))?Number(body.below):1}:{type,when:"on the bill due date"};
   w.autopay={methodId:m.id,method:`${m.brand} •••• ${m.last4}`,...rule,since:new Date().toISOString()};return saveWallet(c.mobile,w);}
  case "social":{const p=["Google","Apple","Microsoft"].includes(body.provider)?body.provider:"";if(!p)throw fail("Choose an account to link.");
   if(body.unlink)w.socials=w.socials.filter(x=>x.provider!==p);else{if(body.outcome!=="approve")throw fail(`${p} didn't confirm the link.`,402);if(!w.socials.some(x=>x.provider===p))w.socials.push({provider:p,linkedAt:new Date().toISOString()});}
   return saveWallet(c.mobile,w);}
  case "qitafJoin":{if(body.consent!==true)throw fail("Please accept the Qitaf terms to join.");if(!w.qitaf)w.qitaf={member:`QF-${randomBytes(4).toString("hex").toUpperCase()}`,points:0,joinedAt:new Date().toISOString()};return saveWallet(c.mobile,w);}
  default:throw fail("Unknown action.");
 }
}
export async function qitafPartners(lang="en"){
 const d=JSON.parse(await fs.readFile(path.join(process.cwd(),"data","ai","qitaf-partners.json"),"utf8"));
 const cats=d.categories?.[lang==="ar"?"ar":"en"]||{};
 return {source:d.source,capturedAt:d.capturedAt,categories:Object.entries(cats).map(([name,items])=>({name,partners:items.slice(0,12).map(p=>({name:p.name,description:p.description,offer:p.offer,image:p.image}))}))};
}
export function servicesDashboard(from){
 const t=tables();
 return {orders:t.prepare("SELECT kind,count(*) AS n,sum(CASE WHEN status='Paid' THEN 1 ELSE 0 END) AS paid,sum(CASE WHEN status='Paid' THEN amount ELSE 0 END) AS amount FROM consultant_service_orders WHERE createdAt>=? GROUP BY kind").all(from),
  requests:t.prepare("SELECT type,count(*) AS n FROM consultant_requests WHERE createdAt>=? GROUP BY type").all(from)};
}

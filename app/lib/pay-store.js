import {randomBytes} from "node:crypto";
import {cleanText as text,fail,storeDb as db} from "./support-store.js";
import {currentCustomer,requestOtp,verifyOtp} from "./shop-store.js";
import {requireDemoEnvironment} from "./transaction-boundary.js";

/*
 Recharge & bill payment for stc AI (demo).
 - Lookup by mobile number shows only that line's type and amount due (like Quick Pay, no login).
 - Lookup by Civil ID can reveal several lines, so it needs the customer's identity first: either they're signed in
   with one of those lines, or they confirm a one-time code sent to the primary number on the Civil ID.
 - Amounts are always taken from here, never from the browser; the payment request is re-checked before it's created.
 ponytail: demo line data and a simulated payment gateway; replace LINES with the billing / recharge APIs.
*/
export const LINES=[
 {mobile:"51745295",type:"prepaid",product:"Go 6",amount:6,civilId:"295062102433"},
 {mobile:"50024968",type:"postpaid",product:"Always ON KD 45",amount:128,civilId:"295062102433"},
 {mobile:"66054601",type:"postpaid",product:"Always ON KD 15",amount:28,civilId:"295062102433"},
 {mobile:"65701769",type:"postpaid",product:"Always ON KD 25",amount:42.5,civilId:""},
 {mobile:"50002343",type:"prepaid",product:"Go 6",amount:6,civilId:""},
 {mobile:"66247474",type:"postpaid",product:"Always ON KD 35",amount:0,civilId:""},
];
const REQUEST_MS=30*60*1000,METHODS=["card","knet","gpay","applepay"];
export const mobileOf=v=>{const d=String(v||"").replace(/\D/g,"").replace(/^(?:00)?965(?=\d{8}$)/,"");return /^[4569]\d{7}$/.test(d)?d:"";};
const civilOf=v=>{const d=String(v||"").replace(/\D/g,"");return /^\d{12}$/.test(d)?d:"";};
const mask=m=>`+965 ${m.slice(0,2)}•• ••${m.slice(-2)}`;
const view=l=>({mobile:l.mobile,type:l.type,product:l.product,amount:l.amount,action:l.type==="prepaid"?"recharge":"bill"});
const money=n=>Math.round(Number(n)*1000)/1000;

function table(){db().exec("CREATE TABLE IF NOT EXISTS pay_requests(id TEXT PRIMARY KEY,items TEXT NOT NULL,total REAL NOT NULL,status TEXT NOT NULL,method TEXT,reference TEXT,createdAt INTEGER NOT NULL,paidAt TEXT)");return db();}

/* {mobile} → one line; {civilId} → lines after verification ({civilId, otp} confirms the code). */
export function lookup(request,body){
 requireDemoEnvironment();
 const mobile=mobileOf(body.mobile),civilId=civilOf(body.civilId);
 if(mobile){const l=LINES.find(x=>x.mobile===mobile);return l?{lines:[view(l)]}:{lines:[],unknown:mobile};}
 if(!civilId)throw fail("Enter an 8-digit Kuwait mobile number or a 12-digit Civil ID.");
 const lines=LINES.filter(x=>x.civilId===civilId);
 if(!lines.length)return {lines:[],unknownCivil:true}; // ponytail: a real system would answer the same way and verify first, to avoid account discovery
 const me=currentCustomer(request);
 if(me?.mobile&&lines.some(l=>l.mobile===me.mobile))return {lines:lines.map(view),verified:"session"};
 const primary=lines[0].mobile;
 if(!body.otp){requestOtp({mobile:primary});return {verify:true,mobileMasked:mask(primary)};}
 const result=verifyOtp({mobile:primary,otp:body.otp}); // throws on a wrong / expired code; signs the customer in
 return {lines:lines.map(view),verified:"otp",token:result.token,customer:result.customer};
}

/* items: [{mobile, amount?}] (amount only for prepaid recharge). total: what the customer saw; must match. */
export function createPayRequest(body){
 requireDemoEnvironment();
 const items=(Array.isArray(body.items)?body.items:[]).slice(0,10).map(i=>{
  const l=LINES.find(x=>x.mobile===mobileOf(i.mobile));if(!l)throw fail("We couldn’t find one of those numbers.");
  let amount=l.amount;
  if(l.type==="prepaid"&&i.amount!=null){amount=money(i.amount);if(!(amount>=1&&amount<=100))throw fail("Choose a recharge amount between KD 1 and KD 100.");}
  if(!(amount>0))throw fail(`${l.mobile} has nothing to pay right now.`);
  return {mobile:l.mobile,type:l.type,action:l.type==="prepaid"?"recharge":"bill",amount};
 });
 if(!items.length)throw fail("Choose at least one number to pay for.");
 if(new Set(items.map(i=>i.mobile)).size!==items.length)throw fail("Each number can only be added once.");
 const total=money(items.reduce((s,i)=>s+i.amount,0));
 if(body.total!=null&&money(body.total)!==total)throw fail(`The amount has changed to KD ${total}. Please review it before paying.`,409);
 const id=`PAY-${randomBytes(8).toString("hex").toUpperCase()}`;
 table().prepare("INSERT INTO pay_requests(id,items,total,status,createdAt) VALUES(?,?,?,?,?)").run(id,JSON.stringify(items),total,"Pending",Date.now());
 return {id,total,items,link:`/en/pay/${id}`};
}
const row=id=>{const r=/^PAY-[0-9A-F]{16}$/.test(id||"")&&table().prepare("SELECT * FROM pay_requests WHERE id=?").get(id);
 if(!r)throw fail("This payment link isn’t valid.",404);
 if(r.status==="Pending"&&Date.now()-r.createdAt>REQUEST_MS)throw fail("This payment link has expired. Ask stc AI for a new one.",410);return r;};
const out=r=>({id:r.id,items:JSON.parse(r.items),total:r.total,status:r.status,method:r.method||"",reference:r.reference||"",paidAt:r.paidAt||""});
export const getPayRequest=id=>out(row(id));
/* Demo gateway: nothing is charged and no card details are collected. */
export function payRequest(id,body){
 requireDemoEnvironment();
 const r=row(id);if(r.status==="Paid")return out(r);
 const method=METHODS.includes(body.method)?body.method:"";if(!method)throw fail("Choose how you’d like to pay.");
 if(body.outcome!=="approve")throw fail("The payment was cancelled. You haven’t been charged.",402);
 const at=new Date().toISOString(),ref=`TX-${randomBytes(4).toString("hex").toUpperCase()}`;
 table().prepare("UPDATE pay_requests SET status='Paid',method=?,reference=?,paidAt=? WHERE id=? AND status='Pending'").run(text(method,12),ref,at,id);
 return out(row(id));
}

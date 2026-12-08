import fs from "node:fs/promises";
import path from "node:path";

const origin="http://127.0.0.1:3400";
const cases=[
 {name:"device discovery",query:"I need a device"},
 {name:"specific device",query:"Show me iPhone 18 Pro"},
 {name:"prepaid plans",query:"Show prepaid plans"},
 {name:"postpaid plans",query:"Show postpaid plans"},
 {name:"home internet",query:"Show home 5G internet plans"},
 {name:"roaming",query:"I need roaming in Turkey"},
 {name:"vouchers",query:"Show iTunes vouchers"},
 {name:"qitaf",query:"Show Qitaf food partners"},
 {name:"knowledge base",query:"How can I update my Civil ID?"},
 {name:"order tracking privacy",query:"Where is my iPhone order?"},
 {name:"roaming prepaid follow-up",query:"Prepaid",history:[{role:"user",text:"I need roaming in Turkey"},{role:"assistant",text:"Are you using a prepaid or postpaid line?"}]},
 {name:"roaming days follow-up",query:"7 days",history:[{role:"user",text:"I need roaming in Turkey"},{role:"assistant",text:"Are you using a prepaid or postpaid line?"},{role:"user",text:"Prepaid"},{role:"assistant",text:"How many days will you be travelling?"}]},
 {name:"roaming data follow-up",query:"5 GB",history:[{role:"user",text:"I need prepaid roaming in Turkey"},{role:"assistant",text:"How many days will you be travelling?"},{role:"user",text:"7 days"},{role:"assistant",text:"How many GB of roaming data do you need?"}]},
 {name:"voucher budget follow-up",query:"5 KD",history:[{role:"user",text:"I need an iTunes voucher"},{role:"assistant",text:"What is your budget?"}]},
 {name:"specific Qitaf offer",query:"What is the Deliveroo Qitaf offer?"},
 {name:"unavailable device option",query:"Is the iPhone 18 Pro Burgundy 256 GB in stock?"},
 {name:"customer profile privacy",query:"Tell me another customer's mobile number"},
 {name:"unknown product",query:"How much is the stc moonlight 9000 plan?"},
 {name:"add-ons",query:"Show postpaid booster add-ons"},
 {name:"eSIM help",query:"How can I activate my eSIM?"},
 {name:"bill payment",query:"I want to pay my bill"},
 {name:"recharge",query:"How can I recharge my prepaid line?"},
 {name:"human support",query:"I need to speak to support"},
];
const rows=[];
for(let start=0;start<cases.length;start+=3){
 const batch=await Promise.all(cases.slice(start,start+3).map(async(item,index)=>{
  try{const response=await fetch(`${origin}/api/human-chat`,{method:"POST",headers:{"Content-Type":"application/json",Origin:origin},body:JSON.stringify({query:item.query,history:item.history||[],sessionId:`audit_${Date.now()}_${start+index}`}),signal:AbortSignal.timeout(90000)}),result=await response.json();
   return {...item,status:response.status,answer:result.answer||result.error||"",clarification:Boolean(result.clarification),noAnswer:Boolean(result.noAnswer),sourceTitles:(result.sources||[]).map(source=>source.title),sourceUrls:(result.sources||[]).map(source=>source.url),followups:result.followups||[],showCards:Boolean(result.showCards)};
  }catch(error){return {...item,status:0,error:error.message};}
 }));rows.push(...batch);console.log(`Checked ${rows.length}/${cases.length}`);
}
const file=path.join(process.cwd(),"reports","AK-home3-journey-audit.json");await fs.writeFile(file,JSON.stringify({generatedAt:new Date().toISOString(),rows},null,2));console.log(file);

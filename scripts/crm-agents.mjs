// Seeds the AK-home3 CRM sales agents. Run: node scripts/crm-agents.mjs  (safe to re-run; resets the passwords)
import {createAgent} from "../app/lib/crm-core.js";
for(const [name,password,displayName] of [["arjun.sajimon2","AK2AK","Arjun Sajimon 2"],["arjun.sajmon3","AK3AK","Arjun Sajmon 3"]]){
 createAgent({name,password,displayName,role:"sales",reset:true},"seed");console.log("agent ready:",name);
}

// Starter canned replies (skipped when a reply with the same title exists). [price] is filled in by the agent before sending.
import {saveCanned,listCanned} from "../app/lib/crm-ops.js";
const admin={name:"seed",role:"admin"};
const have=new Set(listCanned().rows.map(r=>r.title));
for(const r of [
 {title:"Device: prepaid cash price vs postpaid",department:"Sales",lang:"en",text:"Hi! If you're looking for a prepaid line with the Samsung Galaxy S26, you can purchase the device outright at its cash price of [price] along with a prepaid plan.\nAlternatively, if you opt for a postpaid plan, you may be eligible to get a new device with the plan. Even if you're already an existing postpaid customer, we can also offer you a device upgrade, subject to eligibility.\nLet me know which option you'd prefer, and I'll be happy to assist you!"},
 {title:"Greeting",department:"",lang:"en",text:"Hi, this is {your name} from stc. Thanks for waiting. How can I help you today?"},
 {title:"Need a moment",department:"",lang:"en",text:"Thank you. Give me a moment while I check this for you."}
])if(!have.has(r.title))saveCanned(r,admin);
console.log("canned replies ready");

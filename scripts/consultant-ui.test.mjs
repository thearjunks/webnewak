import test from "node:test";
import assert from "node:assert/strict";
import {T,greet,journeySummary,progressLines} from "../app/components/human-chat/consultant-ui.js";
test("greeting follows Kuwait time and uses the customer's name",()=>{
 assert.match(greet("en",new Date("2026-11-28T05:00:00Z")),/^Good morning/); // 08:00 Kuwait
 assert.match(greet("en",new Date("2026-11-28T11:00:00Z"),"Priya"),/^Good afternoon, Priya/); // 14:00
 assert.match(greet("en",new Date("2026-11-28T17:00:00Z")),/^Good evening/); // 20:00
 assert.match(greet("ar",new Date("2026-11-28T05:00:00Z")),/^صباح الخير/);
});
test("English and Arabic text sets have the same keys",()=>{
 assert.deepEqual(Object.keys(T.ar).sort(),Object.keys(T.en).sort());
 assert.equal(T.ar.starters.length,T.en.starters.length);assert.equal(progressLines.ar.length,progressLines.en.length);
});
test("end-of-chat summary lists topics, the selection and what is pending",()=>{
 const catalogue=[{route:"/p/x",title:"iPhone 18 Pro"}];
 const messages=[{role:"user",text:"phone"},{role:"assistant",widget:{type:"models"}},{role:"assistant",result:{intent:"plan",sources:[{category:"postpaid"}]}},{role:"assistant",widget:{type:"pay"}}];
 const s=journeySummary(messages,{route:"/p/x",capacity:"256 GB",colour:"Burgundy",order:{id:"ORD-2026-000001",paid:false}},catalogue,"en");
 assert.deepEqual(s.topics,["Device purchase","Plans","Recharge & bills"]);assert.equal(s.selected,"iPhone 18 Pro · 256 GB · Burgundy");assert.match(s.pending,/ORD-2026-000001/);
 assert.equal(journeySummary([],{},catalogue,"ar").pending,"");
});

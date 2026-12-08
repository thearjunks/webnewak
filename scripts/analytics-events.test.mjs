import test from "node:test";
import assert from "node:assert/strict";
import {safeAnalyticsEvent} from "../app/lib/analytics-events.js";

test("analytics events preserve journey fields and remove customer or conversation data",()=>{
 const result=safeAnalyticsEvent({event:"assistant question sent!",section_id:"ak-chat",journey_name:"ai_assistant",step:2,success:true,query:"prepaid under KD 10",message:"private answer",conversationId:"abc",fullName:"Test User",mobile:"50000000",email:"test@example.test",civilId:"123456789012",otp:"1234",apiToken:"secret",nested:{private:true}});
 assert.deepEqual(result,{event:"assistant_question_sent_",params:{section_id:"ak-chat",journey_name:"ai_assistant",step:2,success:true}});
});

test("analytics event names and parameter keys are normalized and bounded",()=>{
 const result=safeAnalyticsEvent({event:"click / buy now",["bad key ".repeat(10)]:"x".repeat(500)});
 assert.equal(result.event,"click___buy_now");assert.ok(Object.keys(result.params)[0].length<=40);assert.equal(Object.values(result.params)[0].length,300);
});

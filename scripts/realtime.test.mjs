import test from "node:test";
import assert from "node:assert/strict";
import {createRealtimeClientSecret,realtimeConfigured} from "../app/lib/realtime.js";

const original={key:process.env.OPENAI_API_KEY,model:process.env.OPENAI_REALTIME_MODEL,voice:process.env.OPENAI_REALTIME_VOICE};
test.afterEach(()=>{for(const [key,value] of Object.entries({OPENAI_API_KEY:original.key,OPENAI_REALTIME_MODEL:original.model,OPENAI_REALTIME_VOICE:original.voice}))value===undefined?delete process.env[key]:process.env[key]=value;});

test("realtime client credentials remain unavailable until an approved model is configured",async()=>{
 process.env.OPENAI_API_KEY="test";delete process.env.OPENAI_REALTIME_MODEL;assert.equal(realtimeConfigured(),false);await assert.rejects(()=>createRealtimeClientSecret(),error=>error.status===503);
});

test("realtime credential request uses the GA endpoint and privacy-preserving safety ID",async()=>{
 process.env.OPENAI_API_KEY="server-secret";process.env.OPENAI_REALTIME_MODEL="gpt-realtime-approved";process.env.OPENAI_REALTIME_VOICE="marin";
 const result=await createRealtimeClientSecret({identity:"50000000",lang:"ar",fetcher:async(url,options)=>{assert.equal(url,"https://api.openai.com/v1/realtime/client_secrets");assert.equal(options.headers.Authorization,"Bearer server-secret");assert.match(options.headers["OpenAI-Safety-Identifier"],/^[a-f0-9]{64}$/);assert.ok(!options.headers["OpenAI-Safety-Identifier"].includes("50000000"));const body=JSON.parse(options.body);assert.equal(body.session.type,"realtime");assert.equal(body.session.model,"gpt-realtime-approved");assert.equal(body.session.audio.output.voice,"marin");assert.match(body.session.instructions,/الكويت/);return new Response(JSON.stringify({value:"ek_test",expires_at:123,session:{id:"sess_1",model:"gpt-realtime-approved"}}),{headers:{"Content-Type":"application/json"}});}});
 assert.deepEqual(result,{value:"ek_test",expiresAt:123,sessionId:"sess_1",model:"gpt-realtime-approved"});
});

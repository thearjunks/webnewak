import {createHash} from "node:crypto";

const safeId=value=>createHash("sha256").update(String(value||"anonymous")).digest("hex").slice(0,64);
export const realtimeConfigured=()=>Boolean(process.env.OPENAI_API_KEY&&process.env.OPENAI_REALTIME_MODEL);

export async function createRealtimeClientSecret({identity="anonymous",lang="en",fetcher=fetch}={}){
 const key=String(process.env.OPENAI_API_KEY||"").trim(),model=String(process.env.OPENAI_REALTIME_MODEL||"").trim();
 if(!key||!model)throw Object.assign(new Error("Realtime voice is not configured."),{status:503,code:"NOT_CONFIGURED"});
 const ar=lang==="ar";
 const response=await fetcher("https://api.openai.com/v1/realtime/client_secrets",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json","OpenAI-Safety-Identifier":safeId(identity)},body:JSON.stringify({expires_after:{anchor:"created_at",seconds:60},session:{type:"realtime",model,output_modalities:["audio"],instructions:ar?"أنت stc AI، مساعد stc الكويت الصوتي. تحدث بالعربية بوضوح واختصار. لا تختلق أسعاراً أو باقات أو توفراً أو بيانات عملاء. اطلب من المستخدم فتح المحادثة النصية عند الحاجة إلى معلومات تجارية مؤكدة.":"You are stc AI, the voice assistant for stc Kuwait. Speak clearly and briefly. Never invent prices, plans, availability or customer data. Ask the user to open the text chat whenever verified commercial details are required.",audio:{input:{turn_detection:{type:"server_vad"}},output:{voice:process.env.OPENAI_REALTIME_VOICE||"marin"}}}}),signal:AbortSignal.timeout(10000)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok||!data.value)throw Object.assign(new Error("Realtime voice could not be started."),{status:response.status||502,upstream:true});
 return {value:data.value,expiresAt:data.expires_at,sessionId:data.session?.id||"",model:data.session?.model||model};
}

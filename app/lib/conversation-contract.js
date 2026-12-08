export const RESPONSE_LAYOUTS=new Set(["answer","steps","clarification","devices","plans","vouchers","partners","comparison","unavailable","casual","restricted"]);
export const ACTION_TYPES=new Set(["select","continue","change","resume","reset"]);
export function safeDestination(value){
 if(typeof value!=="string"||/[\x00-\x1f\\]/.test(value))return false;
 if(/^\/(?:en|ar)(?:\/|$)/.test(value))return true;
 try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password&&(url.hostname==="stc.com.kw"||url.hostname.endsWith(".stc.com.kw")||["youtu.be","www.youtube.com","youtube.com"].includes(url.hostname));}catch{return false;}
}

export function validateConversationResponse(result){
 if(!result||typeof result.answer!=="string"||result.answer.length>16000||!RESPONSE_LAYOUTS.has(result.layout)||!Array.isArray(result.sources)||result.sources.length>100)throw new Error("Invalid assistant response.");
 if(result.sources.some(s=>!s||typeof s.id!=="string"||typeof s.title!=="string"||!safeDestination(s.url)))throw new Error("Invalid product reference.");
 if(!Array.isArray(result.actions)||result.actions.length>12||result.actions.some(a=>!ACTION_TYPES.has(a.type)||typeof a.label!=="string"||a.label.length>160||a.productId&&!result.sources.some(s=>s.id===a.productId)))throw new Error("Invalid assistant action.");
 if(!Array.isArray(result.followups)||result.followups.length>8||result.followups.some(v=>typeof v!=="string"||v.length>500))throw new Error("Invalid quick reply.");
 if(!result.conversation||!["discover","recommend","selected","blocked","support","answer"].includes(result.conversation.step))throw new Error("Invalid conversation state.");
 return result;
}

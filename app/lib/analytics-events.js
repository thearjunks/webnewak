const blocked=/^(?:name|full_?name|customer_?name|mobile|phone|email|civil_?id|query|message|conversation_?id|password|token|api_?token|secret|otp)$/i;
const clean=value=>typeof value==="string"?value.slice(0,300):typeof value==="number"||typeof value==="boolean"?value:undefined;

export function safeAnalyticsEvent(raw={}){
 const event=String(raw.event||"stc_interaction").replace(/[^a-zA-Z0-9_]/g,"_").slice(0,40)||"stc_interaction";
 const params=Object.fromEntries(Object.entries(raw).filter(([key])=>key!=="event"&&!blocked.test(key)).map(([key,value])=>[key.replace(/[^a-zA-Z0-9_]/g,"_").slice(0,40),clean(value)]).filter(([key,value])=>key&&value!==undefined));
 return {event,params};
}

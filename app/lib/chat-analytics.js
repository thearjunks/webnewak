export function emitChatEvent(event,detail={}){
 if(typeof window==="undefined")return;
 // No query text, contact details, identity fields or full URL parameters enter the event bridge.
 const allowed=["category","journey","step","product_id","session_id","language","outcome","error_category"];
 const safe=Object.fromEntries(Object.entries(detail).filter(([key,value])=>allowed.includes(key)&&["string","number","boolean"].includes(typeof value)));
 window.dispatchEvent(new CustomEvent("akh-track",{detail:{event,...safe,source_page:window.location.pathname,device_type:window.innerWidth<768?"mobile":"desktop"}}));
}

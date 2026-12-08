/*
 Drafts the query text for a support ticket when stc AI could not answer, so the customer only has to check it and submit.
 Built from the customer's own words in this conversation (latest question plus up to two earlier ones). It never adds
 account data, prices or promises; the customer can edit everything before submitting.
*/
const tidy=value=>String(value??"").replace(/[\x00-\x1f<>]/g," ").replace(/\s+/g," ").trim();
const clip=(value,max)=>value.length>max?value.slice(0,max-1).trimEnd()+"…":value;
export function draftTicketQuery({query,history=[],lang="en"}={}){
 const ar=lang==="ar",asked=clip(tidy(query),400);
 const earlier=[...new Set((Array.isArray(history)?history:[]).filter(turn=>turn?.role==="user").map(turn=>clip(tidy(turn.text||turn.content),160)).filter(text=>text&&text.toLowerCase()!==asked.toLowerCase()))].slice(-2);
 if(!asked)return "";
 return ar
  ?`سألت stc AI: "${asked}"${earlier.length?`\nسياق سابق في المحادثة: ${earlier.join(" / ")}`:""}\nلم يتمكن من تأكيد الإجابة. يرجى التواصل معي بالإجابة الصحيحة وأفضل العروض المناسبة لي.`
  :`I asked stc AI: "${asked}"${earlier.length?`\nEarlier in the chat I asked about: ${earlier.join(" / ")}`:""}\nIt couldn't confirm an answer. Please get back to me with the correct answer and the best offers that suit me.`;
}

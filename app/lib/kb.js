import fs from "node:fs/promises";
import path from "node:path";
import {buildIndex,matchFaq,faqById} from "./faq-match.js";

/* Knowledge Base answers for stc AI (data/ai/faqs-<lang>.json, the content of /<lang>/knowledge-base). */
const cache={};
export function kbIndex(lang="en"){
 return cache[lang]||=fs.readFile(path.join(process.cwd(),"data","ai",`faqs-${lang==="ar"?"ar":"en"}.json`),"utf8").then(t=>buildIndex(JSON.parse(t),lang==="ar"?"ar":"en"));
}
// questions, not requests: "how do I…", "what is…", "can I…", "…?" (product requests stay with the guided journeys)
export const looksLikeQuestion=q=>/[?؟]/.test(q)||/^\s*(?:how|what|whats|what's|when|where|why|who|which|is|are|can|could|do|does|did|will|would|should|shall|may|in which|at which|once|tell me|explain|كيف|ما|ماذا|متى|اين|أين|لماذا|هل|من|كم)\b/i.test(q);
const strip=s=>String(s||"").replace(/<br\s*\/?>/gi," ").replace(/<[^>]+>/g,"").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&#39;|&rsquo;/g,"’").replace(/&quot;/g,'"').replace(/\s+/g," ").trim();
/* The published answer as paragraphs and lists (the plain-text copy runs list items together). */
export function answerBlocks(html,fallback){
 const out=[],re=/<(p|ol|ul)\b[^>]*>([\s\S]*?)<\/\1>/gi;let m;
 while((m=re.exec(String(html||"")))){if(m[1].toLowerCase()==="p"){const t=strip(m[2]);if(t)out.push({type:"p",text:t});}
  else{const items=[...m[2].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(x=>strip(x[1])).filter(Boolean);if(items.length)out.push({type:m[1].toLowerCase(),items});}}
 return out.length?out:[{type:"p",text:strip(fallback)}];
}
export const blocksText=blocks=>blocks.map(b=>b.type==="p"?b.text:b.items.map((x,i)=>`${b.type==="ol"?`${i+1}.`:"•"} ${x}`).join("\n")).join("\n");
const shape=m=>m&&({...m,blocks:answerBlocks(m.answerHtml,m.answer),answerHtml:undefined});
export async function kbAnswer(query,lang="en"){return shape(matchFaq(await kbIndex(lang),String(query||"").slice(0,300)));}
export async function kbById(id,lang="en"){return shape(faqById(await kbIndex(lang),id));}

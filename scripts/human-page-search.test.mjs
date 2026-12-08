import test from "node:test";
import assert from "node:assert/strict";
import {humanPageCoverage,searchHumanPages} from "../app/lib/human-page-search.js";
import {humanConversation} from "../app/lib/human-conversation.js";
import {searchKnowledge} from "../app/lib/ai-knowledge.js";

test("coverage inventory distinguishes captured paths from searchable text",async()=>{
 const coverage=await humanPageCoverage();
 assert.ok(coverage.uniquePagePaths>=coverage.localRoutes);
 assert.equal(coverage.capturedPages,coverage.capturedWithSearchableText+coverage.capturedWithoutSearchableText);
});
test("supplemental search finds a captured page missing from local routes",async()=>{
 const rows=await searchHumanPages("Where can I see the stc shareholders structure?","en");
 assert.ok(rows.some(row=>row.url.includes("shareholders-structure")));
 assert.ok(rows.every(row=>row.url.startsWith("https://www.stc.com.kw/en/")&&!/sitemap|\/product\//.test(row.url)));
});
test("AK-home3 answer receives supplemental page evidence",async()=>{
 let calls=0;
 const result=await humanConversation({query:"Where is the shareholders structure?",retrieve:searchKnowledge,model:async input=>{
  if(++calls===1)return {queries:["shareholders structure"],clarification:"",choices:[],casual:false};
  const captured=input.input.evidence.find(item=>item.id.startsWith("captured:"));
  assert.ok(captured);
  return {answer:"The shareholders structure is on the investor page.",sourceIds:[captured.id],followups:[],unresolved:false,showCards:false};
 }});
 assert.ok(result.sources[0].url.startsWith("https://www.stc.com.kw/en/"));
});
test("exact captured-page navigation does not miss an existing page",async()=>{
 const result=await humanConversation({query:"Where can I see the stc shareholders structure?",retrieve:searchKnowledge,model:async()=>({queries:["investor relations"],clarification:"",choices:[],casual:false})});
 assert.match(result.answer,/Shareholders Structure/);
 assert.ok(result.sources[0].url.includes("shareholders-structure"));
});

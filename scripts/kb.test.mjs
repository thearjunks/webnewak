import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {buildIndex,matchFaq,normalize} from "../app/lib/faq-match.js";

const index=buildIndex(JSON.parse(fs.readFileSync("data/ai/faqs-en.json","utf8")),"en");
const same=(a,b)=>normalize(a,index.vocab).join()===normalize(b,index.vocab).join();

test("every Knowledge Base question finds its own answer",()=>{
 const misses=index.docs.filter(d=>{const m=matchFaq(index,d.question);return !m||!same(m.question,d.question);}).map(d=>d.question);
 assert.ok(misses.length<=2,`missed: ${misses.join(" | ")}`); // two source questions differ only by a typo in the data
});
test("misspelt and reworded questions still match",()=>{
 for(const [q,expect] of [["wht devices suport 5g+ ?","What devices support 5G Advanced?"],["is unused data carried to next month","Will unused benefits carry over to the next month?"],
  ["camera stopped working","What if a camera stops working?"],["qitaf points expiry","What is the validity of the points?"],["how do i activte boosters on the stc app?","How can I activate local and internet boosters on my stc KW app?"]])
  assert.equal(matchFaq(index,q)?.question,expect,q);
});
test("product requests are not answered from the Knowledge Base",()=>{
 for(const q of ["show me samsung phones","what postpaid plans do you have?","how much is the iphone 17 pro max?","recharge 51745295","i want a new line"])assert.equal(matchFaq(index,q),null,q);
});
test("the segment named in the question picks the right answer",()=>{
 const m=matchFaq(index,"what happens if i exceed the fair usage limits on prepaid");assert.equal(m.segment,"Prepaid");assert.equal(m.ambiguous,false);
});

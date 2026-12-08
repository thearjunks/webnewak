/*
 Knowledge Base question matching for stc AI: finds the Knowledge Base question a customer means even when it is
 worded differently, misspelt, shortened or mixed with Arabic, and returns its exact published answer.
 - Token overlap weighted by rarity (IDF), with light stemming, synonyms and typo tolerance.
 - The same question can appear under several segments (Prepaid, Postpaid, Internet…) with different answers:
   the segment named in the question wins; otherwise, if the answers differ, the caller asks which service it's for.
 - Only confident matches are returned, so product requests ("show me Samsung phones") don't turn into FAQ answers.
*/
const STOP=new Set("a an the i im i'm me my mine we our you your u is are am was were be been being do does did doing to of in on at for from by with about as and or but if then so than that this these those it its it's there here what whats what's which whom whose can could would should will shall may might must please pls plz tell know want wanna need help any some get got while face have has had just also really kindly hi hello hey dear sir team stc question regarding i'd id let lets let's give show explain".split(" "));
// map different wordings onto one form (applied to the joined text before tokenizing)
const PHRASES=[
 [/\b5\.5\s*g\b|\b5g\s*\+|\b5g\s*plus\b|\b5g\s*a\b|\b5g\s*adv\w*/g," 5gadvanced "],[/\b5g\s+advanced\b|\badvanced\s+5g\b/g," 5gadvanced "],
 [/\bfull\s*5g\b/g," full5g "],
 [/\b(?:samsung|galaxy|huawei|xiaomi|redmi|pixel|honor|oppo|vivo|android)\b/g," android "],[/\b(?:iphone|ios|apple)\b/g," iphone "],
 [/\binternational(?:ly)?\s*(?:calls?|minutes?|mins?)\b|\bcall(?:ing)?\s*(?:abroad|international\w*)\b/g," international minute "],[/\binternational\w*\b/g," international "],
 [/\bnot\s*(?:at\s*)?home\b|\bremote\w*\b|\baway\s*from\s*home\b|\boutside\s*(?:the\s*)?home\b/g," nothome "],
 [/\bconnection\s*(?:issues?|problems?)\b|\bno\s*(?:signal|network|coverage)\b|\bcan\s*not\s*connect\b/g," connectionissue "],[/\bnot\s*working\b|\bdoes\s*not\s*work\b|\bnot\s*connect\w*\b/g," connectionissue "],
 [/\bauto(?:matic(?:ally)?)?\b/g," automatic "],[/\brenew\w*\b/g," renew "],[/\bregist\w*\b|\bsign\s*up\b|\benrol\w*\b/g," register "],
 [/\bdiffer\w*\b|\bvs\.?\b|\bversus\b|\badvantages?\b|\bbetter\b|\bcompar\w*\b/g," differ "],
 [/\bconclud\w*\b|\bends?\b|\bended\b/g," conclude "],[/\btogether\b|\bat\s*the\s*same\s*time\b|\bboth\b/g," sametime "],
 [/\bhow\s*many\b|\bnumber\s*of\b|\bdetermine\b/g," howmany "],[/\baudio\b|\bvoice\b/g," sound "],[/\bminutes?\b|\bmins?\b|\bcalls?\b/g," minute "],[/\bsa\b/g," sa "],
 [/\be[\s-]?sim\b/g," esim "],[/\bsim\s*cards?\b/g," sim "],
 [/\bfup\b|\bfair\s*use(?:age)?\s*(?:policy|policies)?\b/g," fairusage "],[/\bfair\s*usage\b/g," fairusage "],
 [/\bpay\s*as\s*you\s*go\b|\bpayg\b/g," payg "],
 [/\btop[\s-]*up\b|\bre[\s-]*charge\b/g," recharge "],[/\bcarry\s*(?:over|forward)\b|\broll\s*over\b|\brollover\b/g," carryover "],
 [/\bsocial\s*media\b/g," socialmedia "],[/\bvalue\s*added\s*services?\b|\bvas\b/g," vas "],
 [/\bstatic\s*ip\b/g," staticip "],[/\bmesh\b/g," mesh "],[/\bpoint\s*of\s*sale\b|\bpos\b/g," pos "],
 [/\bhow\s*much\b|\bcosts?\b|\bprices?\b|\bfees?\b|\bcharges?\b|\bpay\s+for\b/g," cost "],
 [/\bfor\s*free\b|\bfree\s*of\s*charge\b|\bcomplimentary\b|\bfree\b/g," free "],
 [/\bstop\w*\s*working\b|\bbroken\b|\bfaulty\b/g," stopworking connectionissue "],
 [/\babroad\b|\btravel\w*\b|\btrip\b|\boverseas\b/g," roaming "],
 [/\bused\s*up\b|\bfinish\w*\b|\bconsumed?\b|\brun\s*out\b|\bexhaust\w*\b/g," consume "],
 [/\bexceed\w*\b|\bover\s*the\s*limit\b|\bgo\s*over\b/g," exceed "],
 [/\bcctv\b|\bsecurity\s*cameras?\b/g," camera "],
 [/\bphones?\b|\bmobiles?\b|\bhandsets?\b|\bdevices?\b/g," device "],
 [/\bturn\s*on\b|\benable\b|\bswitch\s*on\b|\bstart\b|\bsubscribe\b|\bactivat\w*\b/g," activate "],
 [/\bwatch\b|\bview\b|\bsee\b|\bmonitor\b|\bcheck\b/g," view "],
 [/\bquota\b|\bcapacity\b|\ballowance\b|\bdata\b/g," internet "],
 [/\bvalidity\b|\bexpir\w*\b|\bvalid\b/g," validity "],
];
const STEMS=[[/ies$/,"y"],[/ing$/,""],[/ed$/,""],[/es$/,""],[/s$/,""]];
const stem=w=>{if(w.length<=4||/^\d/.test(w))return w;for(const [re,to] of STEMS)if(re.test(w)){const s=w.replace(re,to);if(s.length>=3)return s;}return w;};
// Arabic: strip diacritics/tatweel, unify alef / ta marbuta / ya
const arabic=s=>s.replace(/[ً-ٟـ]/g,"").replace(/[إأآا]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/^ال/,"");
export function normalize(s,vocab){
 let t=" "+fixSpelling(String(s||"").toLowerCase(),vocab).replace(/[‘’`´]/g,"'").replace(/[“”]/g,'"').replace(/\bwhat's\b/g,"what is").replace(/n't\b/g," not")+" ";
 for(const [re,to] of PHRASES)t=t.replace(re,to);
 return t.replace(/[^a-z0-9؀-ۿ\s]/g," ").split(/\s+/).filter(Boolean).map(w=>/[؀-ۿ]/.test(w)?arabic(w):w).filter(w=>!STOP.has(w)).map(stem);
}
function lev(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
 for(let i=1;i<=a.length;i++){let best=9;for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);best=Math.min(best,d[i][j]);}if(best>max)return max+1;}
 return d[a.length][b.length];}
// correct misspelt words to the nearest word used in the Knowledge Base ("deivces" → "devices", "romaing" → "roaming")
const EXTRA="recharge roaming internet devices device activate balance points cameras camera validity unlimited prepaid postpaid router service services benefits account".split(" ");
function fixSpelling(text,vocab){if(!vocab)return text;
 return text.replace(/[a-z]{5,}/g,w=>{if(vocab.has(w)||vocab.has(w+"s")||vocab.has(w.replace(/e?s$/,"")))return w;const max=w.length>=8?2:1;let best=w,bd=max+1;
  for(const v of vocab){if(v[0]!==w[0]&&!(v[1]===w[0]&&v[0]===w[1]))continue;const dd=lev(w,v,max);if(dd<bd){bd=dd;best=v;if(dd===1&&max===1)break;}}return best;});}
const close=(a,b)=>a===b||(a.length>=4&&b.length>=4&&a[0]===b[0]&&lev(a,b,a.length>=8?2:1)<=(a.length>=8?2:1));

const SEGMENTS=[
 [/prepaid|\bgo\b|مسبق/i,/prepaid|^go|مسبق/i],[/postpaid|always ?on|\bbill\b|اجل|آجل|فاتور/i,/postpaid|اجل|آجل/i],
 [/youth|shabab|student|شباب/i,/youth|شباب/i],[/\baman\b|camera|cctv|امان|أمان|كاميرا/i,/aman|امان|أمان/i],
 [/baity|home internet|router|mesh|بيتي|راوتر/i,/^baity 5g$|بيتي 5g$|^بيتي$/i],[/\binternet\b|wifi|router|انترنت/i,/^internet$|^الإنترنت$|^الانترنت$/i],
 [/roam|travel|abroad|تجوال|سفر/i,/roaming|تجوال/i],[/qitaf|points|قطاف|نقاط/i,/qitaf|قطاف/i],
];

export function buildIndex(categories,lang){
 const docs=[],vocab=new Set(EXTRA);
 for(const c of categories)for(const f of (c.faqs||[]))for(const w of String(f.question||"").toLowerCase().match(/[a-z]{4,}/g)||[])vocab.add(w);
 for(const c of categories)for(const [index,f] of (c.faqs||[]).entries()){
  const q=String(f.question||"").trim();if(!q||!f.answer)continue;
  docs.push({id:`${c.id||c.title}:${index}`,segment:String(c.title||"").trim(),segmentId:c.id||c.title,question:q,answer:String(f.answer).trim(),answerHtml:f.answerHtml||"",links:f.links||[],
   url:`/${lang}/knowledge-base#${encodeURIComponent(c.id||c.title)}`,qt:normalize(q,vocab),at:normalize(f.answer).slice(0,80)});
 }
 const df=new Map();for(const d of docs)for(const t of new Set(d.qt))df.set(t,(df.get(t)||0)+1);
 const idf=t=>Math.log(1+docs.length/((df.get(t)||0)+.5));
 for(const d of docs){d.qset=[...new Set(d.qt)];d.qw=d.qset.reduce((s,t)=>s+idf(t),0);d.aset=new Set(d.at);d.sset=new Set(normalize(d.segment));}
 return {docs,idf,lang,vocab};
}
export function matchFaq(index,query,{min=.56}={}){
 const qt=[...new Set(normalize(query,index.vocab))];if(!qt.length)return null;
 const {docs,idf}=index,qw=qt.reduce((s,t)=>s+idf(t),0);
 const scored=docs.map(d=>{
  let hitQ=0,hitD=0;
  for(const t of qt){const m=d.qset.find(x=>close(t,x));if(m){hitQ+=idf(t);}else if(d.sset.has(t))hitQ+=idf(t)*.7;else if(d.aset.has(t))hitQ+=idf(t)*.25;}
  for(const x of d.qset)if(qt.some(t=>close(t,x)))hitD+=idf(x);
  const p=hitQ/qw,r=hitD/d.qw,score=p+r?2*p*r/(p+r):0;
  return {d,score,p,r};
 }).sort((a,b)=>b.score-a.score);
 const best=scored[0],second=scored.find(s=>s.d.question!==best?.d.question&&s.score<best.score-.02);
 // confident: a good overall match, or the customer's words are almost all in one question and it's clearly ahead
 if(!best||!((best.score>=min&&best.r>=.5)||(qt.length>=3&&best.p>=.85&&best.r>=.34&&best.score-(second?.score||0)>=.08)))return null;
 // every segment with the same question (scores tie): pick the one the customer named, else ask if answers differ
 const jac=(a,b)=>{const B=new Set(b);const i=a.filter(x=>B.has(x)).length;return i/(a.length+b.length-i||1);};
 const same=scored.filter(s=>s.score>=best.score-.02&&jac(s.d.qset,best.d.qset)>=.7);
 const named=same.filter(s=>SEGMENTS.some(([q,seg])=>q.test(query)&&seg.test(s.d.segment)));
 const pick=named[0]||same[0];
 const distinct=[...new Map(same.map(s=>[s.d.answer,s.d])).values()];
 const ambiguous=!named.length&&distinct.length>1;
 return {score:Math.round(pick.score*100)/100,question:pick.d.question,answer:pick.d.answer,answerHtml:pick.d.answerHtml,links:pick.d.links,segment:pick.d.segment,url:pick.d.url,id:pick.d.id,
  ambiguous,options:ambiguous?distinct.map(d=>({segment:d.segment,id:d.id})):[],
  related:scored.filter(s=>!same.includes(s)&&s.score>=.3).filter((s,i,a)=>a.findIndex(x=>x.d.question===s.d.question)===i).slice(0,3).map(s=>s.d.question)};
}
export function faqById(index,id){const d=index.docs.find(x=>x.id===id);return d&&{question:d.question,answer:d.answer,answerHtml:d.answerHtml,links:d.links,segment:d.segment,url:d.url,id:d.id,score:1,ambiguous:false,options:[],related:[]};}

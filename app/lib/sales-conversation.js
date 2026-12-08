import {normalizeQuery,deterministicIntent,restrictedQuery} from "./ai-intention.js";
import {answerFromKnowledge,searchKnowledge,publicCatalogueSources,roamingDestinations} from "./ai-knowledge.js";
import {containsPrivateInput,privateInputReply,redactConversationText} from "./conversation-privacy.js";
import {JOURNEY_DOMAINS,OPENERS,QUESTIONS,detectDomains} from "./journey-domains.js";
import {validateConversationResponse} from "./conversation-contract.js";
import {fail} from "./support-store.js";

/* Device shop filters: catalogue categories grouped the way customers shop. */
export const DEVICE_CATEGORIES=[
 {id:"phones",codes:["SMARTPHONE"],en:"Smartphones",ar:"هواتف ذكية",one:["smartphone","هاتفك الجديد"],match:/smart ?phones?|\bphones?\b|\bmobiles?\b|iphone|galaxy|pixel|هاتف|هواتف|جوال/u},
 {id:"tablets",codes:["TABLET"],en:"Tablets",ar:"أجهزة لوحية",one:["tablet","جهازك اللوحي الجديد"],match:/tablets?|ipad|تابلت|لوحي/u},
 {id:"accessories",codes:["ACCESSORY","ACCESSORIES","HEADPHONE"],en:"Accessories & wearables",ar:"إكسسوارات وساعات",one:["accessory","الإكسسوار"],match:/accessor|wearable|watch|airpods|earbuds|headphones?|إكسسوار|اكسسوار|ساعة|سماعة/u},
 {id:"routers",codes:["ROUTER"],en:"Routers & Wi-Fi",ar:"راوترات وواي فاي",one:["router","الراوتر"],match:/router|cpe|mifi|modem|راوتر|مودم/u},
 {id:"displays",codes:["DISPLAY"],en:"TVs & displays",ar:"شاشات وتلفزيونات",one:["TV","الشاشة"],match:/\btvs?\b|display|monitor|screen|television|شاشة|شاشات|تلفزيون/u},
 {id:"gaming",codes:["GAMINGCONSOLE"],en:"Gaming consoles",ar:"أجهزة الألعاب",one:["console","جهاز الألعاب"],match:/console|ps5|playstation 5|xbox series|nintendo switch|بلايستيشن ٥|منصة العاب/u},
];
export const sourcePrice=s=>number(s.details?.price??s.details?.cashPrice);
const niceKD=v=>v>=100?Math.round(v/50)*50:Math.max(5,Math.round(v/5)*5);
/* Budget buttons for a device category from its real cash prices: under / between / above two typical prices. */
export function budgetChoices(rows,ar=false){
 const p=rows.map(sourcePrice).filter(v=>v>0).sort((a,b)=>a-b);
 const any=ar?"أي ميزانية":"Any budget";if(p.length<3)return [any];
 const lo=niceKD(p[Math.floor(p.length/3)]),hi=niceKD(p[Math.floor(p.length*2/3)]);
 if(hi<=lo)return [ar?`أقل من ${lo} د.ك`:`Under KD ${lo}`,ar?`أكثر من ${lo} د.ك`:`Above KD ${lo}`,any];
 return [ar?`أقل من ${lo} د.ك`:`Under KD ${lo}`,ar?`من ${lo} إلى ${hi} د.ك`:`KD ${lo}–${hi}`,ar?`أكثر من ${hi} د.ك`:`Above KD ${hi}`,any];
}
const number=value=>{const m=String(value||"").replace(/,/g,"").match(/\d+(?:\.\d+)?/);return m?Number(m[0]):null;};
const dataAmount=value=>/unlimited|غير محدود|لامحدود/iu.test(String(value))?Infinity:(number(value)??0)*(/\btb\b|تيرابايت/i.test(String(value))?1000:1);
const homeDomains=new Set(["home","fiber","aman"]);
const salesDomains=new Set(["prepaid","postpaid","internet","youth","tamayouz","boosters"]);
const sourceDomain=(s,id)=>{
 const url=s.url.toLowerCase(),category=String(s.category||"").toLowerCase();
 if(id==="youth")return /youth/.test(url);
 if(id==="tamayouz")return /vip|tamayouz/.test(url+" "+s.title);
 if(id==="prepaid")return s.kind==="plan"&&category==="prepaid"&&!/roaming/.test(url);
 if(id==="postpaid")return s.kind==="plan"&&category==="postpaid"&&!/youth|vip|internet|roaming|gnl/.test(url);
 if(id==="internet")return s.kind==="plan"&&/internet/.test(url)&&!/home|baity/.test(category+url);
 if(id==="fiber")return s.kind==="plan"&&/fiber|fibre/.test(category+url);
 if(id==="aman")return s.kind==="plan"&&/aman/.test(category+url);
 if(id==="home")return s.kind==="plan"&&/home|baity/.test(category+url);
 if(id==="devices"||id==="zeed")return s.kind==="device";
 if(id==="vouchers")return s.kind==="voucher";
 if(id==="qitaf")return s.kind==="partner";
 if(id==="roaming")return s.kind==="plan"&&/roaming/.test(category+url);
 if(id==="boosters")return /booster|add.?on/.test(category+url);
 return false;
};
export const UNLIMITED_GB=99999;
const minutesAmount=value=>{const v=String(value??"").trim();if(/unlimited|غير محدود/iu.test(v))return Infinity;return /^\d[\d,]*$/.test(v)?Number(v.replace(/,/g,"")):0;}; // "KD 8 credit" is not a minute count
const toDays=text=>{const t=String(text||"").toLowerCase(),n=Number((t.match(/(\d+(?:\.\d+)?)/)||[])[1]);if(!n)return 0;
 return /week|أسبوع|اسبوع/u.test(t)?n*7:/month|شهر|أشهر|اشهر/u.test(t)?n*30:/year|سنة|سنه/u.test(t)?n*360:/day|يوم|ايام|أيام/u.test(t)?n:0;};
const validityDays=s=>toDays(s.details?.validity)||(Number(s.details?.validityMonths)||0)*30;
/* Closest plans to a requested amount: the cheapest exact match only; otherwise the nearest above (first) and below. */
function nearestTo(rows,amountOf,want,kind,unlimited){
 const price=s=>number(s.details?.price)??Infinity,tag=(s,match)=>({...s,match}),tie=(a,b)=>price(a)-price(b)||a.id.localeCompare(b.id);
 const exact=rows.filter(s=>amountOf(s)===want||(unlimited&&want>=unlimited&&amountOf(s)===Infinity)).sort(tie);
 if(exact.length)return [tag(exact[0],`exact_requested_${kind}`)];
 const above=rows.filter(s=>amountOf(s)>want).sort((a,b)=>amountOf(a)-amountOf(b)||tie(a,b))[0];
 const below=rows.filter(s=>amountOf(s)>0&&amountOf(s)<want).sort((a,b)=>amountOf(b)-amountOf(a)||tie(a,b))[0];
 return [above&&tag(above,`meets_requested_${kind}`),below&&tag(below,`below_requested_${kind}`)].filter(Boolean);
}
/* k "typical" values from the middle of the range (quartiles), not the extremes. */
const popular=(values,k)=>{const v=[...new Set(values)].sort((a,b)=>a-b);if(v.length<=k)return v;const idx=[];
 for(let i=0;i<k;i++){let x=Math.round((i+1)*(v.length-1)/(k+1));while(idx.includes(x)&&x<v.length-1)x++;idx.push(x);}return [...new Set(idx)].sort((a,b)=>a-b).map(i=>v[i]);};
export const OTHER_CHIP={dataGb:["Other amount","كمية أخرى"],minutes:["Other amount","عدد آخر"],validity:["Other duration","مدة أخرى"]};
const OTHER_PROMPT={
 dataGb:["Sure! Just type how much internet you're looking for, for example 150 GB, and I'll find the best offer for you.","أكيد! اكتب كمية الإنترنت اللي تبيها، مثلاً 150 جيجا، وأنا ألقى لك أفضل عرض."],
 minutes:["Sure! Just type how many local minutes you need, for example 750 minutes, and I'll find the best offer for you.","أكيد! اكتب عدد الدقائق المحلية اللي تحتاجها، مثلاً 750 دقيقة، وأنا ألقى لك أفضل عرض."],
 validity:["Sure! Just type how long you'd like your plan to last, for example 60 days, and I'll find the best offer for you.","أكيد! اكتب مدة الصلاحية اللي تبيها، مثلاً 60 يوم، وأنا ألقى لك أفضل عرض."]};
const spread=(values,max=5)=>{const v=[...new Set(values)].sort((a,b)=>a-b);if(v.length<=max)return v;return [...new Set(Array.from({length:max},(_,i)=>v[Math.round(i*(v.length-1)/(max-1))]))];};
export function minutesChoices(rows,ar=false){const all=rows.map(s=>minutesAmount(s.details?.minutes)).filter(v=>v>0),unl=all.includes(Infinity);
 const out=popular(all.filter(Number.isFinite),unl?2:3).map(v=>ar?`${v.toLocaleString("en")} دقيقة محلية`:`${v.toLocaleString("en")} local minutes`);
 if(unl)out.push(ar?"دقائق محلية غير محدودة":"Unlimited local minutes");return [...out,OTHER_CHIP.minutes[ar?1:0]];}
export function validityChoices(rows,ar=false){return [...popular(rows.map(validityDays).filter(v=>v>0),3).map(v=>ar?`${v} يوم`:`${v} days`),OTHER_CHIP.validity[ar?1:0]];}
export const CHEAPEST_SHOWN=2;
export function extractPreferences(query,current={},awaiting){
 const q=normalizeQuery(query),out={...current};
 const amount=query.normalize("NFKC").replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
 const data=amount.match(/(\d+(?:\.\d+)?)\s*(gb|tb|جيجا(?:بايت)?|غيغا(?:بايت)?|تيرا(?:بايت)?)/i);
 if(data)out.dataGb=Number(data[1])*(/tb|تيرا/i.test(data[2])?1000:1);
 else if(awaiting==="dataGb"&&/^\d+(?:\.\d+)?$/.test(amount.trim()))out.dataGb=Number(amount);
 else if(/\bunlimited\b|غير محدود|لا ?محدود/iu.test(amount)&&(awaiting==="dataGb"||/internet|data|انترنت|إنترنت/iu.test(amount)))out.dataGb=UNLIMITED_GB;
 const mins=amount.match(/(\d[\d,]*)\s*(?:local\s*)?(?:minutes?|mins?|دقيقة|دقائق)/i);
 if(mins)out.minutes=Number(mins[1].replace(/,/g,""));
 else if(awaiting==="minutes"&&/^\d[\d,]*$/.test(amount.trim()))out.minutes=Number(amount.replace(/,/g,""));
 else if(/unlimited|غير محدود/iu.test(amount)&&(awaiting==="minutes"||/minute|call|دقائق|دقيقة|مكالمات/iu.test(amount)))out.minutes=UNLIMITED_GB;
 if(awaiting==="validity"||/validity|صلاحية/iu.test(amount)){const d=toDays(amount);if(d)out.validityDays=d;else if(awaiting==="validity"&&/^\d+$/.test(amount.trim()))out.validityDays=Number(amount);}
 if(/show more|more options|see more|see all|show all|all plans|عرض المزيد|المزيد من الخيارات|كل الباقات/iu.test(amount))out.showAll=true;
 const cat=DEVICE_CATEGORIES.find(c=>c.match.test(q)||c.match.test(amount.toLowerCase()));if(cat)out.deviceCat=cat.id;
 const range=amount.match(/(?:kd|kwd|من)?\s*(\d+(?:\.\d+)?)\s*(?:–|-|to|الى|إلى)\s*(?:kd|kwd)?\s*(\d+(?:\.\d+)?)\s*(?:kd|kwd|د\.?ك\.?|دينار)?/i);
 const above=amount.match(/(?:above|over|more than|from|أكثر من|اكثر من|فوق)\s*(?:kd|kwd)?\s*(\d+(?:\.\d+)?)/i);
 const budget=amount.match(/(?:budget|under|below|up to|ميزانيتي|ميزانية|اقل من|أقل من)\s*(?:is|of|kd|kwd|د\.?ك\.?|دينار)?\s*(\d+(?:\.\d+)?)/i)||amount.match(/(?:kd|kwd)\s*(\d+(?:\.\d+)?)/i)||amount.match(/(\d+(?:\.\d+)?)\s*(?:kd|kwd|د\.?ك\.?|دينار)/i);
 if(budget)out.budget=Number(budget[1]);
 if(range&&(/kd|kwd|د\.?ك|دينار/i.test(amount)||awaiting==="budget")){out.budgetMin=Number(range[1]);out.budget=Number(range[2]);}
 else if(above&&(/kd|kwd|د\.?ك|دينار/i.test(amount)||awaiting==="budget")){out.budgetMin=Number(above[1]);out.budget=null;}
 else if(budget)delete out.budgetMin;
 if(/any budget|no budget|اي ميزانيه|اي ميزانية|بدون ميزانيه/u.test(q)){out.budget=null;delete out.budgetMin;}
 else if(awaiting==="budget"&&/^\d+(?:\.\d+)?$/.test(amount.trim()))out.budget=Number(amount);
 if(/lowest|cheapest|cheaper|more internet|more calls|longer validity|ارخص|اقل سعر/u.test(q)&&!out.showAll)out.showAll=false;
 if(/lowest|cheapest|cheaper|ارخص|اقل سعر/u.test(q))out.priority="price";
 else if(/more internet|more data|internet|انترنت|بيانات/u.test(q)&&!data)out.priority="data";
 if(/more calls|minutes|مكالمات|دقائق/u.test(q))out.priority="calls";
 if(/longer validity|validity|صلاحية|صلاحيه/u.test(q))out.priority="validity";
 if(/balanced|both|متوازن|الاثنين/u.test(q))out.priority="balanced";
 if(/streaming|البث/u.test(q))out.usage="streaming";
 if(/gaming|الالعاب|العاب/u.test(q))out.usage="gaming";
 if(/working from home|work from home|العمل من المنزل/u.test(q))out.usage="work";
 if(/family|عائله|العائلة/u.test(q))out.usage="family";
 const days=amount.match(/(\d+)\s*(?:days?|يوم|ايام|أيام)/i);
 if(days)out.days=Number(days[1]);
 else if(awaiting==="days"&&/^\d+$/.test(amount.trim()))out.days=Number(amount);
 if(/\besim\b|الكترونيه|إلكترونية/u.test(q))out.sim="esim";
 else if(/physical sim|شريحة عادية|شريحه عاديه/u.test(q))out.sim="physical";
 for(const key of ["budget","dataGb","days","minutes","validityDays"])if(out[key]!=null&&(!Number.isFinite(out[key])||out[key]<0||out[key]>100000))delete out[key];
 return out;
}
export function rankRecommendations(sources,prefs={}){
 let rows=sources.map(s=>({...s,details:{...s.details}}));
 if(prefs.budget!=null)rows=rows.filter(s=>{const price=sourcePrice(s);return price!=null&&price<=prefs.budget;});
 if(prefs.budgetMin!=null)rows=rows.filter(s=>{const price=sourcePrice(s);return price!=null&&price>=prefs.budgetMin;});
 /* A specific amount of data: show only the plan with exactly that amount (cheapest if several). If none has it,
    show just the two closest: the nearest above (listed first) and the nearest below. "Show cheaper" keeps the price list. */
 /* Lowest price: the two cheapest plans first; "Show more options" lists every plan by price. */
 if(prefs.priority==="price"){
  const price=s=>number(s.details?.price)??Infinity;
  const sorted=rows.sort((a,b)=>price(a)-price(b)||dataAmount(b.details?.data)-dataAmount(a.details?.data)||a.id.localeCompare(b.id));
  const list=prefs.showAll?sorted:sorted.slice(0,CHEAPEST_SHOWN);
  return list.map(s=>({...s,match:prefs.dataGb?(dataAmount(s.details?.data)>=prefs.dataGb?"meets_requested_data":"below_requested_data"):"preference_match"}));
 }
 if(prefs.priority==="calls"&&prefs.minutes)return nearestTo(rows,s=>minutesAmount(s.details?.minutes),prefs.minutes,"minutes",UNLIMITED_GB);
 /* Validity: plans with exactly that validity, cheapest first (three, or all with "Show more"); else the nearest. */
 if(prefs.priority==="validity"&&prefs.validityDays){
  const price=s=>number(s.details?.price)??Infinity,exact=rows.filter(s=>validityDays(s)===prefs.validityDays).sort((a,b)=>price(a)-price(b)||a.id.localeCompare(b.id));
  if(exact.length)return (prefs.showAll?exact:exact.slice(0,3)).map(s=>({...s,match:"exact_requested_validity"}));
  return nearestTo(rows,validityDays,prefs.validityDays,"validity");
 }
 if(prefs.dataGb&&!["price","calls","validity"].includes(prefs.priority)){
  const price=s=>number(s.details?.price)??Infinity,gb=s=>dataAmount(s.details?.data),want=prefs.dataGb;
  const tag=(s,match)=>({...s,match});
  const exact=rows.filter(s=>gb(s)===want||(want>=UNLIMITED_GB&&gb(s)===Infinity)).sort((a,b)=>price(a)-price(b)||a.id.localeCompare(b.id));
  if(exact.length)return [tag(exact[0],"exact_requested_data")];
  const above=rows.filter(s=>gb(s)>want).sort((a,b)=>gb(a)-gb(b)||price(a)-price(b)||a.id.localeCompare(b.id))[0];
  const below=rows.filter(s=>gb(s)>0&&gb(s)<want).sort((a,b)=>gb(b)-gb(a)||price(a)-price(b)||a.id.localeCompare(b.id))[0];
  return [above&&tag(above,"meets_requested_data"),below&&tag(below,"below_requested_data")].filter(Boolean);
 }
 const score=s=>{
  const data=dataAmount(s.details?.data),price=sourcePrice(s)??Infinity;
  if(prefs.priority==="price")return [price,-data];
  if(prefs.dataGb)return [data>=prefs.dataGb?0:1,Math.abs(data-prefs.dataGb),price];
  if(prefs.priority==="calls")return [-dataAmount(s.details?.minutes),price];
  if(prefs.priority==="validity")return [-(number(s.details?.validityMonths)||number(s.details?.validity)||0),price];
  return [price,-data];
 };
 rows.sort((a,b)=>{const aa=score(a),bb=score(b);for(let i=0;i<aa.length;i++){if(aa[i]!==bb[i])return aa[i]<bb[i]?-1:1;}return a.id.localeCompare(b.id);});
 const chosen=rows.slice(0,6);
 if(prefs.dataGb&&chosen.length&&!chosen.some(s=>dataAmount(s.details?.data)<prefs.dataGb)){
  const below=rows.find(s=>dataAmount(s.details?.data)<prefs.dataGb);
  if(below){if(chosen.length===6)chosen.pop();chosen.push(below);}
 }
 return chosen.map(s=>({...s,match:prefs.dataGb?(dataAmount(s.details?.data)>=prefs.dataGb?"meets_requested_data":"below_requested_data"):"preference_match"}));
}
const blankJourney=()=>({preferences:{},shownIds:[],selectedId:null,step:"discover",awaiting:null});
/* Tappable GB amounts for "How much internet?", taken from the real plans of that line type: up to five values
   spread from the smallest to the largest allowance, plus Unlimited when a plan offers it. */
export function gbChoices(rows,ar=false){
 const all=rows.map(s=>dataAmount(s.details?.data)).filter(v=>v>=5),unl=all.includes(Infinity);
 const out=popular(all.filter(Number.isFinite),unl?2:3).map(v=>ar?`${v} جيجا إنترنت`:`${v} GB internet`);
 if(unl)out.push(ar?"إنترنت غير محدود":"Unlimited internet");
 return [...out,OTHER_CHIP.dataGb[ar?1:0]];
}
export async function salesConversation({query,lang="en",history=[],state={activeDomain:null,journeys:{}},action,search,answer=answerFromKnowledge,model=true}){
 const ar=lang==="ar",q=normalizeQuery(query),next=structuredClone(state),actions=[];
 next.journeys||={};
 if(!action&&next.activeDomain&&/^(?:change (?:requirements|selection)|تغيير (?:المتطلبات|الاختيار))$/u.test(q))action={type:"change"};
 const respond=(text,sources=[],layout="answer",extra={})=>{
  const id=next.activeDomain,j=next.journeys[id];
  const result={answer:text,sources,layout,intent:{topic:id||"general",mode:"browse"},followups:[],actions,contractVersion:1,
   conversation:{domain:id,label:id?(ar?JOURNEY_DOMAINS[id].ar:JOURNEY_DOMAINS[id].label):null,step:j?.step||"answer",preferences:j?.preferences||{},pausedDomains:Object.keys(next.journeys).filter(k=>k!==id).map(k=>({id:k,label:ar?JOURNEY_DOMAINS[k].ar:JOURNEY_DOMAINS[k].label})),selectedId:j?.selectedId||null},
   evidence:{type:"captured_catalogue",live:false,notice:ar?"هذه بيانات محفوظة. يلزم التحقق من السعر والتوفر والأهلية قبل الشراء.":"Saved catalogue information. Price, availability and eligibility must be verified before purchase."},...extra};
  return {result:validateConversationResponse(result),state:next};
 };
 if(containsPrivateInput(query))return respond(privateInputReply(lang));
 if(/\bAK-\d{4}-\d{6,}\b/i.test(query)||/track.*(?:support|ticket)|(?:support|ticket).*status|تتبع.*(?:تذكر|طلب الدعم)|حالة.*تذكر/u.test(q))return respond(ar?"أدخل مرجع تذكرتك في النموذج. تظهر الحالة فقط للإيصالات التي أنشأتها في هذا المتصفح.":"Enter your ticket reference below. Status is available only for receipts created in this browser.",[],"answer",{uiComponent:"ticket_tracking",ticketReference:query.match(/\bAK-\d{4}-\d{6,}\b/i)?.[0]?.toUpperCase()||""});
 if(/\bORD-\d{4}-\d{6,}\b/i.test(query)||/track.*order|where.*order|order.*status|تتبع.*طلب|حالة.*طلب/u.test(q))return respond(ar?"استخدم نموذج تتبع الطلب أدناه. يلزم تسجيل الدخول أو التحقق المخصص للوصول إلى الطلب.":"Use the order tracking form below. Order access requires your signed-in session or the dedicated verification flow.",[],"answer",{uiComponent:"order_tracking"});
 if(/human|speak to (?:a |an )?(?:person|agent)|representative|موظف|ممثل خدمة|انشاء تذكره|create.*ticket/u.test(q))return respond(ar?"يمكنك إنشاء طلب دعم أدناه. لم يتم الاتصال بموظف مباشر؛ خدمة التحويل المباشر غير متصلة.":"You can create a support request below. A live agent has not been connected; live handover is unavailable.",[],"unavailable",{noAnswer:true});
 if(restrictedQuery(query)){const result=await answer({query,lang,history:[],model:false});return respond(result.answer,[],"answer");}
 if(action&&(!["select","continue","change","resume","reset"].includes(action.type)||Object.keys(action).some(k=>!["type","productId","domain"].includes(k))))throw fail("Choose one of the available actions.");
 if(action?.type==="reset"){next.activeDomain=null;next.journeys={};return respond(ar?"بدأنا محادثة جديدة. كيف أساعدك؟":"Sure, let's start fresh! What can I help you find today?");}
 if(/^(?:cancel|stop|never mind|الغاء|إلغاء|خلاص)$/u.test(q)&&!action){const previous=next.activeDomain;delete next.journeys[previous];next.activeDomain=null;return respond(ar?"ألغيت الاختيار في المحادثة. لم يتم إرسال طلب شراء أو خصم أي مبلغ.":"I've cleared your chat selection. No purchase order was submitted and no payment was taken.");}
 if(action?.type==="resume"){
  if(!JOURNEY_DOMAINS[action.domain]||!next.journeys[action.domain])throw fail("That journey is no longer available.",409);
  next.activeDomain=action.domain;
 }
 const lineChoice=next.activeDomain==="roaming"&&/^(?:prepaid|postpaid|مسبق الدفع|اجل الدفع)$/u.test(q);
 const domains=lineChoice?[]:detectDomains(q),natural=deterministicIntent(query,history);
 // General knowledge stays in the existing grounded engine; changing a product preference stays in its journey.
 const information=["greeting","casual","answer","steps","plan-explanation","comparison"].includes(natural.mode)&&!action;
 if(information){
  const result=await answer({query,lang,history:history.map(t=>({...t,text:redactConversationText(t.text)})),model});
  return respond(result.answer,result.sources||[],result.layout||"answer",{...result,actions:[],conversation:{domain:null,label:null,step:"answer",preferences:{},pausedDomains:[],selectedId:null}});
 }
 if(domains.length&&!action){
  const primary=domains.includes("devices")&&/with|and|مع|و باقه/u.test(q)?"devices":domains[0];
  if(next.activeDomain!==primary)next.activeDomain=primary;
  next.journeys[primary]||=blankJourney();
 }
 const id=next.activeDomain,policy=JOURNEY_DOMAINS[id];
 if(!policy){if(action)throw fail("Start a journey and choose from its current options.",409);const result=await answer({query,lang,history,model});return respond(result.answer,result.sources||[],result.layout||"answer",result);}
 const j=next.journeys[id]||=blankJourney();
 if(lineChoice)j.preferences.lineType=/prepaid|مسبق/u.test(q)?"prepaid":"postpaid";
 if(id==="roaming"&&/\bprepaid\b|مسبق/u.test(q))j.preferences.lineType="prepaid";
 else if(id==="roaming"&&/\bpostpaid\b|اجل الدفع/u.test(q))j.preferences.lineType="postpaid";
 if(action?.type==="change"){j.step="discover";j.awaiting=policy.question;j.selectedId=null;}
 const previousPreferences=JSON.stringify(j.preferences);
 j.preferences=extractPreferences(query,j.preferences,j.awaiting);
 if(!action&&JSON.stringify(j.preferences)!==previousPreferences)j.selectedId=null;
 if(action?.type==="select"){
  if(typeof action.productId!=="string"||!j.shownIds.includes(action.productId))throw fail("Choose a product from the current results.",409);
  j.selectedId=action.productId;j.step="selected";
 }
 if(action?.type==="continue"){
  if(!j.selectedId)throw fail("Choose a product before continuing.",409);
  j.step="blocked";
  actions.push({type:"change",label:ar?"تغيير الاختيار":"Change selection"});
  return respond(ar?"اختيار رائع! اضغط «متابعة» على بطاقة الباقة لإكمال طلبك أونلاين. وإذا تفضّل، نقدر ننشئ لك تذكرة ويتواصل معك فريقنا لإتمام الطلب.":"Great choice! Tap Continue on the plan card to complete your order online. Or, if you prefer, we can create a ticket and our team will call you to finish it.",[],"unavailable",{noAnswer:true,blockedBy:["verified_identity","live_price_stock_eligibility","approved_checkout"]});
 }
 // These are discovery values only: the retrieval engine validates actual destination coverage and denominations.
 if(["roaming","traveller"].includes(id)){
  const destinations=await roamingDestinations(query);
  if(destinations.length)j.preferences.destinations=destinations;
 }
 if(j.awaiting==="brand"&&q.length>=2)j.preferences.brand=query.slice(0,60);
 if(j.awaiting==="category"&&q.length>=2)j.preferences.category="partners";
 let missing=action?.type==="change"?policy.question:null;
 const all=/\b(?:all|show all|browse|see all)\b|كل الباقات|جميع|عرض الكل/u.test(q);
 if(!missing&&!all&&!action){
  if(salesDomains.has(id))missing=!j.preferences.priority&&!j.preferences.dataGb&&j.preferences.budget===undefined?"priority":j.preferences.priority==="data"&&!j.preferences.dataGb?"dataGb"
   :j.preferences.priority==="calls"&&!j.preferences.minutes?"minutes":j.preferences.priority==="validity"&&!j.preferences.validityDays&&id==="prepaid"?"validity":null;
  else if(homeDomains.has(id))missing=!j.preferences.usage?"usage":j.preferences.budget===undefined?"budget":null;
  else if(["devices","zeed"].includes(id)){const named=/iphone|samsung|galaxy|huawei|honor|ipad|pixel/u.test(q)||j.preferences.modelId||j.preferences.brand;
   missing=named?null:!j.preferences.deviceCat?"deviceCat":j.preferences.budget===undefined?"budget":null;}
  else if(["roaming","traveller"].includes(id))missing=!j.preferences.destinations?.length?"destination":!j.preferences.days?"days":id==="roaming"&&!j.preferences.lineType?"lineType":null;
  else if(id==="vouchers")missing=!j.preferences.brand&&!/itunes|playstation|psn|xbox|netflix|nintendo|steam|google play|apple/u.test(q)?"brand":null;
  else if(id==="qitaf")missing=!j.preferences.category?"category":null;
 }
 if(missing){const first=!j.welcomed;j.welcomed=true;j.awaiting=missing;j.step="discover";const question=QUESTIONS[missing];
  // first question of a journey opens warmly for that product; later ones already acknowledge the answer in their wording
  const opener=first&&OPENERS[id]?`${OPENERS[id][ar?1:0]} `:"";
  // with an opener, drop the question's own exclamation lead-in so the welcome isn't said twice
  const other=OTHER_PROMPT[missing]&&/other amount|other duration|another amount|كمية اخرى|كمية أخرى|عدد اخر|عدد آخر|مدة اخرى|مدة أخرى/iu.test(query);
  if(other)return respond(OTHER_PROMPT[missing][ar?1:0],[],"clarification",{clarification:true,followups:[]});
  let asked=opener?question[ar?"ar":"en"].replace(/^[^.!?؟]*!\s*/u,""):question[ar?"ar":"en"];
  const dcat=missing==="budget"&&["devices","zeed"].includes(id)&&DEVICE_CATEGORIES.find(c=>c.id===j.preferences.deviceCat);
  if(dcat)asked=ar?`اختيار ممتاز! كم ميزانيتك لـ${dcat.one[1]}؟ اختر نطاقاً أو اكتب المبلغ اللي يناسبك.`:`Great choice! What budget do you have in mind for your new ${dcat.one[0]}? Pick a range or type an amount.`;
  let chips=question.options.filter(o=>!(missing==="priority"&&id!=="prepaid"&&o[0]==="Longer validity")).map(o=>o[ar?1:0]); // only prepaid has validity choices
  if(missing==="deviceCat"||(missing==="budget"&&["devices","zeed"].includes(id))){const rows=(search?await search(policy.query,lang,100):await publicCatalogueSources(lang)).filter(s=>sourceDomain(s,id));
   if(missing==="deviceCat")chips=DEVICE_CATEGORIES.filter(c=>rows.some(s=>c.codes.includes(String(s.category).toUpperCase()))).map(c=>c[ar?"ar":"en"]);
   else{const cat=DEVICE_CATEGORIES.find(c=>c.id===j.preferences.deviceCat);chips=budgetChoices(cat?rows.filter(s=>cat.codes.includes(String(s.category).toUpperCase())):rows,ar);}}
  if(["dataGb","minutes","validity"].includes(missing)){const rows=(search?await search(policy.query,lang,100):await publicCatalogueSources(lang)).filter(s=>sourceDomain(s,id));
   chips=missing==="dataGb"?gbChoices(rows,ar):missing==="minutes"?minutesChoices(rows,ar):validityChoices(rows,ar);}
  return respond(opener+asked,[],"clarification",{clarification:true,followups:chips});}
 j.awaiting=null;
 const context=[policy.query,j.preferences.destinations?.map(d=>d.name).join(" "),j.preferences.brand,j.preferences.budget!=null?`budget up to ${j.preferences.budget} KD`:""].filter(Boolean).join(" ");
 const rows=search?await search(context,lang,100):await publicCatalogueSources(lang);
 let candidates=rows.filter(s=>sourceDomain(s,id));
 if(["devices","zeed"].includes(id)&&j.preferences.deviceCat&&!j.preferences.modelId){const cat=DEVICE_CATEGORIES.find(c=>c.id===j.preferences.deviceCat);if(cat)candidates=candidates.filter(s=>cat.codes.includes(String(s.category).toUpperCase()));}
 if(["devices","zeed"].includes(id)){
  const exact=candidates.filter(s=>q.includes(normalizeQuery(s.title))).sort((a,b)=>b.title.length-a.title.length);
  if(exact.length)j.preferences.modelId=exact[0].id;
  if(j.preferences.modelId)candidates=candidates.filter(s=>s.id===j.preferences.modelId);
  else{const brand=q.match(/iphone|samsung|huawei|honor|ipad/u)?.[0];if(brand)j.preferences.brand=brand;if(j.preferences.brand)candidates=candidates.filter(s=>normalizeQuery(s.title).includes(j.preferences.brand));}
 }
 if(id==="vouchers"){
  const brand=q.match(/itunes|playstation|xbox|netflix|psn/u)?.[0];if(brand)j.preferences.brand=brand;
  if(j.preferences.brand)candidates=candidates.filter(s=>normalizeQuery(s.title).includes(normalizeQuery(j.preferences.brand)));
 }
 if(id==="traveller"){j.step="blocked";return respond(ar?"لم أتحقق من كتالوج شرائح eSIM للسفر إلى الخارج. لن أعرض باقات محلية أو شرائح زوار الكويت على أنها صالحة لوجهتك. يمكننا إنشاء طلب مساعدة.":"I couldn't verify an outbound traveller eSIM catalogue. I won't present local plans or Kuwait visitor SIMs as coverage for your destination. You can create a support request.",[],"unavailable",{noAnswer:true,blockedBy:["traveller_esim_catalogue","esim_fulfilment"]});}
 // Roaming needs the existing destination-specific engine; never infer coverage from a matching page title.
 if(id==="roaming"){
  const result=await answer({query:`${policy.query} ${j.preferences.destinations?.map(d=>d.name).join(" ")||query} ${j.preferences.days||""} days ${j.preferences.lineType||""}`,lang,history,model});
  result.sources=(result.sources||[]).filter(s=>s.kind==="plan"&&(!j.preferences.days||number(s.details?.validity)>=j.preferences.days)&&(!j.preferences.destinations?.length||j.preferences.destinations.every(d=>(s.details?.countryCodes||[]).map(String).includes(String(d.code)))));
  if(!result.sources.length&&!result.clarification){j.step="blocked";return respond(ar?"لم أجد باقة تؤكد تغطية كل وجهاتك ومدة رحلتك في البيانات المحفوظة.":"I couldn't confirm a bundle covering all your destinations and trip duration in the saved data.",[],"unavailable",{noAnswer:true});}
  j.step="recommend";j.shownIds=(result.sources||[]).map(s=>s.id);
  return respond(result.answer,result.sources||[],result.layout||"answer",result);
 }
 const sources=rankRecommendations(candidates,j.preferences);
 if(j.selectedId){
  const selected=candidates.find(s=>s.id===j.selectedId);
  if(!selected){j.selectedId=null;j.step="recommend";return respond(ar?"لم أعد أجد هذا الخيار. اختر من النتائج الحالية.":"I couldn't confirm that selection. Please choose from the current results.",sources,"answer");}
  actions.push({type:"continue",label:ar?"متابعة":"Continue"},{type:"change",label:ar?"تغيير الاختيار":"Change selection"});
  return respond(ar?`اخترت ${selected.title}. راجع المزايا والشروط أدناه. هل ترغب بالمتابعة؟`:`You've selected ${selected.title}. Review its benefits and terms below. Would you like to continue?`,[selected],({plan:"plans",device:"devices",voucher:"vouchers",partner:"partners"})[selected.kind]||"answer");
 }
 if(!sources.length){j.step="blocked";return respond(ar?"لم أجد خياراً مؤكداً يطابق هذه المتطلبات في البيانات المحفوظة. يمكنك تعديل طلبك أو إنشاء طلب مساعدة.":"I couldn't find an exact match for that just now, but we'd love to help! Try changing your requirements, or I can create a request and our team will call you with the best offer.",[],"unavailable",{noAnswer:true});}
 j.step="recommend";j.shownIds=sources.map(s=>s.id);
 for(const s of sources.slice(0,10))actions.push({type:"select",productId:s.id,label:ar?`اختيار ${s.title}`:`Select ${s.title}`});
 let text=ar?"أخبار حلوة! هذه أفضل الخيارات لك من أحدث عروضنا. اضغط على اللي يعجبك وأجهزه لك هنا مباشرة.":"Great news! Here are the best matches for you from our latest offers. Tap the one you like and I'll set it up for you right here.";
 if(j.preferences.dataGb&&j.preferences.priority!=="price"){const unl=j.preferences.dataGb>=UNLIMITED_GB,gb=unl?(ar?"إنترنت غير محدود":"unlimited internet"):(ar?`${j.preferences.dataGb} جيجابايت من الإنترنت`:`${j.preferences.dataGb} GB of internet`);
  text=sources.some(s=>s.match==="exact_requested_data")?(ar?`أخبار حلوة! عندنا باقة فيها ${gb}${unl?"":" بالضبط"}. اضغط عليها وأجهزها لك بخطوات بسيطة.`:`Good news! We have a plan with ${unl?"":"exactly "}${gb} for you. Tap it and I'll get you set up in a few steps.`)
   :sources.length>1?(ar?`لا توجد باقة فيها ${gb} بالضبط، فهذه أقرب باقتين: الأعلى مباشرة والأقل مباشرة.`:`We don't have exactly ${gb}, but these two come closest: one gives you a little more, one a little less. Tap the one that suits you best.`)
   :(ar?`لا توجد باقة فيها ${gb} بالضبط، وهذه أقرب باقة متاحة.`:`We don't have exactly ${gb}, but this one comes closest and is great value. Tap it to continue.`);}
 else if(j.preferences.dataGb)text+=ar?` طلبت ${j.preferences.dataGb} جيجابايت؛ الخيارات الأقل من طلبك موضحة بوضوح.`:` You asked for ${j.preferences.dataGb} GB; options below that amount are labelled.`;
 const P=j.preferences,fmt=v=>Number(v).toLocaleString("en");
 if(["devices","zeed"].includes(id)&&!P.modelId){const c=DEVICE_CATEGORIES.find(x=>x.id===P.deviceCat),PLURAL={phones:"smartphones",tablets:"tablets",accessories:"accessories & wearables",routers:"routers & Wi-Fi devices",displays:"TVs & displays",gaming:"gaming consoles"};
  const brand=P.brand&&({iphone:"iPhones",ipad:"iPads",samsung:"Samsung devices",galaxy:"Samsung Galaxy devices",huawei:"Huawei devices",honor:"HONOR devices"})[P.brand];
  const name=ar?(c?c.ar:"الأجهزة"):brand||(c?PLURAL[c.id]:"devices");
  const range=P.budgetMin!=null&&P.budget!=null?(ar?` من ${P.budgetMin} إلى ${P.budget} د.ك`:` between KD ${P.budgetMin} and KD ${P.budget}`):P.budgetMin!=null?(ar?` فوق ${P.budgetMin} د.ك`:` above KD ${P.budgetMin}`):P.budget!=null?(ar?` حتى ${P.budget} د.ك`:` up to KD ${P.budget}`):"";
  text=ar?`أخبار حلوة! هذه أفضل ${name}${range} عندنا. اضغط على أي جهاز لتشوف الألوان والسعات والأسعار.`:`Great news! Here are our best ${name}${range}. Tap any device to see colours, storage and prices.`;}
 if(P.priority==="price"&&salesDomains.has(id))
  text=P.showAll?(ar?"بكل سرور! هذه كل باقاتنا مرتبة من الأقل سعراً. اضغط على أي باقة وأجهزها لك هنا مباشرة.":"Of course! Here are all our plans, from the lowest price up. Tap any plan and I'll set it up for you right here.")
   :(ar?"أكيد! هذه أوفر باقتين عندنا، قيمة ممتازة بأقل سعر. تبي تشوف خيارات أكثر؟":"Sure! Here are our two best-value plans at the lowest prices. Want to see more options?");
 else if(P.priority==="calls"&&P.minutes){const unl=P.minutes>=UNLIMITED_GB,m=unl?(ar?"دقائق محلية غير محدودة":"unlimited local minutes"):(ar?`${fmt(P.minutes)} دقيقة محلية`:`${fmt(P.minutes)} local minutes`);
  text=sources.some(s=>s.match==="exact_requested_minutes")?(ar?`أخبار حلوة! عندنا باقة فيها ${m}${unl?"":" بالضبط"}. اضغط عليها وأجهزها لك بخطوات بسيطة.`:`Good news! We have a plan with ${unl?"":"exactly "}${m} for you. Tap it and I'll get you set up in a few steps.`)
   :(ar?`ما عندنا ${m} بالضبط، لكن هذه الأقرب لطلبك. اضغط على اللي يناسبك.`:`We don't have exactly ${m}, but these come closest: one gives you a little more, one a little less. Tap the one that suits you.`);}
 else if(P.priority==="validity"&&P.validityDays){const d=ar?`${P.validityDays} يوم`:`${P.validityDays} days`;
  text=sources.some(s=>s.match==="exact_requested_validity")?(P.showAll?(ar?`بكل سرور! هذه كل الباقات بصلاحية ${d}، من الأقل سعراً.`:`Of course! Here are all our plans valid for ${d}, lowest price first. Tap the one you like.`):(ar?`ممتاز! هذه أفضل الباقات بصلاحية ${d}، من الأقل سعراً. اضغط على اللي يعجبك.`:`Excellent! Here are our best plans valid for ${d}, lowest price first. Tap the one you like and I'll set it up.`))
   :(ar?`ما عندنا صلاحية ${d} بالضبط، لكن هذه الأقرب. اضغط على اللي يناسبك.`:`We don't have exactly ${d}, but these come closest. Tap the one that suits you.`);}
 if(homeDomains.has(id))text+=ar?" تغطية عنوانك غير مؤكدة حتى إجراء فحص التغطية المعتمد.":" Coverage at your address remains unverified until an approved coverage check.";
 // "Show more options" whenever the list was shortened on purpose (lowest price, validity)
 const shortened=!P.showAll&&((P.priority==="price"&&salesDomains.has(id)&&candidates.length>sources.length)||(P.priority==="validity"&&sources.length===3&&sources.every(s=>s.match==="exact_requested_validity")));
 const followups=shortened?(ar?["عرض المزيد من الخيارات","تغيير المتطلبات"]:["Show more options","Change requirements"]):(ar?["عرض خيارات أرخص","تغيير المتطلبات"]:["Show cheaper options","Change requirements"]);
 return respond(text,sources,({plan:"plans",device:"devices",voucher:"vouchers",partner:"partners"})[sources[0].kind]||"answer",{followups});
}

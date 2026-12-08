/* Text and small helpers for the AK-home3 consultant UI (HumanChat.js). Pure: tested by scripts/consultant-ui.test.mjs. */
export const T={
 en:{launcher:"Let's talk",available:"Conversation available",dialog:"stc AI digital consultant",role:"Digital consultant · AI-powered",switchLang:"التبديل إلى العربية",options:"Conversation options",restore:"Restore chat size",expand:"Expand chat",minimize:"Minimize chat",
  headline:"Welcome to a smarter stc experience.",intro:"I'm your stc digital consultant. Whether you're looking for a new device, the right mobile plan, faster home internet or help with your existing services, I'm here to help you find the right solution.",
  trust:"Answers come from stc's published website content. Prices are checked before they're shown.",
  starters:[{label:"Find my perfect smartphone",prompt:"I need a new phone"},{label:"Recommend a mobile plan",prompt:"Help me choose the right mobile plan"},{label:"Explore the latest offers",prompt:"What are the latest offers?"},{label:"Find the right home internet",prompt:"I need home internet"},{label:"Help me with roaming",prompt:"I'm travelling soon and need roaming"},{label:"Compare products and plans",prompt:"Help me compare plans"},{label:"Manage my existing services",prompt:"Recharge or pay my bill"},{label:"Get customer support",prompt:"I need help from customer support"}],
  continueWith:x=>`Continue with ${x}`,myDevice:"my device",welcomeBack:"Welcome back!",backDevice:x=>`Would you like to continue with the ${x} where we left off?`,backGeneral:"Would you like to continue where we left off?",continueBtn:"Continue",startNew:"Start a new conversation",
  you:"You",comparison:"Comparison",feature:"Feature",sources:n=>`Website sources (${n})`,copy:"Copy",copied:"Copied.",copyOff:"Copy unavailable in this browser.",helpful:"Helpful",unhelpful:"Not helpful",helpfulLabel:"Helpful answer",unhelpfulLabel:"Unhelpful answer",retry:"Try again",contactSupport:"Contact support",
  supportTitle:"Let's get you to the right person",supportLead:"I'll pass on a summary of our conversation so you don't have to explain again.",createTicket:"Create a support request",call102:"Call 102",
  sendFailed:"Your message could not be sent.",slow:"The reply took too long. Please retry your message.",orderLatest:"Here's the latest on your order.",
  saveDevice:"Save this conversation on this device",saveHint:"Shared device? Leave this off. Replies use the AI service; support requests are stored separately.",demoVerify:"Try demo identity verification",summarize:"Please summarize our conversation so far.",summarizeBtn:"Summarize conversation",clear:"Delete conversation & start new",endBtn:"End chat",readAloud:"Read replies aloud",
  demoTitle:"Local identity demo",demoLead:"No SMS or Kuwait Mobile ID request is sent. Use test details only; the OTP is 1234. This does not confirm real account eligibility.",demoSigned:n=>`Demo signed in as ${n}. Product and offer eligibility still need an authorized stc service.`,demoDone:"Demo verification complete. Real account eligibility remains unavailable.",closeVerify:"Close verification",
  ended:"This conversation has ended. Start a new conversation whenever you're ready.",newChat:"New conversation",yourMessage:"Your message",placeholder:"Ask me anything about stc…",stopMic:"Stop microphone",voice:"Voice input",send:"Send ↑",disclaimer:"stc AI is an AI consultant and can make mistakes. Check linked terms before purchasing.",
  voiceOff:"Voice input is unavailable. You can type your message.",micDenied:"Please allow microphone access or type your message.",thanksFeedback:"Thank you for your feedback.",feedbackFailed:"Feedback could not be saved. Please try again.",thanksRating:"Thank you! Your rating helps us improve.",
  endTitle:"End of conversation",endCheck:"Before you go: did I help with everything you needed today?",endYes:"Yes, all done",endNo:"I still need help",endThanks:"I'm glad I could help today.",endLead:"Here's a quick summary of our conversation.",topics:"We talked about",selected:"Your selection",pending:"Still to do",resumePurchase:"Continue my purchase",
  rate:"How was your experience?",comment:"Anything we could do better? (optional)",sendFeedback:"Send feedback",keepChatting:"Keep chatting",backToSite:"Return to the website",goodbye:"Thank you for choosing stc. I'm here whenever you need me.",
  topicNames:{device:"Device purchase",pay:"Recharge & bills",orders:"Order tracking",plan:"Plans",voucher:"Vouchers & gift cards",guide:"Help & FAQs",page:"stc services",support:"Customer support",partner:"Qitaf partners",roaming:"Roaming"},
  pendingText:{payment:id=>`Order ${id} is reserved and waiting for payment.`,cart:"Your cart is ready. Continue to payment when you're ready.",offers:"Choose how you'd like to pay for your device.",verify:"Verify your number to see your offers.",options:"Pick the storage, colour and purchase option."},
  agentLabel:"stc team",
  telesalesIntro:"Sure! We'll be happy to assist you and provide you with the best possible offer. Please share your details below, and our telesales team will get in touch with you.",telesalesDraft:(q,sel)=>[q&&`My question: ${q}`,sel&&`Selected: ${sel}`].filter(Boolean).join("\n"),leadIntro:x=>`Happy to arrange that. Leave your details for “${x}” and the stc sales team will contact you.`,leadWhich:"Which of these are you interested in?",registerInterest:x=>`Register your interest: ${x}`,
  lead:{required:"Required",consent:"By submitting, you agree that stc may contact you about this request.",preview:"Preview: saved for the stc sales team in this local system; not yet sent to stc's lead system.",sending:"Sending…",refLabel:"Your reference",failTitle:"Sorry!",retry:"Try again",fix:"Please check the highlighted fields.",choose:"Choose",defaultOk:"Thank you for your interest.",defaultOkText:"We have received your request and our stc sales agent will contact you shortly.",defaultFail:"We could not process your request. Please try again later."}},
 ar:{launcher:"تحدث معنا",available:"توجد محادثة",dialog:"مستشار stc الرقمي",role:"مستشار رقمي · مدعوم بالذكاء الاصطناعي",switchLang:"Switch to English",options:"خيارات المحادثة",restore:"تصغير النافذة",expand:"تكبير النافذة",minimize:"إخفاء المحادثة",
  headline:"مرحباً بك في تجربة stc أذكى.",intro:"أنا مستشارك الرقمي من stc. سواء كنت تبحث عن جهاز جديد أو الباقة المناسبة أو إنترنت منزلي أسرع أو مساعدة في خدماتك الحالية، أنا هنا لأساعدك في الوصول إلى الحل المناسب.",
  trust:"الإجابات من محتوى موقع stc المنشور، ويتم التحقق من الأسعار قبل عرضها.",
  starters:[{label:"ابحث عن هاتفي المثالي",prompt:"أبي تلفون جديد"},{label:"اقترح لي باقة",prompt:"ساعدني أختار الباقة المناسبة"},{label:"أحدث العروض",prompt:"ما هي أحدث العروض؟"},{label:"إنترنت منزلي مناسب",prompt:"أحتاج إنترنت للبيت"},{label:"ساعدني في التجوال",prompt:"مسافر قريباً وأحتاج تجوال"},{label:"قارن الأجهزة والباقات",prompt:"ساعدني أقارن الباقات"},{label:"إدارة خدماتي",prompt:"أبي أشحن أو أدفع فاتورتي"},{label:"خدمة العملاء",prompt:"أحتاج مساعدة من خدمة العملاء"}],
  continueWith:x=>`متابعة مع ${x}`,myDevice:"جهازي",welcomeBack:"أهلاً بعودتك!",backDevice:x=>`هل تود متابعة طلب ${x} من حيث توقفنا؟`,backGeneral:"هل تود المتابعة من حيث توقفنا؟",continueBtn:"متابعة",startNew:"بدء محادثة جديدة",
  you:"أنت",comparison:"مقارنة",feature:"الميزة",sources:n=>`مصادر من الموقع (${n})`,copy:"نسخ",copied:"تم النسخ.",copyOff:"النسخ غير متاح في هذا المتصفح.",helpful:"مفيد",unhelpful:"غير مفيد",helpfulLabel:"إجابة مفيدة",unhelpfulLabel:"إجابة غير مفيدة",retry:"إعادة المحاولة",contactSupport:"تواصل مع الدعم",
  supportTitle:"دعني أوصلك بالشخص المناسب",supportLead:"سأرسل ملخصاً لمحادثتنا حتى لا تحتاج لإعادة الشرح.",createTicket:"إنشاء طلب دعم",call102:"اتصل 102",
  sendFailed:"تعذر إرسال رسالتك.",slow:"استغرق الرد وقتاً طويلاً. يرجى إعادة المحاولة.",orderLatest:"إليك آخر تحديث لطلبك.",
  saveDevice:"حفظ المحادثة على هذا الجهاز",saveHint:"إذا كان الجهاز مشتركاً فاترك هذا الخيار معطلاً.",demoVerify:"تجربة التحقق من الهوية",summarize:"لخّص محادثتنا حتى الآن من فضلك.",summarizeBtn:"تلخيص المحادثة",clear:"حذف المحادثة والبدء من جديد",endBtn:"إنهاء المحادثة",readAloud:"قراءة الردود بصوت عالٍ",
  demoTitle:"تجربة تحقق محلية",demoLead:"لا يتم إرسال رسالة نصية أو طلب هوية. استخدم بيانات تجريبية فقط؛ رمز التحقق 1234.",demoSigned:n=>`تم تسجيل الدخول التجريبي باسم ${n}.`,demoDone:"اكتمل التحقق التجريبي.",closeVerify:"إغلاق التحقق",
  ended:"انتهت هذه المحادثة. ابدأ محادثة جديدة متى شئت.",newChat:"محادثة جديدة",yourMessage:"رسالتك",placeholder:"اسألني أي شيء عن stc…",stopMic:"إيقاف الميكروفون",voice:"إدخال صوتي",send:"إرسال",disclaimer:"stc AI مستشار يعمل بالذكاء الاصطناعي وقد يخطئ. راجع الشروط المرفقة قبل الشراء.",
  voiceOff:"الإدخال الصوتي غير متاح. يمكنك كتابة رسالتك.",micDenied:"يرجى السماح باستخدام الميكروفون أو كتابة رسالتك.",thanksFeedback:"شكراً لملاحظاتك.",feedbackFailed:"تعذر حفظ الملاحظات. حاول مرة أخرى.",thanksRating:"شكراً لك! تقييمك يساعدنا على التحسين.",
  endTitle:"نهاية المحادثة",endCheck:"قبل أن تغادر: هل ساعدتك في كل ما تحتاجه اليوم؟",endYes:"نعم، انتهيت",endNo:"ما زلت أحتاج مساعدة",endThanks:"سعيد بأنني استطعت مساعدتك اليوم.",endLead:"إليك ملخصاً سريعاً لمحادثتنا.",topics:"تحدثنا عن",selected:"اختيارك",pending:"المتبقي",resumePurchase:"متابعة الشراء",
  rate:"كيف كانت تجربتك؟",comment:"هل من اقتراح للتحسين؟ (اختياري)",sendFeedback:"إرسال التقييم",keepChatting:"متابعة المحادثة",backToSite:"العودة إلى الموقع",goodbye:"شكراً لاختيارك stc. أنا هنا متى احتجتني.",
  topicNames:{device:"شراء جهاز",pay:"الشحن والفواتير",orders:"تتبع الطلب",plan:"الباقات",voucher:"القسائم وبطاقات الهدايا",guide:"المساعدة والأسئلة الشائعة",page:"خدمات stc",support:"خدمة العملاء",partner:"شركاء قطاف",roaming:"التجوال"},
  pendingText:{payment:id=>`الطلب ${id} محجوز بانتظار الدفع.`,cart:"سلتك جاهزة. تابع إلى الدفع متى شئت.",offers:"اختر طريقة الدفع لجهازك.",verify:"تحقق من رقمك لعرض العروض المتاحة لك.",options:"اختر السعة واللون وطريقة الشراء."},
  agentLabel:"فريق stc",
  telesalesIntro:"بكل سرور! يسعدنا مساعدتك وتقديم أفضل عرض مناسب لك. شارك بياناتك أدناه وسيتواصل معك فريق المبيعات الهاتفية.",telesalesDraft:(q,sel)=>[q&&`سؤالي: ${q}`,sel&&`اختياري: ${sel}`].filter(Boolean).join("\n"),leadIntro:x=>`بكل سرور. اترك بياناتك لـ «${x}» وسيتواصل معك فريق مبيعات stc.`,leadWhich:"أي منها يهمك؟",registerInterest:x=>`سجّل اهتمامك: ${x}`,
  lead:{required:"مطلوب",consent:"بإرسال النموذج، توافق على تواصل stc معك بخصوص هذا الطلب.",preview:"نسخة تجريبية: يُحفظ الطلب لفريق مبيعات stc في هذا النظام المحلي ولم يُرسل بعد إلى نظام stc.",sending:"جارٍ الإرسال…",refLabel:"رقمك المرجعي",failTitle:"عذراً!",retry:"إعادة المحاولة",fix:"يرجى مراجعة الحقول المظللة.",choose:"اختر",defaultOk:"شكراً لاهتمامك.",defaultOkText:"استلمنا طلبك وسيتواصل معك أحد مندوبي مبيعات stc قريباً.",defaultFail:"تعذرت معالجة طلبك. حاول مرة أخرى لاحقاً."}}
};
export const progressLines={en:["Understanding your question…","Checking the stc catalogue…","Verifying prices and details…","Putting together the best answer…"],ar:["أفهم سؤالك…","أبحث في كتالوج stc…","أتحقق من الأسعار والتفاصيل…","أجهز لك أفضل إجابة…"]};
/* Kuwait local time decides the greeting; a returning signed-in customer is greeted by name. */
export function greet(lang,now=new Date(),name=""){
 const hour=Number(new Intl.DateTimeFormat("en-GB",{hour:"numeric",hourCycle:"h23",timeZone:"Asia/Kuwait"}).format(now));
 const period=hour>=5&&hour<12?0:hour>=12&&hour<17?1:2,who=String(name||"").trim();
 if(lang==="ar")return `${period===0?"صباح الخير":"مساء الخير"}${who?` يا ${who}`:""}! كيف أقدر أساعدك اليوم؟`;
 return `${["Good morning","Good afternoon","Good evening"][period]}${who?`, ${who}`:""}! How can I help you today?`;
}
/* Journey change → analytics event (HumanChat.step). */
export const FUNNEL_FOR_STEP=[["brand","product_viewed"],["route","product_selected"],["capacity","device_capacity_selected"],["colour","device_colour_selected"],["customer","customer_type_selected"],["me","authentication_completed"],["me","eligibility_checked"],["purchase","plan_selected"],["quote","add_to_cart"]];
const WIDGET_TOPIC={brands:"device",models:"device",variant:"device",customer:"device",signin:"device",offers:"device",cart:"device",payment:"device",confirmation:"device",orders:"orders",pay:"pay",paylink:"pay",support:"support"};
/* End-of-chat summary: topics covered, what's selected, what's still pending. Built from the chat itself, no model call. */
export function journeySummary(messages,journey,catalogue,lang="en"){
 const t=T[lang==="ar"?"ar":"en"],topics=[];
 for(const m of messages){if(m.role!=="assistant")continue;const k=m.widget?WIDGET_TOPIC[m.widget.type]:m.result?.escalate?"support":m.result?.sources?.[0]?.category==="roaming"?"roaming":m.result?.intent;const name=t.topicNames[k];if(name&&!topics.includes(name))topics.push(name);}
 const d=(catalogue||[]).find(x=>x.route===journey.route);
 const selected=d?[d.title,journey.capacity,journey.colour,journey.purchase?.type==="plan"?journey.quote?.purchase?.planName:journey.purchase?.type].filter(Boolean).join(" · "):"";
 const pending=journey.order&&!journey.order.paid?t.pendingText.payment(journey.order.id):journey.quote?t.pendingText.cart:journey.me&&d?t.pendingText.offers:journey.customer&&d?t.pendingText.verify:d?t.pendingText.options:"";
 return {topics:topics.slice(0,5),selected,pending};
}

/* ---------- website lead forms (LeadForm.js) ---------- */
const LEAD_EN=/\b(interested|interest|register|sign me up|call me|call back|callback|contact me|reach me|get in touch|enquir\w*|inquir\w*|request (?:a )?(?:call|callback|info\w*|details)|book|reserve|pre ?order|apply|leave my (?:details|number))\b/i;
const LEAD_AR=/(مهتم|اهتمام|سجل|سجلني|تسجيل|تواصلوا|تواصل معي|اتصلوا|كلموني|احجز|حجز|اطلب)/;
const LEAD_STOP=new Set("the a an i im am in for about me my to of on with and stc form plan plans offer offers deal deals new want would like interest interested register please call back callback contact request can you is it get need more info information details be your this that our any some".split(" "));
// Arabic: drop the article "ال" and common prefixes; a few shared words map both ways so "الألياف" finds the fiber form
const SYN={"الياف":"fiber","فايبر":"fiber","fibre":"fiber","راوتر":"router","راوترات":"router","روتر":"router","تلفزيون":"tv","تلفزيونات":"tv","تلفاز":"tv","عائلة":"family","العائلة":"family","عائلي":"family","زيد":"zeed","فوز":"foz","موظف":"employee","الموظفين":"employee","staff":"employee"};
const tokens=s=>String(s||"").toLowerCase().replace(/[أإآ]/g,"ا").replace(/([a-z])(\d)/g,"$1 $2").split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>1).map(w=>w.replace(/(?<=[a-z]{3})s$/,"").replace(/^(?:وال|بال|لل|ال)(?=[\u0600-\u06FF]{3})/,"")).flatMap(w=>SYN[w]?[w,SYN[w]]:[w]);
export const wantsLead=q=>LEAD_EN.test(q)||LEAD_AR.test(q);
/* The form the customer means: words of the form's title, id, page and dropdown options. Ties → ask which. */
export function matchLeadForm(query,forms=[]){
 if(!wantsLead(query))return null;
 const asked=tokens(query).filter(w=>!LEAD_STOP.has(w));if(!asked.length)return null;
 const scored=forms.map(f=>{const bag=new Set(tokens([f.label,f.title,f.id,f.page.split("/").pop(),...f.fields.flatMap(x=>x.options)].join(" ")));const label=new Set(tokens(f.label));
  return {f,score:asked.filter(w=>bag.has(w)).length*2+asked.filter(w=>label.has(w)).length};}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 if(!scored.length)return null;
 const top=scored.filter(x=>x.score===scored[0].score).map(x=>x.f);
 return top.length===1?{form:top[0]}:{choices:top.slice(0,6)};
}
/* A form whose page is one of the answer's sources ("register your interest" under an AI answer). */
export function formForSources(sources=[],forms=[]){
 const paths=sources.map(s=>{try{return new URL(s.url,"https://www.stc.com.kw").pathname.replace(/\/$/,"");}catch{return "";}});
 return forms.find(f=>paths.includes(f.page))||null;
}

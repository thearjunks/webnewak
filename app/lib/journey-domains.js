// Domain policies collect preferences, not identity or payment data. Product facts stay in the catalogue.
const domain=(label,ar,match,query,path,question="priority")=>({label,ar,match,query,path,question});
export const JOURNEY_DOMAINS={
 prepaid:domain("Prepaid","مسبق الدفع",/\bprepaid\b|مسبق[ةه]? الدفع/u,"prepaid plans","prepaid-plans"),
 postpaid:domain("Postpaid","آجل الدفع",/\bpostpaid\b|always on|اجل الدفع|الدفع الاجل/u,"postpaid voice plans","postpaid-plans"),
 internet:domain("Internet plans","باقات الإنترنت",/postpaid (?:data|internet)|internet sim|شريحة انترنت|انترنت اجل/u,"postpaid internet plans","postpaid-internet-plans"),
 youth:domain("Youth","الشباب",/\byouth\b|شباب/u,"youth plans","youth-postpaid-plans"),
 tamayouz:domain("Tamayouz","تميز",/tamayou[zx]|تميز/u,"tamayouz","vip-postpaid-plans"),
 roaming:domain("Roaming","التجوال",/roaming|تجوال/u,"roaming bundles","roaming-bundles","destination"),
 traveller:domain("Traveller eSIM","شريحة السفر",/travell?er|travel(?:ling)? esim|esim.*(?:abroad|travel)|شريحة السفر|شريحة سفر/u,"traveler esim","stc-esim","destination"),
 home:domain("Home internet","إنترنت المنزل",/baity|home (?:5g |wi fi |wifi |broadband|internet)|بيتي|انترنت المنزل|انترنت منزلي|انترنت للمنزل|انترنت للبيت/u,"home internet baity","home-internet-5g-plans","usage"),
 fiber:domain("Fiber","الفايبر",/\bfib(?:er|re)\b|فايبر|الياف/u,"baity fiber","home-internet-Fiber-plans","usage"),
 aman:domain("Aman","أمان",/\baman\b|امان/u,"baity aman","home-internet-aman-plans","usage"),
 devices:domain("Devices","الأجهزة",/iphone|samsung|galaxy|huawei|honor|\b(?:device|phone|tablet|ipad|watch)s?\b|جهاز|اجهزة|هاتف/u,"devices","e-store","budget"),
 zeed:domain("Zeed","زيد",/\bzeed\b|زيد/u,"zeed devices","zeed","budget"),
 vouchers:domain("Vouchers","القسائم",/voucher|gift card|playstation|itunes|xbox|قسيمة|قسائم|بطاقة هدايا/u,"vouchers","voucher","brand"),
 qitaf:domain("Qitaf","قطاف",/qitaf|قطاف/u,"qitaf partners","qitaf-rewards","category"),
 boosters:domain("Boosters","الإضافات",/booster|add on|اضافات|اضافيه/u,"booster add ons","booster-add-ons"),
};
// Specific families precede broader words such as postpaid, SIM and home internet.
const ORDER=["traveller","roaming","zeed","fiber","aman","youth","tamayouz","internet","prepaid","postpaid","home","vouchers","qitaf","boosters","devices"];
export const detectDomains=q=>ORDER.filter(id=>JOURNEY_DOMAINS[id].match.test(q));
export const QUESTIONS={
 priority:{en:"To find the perfect match for you, what matters most: more internet, more calls, longer validity, or the best price?",ar:"عشان أختار لك الأنسب، وش الأهم بالنسبة لك: إنترنت أكثر، مكالمات أكثر، صلاحية أطول، أو أفضل سعر؟",options:[["More internet","إنترنت أكثر"],["More calls","مكالمات أكثر"],["Longer validity","صلاحية أطول"],["Lowest price","أقل سعر"]]},
 dataGb:{en:"Great choice, internet it is! How much internet would you like each month? Pick one of our popular options, or tap Other amount and tell me exactly what you need.",ar:"اختيار ممتاز! كم تحتاج من الإنترنت شهرياً؟ اختر من خياراتنا الأكثر طلباً، أو اضغط كمية أخرى وقل لي اللي تحتاجه بالضبط.",options:[]},
 minutes:{en:"Great choice, calls it is! How many local minutes would you like? Pick a popular option, or tap Other amount and tell me what you need.",ar:"اختيار ممتاز! كم دقيقة محلية تحتاج؟ اختر من الخيارات أو اكتب العدد اللي تحتاجه.",options:[]},
 validity:{en:"Love it, longer validity means less hassle! How long would you like your plan to last? Pick an option, or tap Other duration.",ar:"ممتاز، صلاحية أطول يعني راحة أكثر! كم مدة الصلاحية اللي تفضلها؟",options:[]},
 deviceCat:{en:"What are you shopping for today? Pick a category and I'll show you our best picks.",ar:"وش تدور عليه اليوم؟ اختر الفئة وأعرض لك أفضل الخيارات.",options:[]},
 budget:{en:"Perfect! What budget would you like me to work with, in KD? If you're flexible, just say any budget and I'll show you the best value.",ar:"ممتاز! كم ميزانيتك بالدينار؟ وإذا كنت مرن، قل أي ميزانية وأعرض لك أفضل قيمة.",options:[["Any budget","أي ميزانية"]]},
 destination:{en:"Exciting, a trip coming up! Which country are you travelling to? I'll make sure you stay connected the whole way.",ar:"رحلة قادمة، رائع! إلى أي دولة ستسافر؟ وأنا أضمن لك تبقى متصل طول الرحلة.",options:[]},
 days:{en:"Got it! How many days will you be travelling? That way I'll match a bundle that lasts your whole trip.",ar:"تمام! كم يوماً ستستغرق رحلتك؟ عشان أختار لك باقة تكفي الرحلة كلها.",options:[]},
 lineType:{en:"Almost there! Is your stc number prepaid or postpaid?",ar:"قربنا! هل رقمك في stc مسبق الدفع أم آجل الدفع؟",options:[["Prepaid","مسبق الدفع"],["Postpaid","آجل الدفع"]]},
 usage:{en:"Let's get your home connected! Will you mainly use it for streaming, gaming, working from home, or the whole family?",ar:"خلّنا نوصل بيتك بأفضل إنترنت! الاستخدام الأساسي للبث، الألعاب، العمل من المنزل، أو للعائلة كلها؟",options:[["Streaming","البث"],["Gaming","الألعاب"],["Working from home","العمل من المنزل"],["Family use","العائلة"]]},
 brand:{en:"Lovely, a gift card makes a great present! Which brand would you like: iTunes, PlayStation, Xbox or something else?",ar:"اختيار جميل، بطاقة الهدايا هدية رائعة! أي علامة تفضل: iTunes أو PlayStation أو Xbox أو غيرها؟",options:[]},
 category:{en:"Qitaf rewards you every time you use stc! Would you like to see our partners, or learn how to earn and redeem points?",ar:"قطاف يكافئك في كل مرة تستخدم stc! تحب تشوف الشركاء، أو تعرف طريقة جمع النقاط واستبدالها؟",options:[["Show Qitaf partners","عرض شركاء قطاف"],["How does Qitaf work?","كيف يعمل قطاف؟"]]},
};
/* Warm opener the first time a journey starts, so every journey begins like a helpful stc sales consultant. */
export const OPENERS={
 prepaid:["Of course! We'd be happy to help you find the perfect prepaid plan.","بكل سرور! يسعدنا نساعدك تلقى أفضل باقة مسبقة الدفع."],
 postpaid:["Sure, we can definitely help you with that! Our Always ON postpaid plans give you more for every month.","أكيد نقدر نساعدك! باقات Always ON آجلة الدفع تعطيك أكثر كل شهر."],
 internet:["Absolutely! Let's find you a fast, reliable internet plan.","بالتأكيد! خلّنا نلقى لك باقة إنترنت سريعة وموثوقة."],
 youth:["Great to have you! Our youth plans are packed with data and social media.","حياك! باقات الشباب مليانة بيانات وسوشال ميديا."],
 tamayouz:["Welcome to Tamayouz! Let me show you our premium plans.","أهلاً بك في تميز! خلني أعرض لك باقاتنا المميزة."],
 roaming:["Of course! We'll keep you connected wherever you travel.","أكيد! راح نخليك متصل وين ما سافرت."],
 traveller:["Sure! A traveller eSIM is the easiest way to stay online abroad.","أكيد! شريحة السفر الإلكترونية أسهل طريقة تبقى متصل بالخارج."],
 home:["Absolutely! Let's get your home connected with the right internet.","بالتأكيد! خلّنا نوصل بيتك بالإنترنت المناسب."],
 fiber:["Great choice! Fiber gives you our fastest home speeds.","اختيار ممتاز! الفايبر يعطيك أسرع سرعات للمنزل."],
 aman:["Sure! baity 5G aman combines home internet with peace of mind.","أكيد! بيتي 5G أمان يجمع إنترنت المنزل مع راحة البال."],
 devices:["Of course! We have the latest phones with flexible monthly plans.","أكيد! عندنا أحدث الهواتف مع باقات شهرية مرنة."],
 zeed:["Sure! With zeed you can add a new device to your plan and pay monthly.","أكيد! مع زيد تقدر تضيف جهاز جديد لباقتك وتدفع شهرياً."],
 vouchers:["Of course! stc eVouchers are delivered digitally, perfect for gifting.","أكيد! بطاقات stc الإلكترونية توصلك رقمياً، مثالية للهدايا."],
 qitaf:["Happy to help! Qitaf turns your stc spending into rewards.","يسعدني أساعدك! قطاف يحوّل استخدامك لـ stc إلى مكافآت."],
 boosters:["Sure! Add-ons are a quick way to get more from your plan.","أكيد! الإضافات طريقة سريعة تستفيد أكثر من باقتك."],
};


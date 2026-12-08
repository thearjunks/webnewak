const checks = [
  ["/en/youth-postpaid-plans", ["/en/5g-advanced", "/en/youth-partners", "/en/youth-referral"]],
  ["/ar/youth-postpaid-plans", ["/ar/5g-advanced", "/ar/youth-partners", "/ar/youth-referral"]],
  ["/en/youth-partners", ["Exclusive partners", "How to redeem youth partner"]],
  ["/ar/youth-partners", ["شركاء حصريين", "شلون تحصل"]],
  ["/en/youth-referral", ["Referral contact number", "When will I receive my discount?"]],
  ["/ar/youth-referral", ["رقم الترشيح الخاص بك", "الأسئلة الشائعة"]]
];
for (const [pathname, needles] of checks) {
  const response = await fetch(`http://127.0.0.1:3400${pathname}`);
  const html = await response.text();
  if (!response.ok) throw new Error(`${pathname}: HTTP ${response.status}`);
  for (const needle of needles) if (!html.includes(needle)) throw new Error(`${pathname}: missing ${needle}`);
  console.log(`${response.status} ${pathname} (${needles.length} content checks)`);
}

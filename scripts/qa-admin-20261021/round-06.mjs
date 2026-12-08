const task=await taskSpace(24),page=task.page("p2");
await page.click('loc=role:button[name="English"]',{label:"Return to English workspace"});
await page.waitForFunction(()=>document.querySelector('main').dir==="ltr");
const fs=await import("node:fs/promises");await fs.mkdir("D:/Codex/stc website clone/artifacts/ak-redesign",{recursive:true});
await page.screenshot({path:"D:/Codex/stc website clone/artifacts/ak-redesign/admin-support-desktop.png"});
console.log({screenshot:"D:/Codex/stc website clone/artifacts/ak-redesign/admin-support-desktop.png",layout:await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,rows:document.querySelectorAll('tbody tr').length,language:document.documentElement.lang}))});
await page.click('loc=role:button[name="Search insights"]',{label:"Review recorded search insights"});
await page.waitForSelector('.ak-admin-insights',{state:"visible"});
console.log(await page.snapshot());

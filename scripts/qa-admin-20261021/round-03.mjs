const task=await taskSpace(24),page=task.page("p2");
const fs=await import("node:fs/promises"),secret=await fs.readFile("D:/Codex/stc website clone/private/ak/admin-access.txt","utf8");
await page.fill('input[name="username"]',secret.match(/^Username: (.+)$/m)[1]);
await page.fill('input[name="password"]',secret.match(/^Password: (.+)$/m)[1]);
await page.click('loc=role:button[name="Sign in"]',{label:"Open authorized support workspace"});
await page.waitForSelector('.ak-admin-metrics',{state:"visible"});
await page.waitForFunction(()=>document.querySelector('.ak-admin-table-wrap tbody tr'),undefined,{timeout:15000});
console.log(await page.snapshot());

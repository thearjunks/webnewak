const task=await taskSpace(24),page=task.page("p2");
await page.goto("http://127.0.0.1:3400/admin/ai");
await page.waitForSelector('input[name="username"]',{state:"visible"});
console.log(await page.snapshot());

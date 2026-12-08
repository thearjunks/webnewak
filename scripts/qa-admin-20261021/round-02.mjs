const task=await taskSpace(24),page=task.page("p2");
await page.reload();
await page.waitForSelector('input[name="username"]',{state:"visible"});
console.log(await page.snapshot());

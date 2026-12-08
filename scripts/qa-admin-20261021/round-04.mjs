const task=await taskSpace(24),page=task.page("p2");
await page.click('loc=role:button[name="View details"]',{label:"Review synthetic support request"});
await page.waitForSelector('[role="dialog"]',{state:"visible"});
console.log(await page.snapshot());

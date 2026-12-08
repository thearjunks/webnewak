import fs from "node:fs/promises";
import path from "node:path";
import {humanPageCoverage} from "../app/lib/human-page-search.js";

const root=process.cwd(),read=async name=>JSON.parse(await fs.readFile(path.join(root,"data",name),"utf8"));
const coverage=await humanPageCoverage();
const [devices,plans,faqs,vouchers]=await Promise.all([read("ai/catalog.json"),read("catalogue/plans.json"),read("ai/faqs-en.json"),read("ai/vouchers-en.json")]);
const report={generatedAt:new Date().toISOString(),...coverage,structuredRecords:{devices:devices.devices?.length||0,plans:plans.plans?.length||0,englishFaqs:faqs.reduce((n,group)=>n+(group.faqs?.length||0),0),englishVouchers:vouchers.items?.length||0}};
if(report.uniquePagePaths<report.localRoutes||!report.structuredRecords.devices)throw Error("Knowledge coverage audit is incomplete");
const file=path.join(root,"reports","AK-home3-knowledge-coverage.json");
await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(report,null,2));
console.log(JSON.stringify({file,uniquePagePaths:report.uniquePagePaths,localRoutes:report.localRoutes,capturedWithSearchableText:report.capturedWithSearchableText,additionalSearchablePages:report.additionalSearchablePages,structuredRecords:report.structuredRecords},null,2));

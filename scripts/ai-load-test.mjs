import fs from "node:fs/promises";
import path from "node:path";

const base=process.env.LOAD_TEST_URL||"http://127.0.0.1:3400",requests=Math.max(1,Number(process.env.LOAD_TEST_REQUESTS||20)),concurrency=Math.max(1,Math.min(10,Number(process.env.LOAD_TEST_CONCURRENCY||4)));
const queries=["show prepaid plans","iPhone devices","roaming in Turkey","how can I update my civil id","شكراً"];
let cursor=0;const rows=[];
async function worker(){while(cursor<requests){const index=cursor++,started=performance.now();try{const response=await fetch(`${base}/api/ai`,{method:"POST",headers:{"Content-Type":"application/json","Origin":base},body:JSON.stringify({query:queries[index%queries.length],lang:index%queries.length===4?"ar":"en",channel:"load-evaluation",sessionId:`load-${index}`})});await response.text();rows.push({index,status:response.status,latencyMs:Math.round(performance.now()-started)});}catch(error){rows.push({index,status:0,latencyMs:Math.round(performance.now()-started),error:error.message});}}}
await Promise.all(Array.from({length:concurrency},worker));
const sorted=rows.map(row=>row.latencyMs).sort((a,b)=>a-b),success=rows.filter(row=>row.status>=200&&row.status<300).length;
const report={generatedAt:new Date().toISOString(),base,requests,concurrency,success,failed:requests-success,p50:sorted[Math.floor(sorted.length*.5)]||0,p95:sorted[Math.floor(sorted.length*.95)]||0,rows};
const output=path.join(process.cwd(),"reports","ai-load-test.json");await fs.mkdir(path.dirname(output),{recursive:true});await fs.writeFile(output,JSON.stringify(report,null,2));
console.log(`AI load test: ${success}/${requests} successful, p50 ${report.p50}ms, p95 ${report.p95}ms`);console.log(output);if(success!==requests)process.exitCode=1;

import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd(),privateRoot=path.join(root,'private')+path.sep;
let files=0;
async function walk(dir){for(const entry of await fs.readdir(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())await walk(file);else if(entry.name.endsWith('.nft.json')){files++;const trace=JSON.parse(await fs.readFile(file,'utf8'));for(const name of trace.files||[]){const resolved=path.resolve(path.dirname(file),name);assert.ok(!resolved.startsWith(privateRoot),`Private operational data included in ${file}`);assert.ok(!path.basename(resolved).startsWith('.env'),`Environment file included in ${file}`);}}}}
await walk(path.join(root,'.next'));
assert.ok(files>0,'No build traces found');
console.log(`${files} build traces checked: private records and environment files excluded.`);

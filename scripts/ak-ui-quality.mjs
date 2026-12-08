import fs from 'node:fs/promises';
import {loadBindings,transform} from 'next/dist/build/swc/index.js';
await loadBindings();
for(const file of ['AiExperience','AiResults','AkRefine','AkSupport','useAkSession']){
 const path=`app/components/${file}.js`;
 await transform(await fs.readFile(path,'utf8'),{filename:path,jsc:{parser:{syntax:'ecmascript',jsx:true},transform:{react:{runtime:'automatic'}}}});
 console.log(`${file}: syntax OK`);
}

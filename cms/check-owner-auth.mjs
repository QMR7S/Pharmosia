import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('.',import.meta.url));
if(Number(process.versions.node.split('.')[0])<22)throw new Error('Node.js 22+ required');
for(const name of readdirSync(root).filter(n=>n.endsWith('.mjs'))){
 const result=spawnSync(process.execPath,['--check',join(root,name)],{stdio:'inherit'});
 if(result.error||result.status!==0)process.exit(1);
}
const result=spawnSync(process.execPath,['--test',join(root,'owner-auth.test.mjs')],{stdio:'inherit'});
if(result.error||result.status!==0)process.exit(1);
console.log('Owner authentication local checks passed; live D1 and Worker tests still required.');

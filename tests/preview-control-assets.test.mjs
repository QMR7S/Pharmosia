import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
test('Control preview shell is served exactly from reviewed assets with no-store CSP; existing routes delegate',async()=>{
 const base='https://example.test',env={PREVIEW_MODE:'true',ASSETS:{fetch:async()=>new Response('old-asset')}};
 for(const n of ["index.html","control.css","control.js","mfa.html","mfa.js"]){const r=await worker.fetch(new Request(base+'/control/'+n),env);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.match(r.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);assert.equal(await r.text(),readFileSync(new URL('../public/control/'+n,import.meta.url),'utf8'));}
 assert.equal((await worker.fetch(new Request(base+'/control/'),env)).status,200);
 assert.equal((await worker.fetch(new Request(base+'/control'),env)).status,308);
 assert.equal((await worker.fetch(new Request(base+'/control/control.js',{method:'POST'}),env)).status,405);
 assert.equal(await (await worker.fetch(new Request(base+'/learn/'),env)).text(),'old-asset');
 assert.equal(await (await worker.fetch(new Request(base+'/control/'),{...env,PREVIEW_MODE:'false'})).text(),'old-asset');
});
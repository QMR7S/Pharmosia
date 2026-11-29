import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
test('All preview pages work with missing asset binding; bytes match source, headers preserved, APIs remain separate',async()=>{
 const base='https://example.test',env={PREVIEW_MODE:'true'},names=["account/account.js","account/index.html","app.js","brand.svg","control/control.css","control/control.js","control/index.html","control/mfa.html","control/mfa.js","index.html","learn/index.html","learn/learn.css","learn/learn.js","manifest.webmanifest","studio/index.html","studio/studio.css","studio/studio.js","styles.css","support/index.html","support/support.js","sw.js"];
 for(const n of names){const r=await worker.fetch(new Request(base+'/'+n),env);assert.equal(r.status,200,n);assert.equal(await r.text(),readFileSync(new URL('../public/'+n,import.meta.url),'utf8'),n);assert.match(r.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);}
 for(const path of ['/','/account/','/learn/','/studio/','/control/','/control/mfa.html','/support/'])assert.equal((await worker.fetch(new Request(base+path),env)).status,200,path);
 assert.equal((await worker.fetch(new Request(base+'/control'),env)).status,308);
 assert.equal((await worker.fetch(new Request(base+'/control/control.js',{method:'POST'}),env)).status,405);
 assert.equal((await worker.fetch(new Request(base+'/_headers'),env)).status,404);
 assert.equal((await worker.fetch(new Request(base+'/nonexistent'),env)).status,404);
 assert.equal((await worker.fetch(new Request(base+'/api/me'),env)).status,503);
 assert.equal((await worker.fetch(new Request(base+'/account/'),env)).headers.get('Referrer-Policy'),'strict-origin-when-cross-origin');
 assert.equal((await worker.fetch(new Request(base+'/control/'),env)).headers.get('Cache-Control'),'no-store');
 const bound={...env,ASSETS:{fetch:async()=>new Response('old-asset')}};
 assert.equal(await (await worker.fetch(new Request(base+'/learn/'),bound)).text(),'old-asset');
 assert.equal(await (await worker.fetch(new Request(base+'/control/'),{...bound,PREVIEW_MODE:'false'})).text(),'old-asset');
});

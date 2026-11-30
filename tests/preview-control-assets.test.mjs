import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
test('All preview pages work with missing asset binding; bytes match source, headers preserved, APIs remain separate',async()=>{
 const base='https://example.test',env={PREVIEW_MODE:'true'},names=["account/account.js","account/index.html","app.js","brand.svg","control/control.css","control/control.js","control/index.html","control/ratings.html","control/rating-admin.js","codes.js","control/mfa.html","control/mfa.js","index.html","learn/index.html","learn/learn.css","learn/learn.js","learn/ratings.js","learn/ratings.html","learn/rating-history.js","manifest.webmanifest","studio/index.html","studio/studio.css","studio/studio.js","styles.css","support/index.html","support/support.js","sw.js"];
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
 assert.equal(await (await worker.fetch(new Request(base+'/learn/'),bound)).text(),readFileSync(new URL('../public/learn/index.html',import.meta.url),'utf8'));assert.equal(await (await worker.fetch(new Request(base+'/'),bound)).text(),'old-asset');assert.equal((await worker.fetch(new Request(base+'/api'),bound)).status,503);assert.equal((await worker.fetch(new Request(base+'/missing'),{})).status,503);for(const path of ['/account/','/studio/','/learn/','/support/','/codes.js','/control/'])assert.equal((await worker.fetch(new Request(base+path),bound)).headers.get('Cache-Control'),'no-store',path);
 assert.equal(await (await worker.fetch(new Request(base+'/control/'),{...bound,PREVIEW_MODE:'false'})).text(),'old-asset');
});

test('Preview deployment configuration keeps private Worker routes and closed public gates',()=>{const c=JSON.parse(readFileSync(new URL('../wrangler.auth-preview.jsonc',import.meta.url),'utf8'));assert.equal(c.name,'pharmosia-auth-preview');assert.equal(c.keep_vars,true);assert.equal(c.assets.binding,'ASSETS');for(const path of ['/api','/api/*','/control','/control/*','/account','/account/*','/studio','/studio/*','/learn','/learn/*','/support','/support/*','/codes.js'])assert.ok(c.assets.run_worker_first.includes(path),path);for(const k of ["REGISTRATION_ENABLED","OWNER_BOOTSTRAP_ENABLED","STAFF_ENABLED","SUPPORT_ENABLED","CANDIDATE_ROUTES_ENABLED","CANDIDATE_STREAM_ROUTES_ENABLED","CANDIDATE_RATINGS_ROUTES_ENABLED","STREAM_ENABLED","STREAM_UPLOAD_ENABLED","STREAM_CONTROL_ENABLED","STREAM_PROMOTION_ENABLED","STREAM_PUBLICATION_ENABLED","RATINGS_ENABLED"])assert.equal(c.vars[k],'false',k);for(const k of ['AUTH_ENABLED','PREVIEW_MODE','CONTROL_ENABLED','ADMIN_MFA_ENABLED','CODES_ENABLED','CODES_ISSUE_ENABLED','CODES_REDEEM_ENABLED','CODES_CANCEL_ENABLED'])assert.equal(c.vars[k],'true',k);assert.ok(c.secrets.required.includes('ADMIN_MFA_ENCRYPTION_KEY'));assert.ok(!Object.hasOwn(c.vars,'OWNER_BOOTSTRAP_CODE_HASH'));});

import {createContext,runInContext} from 'node:vm';
test('Control client keeps one-time code after successful asynchronous issue and handles rate limits without ending MFA',async()=>{
 const nodes=new Map();const make=()=>({hidden:false,textContent:'',disabled:false,required:false,checked:false,value:'',handlers:{},elements:{},addEventListener(type,fn){this.handlers[type]=fn},querySelector(){return this.button??=(make())},querySelectorAll(){return[]},replaceChildren(){this.textContent=''},append(){},reset(){this.resetCount=(this.resetCount||0)+1}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 const form=get('#license-issue');form.elements={days:make(),lifetime:make(),recipient_id:make()};form.elements.days.value='7';form.elements.lifetime.checked=false;
 const responses=[];let calls=0;const never=new Promise(()=>{});
 const ctx=createContext({document:{querySelector:get,querySelectorAll:()=>[],addEventListener(){},createElement:make},addEventListener(){},performance:{now:()=>1},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},URLSearchParams,FormData:class{get(k){return {days:'7',recipient_id:'student',reason:'Synthetic test'}[k]??null}},location:{reload(){}},confirm:()=>true,fetch:async()=>{calls++;if(calls===1)return never;return responses.shift();}});
 runInContext(readFileSync(new URL('../public/control/control.js',import.meta.url),'utf8'),ctx);
 runInContext("owner=true;view='codes/list';codeOps={issue:true};",ctx);
 const event={preventDefault(){},currentTarget:form};responses.push(Response.json({code:'synthetic-once'}));
 const pending=form.handlers.submit(event);event.currentTarget=null;await pending;
 assert.equal(get('#license-code').textContent,'synthetic-once');assert.equal(get('#license-copy').hidden,false);assert.equal(form.resetCount,1);assert.match(get('#status').textContent,/تم إصدار الكود/);
 assert.equal(calls,2,'no automatic follow-up request after successful issuance');
 responses.push(Response.json({error:'rate_limited'},{status:429}));await runInContext("load()",ctx);
 assert.equal(runInContext('accessEnded',ctx),false);assert.equal(get('#license-code').textContent,'synthetic-once');assert.match(get('#status').textContent,/طلبات كثيرة/);
 responses.push(Response.json({error:'mfa_required'},{status:403}));await runInContext("load()",ctx);
 assert.equal(runInContext('accessEnded',ctx),true);assert.equal(get('#license-code').textContent,'');assert.equal(get('#panel').hidden,true);
});

test('Code redemption confirms success once and exposes explicit refresh instead of resubmission',async()=>{
 const nodes=new Map();const make=()=>({hidden:false,textContent:'',disabled:false,handlers:{},elements:{},addEventListener(type,fn){this.handlers[type]=fn},querySelector(){return this.button??=make()},reset(){this.elements.code.value=''},replaceChildren(){},append(){}});
 const get=id=>{if(['code-management','code-issue','copy-code','code-output'].includes(id))return null;if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 const form=get('code-redeem');form.elements.code={value:'synthetic-code'};let calls=0,reloads=0;
 const ctx=createContext({document:{getElementById:get,createElement:make},addEventListener(){},location:{reload(){reloads++}},fetch:async(url)=>{calls++;if(url==='/api/me')return Response.json({user:{id:'student',roles:['student']}});if(url==='/api/codes/status')return Response.json({active:false,features:{redeem:true},pending_instructor_code:{duration_days:365,expires_at:1800000000,renewal_policy_stale:0}});if(url==='/api/codes/redeem')return Response.json({status:'activated',kind:'instructor'},{status:201});throw Error('unexpected path')}});
 runInContext(readFileSync(new URL('../public/codes.js',import.meta.url),'utf8'),ctx);await new Promise(resolve=>setImmediate(resolve));
 assert.match(get('code-pending').textContent,/365/);const event={preventDefault(){},currentTarget:form};await form.handlers.submit(event);assert.equal(get('code-pending').textContent,'');assert.equal(form.hidden,true);assert.equal(form.button.disabled,true);assert.equal(get('code-continue').hidden,false);assert.match(get('code-status').textContent,/تم التفعيل بنجاح/);assert.equal(form.elements.code.value,'');await form.handlers.submit(event);assert.equal(calls,3);get('code-continue').handlers.click();assert.equal(reloads,1);
});

test('Studio administrative-only account cannot submit the instructor redemption form',async()=>{
 const nodes=new Map();const make=()=>({hidden:true,textContent:'',disabled:false,handlers:{},elements:{},addEventListener(type,fn){this.handlers[type]=fn},querySelector(){return this.button??=make()},reset(){},replaceChildren(){},append(){}});
 const get=id=>{if(['code-management','code-issue','copy-code','code-output'].includes(id))return null;if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 let requests=[];const ctx=createContext({document:{getElementById:get,createElement:make},addEventListener(){},location:{reload(){}},fetch:async(url)=>{requests.push(url);if(url==='/api/me')return Response.json({user:{id:'synthetic-owner',roles:['owner','student']}});throw Error('unexpected path')}});
 runInContext(readFileSync(new URL('../public/codes.js',import.meta.url),'utf8'),ctx);await new Promise(resolve=>setImmediate(resolve));
 const form=get('code-redeem');form.elements.code={value:'synthetic-code'};
 await form.handlers.submit({preventDefault(){},currentTarget:form});
 assert.equal(get('code-panel').hidden,true);assert.deepEqual(requests,['/api/me']);
});

test('Studio confirms committed save even if refresh fails and blocks accidental duplicate POST',async()=>{
 const nodes=new Map();
 const make=()=>({hidden:false,textContent:'',disabled:false,handlers:{},elements:{},children:[],addEventListener(type,fn){this.handlers[type]=fn},querySelector(){return this.button??=make()},reset(){this.resetCount=(this.resetCount||0)+1},replaceChildren(){this.children=[]},append(...x){this.children.push(...x)}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 for(const id of ['workspace','application','studio-refresh','detail'])get(id).hidden=true;
 get('courseForm').elements={academy_id:make(),discipline_id:make()};
 const form=get('academyForm');let posts=0,overviews=0,reloads=0;
 const ctx=createContext({document:{getElementById:get,createElement:make},addEventListener(){},location:{replace(){},reload(){reloads++}},URLSearchParams,FormData:class{*[Symbol.iterator](){yield ['name','Synthetic academy'];}},confirm:()=>true,fetch:async(url,opt)=>{if(url==='/api/me')return Response.json({user:{display_name:'Synthetic teacher',roles:['student','instructor']}});if(url==='/api/studio/application')return Response.json({application:{reference:'PHM-SYNTHETIC',revision:1,status:'approved',license_state:'licensed'}});if(url==='/api/studio/overview'){overviews++;return overviews===1?Response.json({academies:[],courses:[],disciplines:[{id:'d',name_ar:'Test'}]}):Response.json({error:'temporarily_unavailable'},{status:503});}if(url==='/api/studio/academy'&&opt.method==='POST'){posts++;return Response.json({id:'synthetic',status:'draft'},{status:201});}throw Error('unexpected path '+url);}});
 runInContext(readFileSync(new URL('../public/studio/studio.js',import.meta.url),'utf8'),ctx);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(get('workspace').hidden,false);assert.equal(get('courseForm').hidden,true);
 const event={preventDefault(){},currentTarget:form};await form.handlers.submit(event);
 assert.equal(posts,1);assert.equal(form.resetCount,1);assert.equal(get('workspace').hidden,true);assert.equal(get('studio-refresh').hidden,false);assert.match(get('status').textContent,/تم حفظ العملية بنجاح/);
 await form.handlers.submit(event);assert.equal(posts,1);get('studio-refresh').handlers.click();assert.equal(reloads,1);
});

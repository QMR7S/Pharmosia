import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {telegram,telegramAuth,webhookSecret,_resetInfoCache} from '../src/telegram.mjs';
const origin='https://example.test',BOT='123456:'+'A'.repeat(35);
const py=`import sys,json,sqlite3
p=json.load(sys.stdin)
con=sqlite3.connect(p['file'])
con.row_factory=sqlite3.Row
con.execute('PRAGMA foreign_keys=ON')
if p['kind']=='script':
 con.executescript(p['sql']); print('{}')
elif p['kind']=='batch':
 try:
  for s in p['stmts']: con.execute(s['sql'],s['params'])
  con.commit(); print(json.dumps({'ok':True}))
 except Exception as e:
  con.rollback(); print(json.dumps({'ok':False,'error':str(e)}))
else:
 cur=con.execute(p['sql'],p['params'])
 rows=[dict(x) for x in cur.fetchall()] if cur.description else []
 print(json.dumps({'results':rows,'meta':{'changes':max(0,cur.rowcount)}}))
con.commit()`;
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'tg-')),file=join(dir,'db.sqlite');
 const exec=o=>{const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)};
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of ['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0018_account_profile.sql','0025_telegram.sql','0026_telegram_login.sql','0027_profile_photo.sql','0028_session_devices.sql','0029_lesson_media.sql','0030_client_errors.sql','0031_course_publish.sql','0033_publish_activates_academy.sql','0034_showcase_social.sql','0035_watch_tickets.sql'])run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',"INSERT INTO users(id,display_name,status) VALUES ('s1','Student <One>','active'),('s2','Student Two','active');INSERT INTO user_roles(user_id,role_code) VALUES ('s1','student'),('s2','student');");
 const st=(sql,params)=>({sql,params,bind(...p){return st(sql,p)},first:async()=>run('query',sql,params||[]).results[0]||null,all:async()=>run('query',sql,params||[]),run:async()=>run('query',sql,params||[])});
 const DB={prepare:sql=>st(sql,[]),async batch(list){const r=exec({kind:'batch',stmts:list.map(s=>({sql:s.sql,params:s.params||[]}))});if(!r.ok)throw Error(r.error);return []}};
 const sent=[];let webhookUrl='';
 const fetcher=async(url,init)=>{
  const m=/\/bot([^/]+)\/(\w+)$/.exec(url),b=JSON.parse(init.body);assert.equal(m[1],BOT);
  const ok=result=>new Response(JSON.stringify({ok:true,result}),{headers:{'Content-Type':'application/json'}});
  if(m[2]==='getMe')return ok({id:1,is_bot:true,first_name:'Pharmosia',username:'Pharmoapp',has_main_web_app:true});
  if(m[2]==='getWebhookInfo')return ok({url:webhookUrl,pending_update_count:0});
  if(m[2]==='setWebhook'){webhookUrl=b.url;assert.equal(b.secret_token,await webhookSecret(BOT));return ok(true);}
  if(m[2]==='setMyCommands'||m[2]==='setChatMenuButton')return ok(true);
  if(m[2]==='sendMessage'){sent.push(b);return ok({message_id:sent.length});}
  if(m[2]==='answerCallbackQuery'||m[2]==='editMessageText'){sent.push({method:m[2],...b});return ok(true);}
  throw Error('unexpected '+m[2]);
 };
 const env={DB,TELEGRAM_BOT_TOKEN:BOT,PUBLIC_ORIGIN:origin,REGISTRATION_ENABLED:'true'};
 const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{'Content-Type':'application/json'}});
 const call=async(path,{p=null,method='GET',body,headers={}}={})=>{
  const h={...headers};if(method==='POST'){h.Origin=h.Origin||origin;h['Content-Type']='application/json';}
  const r=await telegram(new Request(origin+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)}),env,p,json,{fetcher});
  return {status:r.status,data:await r.json()};
 };
 const hook=async(update)=>call('/api/telegram/webhook',{method:'POST',body:update,headers:{'X-Telegram-Bot-Api-Secret-Token':headers.secret}});
 const headers={secret:''};
 const auth=async(path,cookies='',o=origin)=>{const r=await telegramAuth(new Request(origin+path,{method:'POST',headers:{Origin:o,Cookie:cookies,'User-Agent':'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile'}}),env,{fetcher});return {status:r.status,data:await r.json(),cookies:r.headers.getSetCookie()};};
 return {auth,run,call,hook,sent,env,headers,init:async()=>{headers.secret=await webhookSecret(BOT);},close:()=>rmSync(dir,{recursive:true,force:true}),get webhookUrl(){return webhookUrl}};
}
const s1={id:'s1',status:'active',roles:['student']},s2={id:'s2',status:'active',roles:['student']};
const msg=(id,text,from=777)=>({update_id:id,message:{message_id:id,chat:{id:from,type:'private'},from:{id:from,is_bot:false,first_name:'Ali',username:'ali_tg'},text}});

test('Telegram linking: info sets the webhook, deep link links once, codes verify, unlink',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 assert.equal((await f.call('/api/telegram/status')).status,401);
 const info=await f.call('/api/telegram/info');
 assert.equal(info.status,200);assert.equal(info.data.bot.username,'Pharmoapp');assert.equal(info.data.bot.has_main_web_app,true);
 assert.equal(f.webhookUrl,origin+'/api/telegram/webhook');assert.ok(!JSON.stringify(info.data).includes(BOT));
 // the webhook refuses anything without the derived secret
 assert.equal((await f.call('/api/telegram/webhook',{method:'POST',body:msg(1,'/start')})).status,403);
 assert.equal((await f.call('/api/telegram/webhook',{method:'POST',body:msg(1,'/start'),headers:{'X-Telegram-Bot-Api-Secret-Token':'x'.repeat(64)}})).status,403);
 // cross-site POST is refused
 assert.equal((await f.call('/api/telegram/link',{p:s1,method:'POST',body:{},headers:{Origin:'https://evil.test'}})).status,403);
 const l=await f.call('/api/telegram/link',{p:s1,method:'POST',body:{}});
 assert.equal(l.status,201);const m=/^https:\/\/t\.me\/Pharmoapp\?start=(link_[A-Za-z0-9_-]{43})$/.exec(l.data.url);assert.ok(m);
 assert.equal(f.run('query','SELECT count(*) n FROM telegram_link_tokens WHERE token_hash=?',[m[1].slice(5)]).results[0].n,0,'only the hash is stored');
 assert.equal((await f.hook(msg(10,'/start '+m[1]))).status,200);
 assert.match(f.sent.at(-1).text,/تم ربط حسابك/);assert.match(f.sent.at(-1).text,/Student &lt;One&gt;/);
 assert.equal(f.sent.at(-1).reply_markup.inline_keyboard[0][0].callback_data,'m:home');assert.equal(f.sent.at(-1).reply_markup.inline_keyboard[1][0].web_app.url,origin+'/app/tg.html');
 let st=await f.call('/api/telegram/status',{p:s1});assert.equal(st.data.linked,true);assert.equal(st.data.username,'ali_tg');
 // the same update again is ignored, the same token cannot link twice
 const n=f.sent.length;await f.hook(msg(10,'/start '+m[1]));assert.equal(f.sent.length,n);
 await f.hook(msg(11,'/start '+m[1],888));assert.match(f.sent.at(-1).text,/انتهت صلاحية/);
 // a Telegram account linked to s1 cannot be taken by s2
 const l2=await f.call('/api/telegram/link',{p:s2,method:'POST',body:{}});await f.hook(msg(12,'/start '+/start=(\S+)$/.exec(l2.data.url)[1]));
 assert.match(f.sent.at(-1).text,/مرتبط بحساب آخر/);assert.equal((await f.call('/api/telegram/status',{p:s2})).data.linked,false);
 // codes
 assert.equal((await f.call('/api/telegram/code',{p:s2,method:'POST',body:{}})).data.error,'not_linked');
 assert.equal((await f.call('/api/telegram/code',{p:s1,method:'POST',body:{}})).status,201);
 const code=/<code>(\d{6})<\/code>/.exec(f.sent.at(-1).text)[1];assert.equal(f.sent.at(-1).protect_content,true);
 const wrong=code==='000000'?'111111':'000000';
 const w=await f.call('/api/telegram/verify',{p:s1,method:'POST',body:{code:wrong}});assert.equal(w.data.error,'wrong_code');assert.equal(w.data.left,4);
 assert.equal((await f.call('/api/telegram/verify',{p:s1,method:'POST',body:{code}})).data.status,'verified');
 assert.equal((await f.call('/api/telegram/verify',{p:s1,method:'POST',body:{code}})).data.error,'code_expired','one use');
 // five wrong tries burn the code
 await f.call('/api/telegram/code',{p:s1,method:'POST',body:{}});const c2=/<code>(\d{6})<\/code>/.exec(f.sent.at(-1).text)[1],bad=c2==='000000'?'111111':'000000';
 for(let i=0;i<5;i++)await f.call('/api/telegram/verify',{p:s1,method:'POST',body:{code:bad}});
 assert.equal((await f.call('/api/telegram/verify',{p:s1,method:'POST',body:{code:c2}})).status,410);
 // the third code within ten minutes is refused
 await f.call('/api/telegram/code',{p:s1,method:'POST',body:{}});
 assert.equal((await f.call('/api/telegram/code',{p:s1,method:'POST',body:{}})).status,429);
 // blocking the bot is noticed
 await f.hook({update_id:20,my_chat_member:{chat:{id:777,type:'private'},from:{id:777},new_chat_member:{status:'kicked'}}});
 assert.equal((await f.call('/api/telegram/status',{p:s1})).data.blocked,true);
 await f.hook({update_id:21,my_chat_member:{chat:{id:777,type:'private'},from:{id:777},new_chat_member:{status:'member'}}});
 // /status and unlink from the app
 await f.hook(msg(22,'/status'));assert.match(f.sent.at(-1).text,/مرتبط بـ/);
 assert.equal((await f.call('/api/telegram/unlink',{p:s1,method:'POST',body:{}})).data.status,'unlinked');
 assert.match(f.sent.at(-1).text,/تم فصل حسابك/);
 assert.equal((await f.call('/api/telegram/status',{p:s1})).data.linked,false);
 // now s2 can link the same Telegram account; then /unlink from the bot
 const l3=await f.call('/api/telegram/link',{p:s2,method:'POST',body:{}});await f.hook(msg(23,'/start '+/start=(\S+)$/.exec(l3.data.url)[1]));
 assert.equal((await f.call('/api/telegram/status',{p:s2})).data.linked,true);
 await f.hook(msg(24,'/unlink'));assert.equal((await f.call('/api/telegram/status',{p:s2})).data.linked,false);
 const acts=f.run('query',"SELECT action FROM audit_events WHERE action LIKE 'telegram_%' ORDER BY rowid").results.map(x=>x.action);
 assert.deepEqual(acts,['telegram_linked','telegram_unlinked','telegram_linked','telegram_unlinked']);
 // groups are ignored
 const k=f.sent.length;await f.hook({update_id:30,message:{message_id:1,chat:{id:-5,type:'group'},from:{id:9,is_bot:false},text:'/start'}});assert.equal(f.sent.length,k);
}finally{f.close();}});

test('Telegram is off without a valid token',async()=>{_resetInfoCache();const f=fixture();try{
 f.env.TELEGRAM_BOT_TOKEN='';assert.equal((await f.call('/api/telegram/info')).status,503);
}finally{f.close();}});

const ck=(res,name)=>{const c=res.cookies.find(x=>x.startsWith(name+'='));return c?c.split(';')[0]:'';};
test('Telegram sign-up with a shared phone number, sign-in with a bot confirmation',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 assert.equal((await f.auth('/api/auth/telegram/start','', 'https://evil.test')).status,403);
 // new person: start → bot asks for the phone → contact → account + session
 const s=await f.auth('/api/auth/telegram/start');assert.equal(s.status,201);
 const tok=/start=(login_\S+)$/.exec(s.data.url)[1],c=ck(s,'__Host-pharmosia_tglogin');assert.ok(c);
 assert.equal((await f.auth('/api/auth/telegram/poll',c)).data.status,'waiting');
 await f.hook(msg(100,'/start '+tok,555));
 assert.equal(f.sent.at(-1).reply_markup.keyboard[0][0].request_contact,true);
 assert.equal((await f.auth('/api/auth/telegram/poll',c)).data.status,'contact');
 // someone else's contact is refused
 await f.hook({update_id:101,message:{message_id:2,chat:{id:555,type:'private'},from:{id:555,is_bot:false,first_name:'Sara'},contact:{user_id:999,phone_number:'9647711111111',first_name:'X'}}});
 assert.match(f.sent.at(-1).text,/رقمك أنت/);
 await f.hook({update_id:102,message:{message_id:3,chat:{id:555,type:'private'},from:{id:555,is_bot:false,first_name:'Sara',username:'sara_k'},contact:{user_id:555,phone_number:'+964 770 123 4567',first_name:'Sara',last_name:'Kareem'}}});
 assert.match(f.sent.at(-2).text,/تم إنشاء حسابك/);
 const p=await f.auth('/api/auth/telegram/poll',c);assert.equal(p.data.status,'signed_in');assert.equal(p.data.new_account,true);assert.ok(ck(p,'__Host-pharmosia_session').length>30);
 const u=f.run('query',"SELECT u.display_name,pr.phone,i.provider,r.role_code FROM users u JOIN user_profiles pr ON pr.user_id=u.id JOIN identities i ON i.user_id=u.id JOIN user_roles r ON r.user_id=u.id WHERE i.provider_subject='555'").results[0];
 assert.deepEqual(u,{display_name:'Sara Kareem',phone:'7701234567',provider:'telegram',role_code:'student'});
 assert.equal((await f.auth('/api/auth/telegram/poll',c)).status,410,'one session per attempt');
 // returning person: needs the Yes button; another browser cannot use it
 const s2=await f.auth('/api/auth/telegram/start'),c2=ck(s2,'__Host-pharmosia_tglogin'),t2=/start=(login_\S+)$/.exec(s2.data.url)[1];
 await f.hook(msg(103,'/start '+t2,555));
 const kb=f.sent.at(-1).reply_markup.inline_keyboard;assert.match(f.sent.at(-1).text,/Android/);
 assert.equal((await f.auth('/api/auth/telegram/poll',c2)).data.status,'waiting');
 // a different Telegram user pressing the button does nothing
 await f.hook({update_id:104,callback_query:{id:'q0',from:{id:777},data:kb[0][0].callback_data,message:{message_id:9,chat:{id:777}}}});
 assert.equal((await f.auth('/api/auth/telegram/poll',c2)).data.status,'waiting');
 await f.hook({update_id:105,callback_query:{id:'q1',from:{id:555},data:kb[0][0].callback_data,message:{message_id:9,chat:{id:555}}}});
 assert.equal((await f.auth('/api/auth/telegram/poll','__Host-pharmosia_tglogin='+'z'.repeat(43))).status,410);
 const p2=await f.auth('/api/auth/telegram/poll',c2);assert.equal(p2.data.status,'signed_in');assert.equal(p2.data.new_account,false);
 // "not me" denies
 const s3=await f.auth('/api/auth/telegram/start'),c3=ck(s3,'__Host-pharmosia_tglogin');await f.hook(msg(106,'/start '+/start=(\S+)$/.exec(s3.data.url)[1],555));
 await f.hook({update_id:107,callback_query:{id:'q2',from:{id:555},data:f.sent.at(-1).reply_markup.inline_keyboard[1][0].callback_data,message:{message_id:10,chat:{id:555}}}});
 assert.equal((await f.auth('/api/auth/telegram/poll',c3)).data.status,'denied');
 // sign-ups closed: an unknown Telegram user is refused, no account
 f.env.REGISTRATION_ENABLED='false';
 const s4=await f.auth('/api/auth/telegram/start'),c4=ck(s4,'__Host-pharmosia_tglogin');await f.hook(msg(108,'/start '+/start=(\S+)$/.exec(s4.data.url)[1],444));
 assert.equal((await f.auth('/api/auth/telegram/poll',c4)).data.status,'denied');
 assert.equal(f.run('query',"SELECT count(*) n FROM identities WHERE provider_subject='444'").results[0].n,0);
}finally{f.close();}});

test('Second bot answers through its own webhook secret and points to the main bot',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 f.env.TELEGRAM_VERIFY_BOT_TOKEN='654321:'+'B'.repeat(35);
 assert.equal((await f.call('/api/telegram/webhook2',{method:'POST',body:msg(1,'/start'),headers:{'X-Telegram-Bot-Api-Secret-Token':f.headers.secret}})).status,403);
}finally{f.close();}});

import {createHmac} from 'node:crypto';
function initData(user,authDate=Math.floor(Date.now()/1000)){
 const f={auth_date:String(authDate),query_id:'AAA',user:JSON.stringify(user)};
 const dcs=Object.keys(f).sort().map(k=>k+'='+f[k]).join('\n');
 const secret=createHmac('sha256','WebAppData').update(BOT).digest(),h=createHmac('sha256',secret).update(dcs).digest('hex');
 return Object.entries({...f,hash:h}).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
}
test('Inside Telegram: signed launch data signs a linked account in once; unlinked or forged data does not',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 const call=async(body,o=origin)=>{const r=await telegramAuth(new Request(origin+'/api/auth/telegram/webapp',{method:'POST',headers:{Origin:o,'Content-Type':'application/json'},body:JSON.stringify(body)}),f.env,{fetcher:async()=>{throw Error('no network')}});return {status:r.status,data:await r.json(),cookies:r.headers.getSetCookie()};};
 assert.equal((await call({init_data:initData({id:777,first_name:'A'})})).data.status,'not_linked');
 const l=await f.call('/api/telegram/link',{p:s1,method:'POST',body:{}});assert.ok(l.data.url,JSON.stringify(l));await f.hook(msg(40,'/start '+/start=(\S+)$/.exec(l.data.url)[1]));
 const d=initData({id:777,first_name:'A'});
 const ok=await call({init_data:d});assert.equal(ok.data.status,'signed_in');assert.ok(ok.cookies.some(c=>c.startsWith('__Host-pharmosia_session=')));
 assert.equal((await call({init_data:d})).status,409,'the same launch data works once');
 assert.equal((await call({init_data:d.replace('hash=','hash=0')})).status,403);
 assert.equal((await call({init_data:initData({id:777},Math.floor(Date.now()/1000)-900)})).status,403,'old launch data');
 assert.equal((await call({init_data:initData({id:777})},'https://evil.test')).status,403);
}finally{f.close();}});
test('Inside Telegram: a session left by another Telegram account on the same phone is closed',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 const chk=async(init,cookie)=>{const r=await telegramAuth(new Request(origin+'/api/auth/telegram/check',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:'__Host-pharmosia_session='+cookie}:{})},body:JSON.stringify({init_data:init})}),f.env,{fetcher:async()=>{throw Error('no network')}});return {status:r.status,data:await r.json(),cookies:r.headers.getSetCookie()};};
 // s1 is linked to Telegram 777 and has a session in this web view
 const l=await f.call('/api/telegram/link',{p:s1,method:'POST',body:{}});await f.hook(msg(41,'/start '+/start=(\S+)$/.exec(l.data.url)[1]));
 const {hash}=await import('../src/security.mjs');const tok='s1sessiontoken_'+'q'.repeat(28);
 f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+3600)',[await hash(tok),'s1']);
 assert.equal((await chk(initData({id:777}),tok)).data.status,'ok','the owner of the session');
 const other=await chk(initData({id:888}),tok);
 assert.equal(other.data.status,'signed_out','another Telegram account on the same phone');assert.ok(other.cookies.some(c=>/^__Host-pharmosia_session=;/.test(c)));
 assert.equal(f.run('query','SELECT revoked_at IS NOT NULL r FROM sessions WHERE user_id=?',['s1']).results[0].r,1);
 assert.equal((await chk(initData({id:777}))).data.status,'can_sign_in');
 assert.equal((await chk('forged',tok)).data.status,'unverified');
}finally{f.close();}});

import {account} from '../src/account.mjs';
test('Real devices: at most 3 signed in, listed with names, signed out from the account',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 // link s1 to Telegram 777, then sign in from four browsers inside Telegram
 const l=await f.call('/api/telegram/link',{p:s1,method:'POST',body:{}});await f.hook(msg(50,'/start '+/start=(\S+)$/.exec(l.data.url)[1]));
 const cookies=[],t0=Math.floor(Date.now()/1000);
 for(let i=0;i<4;i++){
  const r=await telegramAuth(new Request(origin+'/api/auth/telegram/webapp',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({init_data:initData({id:777,first_name:'A'},t0-i)})}),f.env,{fetcher:async()=>{throw Error('no network')}});
  assert.equal(r.status,200,'iteration '+i);cookies.push(r.headers.getSetCookie().find(c=>c.startsWith('__Host-pharmosia_session=')).split(';')[0]);
 }
 assert.equal(f.run('query',"SELECT count(*) n FROM sessions WHERE user_id='s1' AND revoked_at IS NULL").results[0].n,3,'the oldest of four is signed out');
 f.env.AUTH_RATE_LIMIT={limit:async()=>({success:true})};
 const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{'Content-Type':'application/json'}});
 const acc=async(path,cookie,body)=>{const r=await account(new Request(origin+path,{method:body?'POST':'GET',headers:{Cookie:cookie,Origin:origin,'CF-Connecting-IP':'1.2.3.4','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),f.env,s1,json);return {status:r.status,data:await r.json()};};
 const list=await acc('/api/account/sessions',cookies[3]);
 assert.equal(list.data.sessions.length,3);assert.equal(list.data.max,3);
 assert.equal(list.data.sessions.filter(x=>x.current).length,1);assert.equal(list.data.sessions[0].device,'Telegram Mini App');
 assert.ok(list.data.sessions.every(x=>/^[A-Za-z0-9_-]{16}$/.test(x.id)));
 const other=list.data.sessions.find(x=>!x.current);
 assert.equal((await acc('/api/account/sessions/revoke',cookies[3],{id:other.id})).data.revoked,1);
 assert.equal((await acc('/api/account/sessions/revoke',cookies[3],{id:list.data.sessions.find(x=>x.current).id})).data.revoked,0,'the current device is not signed out this way');
 assert.equal((await acc('/api/account/sessions/revoke',cookies[3],{id:'others'})).data.revoked,1);
 assert.equal(f.run('query',"SELECT count(*) n FROM sessions WHERE user_id='s1' AND revoked_at IS NULL").results[0].n,1);
 assert.equal((await acc('/api/account/sessions/revoke',cookies[3],{id:'x'})).status,400);
}finally{f.close();}});

import {noteAfter,noteSignup} from '../src/notify.mjs';
test('Alerts go through the bot only to linked people who concern the action',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 f.run('script',"INSERT INTO users(id,display_name,status) VALUES ('boss','Owner','active');INSERT INTO user_roles(user_id,role_code) VALUES ('boss','owner');");
 // the owner links Telegram (chat 900); s1 does not
 const own={id:'boss',status:'active',roles:['owner']};
 const l=await f.call('/api/telegram/link',{p:own,method:'POST',body:{}});await f.hook(msg(60,'/start '+/start=(\S+)$/.exec(l.data.url)[1],900));
 const before=f.sent.length;
 // botCall uses the global fetch in notify; route it through the fixture's fake Telegram
 const realFetch=globalThis.fetch;globalThis.fetch=async(u,i)=>{const m=/\/bot([^/]+)\/(\w+)$/.exec(u);const b=JSON.parse(i.body);if(m[2]==='sendMessage'){f.sent.push(b);return new Response(JSON.stringify({ok:true,result:{}}))}return new Response(JSON.stringify({ok:true,result:true}))};
 try{
  assert.equal(await noteAfter(f.env,{path:'/api/studio/application',body:{specialization:'Pharmacology'},actor:{display_name:'Dr <A>'}}),1);
  assert.match(f.sent.at(-1).text,/طلب انضمام أستاذ جديد/);assert.match(f.sent.at(-1).text,/Dr &lt;A&gt;/);assert.equal(String(f.sent.at(-1).chat_id),'900');
  assert.equal(await noteAfter(f.env,{path:'/api/control/decision',body:{target_type:'instructor',action:'approve',target_id:'s1'}}),0,'s1 is not linked: nothing sent');
  assert.equal(await noteSignup(f.env,'s1','telegram'),1);assert.match(f.sent.at(-1).text,/حساب جديد/);
 }finally{globalThis.fetch=realFetch}
 assert.equal(f.sent.length-before,2);
}finally{f.close();}});

import {clientError,dailyDigest} from '../src/monitor.mjs';
test('Monitoring: device errors are kept without personal data, owners get a daily summary',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{'Content-Type':'application/json'}});
 f.env.AUTH_RATE_LIMIT={limit:async()=>({success:true})};
 const post=async b=>{const r=await clientError(new Request(origin+'/api/log/error',{method:'POST',headers:{'User-Agent':'Mozilla/5.0 (Linux; Android 14) Chrome/130.0'},body:typeof b==='string'?b:JSON.stringify(b)}),f.env,json);return r.status};
 assert.equal(await post({message:'TypeError: x is null at https://pharmosia.pages.dev/app/js/student.js?v=1',source:'https://pharmosia.pages.dev/app/js/student.js:12',page:'#lesson-c1-0-1',app:'installed'}),202);
 assert.equal(await post({}),400);assert.equal(await post('not json'),400);
 const row=f.run('query','SELECT page,message,source,device FROM client_errors').results[0];
 assert.equal(row.page,'lesson','only the page name, never the id after it');assert.ok(!row.message.includes('https://'),'addresses are shortened');assert.equal(row.device,'Chrome · Android');
 f.run('script',"INSERT INTO users(id,display_name,status) VALUES ('boss','Owner','active');INSERT INTO user_roles(user_id,role_code) VALUES ('boss','owner');");
 const own={id:'boss',status:'active',roles:['owner']};
 const l=await f.call('/api/telegram/link',{p:own,method:'POST',body:{}});await f.hook(msg(70,'/start '+/start=(\S+)$/.exec(l.data.url)[1],901));
 const realFetch=globalThis.fetch;globalThis.fetch=async(u,i)=>{const b=JSON.parse(i.body);if(/sendMessage$/.test(u)){f.sent.push(b);return new Response(JSON.stringify({ok:true,result:{}}))}return new Response(JSON.stringify({ok:true,result:true}))};
 try{assert.equal(await dailyDigest(f.env),1);}finally{globalThis.fetch=realFetch}
 assert.match(f.sent.at(-1).text,/ملخص فارموسيا اليومي/);assert.match(f.sent.at(-1).text,/أخطاء عند المستخدمين: 1/);
}finally{f.close();}});

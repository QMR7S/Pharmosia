import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {telegram,telegramAuth,webhookSecret,_resetInfoCache} from '../src/telegram.mjs';
import {readdirSync} from 'node:fs';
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
 for(const n of readdirSync(new URL('../database/migrations/',import.meta.url)).filter(x=>/^\d{4}_.*\.sql$/.test(x)).sort())run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',"INSERT INTO users(id,display_name,status) VALUES ('s1','Student <One>','active'),('s2','Student Two','active');INSERT INTO user_roles(user_id,role_code) VALUES ('s1','student'),('s2','student');");
 const st=(sql,params)=>({sql,params,bind(...p){return st(sql,p)},first:async()=>run('query',sql,params||[]).results[0]||null,all:async()=>run('query',sql,params||[]),run:async()=>run('query',sql,params||[])});
 const DB={prepare:sql=>st(sql,[]),async batch(list){const r=exec({kind:'batch',stmts:list.map(s=>({sql:s.sql,params:s.params||[]}))});if(!r.ok)throw Error(r.error);return []}};
 const sent=[];let webhookUrl='';
 const fetcher=async(url,init)=>{
  if(/\/file\/bot/.test(url))return new Response(new TextEncoder().encode('%PDF-1.7\n'+'x'.repeat(200)));
  const m=/\/bot([^/]+)\/(\w+)$/.exec(url),b=JSON.parse(init.body);assert.equal(m[1],BOT);
  const ok=result=>new Response(JSON.stringify({ok:true,result}),{headers:{'Content-Type':'application/json'}});
  if(m[2]==='getMe')return ok({id:1,is_bot:true,first_name:'Pharmosia',username:'Pharmoapp',has_main_web_app:true});
  if(m[2]==='getWebhookInfo')return ok({url:webhookUrl,pending_update_count:0});
  if(m[2]==='setWebhook'){webhookUrl=b.url;assert.equal(b.secret_token,await webhookSecret(BOT));return ok(true);}
  if(m[2]==='setMyCommands'||m[2]==='setChatMenuButton')return ok(true);
  if(m[2]==='sendMessage'){sent.push(b);return ok({message_id:sent.length});}
  if(m[2]==='answerCallbackQuery'||m[2]==='editMessageText'){sent.push({method:m[2],...b});return ok(true);}
  if(m[2]==='getFile')return ok({file_id:b.file_id,file_path:'documents/x.pdf'});
  throw Error('unexpected '+m[2]);
 };
 const KV=new Map();const env={DB,TELEGRAM_BOT_TOKEN:BOT,PUBLIC_ORIGIN:origin,REGISTRATION_ENABLED:'true',OWNER_TELEGRAM_IDS:'8853123027,6246913670',FILES:{put:async(k,v)=>KV.set(k,v),delete:async k=>KV.delete(k)}};
 const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{'Content-Type':'application/json'}});
 const call=async(path,{p=null,method='GET',body,headers={}}={})=>{
  const h={...headers};if(method==='POST'){h.Origin=h.Origin||origin;h['Content-Type']='application/json';}
  const r=await telegram(new Request(origin+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)}),env,p,json,{fetcher});
  return {status:r.status,data:await r.json()};
 };
 const hook=async(update)=>call('/api/telegram/webhook',{method:'POST',body:update,headers:{'X-Telegram-Bot-Api-Secret-Token':headers.secret}});
 const headers={secret:''};
 const auth=async(path,cookies='',o=origin)=>{const r=await telegramAuth(new Request(origin+path,{method:'POST',headers:{Origin:o,Cookie:cookies,'User-Agent':'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile'}}),env,{fetcher});return {status:r.status,data:await r.json(),cookies:r.headers.getSetCookie()};};
 return {KV,auth,run,call,hook,sent,env,headers,init:async()=>{headers.secret=await webhookSecret(BOT);},close:()=>rmSync(dir,{recursive:true,force:true}),get webhookUrl(){return webhookUrl}};
}

const msg=(id,text,from)=>({update_id:id,message:{message_id:id,chat:{id:from,type:'private'},from:{id:from,is_bot:false,first_name:'X'},text}});
const cbq=(id,data,from,mid=5)=>({update_id:id,callback_query:{id:'cb'+id,data,from:{id:from},message:{message_id:mid,chat:{id:from,type:'private'}}}});
const last=(f,pred)=>[...f.sent].reverse().find(pred||(()=>true));
const keys=m=>JSON.stringify(m.reply_markup||{});
test('Telegram panels: student courses and one-tap lecture link, instructor requests/answers/files, read-only owner panel',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 f.run('script',`INSERT INTO users(id,display_name,status) VALUES ('t','Dr Teacher','active'),('rev','Owner','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('t','instructor'),('t','student'),('rev','owner'),('rev','student');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('t','approved','rev',CURRENT_TIMESTAMP);
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','rev',unixepoch()-1,unixepoch()+3600),('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','t',unixepoch()-1,unixepoch()+3600);
 INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('fixture-mfa','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',unixepoch()-1,unixepoch()+300);
 INSERT INTO access_codes(id,kind,issuer_id,recipient_id,session_hash,mfa_id,code_hash,duration_days,expires_at,reason) VALUES ('lic1','instructor','rev','t','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','ddddddddddddddddddddddddddddddddddddddddddd',365,unixepoch()+300,'Synthetic fixture');
 INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES ('red1','lic1','t','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
 INSERT INTO disciplines VALUES ('pharm','pharm','الصيدلة','Pharmacy');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','t','a','Academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','pharm','c1','Pharmacology',25000,'published','rev',CURRENT_TIMESTAMP);
 INSERT INTO sections(id,course_id,title,position) VALUES ('sec','c1','Unit',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('l1','c1','sec','Intro',0,'video',0);
 INSERT INTO lesson_media(lesson_id,youtube_id,updated_by) VALUES ('l1','dQw4w9WgXcQ','t');
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at,ends_at) VALUES ('g1','s1','c1','manual','g1',unixepoch()-10,unixepoch()+864000);
 INSERT INTO course_showcase(course_id,telegram_channel,updated_by) VALUES ('c1','+AbCdEfGhIjKl','t');
 INSERT INTO instructor_showcase(user_id,telegram) VALUES ('t','dr_teacher');
 INSERT INTO course_comments(id,course_id,user_id,kind,body) VALUES ('q1','c1','s1','question','Does it cover chapter 3?');
 INSERT INTO subscription_requests(id,course_id,student_id,instructor_id,message) VALUES ('r1','c1','s2','t','Paid via Zain Cash');
 INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES ('s1','101','101','s1tg','S'),('t','202','202','ttg','T'),('s2','303','303','s2tg','S2');`);
 // student: /menu → my courses → course card → lectures → one-tap player link
 await f.hook(msg(1,'/menu',101));let m=last(f);assert.match(m.text,/لوحتك في فارموسيا/);assert.match(keys(m),/m:my/);assert.doesNotMatch(keys(m),/t:home|o:home/);
 await f.hook(cbq(2,'m:my',101));m=last(f,x=>x.method==='editMessageText');assert.match(keys(m),/m:c:c1/);
 await f.hook(cbq(3,'m:c:c1',101));m=last(f,x=>x.method==='editMessageText');assert.match(m.text,/تقدّمك/);assert.match(keys(m),/t\.me\/\+AbCdEfGhIjKl/);assert.match(keys(m),/t\.me\/dr_teacher/);
 await f.hook(cbq(4,'m:l:c1',101));m=last(f,x=>x.method==='editMessageText');assert.match(keys(m),/"w:l1"/);
 await f.hook(cbq(5,'w:l1',101));m=last(f,x=>!x.method);assert.match(keys(m),/\/learn\/watch\.html#t=[A-Za-z0-9_-]{43}/);assert.equal(m.protect_content,true);
 assert.equal(f.run('query',"SELECT count(*) n FROM watch_tickets WHERE user_id='s1'").results[0].n,1);
 // someone without access gets no link
 await f.hook(cbq(6,'w:l1',303));m=last(f,x=>!x.method);assert.match(m.text,/غير متاحة/);
 // instructor-only areas stay closed to students
 await f.hook(cbq(7,'t:home',101));m=last(f,x=>x.method==='answerCallbackQuery');assert.match(m.text,/للأساتذة/);
 // instructor panel: overview, accept a request, answer a question by replying in the chat
 await f.hook(msg(8,'/teacher',202));m=last(f);assert.match(m.text,/لوحة الأستاذ/);assert.match(m.text,/طلبات اشتراك جديدة: <b>١<\/b>/);
 await f.hook(cbq(9,'t:ra:r1',202));assert.equal(f.run('query',"SELECT status FROM subscription_requests WHERE id='r1'").results[0].status,'accepted');
 assert.ok(f.sent.some(x=>x.chat_id==='303'&&/قبل الأستاذ/.test(x.text)),'student told on Telegram');
 await f.hook(cbq(10,'t:qr:q1',202));m=last(f,x=>!x.method);assert.equal(m.reply_markup.force_reply,true);
 await f.hook(msg(11,'Yes, all of it.',202));
 assert.equal(f.run('query',"SELECT body FROM course_comments WHERE parent_id='q1' AND user_id='t'").results[0].body,'Yes, all of it.');
 assert.ok(f.sent.some(x=>x.chat_id==='101'&&/ردّ الأستاذ/.test(x.text)),'student told about the answer');
 // add a PDF to a lecture by sending it in the chat
 await f.hook(cbq(12,'t:fl:l1',202));
 await f.hook({update_id:13,message:{message_id:13,chat:{id:202,type:'private'},from:{id:202,is_bot:false},document:{file_id:'F1',file_name:'notes.pdf',file_size:300}}});
 const lf=f.run('query',"SELECT name,mime,created_by FROM lesson_files WHERE lesson_id='l1'").results;assert.deepEqual(lf,[{name:'notes.pdf',mime:'application/pdf',created_by:'t'}]);assert.equal(f.KV.size,1);
 // owner panel: the listed Telegram ids, read-only; others refused
 await f.hook(msg(14,'/menu',6246913670));m=last(f);assert.match(keys(m),/o:home/);
 await f.hook(cbq(15,'o:home',6246913670));m=last(f,x=>x.method==='editMessageText');assert.match(m.text,/لوحة المالك/);assert.match(m.text,/التحقق الثنائي/);
 await f.hook(cbq(16,'o:apps',6246913670));m=last(f,x=>x.method==='editMessageText');assert.match(m.text,/طلبات انضمام/);
 await f.hook(cbq(17,'o:home',101));m=last(f,x=>x.method==='answerCallbackQuery');assert.equal(m.text,'غير مسموح');
 // an owner sends custom emoji: they replace the ordinary ones in buttons (and a refused send is retried as written)
 await f.hook({update_id:20,message:{message_id:20,chat:{id:6246913670,type:'private'},from:{id:6246913670,is_bot:false},text:'📚 🔔',entities:[{type:'custom_emoji',offset:0,length:2,custom_emoji_id:'5368324170671202286'},{type:'custom_emoji',offset:3,length:2,custom_emoji_id:'5368324170671202287'}]}});
 assert.equal(f.run('query','SELECT count(*) n FROM bot_emoji').results[0].n,2);
 const {_resetBotEmoji}=await import('../src/telegram.mjs');_resetBotEmoji();
 await f.hook(msg(21,'/menu',101));m=last(f,x=>!x.method&&String(x.chat_id)==='101');
 const b=m.reply_markup.inline_keyboard[0][0];assert.equal(b.icon_custom_emoji_id,'5368324170671202286');assert.equal(b.text,'كورساتي');
 assert.match(m.text,/<tg-emoji emoji-id="5368324170671202286">📚<\/tg-emoji>/);
 await f.hook(msg(22,'🔔 hello',101));   // a student can't set emoji
 assert.equal(f.run('query','SELECT count(*) n FROM bot_emoji').results[0].n,2);
 // /cancel clears a waiting step
 await f.hook(cbq(18,'t:qr:q1',202));await f.hook(msg(19,'/cancel',202));assert.equal(f.run('query','SELECT count(*) n FROM bot_state').results[0].n,0);
}finally{f.close()}});

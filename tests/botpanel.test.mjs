import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {telegram,telegramAuth,webhookSecret,_resetInfoCache} from '../src/telegram.mjs';
import {readdirSync} from 'node:fs';
import {createServer} from 'node:http';
import {tgMini} from '../src/tgmini.mjs';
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
 const sent=[],cfg={linked:null,member:false,noStyle:false,inlineOn:false,noRich:false};let webhookUrl='';
 const fetcher=async(url,init)=>{
  if(/\/file\/bot/.test(url))return new Response(new TextEncoder().encode('%PDF-1.7\n'+'x'.repeat(200)));
  const m=/\/bot([^/]+)\/(\w+)$/.exec(url),b=JSON.parse(init.body);assert.equal(m[1],BOT);
  const ok=result=>new Response(JSON.stringify({ok:true,result}),{headers:{'Content-Type':'application/json'}});
  if(m[2]==='getMe')return ok({id:1,is_bot:true,first_name:'Pharmosia',username:'Pharmoapp',has_main_web_app:true,supports_inline_queries:cfg.inlineOn===true,inline_query_placeholder:cfg.placeholder||''});
  if(m[2]==='getWebhookInfo')return ok({url:webhookUrl,pending_update_count:0});
  if(m[2]==='setWebhook'){webhookUrl=b.url;assert.equal(b.secret_token,await webhookSecret(BOT));return ok(true);}
  if(m[2]==='setMyCommands'||m[2]==='setChatMenuButton')return ok(true);
  if(m[2]==='sendMessage'){if(cfg.noStyle&&(b.message_effect_id||JSON.stringify(b.reply_markup||{}).includes('"style"')))return new Response(JSON.stringify({ok:false,error_code:400,description:'Bad Request: button style invalid'}),{status:400});sent.push(b);return ok({message_id:sent.length});}
  if(m[2]==='savePreparedInlineMessage'){sent.push({method:m[2],...b});return ok({id:'prep'+sent.length,expiration_date:9999999999});}
  if(m[2]==='sendRichMessage'||m[2]==='sendRichMessageDraft'||(m[2]==='editMessageText'&&b.rich_message)){if(cfg.noRich)return new Response(JSON.stringify({ok:false,error_code:400,description:'Bad Request: rich messages are not supported'}),{status:400});sent.push({method:m[2],...b,...(b.rich_message&&m[2]!=='sendRichMessageDraft'?{text:b.rich_message.html}:{})});return ok(m[2]==='sendRichMessageDraft'?true:{message_id:sent.length});}
  if(m[2]==='setMessageReaction'){sent.push({method:m[2],...b});return ok(true);}
  if(m[2]==='answerGuestQuery'){const ic=b.result&&b.result.input_message_content;if(ic&&ic.rich_message&&cfg.noRich)return new Response(JSON.stringify({ok:false,error_code:400,description:'Bad Request: rich messages are not supported'}),{status:400});sent.push({method:m[2],...b});return ok({inline_message_id:'gim'+sent.length});}
  if(m[2]==='sendPoll'){sent.push({method:m[2],...b});return ok({message_id:sent.length,poll:{id:'poll'+sent.length}});}
  if(m[2]==='sendMessageDraft'||m[2]==='sendChatAction'||m[2]==='setMySettings'||m[2]==='setMyDescription'||m[2]==='setMyShortDescription'){sent.push({method:m[2],...b});return ok(true);}
  if(m[2]==='answerCallbackQuery'||m[2]==='editMessageText'||m[2]==='editMessageReplyMarkup'){sent.push({method:m[2],...b});return ok(true);}
  if(m[2]==='getFile')return ok({file_id:b.file_id,file_path:'documents/x.pdf'});
  if(m[2]==='answerInlineQuery'||m[2]==='deleteMessage'||m[2]==='setMyDefaultAdministratorRights'){sent.push({method:m[2],...b});return ok(true);}
  if(m[2]==='getChat')return ok({id:b.chat_id,type:'channel',title:'Test Channel',username:'testchan',...(cfg.linked?{linked_chat_id:cfg.linked}:{})});
  if(m[2]==='getChatMember')return ok({status:cfg.member?'administrator':'left'});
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
 return {KV,cfg,fetcher,auth,run,call,hook,sent,env,headers,init:async()=>{headers.secret=await webhookSecret(BOT);},close:()=>rmSync(dir,{recursive:true,force:true}),get webhookUrl(){return webhookUrl}};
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
 // reset asks first; only the confirm button deletes
 const tap=(id,data)=>f.hook({update_id:id,callback_query:{id:'er'+id,data,from:{id:6246913670},message:{message_id:20,chat:{id:6246913670,type:'private'}}}});
 const count=()=>f.run('query','SELECT count(*) n FROM bot_emoji').results[0].n;
 await f.hook(msg(9001,'/emoji_reset',6246913670));assert.equal(count(),2);
 await tap(9002,'er:no');assert.equal(count(),2);
 await tap(9003,'er:yes');assert.equal(count(),0);
 // /cancel clears a waiting step
 await f.hook(cbq(18,'t:qr:q1',202));await f.hook(msg(19,'/cancel',202));assert.equal(f.run('query','SELECT count(*) n FROM bot_state').results[0].n,0);
}finally{f.close()}});

test('Telegram bot language: follows the account language, the 🌐 button and /lang; notifications use the reader’s language',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 f.run('script',`INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES ('s1','101','101','s1tg','S'),('s2','303','303','s2tg','S2');UPDATE users SET locale='en' WHERE id='s1';`);
 // account language English → the panel, its buttons and the numbers are English
 await f.hook(msg(1,'/menu',101));let m=last(f);
 assert.match(m.text,/Your Pharmosia dashboard/);assert.match(m.text,/Your active courses: <b>0<\/b>/);assert.doesNotMatch(m.text,/لوحتك|[٠-٩]/);
 assert.match(keys(m),/My courses/);assert.match(keys(m),/🌐 العربية/);assert.match(keys(m),/"m:lang"/);
 // the user's own Arabic name is never touched
 f.run('script',"UPDATE users SET display_name='أبو طالب' WHERE id='s1'");await f.hook(msg(2,'/menu',101));m=last(f);assert.match(m.text,/أبو طالب/);
 // 🌐 switches to Arabic, for the account too (the app and the Mini App follow)
 await f.hook(cbq(3,'m:lang',101));m=last(f,x=>x.method==='editMessageText');assert.match(m.text,/لوحتك في فارموسيا/);assert.match(keys(m),/🌐 English/);
 assert.equal(f.run('query',"SELECT locale FROM users WHERE id='s1'").results[0].locale,'ar');
 // /lang flips it back
 await f.hook(msg(4,'/lang',101));m=last(f,x=>!x.method);assert.match(m.text,/Your Pharmosia dashboard/);
 // an unlinked Telegram user with an English phone: English, and the choice is kept in the bot
 await f.hook({update_id:5,message:{message_id:5,chat:{id:404,type:'private'},from:{id:404,is_bot:false,first_name:'Z',language_code:'en'},text:'/menu'}});m=last(f);assert.match(m.text,/Welcome to Pharmosia/);
 await f.hook({update_id:6,callback_query:{id:'cb6',data:'m:lang',from:{id:404,language_code:'en'},message:{message_id:9,chat:{id:404,type:'private'}}}});m=last(f,x=>x.method==='editMessageText');assert.match(m.text,/أهلاً بك في فارموسيا/);
 assert.equal(f.run('query',"SELECT lang FROM bot_prefs WHERE telegram_user_id='404'").results[0].lang,'ar');
 // a notification goes out in each reader's language
 const {pushTelegram}=await import('../src/notify.mjs');
 const orig=globalThis.fetch;const out=[];globalThis.fetch=async(u,i)=>{out.push(JSON.parse(i.body));return new Response(JSON.stringify({ok:true,result:{}}))};
 try{await pushTelegram(f.env,['s1','s2'],'❓ <b>سؤال جديد</b> على «Pharmacology»:\nhi','course-c1')}finally{globalThis.fetch=orig}
 const en=out.find(x=>x.chat_id==='101'),ar=out.find(x=>x.chat_id==='303');
 assert.match(en.text,/New question/);assert.match(JSON.stringify(en.reply_markup),/Open Pharmosia/);assert.match(ar.text,/سؤال جديد/);
}finally{f.close()}});

test('Bot reminders: one nudge per quiet spell for inactive subscribers, weekly instructor report on Thursdays',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 const now=Math.floor(Date.now()/1000);
 f.run('script',`INSERT INTO users(id,display_name,status,locale) VALUES ('t','Dr Teacher','active','en'),('rev','Owner','active','ar'),('s3','Fresh','active','ar');
 INSERT INTO user_roles(user_id,role_code) VALUES ('t','instructor'),('rev','owner'),('s3','student');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('t','approved','rev',CURRENT_TIMESTAMP);
 INSERT INTO disciplines VALUES ('pharm','pharm','الصيدلة','Pharmacy');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','t','a','Academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','pharm','c1','Pharmacology',25000,'published','rev',CURRENT_TIMESTAMP);
 INSERT INTO sections(id,course_id,title,position) VALUES ('sec','c1','Unit',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('l1','c1','sec','Intro',0,'video',0),('l2','c1','sec','Receptors',1,'video',0);
 INSERT INTO lesson_media(lesson_id,youtube_id,updated_by) VALUES ('l2','dQw4w9WgXcQ','t');
 INSERT INTO progress(user_id,course_id,lesson_id,completed,updated_at) VALUES ('s1','c1','l1',1,datetime(${now}-4*86400,'unixepoch'));
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at,ends_at) VALUES ('g1','s1','c1','manual','g1',${now}-10*86400,${now}+864000),('g3','s3','c1','manual','g3',${now}-3600,NULL),('g2','s2','c1','manual','g2',${now}-3*86400,NULL);
 INSERT INTO course_comments(id,course_id,user_id,kind,body) VALUES ('q1','c1','s1','question','Chapter 3?');
 INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES ('s1','101','101','a','S'),('s3','103','103','c','F'),('t','202','202','t','T');`);
 const {nudgeInactive,weeklyReports,eveningRun}=await import('../src/nudges.mjs');
 const out=[];const fetcher=async(u,i)=>{out.push(JSON.parse(i.body));return new Response(JSON.stringify({ok:true,result:{}}))};
 assert.equal(await nudgeInactive(f.env,fetcher,now),1,'only the quiet, linked subscriber');   // s3 just subscribed, s2 not linked
 let m=out.find(x=>x.chat_id==='101');assert.match(m.text,/اشتقنا لك/);assert.match(m.text,/٥٠٪/);assert.match(m.text,/Receptors/);assert.equal(m.reply_markup.inline_keyboard[0][0].callback_data,'w:l2');
 assert.equal(await nudgeInactive(f.env,fetcher,now+86400),0,'not again during the same quiet spell');
 // back to studying, then quiet again → one new reminder
 f.run('script',`INSERT INTO lesson_watch(user_id,lesson_id,course_id,position_seconds,max_seconds,duration_seconds,slices,updated_at) VALUES ('s1','l2','c1',30,30,600,'10000000000000000000',datetime(${now}+2*86400,'unixepoch'))`);
 out.length=0;await nudgeInactive(f.env,fetcher,now+3*86400);assert.deepEqual(out.map(x=>x.chat_id),['103'],'s1 studied a day ago; the new subscriber has been quiet 3 days');
 out.length=0;await nudgeInactive(f.env,fetcher,now+5*86400);assert.deepEqual(out.map(x=>x.chat_id),['101']);
 // weekly report: in the instructor's language, once a week
 out.length=0;assert.equal(await weeklyReports(f.env,fetcher,now),1);m=out[0];
 assert.equal(m.chat_id,'202');assert.match(m.text,/Your weekly Pharmosia report/);assert.match(m.text,/Awaiting your reply: <b>1<\/b>/);assert.match(JSON.stringify(m.reply_markup),/t:qs/);
 assert.equal(await weeklyReports(f.env,fetcher,now+86400),0,'once a week');
 // the evening run sends the report only on Thursday (Baghdad)
 let d=now;while(new Date((d+3*3600)*1000).getUTCDay()!==3)d+=86400;
 assert.equal((await eveningRun(f.env,fetcher,d+7*86400)).reports,0,'Wednesday: no report');assert.equal((await eveningRun(f.env,fetcher,d+8*86400)).reports,1,'Thursday: the report');
}finally{f.close()}});

test('Telegram question bank: panel from /qbank, grading and review boxes shared with the app, locked sets stay closed, accounts stay separate',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 f.run('script',`INSERT INTO users(id,display_name,status) VALUES ('rev','Owner','active');
 INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES ('s1','101','101','s1tg','S'),('s2','303','303','s2tg','S2');
 INSERT INTO qb_subjects(id,field,stage,name,curriculum) VALUES ('sub1','pharmacy',3,'Pharmacology','2025-2026');
 INSERT INTO qb_sets(id,subject_id,title,type,curriculum,status,free,created_by) VALUES ('set1','sub1','Basics','general','2025-2026','published',1,'rev'),('set2','sub1','Premium','general','2025-2026','published',0,'rev');
 INSERT INTO qb_questions(id,set_id,kind,stem,options,answer,explanation,position) VALUES
  ('q1','set1','single','Which is a beta blocker?','["Atenolol","Amlodipine","Lisinopril"]','[0]','Atenolol is a beta-1 selective blocker.',0),
  ('q2','set1','multi','Select ALL ACE inhibitors','["Lisinopril","Losartan","Enalapril"]','[0,2]','Losartan is an ARB.',1),
  ('q3','set2','single','Locked question','["A","B"]','[1]','x',0);`);
 const edits=()=>f.sent.filter(x=>x.method==='editMessageText');
 // /qbank opens the panel for a linked account only
 await f.hook(msg(1,'/qbank',101));let m=last(f);assert.match(m.text,/بنك الأسئلة/);assert.match(keys(m),/q:go/);assert.match(keys(m),/q:subs/);assert.match(keys(m),/index\.html#qbank/);
 await f.hook(msg(2,'/menu',101));m=last(f);assert.match(keys(m),/q:home/);
 await f.hook(cbq(3,'q:home',999));m=last(f,x=>x.method==='editMessageText'||!x.method);assert.doesNotMatch(keys(m),/q:go/);
 // subjects → sets → first question of the set
 await f.hook(cbq(4,'q:subs',101));assert.match(keys(edits().at(-1)),/q:sj:sub1:0/);
 await f.hook(cbq(5,'q:sj:sub1:0',101));m=edits().at(-1);assert.match(keys(m),/q:st:set1/);assert.match(keys(m),/q:st:set2/);assert.match(m.text,/Pharmacology/);
 await f.hook(cbq(6,'q:st:set1',101));m=edits().at(-1);assert.match(m.text,/Which is a beta blocker/);assert.match(keys(m),/q:a:q1:1:s/);
 // a correct answer is recorded in the student's own progress, same columns the app writes
 await f.hook(cbq(7,'q:a:q1:1:s',101));m=edits().at(-1);assert.match(m.text,/إجابة صحيحة/);assert.match(m.rich_message.html,/<table bordered striped>/);assert.match(m.rich_message.html,/<td>✅<\/td><td><b>A<\/b>\) Atenolol<\/td>/);assert.match(m.rich_message.html,/<details open><summary>📝 الشرح<\/summary><p>Atenolol is a beta-1 selective blocker\.<\/p><\/details>/);assert.match(JSON.stringify(m.reply_markup),/q:sx:q1/);assert.match(m.text,/beta-1 selective/);assert.match(keys(m),/q:sx:q1/);
 let pr=f.run('query',"SELECT tries,correct,box,marked FROM qb_progress WHERE user_id='s1' AND question_id='q1'").results[0];assert.deepEqual(pr,{tries:1,correct:1,box:null,marked:0});
 // next question is the multi-answer one: toggling does not record anything until it is confirmed
 await f.hook(cbq(8,'q:sx:q1',101));m=edits().at(-1);assert.match(m.text,/ACE inhibitors/);assert.match(keys(m),/q:t:q2:1:s/);
 await f.hook(cbq(9,'q:t:q2:1:s',101));m=edits().at(-1);assert.match(keys(m),/q:a:q2:1:s/);assert.equal(f.run('query',"SELECT count(*) n FROM qb_progress WHERE question_id='q2'").results[0].n,0);
 await f.hook(cbq(10,'q:a:q2:1:s',101));m=edits().at(-1);assert.match(m.text,/إجابة غير صحيحة/);
 pr=f.run('query',"SELECT tries,correct,box FROM qb_progress WHERE user_id='s1' AND question_id='q2'").results[0];assert.deepEqual(pr,{tries:1,correct:0,box:0});
 // the mistake is due now: it opens the review, and answering it right moves it out of "due"
 await f.hook(cbq(11,'q:home',101));m=edits().at(-1);assert.match(m.text,/<b>٢<\/b>/);assert.match(keys(m),/q:ms/);
 await f.hook(cbq(12,'q:ms',101));m=edits().at(-1);assert.match(m.text,/ACE inhibitors/);
 await f.hook(cbq(13,'q:a:q2:5:m',101));m=edits().at(-1);assert.match(m.text,/إجابة صحيحة/);
 await f.hook(cbq(14,'q:ms',101));m=edits().at(-1);assert.match(m.text,/لا أخطاء مستحقة/);
 pr=f.run('query',"SELECT box FROM qb_progress WHERE user_id='s1' AND question_id='q2'").results[0];assert.equal(pr.box,1);
 // saving a question works and flips the button
 await f.hook(cbq(15,'q:k:q2:s',101));m=f.sent.filter(x=>x.method==='editMessageReplyMarkup').at(-1);assert.match(keys(m),/محفوظ/);
 assert.equal(f.run('query',"SELECT marked FROM qb_progress WHERE user_id='s1' AND question_id='q2'").results[0].marked,1);
 await f.hook(cbq(16,'q:sv',101));assert.match(edits().at(-1).text,/ACE inhibitors/);
 // a premium set is closed without a subscription: it can be neither opened nor answered by crafting the callback
 await f.hook(cbq(17,'q:st:set2',101));assert.match(edits().at(-1).text,/للمشتركين/);
 await f.hook(cbq(18,'q:a:q3:2:s',101));assert.equal(f.run('query',"SELECT count(*) n FROM qb_progress WHERE question_id='q3'").results[0].n,0);
 // another account has its own progress: nothing leaks from s1, and an unlinked chat never reaches the bank
 await f.hook(cbq(19,'q:home',303));m=edits().at(-1);assert.match(m.text,/أجبت: <b>٠<\/b>/);
 assert.equal(f.run('query',"SELECT count(*) n FROM qb_progress WHERE user_id='s2'").results[0].n,0);
 // malformed callback data is ignored
 await f.hook(cbq(20,'q:a:q1:zz:s',101));assert.equal(f.run('query',"SELECT tries FROM qb_progress WHERE user_id='s1' AND question_id='q1'").results[0].tries,1);
 // where Telegram refuses rich messages the classic feedback is shown
 f.cfg.noRich=true;await f.hook(cbq(30,'q:a:q2:5:m',101));m=edits().at(-1);assert.match(m.text,/إجابة صحيحة/);assert.ok(!m.rich_message);f.cfg.noRich=false;
 // English reader gets English buttons
 f.run('query',"UPDATE users SET locale='en' WHERE id='s1'");await f.hook(cbq(21,'q:home',101));m=edits().at(-1);assert.match(m.text,/Question bank/);assert.match(keys(m),/Quick question/);
}finally{f.close()}});

/* ---------- inline mode and channel comments ---------- */
async function aiUpstream(reply){
 const seen=[];const srv=createServer(async(req,res)=>{const parts=[];for await(const c of req)parts.push(c);const raw=Buffer.concat(parts).toString();seen.push({url:req.url,auth:req.headers.authorization,body:raw?JSON.parse(raw):null});
  if(req.url==='/oa/chat/completions'){res.writeHead(200,{'Content-Type':'text/event-stream'});res.write('data: '+JSON.stringify({choices:[{delta:{content:reply}}]})+'\n\n');res.write('data: [DONE]\n\n');return res.end()}
  res.writeHead(404);res.end('{}')});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 return {base:'http://127.0.0.1:'+srv.address().port,seen,close:()=>new Promise(r=>srv.close(r))};
}
const seedInline=(f,base)=>f.run('script',`INSERT INTO users(id,display_name,status) VALUES ('t','Dr Teacher','active'),('rev','Owner','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('t','instructor'),('t','student'),('rev','owner'),('rev','student');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('t','approved','rev',CURRENT_TIMESTAMP);
 INSERT INTO disciplines VALUES ('pharm','pharm','الصيدلة','Pharmacy');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','t','a','Academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','pharm','c1','Pharmacology Basics',25000,'published','rev',CURRENT_TIMESTAMP),('c2','a','pharm','c2','Hidden draft course',0,'draft',NULL,NULL);
 INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES ('s1','101','101','s1tg','S');
 INSERT INTO qb_subjects(id,field,stage,name,curriculum) VALUES ('sub1','pharmacy',3,'Pharmacology','2025-2026');
 INSERT INTO qb_sets(id,subject_id,title,type,curriculum,status,free,created_by) VALUES ('set1','sub1','Basics','general','2025-2026','published',1,'rev'),('set2','sub1','Premium','general','2025-2026','published',0,'rev');
 INSERT INTO qb_questions(id,set_id,kind,stem,options,answer,explanation,position) VALUES
  ('q1','set1','single','Which is a beta blocker?','["Atenolol","Amlodipine","Lisinopril"]','[0]','Atenolol is a beta-1 selective blocker.',0),
  ('q3','set2','single','Locked question about heparin','["A","B"]','[1]','x',0);
 INSERT INTO ai_providers(id,label,kind,base_url,model,key_mode,key_ref,vision,files,priority,enabled,created_by,scope) VALUES ('bp1','Bot test','openai','${base}/oa','m','secret','BOTAI_KEY',0,0,1,1,'rev','bot');`);
const iq=(id,query,from,lang='ar')=>({update_id:id,inline_query:{id:'iq'+id,from:{id:from,is_bot:false,first_name:'X',language_code:lang},query,offset:''}});
const answers=f=>f.sent.filter(x=>x.method==='answerInlineQuery');
const edits=f=>f.sent.filter(x=>x.method==='editMessageText');

test('Telegram inline mode: public search of courses, sets and questions without answers; assistant answer edited in for linked students within their allowance',async()=>{_resetInfoCache();const up=await aiUpstream('**الفرق** بين الجرعتين:\n- التحميلية سريعة\n- الصيانة ثابتة\n`Vd` مهم');const f=fixture();await f.init();f.env.BOTAI_KEY='sk-bot-test-1234567890';try{
 seedInline(f,up.base);
 // empty query: a short guide, never an answer key
 await f.hook(iq(1,'',999));let a=answers(f).at(-1);assert.ok(a.results.some(r=>r.id==='hint')&&a.results.some(r=>r.id==='qbank'));assert.doesNotMatch(JSON.stringify(a.results),/beta-1 selective/);
 // search: published courses only, with a link into the app; sets; free questions only
 await f.hook(iq(2,'Pharmacology',999));a=answers(f).at(-1);const ids=a.results.map(r=>r.id);assert.ok(ids.includes('c:c1'));assert.ok(!ids.includes('c:c2'),'drafts never appear');assert.ok(ids.includes('s:set1'));assert.ok(ids.includes('ai'));
 const course=a.results.find(r=>r.id==='c:c1');assert.match(course.input_message_content.message_text,/25,000 IQD/);assert.match(JSON.stringify(course.reply_markup),/index\.html#course-c1/);
 assert.equal(a.is_personal,true);
 await f.hook(iq(3,'beta blocker',999));a=answers(f).at(-1);const qc=a.results.find(r=>r.id==='q:q1');assert.ok(qc);assert.match(JSON.stringify(qc.reply_markup),/start=qq_q1/);assert.doesNotMatch(JSON.stringify(a.results),/beta-1 selective/);
 await f.hook(iq(4,'heparin',999));a=answers(f).at(-1);assert.ok(!a.results.some(r=>r.id==='q:q3'),'questions of subscriber sets are never shared');
 await f.hook(iq(5,'Premium',999));a=answers(f).at(-1);const ps=a.results.find(r=>r.id==='s:set2');assert.ok(ps);assert.match(ps.input_message_content.message_text,/للمشتركين/);
 await f.hook(iq(6,'LIKE%_',999));a=answers(f).at(-1);assert.ok(!a.results.some(r=>/^(c|s|q):/.test(r.id)),'wildcards are literal');
 // English readers get English cards
 await f.hook(iq(7,'Pharmacology',999,'en'));a=answers(f).at(-1);assert.match(a.results.find(r=>r.id==='c:c1').input_message_content.message_text,/IQD/);assert.match(a.results.find(r=>r.id==='ai').title,/Ask the assistant/);
 // assistant mode: a placeholder that can be edited, and a link prompt for people without an account
 await f.hook(iq(8,'? ما الفرق بين الجرعة التحميلية وجرعة الصيانة',101));a=answers(f).at(-1);assert.deepEqual(a.results.map(r=>r.id),['ai']);assert.ok(a.results[0].reply_markup.inline_keyboard.length>0);assert.equal(a.cache_time,0);assert.equal(a.button,undefined);
 await f.hook(iq(9,'? hello there',999));a=answers(f).at(-1);assert.equal(a.button.start_parameter,'inline');
 // picking it: the answer replaces the placeholder, in HTML, with the signature; costs one of the student's daily questions
 await f.hook({update_id:10,chosen_inline_result:{result_id:'ai',from:{id:101,language_code:'ar'},query:'? ما الفرق بين الجرعة التحميلية وجرعة الصيانة',inline_message_id:'im1'}});
 let e=edits(f).at(-1);assert.equal(e.inline_message_id,'im1');const h=e.rich_message.html;assert.match(h,/<b>الفرق<\/b>/);assert.match(h,/<li>التحميلية سريعة<\/li>/);assert.match(h,/<code>Vd<\/code>/);assert.match(h,/<footer>— 💊 <b>Pharmosia<\/b> · @Pharmoapp<\/footer>/);assert.equal(e.rich_message.skip_entity_detection,true);assert.equal(e.rich_message.is_rtl,true);assert.match(JSON.stringify(e.reply_markup),/index\.html#assistant/);
 assert.equal(f.run('query',"SELECT count FROM ai_usage WHERE user_id='s1'").results[0].count,1);
 assert.equal(up.seen.at(-1).auth,'Bearer sk-bot-test-1234567890');assert.match(JSON.stringify(up.seen.at(-1).body.messages),/الفرق بين الجرعة/);
 assert.equal(f.run('query',"SELECT ok FROM ai_events WHERE user_id='s1' ORDER BY rowid DESC LIMIT 1").results[0].ok,1);
 // embedded links: free sets and questions that match the question are offered under the answer ("test yourself")
 f.run('query',"UPDATE ai_usage SET count=0 WHERE user_id='s1'");await f.hook({update_id:101,chosen_inline_result:{result_id:'ai',from:{id:101,language_code:'ar'},query:'? basics of beta blocker drugs',inline_message_id:'imR'}});
 const hr=edits(f).at(-1).rich_message.html;assert.match(hr,/اختبر نفسك/);assert.match(hr,/start=qs_set1/);assert.match(hr,/start=qq_q1/);assert.doesNotMatch(hr,/qq_q3|qs_set2/,'never the subscriber set');
 // Telegram refuses rich messages for this inline message: the classic edit with the same content
 f.cfg.noRich=true;f.run('query',"UPDATE ai_usage SET count=0 WHERE user_id='s1'");await f.hook({update_id:102,chosen_inline_result:{result_id:'ai',from:{id:101,language_code:'ar'},query:'? classic please',inline_message_id:'imC'}});
 e=edits(f).at(-1);assert.equal(e.inline_message_id,'imC');assert.match(e.text,/<b>الفرق<\/b>/);assert.equal(e.parse_mode,'HTML');f.cfg.noRich=false;f.run('query',"UPDATE ai_usage SET count=1 WHERE user_id='s1'");
 // an unlinked person cannot spend anything
 await f.hook({update_id:11,chosen_inline_result:{result_id:'ai',from:{id:999,language_code:'ar'},query:'? hi',inline_message_id:'im2'}});
 e=edits(f).at(-1);assert.equal(e.inline_message_id,'im2');assert.match(e.text,/لحسابات فارموسيا المرتبطة/);assert.equal(f.run('query',"SELECT count(*) n FROM ai_usage").results[0].n,1);
 // other results are not edited, and the daily allowance is respected
 const before=edits(f).length;await f.hook({update_id:12,chosen_inline_result:{result_id:'c:c1',from:{id:101},query:'x',inline_message_id:'im3'}});assert.equal(edits(f).length,before);
 f.run('query',"UPDATE ai_usage SET count=20 WHERE user_id='s1'");const calls=up.seen.length;
 await f.hook({update_id:13,chosen_inline_result:{result_id:'ai',from:{id:101,language_code:'ar'},query:'? another question',inline_message_id:'im4'}});
 assert.match(edits(f).at(-1).text,/حدّك اليومي/);assert.equal(up.seen.length,calls,'no model call once the allowance is used');
 // a model failure gives the question back
 f.run('query',"UPDATE ai_usage SET count=3 WHERE user_id='s1'");f.run('query',"UPDATE ai_providers SET enabled=0");
 await f.hook({update_id:14,chosen_inline_result:{result_id:'ai',from:{id:101,language_code:'ar'},query:'? fails',inline_message_id:'im5'}});
 assert.match(edits(f).at(-1).text,/تعذّر على المساعد/);assert.equal(f.run('query',"SELECT count FROM ai_usage WHERE user_id='s1'").results[0].count,3);
 // deep link from a shared question card opens it for a linked student, explains linking otherwise
 await f.hook({update_id:15,message:{message_id:15,chat:{id:101,type:'private'},from:{id:101,is_bot:false,first_name:'S'},text:'/start qq_q1'}});
 let m=last(f,x=>!x.method);assert.match(m.text,/Which is a beta blocker/);assert.match(keys(m),/q:a:q1:1:g/);
 await f.hook({update_id:16,message:{message_id:16,chat:{id:999,type:'private'},from:{id:999,is_bot:false,first_name:'Z'},text:'/start qs_set1'}});
 m=last(f,x=>!x.method);assert.match(m.text,/اربط حسابك/);
}finally{f.close();await up.close()}});

test('Telegram channels: comments are made in the discussion group under the channel post, never in the channel; setup guidance, switches, daily cap, removal',async()=>{_resetInfoCache();const up=await aiUpstream('منشور مفيد عن المضادات الحيوية، ويذكّر بإكمال الجرعة كاملة.');const f=fixture();await f.init();f.env.BOTAI_KEY='sk-bot-test-1234567890';f.env.BOT_CHANNEL_DAILY_CAP='3';try{
 seedInline(f,up.base);
 const CH=-1001234567890,GR=-1009876543210,ADDER=5;
 const post=(id,text,extra={})=>({update_id:id,channel_post:{message_id:id,chat:{id:CH,type:'channel',title:'Test Channel',username:'testchan'},date:1,text,...extra}});
 const fwd=(uid,mid,text,extra={})=>({update_id:uid,message:{message_id:mid,chat:{id:GR,type:'supergroup'},date:1,is_automatic_forward:true,forward_origin:{type:'channel',chat:{id:CH,type:'channel'},message_id:mid-300},sender_chat:{id:CH,type:'channel'},text,...extra}});
 const inChannel=()=>f.sent.filter(x=>!x.method&&String(x.chat_id)===String(CH));
 const inGroup=()=>f.sent.filter(x=>!x.method&&String(x.chat_id)===String(GR)&&x.reply_parameters);
 const dms=()=>f.sent.filter(x=>!x.method&&x.chat_id===ADDER);
 const row=()=>f.run('query',"SELECT * FROM bot_channels WHERE chat_id=?",[String(CH)]).results[0];
 const admin=(uid,st='administrator')=>({update_id:uid,my_chat_member:{chat:{id:CH,type:'channel',title:'Test Channel'},from:{id:ADDER,is_bot:false,first_name:'Admin'},date:1,old_chat_member:{status:'left'},new_chat_member:{status:st,user:{id:123456}}}});
 // 1 — the bot is made an administrator of a channel with no discussion group: registered, the person who added it is told what is missing
 await f.hook(admin(1));assert.equal(row().title,'Test Channel');assert.equal(row().comments_enabled,1);assert.match(dms().at(-1).text,/داخل المجموعة/);
 // no discussion group → no comment anywhere (nothing is ever written in the channel)
 await f.hook(post(2,'اليوم نتكلم عن المضادات الحيوية ولماذا يجب إكمال الجرعة'));assert.equal(inChannel().length,0);assert.equal(inGroup().length,0);
 // 2 — linked to a group the bot is not in: told to add it; when it joins as a member: told to make it administrator; as administrator: it greets the group
 f.cfg.linked=String(GR);f.cfg.member=false;await f.hook(admin(3));assert.equal(row().linked_chat_id,String(GR));assert.equal(row().linked_ok,0);assert.match(dms().at(-1).text,/بقيت خطوة/);
 await f.hook({update_id:4,my_chat_member:{chat:{id:GR,type:'supergroup'},from:{id:ADDER,is_bot:false,first_name:'Admin'},date:1,old_chat_member:{status:'left'},new_chat_member:{status:'member',user:{id:123456}}}});
 assert.equal(row().linked_ok,1);assert.match(dms().at(-1).text,/مشرفاً/);
 await f.hook({update_id:5,my_chat_member:{chat:{id:GR,type:'supergroup'},from:{id:ADDER,is_bot:false,first_name:'Admin'},date:1,old_chat_member:{status:'member'},new_chat_member:{status:'administrator',user:{id:123456}}}});
 assert.ok(f.sent.some(x=>!x.method&&String(x.chat_id)===String(GR)&&/سأعلّق هنا/.test(x.text)));
 // 3 — a channel post reaches the group as an automatic forward: one comment, a reply under it, with the signature
 await f.hook(post(6,'اليوم نتكلم عن المضادات الحيوية'));assert.equal(inChannel().length,0,'the channel post itself never gets a reply in the channel');
 await f.hook(fwd(7,306,'اليوم نتكلم عن المضادات الحيوية ولماذا يجب إكمال الجرعة'));
 let c=inGroup().at(-1);assert.ok(c,'a comment was posted in the group');assert.match(c.text,/المضادات الحيوية/);assert.match(c.text,/Pharmosia<\/b> · @Pharmoapp/);assert.equal(c.reply_parameters.message_id,306);assert.match(JSON.stringify(c.reply_markup),/t\.me\/Pharmoapp/);
 assert.match(JSON.stringify(up.seen.at(-1).body.messages),/POST:/);assert.match(JSON.stringify(up.seen.at(-1).body.messages),/إكمال الجرعة/);assert.equal(row().count_today,1);
 // 4 — what does not get a comment: album items without caption, empty forwards, replies and forwards that are not automatic
 const n=inGroup().length;
 await f.hook(fwd(8,308,undefined,{media_group_id:'g1',photo:[{file_id:'x',file_size:10}]}));await f.hook(fwd(9,309,undefined));
 await f.hook({update_id:10,message:{message_id:310,chat:{id:GR,type:'supergroup'},date:1,forward_origin:{type:'channel',chat:{id:CH,type:'channel'},message_id:1},text:'مُعاد توجيهه يدوياً'}});
 assert.equal(inGroup().length,n);
 // 5 — the channel admin switches comments off with a post (the bot removes it and confirms in the channel), then on again
 await f.hook(post(11,'/pharmo_off'));assert.ok(f.sent.some(x=>x.method==='deleteMessage'&&x.message_id===11));assert.match(inChannel().at(-1).text,/تم إيقاف/);assert.equal(row().comments_enabled,0);
 const m1=inGroup().length;await f.hook(fwd(12,312,'منشور جديد لا يُعلَّق عليه'));assert.equal(inGroup().length,m1);
 await f.hook(post(13,'/pharmo_on@Pharmoapp'));assert.match(inChannel().at(-1).text,/تم تفعيل/);
 await f.hook(fwd(14,314,'منشور ثانٍ عن الأدوية'));assert.equal(inGroup().at(-1).reply_parameters.message_id,314);await f.hook(fwd(15,315,'منشور ثالث'));
 // 6 — the daily cap per channel (3 here) stops the rest; a model failure posts nothing and gives the slot back; the owner's kill switch
 const m2=inGroup().length;await f.hook(fwd(16,316,'منشور رابع'));assert.equal(inGroup().length,m2);assert.equal(row().count_today,3);
 f.run('query',"UPDATE bot_channels SET count_today=0");f.run('query',"UPDATE ai_providers SET enabled=0");await f.hook(fwd(17,317,'منشور خامس'));assert.equal(inGroup().length,m2);assert.equal(row().count_today,0);f.run('query',"UPDATE ai_providers SET enabled=1");
 f.env.BOT_CHANNEL_COMMENTS='false';await f.hook(fwd(18,318,'منشور سادس'));assert.equal(inGroup().length,m2);delete f.env.BOT_CHANNEL_COMMENTS;
 // 7 — the forward itself proves which group is the discussion group: a stale or empty link is repaired
 f.run('query',"UPDATE bot_channels SET linked_chat_id=NULL,linked_ok=0");await f.hook(fwd(19,319,'بعد إصلاح الربط'));assert.equal(row().linked_chat_id,String(GR));assert.equal(inGroup().at(-1).reply_parameters.message_id,319);
 // forwards from a channel that never added the bot are ignored; a channel that moves to a new discussion group is followed there
 const m5=f.sent.length;await f.hook({update_id:20,message:{message_id:320,chat:{id:GR,type:'supergroup'},date:1,is_automatic_forward:true,forward_origin:{type:'channel',chat:{id:-100555,type:'channel'},message_id:1},text:'غريب'}});
 assert.equal(f.sent.length,m5);
 await f.hook({update_id:21,message:{message_id:321,chat:{id:-100777,type:'supergroup'},date:1,is_automatic_forward:true,forward_origin:{type:'channel',chat:{id:CH,type:'channel'},message_id:1},text:'مجموعة جديدة'}});
 assert.equal(row().linked_chat_id,'-100777');assert.equal(f.sent.at(-1).chat_id,-100777);
 // 8 — removed from the channel: forgotten
 await f.hook(admin(22,'kicked'));assert.equal(f.run('query',"SELECT count(*) n FROM bot_channels").results[0].n,0);
}finally{f.close();await up.close()}});

test('Telegram bot: invite links open the panels, coloured buttons and effects fall back, quiz polls and the private assistant',async()=>{_resetInfoCache();const up=await aiUpstream('**الجرعة التحميلية** تُعطى مرة واحدة لبلوغ التركيز بسرعة.');const f=fixture();await f.init();f.env.BOTAI_KEY='sk-bot-test-1234567890';try{
 seedInline(f,up.base);
 f.run('script',`INSERT INTO qb_questions(id,set_id,kind,stem,options,answer,explanation,position) VALUES ('q2','set1','multi','Select ALL ACE inhibitors','["Lisinopril","Losartan","Enalapril"]','[0,2]','Losartan is an ARB.',1);
  INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES ('s2','202','202','s2tg','S2');`);
 const start=(id,from,payload)=>({update_id:id,message:{message_id:id,chat:{id:from,type:'private'},from:{id:from,is_bot:false,first_name:'S'},text:'/start '+payload}});
 const texts=()=>f.sent.filter(x=>!x.method);
 // t.me/Pharmoapp?start=qbank opens the question-bank panel for a linked student, explains linking otherwise
 await f.hook(start(1,101,'qbank'));let m=texts().at(-1);assert.match(m.text,/بنك الأسئلة/);assert.match(keys(m),/q:go/);
 assert.match(JSON.stringify(m.reply_markup),/"style":"primary"/,'coloured primary button');assert.match(JSON.stringify(m.reply_markup),/copy_text.*start=qbank/);assert.match(JSON.stringify(m.reply_markup),/switch_inline_query_chosen_chat/);
 await f.hook(start(2,999,'qbank'));m=texts().at(-1);assert.match(m.text,/اربط حسابك/);assert.doesNotMatch(keys(m),/q:go/);
 await f.hook(start(3,101,'menu'));assert.match(keys(texts().at(-1)),/q:home/);
 // Telegram refuses an unknown button style or effect: the panel is sent again, classic
 f.cfg.noStyle=true;const before=texts().length;await f.hook(start(4,101,'qbank'));m=texts().at(-1);assert.ok(texts().length>before);assert.doesNotMatch(JSON.stringify(m.reply_markup),/"style"/);f.cfg.noStyle=false;
 // quiz poll: a single-answer question can be sent as a Telegram quiz; the vote counts as an answer; strangers' votes do not
 await f.hook(cbq(5,'q:a:q1:1:g',101));
 await f.hook(cbq(6,'q:pl:q1:g',101));let p=f.sent.filter(x=>x.method==='sendPoll').at(-1);assert.ok(p);assert.equal(p.type,'quiz');assert.equal(p.is_anonymous,false);assert.deepEqual(p.options.map(o=>o.text),['Atenolol','Amlodipine','Lisinopril']);assert.deepEqual(p.correct_option_ids,[0]);assert.ok(p.explanation.length<=200);
 const pid=f.run('query',"SELECT poll_id FROM bot_polls").results[0].poll_id;
 await f.hook({update_id:7,poll_answer:{poll_id:pid,user:{id:999},option_ids:[0]}});assert.equal(f.run('query',"SELECT count(*) n FROM qb_progress WHERE question_id='q1' AND user_id!='s1'").results[0].n,0);assert.equal(f.run('query',"SELECT count(*) n FROM bot_polls").results[0].n,1);
 await f.hook({update_id:8,poll_answer:{poll_id:pid,user:{id:101},option_ids:[2]}});assert.deepEqual(f.run('query',"SELECT tries,correct,box FROM qb_progress WHERE user_id='s1' AND question_id='q1'").results[0],{tries:2,correct:1,box:0});assert.equal(f.run('query',"SELECT count(*) n FROM bot_polls").results[0].n,0);
 // multi-answer questions become multi-answer quizzes
 await f.hook(cbq(9,'q:pl:q2:g',101));p=f.sent.filter(x=>x.method==='sendPoll').at(-1);assert.equal(p.allows_multiple_answers,true);assert.deepEqual(p.correct_option_ids,[0,2]);
 // the "👁 Answer" button under a shared question: only for free sets, shown to the person who pressed
 await f.hook({update_id:10,callback_query:{id:'cb10',from:{id:999,language_code:'ar'},data:'ia:q1',inline_message_id:'im9'}});let a=f.sent.filter(x=>x.method==='answerCallbackQuery').at(-1);assert.equal(a.show_alert,true);assert.match(a.text,/A\) Atenolol/);
 await f.hook({update_id:11,callback_query:{id:'cb11',from:{id:999,language_code:'ar'},data:'ia:q3',inline_message_id:'im9'}});a=f.sent.filter(x=>x.method==='answerCallbackQuery').at(-1);assert.doesNotMatch(a.text,/Answer|الإجابة: ✅/);assert.match(a.text,/لم يعد متاحاً/);
 // /ask and the 🤖 button: a prompt that waits for the question, then a streamed draft and the answer; the allowance is the app's
 await f.hook({update_id:12,message:{message_id:12,chat:{id:101,type:'private'},from:{id:101,is_bot:false,first_name:'S'},text:'/ask'}});m=texts().at(-1);assert.match(m.text,/اكتب سؤالك/);assert.equal(m.reply_markup.force_reply,true);
 await f.hook({update_id:13,message:{message_id:13,chat:{id:101,type:'private'},from:{id:101,is_bot:false,first_name:'S'},text:'ما الجرعة التحميلية؟',reply_to_message:{message_id:12,from:{is_bot:true},text:'🤖 اكتب سؤالك لمساعد فارموسيا'}}});
 const drafts=f.sent.filter(x=>x.method==='sendRichMessageDraft'&&x.chat_id===101);assert.ok(drafts.length>=2&&drafts.every(d=>Number.isInteger(d.draft_id)&&d.draft_id>0&&d.draft_id===drafts[0].draft_id),'streamed as rich drafts with one draft id');assert.match(drafts[0].rich_message.html,/<tg-thinking>/,'Telegrams thinking block first');assert.match(drafts.at(-1).rich_message.html,/<b>الجرعة التحميلية<\/b>/);
 const fin=f.sent.filter(x=>x.method==='sendRichMessage').at(-1);assert.match(fin.rich_message.html,/<b>الجرعة التحميلية<\/b>/);assert.match(fin.rich_message.html,/<footer>— 💊 <b>Pharmosia<\/b> · @Pharmoapp<\/footer>/);assert.equal(fin.rich_message.is_rtl,true);assert.match(JSON.stringify(fin.reply_markup),/m:ask/);assert.match(JSON.stringify(fin.reply_markup),/"style":"primary"/);assert.equal(f.run('query',"SELECT count FROM ai_usage WHERE user_id='s1'").results[0].count,1);
 await f.hook({update_id:14,message:{message_id:14,chat:{id:101,type:'private'},from:{id:101,is_bot:false,first_name:'S'},text:'/ask سؤال مباشر'}});assert.equal(f.run('query',"SELECT count FROM ai_usage WHERE user_id='s1'").results[0].count,2);
 await f.hook({update_id:15,message:{message_id:15,chat:{id:999,type:'private'},from:{id:999,is_bot:false,first_name:'Z'},text:'/ask hello'}});assert.equal(f.run('query',"SELECT count(*) n FROM ai_usage").results[0].n,1,'unlinked people cannot spend');
 // where Telegram refuses rich messages the same answer arrives as a classic message, streamed as a plain draft
 f.cfg.noRich=true;const nrich=f.sent.filter(x=>x.method==='sendRichMessage').length;await f.hook({update_id:150,message:{message_id:150,chat:{id:101,type:'private'},from:{id:101,is_bot:false,first_name:'S'},text:'/ask مرة ثالثة'}});
 assert.equal(f.sent.filter(x=>x.method==='sendRichMessage').length,nrich);m=texts().at(-1);assert.match(m.text,/<b>الجرعة التحميلية<\/b>/);assert.match(m.text,/Pharmosia<\/b> · @Pharmoapp/);assert.ok(f.sent.some(x=>x.method==='sendMessageDraft'&&x.chat_id===101),'plain draft where rich is refused');f.cfg.noRich=false;
 // the bot turns on inline mode and its feedback by itself and sets its profile texts
 assert.ok(f.sent.some(x=>x.method==='setMySettings'&&x.supports_inline_queries===true&&x.inline_feedback_share_denominator===1&&/؟/.test(x.inline_query_placeholder)));
 assert.ok(f.sent.some(x=>x.method==='setMyShortDescription')&&f.sent.some(x=>x.method==='setMyDescription'));
}finally{f.close();await up.close()}});

test('Mini App sharing: the bank, a set and a free question become prepared messages for the share sheet, for linked accounts only',async()=>{_resetInfoCache();const f=fixture();await f.init();try{
 seedInline(f,'http://127.0.0.1:1');
 f.run('script',"INSERT INTO users(id,display_name,status) VALUES ('s9','Nobody','active');");
 const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{'Content-Type':'application/json'}});
 const share=async(uid,body,hdr={Origin:origin})=>{const r=await tgMini(new Request(origin+'/api/tg/share',{method:'POST',headers:{'Content-Type':'application/json',...hdr},body:JSON.stringify(body)}),f.env,{id:uid,status:'active',roles:['student']},json,{fetcher:f.fetcher});return {status:r.status,data:await r.json()}};
 const prepared=()=>f.sent.filter(x=>x.method==='savePreparedInlineMessage');
 let r=await share('s1',{kind:'bank'});assert.equal(r.status,200);assert.match(r.data.id,/^prep/);let pm=prepared().at(-1);assert.equal(pm.user_id,101);assert.equal(pm.allow_group_chats,true);assert.equal(pm.result.type,'article');assert.match(JSON.stringify(pm.result.reply_markup),/start=qbank/);
 r=await share('s1',{kind:'set',id:'set1'});assert.equal(r.status,200);assert.match(JSON.stringify(prepared().at(-1).result),/start=qs_set1/);
 r=await share('s1',{kind:'question',id:'q1'});assert.equal(r.status,200);assert.doesNotMatch(JSON.stringify(prepared().at(-1).result),/beta-1 selective/);
 r=await share('s1',{kind:'question',id:'q3'});assert.equal(r.status,404,'subscriber-only questions are never shared');
 r=await share('s1',{kind:'set',id:'nope'});assert.equal(r.status,404);r=await share('s1',{kind:'x'});assert.equal(r.status,400);
 r=await share('s9',{kind:'bank'});assert.equal(r.status,409,'an account without a linked Telegram cannot');
 r=await share('s1',{kind:'bank'},{Origin:'https://evil.test'});assert.equal(r.status,403);
}finally{f.close()}});

const lastUser=up=>up.seen.at(-1).body.messages.filter(m=>m.role==='user').at(-1).content;

test('Telegram guest mode: @mention in any chat is answered through answerGuestQuery and edited as it is written; a reply continues the conversation',async()=>{_resetInfoCache();const up=await aiUpstream('## الجرعة\n\n**الخلاصة:** تُعطى مرة واحدة.\n\nFOLLOWUPS: ما حجم التوزيع؟ | متى تُستعمل؟');const f=fixture();await f.init();f.env.BOTAI_KEY='sk-bot-test-1234567890';try{
 seedInline(f,up.base);
 const guest=(id,from,text,extra={})=>({update_id:id,guest_message:{message_id:id,chat:{id:-100555,type:'supergroup'},from:{id:from,is_bot:false,first_name:'X',language_code:'ar'},guest_bot_caller_user:{id:from,is_bot:false,first_name:'X',language_code:'ar'},guest_bot_caller_chat:{id:-100555,type:'supergroup'},guest_query_id:'gq'+id,date:1,text,...extra}});
 const gAns=()=>f.sent.filter(x=>x.method==='answerGuestQuery');
 const usage=()=>f.run('query',"SELECT coalesce(sum(count),0) n FROM ai_usage").results[0].n;
 // a person without a linked account is asked to link, and costs nothing
 await f.hook(guest(1,999,'@Pharmoapp ما الجرعة التحميلية؟'));assert.equal(gAns().length,1);assert.match(gAns().at(-1).result.input_message_content.rich_message.html,/المرتبطة/);assert.equal(up.seen.length,0);assert.equal(usage(),0);
 // a bare mention gets a short introduction with an example
 await f.hook(guest(2,101,'@Pharmoapp'));assert.match(gAns().at(-1).result.input_message_content.rich_message.html,/أنا مساعد فارموسيا/);assert.equal(up.seen.length,0);
 // a question: a "thinking" message first, then the answer edited in as a rich message, with the mention removed from the question
 await f.hook(guest(3,101,'@Pharmoapp قارن بين الجرعة التحميلية وجرعة الصيانة'));
 const ph=gAns().at(-1);assert.match(ph.result.input_message_content.rich_message.html,/جارٍ التفكير/);assert.equal(ph.guest_query_id,'gq3');
 const ed=f.sent.filter(x=>x.method==='editMessageText'&&String(x.inline_message_id).startsWith('gim')).at(-1);assert.ok(ed,'the placeholder was edited');
 const h=ed.rich_message.html;assert.match(h,/<h3>الجرعة<\/h3>/);assert.match(h,/<b>الخلاصة:<\/b>/);assert.match(h,/<li>ما حجم التوزيع؟<\/li>/);assert.match(h,/<footer>— 💊 <b>Pharmosia<\/b> · @Pharmoapp<\/footer>/);assert.equal(ed.rich_message.is_rtl,true);
 const body=lastUser(up);assert.match(body,/قارن بين الجرعة التحميلية وجرعة الصيانة/);assert.doesNotMatch(body,/@Pharmoapp/);assert.doesNotMatch(body,/FOLLOWUPS: ما حجم/,'the follow-up line is not part of the shown answer');
 assert.equal(usage(),1);assert.equal(f.run('query',"SELECT count(*) n FROM bot_ai_turns WHERE chat_id='-100555'").results[0].n,1);
 // replying to the answer (no mention needed) continues it: the model sees the previous exchange
 await f.hook(guest(4,101,'لماذا؟',{reply_to_message:{message_id:50,from:{is_bot:true},text:'x'}}));
 const b4=lastUser(up);assert.match(b4,/PREVIOUS EXCHANGE/);assert.match(b4,/قارن بين الجرعة التحميلية وجرعة الصيانة/);assert.match(b4,/NEW MESSAGE: لماذا؟/);
 // the daily allowance is the app's: nothing is asked of the model once it is used
 f.run('query',"UPDATE ai_usage SET count=20");const seen=up.seen.length;await f.hook(guest(5,101,'@Pharmoapp سؤال آخر'));assert.match(gAns().at(-1).result.input_message_content.rich_message.html,/حدّك اليومي/);assert.equal(up.seen.length,seen);
 // where Telegram refuses rich messages the same flow runs classic
 f.cfg.noRich=true;f.run('query',"UPDATE ai_usage SET count=0");await f.hook(guest(6,101,'@Pharmoapp ما الفرق؟'));
 const cl=gAns().at(-1);assert.ok(cl.result.input_message_content.message_text&&!cl.result.input_message_content.rich_message);assert.match(cl.result.input_message_content.message_text,/جارٍ التفكير/);
 const ec=f.sent.filter(x=>x.method==='editMessageText'&&x.inline_message_id===cl.result?undefined:x.method==='editMessageText').at(-1);assert.match(ec.text,/<b>الجرعة<\/b>/);assert.match(ec.text,/ما حجم التوزيع؟/);assert.equal(ec.parse_mode,'HTML');f.cfg.noRich=false;
 // a bot calling is ignored
 const n=gAns().length;await f.hook(guest(7,101,'@Pharmoapp hi',{guest_bot_caller_user:{id:5,is_bot:true,first_name:'B'},from:{id:5,is_bot:true,first_name:'B'}}));assert.equal(gAns().length,n);
}finally{f.close();await up.close()}});

test('Telegram private chat: any message is a question for the assistant, a reply continues the conversation, follow-up buttons ask the suggested question',async()=>{_resetInfoCache();const up=await aiUpstream('جواب أول مفصّل.\n\nFOLLOWUPS: سؤال أول؟ | سؤال ثانٍ؟');const f=fixture();await f.init();f.env.BOTAI_KEY='sk-bot-test-1234567890';try{
 seedInline(f,up.base);
 const plain=(id,text,from=101,extra={})=>({update_id:id,message:{message_id:id,chat:{id:from,type:'private'},from:{id:from,is_bot:false,first_name:'S',language_code:'ar'},text,...extra}});
 const rich=()=>f.sent.filter(x=>x.method==='sendRichMessage');
 const usage=()=>f.run('query',"SELECT coalesce(sum(count),0) n FROM ai_usage").results[0].n;
 // no command needed
 await f.hook(plain(1,'ما الجرعة التحميلية؟'));
 const reacts=f.sent.filter(x=>x.method==='setMessageReaction'&&x.message_id===1);assert.deepEqual(reacts.map(x=>x.reaction.length),[1,0],'👀 while it thinks, removed when the answer arrives');assert.equal(reacts[0].reaction[0].emoji,'👀');assert.equal(rich().length,1);let m=rich().at(-1);assert.match(m.rich_message.html,/جواب أول مفصّل/);assert.doesNotMatch(m.rich_message.html,/FOLLOWUPS/);assert.equal(usage(),1);
 const t1=f.run('query',"SELECT id,message_id,q,followups FROM bot_ai_turns ORDER BY id LIMIT 1").results[0];assert.equal(t1.q,'ما الجرعة التحميلية؟');assert.ok(Number.isInteger(t1.message_id));assert.deepEqual(JSON.parse(t1.followups),['سؤال أول؟','سؤال ثانٍ؟']);
 assert.match(JSON.stringify(m.reply_markup),new RegExp('ai:f:'+t1.id+':0'));assert.match(JSON.stringify(m.reply_markup),new RegExp('ai:f:'+t1.id+':1'));assert.match(JSON.stringify(m.reply_markup),/m:ask/);
 // replying to that answer continues it; a fresh message does not
 await f.hook(plain(2,'وما حجم التوزيع؟',101,{reply_to_message:{message_id:t1.message_id,from:{is_bot:true}}}));let b=lastUser(up);assert.match(b,/PREVIOUS EXCHANGE/);assert.match(b,/ما الجرعة التحميلية؟/);assert.match(b,/NEW MESSAGE: وما حجم التوزيع؟/);
 await f.hook(plain(3,'سؤال جديد تماماً'));b=lastUser(up);assert.doesNotMatch(b,/PREVIOUS EXCHANGE/);
 // a follow-up button asks the suggested question as a continuation
 const before=rich().length;await f.hook(cbq(4,'ai:f:'+t1.id+':0',101));assert.equal(rich().length,before+1);b=lastUser(up);assert.match(b,/PREVIOUS EXCHANGE/);assert.match(b,/NEW MESSAGE: سؤال أول؟/);
 // somebody else's button, or an unlinked person, does nothing
 const u0=usage(),r0=rich().length;await f.hook(cbq(5,'ai:f:'+t1.id+':0',999));assert.equal(rich().length,r0);assert.equal(usage(),u0);
 await f.hook(plain(6,'مرحبا',999));assert.equal(rich().length,r0);assert.equal(usage(),u0);assert.equal(up.seen.length,4,'an unlinked person never reaches the model');
 // commands are not questions
 await f.hook(plain(7,'/menu'));assert.equal(up.seen.length,4);
}finally{f.close();await up.close()}});

test('Telegram private chat: a picture is a question too (vision connections), and the words alone are used where none reads pictures',async()=>{_resetInfoCache();const up=await aiUpstream('هذه صورة لجدول جرعات.');const f=fixture();await f.init();f.env.BOTAI_KEY='sk-bot-test-1234567890';f.env.TG_FILE_FETCH=async()=>new Response(new Uint8Array([1,2,3,4,5]));try{
 seedInline(f,up.base);
 const photo=(id,caption)=>({update_id:id,message:{message_id:id,chat:{id:101,type:'private'},from:{id:101,is_bot:false,first_name:'S',language_code:'ar'},photo:[{file_id:'p1',file_size:100}],...(caption?{caption}:{})}});
 const rich=()=>f.sent.filter(x=>x.method==='sendRichMessage');
 const usage=()=>f.run('query',"SELECT coalesce(sum(count),0) n FROM ai_usage").results[0].n;
 // a connection that reads pictures receives the picture with the caption
 f.run('query',"UPDATE ai_providers SET vision=1");await f.hook(photo(1,'ما هذا الجدول؟'));assert.equal(rich().length,1);assert.match(JSON.stringify(up.seen.at(-1).body),/AQIDBAU=/,'the picture reached the model');assert.match(JSON.stringify(up.seen.at(-1).body.messages),/ما هذا الجدول؟/);
 // a picture without words is explained
 await f.hook(photo(2));assert.equal(rich().length,2);assert.match(JSON.stringify(up.seen.at(-1).body.messages),/Explain this picture|اشرح هذه الصورة/);
 // no connection reads pictures: the caption is answered as text; without a caption the student is told, and keeps the question
 f.run('query',"UPDATE ai_providers SET vision=0");const n=up.seen.length;
 await f.hook(photo(3,'ما الجرعة التحميلية؟'));assert.equal(rich().length,3);assert.doesNotMatch(JSON.stringify(up.seen.at(-1).body),/AQIDBAU=/);
 const u0=usage();await f.hook(photo(4));assert.equal(rich().length,3);assert.equal(usage(),u0,'no question is spent');assert.match(f.sent.at(-1).text,/لا تقرأ الصور/);assert.equal(up.seen.length,n+1);
}finally{f.close();await up.close()}});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {control} from '../src/control.mjs';
import {assistant,validBaseUrl,validChat} from '../src/assistant.mjs';
import {exportAccount,finalizeDueDeletions} from '../src/account.mjs';
import {createServer} from 'node:http';
import {epoch,hash} from '../src/security.mjs';
const origin='https://example.test';
// which connection answered (recorded on the server; the name is no longer sent to users)
const answeredBy=f=>f.run('query',"SELECT p.label FROM ai_events e JOIN ai_providers p ON p.id=e.provider_id WHERE e.ok=1 AND e.purpose='chat' ORDER BY e.rowid DESC LIMIT 1").results[0]?.label;
const py=`import sys,json,sqlite3
p=json.load(sys.stdin)
con=sqlite3.connect(p['file'])
con.row_factory=sqlite3.Row
con.execute('PRAGMA foreign_keys=ON')
if p['kind']=='script':
 con.executescript(p['sql']); print('{}')
elif p['kind']=='batch':
 n=0
 try:
  for s in p['stmts']:
   cur=con.execute(s['sql'],s['params']); n+=max(0,cur.rowcount)
  con.commit(); print(json.dumps({'ok':True,'changes':n}))
 except Exception as e:
  con.rollback(); print(json.dumps({'ok':False,'error':str(e)}))
else:
 cur=con.execute(p['sql'],p['params'])
 rows=[dict(x) for x in cur.fetchall()] if cur.description else []
 print(json.dumps({'results':rows,'meta':{'changes':max(0,cur.rowcount)}}))
con.commit()
`;
const MIGRATIONS=['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0011_catalog_control.sql','0012_course_review.sql','0013_access_codes.sql','0014_code_renewals.sql','0015_application_workflow.sql','0016_code_policy_control.sql','0017_course_review_audit.sql','0018_account_profile.sql','0019_lecture_layer.sql','0020_engagement.sql','0021_platform_controls.sql','0022_account_deletion.sql','0023_assistant.sql','0025_telegram.sql','0026_telegram_login.sql','0027_profile_photo.sql','0028_session_devices.sql','0029_lesson_media.sql','0030_client_errors.sql','0031_course_publish.sql','0033_publish_activates_academy.sql','0034_showcase_social.sql','0035_watch_tickets.sql','0038_ai_scope.sql','0039_bot_prefs.sql','0040_lesson_videos.sql','0041_lesson_discussion.sql','0042_question_bank.sql','0043_question_bank_content.sql'];
async function fixture(extra={}){
 const dir=mkdtempSync(join(tmpdir(),'platform-')),file=join(dir,'db.sqlite');
 function exec(o){const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)}
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of MIGRATIONS)run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('boss','Owner','active'),('s9','Student 9','active'),('s1','Student 1','active'),('s2','Student 2','active'),('s3','Student 3','active'),('teacher','Teacher','active'),('reviewer','Reviewer','active');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','reviewer',CURRENT_TIMESTAMP);
 INSERT INTO user_roles(user_id,role_code) VALUES ('boss','owner'),('s1','student'),('s2','student'),('s3','student'),('s9','student');
 INSERT INTO disciplines VALUES ('med','med','طب','Medicine');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','teacher','a','Academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','med','c1','Clinical medicine',50000,'published','reviewer',CURRENT_TIMESTAMP),('c2','a','med','c2','Draft medicine',25000,'draft',NULL,NULL);
 INSERT INTO sections(id,course_id,title,position) VALUES ('sec','c1','Section',0),('sec2','c2','Draft section',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('l1','c1','sec','Preview',0,'video',1),('l2','c1','sec','Private',1,'video',0),('d1','c2','sec2','Draft lesson',0,'video',0);
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('g1','s1','c1','manual','g1',${epoch()-10}),('g3','s3','c1','manual','g3',${epoch()-10});
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at,ends_at) VALUES ('g2','s2','c1','manual','g2',${epoch()-100},${epoch()-10});
 INSERT INTO users(id,display_name,status) VALUES ('teacher2','Other teacher','active');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher2','approved','reviewer',CURRENT_TIMESTAMP);
 INSERT INTO user_roles(user_id,role_code) VALUES ('teacher','instructor'),('teacher2','instructor'),('teacher','student'),('teacher2','student'),('reviewer','owner');
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','reviewer',unixepoch()-1,unixepoch()+3600),('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','teacher',unixepoch()-1,unixepoch()+3600),('ccccccccccccccccccccccccccccccccccccccccccc','teacher2',unixepoch()-1,unixepoch()+3600);
 INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('fixture-mfa','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',unixepoch()-1,unixepoch()+300);
 INSERT INTO access_codes(id,kind,issuer_id,recipient_id,session_hash,mfa_id,code_hash,duration_days,expires_at,reason) VALUES ('lic1','instructor','reviewer','teacher','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','ddddddddddddddddddddddddddddddddddddddddddd',365,unixepoch()+300,'Synthetic fixture'),('lic2','instructor','reviewer','teacher2','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',365,unixepoch()+300,'Synthetic fixture');
 INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES ('red1','lic1','teacher','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'),('red2','lic2','teacher2','ccccccccccccccccccccccccccccccccccccccccccc');`);
 const db={prepare(sql){return{bind(...params){return{sql,params,all:async()=>run('query',sql,params),first:async()=>run('query',sql,params).results[0]||null,run:async()=>run('query',sql,params)}}}},
  async batch(st){const r=exec({kind:'batch',stmts:st.map(s=>({sql:s.sql,params:s.params}))});if(!r.ok)throw Error(r.error);return []}};
 const env={...extra,DB:db,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},CODES_ENABLED:'true',CODES_ISSUE_ENABLED:'true',CODES_REDEEM_ENABLED:'true',CODES_CANCEL_ENABLED:'true',CONTROL_ENABLED:'true'};
 const json=(b,status=200)=>Response.json(b,{status});
 async function call(path,id='s1',method='GET',body,requestOrigin=origin,mod=assistant,base='/api/assistant/'){
  const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';
  if(id&&TOKENS[id])headers.Cookie='__Host-pharmosia_session='+TOKENS[id];
  const req=new Request(origin+base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const p=id===null?null:{id,status:'active',roles:id==='boss'?['owner']:['teacher','teacher2'].includes(id)?['instructor','student']:['student']};
  const r=await mod(req,env,p,json);const ct=r.headers.get('Content-Type')||'';if(ct.startsWith('text/event-stream'))return {status:r.status,sse:parseSse(await r.text())};return {status:r.status,data:await r.json()};
 }
 const TOKENS={};
 for(const u of ['s1','s2','s3','s9','teacher','boss']){TOKENS[u]=(u+'_tok_'+'y'.repeat(43)).slice(0,43);run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+3600)',[await hash(TOKENS[u]),u])}
 run('query',"INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('mfa-boss',?,unixepoch()-1,unixepoch()+500)",[await hash(TOKENS.boss)]);
 return {call,run,db,env,close:()=>rmSync(dir,{recursive:true,force:true})};
}

function parseSse(text){const out={meta:null,text:'',done:null,error:null};for(const block of text.split('\n\n')){if(!block.trim())continue;let ev=null,data='';for(const ln of block.split('\n')){if(ln.startsWith('event: '))ev=ln.slice(7);else if(ln.startsWith('data: '))data+=ln.slice(6)}const j=JSON.parse(data);if(ev==='meta')out.meta=j;else if(ev==='done')out.done=j;else if(ev==='error')out.error=j;else out.text+=j.t}return out}
/* One local HTTP server speaking all three wire formats; each route records what it received. */
async function upstream(){
 const seen={};const sse=(res,chunks)=>{res.writeHead(200,{'Content-Type':'text/event-stream'});for(const c of chunks)res.write('data: '+(typeof c==='string'?c:JSON.stringify(c))+'\n\n');res.end()};
 const srv=createServer(async(req,res)=>{const parts=[];for await(const c of req)parts.push(c);const raw=Buffer.concat(parts).toString();const body=raw?JSON.parse(raw):null;const path=req.url;seen[path.split('?')[0]]={headers:req.headers,body};
  if(path==='/oa/chat/completions'){if(req.headers.authorization!=='Bearer sk-openai-test-1234'){res.writeHead(401,{'Content-Type':'application/json'});return res.end('{"error":{"message":"bad key"}}')}return sse(res,[{choices:[{delta:{role:'assistant'}}]},{choices:[{delta:{content:'### الامتصاص\n'}}]},{choices:[{delta:{content:'هو **انتقال** الدواء'}}]},'[DONE]'])}
  if(path==='/busy/chat/completions'){res.writeHead(429,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:{message:'quota for key sk-busy-test-9999 exceeded'}}))}
  if(path==='/empty/chat/completions')return sse(res,['[DONE]']);
  if(path==='/an/messages'){if(req.headers['x-api-key']!=='sk-ant-test-5678'){res.writeHead(401);return res.end('{}')}return sse(res,[{type:'message_start'},{type:'content_block_delta',delta:{type:'text_delta',text:'Claude '}},{type:'content_block_delta',delta:{type:'text_delta',text:'says hi'}},{type:'message_stop'}])}
  if(path.startsWith('/gm/models/gemini-test:streamGenerateContent')){if(req.headers['x-goog-api-key']!=='gm-key-test-0000'){res.writeHead(403);return res.end('{}')}return sse(res,[{candidates:[{content:{parts:[{text:'thinking',thought:true}]}}]},{candidates:[{content:{parts:[{text:'تمام '}]}}]},{candidates:[{content:{parts:[{text:'OK'}]}}]}])}
  res.writeHead(404);res.end('{}')});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+srv.address().port;
 return {base,seen,close:()=>new Promise(r=>srv.close(r))};
}
const workersAi={async run(model,opts){workersAi.last={model,opts};return new ReadableStream({start(c){const e=new TextEncoder();c.enqueue(e.encode('data: {"response":"من "}\n\ndata: {"response":"Workers AI"}\n\n'));c.enqueue(e.encode('data: [DONE]\n\n'));c.close()}})}};
const SECRET='k'.repeat(40);
const A=(f,path,id,method,body)=>f.call(path,id,method,body,origin,control,'/api/control/ai');
const chat=(f,id,body)=>f.call('chat',id,'POST',body);
const ask=(text,extra={})=>({messages:[{role:'user',text}],mode:'explain',lang:'ar',...extra});

test('base URLs and chat bodies are validated',()=>{
 assert.equal(validBaseUrl('https://api.groq.com/openai/v1/',{}),'https://api.groq.com/openai/v1');
 for(const bad of ['http://api.groq.com/v1','https://localhost/v1','https://10.0.0.2/v1','https://192.168.1.1','https://user:pw@api.x.ai/v1','https://api.x.ai/v1?x=1','https://intranet/v1','ftp://a.b/c'])assert.equal(validBaseUrl(bad,{}),null,bad);
 assert.equal(validBaseUrl('http://127.0.0.1:9/v1',{AI_ALLOW_HTTP:'true'}),'http://127.0.0.1:9/v1');
 assert.equal(validChat({messages:[]}),null);
 assert.equal(validChat({messages:[{role:'assistant',text:'hi'}]}),null);
 assert.equal(validChat({messages:[{role:'system',text:'x'},{role:'user',text:'hi'}]}),null);
 assert.equal(validChat(ask('hi',{attachments:[{kind:'image',mime:'image/svg+xml',data:'AAAA'}]})),null);
 assert.equal(validChat(ask('hi',{attachments:[{kind:'image',mime:'image/png',data:'not base64!'}]})),null);
 assert.equal(validChat(ask('hi',{attachments:new Array(5).fill({kind:'text',name:'a',text:'b'})})),null);
 assert.equal(validChat(ask('hi',{context:{lesson_id:'../x'}})),null);
 const c=validChat({messages:[{role:'assistant',text:'old'},{role:'user',text:'  explain  '}],attachments:[{kind:'text',name:'notes.txt',text:'Vd = dose / C0'},{kind:'image',mime:'image/png',name:'slide.png',data:'iVBORw0KGgo='}],mode:'nope',lang:'en',page:'lesson'});
 assert.equal(c.mode,'free');assert.equal(c.lang,'en');assert.equal(c.page,'lesson');assert.equal(c.images,true);assert.equal(c.pdf,false);
 const last=c.messages[c.messages.length-1];assert.match(last.text,/Attached file: notes\.txt[\s\S]*Vd = dose \/ C0[\s\S]*explain$/);assert.equal(last.parts.length,1);
 // long histories keep the newest turns inside the budget
 const long=validChat({messages:Array.from({length:30},(_,i)=>({role:i%2?'assistant':'user',text:String(i).padEnd(3000,'x')})).concat([{role:'user',text:'latest'}])});
 assert.equal(long.messages[long.messages.length-1].text,'latest');assert.ok(long.messages.length<12);
});

test('real SQLite assistant: owner model connections behind MFA, sealed keys, tests, streamed chat with fallback, limits and lecture context',async()=>{
 const up=await upstream(),env0={AI_ALLOW_HTTP:'true',GROQ_TEST_KEY:'sk-openai-test-1234'};
 const f=await fixture(env0);try{
 // nothing configured yet: students see "not available" and chat refuses without spending the limit
 let r=await f.call('state','s1');assert.equal(r.status,200);assert.equal(r.data.available,false);assert.equal(r.data.limit,20);assert.equal(r.data.used,0);
 r=await chat(f,'s1',ask('مرحبا'));assert.equal(r.status,503);assert.equal(r.data.error,'assistant_not_configured');
 r=await f.call('state',null);assert.equal(r.status,401);
 // control gate
 r=await A(f,'','s1');assert.equal(r.status,403);
 r=await A(f,'','teacher');assert.equal(r.status,403);
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE id='mfa-boss'");r=await A(f,'','boss');assert.equal(r.data.error,'mfa_required');
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=NULL WHERE id='mfa-boss'");
 r=await A(f,'','boss');assert.equal(r.status,200);assert.equal(r.data.providers.length,0);assert.ok(r.data.presets.some(x=>x.id==='gemini'&&x.free));assert.equal(r.data.key_secret_ready,false);
 // validation
 const groq={label:'Groq (test)',kind:'openai',base_url:up.base+'/oa',model:'llama-test',key_mode:'secret',key_ref:'GROQ_TEST_KEY',priority:2};
 for(const bad of [{...groq,kind:'other'},{...groq,model:'bad model'},{...groq,key_ref:'lower'},{...groq,key_ref:'AI_KEY_SECRET'},{...groq,base_url:'javascript:alert(1)'},{...groq,priority:0},{...groq,temperature:3},{...groq,key_mode:'none'}]){r=await A(f,'/save','boss','POST',bad);assert.equal(r.status,400,JSON.stringify(bad))}
 r=await A(f,'/save','boss','POST',groq,);assert.equal(r.status,201);const groqId=r.data.provider.id;assert.equal(r.data.provider.key_ready,true);assert.equal(r.data.provider.key_ref,'GROQ_TEST_KEY');
 // pasted keys need AI_KEY_SECRET; once set they are sealed, hinted and never returned
 const claude={label:'Claude (test)',kind:'anthropic',base_url:up.base+'/an',model:'claude-test',key_mode:'stored',key:'sk-ant-test-5678',vision:true,files:true,priority:5};
 r=await A(f,'/save','boss','POST',claude);assert.equal(r.status,409);assert.equal(r.data.error,'key_secret_missing');
 f.env.AI_KEY_SECRET=SECRET;
 r=await A(f,'/save','boss','POST',claude);assert.equal(r.status,201);const claudeId=r.data.provider.id;assert.equal(r.data.provider.key_hint,'…5678');assert.ok(!JSON.stringify(r.data).includes('sk-ant-test'));
 const row=f.run('query','SELECT key_cipher,key_iv FROM ai_providers WHERE id=?',[claudeId]).results[0];assert.ok(row.key_cipher&&!row.key_cipher.includes('sk-ant'));
 r=await A(f,'','boss');assert.ok(!JSON.stringify(r.data).includes('sk-ant-test'));assert.ok(!JSON.stringify(r.data).includes('key_cipher'));assert.deepEqual(r.data.providers.map(p=>p.label),['Groq (test)','Claude (test)']);
 // a connection for the Telegram Mini App has its own scope: it never serves the app, and the app's never serve the bot
 r=await A(f,'/save','boss','POST',{...groq,label:'Bot Groq',scope:'bot',priority:9});assert.equal(r.status,201);assert.equal(r.data.provider.scope,'bot');const botId=r.data.provider.id;
 r=await A(f,'/save','boss','POST',{...groq,scope:'other'});assert.equal(r.status,400);
 r=await f.call('state?scope=bot','s1');assert.equal(r.data.available,true);
 f.run('query','UPDATE ai_providers SET enabled=0 WHERE id=?',[botId]);r=await f.call('state?scope=bot','s1');assert.equal(r.data.available,false,'app connections never serve the bot');
 r=await f.call('state','s1');assert.equal(r.data.available,true);
 f.run('query','DELETE FROM ai_providers WHERE id=?',[botId]);
 // editing without a new key keeps the sealed key
 r=await A(f,'/save','boss','POST',{...claude,id:claudeId,key:undefined,label:'Claude'});assert.equal(r.status,200);assert.equal(r.data.provider.key_hint,'…5678');
 r=await A(f,'/save','boss','POST',{...claude,id:'missing',key:undefined});assert.equal(r.status,404);
 // connection tests
 r=await A(f,'/test','boss','POST',{id:claudeId});assert.equal(r.data.ok,true);assert.equal(r.data.reply,'Claude says hi');assert.equal(up.seen['/an/messages'].body.messages[0].role,'user');
 const gem={label:'Gemini (test)',kind:'gemini',base_url:up.base+'/gm',model:'gemini-test',key_mode:'stored',key:'gm-key-test-0000',vision:true,files:true,priority:3};
 r=await A(f,'/save','boss','POST',gem);const gemId=r.data.provider.id;
 r=await A(f,'/test','boss','POST',{id:gemId});assert.equal(r.data.ok,true);assert.equal(r.data.reply,'تمام OK');
 const busy={label:'Busy',kind:'openai',base_url:up.base+'/busy',model:'m',key_mode:'stored',key:'sk-busy-test-9999',priority:1};
 r=await A(f,'/save','boss','POST',busy);const busyId=r.data.provider.id;
 r=await A(f,'/test','boss','POST',{id:busyId});assert.equal(r.data.ok,false);assert.equal(r.data.error,'rate_limited');assert.ok(!r.data.note.includes('sk-busy'),'upstream echoes of the key are masked');
 assert.equal(f.run('query','SELECT last_test_ok FROM ai_providers WHERE id=?',[busyId]).results[0].last_test_ok,0);

 // chat: Busy (priority 1) fails → Groq (2) streams; the failure is logged; usage counts once
 r=await chat(f,'s1',ask('اشرح الامتصاص',{context:{course_id:'c1',lesson_id:'l2'},page:'lesson'}));
 assert.equal(r.status,200);assert.equal(r.sse.meta.provider,undefined,'the model name is not sent to users');assert.equal(r.sse.text,'### الامتصاص\nهو **انتقال** الدواء');assert.ok(r.sse.done.chars>10);assert.equal(r.sse.meta.used,1);assert.equal(r.sse.meta.limit,20);
 let sent=up.seen['/oa/chat/completions'].body;assert.equal(sent.stream,true);assert.equal(sent.messages[0].role,'system');
 const sys=sent.messages[0].content;assert.match(sys,/مساعد فارموسيا/);assert.match(sys,/Current lecture: Private/);assert.match(sys,/Clinical medicine/);assert.match(sys,/Currently on page: #lesson/);assert.match(sys,/#explore/);
 assert.equal(f.run('query',"SELECT count FROM ai_usage WHERE user_id='s1'").results[0].count,1);
 assert.deepEqual(f.run('query',"SELECT provider_id,ok,error FROM ai_events WHERE purpose='chat' ORDER BY rowid").results.map(e=>[e.provider_id,e.ok,e.error]),[[busyId,0,'rate_limited'],[groqId,1,null]]);
 assert.equal(f.run('query',"SELECT count(*) AS n FROM ai_events WHERE error LIKE '%اشرح%' OR error LIKE '%الامتصاص%'").results[0].n,0);
 // a lecture the student cannot open adds nothing about it
 r=await chat(f,'s9',ask('hi',{context:{course_id:'c1',lesson_id:'l2'}}));assert.equal(r.status,200);sent=up.seen['/oa/chat/completions'].body;assert.doesNotMatch(sent.messages[0].content,/Current lecture/);assert.doesNotMatch(sent.messages[0].content,/Clinical medicine/);
 // …but the preview lecture is fine
 r=await chat(f,'s9',ask('hi',{context:{course_id:'c1',lesson_id:'l1'}}));sent=up.seen['/oa/chat/completions'].body;assert.match(sent.messages[0].content,/Current lecture: Preview/);
 // images go only to vision models: Gemini (priority 3) gets inline_data
 r=await chat(f,'s1',ask('ما هذا؟',{attachments:[{kind:'image',mime:'image/png',name:'slide.png',data:'iVBORw0KGgo='}]}));
 assert.equal(r.status,200);assert.equal(answeredBy(f),'Gemini (test)');assert.equal(r.sse.text,'تمام OK');
 const g=up.seen['/gm/models/gemini-test:streamGenerateContent'].body;assert.equal(g.contents.at(-1).parts[0].inline_data.mime_type,'image/png');assert.match(g.systemInstruction.parts[0].text,/Pharmosia/);
 // PDFs reach the Anthropic adapter as a document when Gemini is off
 r=await A(f,'/toggle','boss','POST',{id:gemId,enabled:false});assert.equal(r.status,200);
 r=await chat(f,'s1',ask('لخّص الملف',{attachments:[{kind:'pdf',mime:'application/pdf',name:'lec.pdf',data:'JVBERi0xLjQ='}]}));assert.equal(answeredBy(f),'Claude');
 assert.equal(up.seen['/an/messages'].body.messages.at(-1).content[0].type,'document');
 // no vision model on → a clear refusal that does not use the limit
 r=await A(f,'/toggle','boss','POST',{id:claudeId,enabled:false});
 const before=f.run('query',"SELECT count FROM ai_usage WHERE user_id='s1'").results[0].count;
 r=await chat(f,'s1',ask('?',{attachments:[{kind:'image',mime:'image/jpeg',data:'/9j/4AAQ'}]}));assert.equal(r.status,422);assert.equal(r.data.error,'images_unsupported');
 assert.equal(f.run('query',"SELECT count FROM ai_usage WHERE user_id='s1'").results[0].count,before);
 // an empty reply is refunded
 const empty={label:'Empty',kind:'openai',base_url:up.base+'/empty',model:'m',key_mode:'stored',key:'sk-empty-0000',priority:1};
 r=await A(f,'/delete','boss','POST',{id:busyId});assert.equal(r.status,200);
 r=await A(f,'/save','boss','POST',empty);const emptyId=r.data.provider.id;
 // a connection that answers with nothing is skipped before the reply starts: the next one answers instead
 r=await chat(f,'s1',ask('x'));assert.equal(r.status,200);assert.equal(r.sse.error,null);assert.equal(answeredBy(f),'Groq (test)');
 assert.equal(f.run('query',"SELECT error FROM ai_events WHERE provider_id=? ORDER BY rowid DESC LIMIT 1",[emptyId]).results[0].error,'empty_reply');
 assert.equal(f.run('query',"SELECT count FROM ai_usage WHERE user_id='s1'").results[0].count,before+1);
 // ordering: move Empty down below Groq, so Groq answers first
 r=await A(f,'/move','boss','POST',{id:emptyId,dir:'down'});assert.equal(r.status,200);
 r=await A(f,'','boss');assert.equal(r.data.providers[0].label,'Groq (test)');assert.ok(r.data.stats.some(s=>s.provider_id===groqId&&s.ok>=1));assert.ok(r.data.today.calls>=1);
 // daily limit: the owner sets 5, s1 hits it; the owner is exempt
 f.run('query',"UPDATE platform_settings SET ai_daily_limit=5");f.run('query',"UPDATE ai_usage SET count=5 WHERE user_id='s1'");
 r=await chat(f,'s1',ask('x'));assert.equal(r.status,429);assert.equal(r.data.error,'daily_limit');assert.equal(r.data.limit,5);
 r=await f.call('state','s1');assert.equal(r.data.used,5);assert.equal(r.data.limit,5);
 r=await chat(f,'boss',ask('x'));assert.equal(r.status,200);assert.equal(r.sse.meta.limit,null);
 r=await f.call('state','boss');assert.equal(r.data.unlimited,true);
 // Workers AI through the binding (no key)
 r=await A(f,'/save','boss','POST',{label:'Workers AI',kind:'workers_ai',model:'@cf/meta/llama-test',priority:1});assert.equal(r.status,201);assert.equal(r.data.provider.key_ready,false,'binding missing');const wId=r.data.provider.id;
 for(let i=0;i<4;i++)await A(f,'/move','boss','POST',{id:wId,dir:'up'});
 f.env.AI=workersAi;r=await chat(f,'s2',ask('hello'));assert.equal(answeredBy(f),'Workers AI');assert.equal(r.sse.text,'من Workers AI');assert.equal(workersAi.last.opts.messages[0].role,'system');
 // origin and body checks
 r=await f.call('chat','s1','POST',ask('x'),'https://evil.test');assert.equal(r.status,403);
 r=await chat(f,'s1',{messages:'x'});assert.equal(r.status,400);
 // audit trail and data rights
 const acts=f.run('query',"SELECT action FROM audit_events WHERE target_type='ai_provider'").results.map(x=>x.action);
 for(const a of ['ai_provider_added','ai_provider_updated','ai_provider_tested','ai_provider_disabled','ai_provider_removed','ai_provider_reordered'])assert.ok(acts.includes(a),a);
 const ex=await exportAccount(f.db,'s1');assert.equal(ex.assistant_usage[0].count,5);
 f.run('query',"INSERT INTO account_deletions(id,user_id,requested_at,scheduled_for) VALUES ('del1','s1',unixepoch()-100,unixepoch()-1)");
 await finalizeDueDeletions(f.db,'owner');
 assert.equal(f.run('query',"SELECT count(*) AS n FROM ai_usage WHERE user_id='s1'").results[0].n,0);
 assert.equal(f.run('query',"SELECT count(*) AS n FROM ai_events WHERE user_id='s1'").results[0].n,0);
 }finally{f.close();await up.close()}
});

test('adaptive models: a retired model is replaced by the closest current one of the same family',async()=>{
 const {closestModel}=await import('../src/assistant.mjs');
 const g=['gemini-3.5-flash','gemini-3.5-pro','gemini-3.1-flash-lite','gemini-3.6-flash-preview','gemini-3.6-flash','text-embedding-004'];
 assert.equal(closestModel('gemini-2.5-flash',g),'gemini-3.6-flash');
 assert.equal(closestModel('gemini-2.5-flash-lite',g),'gemini-3.1-flash-lite');
 assert.equal(closestModel('gemini-2.5-pro',g),'gemini-3.5-pro');
 assert.equal(closestModel('llama-3.3-70b-versatile',['llama-3.4-70b-versatile','mixtral-8x7b']),'llama-3.4-70b-versatile');
 assert.equal(closestModel('some-model',['totally-different']),null);
});

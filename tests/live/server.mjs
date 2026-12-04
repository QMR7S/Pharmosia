// Live-mode test server: the real Worker modules (account, learn) on a real SQLite database built
// from database/migrations, plus /app served with the real public/_headers. Test-only sign-in via
// /__test/login?u=<user id> (a plain cookie). Never deployed; used by tests/ui/test_live_*.py.
//   node --no-warnings tests/live/server.mjs <port>
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {account} from '../../src/account.mjs';
import {learn} from '../../src/learn.mjs';
import {lecture} from '../../src/lecture.mjs';
import {studio} from '../../src/studio.mjs';
import {codes} from '../../src/codes.mjs';
import {engage} from '../../src/engage.mjs';
import {control} from '../../src/control.mjs';
import {platformPublic} from '../../src/platform.mjs';
import {assistant} from '../../src/assistant.mjs';
import {social,image} from '../../src/social.mjs';
import {watch} from '../../src/watch.mjs';
import {tgMini} from '../../src/tgmini.mjs';
import {qbank} from '../../src/qbank.mjs';
import {telegramAuth} from '../../src/telegram.mjs';
import {createHash} from 'node:crypto';
import {hash} from '../../src/security.mjs';
import {readdirSync} from 'node:fs';
const root=new URL('../../',import.meta.url),port=+process.argv[2]||8788,origin='http://127.0.0.1:'+port;
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
for(const n of readdirSync(new URL('database/migrations/',root)).filter(n=>/^\d{4}_.*\.sql$/.test(n)).sort())sql.exec(readFileSync(new URL('database/migrations/'+n,root),'utf8'));
const now=Math.floor(Date.now()/1000);
sql.exec(`INSERT INTO users(id,display_name,status) VALUES ('s1','Student One','active'),('s2','Student Two','active'),('s9','Student Nine','active'),('n1','New Person','active'),('teacher','Teacher','active'),('rev','Reviewer','active');
INSERT INTO user_profiles(user_id,field,university,study_year) VALUES ('s1','pharm','uob',1),('s2','pharm','uob',2),('s9','pharm','uob',3);
INSERT INTO user_roles(user_id,role_code) VALUES ('s1','student'),('s2','student'),('s9','student'),('n1','student'),('teacher','instructor'),('teacher','student'),('rev','owner');
INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','rev',CURRENT_TIMESTAMP);
INSERT INTO instructor_applications(user_id,specialization,institution,bio,status,reviewed_by,reviewed_at) VALUES ('teacher','Pharmacology','University of Baghdad','Synthetic test instructor profile.','approved','rev',CURRENT_TIMESTAMP);
INSERT INTO disciplines VALUES ('pharm','pharm','الصيدلة','Pharmacy');
INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','teacher','a','Test Academy','active');
INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','pharm','c1','Pharmacology test course',25000,'published','rev',CURRENT_TIMESTAMP);
INSERT INTO sections(id,course_id,title,position) VALUES ('sec','c1','Unit 1',0);
INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('l1','c1','sec','Intro',0,'video',1),('l2','c1','sec','Absorption',1,'video',0);
INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('g1','s1','c1','manual','g1',${now-10});
INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','rev',unixepoch()-1,unixepoch()+3600),('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','teacher',unixepoch()-1,unixepoch()+3600);
INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('fixture-mfa','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',unixepoch()-1,unixepoch()+300);
INSERT INTO access_codes(id,kind,issuer_id,recipient_id,session_hash,mfa_id,code_hash,duration_days,expires_at,reason) VALUES ('lic1','instructor','rev','teacher','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','ddddddddddddddddddddddddddddddddddddddddddd',365,unixepoch()+300,'Synthetic fixture');
INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES ('red1','lic1','teacher','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
INSERT INTO lesson_questions(id,lesson_id,course_id,position,kind,prompt,options,answer,explanation,created_by) VALUES
 ('q1','l2','c1',0,'mcq','Which route gives 100% bioavailability?','["Oral","Intravenous","Intramuscular"]','[1]','IV bypasses absorption.','teacher'),
 ('q2','l2','c1',1,'multi','Which drugs inhibit CYP3A4?','["Ketoconazole","Rifampicin","Clarithromycin"]','[0,2]','Rifampicin is an inducer.','teacher'),
 ('q3','l2','c1',2,'sa','Define first-pass metabolism.',NULL,'"Metabolism before the drug reaches systemic circulation."',NULL,'teacher');
INSERT INTO lesson_answers(user_id,question_id,picks,correct) VALUES ('s2','q1','[0]',0);
INSERT INTO lesson_chapters(lesson_id,course_id,position,at_seconds,title) VALUES ('l2','c1',0,0,'Absorption'),('l2','c1',1,240,'Distribution');
INSERT INTO lesson_threads(id,lesson_id,course_id,user_id,kind,body) VALUES ('t1','l2','c1','s1','q','Why is Vd large for lipophilic drugs?'),('t2','l2','c1','s2','q','Another student question');
INSERT INTO lesson_replies(id,thread_id,user_id,body) VALUES ('r1','t1','teacher','They distribute into fat and tissues.');`);
const TOKENS={};for(const u of ['s1','s2','s9','n1','teacher','rev']){TOKENS[u]=(u+'_test_session_token_'+'x'.repeat(43)).slice(0,43);sql.prepare('INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+86400)').run(await hash(TOKENS[u]),u)}
sql.prepare("INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('test-mfa',?,unixepoch()-1,unixepoch()+590)").run(await hash(TOKENS.rev));
const clean=v=>v===undefined?null:typeof v==='boolean'?(v?1:0):v;
const DB={prepare(q){return{bind(...p){p=p.map(clean);const st=()=>sql.prepare(q);return{q,p,all:async()=>({results:st().all(...p)}),first:async()=>st().get(...p)||null,run:async()=>{const r=st().run(...p);return{meta:{changes:Number(r.changes)}}}}}}},
 async batch(list){sql.exec('BEGIN');try{const out=list.map(s=>sql.prepare(s.q).run(...s.p));sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
const KV=new Map();
const FILES={async put(k,v){KV.set(k,new Uint8Array(v instanceof Uint8Array?v:await new Response(v).arrayBuffer()))},async get(k){const v=KV.get(k);return v?new Blob([v]).stream():null},async delete(k){KV.delete(k)}};
const env={FILES,AI_ALLOW_HTTP:'true',TEST_LLM_KEY:'test-llm-key-1234',DB,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},CODES_ENABLED:'true',CODES_ISSUE_ENABLED:'true',CODES_REDEEM_ENABLED:'true',CODES_CANCEL_ENABLED:'true',CONTROL_ENABLED:'true',TELEGRAM_BOT_TOKEN:'123456:'+'A'.repeat(35)};
const json=(b,status=200,h={})=>Response.json(b,{status,headers:{'Cache-Control':'no-store',...h}});
const headers={};for(const l of readFileSync(new URL('public/_headers',root),'utf8').split('\n')){const m=/^\s+([A-Za-z-]+):\s*(.+)$/.exec(l);if(m)headers[m[1]]=m[2].trim()}
const TYPES={html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',pdf:'application/pdf',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',webmanifest:'application/manifest+json',jpg:'image/jpeg',webp:'image/webp'};
function principal(req){let m=/(?:^|;\s*)test_uid=([A-Za-z0-9_-]+)/.exec(req.headers.get('Cookie')||'');
 if(!m){const t=/(?:^|;\s*)__Host-pharmosia_session=([A-Za-z0-9_-]{43})/.exec(req.headers.get('Cookie')||'');if(t){const h=createHash('sha256').update(t[1]).digest('base64url');const row=sql.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND revoked_at IS NULL AND expires_at>unixepoch()').get(h);if(row)m=[0,row.user_id]}}
 if(!m)return null;
 const rows=sql.prepare("SELECT u.id,u.display_name,u.locale,u.status,r.role_code FROM users u LEFT JOIN user_roles r ON r.user_id=u.id WHERE u.id=? AND u.status='active'").all(m[1]);
 return rows.length?{id:rows[0].id,display_name:rows[0].display_name,locale:rows[0].locale,status:'active',roles:rows.map(r=>r.role_code).filter(Boolean)}:null}
/* A tiny OpenAI-compatible model for the UI tests: streams markdown (table + code), a quiz card in quiz mode,
   and says whether it received an image. Records the last request for inspection. */
const LLM={last:null};
async function llm(req){
 if(req.headers.get('Authorization')!=='Bearer test-llm-key-1234')return json({error:{message:'bad key'}},401);
 const b=await req.json();const sys=b.messages[0].content,last=b.messages.at(-1),parts=Array.isArray(last.content)?last.content:[{type:'text',text:last.content}];
 const img=parts.some(p=>p.type==='image_url'),text=parts.filter(p=>p.type==='text').map(p=>p.text).join(' ');
 LLM.last={system:sys,user:text,image:img,turns:b.messages.length,model:b.model};
 let out;
 if(/Reply with exactly/.test(text))out='تمام OK';
 else if(/wants to be quizzed/.test(sys))out='### Quick check\nTry this one:\n```quiz\n{"q":"Which route gives 100% bioavailability?","o":["Oral","Intravenous","Rectal"],"a":[1],"why":"IV puts the whole dose straight into the circulation."}\n```';
 else if(img)out='I can see your image. **It shows a slide.**';
 else out='### Absorption\nThe drug **moves** into the blood.\n\n| Route | Bioavailability |\n|---|---|\n| IV | 100% |\n| Oral | varies |\n\n```\nF = AUC_oral / AUC_iv\n```\n> Key: first-pass lowers oral F.\n\nSee [Explore](#explore).';
 const chunks=out.match(/[\s\S]{1,12}/g),enc=new TextEncoder();
 const stream=new ReadableStream({async start(c){for(const ch of chunks){c.enqueue(enc.encode('data: '+JSON.stringify({choices:[{delta:{content:ch}}]})+'\n\n'));await new Promise(r=>setTimeout(r,45))}c.enqueue(enc.encode('data: [DONE]\n\n'));c.close()}});
 return new Response(stream,{headers:{'Content-Type':'text/event-stream'}});
}
async function handle(req){
 const url=new URL(req.url);
 if(url.pathname==='/__test/login'){const u=url.searchParams.get('u')||'s1';return new Response(null,{status:302,headers:{'Set-Cookie':'test_uid='+u+'; Path=/; HttpOnly; SameSite=Lax',Location:'/app/index.html#'+(url.searchParams.get('to')||'home')}})}
 if(url.pathname==='/__test/sql'){return json({rows:sql.prepare(url.searchParams.get('q')).all()})}   // read-only inspection by the test
 if(url.pathname==='/__test/seed-ai'){sql.prepare("INSERT OR IGNORE INTO ai_providers(id,label,kind,base_url,model,key_mode,key_ref,vision,files,priority,created_by) VALUES ('mock','Mock Gemini','openai',?,'mock-1','secret','TEST_LLM_KEY',1,0,1,'rev')").run(origin+'/__llm/v1');return json({ok:true})}
 if(url.pathname==='/__test/llm-last')return json(LLM.last||null);
 if(url.pathname==='/__llm/v1/chat/completions')return llm(req);
 if(url.pathname==='/api/health')return json({service:'pharmosia',version:'test',authentication:'configured'});
 if(url.pathname==='/api/me'){const p=principal(req);return p?json({user:p}):json({error:'unauthenticated'},401)}
 if(url.pathname==='/api/auth/logout')return json({ok:true},200,{'Set-Cookie':'test_uid=; Path=/; Max-Age=0'});
 if(url.pathname.startsWith('/api/account/'))return account(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/learn/'))return learn(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/lecture/'))return lecture(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/studio/'))return studio(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/control/')||url.pathname.startsWith('/api/platform/')){const p=principal(req);const h=new Headers(req.headers);if(p&&TOKENS[p.id])h.set('Cookie','__Host-pharmosia_session='+TOKENS[p.id]);const r2=new Request(req,{headers:h});return url.pathname.startsWith('/api/control/')?control(r2,env,p,json):platformPublic(r2,env,p,json)}
 if(url.pathname.startsWith('/api/engage/')){const p=principal(req);const h=new Headers(req.headers);if(p&&TOKENS[p.id])h.set('Cookie','__Host-pharmosia_session='+TOKENS[p.id]);return engage(new Request(req,{headers:h}),env,p,json)}
 if(url.pathname.startsWith('/api/codes/')){const p=principal(req);const h=new Headers(req.headers);if(p&&TOKENS[p.id])h.set('Cookie','__Host-pharmosia_session='+TOKENS[p.id]);return codes(new Request(req,{headers:h}),env,p,json)}
 if(url.pathname.startsWith('/api/social/')){const p=principal(req);const h=new Headers(req.headers);if(p&&TOKENS[p.id])h.set('Cookie','__Host-pharmosia_session='+TOKENS[p.id]);return social(new Request(req,{headers:h}),env,p,json)}
 if(url.pathname.startsWith('/api/auth/telegram/'))return telegramAuth(req,env,{fetcher:async()=>{throw Error('offline')}});
 if(url.pathname.startsWith('/api/tg/'))return tgMini(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/qbank/'))return qbank(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/watch/'))return watch(req,env,url.pathname==='/api/watch/link'?principal(req):null,json);
 if(url.pathname.startsWith('/api/img/'))return image(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/assistant/'))return assistant(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/'))return json({error:'not_found'},404);
 let p=decodeURIComponent(url.pathname);if(p==='/'||p==='/app'||p==='/app/')p='/app/index.html';
 const f=new URL('public'+p,root);
 if(!f.pathname.startsWith(new URL('public/',root).pathname)||!existsSync(f)||!statSync(f).isFile())return new Response('not found',{status:404});
 return new Response(readFileSync(f),{headers:{...headers,'Content-Type':TYPES[p.split('.').pop()]||'application/octet-stream'}});
}
createServer(async(nreq,nres)=>{
 const chunks=[];for await(const c of nreq)chunks.push(c);
 const req=new Request(origin+nreq.url,{method:nreq.method,headers:{...Object.fromEntries(Object.entries(nreq.headers).filter(([,v])=>typeof v==='string')),'cf-connecting-ip':'127.0.0.1'},body:['GET','HEAD'].includes(nreq.method)?undefined:Buffer.concat(chunks)});
 let res;try{res=await handle(req)}catch(e){res=json({error:'test_server_error',detail:String(e).slice(0,200)},500)}
 nres.writeHead(res.status,Object.fromEntries(res.headers));
 if((res.headers.get('Content-Type')||'').startsWith('text/event-stream')&&res.body){const rd=res.body.getReader();try{while(true){const {done,value}=await rd.read();if(done)break;nres.write(Buffer.from(value))}}catch{}nres.end();return}
 nres.end(Buffer.from(await res.arrayBuffer()));
}).listen(port,'127.0.0.1',()=>console.log('ready '+origin));

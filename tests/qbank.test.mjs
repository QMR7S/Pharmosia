import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {qbank} from '../src/qbank.mjs';
import {control} from '../src/control.mjs';
import {hash} from '../src/security.mjs';
const origin='https://example.test';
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
async function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'qbank-')),file=join(dir,'db.sqlite');
 const exec=o=>{const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)};
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of readdirSync(new URL('../database/migrations/',import.meta.url)).filter(x=>/^\d{4}_.*\.sql$/.test(x)).sort())run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('boss','Owner','active'),('adm','Admin','active'),('s1','Student','active'),('s2','Paid','active'),('t','Teacher','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('boss','owner'),('adm','admin'),('s1','student'),('s2','student'),('t','instructor');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('t','approved','boss',CURRENT_TIMESTAMP);
 INSERT INTO disciplines VALUES ('pharm','pharm','الصيدلة','Pharmacy');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','t','a','Academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','pharm','c1','Pharmacology',25000,'published','boss',CURRENT_TIMESTAMP);
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('g1','s2','c1','manual','g1',unixepoch()-10);`);
 const TOK={};for(const u of ['boss','adm']){TOK[u]=(u+'_tok_'+'y'.repeat(43)).slice(0,43);run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+3600)',[await hash(TOK[u]),u]);run('query',"INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+500)",['mfa-'+u,await hash(TOK[u])])}
 const st=(sql,params)=>({sql,params,bind(...p){return st(sql,p)},first:async()=>run('query',sql,params||[]).results[0]||null,all:async()=>run('query',sql,params||[]),run:async()=>run('query',sql,params||[])});
 const DB={prepare:sql=>st(sql,[]),async batch(list){const r=exec({kind:'batch',stmts:list.map(s=>({sql:s.sql,params:s.params||[]}))});if(!r.ok)throw Error(r.error);return []}};
 const env={DB,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},CONTROL_ENABLED:'true'};
 const json=(b,status=200)=>Response.json(b,{status});
 const roles={boss:['owner'],adm:['admin'],s1:['student'],s2:['student'],t:['instructor']};
 const req=(base,path,id,method,body)=>{const headers={Origin:origin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';if(TOK[id])headers.Cookie='__Host-pharmosia_session='+TOK[id];return new Request(origin+base+path,{method:method||'GET',headers,body:body===undefined?undefined:JSON.stringify(body)})};
 const S=async(path,id='s1',method,body)=>{const r=await qbank(req('/api/qbank/',path,id,method,body),env,{id,status:'active',roles:roles[id]},json);return {status:r.status,data:await r.json()}};
 const O=async(path,id='boss',method,body)=>{const r=await control(req('/api/control/qbank',path,id,method,body),env,{id,status:'active',roles:roles[id]},json);return {status:r.status,data:await r.json()}};
 return {run,S,O,close:()=>rmSync(dir,{recursive:true,force:true})};
}

test('Question bank: owner-only authoring, curriculum versions, student practice, exam grading, review and marks',async()=>{const f=await fixture();const {S,O}=f;try{
 // authoring is the owner's alone (admins and students are refused)
 assert.equal((await O('','adm')).status,403);
 assert.equal((await O('/subject','adm','POST',{field:'pharm',stage:3,name:'X',curriculum:'2025'})).status,403);
 let r=await O('/subject','boss','POST',{field:'pharm',stage:3,name:'Pharmacology I',curriculum:'2025',ministerial:true});assert.equal(r.status,200);const sub=r.data.id;
 assert.equal((await O('/subject','boss','POST',{field:'ph arm',stage:3,name:'x',curriculum:'1'})).status,400);
 assert.equal((await O('/subject','boss','POST',{field:'pharm',stage:9,name:'x',curriculum:'1'})).status,400);
 r=await O('/set','boss','POST',{subject_id:sub,title:'Autonomic drugs',type:'general',level:2});assert.equal(r.status,200);const set=r.data.id;
 assert.equal((await O('/set','boss','POST',{id:set,title:'Autonomic drugs',type:'general',level:2,status:'published'})).status,409,'an empty set cannot be published');
 // question validation
 assert.equal((await O('/question','boss','POST',{set_id:set,kind:'single',stem:'Q',options:['A','A'],answer:[0]})).status,400,'duplicate options');
 assert.equal((await O('/question','boss','POST',{set_id:set,kind:'single',stem:'Q',options:['A','B'],answer:[0,1]})).status,400,'single needs one answer');
 assert.equal((await O('/question','boss','POST',{set_id:set,kind:'tf',stem:'Q',options:['T','F','X'],answer:[0]})).status,400,'true/false has two options');
 assert.equal((await O('/question','boss','POST',{set_id:set,kind:'single',stem:'Q',options:['A','B'],answer:[2]})).status,400,'answer out of range');
 const ids=[];
 for(const [stem,a] of [['Atropine blocks?',1],['Drug of choice in anaphylaxis?',0],['Pilocarpine is?',2]]){r=await O('/question','boss','POST',{set_id:set,kind:'single',stem,options:['A','B','C'],answer:[a],explanation:'Because.',reference:'Katzung ch.8'});assert.equal(r.status,200);ids.push(r.data.id)}
 r=await O('/question','boss','POST',{set_id:set,kind:'tf',stem:'Beta blockers cause bradycardia',options:['صح','خطأ'],answer:[0]});ids.push(r.data.id);
 // drafts are invisible to students
 r=await S('catalog');assert.equal(r.data.sets.length,0);assert.equal((await S('set?id='+set)).status,404);
 assert.equal((await O('/set','boss','POST',{id:set,title:'Autonomic drugs',type:'general',level:2,status:'published'})).status,200);
 r=await S('catalog');assert.equal(r.data.access,'free');assert.equal(r.data.sets.length,1);assert.equal(r.data.sets[0].count,4);assert.equal(r.data.sets[0].locked,false);assert.equal(r.data.sets[0].outdated,0);
 r=await S('set?id='+set);assert.equal(r.data.questions.length,4);assert.deepEqual(r.data.questions[0].options,['A','B','C']);assert.deepEqual(r.data.questions[0].answer,[1]);
 // practice answers are graded on the server; spaced repetition box mirrors the app (1, 3, 7 days)
 r=await S('answers','s1','POST',{items:[{question_id:ids[0],picks:[0]},{question_id:ids[1],picks:[0]},{question_id:'nope',picks:[0]},{question_id:ids[2],picks:[7]}]});
 assert.equal(r.data.recorded,2);assert.deepEqual(r.data.results,{[ids[0]]:false,[ids[1]]:true});
 r=await S('me');assert.equal(r.data.ans,2);assert.equal(r.data.cor,1);assert.deepEqual(Object.keys(r.data.wrong),[ids[0]]);assert.equal(r.data.wrong[ids[0]].box,0);assert.equal(r.data.topics['Pharmacology I'].a,2);
 await S('answers','s1','POST',{items:[{question_id:ids[0],picks:[1]}]});
 r=await S('me');assert.equal(r.data.wrong[ids[0]].box,1);assert.ok(r.data.wrong[ids[0]].due>Date.now()+86000e3);
 for(let i=0;i<3;i++)await S('answers','s1','POST',{items:[{question_id:ids[0],picks:[1]}]});
 r=await S('me');assert.equal(r.data.wrong[ids[0]],undefined,'leaves the review after the last box');assert.equal(r.data.ans,6);
 // marks
 assert.equal((await S('mark','s1','POST',{question_id:ids[3],on:true})).status,200);
 r=await S('me');assert.deepEqual(r.data.marks,[ids[3]]);
 await S('mark','s1','POST',{question_id:ids[3],on:false});r=await S('me');assert.deepEqual(r.data.marks,[]);
 // exam: graded on the server from the submitted picks, recorded as an attempt
 assert.equal((await S('attempt','s1','POST',{set_id:set,mode:'exam',answers:{[ids[0]]:[9]}})).status,400);
 assert.equal((await S('attempt','s1','POST',{set_id:set,mode:'exam',answers:{zz:[0]}})).status,400);
 r=await S('attempt','s1','POST',{set_id:set,mode:'exam',answers:{[ids[0]]:[1],[ids[1]]:[0],[ids[2]]:[0]},seconds:120});
 assert.equal(r.data.score,2);assert.equal(r.data.total,4);assert.equal(r.data.percent,50);
 r=await S('me');assert.equal(r.data.sets[set].best,50);assert.equal(r.data.wrong[ids[2]].box,0);
 // reports reach the owner, once per open report
 assert.equal((await S('report','s1','POST',{question_id:ids[2],reason:'wrong',note:'C is right'})).status,200);
 assert.equal((await S('report','s1','POST',{question_id:ids[2],reason:'wrong'})).data.duplicate,true);
 assert.equal((await S('report','s1','POST',{question_id:ids[2],reason:'spam'})).status,400);
 r=await O('','boss');assert.equal(r.data.reports.length,1);assert.equal(r.data.sets[0].reports,1);assert.equal(r.data.totals.questions,4);
 // fixing the question resolves its reports
 assert.equal((await O('/question','boss','POST',{id:ids[2],kind:'single',stem:'Pilocarpine is?',options:['A','B','C'],answer:[0],resolve_reports:true})).status,200);
 r=await O('','boss');assert.equal(r.data.reports.length,0);
 // curriculum change: the set becomes "previous curriculum"; ministerial-style exams refuse it, practice stays
 await O('/set','boss','POST',{id:set,title:'Autonomic drugs',type:'ministerial',level:2,status:'published'});
 assert.equal((await O('/subject','boss','POST',{id:sub,field:'pharm',stage:3,name:'Pharmacology I',curriculum:'2026'})).status,200);
 r=await S('catalog');assert.equal(r.data.sets[0].outdated,1);
 assert.equal((await S('attempt','s1','POST',{set_id:set,mode:'exam',answers:{}})).data.error,'outdated_curriculum');
 assert.equal((await S('attempt','s1','POST',{set_id:set,mode:'practice',answers:{[ids[1]]:[0]}})).status,200);
 // locks: a locked set opens only with the question-bank subscription code (an enrolment is not enough)
 assert.equal((await O('/lock','boss','POST',{set_id:set,free:0})).status,200);
 assert.equal((await O('/settings','boss','POST',{price_text:'15,000 IQD',pay_note:'Pay on Telegram @pharmosia then enter your code'})).status,200);
 r=await S('catalog','s1');assert.equal(r.data.sets[0].locked,true);assert.equal(r.data.price_text,'15,000 IQD');assert.equal((await S('set?id='+set,'s1')).status,403);
 assert.equal((await S('answers','s1','POST',{items:[{question_id:ids[1],picks:[0]}]})).data.recorded,0);
 r=await S('catalog','s2');assert.equal(r.data.sets[0].locked,true,'an enrolment alone does not open the bank');
 assert.equal((await O('/codes/issue','adm','POST',{count:1})).status,403,'only the owner issues codes');
 r=await O('/codes/issue','boss','POST',{count:2,note:'two students'});assert.equal(r.data.codes.length,2);const [c1,c2]=r.data.codes;
 assert.match(c1.code,/^PQB-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
 assert.equal(f.run('query','SELECT count(*) AS n FROM qb_codes WHERE code_hash LIKE ?',['%'+c1.code+'%']).results[0].n,0,'plain code never stored');
 assert.equal((await S('redeem','s1','POST',{code:'PQB-AAAA-AAAA-AAAA-AAAA'})).data.error,'invalid_code');
 assert.equal((await S('redeem','s1','POST',{code:c1.code.toLowerCase().replace(/-/g,' ')})).status,200,'case and separators do not matter');
 r=await S('catalog','s1');assert.equal(r.data.unlocked,true);assert.equal(r.data.sets[0].locked,false);assert.equal((await S('set?id='+set,'s1')).status,200);
 assert.equal((await S('redeem','s2','POST',{code:c1.code})).data.error,'code_used','one code, one student');
 for(let i=0;i<9;i++)await S('redeem','s2','POST',{code:'PQB-BBBB-BBBB-BBBB-BB'+'CDEFGHJKL'[i]+'Z'});
 assert.equal((await S('redeem','s2','POST',{code:c2.code})).status,429,'ten wrong codes a day, then wait');
 f.run('query',"DELETE FROM qb_redeem_fails");assert.equal((await S('redeem','s2','POST',{code:c2.code})).status,200);
 r=await O('/codes','boss');assert.equal(r.data.items.length,2);assert.ok(r.data.items.every(x=>x.redeemed_at));
 assert.equal((await O('/codes/revoke','boss','POST',{id:c2.id})).status,200);
 r=await S('catalog','s2');assert.equal(r.data.sets[0].locked,true,'revoking a code closes the bank again');
 // bulk: open everything again
 r=await O('/lock','boss','POST',{free:1});assert.equal(r.data.changed,1);
 r=await S('catalog','s2');assert.equal(r.data.sets[0].locked,false);
 // deleting: answered questions are retired, not erased; a used set is archived
 assert.equal((await O('/question/delete','boss','POST',{id:ids[0]})).status,200);
 assert.equal(f.run('query','SELECT status FROM qb_questions WHERE id=?',[ids[0]]).results[0].status,'removed');
 r=await S('me');assert.equal(r.data.ans,f.run('query',"SELECT sum(tries) AS n FROM qb_progress g JOIN qb_questions x ON x.id=g.question_id WHERE g.user_id='s1' AND x.status='active'").results[0].n);
 r=await O('/set/delete','boss','POST',{id:set});assert.equal(r.data.archived,true);
 assert.equal((await S('catalog')).data.sets.length,0);
 assert.equal((await O('/subject/delete','boss','POST',{id:sub})).status,409);
 // every owner change is audited
 assert.ok(f.run('query',"SELECT count(*) AS n FROM audit_events WHERE action LIKE 'qbank_%' AND actor_id='boss'").results[0].n>=8);
}finally{f.close()}});

test('Question bank: cases group questions under a shared vignette',async()=>{const f=await fixture();try{
 const sub=(await O2(f,'/subject',{field:'pharm',stage:5,name:'Clinical pharmacy',curriculum:'2025'})).id;
 const set=(await O2(f,'/set',{subject_id:sub,title:'Hypertension cases',type:'cases',level:3})).id;
 const cs=(await O2(f,'/case',{set_id:set,title:'Case 1',body:'A 58-year-old man with BP 168/102…'})).id;
 const other=(await O2(f,'/set',{subject_id:sub,title:'Other',type:'cases',level:1})).id;
 assert.equal((await f.O('/question','boss','POST',{set_id:other,case_id:cs,kind:'single',stem:'x',options:['a','b'],answer:[0]})).status,400,'a case belongs to its own set');
 const q1=(await O2(f,'/question',{set_id:set,case_id:cs,kind:'single',stem:'First-line drug?',options:['ACE inhibitor','Minoxidil'],answer:[0]})).id;
 await O2(f,'/set',{id:set,title:'Hypertension cases',type:'cases',level:3,status:'published'});
 let r=await f.S('set?id='+set);assert.equal(r.data.cases.length,1);assert.equal(r.data.questions[0].case_id,cs);
 r=await f.S('questions?ids='+q1);assert.equal(r.data.questions[0].case.body.startsWith('A 58'),true);
 assert.equal((await f.S('questions?ids=')).status,400);
}finally{f.close()}});
test('Question bank: one-click import of the prepared bank (idempotent, published, figures, staged cases, multi-answer)',async()=>{const f=await fixture();try{
 const {QB_BUNDLE_INFO:I}=await import('../src/qbank-bundle.mjs');
 assert.equal((await f.O('/import','adm','POST',{part:0})).status,403);
 for(let p=0;p<I.parts;p++){const r=await f.O('/import','boss','POST',{part:p});assert.equal(r.status,200,JSON.stringify(r.data))}
 const n=t=>f.run('query','SELECT count(*) AS n FROM '+t).results[0].n;
 assert.equal(n('qb_questions'),I.questions);assert.equal(n('qb_cases'),I.cases);assert.equal(n('qb_sets'),I.sets);assert.equal(n('qb_figures'),I.figures);
 for(let p=0;p<I.parts;p++)await f.O('/import','boss','POST',{part:p});
 assert.equal(n('qb_questions'),I.questions,'importing twice adds nothing');
 let r=await f.S('catalog');assert.equal(r.data.sets.length,I.sets);assert.ok(r.data.sets.every(s=>!s.locked&&s.count>0),'free and published');
 const cs=r.data.sets.find(s=>s.type==='cases');r=await f.S('set?id='+cs.id);
 assert.ok(r.data.cases[0].data&&Array.isArray(r.data.cases[0].data.vitals),'structured presentation');assert.ok(r.data.questions.length>=3&&r.data.questions.every(q=>q.case_id===r.data.cases[0].id&&q.extra&&q.extra.points>0),JSON.stringify(r.data.questions[0]).slice(0,300));
 const fig=f.run('query','SELECT id FROM qb_figures LIMIT 1').results[0].id;
 const fr=await (await import('../src/qbank.mjs')).qbank(new Request('https://example.test/api/qbank/figure?id='+fig),{DB:null},null,(b,s)=>Response.json(b,{status:s}));assert.equal(fr.status,401,'figures need a session');
 // a multi-answer question is graded as a whole set of picks
 const m=f.run('query',"SELECT id,answer,options FROM qb_questions WHERE kind='multi' LIMIT 1").results[0],ans=JSON.parse(m.answer);
 r=await f.S('answers','s1','POST',{items:[{question_id:m.id,picks:ans.slice(0,1)}]});assert.equal(r.data.results[m.id],false);
 r=await f.S('answers','s1','POST',{items:[{question_id:m.id,picks:[...ans].reverse()}]});assert.equal(r.data.results[m.id],true);
 // the owner's own edits survive a plain re-import
 const q1=f.run('query',"SELECT id FROM qb_questions WHERE kind='single' LIMIT 1").results[0].id;f.run('query','UPDATE qb_questions SET stem=? WHERE id=?',['Edited by the owner',q1]);
 await f.O('/import','boss','POST',{part:2});assert.equal(f.run('query','SELECT stem FROM qb_questions WHERE id=?',[q1]).results[0].stem,'Edited by the owner');
}finally{f.close()}});
async function O2(f,path,body){const r=await f.O(path,'boss','POST',body);assert.equal(r.status,200,JSON.stringify(r.data));return r.data}

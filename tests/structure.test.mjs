import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {studio} from '../src/studio.mjs';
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
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'struct-')),file=join(dir,'db.sqlite');
 const exec=o=>{const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)};
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of readdirSync(new URL('../database/migrations/',import.meta.url)).filter(x=>/^\d{4}_.*\.sql$/.test(x)).sort())run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('t','Teacher','active'),('t2','Other','active'),('rev','Owner','active'),('s1','Student','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('t','instructor'),('t','student'),('t2','instructor'),('rev','owner'),('s1','student');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('t','approved','rev',CURRENT_TIMESTAMP),('t2','approved','rev',CURRENT_TIMESTAMP);
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','rev',unixepoch()-1,unixepoch()+3600),('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','t',unixepoch()-1,unixepoch()+3600),('ccccccccccccccccccccccccccccccccccccccccccc','t2',unixepoch()-1,unixepoch()+3600);
 INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('fixture-mfa','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',unixepoch()-1,unixepoch()+300);
 INSERT INTO access_codes(id,kind,issuer_id,recipient_id,session_hash,mfa_id,code_hash,duration_days,expires_at,reason) VALUES ('lic1','instructor','rev','t','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','ddddddddddddddddddddddddddddddddddddddddddd',365,unixepoch()+300,'Synthetic licence');
 INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES ('red1','lic1','t','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
 INSERT INTO disciplines VALUES ('pharm','pharm','الصيدلة','Pharmacy');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','t','a','Academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','pharm','c1','Pharmacology',25000,'published','rev',CURRENT_TIMESTAMP);
 INSERT INTO sections(id,course_id,title,position) VALUES ('u1','c1','Unit one',0),('u2','c1','Unit two',1),('u3','c1','Empty',2);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('a1','c1','u1','A1',0,'video',1),('a2','c1','u1','A2',1,'video',0),('b1','c1','u2','B1',0,'video',0),('b2','c1','u2','B2',1,'file',0);
 INSERT INTO lesson_media(lesson_id,youtube_id,updated_by) VALUES ('b2','dQw4w9WgXcQ','t');
 INSERT INTO lesson_files(id,lesson_id,name,mime,size,kv_key,position,created_by) VALUES ('f1','b2','n.pdf','application/pdf',10,'lf/c1/f1',0,'t');
 INSERT INTO lesson_chapters(lesson_id,course_id,position,at_seconds,title) VALUES ('b2','c1',0,0,'Start');
 INSERT INTO progress(user_id,course_id,lesson_id,completed) VALUES ('s1','c1','a2',1);`);
 const st=(sql,params)=>({sql,params,bind(...p){return st(sql,p)},first:async()=>run('query',sql,params||[]).results[0]||null,all:async()=>run('query',sql,params||[]),run:async()=>run('query',sql,params||[])});
 const DB={prepare:sql=>st(sql,[]),async batch(list){const r=exec({kind:'batch',stmts:list.map(s=>({sql:s.sql,params:s.params||[]}))});if(!r.ok)throw Error(r.error);return []}};
 const KV=new Map([['lf/c1/f1','x']]);
 const env={DB,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},FILES:{delete:async k=>KV.delete(k)}};
 const json=(b,status=200)=>Response.json(b,{status});
 const call=async(id,body)=>{const res=await studio(new Request(origin+'/api/studio/structure',{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},body:JSON.stringify(body)}),env,{id,status:'active',roles:['instructor']},json);return {status:res.status,data:await res.json()}};
 const get=async id=>{const res=await studio(new Request(origin+'/api/studio/course?id=c1',{headers:{Origin:origin}}),env,{id,status:'active',roles:['instructor']},json);return res.json()};
 return {run,call,get,KV,close:()=>rmSync(dir,{recursive:true,force:true})};
}
const shape=d=>d.sections.map(s=>s.title+':'+d.lessons.filter(l=>l.section_id===s.id).sort((a,b)=>a.position-b.position).map(l=>l.title+(l.preview?'*':'')).join(','));

test('Studio organise: reorder units and lessons (across units), rename, preview, delete — safely',async()=>{const f=fixture();try{
 const base={course_id:'c1',order:[{id:'u1',lessons:['a1','a2']},{id:'u2',lessons:['b1','b2']},{id:'u3',lessons:[]}]};
 // someone else's course: refused
 let r=await f.call('t2',base);assert.notEqual(r.status,200);assert.equal(f.run('query',"SELECT count(*) n FROM lessons WHERE course_id='c1'").results[0].n,4);
 // a set that doesn't match the course (a lesson missing) is refused, nothing changes
 r=await f.call('t',{course_id:'c1',order:[{id:'u1',lessons:['a1']},{id:'u2',lessons:['b1','b2']},{id:'u3',lessons:[]}]});assert.equal(r.status,409);assert.equal(r.data.error,'structure_changed');
 // a lesson a student completed can't be deleted
 r=await f.call('t',{course_id:'c1',order:[{id:'u1',lessons:['a1']},{id:'u2',lessons:['b1','b2']},{id:'u3',lessons:[]}],delete_lessons:['a2']});assert.equal(r.status,409);assert.equal(r.data.error,'lesson_has_activity');assert.equal(r.data.lesson,'A2');
 // reorder units, move a lesson between units, rename, toggle preview, delete an unused lesson and the empty unit
 r=await f.call('t',{course_id:'c1',order:[{id:'u2',lessons:['b1','a1']},{id:'u1',lessons:['a2']}],titles:{u2:'  Basics ',a1:'Welcome'},preview:{b1:true,a1:false},delete_sections:['u3'],delete_lessons:['b2']});
 assert.equal(r.status,200,JSON.stringify(r.data));assert.deepEqual(r.data.deleted,{sections:1,lessons:1});
 const d=await f.get('t');assert.deepEqual(shape(d),['Basics:B1*,Welcome','Unit one:A2']);
 assert.deepEqual(d.sections.map(s=>s.position),[0,1]);
 // the deleted lesson's pieces are gone, its file too
 for(const t of ['lesson_media','lesson_files','lesson_chapters'])assert.equal(f.run('query',`SELECT count(*) n FROM ${t} WHERE lesson_id='b2'`).results[0].n,0,t);
 assert.equal(f.KV.has('lf/c1/f1'),false);
 assert.equal(f.run('query',"SELECT count(*) n FROM audit_events WHERE action='course_structure_saved'").results[0].n,1);
 // a unit can't be deleted while it still has lessons kept elsewhere-less (the set must still add up)
 r=await f.call('t',{course_id:'c1',order:[{id:'u2',lessons:['b1','a1']}],delete_sections:['u1']});assert.equal(r.status,409);
 // a live course keeps at least one lesson; empty titles refused; in review: locked
 r=await f.call('t',{course_id:'c1',order:[{id:'u2',lessons:['b1','a1','a2']},{id:'u1',lessons:[]}],titles:{u1:''}});assert.equal(r.status,400);
 f.run('script',"UPDATE courses SET status='review' WHERE id='c1'");
 r=await f.call('t',{course_id:'c1',order:[{id:'u2',lessons:['b1','a1']},{id:'u1',lessons:['a2']}]});assert.equal(r.status,404);
}finally{f.close()}});

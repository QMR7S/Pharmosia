import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {account,validProfile,validPrefs} from '../src/account.mjs';
const origin='https://example.test';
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
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'account-')),file=join(dir,'db.sqlite');
 function exec(o){const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)}
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of ['0001_core.sql','0002_auth.sql','0003_learn.sql','0018_account_profile.sql','0027_profile_photo.sql','0028_session_devices.sql','0029_lesson_media.sql','0030_client_errors.sql','0034_showcase_social.sql','0035_watch_tickets.sql'])run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',"INSERT INTO users(id,display_name,status) VALUES ('s1','Student One','active'),('s2','Student Two','active'),('gone','Old','suspended');");
 const db={prepare(sql){return{bind(...params){return{sql,params,all:async()=>run('query',sql,params),first:async()=>run('query',sql,params).results[0]||null,run:async()=>run('query',sql,params)}}}},
  async batch(st){const r=exec({kind:'batch',stmts:st.map(s=>({sql:s.sql,params:s.params}))});if(!r.ok)throw Error(r.error);return []}};
 const env={DB:db,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const json=(b,status=200)=>Response.json(b,{status});
 async function call(path,id='s1',method='GET',body,requestOrigin=origin,ct='application/json'){
  const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']=ct;
  const req=new Request(origin+'/api/account/'+path,{method,headers,body:body===undefined?undefined:typeof body==='string'?body:JSON.stringify(body)});
  const p=id?{id,status:id==='gone'?'suspended':'active',roles:['student']}:null;
  const r=await account(req,env,p,json);return {status:r.status,data:await r.json()};
 }
 return {call,run,close:()=>rmSync(dir,{recursive:true,force:true})};
}
test('account validators reject unknown keys, bad shapes and oversized values',()=>{
 assert.deepEqual(validProfile({phone:'0770 123 4567'}).out,{phone:'7701234567'});
 assert.deepEqual(validProfile({phone:'+9647701234567'}).out,{phone:'7701234567'});
 assert.ok(validProfile({phone:'12345'}).err.includes('phone'));
 assert.ok(validProfile({role:'owner'}).err[0].startsWith('unknown'));
 assert.ok(validProfile({name:'x'}).err.includes('name'));
 assert.ok(validProfile({field:'../x'}).err.includes('field'));
 assert.ok(validProfile({study_year:9}).err.includes('study_year'));
 assert.deepEqual(validProfile({name:'  Ali\u0007  Hasan '}).out,{name:'Ali Hasan'});
 assert.ok(validPrefs({playSpeed:1.5,quiet:{on:true,from:22,to:7}}));
 assert.equal(validPrefs({playSpeed:3}),null);
 assert.equal(validPrefs({admin:true}),null);
 assert.equal(validPrefs({quiet:{on:true,from:22,to:7,x:1}}),null);
 assert.equal(validPrefs({}),null);
});
test('real SQLite account integration: own profile only, prefs merge, locale sync, read state, guards',async()=>{const f=fixture();try{
 let r=await f.call('profile',null);assert.equal(r.status,401);
 r=await f.call('profile','gone');assert.equal(r.status,401);
 r=await f.call('profile');assert.equal(r.status,200);assert.equal(r.data.profile.name,'Student One');assert.equal(r.data.profile.phone,null);assert.deepEqual(r.data.prefs,{});
 r=await f.call('profile','s1','POST',{field:'pharm'},'https://evil.test');assert.equal(r.status,403);
 r=await f.call('profile','s1','POST','field=pharm','https://example.test','text/plain');assert.equal(r.status,400);
 r=await f.call('profile','s1','POST',{field:'pharm',user_id:'s2'});assert.equal(r.status,400);
 r=await f.call('profile','s1','POST',{name:'Ali Hasan',field:'pharm',university:'uob',study_year:2,college:'College of Pharmacy',phone:'0770 123 4567'});assert.equal(r.status,200);
 r=await f.call('profile','s1','POST',{college:null});assert.equal(r.status,200);
 r=await f.call('profile');assert.deepEqual(r.data.profile,{name:'Ali Hasan',field:'pharm',university:'uob',study_year:2,college:null,phone:'7701234567',photo:null});
 // photo: a small JPEG data URL is kept on the account; anything else is refused
 const jpg='data:image/jpeg;base64,'+'A'.repeat(400);
 assert.deepEqual(validProfile({photo:jpg}).out,{photo:jpg});
 assert.deepEqual(validProfile({photo:'data:image/svg+xml;base64,'+'A'.repeat(400)}).err,['photo']);
 assert.deepEqual(validProfile({photo:'data:image/jpeg;base64,'+'A'.repeat(70000)}).err,['photo']);
 assert.deepEqual(validProfile({photo:null}).out,{photo:null});
 r=await f.call('profile','s2');assert.equal(r.data.profile.field,null);assert.equal(r.data.profile.phone,null);assert.equal(r.data.profile.name,'Student Two');
 r=await f.call('prefs','s1','POST',{playSpeed:1.5,motion:'reduce'});assert.equal(r.status,200);
 r=await f.call('prefs','s1','POST',{lang:'en',goal:360});assert.deepEqual(r.data.prefs,{playSpeed:1.5,motion:'reduce',lang:'en',goal:360});
 r=await f.call('prefs','s1','POST',{playSpeed:9});assert.equal(r.status,400);
 r=await f.call('prefs','s1','POST',{isOwner:true});assert.equal(r.status,400);
 r=await f.call('profile');assert.equal(r.data.locale,'en');assert.equal(r.data.prefs.goal,360);
 assert.equal((await f.call('profile','s2')).data.locale,'ar');
 r=await f.call('notifications','s1','POST',{read:['code:abc','bcast:1','code:abc']});assert.equal(r.data.marked,2);
 r=await f.call('notifications','s1','POST',{read:['bad id!']});assert.equal(r.status,400);
 r=await f.call('notifications','s1','POST',{read:Array.from({length:101},(_,i)=>'n'+i)});assert.equal(r.status,400);
 r=await f.call('notifications');assert.deepEqual(r.data.read.sort(),['bcast:1','code:abc']);
 r=await f.call('notifications','s2');assert.deepEqual(r.data.read,[]);
 r=await f.call('profile','s1','DELETE');assert.equal(r.status,405);
 r=await f.call('nope');assert.equal(r.status,404);
 assert.throws(()=>f.run('query',"INSERT INTO user_profiles(user_id,phone) VALUES ('s2','07x')"));
 assert.throws(()=>f.run('query',"INSERT INTO user_preferences(user_id,prefs) VALUES ('s2','[1]')"));
}finally{f.close()}});

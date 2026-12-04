import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {adminMfa,recoveryHash} from '../src/admin-mfa.mjs';
import {staffEnroll} from '../src/staff.mjs';
import {control} from '../src/control.mjs';
import {base32,totpCode,matchingCounter,seal,unseal} from '../src/totp.mjs';
import {epoch,hash,randomToken} from '../src/security.mjs';
const origin='https://example.test';
const py=`import sys,json,sqlite3
p=json.load(sys.stdin)
con=sqlite3.connect(p['file'])
con.row_factory=sqlite3.Row
con.execute('PRAGMA foreign_keys=ON')
if p['kind']=='script':
 con.executescript(p['sql']); print('{}')
else:
 cur=con.execute(p['sql'],p['params'])
 rows=[dict(x) for x in cur.fetchall()] if cur.description else []
 print(json.dumps({'results':rows,'meta':{'changes':max(0,cur.rowcount)}}))
con.commit()`;
async function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'admin-mfa-')),file=join(dir,'db.sqlite'),now=epoch(),key=randomToken(),proof=randomToken(),token=randomToken();
 function run(kind,sql,params=[]){const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,kind,sql,params}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)}
 for(const n of ['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0024_admin_session_30min.sql','0034_showcase_social.sql','0035_watch_tickets.sql'])run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('owner-candidate','Candidate','active'),('other','Other','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('owner-candidate','student'),('other','student');
 INSERT INTO identities(id,user_id,provider,provider_subject,verified_at) VALUES ('g1','owner-candidate','google','synthetic-subject',CURRENT_TIMESTAMP),('g2','other','google','other-subject',CURRENT_TIMESTAMP);
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at) VALUES ('${await hash(token)}','owner-candidate',${now-1},${now+3600},${now-1});`);
 const db={prepare(sql){return{bind(...params){return{all:async()=>run('query',sql,params),first:async()=>run('query',sql,params).results[0]||null,run:async()=>run('query',sql,params)}}}}};
 const env={DB:db,ADMIN_MFA_ENABLED:'true',OWNER_BOOTSTRAP_ENABLED:'true',OWNER_BOOTSTRAP_USER_ID:'owner-candidate',OWNER_BOOTSTRAP_CODE_HASH:await hash(proof),ADMIN_MFA_ENCRYPTION_KEY:key,CONTROL_ENABLED:'true',PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const student={id:'owner-candidate',status:'active',roles:['student']},owner={...student,roles:['student','owner']};
 async function call(path,{p=student,method='GET',b,session=token,requestOrigin=origin,handler=adminMfa}={}){const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+session};if(b!==undefined)headers['Content-Type']='application/json';const req=new Request(origin+(handler===control?'/api/control/':handler===staffEnroll?'/api/staff/':'/api/admin-mfa/')+path,{method,headers,body:b===undefined?undefined:JSON.stringify(b)});const res=await handler(req,env,p,(x,status=200,extra={})=>Response.json(x,{status,headers:extra}));return {status:res.status,data:await res.json(),cookie:res.headers.get('Set-Cookie')};}
 return {run,call,env,student,owner,token,proof,key,close:()=>rmSync(dir,{recursive:true,force:true})};
}
test('RFC 6238 SHA-1 vectors, encoding, AES-GCM context and replay',async()=>{
 const seed=new TextEncoder().encode('12345678901234567890');
 for(const [ts,expected] of [[59,'94287082'],[1111111109,'07081804'],[1111111111,'14050471'],[1234567890,'89005924'],[2000000000,'69279037'],[20000000000,'65353130']])assert.equal(await totpCode(seed,Math.floor(ts/30),8),expected);
 assert.equal(base32(new TextEncoder().encode('foo')),'MZXW6');
 assert.equal(await matchingCounter(seed,'287082',59),1);
 assert.equal(await matchingCounter(seed,'287082',59,1),null);
 const key=randomToken(),sealed=await seal(seed,key,'test-context');
 assert.deepEqual(await unseal(sealed,key,'test-context'),seed);
 await assert.rejects(unseal(sealed,key,'wrong-context'));
 await assert.rejects(unseal(sealed,randomToken(),'test-context'));
});
test('Owner bootstrap requires independent proof and TOTP; session rotation and replay denial',async()=>{const f=await fixture();try{
 assert.equal((await f.call('status',{p:null})).status,401);
 f.env.ADMIN_MFA_ENABLED='false';assert.equal((await f.call('status')).status,503);f.env.ADMIN_MFA_ENABLED='true';
 assert.equal((await f.call('status')).data.bootstrap,true);
 assert.equal((await f.call('bootstrap/start',{method:'POST',b:{proof:f.proof},requestOrigin:'https://evil.test'})).status,403);
 assert.equal((await f.call('bootstrap/start',{method:'POST',b:{proof:randomToken()}})).status,403);
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE role_code='owner'").results[0].n,0);
 const start=await f.call('bootstrap/start',{method:'POST',b:{proof:f.proof}});
 assert.equal(start.status,201);assert.match(start.data.secret,/^[A-Z2-7]{32}$/);
 const row=f.run('query','SELECT id,ciphertext,iv FROM admin_mfa_enrollments').results[0];assert.notEqual(row.ciphertext,start.data.secret);
 const seed=await unseal(row,f.key,f.student.id+':'+row.id);
 const counter=Math.floor(epoch()/30),firstCode=await totpCode(seed,counter);
 assert.equal((await f.call('bootstrap/confirm',{method:'POST',b:{proof:randomToken(),enrollment_id:row.id,code:firstCode,recovery_code:start.data.recovery_code}})).status,403);
 const finish=await f.call('bootstrap/confirm',{method:'POST',b:{proof:f.proof,enrollment_id:row.id,code:firstCode,recovery_code:start.data.recovery_code}});
 assert.equal(finish.status,201);assert.equal(finish.data.status,'owner_created');
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE role_code='owner'").results[0].n,1);
 assert.equal(f.run('query','SELECT count(*) n FROM admin_mfa_sessions').results[0].n,0);
 assert.equal(f.run('query','SELECT count(*) n FROM admin_mfa_enrollments').results[0].n,0);
 assert.equal((await f.call('status',{p:f.owner})).status,401);
 const login=randomToken(),now=epoch();
 f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(login),f.owner.id,now,now+3600]);
 assert.equal((await f.call('overview',{p:f.owner,session:login,handler:control})).status,403);
 assert.equal((await f.call('stepup',{p:f.owner,session:login,method:'POST',b:{code:firstCode}})).status,403);
 const second=await totpCode(seed,Math.max(counter+1,Math.floor(epoch()/30)));
 const verify=await f.call('stepup',{p:f.owner,session:login,method:'POST',b:{code:second}});
 assert.equal(verify.status,200);assert.match(verify.cookie,/Secure; HttpOnly; SameSite=Lax/);
 // 0024: the verified admin session lasts 30 minutes (capped by the login session)
 assert.equal(verify.data.expires_in,1800);
 const ms=f.run('query','SELECT verified_at,expires_at FROM admin_mfa_sessions ORDER BY verified_at DESC LIMIT 1').results[0];assert.equal(ms.expires_at-ms.verified_at,1800);
 const fresh=verify.cookie.split(';')[0].split('=')[1];assert.notEqual(fresh,login);
 assert.equal((await f.call('overview',{p:f.owner,session:login,handler:control})).status,403);
 assert.equal((await f.call('overview',{p:f.owner,session:fresh,handler:control})).status,200);
 assert.equal((await f.call('stepup',{p:f.owner,session:fresh,method:'POST',b:{code:second}})).status,403);
 assert.equal(f.run('query','SELECT count(*) n FROM admin_stepup_commands').results[0].n,0);
 assert.equal(f.run('query',"SELECT count(*) n FROM audit_events WHERE action IN ('owner_bootstrap','admin_mfa_verified')").results[0].n,2);
 }finally{f.close()}});
test('Account-bound limit, designated user and fresh login requirements',async t=>{const fixed=Date.now();t.mock.method(Date,'now',()=>fixed);const f=await fixture();try{
 f.env.OWNER_BOOTSTRAP_USER_ID='other';assert.equal((await f.call('status')).status,403);f.env.OWNER_BOOTSTRAP_USER_ID=f.student.id;
 f.run('query','UPDATE sessions SET auth_at=? WHERE token_hash=?',[epoch()-301,await hash(f.token)]);assert.equal((await f.call('status')).status,403);
 f.run('query','UPDATE sessions SET auth_at=? WHERE token_hash=?',[epoch()-1,await hash(f.token)]);
 for(let i=0;i<5;i++)assert.equal((await f.call('bootstrap/start',{method:'POST',b:{proof:randomToken()}})).status,403);
 assert.equal((await f.call('bootstrap/start',{method:'POST',b:{proof:f.proof}})).status,429);
 assert.deepEqual(f.run('query',"SELECT window,attempts FROM admin_mfa_attempts WHERE user_id='owner-candidate' AND purpose='bootstrap'").results,[{window:Math.floor(fixed/300000),attempts:5}]);
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE role_code='owner'").results[0].n,0);
 }finally{f.close()}});

test('Owner recovery requires fresh OAuth, consumes offline code, rotates TOTP and revokes sessions',async()=>{const f=await fixture();try{
 const start=await f.call('bootstrap/start',{method:'POST',b:{proof:f.proof}});assert.equal(start.status,201);
 const row=f.run('query','SELECT id,ciphertext,iv,recovery_hash FROM admin_mfa_enrollments').results[0];
 assert.equal(row.recovery_hash,await recoveryHash(start.data.recovery_code));assert.notEqual(row.recovery_hash,start.data.recovery_code);
 const seed=await unseal(row,f.key,f.student.id+':'+row.id),code=await totpCode(seed,Math.floor(epoch()/30));
 assert.equal((await f.call('bootstrap/confirm',{method:'POST',b:{proof:f.proof,enrollment_id:row.id,code,recovery_code:randomToken()}})).status,403);
 assert.equal((await f.call('bootstrap/confirm',{method:'POST',b:{proof:f.proof,enrollment_id:row.id,code,recovery_code:start.data.recovery_code}})).status,201);
 const login=randomToken(),now=epoch();
 f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at) VALUES (?,?,?,?,?)',[await hash(login),f.owner.id,now,now+3600,now-301]);
 assert.equal((await f.call('status',{p:f.owner,session:login})).data.recovery,false);
 assert.equal((await f.call('recovery/start',{p:f.owner,session:login,method:'POST',b:{proof:start.data.recovery_code}})).status,403);
 f.run('query','UPDATE sessions SET auth_at=? WHERE token_hash=?',[epoch(),await hash(login)]);
 assert.equal((await f.call('status',{p:f.owner,session:login})).data.recovery,true);
 assert.equal((await f.call('recovery/start',{p:f.owner,session:login,method:'POST',b:{proof:randomToken()}})).status,403);
 // Simulate key loss: a new key can encrypt a replacement without decrypting the old seed.
 f.env.ADMIN_MFA_ENCRYPTION_KEY=randomToken();
 const re=await f.call('recovery/start',{p:f.owner,session:login,method:'POST',b:{proof:start.data.recovery_code}});assert.equal(re.status,201);
 const next=f.run('query','SELECT id,ciphertext,iv,new_hash FROM owner_recovery_enrollments').results[0];assert.equal(next.new_hash,await recoveryHash(re.data.recovery_code));
 const nextSeed=await unseal(next,f.env.ADMIN_MFA_ENCRYPTION_KEY,f.owner.id+':'+next.id),nextCounter=Math.floor(epoch()/30),nextCode=await totpCode(nextSeed,nextCounter);
 const result=await f.call('recovery/confirm',{p:f.owner,session:login,method:'POST',b:{proof:start.data.recovery_code,enrollment_id:next.id,code:nextCode,recovery_code:re.data.recovery_code}});assert.equal(result.status,201);
 assert.equal((await f.call('status',{p:f.owner,session:login})).status,401);
 assert.equal(f.run('query','SELECT code_hash FROM owner_recovery_credentials').results[0].code_hash,await recoveryHash(re.data.recovery_code));
 assert.equal(f.run('query','SELECT count(*) n FROM owner_recovery_enrollments').results[0].n,0);
 assert.equal(f.run('query',"SELECT count(*) n FROM audit_events WHERE action='owner_mfa_recovered'").results[0].n,1);
 assert.throws(()=>f.run('query','DELETE FROM owner_recovery_events'),/owner_recovery_immutable/);
 const login2=randomToken(),ts=epoch();f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at) VALUES (?,?,?,?,?)',[await hash(login2),f.owner.id,ts,ts+3600,ts]);
 // Old code is consumed and cannot initiate another recovery.
 assert.equal((await f.call('recovery/start',{p:f.owner,session:login2,method:'POST',b:{proof:start.data.recovery_code}})).status,403);
 const newOtp=await totpCode(nextSeed,Math.max(nextCounter+1,Math.floor(epoch()/30)));
 const verified=await f.call('stepup',{p:f.owner,session:login2,method:'POST',b:{code:newOtp}});assert.equal(verified.status,200);
 const newToken=verified.cookie.split(';')[0].split('=')[1];assert.equal(f.run('query','SELECT auth_at FROM sessions WHERE token_hash=?',[await hash(newToken)]).results[0].auth_at,ts);
 }finally{f.close()}});

test('Staff invitation, one-time enrollment, scoped support and revocation',async()=>{const f=await fixture();try{
 f.env.STAFF_ENABLED='true';f.env.SUPPORT_ENABLED='true';
 // Isolated fixture only; no real user is elevated.
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('owner-candidate','owner')");
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['owner-mfa',await hash(f.token),epoch()-1,epoch()+300]);
 const other={id:'other',status:'active',roles:['student']},support={...other,roles:['student','support']};
 const otherToken=randomToken(),ts=epoch();
 f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at) VALUES (?,?,?,?,?)',[await hash(otherToken),other.id,ts,ts+3600,ts]);
 const ownerCall=(path,b)=>f.call(path,{p:f.owner,handler:control,method:b?'POST':'GET',b});
 const staffCall=(path,b,session=otherToken,p=other)=>f.call(path,{p,session,handler:staffEnroll,method:b?'POST':'GET',b});
 const request={user_id:'other',role_code:'support',reason:'Synthetic staff invitation'};
 assert.equal((await ownerCall('staff/invite',{...request,user_id:'owner-candidate'})).status,409);
 assert.equal((await ownerCall('staff/invite',{...request,role_code:'owner'})).status,400);
 let invite=await ownerCall('staff/invite',request);assert.equal(invite.status,201);assert.match(invite.data.code,/^[A-Za-z0-9_-]{43}$/);
 assert.equal((await ownerCall('staff/invite',request)).status,409);
 const list=await ownerCall('staff');assert.equal(list.data.items.length,1);assert.equal('proof_hash' in list.data.items[0],false);assert.equal(JSON.stringify(list.data).includes(invite.data.code),false);
 assert.equal((await staffCall('status')).data.eligible,true);
 assert.equal((await staffCall('start',{proof:randomToken()})).status,403);
 assert.equal((await staffCall('start',{proof:invite.data.code})).status,201);
 const cancel=await ownerCall('staff/cancel',{invite_id:invite.data.id,reason:'Synthetic cancellation'});assert.equal(cancel.status,201);
 assert.equal((await staffCall('status')).data.eligible,false);
 assert.equal(f.run('query','SELECT count(*) n FROM staff_enrollments').results[0].n,0);
 invite=await ownerCall('staff/invite',request);assert.equal(invite.status,201);
 const start=await staffCall('start',{proof:invite.data.code});assert.equal(start.status,201);
 const row=f.run('query','SELECT id,ciphertext,iv FROM staff_enrollments').results[0];
 const seed=await unseal(row,f.key,other.id+':'+row.id);
 const counter=Math.floor(epoch()/30),code=await totpCode(seed,counter);
 const done=await staffCall('confirm',{proof:invite.data.code,enrollment_id:row.id,code});assert.equal(done.status,201);
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE user_id='other' AND role_code='support'").results[0].n,1);
 assert.equal((await staffCall('confirm',{proof:invite.data.code,enrollment_id:row.id,code})).status,403);
 assert.equal(f.run('query','SELECT count(*) n FROM staff_activation_events').results[0].n,1);
 const login=randomToken(),now=epoch();
 f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at) VALUES (?,?,?,?,?)',[await hash(login),other.id,now,now+3600,now]);
 const supportCall=(path,b,session=login)=>f.call(path,{p:support,session,handler:control,method:b?'POST':'GET',b});
 assert.equal((await supportCall('support')).status,403);
 const nextCode=await totpCode(seed,Math.max(counter+1,Math.floor(epoch()/30)));
 const step=await f.call('stepup',{p:support,session:login,method:'POST',b:{code:nextCode}});assert.equal(step.status,200);
 const elevated=step.cookie.split(';')[0].split('=')[1];
 assert.equal((await supportCall('access',undefined,elevated)).data.scope,'support');
 for(const route of ['overview','users','staff','audit','enrollments','roles','applications'])assert.equal((await supportCall(route,undefined,elevated)).status,403,route);
 assert.equal((await supportCall('support',undefined,elevated)).status,200);
 f.run('query',"INSERT INTO support_tickets(id,user_id,category,subject,message) VALUES ('ticket','owner-candidate','technical','Test subject','Synthetic support message')");
 f.run('query',"INSERT INTO support_tickets(id,user_id,category,subject,message) VALUES ('own-ticket','other','technical','Own ticket','Synthetic support message')");
 assert.equal((await supportCall('support/resolve',{ticket_id:'own-ticket',reply:'Synthetic reply'},elevated)).status,409);
 assert.equal((await supportCall('support/resolve',{ticket_id:'ticket',reply:'Synthetic reply'},elevated)).status,201);
 assert.equal((await ownerCall('manage',{target_type:'role',target_id:'other',action:'revoke_support',reason:'Synthetic removal'})).status,201);
 assert.equal(f.run('query',"SELECT count(*) n FROM admin_totp_credentials WHERE user_id='other'").results[0].n,0);
 assert.equal((await supportCall('support',undefined,elevated)).status,403);
 assert.equal((await ownerCall('staff/invite',{...request,role_code:'admin'})).status,201);
 }finally{f.close()}});

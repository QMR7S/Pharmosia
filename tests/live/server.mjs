// Live-mode test server: the real Worker modules (account, learn) on a real SQLite database built
// from database/migrations, plus /app served with the real public/_headers. Test-only sign-in via
// /__test/login?u=<user id> (a plain cookie). Never deployed; used by tests/ui/test_live_*.py.
//   node --no-warnings tests/live/server.mjs <port>
import {createServer} from 'node:http';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {account} from '../../src/account.mjs';
import {learn} from '../../src/learn.mjs';
const root=new URL('../../',import.meta.url),port=+process.argv[2]||8788,origin='http://127.0.0.1:'+port;
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
for(const n of ['0001_core.sql','0002_auth.sql','0003_learn.sql','0018_account_profile.sql'])sql.exec(readFileSync(new URL('database/migrations/'+n,root),'utf8'));
const now=Math.floor(Date.now()/1000);
sql.exec(`INSERT INTO users(id,display_name,status) VALUES ('s1','Student One','active'),('s2','Student Two','active'),('teacher','Teacher','active'),('rev','Reviewer','active');
INSERT INTO user_roles(user_id,role_code) VALUES ('s1','student'),('s2','student'),('teacher','instructor');
INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','rev',CURRENT_TIMESTAMP);
INSERT INTO disciplines VALUES ('pharm','pharm','الصيدلة','Pharmacy');
INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','teacher','a','Test Academy','active');
INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','pharm','c1','Pharmacology test course',25000,'published','rev',CURRENT_TIMESTAMP);
INSERT INTO sections(id,course_id,title,position) VALUES ('sec','c1','Unit 1',0);
INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('l1','c1','sec','Intro',0,'video',1),('l2','c1','sec','Absorption',1,'video',0);
INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('g1','s1','c1','manual','g1',${now-10});`);
const clean=v=>v===undefined?null:typeof v==='boolean'?(v?1:0):v;
const DB={prepare(q){return{bind(...p){p=p.map(clean);const st=()=>sql.prepare(q);return{q,p,all:async()=>({results:st().all(...p)}),first:async()=>st().get(...p)||null,run:async()=>{const r=st().run(...p);return{meta:{changes:Number(r.changes)}}}}}}},
 async batch(list){sql.exec('BEGIN');try{const out=list.map(s=>sql.prepare(s.q).run(...s.p));sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
const env={DB,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
const json=(b,status=200,h={})=>Response.json(b,{status,headers:{'Cache-Control':'no-store',...h}});
const headers={};for(const l of readFileSync(new URL('public/_headers',root),'utf8').split('\n')){const m=/^\s+([A-Za-z-]+):\s*(.+)$/.exec(l);if(m)headers[m[1]]=m[2].trim()}
const TYPES={html:'text/html',css:'text/css',js:'text/javascript',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',webmanifest:'application/manifest+json',jpg:'image/jpeg',webp:'image/webp'};
function principal(req){const m=/(?:^|;\s*)test_uid=([A-Za-z0-9_-]+)/.exec(req.headers.get('Cookie')||'');if(!m)return null;
 const rows=sql.prepare("SELECT u.id,u.display_name,u.locale,u.status,r.role_code FROM users u LEFT JOIN user_roles r ON r.user_id=u.id WHERE u.id=? AND u.status='active'").all(m[1]);
 return rows.length?{id:rows[0].id,display_name:rows[0].display_name,locale:rows[0].locale,status:'active',roles:rows.map(r=>r.role_code).filter(Boolean)}:null}
async function handle(req){
 const url=new URL(req.url);
 if(url.pathname==='/__test/login'){const u=url.searchParams.get('u')||'s1';return new Response(null,{status:302,headers:{'Set-Cookie':'test_uid='+u+'; Path=/; HttpOnly; SameSite=Lax',Location:'/app/index.html#'+(url.searchParams.get('to')||'home')}})}
 if(url.pathname==='/__test/sql'){return json({rows:sql.prepare(url.searchParams.get('q')).all()})}   // read-only inspection by the test
 if(url.pathname==='/api/health')return json({service:'pharmosia',version:'test',authentication:'configured'});
 if(url.pathname==='/api/me'){const p=principal(req);return p?json({user:p}):json({error:'unauthenticated'},401)}
 if(url.pathname==='/api/auth/logout')return json({ok:true},200,{'Set-Cookie':'test_uid=; Path=/; Max-Age=0'});
 if(url.pathname.startsWith('/api/account/'))return account(req,env,principal(req),json);
 if(url.pathname.startsWith('/api/learn/'))return learn(req,env,principal(req),json);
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
 nres.writeHead(res.status,Object.fromEntries(res.headers));nres.end(Buffer.from(await res.arrayBuffer()));
}).listen(port,'127.0.0.1',()=>console.log('ready '+origin));

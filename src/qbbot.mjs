// Question bank inside the official bot (@Pharmoapp): the same bank, the same answers, the same review boxes as the app and
// the Mini App — every action reads and writes the linked student's own rows in qb_progress through the shared helpers in
// qbank.mjs, so progress made in the bot shows in the app (and the other way round) with nothing to sync.
// Callback data is ids and small numbers only (Telegram allows 64 bytes), and every step re-checks the linked account.
//   q:home · q:go · q:subs · q:sj:<subject>:<page> · q:st:<set> · q:sx:<question> · q:ms · q:sv · q:sn:<question>
//   q:t:<question>:<mask>:<c> (toggle an option) · q:a:<question>:<mask>:<c> (answer) · q:k:<question>:<c> (save/unsave)
// <c> is the way the student arrived: g quick question · m mistakes review · v saved · s a set, in order.
import {botCall} from './telegram.mjs';
import {botLang} from './botlang.mjs';
import {escRich} from './richfmt.mjs';
import {qbGate,qbSummary,qbAnswerOne,qbParse,qbSame,QB_LIVE} from './qbank.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const ID=/^[A-Za-z0-9_-]{1,40}$/;
const L='ABCDEF';
const PAGE=8;
const LIVE=QB_LIVE;
const COLS="x.id,x.set_id,x.case_id,x.kind,x.stem,x.options,x.answer,x.explanation,x.reference,x.rationale,x.pearl,x.position,x.created_at,s.free,s.title AS set_title,sub.name AS subject,c.title AS case_title,c.body AS case_body";
const FROM=" FROM qb_questions x JOIN qb_sets s ON s.id=x.set_id JOIN qb_subjects sub ON sub.id=s.subject_id LEFT JOIN qb_cases c ON c.id=x.case_id";
const WHERE=" WHERE x.status='active' AND "+LIVE+" AND length(x.id)<=40";
const maskPicks=(m,n)=>{const out=[];for(let i=0;i<n;i++)if(m&(1<<i))out.push(i);return out};
const numOk=x=>/^\d{1,3}$/.test(String(x));
const CTX=new Set(['g','m','v','s']);
const sty=(b,style)=>({...b,style});   // coloured buttons (Bot API 9.4); botCall resends without them where unsupported
const pollFits=r=>!r.case_id&&r.stem.length<=300&&r.options.length>=2&&r.options.length<=12&&r.options.every(o=>String(o).length<=100);
const CONFETTI='5046509860389126442';

export async function qbPanel(env,cb,ctx,w,answer,h){
 const {show,btn,rows,esc,n,cut,app,back}=h;
 const db=env.DB,u=w.u,uid=u.id;
 const parts=String(cb.data||'').split(':');
 if(parts.length>5||!parts.every(x=>/^[A-Za-z0-9_-]{1,40}$/.test(x)))return answer('');
 const [,a,p1,p2,p3]=parts;
 const gate=await qbGate(db,uid);
 const openSql=gate.paid?1:0;

 const open=()=>[{text:'📱 افتح في التطبيق',web_app:{url:env.PUBLIC_ORIGIN+'/app/index.html#qbank'}}];
 const homeBtn=()=>btn('🧠 بنك الأسئلة','q:home');

 /* ---------- one question ---------- */
 const getQ=async id=>{
  if(!ID.test(id||''))return null;
  const r=await q(db,"SELECT "+COLS+FROM+WHERE+" AND x.id=?",id).first();
  if(!r||!(r.free===1||gate.paid))return r?{locked:true}:null;
  return {...r,options:qbParse(r.options),answer:qbParse(r.answer),rationale:r.rationale?qbParse(r.rationale):null};
 };
 const marked=async id=>!!(await q(db,"SELECT 1 FROM qb_progress WHERE user_id=? AND question_id=? AND marked=1",uid,id).first());
 const lockedView=()=>show(env,ctx,'🔒 <b>هذه المجموعة للمشتركين</b>\n\nتُفتح بكود اشتراك بنك الأسئلة. فعّله من التطبيق: <b>بنك الأسئلة ← تفعيل الاشتراك</b>.',rows(open(),[homeBtn()]));
 const nextOf=(c,id)=>c==='g'?'q:go':c==='m'?'q:ms':c==='v'?'q:sn:'+id:'q:sx:'+id;
 const head=r=>'🧠 <b>'+esc(cut(r.subject,60))+'</b> · '+esc(cut(r.set_title,60));
 const caseBlock=r=>r.case_id&&r.case_body?'\n\n📋 '+(r.case_title?'<b>'+esc(cut(r.case_title,100))+'</b>\n':'')+'<i>'+esc(cut(r.case_body,900))+'</i>':'';
 const optLines=(r,mark)=>r.options.map((o,i)=>(mark?mark(i):'▫️')+' <b>'+L[i]+'</b>) '+esc(cut(o,220))).join('\n');

 const askKb=(r,c,mask)=>{
  const multi=r.kind==='multi',b=r.options.map((_,i)=>multi
   ?btn((mask&(1<<i)?'☑️ ':'⬜ ')+L[i],'q:t:'+r.id+':'+(mask^(1<<i))+':'+c)
   :btn(L[i],'q:a:'+r.id+':'+(1<<i)+':'+c));
  const rowsB=[];for(let i=0;i<b.length;i+=3)rowsB.push(b.slice(i,i+3));
  if(multi&&mask)rowsB.push([sty(btn('✅ تأكيد الإجابة','q:a:'+r.id+':'+mask+':'+c),'success')]);
  if(pollFits(r))rowsB.push([btn('🗳 كاختبار تيليجرام','q:pl:'+r.id+':'+c)]);
  rowsB.push([homeBtn()]);
  return rows(...rowsB);
 };
 const showQuestion=async(r,c,mask=0)=>{
  if(!r)return show(env,ctx,'لا توجد أسئلة متاحة هنا الآن.',rows([homeBtn()]));
  if(r.locked)return lockedView();
  const t=head(r)+caseBlock(r)+'\n\n<b>'+esc(cut(r.stem,1200))+'</b>\n\n'+optLines(r,i=>mask&(1<<i)?'☑️':'▫️')+(r.kind==='multi'?'\n\n☑️ <i>اختر كل الإجابات الصحيحة ثم اضغط تأكيد الإجابة</i>':'');
  return show(env,ctx,t.slice(0,3900),askKb(r,c,mask));
 };

 /* ---------- feedback after an answer ---------- */
 const feedbackText=(r,picks,ok)=>{
  const mark=i=>r.answer.includes(i)?'✅':picks.includes(i)?'❌':'▫️';
  const verdict=ok?'🎉 <b>إجابة صحيحة</b>':'❌ <b>إجابة غير صحيحة</b>';
  const tiers=[{rat:300,exp:900,pearl:400},{rat:160,exp:500,pearl:200},{rat:0,exp:300,pearl:0}];
  for(const t of tiers){
   const rat=t.rat&&r.rationale?r.options.map((_,i)=>(r.answer.includes(i)||picks.includes(i))&&r.rationale[i]?'💡 <b>'+L[i]+'</b>) '+esc(cut(r.rationale[i],t.rat)):null).filter(Boolean).join('\n'):'';
   const why=[rat,r.explanation?'📝 '+esc(cut(r.explanation,t.exp)):''].filter(Boolean).join('\n\n');
   const body=[head(r),caseBlock(r).trim(),'<b>'+esc(cut(r.stem,900))+'</b>',optLines(r,mark),verdict,why?'<blockquote expandable>'+why+'</blockquote>':'',t.pearl&&r.pearl?'🌟 <i>'+esc(cut(r.pearl,t.pearl))+'</i>':'',r.reference?'📖 '+esc(cut(r.reference,160)):''].filter(Boolean).join('\n\n');
   if(body.length<=3800)return body;
  }
  return (head(r)+'\n\n'+verdict).slice(0,3800);
 };
 // The same feedback as a rich message (Bot API 10.1+): a table of the options with the verdict and the reason for each, the explanation
 // as an open collapsible section, the clinical pearl as a block quote. Where Telegram refuses it, the classic text above is sent.
 const feedbackRich=(r,picks,ok,en)=>{
  const E=x=>escRich(cut(x,2000)),T=(a,e)=>en?e:a,hasRat=!!(r.rationale&&r.rationale.some(Boolean));
  const body=r.options.map((o,i)=>{const good=r.answer.includes(i),bad=picks.includes(i)&&!good;return '<tr><td>'+(good?'✅':bad?'❌':'▫️')+'</td><td><b>'+L[i]+'</b>) '+escRich(cut(o,300))+'</td>'+(hasRat?'<td>'+(r.rationale[i]?escRich(cut(r.rationale[i],600)):'')+'</td>':'')+'</tr>'}).join('');
  return '<h4>🧠 '+escRich(cut(r.subject,60))+' · '+escRich(cut(r.set_title,60))+'</h4>'
   +(r.case_id&&r.case_body?'<blockquote>'+(r.case_title?'<p><b>'+escRich(cut(r.case_title,100))+'</b></p>':'')+'<p>'+E(r.case_body)+'</p></blockquote>':'')
   +'<p><b>'+E(r.stem)+'</b></p>'
   +'<p>'+(ok?'🎉 <b>'+T('إجابة صحيحة','Correct answer')+'</b>':'❌ <b>'+T('إجابة غير صحيحة','Incorrect answer')+'</b>')+'</p>'
   +'<table bordered striped><tr><th></th><th>'+T('الخيار','Option')+'</th>'+(hasRat?'<th>'+T('لماذا؟','Why?')+'</th>':'')+'</tr>'+body+'</table>'
   +(r.explanation?'<details open><summary>📝 '+T('الشرح','Explanation')+'</summary><p>'+E(r.explanation)+'</p></details>':'')
   +(r.pearl?'<blockquote><p>🌟 '+E(r.pearl)+'</p></blockquote>':'')
   +(r.reference?'<p>📖 '+escRich(cut(r.reference,200))+'</p>':'')
   +'<footer>💊 Pharmosia</footer>';
 };
 const richShow=(html,kb)=>{const b={rich_message:{html,skip_entity_detection:true},reply_markup:kb};return ctx.msgId?botCall(env,'editMessageText',{chat_id:ctx.chat,message_id:ctx.msgId,...b},ctx.f):botCall(env,'sendRichMessage',{chat_id:ctx.chat,...b},ctx.f)};
 const afterKb=(r,c,isMarked)=>rows(
  [sty(btn('⏭ التالي',nextOf(c,r.id)),'primary'),btn(isMarked?'🔖 محفوظ ✓':'🔖 احفظ','q:k:'+r.id+':'+c)],
  [{text:'📱 افتحه في التطبيق',web_app:{url:env.PUBLIC_ORIGIN+'/app/index.html#practice-'+r.set_id}}],
  [homeBtn()]);

 /* ---------- ways to pick the next question ---------- */
 const quick=async()=>{
  const due=await q(db,"SELECT x.id"+FROM+" JOIN qb_progress g ON g.question_id=x.id AND g.user_id=?"+WHERE+" AND (s.free=1 OR ?) AND g.box IS NOT NULL AND g.due_at<=unixepoch() ORDER BY g.due_at,g.updated_at LIMIT 1",uid,openSql).first();
  if(due)return due.id;
  const fresh=await q(db,"SELECT x.id"+FROM+WHERE+" AND (s.free=1 OR ?) AND x.id NOT IN (SELECT question_id FROM qb_progress WHERE user_id=? AND tries>0) ORDER BY random() LIMIT 1",openSql,uid).first();
  if(fresh)return fresh.id;
  const any=await q(db,"SELECT x.id"+FROM+WHERE+" AND (s.free=1 OR ?) ORDER BY random() LIMIT 1",openSql).first();
  return any?any.id:null;
 };
 const dueOne=()=>q(db,"SELECT x.id"+FROM+" JOIN qb_progress g ON g.question_id=x.id AND g.user_id=?"+WHERE+" AND (s.free=1 OR ?) AND g.box IS NOT NULL AND g.due_at<=unixepoch() ORDER BY g.due_at,g.updated_at LIMIT 1",uid,openSql).first();
 const savedAfter=(after)=>q(db,"SELECT x.id"+FROM+" JOIN qb_progress g ON g.question_id=x.id AND g.user_id=?"+WHERE+" AND (s.free=1 OR ?) AND g.marked=1 AND x.id>? ORDER BY x.id LIMIT 1",uid,openSql,after||'').first();
 const setStart=async sid=>{
  const r=await q(db,"SELECT x.id"+FROM+WHERE+" AND x.set_id=? AND (s.free=1 OR ?) ORDER BY (SELECT coalesce(max(g.tries>0),0) FROM qb_progress g WHERE g.user_id=? AND g.question_id=x.id),x.position,x.created_at,x.id LIMIT 1",sid,openSql,uid).first();
  return r?r.id:null;
 };
 const setNext=async id=>{
  const cur=await q(db,"SELECT set_id,position,created_at FROM qb_questions WHERE id=?",id).first();if(!cur)return {done:true};
  const r=await q(db,"SELECT x.id"+FROM+WHERE+" AND x.set_id=? AND (s.free=1 OR ?) AND (x.position>? OR (x.position=? AND x.created_at>?) OR (x.position=? AND x.created_at=? AND x.id>?)) ORDER BY x.position,x.created_at,x.id LIMIT 1",cur.set_id,openSql,cur.position,cur.position,cur.created_at,cur.position,cur.created_at,id).first();
  return {id:r?r.id:null,set:cur.set_id};
 };
 const go=async(id,c)=>showQuestion(await getQ(id),c);

 /* ---------- screens ---------- */
 const homeScreen=async()=>{
  const s=await qbSummary(db,uid);
  if(!s.questions)return show(env,ctx,'🧠 <b>بنك الأسئلة</b>\n\nلا توجد أسئلة منشورة بعد. سيعلن عنها هنا حال نشرها.',rows(open(),[btn('↩️ رجوع','m:home')]));
  const t='🧠 <b>بنك الأسئلة</b>\n\n✅ أجبت: <b>'+n(s.ans)+'</b> · 🎯 الدقة: <b>'+n(s.pct)+'٪</b>\n🔁 أخطاء حان وقت مراجعتها: <b>'+n(s.due)+'</b>\n🔖 أسئلة محفوظة: <b>'+n(s.marks)+'</b>\n📚 المتاح: <b>'+n(s.questions)+'</b> سؤالاً في <b>'+n(s.sets)+'</b> مجموعة'+(gate.paid?'\n🔓 اشتراكك فعّال: كل المجموعات مفتوحة':'')+'\n\nتقدّمك هنا هو نفسه في التطبيق والتطبيق المصغّر.';
  return show(env,ctx,t,rows(
   [sty(btn('▶️ سؤال سريع','q:go'),'primary'),s.due?sty(btn('🔁 راجع أخطائي ('+n(s.due)+')','q:ms'),'danger'):null].filter(Boolean),
   s.marks?[btn('🔖 أسئلتي المحفوظة ('+n(s.marks)+')','q:sv')]:null,
   [btn('📚 المواد والمجموعات','q:subs')],
   open(),
   [{text:'📤 شارك البنك',switch_inline_query_chosen_chat:{query:'',allow_user_chats:true,allow_group_chats:true,allow_channel_chats:true}},{text:'📋 نسخ رابط الدعوة',copy_text:{text:'https://t.me/'+(env.BOT_USERNAME||'Pharmoapp')+'?start=qbank'}}],
   [btn('↩️ رجوع','m:home')]));
 };
 const subjects=async()=>{
  const rs=(await q(db,"SELECT sub.id,sub.name,count(DISTINCT s.id) AS sets,count(x.id) AS qs FROM qb_subjects sub JOIN qb_sets s ON s.subject_id=sub.id AND s.status='published' JOIN qb_questions x ON x.set_id=s.id AND x.status='active' WHERE sub.active=1 AND length(sub.id)<=40 GROUP BY sub.id ORDER BY sub.stage,sub.position,sub.name LIMIT 20").all()).results;
  if(!rs.length)return show(env,ctx,'لا توجد مواد منشورة بعد.',rows([homeBtn()]));
  return show(env,ctx,'📚 <b>المواد</b>\n\nاختر مادة لترى مجموعاتها.',rows(...rs.map(r=>[btn('📘 '+cut(r.name,34)+' · '+n(r.qs),'q:sj:'+r.id+':0')]),[homeBtn()]));
 };
 const subject=async(sid,page)=>{
  const sub=await q(db,"SELECT id,name FROM qb_subjects WHERE id=? AND active=1",sid).first();if(!sub)return subjects();
  const total=(await q(db,"SELECT count(*) AS c FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id WHERE s.subject_id=? AND "+LIVE+" AND EXISTS(SELECT 1 FROM qb_questions x WHERE x.set_id=s.id AND x.status='active')",sid).first()).c;
  const pg=Math.max(0,Math.min(page,Math.max(0,Math.ceil(total/PAGE)-1)));
  const rs=(await q(db,"SELECT s.id,s.title,s.type,s.free,(SELECT count(*) FROM qb_questions x WHERE x.set_id=s.id AND x.status='active') AS qs,(SELECT count(*) FROM qb_progress g JOIN qb_questions x ON x.id=g.question_id WHERE g.user_id=? AND x.set_id=s.id AND g.tries>0 AND x.status='active') AS done FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id WHERE s.subject_id=? AND "+LIVE+" AND length(s.id)<=40 AND EXISTS(SELECT 1 FROM qb_questions x WHERE x.set_id=s.id AND x.status='active') ORDER BY s.position,s.title LIMIT ? OFFSET ?",uid,sid,PAGE,pg*PAGE).all()).results;
  const ico=t=>t==='ministerial'?'🏛':t==='cases'?'🩺':'📝';
  const nav=[];if(pg>0)nav.push(btn('◀️','q:sj:'+sid+':'+(pg-1)));if((pg+1)*PAGE<total)nav.push(btn('▶️','q:sj:'+sid+':'+(pg+1)));
  return show(env,ctx,'📘 <b>'+esc(cut(sub.name,70))+'</b>\n\n'+'<b>'+n(total)+'</b> مجموعة'+(total>PAGE?' · 📄 صفحة '+n(pg+1)+'/'+n(Math.ceil(total/PAGE)):'')+'\n🔒 للمشتركين · ✅ نسبة ما أجبته',
   rows(...rs.map(r=>[btn((r.free===1||gate.paid?ico(r.type):'🔒')+' '+cut(r.title,28)+' · '+n(r.done)+'/'+n(r.qs),'q:st:'+r.id)]),nav,[btn('↩️ المواد','q:subs'),homeBtn()]));
 };

 /* ---------- dispatch ---------- */
 if(a==='home'){await answer();return homeScreen()}
 if(a==='subs'){await answer();return subjects()}
 if(a==='sj'&&p1){await answer();return subject(p1,numOk(p2)?Math.min(+p2,50):0)}
if(a==='pl'&&p1&&CTX.has(p2)){
  const r=await getQ(p1);if(!r||r.locked){await answer('تعذّر فتح السؤال');return}
  if(!pollFits(r)){await answer('هذا السؤال طويل لاختبار تيليجرام — أجبه من الأزرار');return}
  const multi=r.kind==='multi',base={chat_id:ctx.chat,question:cut(r.stem,300),options:r.options.map(o=>({text:cut(o,100)})),type:'quiz',is_anonymous:false,allows_multiple_answers:multi,allows_revoting:false,explanation:cut(r.explanation||r.pearl||'',200)||undefined,reply_markup:rows([sty(btn('⏭ التالي',nextOf(p2,r.id)),'primary')])};
  let res=await botCall(env,'sendPoll',{...base,correct_option_ids:r.answer},ctx.f);
  if(!res.ok&&!multi&&/correct_option/i.test(res.description||''))res=await botCall(env,'sendPoll',{...base,correct_option_id:r.answer[0]},ctx.f);
  if(!res.ok){await answer('تعذّر إنشاء الاختبار');return}
  await answer();
  await q(db,'DELETE FROM bot_polls WHERE created_at<unixepoch()-604800').run();
  await q(db,'INSERT OR REPLACE INTO bot_polls(poll_id,user_id,question_id) VALUES (?,?,?)',String(res.result.poll.id),uid,r.id).run();
  return;
 }
 if(a==='qo'&&p1&&ID.test(p1)){await answer();return go(p1,'g')}
 if(a==='go'){await answer();const id=await quick();return id?go(id,'g'):show(env,ctx,'لا توجد أسئلة متاحة لك الآن.',rows(open(),[homeBtn()]))}
 if(a==='st'&&p1&&ID.test(p1)){await answer();const id=await setStart(p1);if(!id){const locked=await q(db,"SELECT 1 FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id WHERE s.id=? AND "+LIVE,p1).first();return locked?lockedView():homeScreen()}return go(id,'s')}
 if(a==='sx'&&p1){
  await answer();const r=await setNext(p1);
  if(r.id)return go(r.id,'s');
  const st=await q(db,"SELECT coalesce(sum(g.tries),0) AS t,coalesce(sum(g.correct),0) AS c FROM qb_progress g JOIN qb_questions x ON x.id=g.question_id WHERE g.user_id=? AND x.set_id=? AND x.status='active'",uid,r.set||'').first()||{};
  const pct=st.t?Math.round(st.c*100/st.t):0,done='🏁 <b>انتهت المجموعة</b>\n\nدقتك في أسئلتها: <b>'+n(pct)+'٪</b> (✍️ '+n(st.c||0)+'/'+n(st.t||0)+')'+(pct>=80?'\n\n🎉 أداء ممتاز!':''),dk=rows([btn('📚 المواد','q:subs'),homeBtn()]);
  if(pct>=80&&ctx.chat)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:done,parse_mode:'HTML',reply_markup:dk,message_effect_id:CONFETTI},ctx.f);
  return show(env,ctx,done,dk);
 }
 if(a==='ms'){await answer();const d=await dueOne();return d?go(d.id,'m'):show(env,ctx,'🎉 <b>لا أخطاء مستحقة الآن</b>\n\nأحسنت! ستظهر أخطاؤك هنا حين يحين وقت مراجعتها.',rows([btn('▶️ سؤال سريع','q:go'),homeBtn()]))}
 if(a==='sv'||a==='sn'){
  await answer();const nx=await savedAfter(a==='sn'&&ID.test(p1||'')?p1:'');
  return nx?go(nx.id,'v'):show(env,ctx,a==='sv'?'لا أسئلة محفوظة بعد. اضغط «🔖 احفظ» تحت أي سؤال.':'🏁 <b>انتهت أسئلتك المحفوظة</b>',rows([homeBtn()]));
 }
 if(a==='t'&&p1&&numOk(p2)&&CTX.has(p3)){await answer();const r=await getQ(p1);return showQuestion(r,p3,Math.min(+p2,63))}
 if(a==='a'&&p1&&numOk(p2)&&CTX.has(p3)){
  const r=await getQ(p1);if(!r){await answer('هذا السؤال لم يعد متاحاً');return homeScreen()}
  if(r.locked){await answer();return lockedView()}
  const picks=maskPicks(Math.min(+p2,63),r.options.length);
  if(!picks.length){return answer('اختر إجابة أولاً')}
  const res=await qbAnswerOne(db,uid,r.id,picks);
  if(res.error==='daily_limit')return answer('بلغت حدّ الإجابات اليومي. عُد غداً 🌙');
  if(!res.ok)return answer('تعذّر تسجيل الإجابة');
  await answer(res.correct?'✅ صحيح':'❌ غير صحيح');
  const kbA=afterKb(r,p3,await marked(r.id)),enA=cb.from?(await botLang(db,String(cb.from.id),cb.from.language_code))==='en':false;
  const rr=await richShow(feedbackRich(r,picks,res.correct,enA),kbA).catch(()=>({ok:false}));
  if(rr&&rr.ok)return rr;
  return show(env,ctx,feedbackText(r,picks,res.correct),kbA);
 }
 if(a==='k'&&p1&&CTX.has(p2)){
  const r=await getQ(p1);if(!r||r.locked)return answer('تعذّر الحفظ');
  const now=await marked(r.id);
  if(!now){const c=await q(db,"SELECT count(*) AS n FROM qb_progress WHERE user_id=? AND marked=1",uid).first();if((c?.n||0)>=2000)return answer('وصلت حدّ المحفوظات')}
  await q(db,"INSERT INTO qb_progress(user_id,question_id,marked) VALUES (?,?,?) ON CONFLICT(user_id,question_id) DO UPDATE SET marked=excluded.marked,updated_at=unixepoch()",uid,r.id,now?0:1).run();
  await answer(now?'أُزيل من المحفوظات':'🔖 حُفظ');
  return botCall(env,'editMessageReplyMarkup',{chat_id:ctx.chat,message_id:ctx.msgId,reply_markup:afterKb(r,p2,!now)},ctx.f);
 }
 return answer('');
}

// A Telegram quiz poll answered from the bot: it counts exactly like a button answer (same progress, same review boxes).
export async function onPollAnswer(env,pa,f){
 const db=env.DB;if(!pa||!pa.poll_id||!pa.user||!Array.isArray(pa.option_ids)||!pa.option_ids.length)return;
 const row=await q(db,'SELECT user_id,question_id FROM bot_polls WHERE poll_id=?',String(pa.poll_id)).first();if(!row)return;
 const l=await q(db,'SELECT user_id FROM telegram_links WHERE telegram_user_id=? AND blocked_at IS NULL',String(pa.user.id)).first();
 if(!l||l.user_id!==row.user_id)return;
 await q(db,'DELETE FROM bot_polls WHERE poll_id=?',String(pa.poll_id)).run();
 const picks=[...new Set(pa.option_ids.filter(x=>Number.isInteger(x)&&x>=0&&x<12))];
 if(picks.length)await qbAnswerOne(db,row.user_id,row.question_id,picks).catch(()=>null);
}

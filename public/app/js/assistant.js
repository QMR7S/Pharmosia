/* Pharmosia — AI study assistant (Stage 8).
   Conversations with history (pin, delete, search), streamed replies, interactive quiz cards,
   sources linked to lectures, voice input and a hands-free voice mode.
   Replies are produced locally from course data in the preview; the live app swaps reply()
   for the server model and keeps everything else.
   Storage: ph.aiConvs = [{ id, title, at, up, pin, ctx:{cid,key}|null, msgs:[{ w:'me'|'ai', t, at, src?, quiz?, fb? }] }] */
'use strict';
window.PH_ASSIST = function (H) {
  var S = H.S, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, user = H.user;
  var MAXC = 500; function LIM() { var lv = window.PH_LENG_STATE && PH_LENG_STATE.plat; if (lv && lv.ai_daily_limit > 0) return lv.ai_daily_limit; var P = window.PH_PLATFORM && PH_PLATFORM.get(); return P && P.aiLimit > 0 ? P.aiLimit : 20; }
  var MODES = [
    ['explain', 'book', ['اشرح', 'Explain'], ['شرح مبسّط بخطوات وأمثلة', 'Clear steps and examples']],
    ['summary', 'text', ['لخّص', 'Summarise'], ['أهم النقاط في دقيقة', 'Key points in a minute']],
    ['quiz', 'quiz', ['اختبرني', 'Quiz me'], ['أسئلة تفاعلية من محاضراتك', 'Interactive questions from your lectures']],
    ['plan', 'cal', ['خطة مراجعة', 'Study plan'], ['جدول أيام حسب وقتك وتقدّمك', 'A day-by-day plan for your time']]
  ];
  var st = { cur: H.lget('aiCur', null), hist: false, q: '', del: null, info: false, stream: null, voice: null, mode: S.aimode || 'explain', ctx: null, idleT: null };

  /* ---------- store ---------- */
  function convs() { return H.lget('aiConvs', null) || migrate(); }
  function save(list) { H.lset('aiConvs', list.slice(-60)); }
  function migrate() { var old = (S.chat || []).filter(function (m) { return m.t; }), list = []; if (old.length) list.push({ id: 'c' + Date.now().toString(36), title: old[0].t.slice(0, 40), at: Date.now(), up: Date.now(), pin: false, ctx: null, msgs: old.map(function (m) { return { w: m.who === 'mine' ? 'me' : 'ai', t: m.t, at: Date.now() }; }) }); save(list); return list; }
  function cur() { var l = convs(); return l.find(function (c) { return c.id === st.cur; }) || null; }
  function upd(fn) { var l = convs(), c = l.find(function (x) { return x.id === st.cur; }); if (!c) return; fn(c); c.up = Date.now(); save(l); }
  function used() { var d = H.lget('aiUse', {}); return d.day === H.today() ? d.n : 0; }
  window.PH_ASSIST_STATS = function () { return { convs: convs().filter(function (c) { return c.msgs.length; }).length, used: used(), limit: LIM() }; };
  window.PH_ASSIST_RESET = function () { st.cur = null; st.hist = false; st.del = null; };

  /* ---------- tiny markdown: ### heading, **bold**, - list, 1. list ---------- */
  function md(t) {
    var out = [], list = null;
    String(t).split('\n').forEach(function (ln) {
      var x = esc(ln).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), m;
      if ((m = x.match(/^\s*[-•]\s+(.*)/))) { if (list !== 'ul') { if (list) out.push('</' + list + '>'); out.push('<ul>'); list = 'ul'; } out.push('<li>' + m[1] + '</li>'); return; }
      if ((m = x.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { if (list) out.push('</' + list + '>'); out.push('<ol>'); list = 'ol'; } out.push('<li>' + m[1] + '</li>'); return; }
      if (list) { out.push('</' + list + '>'); list = null; }
      if ((m = x.match(/^###\s+(.*)/))) out.push('<h4>' + m[1] + '</h4>');
      else if (x.trim()) out.push('<p>' + x + '</p>');
    });
    if (list) out.push('</' + list + '>');
    return out.join('');
  }

  /* ---------- context: the lecture you came from, or the one you watched last ---------- */
  function T(x) { return Array.isArray(x) ? tx(x) : String(x == null ? '' : x); }
  function ctxOf() {
    var c0 = cur(), cx = st.ctx || (c0 && c0.ctx);
    if (cx && H.course(cx.cid)) return cx;
    var mine = Object.keys(S.enroll).filter(H.isEnrolled).sort(function (a, b) { return (S.enroll[b].last || 0) - (S.enroll[a].last || 0); });
    if (!mine.length) return null;
    var nx = H.nextLesson(mine[0]) || H.lessonsOf(H.course(mine[0]))[0];
    return nx ? { cid: mine[0], key: nx.key } : null;
  }
  function lecInfo(cx) { if (!cx) return null; var c = H.course(cx.cid); if (!c) return null; var it = H.lessonsOf(c).find(function (x) { return x.key === cx.key; }); return it ? { c: c, it: it, no: H.lecNo(c, cx.key) } : null; }

  /* ---------- replies (local in the preview) ---------- */
  function reply(text, mode, cx) {
    var li = lecInfo(cx), low = String(text).toLowerCase(), src = [];
    if (li) src.push({ t: L('المحاضرة ' + n(li.no) + ' · ', 'Lecture ' + li.no + ' · ') + T(li.it.l.t), h: '#lesson-' + li.c.id + '-' + li.it.key });
    var hit = /وارفارين|warfarin/.test(low) ? 0 : /حرائك|pharmacokin|adme|امتصاص|absorption/.test(low) ? 1 : null;
    if (hit !== null && window.LEARN && mode === 'explain' && !/لخص|لخّص|اختبر|summar|quiz/.test(low)) return { t: tx(LEARN.prompts[hit].r), src: src };
    if (/اختبر|quiz|سؤال|اسأل/.test(low)) mode = 'quiz';
    else if (/لخص|لخّص|ملخص|summar/.test(low)) mode = 'summary';
    else if (/خطة|جدول|plan|schedule/.test(low)) mode = 'plan';
    var chs = li ? (li.it.l.ch || []) : [];
    if (mode === 'quiz') {
      var qs = li && window.PH_LECTURE ? PH_LECTURE.forLesson(li.c, li.it.key, ['mcq', 'multi'], li.it.l) : [];
      if (!qs.length) return { t: L('لا توجد أسئلة جاهزة لهذه المحاضرة بعد. جرّب «اشرح» أو اختر محاضرة أخرى.', 'No ready questions for this lecture yet. Try “Explain” or pick another lecture.'), src: src };
      var asked = (cur() ? cur().msgs : []).filter(function (m) { return m.quiz; }).map(function (m) { return m.quiz.id; }), q = qs.find(function (x) { return asked.indexOf(x.id) < 0; }) || qs[Math.floor(Math.random() * qs.length)];
      return { t: L('### سؤال من المحاضرة ' + n(li.no) + '\nاختر إجابتك، وسأشرح لك السبب بعدها.', '### A question from lecture ' + li.no + '\nPick your answer and I’ll explain why afterwards.'), quiz: { id: q.id, k: q.k, q: T(q.q), desc: q.desc ? T(q.desc) : '', o: q.o.map(T), a: q.a, why: q.why ? T(q.why) : '' }, src: src };
    }
    if (mode === 'plan') {
      var mine = Object.keys(S.enroll).filter(H.isEnrolled);
      if (!mine.length) return { t: L('فعّل كورساً أولاً لأبني لك خطة مراجعة حسب محاضراته.', 'Activate a course first so I can plan around its lectures.'), src: [] };
      var perDay = Math.max(20, Math.round((S.goal || 240) / 7)), days = [], left = [];
      mine.forEach(function (cid) { var c = H.course(cid), done = S.enroll[cid].done || []; H.lessonsOf(c).forEach(function (x) { if (done.indexOf(x.key) < 0) left.push({ c: c, x: x }); }); });
      var wd = S.lang === 'ar' ? ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      for (var d = 0; d < 5 && left.length; d++) { var mins = 0, items = []; while (left.length && mins < perDay) { var o = left.shift(), m0 = Math.max(5, Math.round(H.secs(o.x.l.d) / 60) || 10); mins += m0; items.push(L('المحاضرة ' + n(H.lecNo(o.c, o.x.key)) + ' — ' + T(o.x.l.t) + ' (' + n(m0) + ' د)', 'Lecture ' + H.lecNo(o.c, o.x.key) + ' — ' + T(o.x.l.t) + ' (' + m0 + ' min)')); } var dt = new Date(Date.now() + d * 864e5); days.push('**' + (d === 0 ? L('اليوم', 'Today') : wd[dt.getDay()]) + '** · ' + items.join(L('، ثم ', ', then '))); }
      return { t: L('### خطة مراجعة لـ 5 أيام\nحسب هدفك (حوالي ' + n(perDay) + ' دقيقة يومياً) والمحاضرات المتبقية:\n', '### A 5-day study plan\nBased on your goal (about ' + perDay + ' min a day) and the lectures left:\n') + days.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') + L('\n\n**نصيحة:** بعد كل محاضرة حلّ أسئلتها مباشرة؛ المراجعة النشطة تثبّت المعلومة.', '\n\n**Tip:** answer each lecture’s questions right after it — active recall locks it in.'), src: [{ t: L('تقدّمي', 'My progress'), h: '#progress' }] };
    }
    if (!li) return { t: L('هذه معاينة للمساعد. فعّل كورساً أو افتح محاضرة، وسأشرح وألخّص وأختبرك اعتماداً على محتواها.', 'This is a preview of the assistant. Activate a course or open a lecture and I’ll explain, summarise and quiz you from its content.'), src: [] };
    var title = T(li.it.l.t), parts = chs.length ? chs.map(function (x) { return '- **' + T(x.t) + '** (' + H.clock(x.s) + ')'; }).join('\n') : (li.c.outcomes || []).slice(0, 4).map(function (o) { return '- ' + T(o); }).join('\n');
    if (chs.length) chs.slice(0, 3).forEach(function (x) { src.push({ t: H.clock(x.s) + ' · ' + T(x.t), h: '#lesson-' + li.c.id + '-' + li.it.key }); });
    if (mode === 'summary') return { t: L('### ملخص: ' + title + '\n' + parts + '\n\n**الفكرة الأساسية:** ' + T((li.c.outcomes || [['', '']])[0]) + '\n\nهل تريد أن أختبرك في هذه النقاط؟', '### Summary: ' + title + '\n' + parts + '\n\n**Core idea:** ' + T((li.c.outcomes || [['', '']])[0]) + '\n\nWant me to quiz you on these points?'), src: src };
    var q2 = String(text).trim();
    return { t: L('### شرح' + (q2 && q2.length < 80 ? ': ' + q2 : ': ' + title) + '\nسأشرحها خطوة بخطوة اعتماداً على المحاضرة ' + n(li.no) + ':\n' + parts + '\n\n**مثال للتثبيت:** طبّق كل نقطة على دواء واحد تعرفه، واكتب جملة لكل خطوة.\n\nفي النسخة الحية يصبح الشرح مفصّلاً من نص المحاضرة نفسها.', '### Explanation' + (q2 && q2.length < 80 ? ': ' + q2 : ': ' + title) + '\nStep by step, based on lecture ' + li.no + ':\n' + parts + '\n\n**To lock it in:** apply each point to one drug you know and write a line per step.\n\nIn the live app the explanation is built from the lecture’s own transcript.'), src: src };
  }

  /* ---------- sending & streaming ---------- */
  function newConv(cx) { var l = convs(), c = { id: 'c' + Date.now().toString(36), title: '', at: Date.now(), up: Date.now(), pin: false, ctx: cx || null, msgs: [] }; l.push(c); save(l); st.cur = c.id; H.lset('aiCur', st.cur); return c; }
  function send(text, mode) {
    text = String(text || '').trim(); if (!text || st.stream) return;
    if (used() >= LIM()) { H.haptic('err'); H.say('k-gold', 'info', '<b>' + L('وصلت لحد اليوم (' + n(LIM()) + ' رسالة).', 'You’ve reached today’s limit (' + LIM() + ' messages).') + '</b> ' + L('يتجدد غداً.', 'It resets tomorrow.')); orbState('alert', 900); return; }
    H.lset('aiUse', { day: H.today(), n: used() + 1 });
    if (!cur()) newConv(st.ctx);
    var cx = ctxOf(); mode = mode || st.mode;
    upd(function (c) { if (!c.title) c.title = text.slice(0, 48); if (!c.ctx && cx) c.ctx = cx; c.msgs.push({ w: 'me', t: text, at: Date.now() }); c.msgs.push({ w: 'ai', t: '', at: Date.now(), pending: true }); });
    H.haptic(); st.thinking = true; H.render(); scroll();
    var r = reply(text, mode, cx);
    st.stream = { full: r.t, shown: 0, r: r, timer: null };
    setTimeout(function () {
      st.thinking = false; if (!st.stream) return;
      st.stream.timer = setInterval(function () {
        var s0 = st.stream; if (!s0) return;
        s0.shown = Math.min(s0.full.length, s0.shown + 3 + Math.floor(Math.random() * 5));
        var el = document.getElementById('as-live'); if (el) el.innerHTML = md(s0.full.slice(0, s0.shown)) + '<span class="caret"></span>';
        if (s0.shown % 30 < 7) scroll(true);
        if (s0.shown >= s0.full.length) finish();
      }, 22);
      H.render(); scroll();
    }, 650 + Math.random() * 500);
  }
  function finish(stopped) {
    var s0 = st.stream; if (!s0) return; clearInterval(s0.timer); st.stream = null;
    upd(function (c) { var m = c.msgs[c.msgs.length - 1]; m.pending = false; m.t = stopped ? s0.full.slice(0, s0.shown) + L(' …(أُوقف)', ' …(stopped)') : s0.full; if (!stopped) { m.src = s0.r.src || []; if (s0.r.quiz) m.quiz = s0.r.quiz; } });
    H.haptic('ok'); H.render(); scroll(); orbState(null);
    var o = document.querySelector('.as-head .aio'); if (o && window.PH_REACT) PH_REACT(o, 'hop');
    if (st.voice && st.voice.on && !stopped) speak(s0.full);
    else if (!stopped && S.prefs && S.prefs.aiVoice && window.speechSynthesis) { orbState('speaking'); speak(s0.full); }
  }
  function scroll(soft) { var lg = document.getElementById('as-log'); if (lg) lg.scrollTo({ top: lg.scrollHeight, behavior: soft ? 'auto' : 'smooth' }); }
  function orbState(s, ms) { st.forced = s; document.querySelectorAll('.as [data-orb]').forEach(function (o) { o.dataset.state = s || stateNow(); }); if (ms) setTimeout(function () { st.forced = null; document.querySelectorAll('.as [data-orb]').forEach(function (o) { o.dataset.state = stateNow(); }); }, ms); }
  function stateNow() { if (st.forced) return st.forced; if (st.voice && st.voice.on) return st.voice.phase || 'listening'; if (st.listening) return 'listening'; if (st.thinking) return 'thinking'; if (st.stream) return 'speaking'; return st.sleepy ? 'sleepy' : 'idle'; }

  /* ---------- speech ---------- */
  function speak(t) {
    if (!window.speechSynthesis) { if (st.voice) { st.voice.phase = 'listening'; listen(); } return; }
    var clean = String(t).replace(/[#*]/g, '').replace(/\n+/g, '. ').slice(0, 600), u = new SpeechSynthesisUtterance(clean), ar = S.lang === 'ar';
    u.lang = ar ? 'ar-SA' : 'en-US'; u.rate = +(S.prefs && S.prefs.aiRate) || 1; var vs = speechSynthesis.getVoices().filter(function (v) { return v.lang && v.lang.indexOf(ar ? 'ar' : 'en') === 0; }); if (vs.length) u.voice = vs[0];
    if (st.voice) { st.voice.phase = 'speaking'; H.render(); }
    u.onend = function () { if (st.voice && st.voice.on) { st.voice.phase = 'listening'; H.render(); listen(); } else orbState(null); };
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
  var rec = null;
  function SR() { return window.SpeechRecognition || window.webkitSpeechRecognition; }
  function listen(dictate) {
    var R = SR();
    if (!R) { H.say('k-sky', 'info', L('التعرّف على الصوت غير مدعوم في هذا المتصفح. جرّب Chrome أو Safari الحديث.', 'Speech recognition isn’t supported in this browser. Try a recent Chrome or Safari.'), 4500); if (st.voice) { st.voice.err = true; H.render(); } return; }
    if (rec) { try { rec.stop(); } catch (e) { /* already stopped */ } return; }
    rec = new R(); rec.lang = S.lang === 'ar' ? 'ar-IQ' : 'en-US'; rec.interimResults = true; rec.continuous = false;
    st.listening = true; if (st.voice) st.voice.phase = 'listening'; H.render(); H.haptic();
    var said = '';
    rec.onresult = function (e) { said = ''; for (var i = 0; i < e.results.length; i++) said += e.results[i][0].transcript; var inp = document.getElementById('as-q'); if (dictate && inp) inp.value = said; var vt = document.getElementById('vo-you'); if (vt) vt.textContent = said; };
    rec.onend = function () { rec = null; st.listening = false; if (st.voice && st.voice.on) { if (said.trim()) { st.voice.you = said; st.voice.phase = 'thinking'; send(said, null); } else { st.voice.phase = 'idle'; H.render(); } } else { H.render(); if (dictate && said.trim()) { var inp = document.getElementById('as-q'); if (inp) { inp.value = said; inp.focus(); count(inp); } } } };
    rec.onerror = function (e) { rec = null; st.listening = false; if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) H.say('k-gold', 'lock', L('اسمح للمتصفح باستخدام المايك من إعدادات الموقع.', 'Allow the microphone for this site in your browser settings.'), 5000); H.render(); };
    try { rec.start(); } catch (x) { rec = null; st.listening = false; H.render(); }
    meter();
  }
  /* microphone level drives the orb (where the browser allows it) */
  function meter() {
    if (st.mic || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !(window.AudioContext || window.webkitAudioContext)) return;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (sm) {
      var AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), an = ac.createAnalyser(); an.fftSize = 256; ac.createMediaStreamSource(sm).connect(an);
      var buf = new Uint8Array(an.frequencyBinCount); st.mic = { sm: sm, ac: ac };
      (function loop() { if (!st.mic) return; an.getByteFrequencyData(buf); var sum = 0; for (var i = 0; i < buf.length; i++) sum += buf[i]; var lv = Math.min(1, sum / buf.length / 90); document.querySelectorAll('.as [data-orb]').forEach(function (o) { o.style.setProperty('--lv', (st.listening ? lv : 0).toFixed(2)); }); document.querySelectorAll('.vo-bars i').forEach(function (b, i) { b.style.setProperty('--h', Math.max(.12, Math.min(1, lv * (0.6 + ((i * 37) % 10) / 10)))); }); requestAnimationFrame(loop); })();
    }).catch(function () { /* level meter is optional */ });
  }
  function stopMic() { if (st.mic) { try { st.mic.sm.getTracks().forEach(function (t) { t.stop(); }); st.mic.ac.close(); } catch (e) { /* closed */ } st.mic = null; } if (rec) { try { rec.abort(); } catch (e) { /* stopped */ } rec = null; } st.listening = false; if (window.speechSynthesis) speechSynthesis.cancel(); }

  /* ---------- rendering ---------- */
  function ago(t) { return H.ago(t); }
  function histPanel() {
    var l = convs().filter(function (c) { return c.msgs.length; }).sort(function (a, b) { return (b.pin - a.pin) || b.up - a.up; }), q = st.q.trim().toLowerCase();
    if (q) l = l.filter(function (c) { return (c.title + ' ' + c.msgs.map(function (m) { return m.t; }).join(' ')).toLowerCase().indexOf(q) >= 0; });
    var day = 864e5, t0 = new Date(); t0.setHours(0, 0, 0, 0); t0 = t0.getTime();
    var groups = [[L('المثبّتة', 'Pinned'), l.filter(function (c) { return c.pin; })], [L('اليوم', 'Today'), l.filter(function (c) { return !c.pin && c.up >= t0; })], [L('أمس', 'Yesterday'), l.filter(function (c) { return !c.pin && c.up < t0 && c.up >= t0 - day; })], [L('أقدم', 'Older'), l.filter(function (c) { return !c.pin && c.up < t0 - day; })]];
    return '<aside class="as-side glass' + (st.hist ? ' open' : '') + '" data-key="as-side"><div class="as-sh"><b>' + ic('clock', 's') + L('سجل المحادثات', 'Chat history') + '</b><button type="button" class="gbtn sm" data-act="as-new">' + ic('plus', 's') + L('محادثة جديدة', 'New chat') + '</button></div>' +
      '<div class="fld sm">' + ic('search', 's') + '<input id="as-search" placeholder="' + L('ابحث في المحادثات…', 'Search chats…') + '" value="' + esc(st.q) + '" autocomplete="off"></div>' +
      '<div class="as-list">' + (l.length ? groups.filter(function (g) { return g[1].length; }).map(function (g) {
        return '<p class="as-g xs muted">' + g[0] + '</p>' + g[1].map(function (c) {
          var on = c.id === st.cur, del = st.del === c.id;
          return '<div class="as-c' + (on ? ' on' : '') + (del ? ' del' : '') + '">' + (del ? '<span class="grow small">' + L('حذف هذه المحادثة؟', 'Delete this chat?') + '</span><button type="button" class="btn sm" data-act="as-delno">' + L('لا', 'No') + '</button><button type="button" class="btn sm danger" data-act="as-delyes" data-v="' + c.id + '">' + ic('trash', 's') + L('حذف', 'Delete') + '</button>'
            : '<button type="button" class="as-open" data-act="as-open" data-v="' + c.id + '">' + (c.pin ? ic('bookmark', 's pin') : ic('msg', 's')) + '<span class="grow"><b>' + esc(c.title || L('محادثة جديدة', 'New chat')) + '</b><span class="xs muted">' + n(c.msgs.filter(function (m) { return m.w === 'me'; }).length) + ' ' + L('رسالة', 'msgs') + ' · ' + ago(c.up) + '</span></span></button><button type="button" class="ibtn xs" data-act="as-pin" data-v="' + c.id + '" aria-pressed="' + !!c.pin + '" aria-label="' + (c.pin ? L('إلغاء التثبيت', 'Unpin') : L('تثبيت', 'Pin')) + '">' + ic('bookmark', 's') + '</button><button type="button" class="ibtn xs" data-act="as-del" data-v="' + c.id + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button>') + '</div>';
        }).join('');
      }).join('') : '<p class="small muted as-none">' + (q ? L('لا نتائج.', 'No results.') : L('لا محادثات بعد. ابدأ أول محادثة!', 'No chats yet. Start your first one!')) + '</p>') + '</div></aside>';
  }
  function infoPanel() {
    if (!st.info) return '';
    return '<section class="as-info reveal" data-key="as-info"><div class="as-steps">' + [[ic('book', 's'), L('اختر الوضع', 'Pick a mode'), L('شرح، تلخيص، اختبار، أو خطة.', 'Explain, summarise, quiz or plan.')], [ic('msg', 's'), L('اسأل', 'Ask'), L('اكتب أو تكلّم بالعربي أو الإنجليزي.', 'Type or speak, Arabic or English.')], [ic('link', 's'), L('راجع المصدر', 'Check the source'), L('كل رد يشير لمحاضرته ودقيقتها.', 'Each reply points to its lecture and minute.')], [ic('quiz', 's'), L('ثبّت المعلومة', 'Lock it in'), L('اختبر نفسك بعد كل شرح.', 'Quiz yourself after each explanation.')]].map(function (x, i) { return '<div class="as-step"><span class="as-sn num">' + n(i + 1) + '</span>' + x[0] + '<b>' + x[1] + '</b><span class="xs muted">' + x[2] + '</span></div>'; }).join('') + '</div>' +
      '<div class="as-rules"><div><b class="small">' + ic('warn', 's') + L('تنبيهات', 'Heads-up') + '</b><ul class="xs"><li>' + L('للتعلّم فقط، وليس استشارة طبية أو علاجية.', 'For learning only — not medical or treatment advice.') + '</li><li>' + L('قد يخطئ؛ راجع أستاذك والمصدر دائماً.', 'It can be wrong; always check the source and your instructor.') + '</li><li>' + L('لا تكتب بيانات شخصية أو معلومات مرضى.', 'Don’t share personal data or patient information.') + '</li></ul></div>' +
      '<div><b class="small">' + ic('review', 's') + L('الشروط', 'Terms') + '</b><ul class="xs"><li>' + L('حد يومي ' + n(LIM()) + ' رسالة في المعاينة.', 'A daily limit of ' + LIM() + ' messages in the preview.') + '</li><li>' + L('المحادثات تُحفظ على جهازك ويمكنك حذفها متى شئت.', 'Chats are stored on your device; delete them any time.') + '</li><li>' + L('الصوت يُستخدم فقط أثناء ضغطك على المايك.', 'The microphone is used only while you’re talking to it.') + '</li></ul></div></div></section>';
  }
  function suggestions(cx) {
    var li = lecInfo(cx), out = [];
    if (li) { out.push(['summary', L('لخّص المحاضرة ' + n(li.no) + ': ' + T(li.it.l.t), 'Summarise lecture ' + li.no + ': ' + T(li.it.l.t))]); out.push(['quiz', L('اختبرني في المحاضرة ' + n(li.no), 'Quiz me on lecture ' + li.no)]); out.push(['explain', L('اشرح لي ' + T((li.it.l.ch && li.it.l.ch[1] && li.it.l.ch[1].t) || li.it.l.t), 'Explain ' + T((li.it.l.ch && li.it.l.ch[1] && li.it.l.ch[1].t) || li.it.l.t))]); }
    out.push(['plan', L('ضع لي خطة مراجعة لهذا الأسبوع', 'Make me a study plan for this week')]);
    return out;
  }
  function hero(cx) {
    var li = lecInfo(cx);
    return '<div class="as-hero" data-key="as-hero"><div class="as-stage">' + H.orb(stateNow(), 'big', 'as-big') + '</div><h2>' + L('أهلاً ' + esc(H.firstName()) + '، أنا مساعد فارموسيا', 'Hi ' + esc(H.firstName()) + ', I’m the Pharmosia assistant') + '</h2><p class="small muted">' + L('أشرح وألخّص وأختبرك من محاضراتك نفسها — اكتب، أو تكلّم، أو اختر من الأسفل.', 'I explain, summarise and quiz you from your own lectures — type, talk, or pick below.') + '</p>' +
      (li ? '<span class="as-ctx">' + ic('play', 's') + L('أعمل الآن على: المحاضرة ' + n(li.no) + ' · ', 'Working on: lecture ' + li.no + ' · ') + esc(T(li.it.l.t)) + '</span>' : '') +
      '<div class="as-caps">' + MODES.map(function (m) { var on = st.mode === m[0]; return '<button type="button" class="as-cap' + (on ? ' on' : '') + '" data-act="as-mode" data-v="' + m[0] + '" aria-pressed="' + on + '"><span class="cap-ic">' + ic(m[1]) + '</span><b>' + tx(m[2]) + '</b><span class="xs muted">' + tx(m[3]) + '</span></button>'; }).join('') + '</div>' +
      '<div class="as-sug">' + suggestions(cx).map(function (s0, i) { return '<button type="button" class="as-chip" data-act="as-sug" data-v="' + i + '">' + ic(MODES.find(function (m) { return m[0] === s0[0]; })[1], 's') + esc(s0[1]) + '</button>'; }).join('') + '</div></div>';
  }
  function quizCard(m, k) {
    var q = m.quiz, ans = q.picked;
    return '<div class="as-quiz"><p class="aq-q">' + (q.desc ? '<span class="xs muted d-block">' + esc(q.desc) + '</span>' : '') + esc(q.q) + '</p><div class="lq-opts">' + q.o.map(function (o, j) {
      var isA = q.a.indexOf(j) >= 0, cls = ans === undefined ? '' : isA ? ' right' : ans === j ? ' wrong' : ' dim';
      return '<button type="button" class="lq-o' + cls + '" data-act="as-ans" data-v="' + k + '|' + j + '"' + (ans !== undefined ? ' disabled' : '') + '><span class="lq-l">' + L('أبجدهو', 'ABCDE').charAt(j) + '</span><span class="grow">' + esc(o) + '</span>' + (ans !== undefined && isA ? ic('checkc', 's') : ans === j ? ic('xc', 's') : '') + '</button>';
    }).join('') + '</div>' + (ans !== undefined && q.why ? '<div class="lq-why"><span class="ld-k">' + ic('sparkle', 's') + L('توضيح', 'Explanation') + '</span><p>' + esc(q.why) + '</p></div><button type="button" class="btn sm" data-act="as-more">' + ic('quiz', 's') + L('سؤال آخر', 'Another question') + '</button>' : '') + '</div>';
  }
  function msgHtml(m, k, last) {
    if (m.w === 'me') return '<div class="as-m mine" data-key="am' + k + '"><div class="as-b">' + esc(m.t).replace(/\n/g, '<br>') + '</div></div>';
    var live = last && (st.stream || st.thinking) && m.pending;
    var body = live ? (st.thinking ? '<div class="as-skel"><i></i><i></i><i class="s"></i></div><span class="xs muted as-think">' + L('يفكّر في سؤالك…', 'Thinking about your question…') + '</span>' : '<div id="as-live">' + md(st.stream.full.slice(0, st.stream.shown)) + '<span class="caret"></span></div>') : md(m.t);
    var src = !live && m.src && m.src.length ? '<div class="as-src">' + m.src.map(function (s0) { return '<a class="as-s" href="' + esc(s0.h) + '">' + ic('link', 's') + esc(s0.t) + '</a>'; }).join('') + '</div>' : '';
    var acts = !live ? '<div class="as-acts fixed"><button type="button" class="ibtn xs" data-act="as-copy" data-v="' + k + '" aria-label="' + L('نسخ', 'Copy') + '">' + ic('copy', 's') + '</button><button type="button" class="ibtn xs" data-act="as-say" data-v="' + k + '" aria-label="' + L('استمع', 'Listen') + '">' + ic('volume', 's') + '</button>' + (last ? '<button type="button" class="ibtn xs" data-act="as-retry" aria-label="' + L('أعد الإجابة', 'Regenerate') + '">' + ic('refresh', 's') + '</button>' : '') + '<span class="grow"></span><button type="button" class="ibtn xs' + (m.fb === 1 ? ' on' : '') + '" data-act="as-fb" data-v="' + k + '|1" aria-label="' + L('مفيد', 'Helpful') + '">👍</button><button type="button" class="ibtn xs' + (m.fb === -1 ? ' on' : '') + '" data-act="as-fb" data-v="' + k + '|-1" aria-label="' + L('غير مفيد', 'Not helpful') + '">👎</button></div>' : '';
    return '<div class="as-m bot' + (live ? ' live' : '') + '" data-key="am' + k + '">' + H.orb(live ? (st.thinking ? 'thinking' : 'speaking') : 'idle', 'av', 'amo' + k) + '<div class="as-b">' + body + (m.quiz && !live ? quizCard(m, k) : '') + src + acts + '</div></div>';
  }
  function voicePanel() {
    var v = st.voice, ph = v.phase || 'idle', c0 = cur(), lastAi = c0 ? c0.msgs.filter(function (m) { return m.w === 'ai' && !m.pending; }).slice(-1)[0] : null;
    var lbl = { listening: L('أستمع إليك… تكلّم الآن', 'Listening… go ahead'), thinking: L('أفكّر…', 'Thinking…'), speaking: L('أتكلّم… اضغط لمقاطعتي', 'Speaking… tap to interrupt'), idle: L('اضغط المايك وتكلّم', 'Tap the mic and talk') }[ph];
    return '<section class="as-voice" data-key="as-voice"><div class="vo-stage">' + H.orb(stateNow(), 'big xl', 'vo-orb') + '<div class="vo-bars" aria-hidden="true">' + '<i></i>'.repeat(13) + '</div></div><p class="vo-ph">' + lbl + '</p>' +
      (v.err ? '<p class="small vo-err">' + ic('warn', 's') + L('المحادثة الصوتية تحتاج متصفحاً يدعم التعرّف على الصوت (Chrome أو Safari الحديث).', 'Voice chat needs a browser with speech recognition (recent Chrome or Safari).') + '</p>' : '') +
      '<div class="vo-lines"><p class="vo-you"><span class="xs muted">' + L('أنت', 'You') + '</span><span id="vo-you">' + esc(v.you || '…') + '</span></p>' + (lastAi ? '<p class="vo-ai"><span class="xs muted">' + L('المساعد', 'Assistant') + '</span>' + esc(String(lastAi.t).replace(/[#*]/g, '').slice(0, 220)) + (lastAi.t.length > 220 ? '…' : '') + '</p>' : '') + '</div>' +
      '<div class="vo-ctrl fixed"><button type="button" class="vo-b" data-act="as-vmic" aria-label="' + L('المايك', 'Microphone') + '" aria-pressed="' + (ph === 'listening') + '">' + ic(ph === 'listening' ? 'hold' : 'mic', 'l') + '</button><button type="button" class="vo-b end" data-act="as-voff" aria-label="' + L('إنهاء المحادثة الصوتية', 'End voice chat') + '">' + ic('x', 'l') + '</button></div><p class="xs muted center">' + L('الردود تُكتب أيضاً في المحادثة لترجع لها لاحقاً.', 'Replies are also saved in the chat for later.') + '</p></section>';
  }
  function page() {
    var c0 = cur(), msgs = c0 ? c0.msgs : [], cx = ctxOf(), li = lecInfo(cx), u = used(), sNow = stateNow();
    var head = '<div class="as-head fixed">' + H.orb(sNow, 'hd', 'as-head-orb') + '<div class="grow"><b>' + L('مساعد فارموسيا', 'Pharmosia assistant') + '</b><span class="xs as-st">' + ({ listening: L('يستمع…', 'Listening…'), thinking: L('يفكّر…', 'Thinking…'), speaking: L('يكتب الرد…', 'Replying…'), sleepy: L('نائم… المسني لأستيقظ', 'Napping… tap me'), idle: L('متصل · جاهز لمساعدتك', 'Online · ready to help') }[sNow] || '') + '</span></div>' +
      '<span class="as-use" title="' + L('رسائل اليوم', 'Messages today') + '"><span class="mring"><i class="' + H.w5(u / LIM() * 100) + '"></i></span><span class="xs num">' + n(u) + '/' + n(LIM()) + '</span></span>' +
      '<button type="button" class="ibtn sm as-hbtn" data-act="as-hist" aria-expanded="' + st.hist + '" aria-label="' + L('السجل', 'History') + '">' + ic('clock', 's') + '</button><button type="button" class="ibtn sm" data-act="as-new" aria-label="' + L('محادثة جديدة', 'New chat') + '">' + ic('plus', 's') + '</button><button type="button" class="ibtn sm' + (st.voice ? ' on' : '') + '" data-act="as-von" aria-label="' + L('محادثة صوتية', 'Voice chat') + '">' + ic('wave', 's') + '</button><button type="button" class="ibtn sm' + (st.info ? ' on' : '') + '" data-act="as-info" aria-expanded="' + st.info + '" aria-label="' + L('تعليمات وشروط', 'How it works & terms') + '">' + ic('info', 's') + '</button></div>';
    var body;
    if (st.voice) body = voicePanel();
    else body = '<div class="as-log" id="as-log" aria-live="polite">' + (msgs.length ? (li ? '<div class="as-ctxbar"><span class="as-ctx sm">' + ic('play', 's') + L('السياق: المحاضرة ' + n(li.no) + ' · ', 'Context: lecture ' + li.no + ' · ') + esc(T(li.it.l.t)) + '</span></div>' : '') + msgs.map(function (m, k) { return msgHtml(m, k, k === msgs.length - 1); }).join('') : hero(cx)) + '</div>' +
      '<div class="as-compose"><div class="as-modes fixed">' + MODES.map(function (m) { var on = st.mode === m[0]; return '<button type="button" class="chip sm" data-act="as-mode" data-v="' + m[0] + '" aria-pressed="' + on + '">' + ic(m[1], 's') + tx(m[2]) + '</button>'; }).join('') + '</div>' +
      '<div class="as-box fixed"><button type="button" class="as-mic' + (st.listening ? ' on' : '') + '" data-act="as-mic" aria-pressed="' + !!st.listening + '" aria-label="' + L('إملاء صوتي', 'Dictate') + '">' + ic('mic') + '</button><textarea id="as-q" rows="1" maxlength="' + MAXC + '" placeholder="' + tx({ explain: ['اطلب شرح أي مفهوم من محاضراتك…', 'Ask me to explain anything from your lectures…'], summary: ['ماذا تريد أن ألخّص؟', 'What should I summarise?'], quiz: ['في أي موضوع أختبرك؟', 'What should I quiz you on?'], plan: ['متى امتحانك؟ وكم وقتك يومياً؟', 'When is your exam? How much time daily?'] }[st.mode]) + '" enterkeyhint="send"></textarea><span class="as-cnt xs num" id="as-cnt">0/' + MAXC + '</span>' +
      (st.stream || st.thinking ? '<button type="button" class="as-send stop" data-act="as-stop" aria-label="' + L('إيقاف', 'Stop') + '">' + ic('hold') + '</button>' : '<button type="button" class="as-send" data-act="as-send" aria-label="' + L('إرسال', 'Send') + '">' + ic('send') + '</button>') + '</div>' +
      '<p class="as-foot xs muted">' + ic('info', 's') + ' ' + L('للتعلّم فقط، وليس استشارة طبية. قد يخطئ — راجع المصدر وأستاذك.', 'For learning only, not medical advice. It can be wrong — check the source and your instructor.') + '</p></div>';
    return '<div class="as fixed' + (st.hist ? ' hist' : '') + '" data-key="as">' + histPanel() + '<section class="as-main glass" data-key="as-main">' + head + infoPanel() + body + '</section></div>';
  }
  function count(t) { var c = document.getElementById('as-cnt'); if (c) { c.textContent = t.value.length + '/' + MAXC; c.classList.toggle('near', t.value.length > MAXC * 0.85); } t.style.setProperty('--rows', Math.min(6, Math.max(1, t.value.split('\n').length))); t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight) + 'px'; var hd = document.querySelector('.as-head .aio'); if (hd && !st.stream) { hd.style.setProperty('--ey', '.8'); hd.style.setProperty('--ex', '0'); } }

  /* idle → sleepy after a while; any interaction wakes the orb */
  function wake() { if (st.sleepy) { st.sleepy = false; document.querySelectorAll('.as [data-orb]').forEach(function (o) { o.dataset.state = stateNow(); if (window.PH_REACT) PH_REACT(o, 'hop'); }); } clearTimeout(st.idleT); st.idleT = setTimeout(function () { if (S.route.name === 'assistant' && !st.stream && !st.voice) { st.sleepy = true; document.querySelectorAll('.as [data-orb]').forEach(function (o) { o.dataset.state = stateNow(); }); } }, 45000); }
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (S.route.name === 'assistant') wake(); }, { passive: true }); });

  function click(a, v, b) {
    switch (a) {
      case 'as-mode': st.mode = v; S.aimode = v; H.haptic(); H.render(); var qq = document.getElementById('as-q'); if (qq && !st.voice) qq.focus(); return true;
      case 'as-sug': var sg = suggestions(ctxOf())[+v]; if (sg) { st.mode = sg[0]; send(sg[1], sg[0]); } return true;
      case 'as-send': var inp = document.getElementById('as-q'); if (inp && inp.value.trim()) { var tv = inp.value; inp.value = ''; count(inp); send(tv); } else { H.haptic('err'); orbState('surprised', 700); } return true;
      case 'as-stop': if (st.thinking) { st.thinking = false; st.stream && clearInterval(st.stream.timer); } finish(true); return true;
      case 'as-new': stopMic(); st.voice = null; if (st.stream) finish(true); var c1 = cur(); if (c1 && !c1.msgs.length) { H.haptic(); return true; } newConv(null); st.ctx = null; st.hist = false; H.haptic('ok'); H.render(); var o1 = document.querySelector('[data-key=as-big]'); if (o1 && window.PH_REACT) PH_REACT(o1, 'cheer'); return true;
      case 'as-open': if (st.stream) finish(true); st.cur = v; H.lset('aiCur', v); st.hist = false; st.del = null; st.ctx = null; H.haptic(); H.render(); scroll(); return true;
      case 'as-pin': var l1 = convs(), c2 = l1.find(function (x) { return x.id === v; }); if (c2) { c2.pin = !c2.pin; save(l1); H.say(c2.pin ? 'k-gold' : 'k-sky', 'bookmark', c2.pin ? L('ثُبّتت المحادثة في أعلى السجل.', 'Chat pinned to the top.') : L('أُلغي التثبيت.', 'Unpinned.'), 2400); } H.haptic(); H.render(); return true;
      case 'as-del': st.del = v; H.haptic(); H.render(); return true;
      case 'as-delno': st.del = null; H.haptic(); H.render(); return true;
      case 'as-delyes': save(convs().filter(function (x) { return x.id !== v; })); if (st.cur === v) { st.cur = null; H.lset('aiCur', null); } st.del = null; H.haptic(); H.say('k-sky', 'trash', L('حُذفت المحادثة.', 'Chat deleted.'), 2400); H.render(); return true;
      case 'as-hist': st.hist = !st.hist; H.haptic(); H.render(); return true;
      case 'as-info': st.info = !st.info; H.haptic(); H.render(); return true;
      case 'as-mic': if (st.listening) { stopMic(); H.render(); } else listen(true); return true;
      case 'as-von': if (st.voice) { stopMic(); st.voice = null; H.render(); return true; } st.voice = { on: true, phase: 'idle' }; st.info = false; H.haptic('ok'); H.render(); setTimeout(function () { if (st.voice) listen(false); }, 400); return true;
      case 'as-voff': stopMic(); st.voice = null; H.haptic(); H.render(); scroll(); return true;
      case 'as-vmic': if (!st.voice) return true; if (st.voice.phase === 'speaking' && window.speechSynthesis) { speechSynthesis.cancel(); st.voice.phase = 'idle'; } if (st.listening) { stopMic(); st.voice.phase = 'idle'; H.render(); } else listen(false); return true;
      case 'as-copy': var m1 = cur().msgs[+v]; try { navigator.clipboard.writeText(String(m1.t).replace(/[#*]/g, '')); H.say('k-green', 'copy', L('نُسخ الرد.', 'Reply copied.'), 2000); } catch (e) { /* clipboard unavailable */ } H.haptic(); return true;
      case 'as-say': if (window.speechSynthesis && speechSynthesis.speaking) { speechSynthesis.cancel(); orbState(null); return true; } orbState('speaking'); speak(cur().msgs[+v].t); return true;
      case 'as-retry': var c3 = cur(); if (!c3) return true; var lastMe = c3.msgs.filter(function (m) { return m.w === 'me'; }).slice(-1)[0]; upd(function (c) { c.msgs.pop(); c.msgs.pop(); }); H.lset('aiUse', { day: H.today(), n: Math.max(0, used() - 1) }); if (lastMe) send(lastMe.t); return true;
      case 'as-fb': var p = v.split('|'); upd(function (c) { var m = c.msgs[+p[0]]; m.fb = m.fb === +p[1] ? 0 : +p[1]; }); H.haptic(); H.say(+p[1] > 0 ? 'k-green' : 'k-sky', 'sparkle', +p[1] > 0 ? L('شكراً! سأستمر بهذا الأسلوب.', 'Thanks! I’ll keep this style.') : L('شكراً لملاحظتك؛ تساعدنا على تحسين الردود.', 'Thanks — this helps improve replies.'), 2400); if (+p[1] > 0) { var o2 = document.querySelector('.as-head .aio'); if (o2 && window.PH_REACT) PH_REACT(o2, 'love'); } H.render(); return true;
      case 'as-ans': var pr = v.split('|').map(Number), ok = null; upd(function (c) { var q = c.msgs[pr[0]].quiz; if (q.picked !== undefined) return; q.picked = pr[1]; ok = q.a.indexOf(pr[1]) >= 0 && q.a.length === 1; }); H.haptic(ok ? 'ok' : 'err'); H.render(); var o3 = document.querySelector('.as-head .aio'); if (o3 && window.PH_REACT) PH_REACT(o3, ok ? 'cheer' : 'shy'); H.say(ok ? 'k-green' : 'k-red', ok ? 'checkc' : 'xc', ok ? '<b>' + L('صحيح! 🎯', 'Correct! 🎯') + '</b>' : '<b>' + L('ليست صحيحة.', 'Not quite.') + '</b> ' + L('اقرأ التوضيح.', 'Read the explanation.'), 2600); return true;
      case 'as-more': st.mode = 'quiz'; send(L('سؤال آخر من نفس المحاضرة', 'Another question from the same lecture'), 'quiz'); return true;
    }
    return false;
  }
  function input(t) { if (t.id === 'as-q') { count(t); return true; } if (t.id === 'as-search') { st.q = t.value; var pos = t.selectionStart; H.render(); var s2 = document.getElementById('as-search'); if (s2) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } return true; } return false; }
  function keydown(e) { if (e.target && e.target.id === 'as-q' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); click('as-send'); return true; } return false; }
  /* open from a lecture: set the context and ask straight away */
  function fromLesson(cid, key, mode) { stopMic(); st.voice = null; newConv({ cid: cid, key: key }); st.ctx = { cid: cid, key: key }; st.mode = mode === 'sum' ? 'summary' : mode === 'quiz' ? 'quiz' : 'explain'; var li = lecInfo(st.ctx); setTimeout(function () { send(st.mode === 'summary' ? L('لخّص المحاضرة ' + n(li.no) + ': ' + T(li.it.l.t), 'Summarise lecture ' + li.no + ': ' + T(li.it.l.t)) : st.mode === 'quiz' ? L('اختبرني في المحاضرة ' + n(li.no), 'Quiz me on lecture ' + li.no) : L('اشرح لي المحاضرة ' + n(li.no) + ': ' + T(li.it.l.t), 'Explain lecture ' + li.no + ': ' + T(li.it.l.t)), st.mode); }, 250); }
  function leave() { stopMic(); if (st.voice) st.voice = null; }
  return { page: page, click: click, input: input, keydown: keydown, fromLesson: fromLesson, leave: leave, state: stateNow };
};

/* Pharmosia — AI study assistant (Stage 8).
   Conversations with history (pin, delete, search), streamed replies, interactive quiz cards,
   sources linked to lectures, voice input and a hands-free voice mode.
   Preview: replies are produced locally from course data. Live (I6b): replies stream from the server's model
   (PH_ALIVE), with images/PDFs/text files attached, rich replies (tables, code, quiz cards the model writes)
   and the lecture as context; if no model is connected the local replies stay, labelled as local mode.
   Storage: ph.aiConvs = [{ id, title, at, up, pin, ctx:{cid,key}|null, msgs:[{ w:'me'|'ai', t, at, src?, quiz?, fb? }] }] */
'use strict';
window.PH_ASSIST = function (H) {
  var S = H.S, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, user = H.user;
  var AL = window.PH_ALIVE, LIVE = !!(user && user.live && AL);
  function srv() { return LIVE ? AL.cached() : null; }
  function LV() { var s0 = srv(); return !!(s0 && s0.available); }
  function unlim() { var s0 = srv(); return LV() && !!s0.unlimited; }
  var MAXC = 4000; function LIM() { if (LV()) return srv().limit || 20; var lv = window.PH_LENG_STATE && PH_LENG_STATE.plat; if (lv && lv.ai_daily_limit > 0) return lv.ai_daily_limit; var P = window.PH_PLATFORM && PH_PLATFORM.get(); return P && P.aiLimit > 0 ? P.aiLimit : 20; }
  var MODES = [
    ['explain', 'book', ['اشرح', 'Explain'], ['شرح مبسّط بخطوات وأمثلة', 'Clear steps and examples']],
    ['summary', 'text', ['لخّص', 'Summarise'], ['أهم النقاط في دقيقة', 'Key points in a minute']],
    ['quiz', 'quiz', ['اختبرني', 'Quiz me'], ['أسئلة تفاعلية من محاضراتك', 'Interactive questions from your lectures']],
    ['plan', 'cal', ['خطة مراجعة', 'Study plan'], ['جدول أيام حسب وقتك وتقدّمك', 'A day-by-day plan for your time']]
  ];
  var st = { att: [], tray: false, drag: false, asked: false, cur: H.lget('aiCur', null), hist: false, q: '', del: null, info: false, stream: null, voice: null, mode: S.aimode || 'explain', ctx: null, idleT: null };

  /* ---------- store ---------- */
  function convs() { return H.lget('aiConvs', null) || migrate(); }
  function save(list) { H.lset('aiConvs', list.slice(-60)); }
  function migrate() { var old = (S.chat || []).filter(function (m) { return m.t; }), list = []; if (old.length) list.push({ id: 'c' + Date.now().toString(36), title: old[0].t.slice(0, 40), at: Date.now(), up: Date.now(), pin: false, ctx: null, msgs: old.map(function (m) { return { w: m.who === 'mine' ? 'me' : 'ai', t: m.t, at: Date.now() }; }) }); save(list); return list; }
  function cur() { var l = convs(); return l.find(function (c) { return c.id === st.cur; }) || null; }
  function upd(fn) { var l = convs(), c = l.find(function (x) { return x.id === st.cur; }); if (!c) return; fn(c); c.up = Date.now(); save(l); }
  function used() { if (LV()) return srv().used || 0; var d = H.lget('aiUse', {}); return d.day === H.today() ? d.n : 0; }
  window.PH_ASSIST_STATS = function () { return { convs: convs().filter(function (c) { return c.msgs.length; }).length, used: used(), limit: LIM() }; };
  window.PH_ASSIST_RESET = function () { st.cur = null; st.hist = false; st.del = null; };

  /* ---------- markdown subset: headings, **bold**, *italic*, `code`, ```blocks```, tables, lists, > notes, page links ---------- */
  function inl(x) {   // x is already escaped
    return x.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,:;!?،]|$)/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\((#[a-z][a-z0-9-]*)\)/g, '<a class="as-lk" href="$2">$1</a>');
  }
  function cells(r) { return r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); }); }
  function md(t) {
    var lines = String(t).split('\n'), out = [], list = null, i = 0, m;
    function close() { if (list) { out.push('</' + list + '>'); list = null; } }
    while (i < lines.length) {
      var ln = lines[i];
      if ((m = ln.match(/^\s*```\s*([\w-]*)\s*$/))) {
        close(); var lang = m[1], buf = []; i++;
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) { buf.push(lines[i]); i++; }
        var shut = i < lines.length; i++;
        if (lang === 'quiz') { if (!shut) out.push('<p class="as-qwait">' + ic('quiz', 's') + L('يجهّز لك سؤالاً…', 'Preparing a question…') + '</p>'); continue; }
        out.push('<pre class="as-code ltr"' + (lang ? ' data-lang="' + esc(lang) + '"' : '') + '><code>' + esc(buf.join('\n')) + '</code></pre>'); continue;
      }
      if (/^\s*\|.*\|\s*$/.test(ln) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        close(); var hd = cells(ln), rows = []; i += 2;
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
        out.push('<div class="as-tbl"><table dir="' + (/[\u0600-\u06FF]/.test(ln) ? 'rtl' : 'ltr') + '"><thead><tr>' + hd.map(function (c) { return '<th dir="auto">' + inl(esc(c)) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td dir="auto">' + inl(esc(c)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'); continue;
      }
      var x = esc(ln); i++;
      if ((m = x.match(/^\s*[-•*]\s+(.*)/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push('<li dir="auto">' + inl(m[1]) + '</li>'); continue; }
      if ((m = x.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push('<li dir="auto">' + inl(m[1]) + '</li>'); continue; }
      close();
      if ((m = x.match(/^#{1,4}\s+(.*)/))) out.push('<h4 dir="auto">' + inl(m[1]) + '</h4>');
      else if ((m = x.match(/^&gt;\s?(.*)/))) out.push('<blockquote dir="auto">' + inl(m[1]) + '</blockquote>');
      else if (/^\s*(-{3,}|\*{3,})\s*$/.test(ln)) out.push('<hr>');
      else if (x.trim()) out.push('<p dir="auto">' + inl(x) + '</p>');
    }
    close(); return out.join('');
  }
  /* a quiz card the model wrote as ```quiz {json}``` */
  function takeQuiz(t) {
    var m = String(t).match(/```quiz\s*\n([\s\S]*?)\n\s*```/); if (!m) return null;
    try {
      var j = JSON.parse(m[1]);
      if (typeof j.q !== 'string' || !Array.isArray(j.o) || j.o.length < 2 || j.o.length > 8 || !Array.isArray(j.a) || !j.a.length || !j.a.every(function (k) { return Number.isInteger(k) && k >= 0 && k < j.o.length; })) return null;
      return { quiz: { id: 'g' + Date.now().toString(36), k: j.a.length > 1 ? 'multi' : 'mcq', q: String(j.q).slice(0, 600), o: j.o.map(function (o) { return String(o).slice(0, 300); }), a: j.a, why: String(j.why || '').slice(0, 1500) }, text: String(t).replace(m[0], '').trim() };
    } catch (e) { return null; }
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
  function newConv(cx) { st.qid = null; var l = convs(), c = { id: 'c' + Date.now().toString(36), title: '', at: Date.now(), up: Date.now(), pin: false, ctx: cx || null, msgs: [] }; l.push(c); save(l); st.cur = c.id; H.lset('aiCur', st.cur); return c; }
  function send(text, mode) {
    text = String(text || '').trim(); var atts = st.att.slice();
    if ((!text && !atts.length) || st.stream || st.thinking) return;
    if (!text) text = atts.some(function (a) { return a.kind === 'image'; }) ? L('اشرح لي هذه الصورة', 'Explain this image') : L('اشرح لي هذا الملف', 'Explain this file');
    if (LV() && navigator.onLine === false) { H.haptic('err'); H.say('k-gold', 'wifioff', L('لا يوجد اتصال بالإنترنت. سأكون جاهزاً عندما يعود الاتصال.', 'You’re offline. I’ll be ready when the connection is back.'), 4000); return; }
    if (!unlim() && used() >= LIM()) { H.haptic('err'); H.say('k-gold', 'info', '<b>' + L('وصلت لحد اليوم (' + n(LIM()) + ' رسالة).', 'You’ve reached today’s limit (' + LIM() + ' messages).') + '</b> ' + L('يتجدد غداً.', 'It resets tomorrow.')); orbState('alert', 900); return; }
    if (!LV()) H.lset('aiUse', { day: H.today(), n: used() + 1 });
    if (!cur()) newConv(st.ctx);
    var cx = ctxOf(); mode = mode || st.mode;
    upd(function (c) { if (!c.title) c.title = text.slice(0, 48); if (!c.ctx && cx) c.ctx = cx; c.msgs.push({ w: 'me', t: text, at: Date.now(), att: atts.length ? atts.map(function (a) { return { k: a.kind, n: a.name, th: a.thumb || null }; }) : undefined }); c.msgs.push({ w: 'ai', t: '', at: Date.now(), pending: true }); });
    st.att = []; st.tray = false;
    H.haptic(); st.thinking = true; H.render(); scroll();
    if (LV()) return liveSend(mode, cx, atts);
    var r = atts.length ? { t: L('### قراءة الملفات والصور\nتعمل عندما يكون المساعد متصلاً بنموذج على الخادم. في هذا الوضع المحلي أستطيع الشرح والتلخيص والاختبار من محاضراتك فقط.', '### Reading files and images\nThis works when the assistant is connected to a model on the server. In local mode I can explain, summarise and quiz from your lectures only.'), src: [] } : reply(text, mode, cx);
    st.stream = { full: r.t, shown: 0, r: r, timer: null };
    setTimeout(function () { st.thinking = false; if (!st.stream) return; reveal(); H.render(); scroll(); }, 650 + Math.random() * 500);
  }
  /* type the reply out; with a live stream the text keeps growing until the server says done */
  function reveal() {
    // frame-paced reveal: advances on word boundaries, speeds up when text is waiting, follows the bottom only
    // while the reader is already there (scrolling up to read is never interrupted)
    var s0 = st.stream; if (!s0 || s0.timer) return;
    var last = 0;
    function step(t) {
      var s1 = st.stream; if (!s1) return;
      s1.timer = requestAnimationFrame(step);
      if (t - last < 30) return; last = t;
      var left = s1.full.length - s1.shown;
      if (left > 0) {
        var to = Math.min(s1.full.length, s1.shown + Math.max(4, Math.ceil(left / 10)));
        var sp = s1.full.slice(to).search(/[\s\n]/); if (sp > -1 && sp < 14) to += sp;
        s1.shown = Math.min(s1.full.length, to);
        var el = document.getElementById('as-live'), stick = atBottom();
        if (el) el.innerHTML = md(s1.full.slice(0, s1.shown)) + '<span class="caret"></span>';
        if (stick) scroll(true); else downBtn(true);
      }
      if (!s1.open && s1.shown >= s1.full.length) { cancelAnimationFrame(s1.timer); finish(); }
    }
    s0.timer = requestAnimationFrame(step);
  }
  function atBottom() { var lg = document.getElementById('as-log'); return !lg || lg.scrollHeight - lg.scrollTop - lg.clientHeight < 90; }
  function downBtn(on) { var b = document.getElementById('as-down'); if (b) b.classList.toggle('show', !!on); }
  document.addEventListener('scroll', function (e) { if (e.target && e.target.id === 'as-log') downBtn(!atBottom()); }, true);
  function history() {
    var c = cur(); if (!c) return [];
    return c.msgs.filter(function (m) { return !m.pending && m.t && !m.err; }).slice(-16).map(function (m) {
      var t = m.t;
      if (m.att && m.att.length) t += '\n[' + L('مرفقات سابقة: ', 'Earlier attachments: ') + m.att.map(function (a) { return a.n; }).join(', ') + ']';
      if (m.quiz) t += '\n[Quiz card: ' + m.quiz.q + ' | options: ' + m.quiz.o.join(' / ') + ' | correct: ' + m.quiz.a.map(function (k) { return m.quiz.o[k]; }).join(', ') + (m.quiz.picked !== undefined ? ' | student picked: ' + m.quiz.o[m.quiz.picked] : ' | not answered yet') + ']';
      return { role: m.w === 'me' ? 'user' : 'assistant', text: String(t).slice(0, 7000) };
    });
  }
  var ERR = {
    daily_limit: ['وصلت لحد اليوم من الرسائل. يتجدد غداً — وتبقى محادثاتك محفوظة.', 'You’ve reached today’s message limit. It resets tomorrow — your chats stay saved.'],
    images_unsupported: ['النماذج المتصلة الآن لا تقرأ الصور. اكتب سؤالك نصاً، أو جرّب لاحقاً.', 'The connected models can’t read images right now. Type your question, or try later.'],
    pdf_unsupported: ['قراءة ملفات PDF غير متاحة مع النماذج الحالية. أرسل صور الصفحات أو انسخ النص.', 'PDF reading isn’t available with the current models. Send photos of the pages or paste the text.'],
    assistant_unavailable: ['المساعد مشغول الآن. انتظر لحظات وأعد المحاولة.', 'The assistant is busy right now. Wait a moment and retry.'],
    assistant_not_configured: ['المساعد غير متصل بنموذج حالياً، فسأعمل بالوضع المحلي.', 'No model is connected right now, so I’ll work in local mode.'],
    rate_limited: ['رسائل كثيرة متتالية. انتظر دقيقة ثم أكمل.', 'Too many messages in a row. Wait a minute, then continue.'],
    offline: ['لا يوجد اتصال بالإنترنت. تحقق من الشبكة وأعد المحاولة.', 'You’re offline. Check the connection and retry.'],
    network: ['انقطع الاتصال بالخادم. أعد المحاولة.', 'The connection to the server dropped. Please retry.'],
    invalid_input: ['تعذّر إرسال الرسالة — ربما المرفق كبير جداً.', 'Couldn’t send — an attachment may be too large.'],
    unauthenticated: ['انتهت جلستك. سجّل الدخول من جديد.', 'Your session ended. Please sign in again.']
  };
  function liveSend(mode, cx, atts) {
    var li = lecInfo(cx), ctx = null, src = [];
    if (li && li.c.srv) { ctx = { course_id: li.c.id }; if (li.it.l.lid) ctx.lesson_id = li.it.l.lid; }
    if (li) src.push({ t: L('المحاضرة ' + n(li.no) + ' · ', 'Lecture ' + li.no + ' · ') + T(li.it.l.t), h: '#lesson-' + li.c.id + '-' + li.it.key });
    st.stream = { full: '', shown: 0, r: { src: src }, timer: null, open: true, live: true, via: null };
    var payload = { messages: history(), mode: { explain: 'explain', summary: 'summary', quiz: 'quiz', plan: 'plan' }[mode] || 'free', lang: S.lang, page: st.from || 'assistant' };
    if (st.qid) { ctx = ctx || {}; ctx.question_id = st.qid; }
    if (ctx) payload.context = ctx; if (atts.length) payload.attachments = atts.map(AL.payload);
    st.req = AL.stream(payload, {
      meta: function (m0) { if (st.stream) st.stream.via = m0.provider; st.via = m0.provider; AL.bump(m0.used, m0.limit); },
      delta: function (t) { var s0 = st.stream; if (!s0) return; s0.full += t; if (st.thinking) { st.thinking = false; H.render(); scroll(); } reveal(); },
      done: function () { st.req = null; var s0 = st.stream; if (!s0) return; s0.open = false; reveal(); },
      error: function (e) {
        st.req = null; var s0 = st.stream; if (!s0 || e.code === 'aborted') return;
        if (e.code === 'assistant_not_configured') { var c0 = srv(); if (c0) c0.available = false; }
        if (e.code === 'daily_limit') AL.bump(LIM(), e.data && e.data.limit);
        if (e.code === 'unauthenticated') setTimeout(function () { location.replace('auth.html'); }, 2500);
        var msg = tx(ERR[e.code] || ['تعذّر الحصول على رد. أعد المحاولة.', 'Couldn’t get a reply. Please retry.']);
        if (s0.full.trim()) s0.full += '\n\n> ' + L('انقطع الرد قبل اكتماله. ', 'The reply was cut short. ') + msg;
        else { s0.full = '> ' + msg; s0.err = e.code; }
        st.thinking = false; s0.open = false; H.haptic('err'); H.render(); reveal();
      }
    });
  }
  function finish(stopped) {
    var s0 = st.stream; if (!s0) return; cancelAnimationFrame(s0.timer); st.stream = null; st.thinking = false;
    if (stopped && st.req) { st.req.abort(); st.req = null; }
    var qz = !stopped && s0.live && !s0.err ? takeQuiz(s0.full) : null;
    upd(function (c) { var m = c.msgs[c.msgs.length - 1]; m.pending = false; m.t = stopped ? (s0.full.slice(0, s0.shown) || '') + L(' …(أُوقف)', ' …(stopped)') : qz ? qz.text : s0.full; if (s0.via) m.via = s0.via; if (s0.err) m.err = s0.err; if (!stopped && !s0.err) { m.src = s0.r.src || []; if (s0.r.quiz) m.quiz = s0.r.quiz; if (qz) m.quiz = qz.quiz; } });
    H.haptic('ok'); H.render(); scroll(); orbState(null);
    var o = document.querySelector('.as-head .aio'); if (o && window.PH_REACT) PH_REACT(o, 'hop');
    if (s0.err) { orbState('alert', 900); return; }
    if (st.voice && st.voice.on && !stopped) speak(qz ? qz.text + '. ' + qz.quiz.q : s0.full);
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
    if (window.PH_NATIVE && window.PH_NATIVE.voice) return;   // in the Android app the level comes from the recogniser itself (native.js)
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
    return '<aside class="as-side glass' + (st.hist ? ' open' : '') + '" data-key="as-side"><div class="as-sh"><b>' + ic('clock', 's') + L('سجل المحادثات', 'Chat history') + '</b><button type="button" class="gbtn sm" data-act="as-new" aria-label="' + L('محادثة جديدة', 'New chat') + '">' + ic('plus', 's') + L('محادثة جديدة', 'New chat') + '</button></div>' +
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
      '<div><b class="small">' + ic('review', 's') + L('الشروط', 'Terms') + '</b><ul class="xs"><li>' + (unlim() ? L('بلا حد يومي لحسابك.', 'No daily limit on your account.') : L('حد يومي ' + n(LIM()) + ' رسالة' + (LV() ? '' : ' في المعاينة') + '.', 'A daily limit of ' + LIM() + ' messages' + (LV() ? '' : ' in the preview') + '.')) + '</li><li>' + L('الصور والملفات تُرسل للنموذج لقراءتها فقط، ولا تُحفظ على خوادمنا.', 'Images and files go to the model to be read only; they aren’t kept on our servers.') + '</li><li>' + L('المحادثات تُحفظ على جهازك ويمكنك حذفها متى شئت.', 'Chats are stored on your device; delete them any time.') + '</li><li>' + L('الصوت يُستخدم فقط أثناء ضغطك على المايك.', 'The microphone is used only while you’re talking to it.') + '</li></ul></div></div></section>';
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
  function attChip(a, i, pending) {
    var kind = a.k || a.kind, name = a.n || a.name, th = a.th || a.thumb;
    return '<span class="as-att' + (pending ? ' pend' : '') + '">' + (th ? '<img src="' + esc(th) + '" alt="">' : '<span class="as-att-ic">' + ic(kind === 'pdf' ? 'file' : kind === 'image' ? 'image' : 'text', 's') + '</span>') + '<span class="as-att-n" dir="auto">' + esc(name) + '</span>' +
      (pending ? '<button type="button" class="ibtn xs" data-act="as-unatt" data-v="' + i + '" aria-label="' + L('إزالة ', 'Remove ') + esc(name) + '">' + ic('x', 's') + '</button>' : '') + '</span>';
  }
  function msgHtml(m, k, last) {
    if (m.w === 'me') return '<div class="as-m mine" data-key="am' + k + '"><div class="as-b">' + (m.att && m.att.length ? '<div class="as-atts">' + m.att.map(attChip).join('') + '</div>' : '') + '<span dir="auto">' + esc(m.t).replace(/\n/g, '<br>') + '</span></div></div>';
    var live = last && (st.stream || st.thinking) && m.pending;
    var body = live ? (st.thinking ? '<div class="as-thinking"><span class="as-tdots"><i></i><i></i><i></i></span><span class="as-tw">' + L('يقرأ سؤالك ويجهّز الرد…', 'Reading your question and preparing a reply…') + '</span></div>' : '<div id="as-live" class="as-live">' + md(st.stream.full.slice(0, st.stream.shown)) + '<span class="caret"></span></div>') : md(m.t);
    var src = !live && m.src && m.src.length ? '<div class="as-src">' + m.src.map(function (s0) { return '<a class="as-s" href="' + esc(s0.h) + '">' + ic('link', 's') + esc(s0.t) + '</a>'; }).join('') + '</div>' : '';
    var acts = !live ? '<div class="as-acts fixed">' +
      '<button type="button" class="as-ab' + (st.copied === k ? ' done' : '') + '" data-act="as-copy" data-v="' + k + '" aria-label="' + L('نسخ', 'Copy') + '">' + ic(st.copied === k ? 'check' : 'copy', 's') + '<span>' + (st.copied === k ? L('نُسخ', 'Copied') : L('نسخ', 'Copy')) + '</span></button>' +
      '<button type="button" class="as-ab" data-act="as-say" data-v="' + k + '" aria-label="' + L('استمع', 'Listen') + '">' + ic('volume', 's') + '</button>' +
      (last ? '<button type="button" class="as-ab" data-act="as-retry" aria-label="' + L('أعد الإجابة', 'Regenerate') + '">' + ic('refresh', 's') + '</button>' : '') +
      '<span class="grow"></span><span class="as-fb" role="group" aria-label="' + L('قيّم الرد', 'Rate this reply') + '">' +
      '<button type="button" class="as-ab fb up' + (m.fb === 1 ? ' on' : '') + '" data-act="as-fb" data-v="' + k + '|1" aria-pressed="' + (m.fb === 1) + '" aria-label="' + L('مفيد', 'Helpful') + '">' + ic('thumbup', 's') + '</button>' +
      '<button type="button" class="as-ab fb down' + (m.fb === -1 ? ' on' : '') + '" data-act="as-fb" data-v="' + k + '|-1" aria-pressed="' + (m.fb === -1) + '" aria-label="' + L('غير مفيد', 'Not helpful') + '">' + ic('thumbdown', 's') + '</button></span></div>' : '';
    var via = '';   // the model's name is not shown to users
    if (!live && m.err) acts = '<div class="as-acts fixed"><button type="button" class="btn sm" data-act="as-retry">' + ic('refresh', 's') + L('أعد المحاولة', 'Retry') + '</button></div>';
    return '<div class="as-m bot' + (live ? ' live' : '') + (m.err ? ' err' : '') + '" data-key="am' + k + '">' + H.orb(live ? (st.thinking ? 'thinking' : 'speaking') : 'idle', 'av', 'amo' + k) + '<div class="as-b">' + body + (m.quiz && !live ? quizCard(m, k) : '') + src + via + acts + '</div></div>';
  }
  function voicePanel() {
    var v = st.voice, ph = v.phase || 'idle', c0 = cur(), lastAi = c0 ? c0.msgs.filter(function (m) { return m.w === 'ai' && !m.pending; }).slice(-1)[0] : null;
    var lbl = { listening: L('أستمع إليك… تكلّم الآن', 'Listening… go ahead'), thinking: L('أفكّر…', 'Thinking…'), speaking: L('أتكلّم… اضغط لمقاطعتي', 'Speaking… tap to interrupt'), idle: L('اضغط المايك وتكلّم', 'Tap the mic and talk') }[ph];
    return '<section class="as-voice" data-key="as-voice"><div class="vo-stage">' + H.orb(stateNow(), 'big xl', 'vo-orb') + '<div class="vo-bars" aria-hidden="true">' + '<i></i>'.repeat(13) + '</div></div><p class="vo-ph">' + lbl + '</p>' +
      (v.err ? '<p class="small vo-err">' + ic('warn', 's') + L('المحادثة الصوتية تحتاج متصفحاً يدعم التعرّف على الصوت (Chrome أو Safari الحديث).', 'Voice chat needs a browser with speech recognition (recent Chrome or Safari).') + '</p>' : '') +
      '<div class="vo-lines"><p class="vo-you"><span class="xs muted">' + L('أنت', 'You') + '</span><span id="vo-you">' + esc(v.you || '…') + '</span></p>' + (lastAi ? '<p class="vo-ai"><span class="xs muted">' + L('المساعد', 'Assistant') + '</span>' + esc(String(lastAi.t).replace(/[#*]/g, '').slice(0, 220)) + (lastAi.t.length > 220 ? '…' : '') + '</p>' : '') + '</div>' +
      '<div class="vo-ctrl fixed"><button type="button" class="vo-b" data-act="as-vmic" aria-label="' + L('المايك', 'Microphone') + '" aria-pressed="' + (ph === 'listening') + '">' + ic(ph === 'listening' ? 'hold' : 'mic', 'l') + '</button><button type="button" class="vo-b end" data-act="as-voff" aria-label="' + L('إنهاء المحادثة الصوتية', 'End voice chat') + '">' + ic('x', 'l') + '</button></div><p class="xs muted center">' + L('الردود تُكتب أيضاً في المحادثة لترجع لها لاحقاً.', 'Replies are also saved in the chat for later.') + '</p></section>';
  }
  /* attachments: an inline tray (no pop-ups) + chips for what's waiting to be sent */
  function attTray() {
    var chips = st.att.length ? '<div class="as-atts pend" data-key="as-pend">' + st.att.map(function (a, i) { return attChip(a, i, true); }).join('') + '</div>' : '';
    if (!st.tray) return chips;
    var ok = LV(), s0 = srv() || {};
    return chips + '<div class="as-tray reveal" data-key="as-tray">' +
      '<label class="as-tr"><input type="file" class="sr" id="as-f-cam" accept="image/*" capture="environment"><span class="cap-ic">' + ic('camera') + '</span><b>' + L('صوّر', 'Camera') + '</b><span class="xs muted">' + L('سبورة، ورقة، سلايد', 'Board, page, slide') + '</span></label>' +
      '<label class="as-tr"><input type="file" class="sr" id="as-f-img" accept="image/*" multiple><span class="cap-ic">' + ic('image') + '</span><b>' + L('صورة', 'Image') + '</b><span class="xs muted">' + L('من المعرض', 'From gallery') + '</span></label>' +
      '<label class="as-tr"><input type="file" class="sr" id="as-f-doc" accept=".pdf,.txt,.md,.csv,.json,text/plain,application/pdf" multiple><span class="cap-ic">' + ic('file') + '</span><b>' + L('ملف', 'File') + '</b><span class="xs muted">PDF · TXT · MD · CSV</span></label>' +
      '<p class="xs muted as-tr-note">' + ic('info', 's') + ' ' + (ok ? (s0.vision ? '' : L('الصور غير مدعومة مع النماذج الحالية. ', 'Images aren’t supported by the current models. ')) + (s0.files ? '' : L('ملفات PDF غير مدعومة حالياً؛ النصوص مدعومة. ', 'PDFs aren’t supported right now; text files are. ')) + L('حتى ٤ مرفقات · يمكنك اللصق أو السحب والإفلات. لا تُحفظ الملفات على خوادمنا.', 'Up to 4 · paste or drag & drop works too. Files aren’t kept on our servers.') : L('قراءة المرفقات تعمل عند اتصال المساعد بنموذج على الخادم.', 'Attachments work when the assistant is connected to a model on the server.')) + '</p></div>';
  }
  function addFiles(list) {
    list = Array.prototype.slice.call(list || []); if (!list.length || !AL) return;
    var room = AL.MAX_FILES - st.att.length;
    if (room <= 0) { H.haptic('err'); H.say('k-gold', 'clip', L('حتى ٤ مرفقات في الرسالة الواحدة.', 'Up to 4 attachments per message.'), 2600); return; }
    list.slice(0, room).reduce(function (p, f) {
      return p.then(function () { return AL.intake(f).then(function (a) { st.att.push(a); }, function (why) { H.haptic('err'); H.say('k-gold', 'warn', esc(f.name || '') + ' — ' + (why === 'too_big' ? L('الملف كبير جداً (الصور حتى ١٥ م.ب، PDF حتى ٤ م.ب، النصوص حتى ٤٠٠ ك.ب).', 'too large (images 15 MB, PDF 4 MB, text 400 KB).') : L('نوع غير مدعوم. أرسل صورة أو PDF أو ملفاً نصياً.', 'unsupported type. Send an image, PDF or text file.')), 4200); }); });
    }, Promise.resolve()).then(function () { st.tray = false; H.haptic('ok'); H.render(); var q0 = document.getElementById('as-q'); if (q0) q0.focus(); });
  }
  document.addEventListener('change', function (e) { var t = e.target; if (t && /^as-f-/.test(t.id || '') && t.files) { addFiles(t.files); t.value = ''; } });
  document.addEventListener('paste', function (e) { if (!e.target || e.target.id !== 'as-q' || !e.clipboardData) return; var fs = Array.prototype.filter.call(e.clipboardData.files || [], function (f) { return /^image\//.test(f.type); }); if (fs.length) { e.preventDefault(); addFiles(fs); } });
  ['dragenter', 'dragover'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (S.route.name !== 'assistant' || !e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return; e.preventDefault(); if (!st.drag) { st.drag = true; H.render(); } }); });
  document.addEventListener('dragleave', function (e) { if (st.drag && !e.relatedTarget) { st.drag = false; H.render(); } });
  document.addEventListener('drop', function (e) { if (S.route.name !== 'assistant' || !e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return; e.preventDefault(); st.drag = false; addFiles(e.dataTransfer.files); });

  /* Phase 4: the assistant as a full chat screen (like the big chat apps): a slim bar (history ☰ · title · voice · new),
     the whole conversation in the middle, and one composer at the bottom — attach (+), the mode as a small drop-down,
     mic, and «Speak» that turns into Send as soon as there is text. History, usage and the rules live in a side drawer. */
  var PH = { explain: ['اطلب شرح أي مفهوم من محاضراتك…', 'Ask me to explain anything from your lectures…'], summary: ['ماذا تريد أن ألخّص؟', 'What should I summarise?'], quiz: ['في أي موضوع أختبرك؟', 'What should I quiz you on?'], plan: ['متى امتحانك؟ وكم وقتك يومياً؟', 'When is your exam? How much time daily?'] };
  function usage() {
    var u = used();
    return unlim() ? '<div class="as2-use">' + ic('sparkle', 's') + '<span>' + L('بلا حد يومي لحسابك', 'No daily limit on your account') + '</span></div>'
      : '<div class="as2-use"><span class="mring"><i class="' + H.w5(Math.min(100, u / LIM() * 100)) + '"></i></span><span>' + L('رسائل اليوم: ', 'Messages today: ') + '<b class="num">' + n(u) + '/' + n(LIM()) + '</b></span></div>';
  }
  function drawer() {
    var info = '<div class="as2-dsec"><button type="button" class="as2-dh" data-act="as-info" aria-label="' + L('طريقة الاستخدام والشروط', 'How it works & terms') + '" aria-expanded="' + !!st.info + '">' + ic('info', 's') + '<span class="grow">' + L('طريقة الاستخدام والشروط', 'How it works & terms') + '</span>' + ic('chev', 's') + '</button>' + (st.info ? infoPanel() : '') + '</div>';
    var side = histPanel();
    side = side.replace('<aside class="as-side glass' + (st.hist ? ' open' : '') + '" data-key="as-side">', '<aside class="as-side as2-drawer' + (st.hist ? ' open' : '') + '" data-key="as-side" role="dialog" aria-modal="true" aria-label="' + L('سجل المحادثات', 'Chat history') + '">');
    side = side.slice(0, side.lastIndexOf('</aside>')) + usage() + info + '</aside>';
    return '<div class="as2-scrim' + (st.hist ? ' open' : '') + '" data-act="as-hist" aria-hidden="true"></div>' + side;
  }
  function empty(cx) {
    var li = lecInfo(cx);
    return '<div class="as2-empty" data-key="as-hero"><div class="as2-logo">' + H.orb(stateNow(), 'big', 'as-big') + '</div>' +
      '<h2>' + L('كيف أساعدك اليوم يا ' + esc(H.firstName()) + '؟', 'How can I help, ' + esc(H.firstName()) + '?') + '</h2>' +
      '<p class="small muted">' + L('أشرح وألخّص وأختبرك من محاضراتك — اكتب أو تكلّم.', 'I explain, summarise and quiz you from your lectures — type or talk.') + '</p>' +
      (li ? '<span class="as-ctx">' + ic('play', 's') + L('المحاضرة ' + n(li.no) + ' · ', 'Lecture ' + li.no + ' · ') + esc(T(li.it.l.t)) + '</span>' : '') + '</div>';
  }
  function page() {
    if (LIVE && !st.asked) { st.asked = true; AL.state().then(function () { if (S.route.name === 'assistant') H.render(); }); }
    var c0 = cur(), msgs = c0 ? c0.msgs : [], cx = ctxOf(), li = lecInfo(cx), sNow = stateNow();
    var mNow = MODES.find(function (m) { return m[0] === st.mode; }) || MODES[0], busy = !!(st.stream || st.thinking);
    var status = { listening: L('يستمع…', 'Listening…'), thinking: L('يفكّر…', 'Thinking…'), speaking: L('يكتب الرد…', 'Replying…'), sleepy: L('نائم… المسني لأستيقظ', 'Napping… tap me'), idle: LV() ? L('متصل', 'Online') : L('وضع محلي', 'Local mode') }[sNow] || L('متصل', 'Online');
    var bar = '<div class="as2-bar fixed">' +
      '<button type="button" class="as2-ib" data-act="as-hist" aria-expanded="' + st.hist + '" aria-label="' + L('السجل والإعدادات', 'History & settings') + '">' + ic('list') + '</button>' +
      '<div class="as2-title">' + H.orb(sNow, 'hd', 'as-head-orb') + '<span class="tt"><b>' + L('المساعد', 'Assistant') + '</b><span class="xs as-st">' + status + '</span></span></div>' +
      '<button type="button" class="as2-ib' + (st.voice ? ' on' : '') + '" data-act="as-von" aria-pressed="' + !!st.voice + '" aria-label="' + L('محادثة صوتية', 'Voice chat') + '">' + ic('wave') + '</button>' +
      '<button type="button" class="as2-ib" data-act="as-new" aria-label="' + L('محادثة جديدة', 'New chat') + '">' + ic('edit') + '</button></div>';
    var log, comp = '';
    if (st.voice) log = '<div class="as-log as2-log" id="as-log">' + voicePanel() + '</div>';
    else {
      log = '<div class="as-log as2-log" id="as-log" aria-live="polite">' + (msgs.length ? '<div class="as2-thread">' + (li ? '<div class="as-ctxbar"><span class="as-ctx sm">' + ic('play', 's') + L('السياق: المحاضرة ' + n(li.no) + ' · ', 'Context: lecture ' + li.no + ' · ') + esc(T(li.it.l.t)) + '</span></div>' : '') + msgs.map(function (m, k) { return msgHtml(m, k, k === msgs.length - 1); }).join('') + '</div>' : empty(cx)) + '</div>' +
        (msgs.length ? '<button type="button" id="as-down" class="as-down" data-act="as-down" aria-label="' + L('إلى آخر المحادثة', 'Jump to the latest') + '">' + ic('down', 's') + '</button>' : '');
      var sug = msgs.length ? '' : '<div class="as2-sug" role="list">' + suggestions(cx).map(function (s0, i) { return '<button type="button" class="as2-chip" role="listitem" data-act="as-sug" data-v="' + i + '">' + ic(MODES.find(function (m) { return m[0] === s0[0]; })[1], 's') + '<span>' + esc(s0[1]) + '</span></button>'; }).join('') + '</div>';
      comp = '<div class="as2-comp">' + sug + attTray() +
        '<div class="as2-box fixed' + (st.drag ? ' drag' : '') + (st.att.length || ((document.getElementById('as-q') || {}).value || '').trim() ? ' has-text' : '') + '">' +
        '<textarea id="as-q" rows="1" maxlength="' + MAXC + '" placeholder="' + tx(PH[st.mode] || PH.explain) + '" enterkeyhint="send" aria-label="' + L('رسالتك', 'Your message') + '"></textarea>' +
        '<div class="as2-row"><button type="button" class="as2-rb' + (st.tray ? ' on' : '') + '" data-act="as-tray" aria-expanded="' + st.tray + '" aria-label="' + L('إرفاق صورة أو ملف', 'Attach an image or file') + '">' + ic('plus') + '</button>' +
        '<div class="as2-mode"><button type="button" class="as2-mb" data-act="as-mpick" aria-haspopup="menu" aria-expanded="' + !!st.mpick + '">' + ic(mNow[1], 's') + '<span>' + tx(mNow[2]) + '</span>' + ic('chev', 's') + '</button>' +
          (st.mpick ? '<div class="as2-menu" role="menu">' + MODES.map(function (m) { var on = st.mode === m[0]; return '<button type="button" role="menuitemradio" aria-checked="' + on + '" class="as2-mi' + (on ? ' on' : '') + '" data-act="as-mode" data-v="' + m[0] + '"><span class="cap-ic">' + ic(m[1], 's') + '</span><span class="t"><b>' + tx(m[2]) + '</b><span>' + tx(m[3]) + '</span></span>' + (on ? ic('check', 's') : '') + '</button>'; }).join('') + '</div>' : '') + '</div>' +
        '<span class="grow"></span><span class="as-cnt xs num" id="as-cnt">0/' + MAXC + '</span>' +
        '<button type="button" class="as2-rb' + (st.listening ? ' on' : '') + '" data-act="as-mic" aria-pressed="' + !!st.listening + '" aria-label="' + L('إملاء صوتي', 'Dictate') + '">' + ic('mic') + '</button>' +
        (busy ? '<button type="button" class="as2-send stop" data-act="as-stop" aria-label="' + L('إيقاف', 'Stop') + '">' + ic('hold') + '</button>'
          : '<button type="button" class="as2-send" data-act="as-send" aria-label="' + L('إرسال', 'Send') + '">' + ic('send') + '</button><button type="button" class="as2-speak" data-act="as-von" aria-label="' + L('محادثة صوتية', 'Voice chat') + '">' + ic('wave', 's') + '<span>' + L('تحدّث', 'Speak') + '</span></button>') +
        '</div></div><p class="as2-foot xs muted">' + L('للتعلّم فقط، وليس استشارة طبية · قد يخطئ، راجع المصدر وأستاذك.', 'For learning only, not medical advice · it can be wrong; check the source.') + '</p></div>';
    }
    requestAnimationFrame(fit);
    return '<div class="as as2 fixed' + (st.hist ? ' hist' : '') + '" data-key="as">' + drawer() + '<section class="as-main as2-main" data-key="as-main">' + bar + log + comp + '</section></div>';
  }
  /* the chat fills exactly the screen under the app bar, so only the conversation scrolls */
  function fit() {
    var a = document.querySelector('.as2'); if (!a) { document.documentElement.classList.remove('as-route'); return; }
    if (!document.documentElement.classList.contains('as-route')) { document.documentElement.classList.add('as-route'); window.scrollTo(0, 0); }
    var top = Math.max(0, Math.round(a.getBoundingClientRect().top + (window.scrollY || 0)));
    a.style.setProperty('--as-top', (top + 10) + 'px');
  }
  window.addEventListener('resize', function () { if (S.route.name === 'assistant') fit(); });
  function count(t) { var bx = t.closest && t.closest('.as2-box'); if (bx) bx.classList.toggle('has-text', !!(t.value.trim() || st.att.length)); var c = document.getElementById('as-cnt'); if (c) { c.textContent = t.value.length + '/' + MAXC; c.classList.toggle('near', t.value.length > MAXC * 0.85); } t.style.setProperty('--rows', Math.min(6, Math.max(1, t.value.split('\n').length))); t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight) + 'px'; var hd = document.querySelector('.as-head .aio'); if (hd && !st.stream) { hd.style.setProperty('--ey', '.8'); hd.style.setProperty('--ex', '0'); } }

  /* idle → sleepy after a while; any interaction wakes the orb */
  function wake() { if (st.sleepy) { st.sleepy = false; document.querySelectorAll('.as [data-orb]').forEach(function (o) { o.dataset.state = stateNow(); if (window.PH_REACT) PH_REACT(o, 'hop'); }); } clearTimeout(st.idleT); st.idleT = setTimeout(function () { if (S.route.name === 'assistant' && !st.stream && !st.voice) { st.sleepy = true; document.querySelectorAll('.as [data-orb]').forEach(function (o) { o.dataset.state = stateNow(); }); } }, 45000); }
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (S.route.name === 'assistant') wake(); }, { passive: true }); });

  function click(a, v, b) {
    if (st.mpick && a !== 'as-mpick' && a !== 'as-mode') st.mpick = false;
    switch (a) {
      case 'as-tray': st.tray = !st.tray; H.haptic(); H.render(); return true;
      case 'as-unatt': st.att.splice(+v, 1); H.haptic(); H.render(); return true;
      case 'as-mpick': st.mpick = !st.mpick; H.haptic(); H.render(); return true;
      case 'as-mode': st.mpick = false; st.mode = v; S.aimode = v; H.haptic(); H.render(); var qq = document.getElementById('as-q'); if (qq && !st.voice) qq.focus(); return true;
      case 'as-sug': var sg = suggestions(ctxOf())[+v]; if (sg) { st.mode = sg[0]; send(sg[1], sg[0]); } return true;
      case 'as-send': var inp = document.getElementById('as-q'); if (inp && (inp.value.trim() || st.att.length)) { var tv = inp.value; inp.value = ''; count(inp); send(tv); } else { H.haptic('err'); orbState('surprised', 700); } return true;
      case 'as-stop': if (st.thinking) { st.thinking = false; st.stream && cancelAnimationFrame(st.stream.timer); } finish(true); return true;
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
      case 'as-down': scroll(); downBtn(false); H.haptic(); return true;
      case 'as-copy': var m1 = cur().msgs[+v]; try { navigator.clipboard.writeText(String(m1.t).replace(/```quiz[\s\S]*?```/g, '').replace(/[#*`]/g, '').trim()); st.copied = +v; H.render(); clearTimeout(st.copyT); st.copyT = setTimeout(function () { st.copied = null; H.render(); }, 1600); } catch (e) { /* clipboard unavailable */ } H.haptic('ok'); return true;
      case 'as-say': if (window.speechSynthesis && speechSynthesis.speaking) { speechSynthesis.cancel(); orbState(null); return true; } orbState('speaking'); speak(cur().msgs[+v].t); return true;
      case 'as-retry': var c3 = cur(); if (!c3) return true; var lastMe = c3.msgs.filter(function (m) { return m.w === 'me'; }).slice(-1)[0]; upd(function (c) { c.msgs.pop(); c.msgs.pop(); }); H.lset('aiUse', { day: H.today(), n: Math.max(0, used() - 1) }); if (lastMe) send(lastMe.t); return true;
      case 'as-fb': var p = v.split('|'); upd(function (c) { var m = c.msgs[+p[0]]; m.fb = m.fb === +p[1] ? 0 : +p[1]; }); H.haptic(); var o2 = document.querySelector('.as-head .aio'); if (o2 && window.PH_REACT) PH_REACT(o2, +p[1] > 0 ? 'love' : 'sorry'); H.render(); return true;
      case 'as-ans': var pr = v.split('|').map(Number), ok = null; upd(function (c) { var q = c.msgs[pr[0]].quiz; if (q.picked !== undefined) return; q.picked = pr[1]; ok = q.a.indexOf(pr[1]) >= 0 && q.a.length === 1; }); H.haptic(ok ? 'ok' : 'err'); H.render(); var o3 = document.querySelector('.as-head .aio'); if (o3 && window.PH_REACT) { st.miss = ok ? 0 : (st.miss || 0) + 1; PH_REACT(o3, ok ? 'correct' : st.miss >= 2 ? 'sorry' : 'wrong'); } H.say(ok ? 'k-green' : 'k-red', ok ? 'checkc' : 'xc', ok ? '<b>' + L('صحيح! 🎯', 'Correct! 🎯') + '</b>' : '<b>' + L('ليست صحيحة.', 'Not quite.') + '</b> ' + L('اقرأ التوضيح.', 'Read the explanation.'), 2600); return true;
      case 'as-more': st.mode = 'quiz'; send(L('سؤال آخر من نفس المحاضرة', 'Another question from the same lecture'), 'quiz'); return true;
    }
    return false;
  }
  function input(t) { if (t.id === 'as-q') { count(t); return true; } if (t.id === 'as-search') { st.q = t.value; var pos = t.selectionStart; H.render(); var s2 = document.getElementById('as-search'); if (s2) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } return true; } return false; }
  function keydown(e) { if (e.target && e.target.id === 'as-q' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); click('as-send'); return true; } return false; }
  /* open from a lecture: set the context and ask straight away */
  function fromLesson(cid, key, mode) { st.qid = null; stopMic(); st.voice = null; st.from = 'lesson'; newConv({ cid: cid, key: key }); st.ctx = { cid: cid, key: key }; st.mode = mode === 'sum' ? 'summary' : mode === 'quiz' ? 'quiz' : 'explain'; var li = lecInfo(st.ctx); setTimeout(function () { send(st.mode === 'summary' ? L('لخّص المحاضرة ' + n(li.no) + ': ' + T(li.it.l.t), 'Summarise lecture ' + li.no + ': ' + T(li.it.l.t)) : st.mode === 'quiz' ? L('اختبرني في المحاضرة ' + n(li.no), 'Quiz me on lecture ' + li.no) : L('اشرح لي المحاضرة ' + n(li.no) + ': ' + T(li.it.l.t), 'Explain lecture ' + li.no + ': ' + T(li.it.l.t)), st.mode); }, 250); }
  function leave() { document.documentElement.classList.remove('as-route'); stopMic(); if (st.voice) st.voice = null; st.from = null; st.tray = false; st.drag = false; }
  function ask(text, qid) { stopMic(); st.voice = null; st.from = 'qbank'; newConv(null); st.ctx = null; st.qid = qid || null; st.mode = 'explain'; setTimeout(function () { send(text, 'explain'); }, 250); }
  return { page: page, click: click, input: input, keydown: keydown, fromLesson: fromLesson, ask: ask, leave: leave, state: stateNow };
};

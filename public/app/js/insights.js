/* Pharmosia — learning insights for instructors (Stage 7).
   Combines real activity recorded in this browser (watch log, lecture answers, discussion)
   with clearly-labelled sample activity so the preview has something to show.
   The live app reads the same numbers from the server. */
'use strict';
window.PH_INSIGHTS = function (H) {
  var S = H.S, L = H.L, tx = H.tx, esc = H.esc, ic = H.ic, n = H.n, DB = H.DB, D = window.PH_DISC;
  var st = { cid: null, open: null, per: '30', nudged: {} };

  /* deterministic pseudo-random numbers, so sample data stays the same between visits */
  function rng(seed) { var h = 2166136261; for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function T(x) { return Array.isArray(x) ? tx(x) : String(x == null ? '' : x); }
  function secs(d) { var m = String(d).match(/(\d+):(\d+)(?::(\d+))?/); if (!m) return (+String(d).replace(/\D/g, '') || 10) * 60; return m[3] ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]); }
  function clock(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
  function myCourses() { return DB.courses.filter(function (c) { return !c.blocked && (c.doc === 'd1' || c.doc === 'dS'); }); }
  function lectures(c) { return H.lessonsOf(c).filter(function (x) { return x.l.k === 'video'; }); }

  /* retention: share of viewers who reached each of 20 slices (sample + real) */
  function retention(c, it) {
    var r = rng(c.id + it.key), N = 18 + Math.floor(r() * 16), drop = 6 + Math.floor(r() * 10), amt = 0.12 + r() * 0.14, curve = [];
    for (var i = 0; i < 20; i++) curve.push(Math.max(0.05, 1 - i * (0.012 + r() * 0.01) - (i >= drop ? amt : 0) - r() * 0.03));
    var reach = curve.map(function (v) { return Math.round(v * N); }), viewers = N, real = 0;
    var w = D ? D.watches() : {};
    Object.keys(w).forEach(function (k) { var o = w[k]; if (o.cid !== c.id || o.key !== it.key) return; real++; viewers++; var last = o.b.lastIndexOf('1'); for (var i = 0; i <= last; i++) reach[i]++; });
    var pct = reach.map(function (v) { return Math.min(100, Math.round(v / viewers * 100)); });
    var big = 0, at = -1; for (var j = 1; j < 20; j++) { var d = pct[j - 1] - pct[j]; if (d > big) { big = d; at = j; } }
    var dur = secs(it.l.d), avg = Math.round(pct.reduce(function (a, b) { return a + b; }, 0) / 20), done = pct[18];
    return { viewers: viewers, real: real, pct: pct, dropAt: at, drop: big, dropT: at >= 0 ? Math.round(at / 20 * dur) : 0, avg: avg, done: done, dur: dur };
  }
  function chapterAt(l, t) { var ch = (l.ch || []).slice().sort(function (a, b) { return a.s - b.s; }), out = null; ch.forEach(function (x) { if (t >= x.s) out = x; }); return out; }

  /* students needing follow-up (sample roster + real students seen in this browser) */
  var NAMES = [['زينب حيدر', 'Zainab Haider'], ['مصطفى كريم', 'Mustafa Kareem'], ['نور الهدى سالم', 'Nour Al-Huda Salem'], ['علي حسن', 'Ali Hassan'], ['فاطمة جواد', 'Fatima Jawad'], ['حسين عباس', 'Hussein Abbas'], ['مريم قاسم', 'Maryam Qasim'], ['يوسف ماجد', 'Yousif Majid']];
  function roster(c) {
    var r = rng('ros' + c.id), out = NAMES.map(function (nm, i) { var p = Math.round(r() * 95), last = Math.floor(r() * 16), acc = 35 + Math.round(r() * 60); return { id: 's' + i, name: tx(nm), prog: p, last: last, acc: acc, sample: true }; });
    if (D) {
      var w = D.watches(), seen = {};
      Object.keys(w).forEach(function (k) { var o = w[k]; if (o.cid !== c.id) return; var s0 = seen[o.by] = seen[o.by] || { id: o.by, name: o.by, at: 0, slices: 0, sample: false }; s0.at = Math.max(s0.at, o.at); s0.slices += o.b.split('1').length - 1; });
      D.all().forEach(function (t) { if (seen[t.by] && t.name) seen[t.by].name = t.name; });
      var lec = lectures(c).length || 1;
      Object.keys(seen).forEach(function (k) { var s0 = seen[k], ans = D.answers().filter(function (a) { return a.by === k && a.cid === c.id && typeof a.ok === 'boolean'; }); out.unshift({ id: k, name: s0.name, prog: Math.min(100, Math.round(s0.slices / (lec * 20) * 100)), last: Math.floor((Date.now() - s0.at) / 864e5), acc: ans.length ? Math.round(ans.filter(function (a) { return a.ok; }).length / ans.length * 100) : null, sample: false }); });
    }
    return out;
  }
  function behind(list) { return list.filter(function (s0) { return s0.last >= 7 || s0.prog < 25 || (s0.acc !== null && s0.acc < 50); }).sort(function (a, b) { return (a.sample ? 1 : 0) - (b.sample ? 1 : 0) || b.last - a.last || a.prog - b.prog; }); }

  /* hardest questions across the course */
  function hardest(c) {
    var out = [];
    lectures(c).forEach(function (it, li) {
      var qs = window.PH_LECTURE ? PH_LECTURE.forLesson(c, it.key, null, it.l) : [];
      qs.forEach(function (q) {
        if (q.k === 'sa') return;
        var stt = D ? D.stats(q, c.id, it.key) : (q.stats || []), sum = stt.reduce(function (a, b) { return a + b; }, 0); if (!sum) return;
        var right = (q.a || []).reduce(function (a, j) { return a + (stt[j] || 0); }, 0), pc = Math.round(right / sum * 100);
        var wr = stt.map(function (v, j) { return [v, j]; }).filter(function (x) { return (q.a || []).indexOf(x[1]) < 0; }).sort(function (a, b) { return b[0] - a[0]; })[0];
        out.push({ q: q, it: it, no: li + 1, pc: pc, trap: wr && wr[0] ? T(q.o[wr[1]]) : '', sum: sum });
      });
    });
    var seen = {}; return out.sort(function (a, b) { return a.pc - b.pc; }).filter(function (h) { var k = h.q.id || h.q.q; if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 4);
  }

  function spark(pct, at) { return '<span class="spark" aria-hidden="true">' + pct.map(function (v, i) { return '<i class="h' + Math.max(5, Math.round(v / 5) * 5) + (i === at ? ' dp' : '') + '"></i>'; }).join('') + '</span>'; }

  function page() {
    var cs = myCourses();
    if (!cs.length) return '<div class="empty glass card"><span class="ti">' + ic('chart', 'xl') + '</span><h3>' + L('لا كورسات منشورة بعد', 'No published courses yet') + '</h3><p class="muted small">' + L('انشر كورساً من الاستوديو لتظهر تحليلات طلابك هنا.', 'Publish a course from the studio to see student insights here.') + '</p><a class="gbtn" href="#studio">' + L('الاستوديو', 'Studio') + '</a></div>';
    if (!st.cid || !cs.some(function (c) { return c.id === st.cid; })) st.cid = cs[0].id;
    var c = H.course(st.cid), lec = lectures(c), rets = lec.map(function (it) { return retention(c, it); }), ros = roster(c), beh = behind(ros), hq = hardest(c);
    var open = D ? D.all().filter(function (t) { return t.cid === c.id && t.k === 'q' && !t.replies.length; }).length : 0;
    var avgW = rets.length ? Math.round(rets.reduce(function (a, r) { return a + r.avg; }, 0) / rets.length) : 0, comp = rets.length ? Math.round(rets.reduce(function (a, r) { return a + r.done; }, 0) / rets.length) : 0;
    var accAll = (function () { var t = 0, r = 0; lec.forEach(function (it) { (window.PH_LECTURE ? PH_LECTURE.forLesson(c, it.key, null, it.l) : []).forEach(function (q) { if (q.k === 'sa') return; var s1 = D.stats(q, c.id, it.key), sm = s1.reduce(function (a, b) { return a + b; }, 0); t += sm; r += (q.a || []).reduce(function (a, j) { return a + (s1[j] || 0); }, 0); }); }); return t ? Math.round(r / t * 100) : null; })();
    var pick = H.dd({ id: 'in-course', icon: 'book', label: L('الكورس', 'Course'), value: esc(T(c.t)), panel: function () { return '<div class="dd-list">' + cs.map(function (x) { var on = x.id === c.id; return '<button type="button" class="opt" data-act="in-c" data-v="' + x.id + '" aria-selected="' + on + '"><span class="grow"><b>' + esc(T(x.t)) + '</b><small class="d-block muted">' + n(lectures(x).length) + ' ' + L('محاضرة', 'lectures') + '</small></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>'; } });
    var kpi = '<div class="fact-strip glass fixed in-kpi"><span class="fs-i">' + ic('users', 's') + '<b class="num">' + n(ros.filter(function (s0) { return s0.last < 7; }).length) + '</b><span class="xs muted">' + L('نشطون هذا الأسبوع', 'active this week') + '</span></span><span class="fs-i">' + ic('play', 's') + '<b class="num">' + n(avgW) + '%</b><span class="xs muted">' + L('متوسط المشاهدة', 'avg watched') + '</span></span><span class="fs-i">' + ic('checkc', 's') + '<b class="num">' + n(comp) + '%</b><span class="xs muted">' + L('أكملوا المحاضرات', 'finish lectures') + '</span></span><span class="fs-i">' + ic('quiz', 's') + '<b class="num">' + (accAll === null ? '—' : n(accAll) + '%') + '</b><span class="xs muted">' + L('دقة الأسئلة', 'question accuracy') + '</span></span><a class="fs-i' + (open ? ' warn' : '') + '" href="#discuss">' + ic('help', 's') + '<b class="num">' + n(open) + '</b><span class="xs muted">' + L('بانتظار ردك', 'awaiting reply') + '</span></a></div>';

    /* where students stop */
    var worst = rets.map(function (r, i) { return [r.drop, i]; }).sort(function (a, b) { return b[0] - a[0]; })[0];
    var drops = '<section class="card glass stack" data-key="in-drop"><div class="sec-h"><h2>' + ic('trend') + L('أين يتوقف الطلاب؟', 'Where do students stop?') + '</h2><span class="xs muted">' + L('نسبة من وصلوا لكل جزء من المحاضرة', 'share who reached each part of the lecture') + '</span></div>' +
      (worst && worst[0] ? (function () { var it = lec[worst[1]], r = rets[worst[1]], ch = chapterAt(it.l, r.dropT); return '<div class="in-alert tst-like k-gold"><span class="tl-ic">' + ic('warn', 's') + '</span><span class="grow"><span class="tl-k">' + L('أكبر انخفاض', 'Biggest drop') + '</span><b>' + L('المحاضرة ' + n(worst[1] + 1) + ' عند ', 'Lecture ' + (worst[1] + 1) + ' at ') + '<bdi dir="ltr">' + clock(r.dropT) + '</bdi>' + (ch ? ' · ' + esc(T(ch.t)) : '') + '</b><span class="xs muted">' + L('يغادر ' + n(r.drop) + '% من المشاهدين هنا — جرّب تقسيم هذا الجزء أو إضافة سؤال قبله.', r.drop + '% of viewers leave here — try splitting this part or adding a question before it.') + '</span></span></div>'; })() : '') +
      '<div class="in-lecs">' + lec.map(function (it, i) {
        var r = rets[i], on = st.open === i, ch = chapterAt(it.l, r.dropT);
        return '<div class="in-lec' + (on ? ' open' : '') + '"><button type="button" class="in-lh" data-act="in-lec" data-v="' + i + '" aria-expanded="' + on + '"><span class="pi-no"><b class="num">' + n(i + 1) + '</b></span><span class="grow"><b class="small">' + esc(T(it.l.t)) + '</b><span class="xs muted">' + L(n(r.viewers) + ' مشاهد · متوسط ' + n(r.avg) + '% · أكمل ' + n(r.done) + '%', r.viewers + ' viewers · avg ' + r.avg + '% · ' + r.done + '% finish') + '</span></span>' + spark(r.pct, r.dropAt) + ic('chev', 'pu-chev s') + '</button>' +
          (on ? '<div class="in-detail reveal"><div class="ret fixed" role="img" aria-label="' + L('منحنى البقاء', 'Retention curve') + '">' + r.pct.map(function (v, j) { return '<span class="rb' + (j === r.dropAt ? ' dp' : '') + '"><i class="h' + Math.max(5, Math.round(v / 5) * 5) + '"></i></span>'; }).join('') + '</div><div class="ret-ax xs muted num" dir="ltr"><span>0:00</span><span>' + clock(r.dur / 2) + '</span><span>' + clock(r.dur) + '</span></div>' +
            (r.dropAt >= 0 ? '<p class="small">' + ic('warn', 's') + ' ' + L('أكبر انخفاض عند ', 'Biggest drop at ') + '<b dir="ltr">' + clock(r.dropT) + '</b>' + (ch ? ' — ' + L('فصل «', 'chapter “') + esc(T(ch.t)) + L('»', '”') : '') + ' (−' + n(r.drop) + '%)</p>' : '') + (r.real ? '<p class="xs muted">' + L('منها ' + n(r.real) + ' مشاهدة حقيقية من هذا المتصفح.', r.real + ' of them are real views from this browser.') + '</p>' : '') + '</div>' : '') + '</div>';
      }).join('') + '</div></section>';

    /* students needing follow-up */
    var fol = '<section class="card glass stack" data-key="in-beh"><div class="sec-h"><h2>' + ic('users') + L('طلاب يحتاجون متابعة', 'Students who need a nudge') + '</h2><span class="xs muted">' + n(beh.length) + '</span></div>' +
      (beh.length ? '<div class="stack">' + beh.slice(0, 6).map(function (s0) {
        var why = s0.last >= 7 ? L('غير نشط منذ ' + n(s0.last) + ' يوماً', 'Inactive for ' + s0.last + ' days') : s0.prog < 25 ? L('تقدّم ' + n(s0.prog) + '% فقط', 'Only ' + s0.prog + '% done') : L('دقة ' + n(s0.acc) + '%', s0.acc + '% accuracy');
        var ini = s0.name.trim().split(/\s+/).map(function (w) { return w.charAt(0); }).slice(0, 2).join(''), done = st.nudged[s0.id];
        return '<div class="beh"><span class="av s40 g' + (1 + (s0.name.length % 4)) + '">' + esc(ini) + '</span><span class="grow"><b class="small">' + esc(s0.name) + (s0.sample ? ' <span class="pill k-slate plain xs">' + L('تجريبي', 'sample') + '</span>' : '') + '</b><span class="bar ' + (s0.prog < 25 ? 'weak' : '') + '"><i class="' + H.w5(s0.prog) + '"></i></span><span class="xs muted">' + L('تقدّم ' + n(s0.prog) + '%', s0.prog + '% done') + (s0.acc !== null ? ' · ' + L('دقة ' + n(s0.acc) + '%', s0.acc + '% accuracy') : '') + '</span></span><span class="pill k-gold plain xs">' + why + '</span>' +
          '<button type="button" class="' + (done ? 'btn' : 'gbtn') + ' sm" data-act="in-nudge" data-v="' + esc(s0.id) + '"' + (done ? ' disabled' : '') + '>' + ic(done ? 'checkc' : 'bell', 's') + (done ? L('أُرسل', 'Sent') : L('ذكّره', 'Nudge')) + '</button></div>';
      }).join('') + '</div>' : '<p class="small muted">' + L('كل طلابك على المسار الصحيح 👏', 'All your students are on track 👏') + '</p>') + '</section>';

    /* hardest questions */
    var hard = '<section class="card glass stack" data-key="in-hq"><div class="sec-h"><h2>' + ic('quiz') + L('الأسئلة الأصعب', 'Hardest questions') + '</h2><span class="xs muted">' + L('أقل نسبة إجابات صحيحة', 'lowest share of right answers') + '</span></div>' +
      (hq.length ? '<div class="stack">' + hq.map(function (h) { return '<a class="hq" href="#lesson-' + c.id + '-' + h.it.key + '"><span class="hq-pc num ' + (h.pc < 40 ? 'bad' : h.pc < 70 ? 'mid' : 'ok') + '">' + n(h.pc) + '%</span><span class="grow"><b class="small">' + esc(T(h.q.q)) + '</b><span class="xs muted">' + L('المحاضرة ' + n(h.no), 'Lecture ' + h.no) + ' · ' + L(n(h.sum) + ' إجابة', h.sum + ' answers') + (h.trap ? ' · ' + L('الخطأ الأشيع: ', 'Common mistake: ') + esc(h.trap) : '') + '</span></span>' + ic(S.lang === 'ar' ? 'chevl' : 'chevr', 's') + '</a>'; }).join('') + '</div>' : '<p class="small muted">' + L('لا إجابات كافية بعد.', 'Not enough answers yet.') + '</p>') + '</section>';

    return '<div class="in-top">' + pick + '</div>' + kpi + drops + '<div class="cols fixed">' + fol + hard + '</div><p class="xs muted center">' + ic('info', 's') + ' ' + L('في المعاينة تُدمج بيانات توضيحية مع نشاط هذا المتصفح الحقيقي. في النسخة الحية تُحسب من كل طلابك على الخادم.', 'In the preview, sample data is combined with real activity from this browser. The live app computes it from all your students on the server.') + '</p>';
  }

  /* compact summary for the instructor dashboard */
  function dashCard() {
    var cs = myCourses(); if (!cs.length || !D) return '';
    var open = D.all().filter(function (t) { return t.k === 'q' && !t.replies.length; }).length, worst = null;
    cs.forEach(function (c) { lectures(c).forEach(function (it, i) { var r = retention(c, it); if (!worst || r.drop > worst.r.drop) worst = { c: c, it: it, i: i, r: r }; }); });
    var beh = 0; cs.forEach(function (c) { beh += behind(roster(c)).length; });
    return '<section class="card glass stack in-dash" data-key="in-dash"><div class="sec-h"><h2>' + ic('chart') + L('نظرة سريعة على طلابك', 'Your students at a glance') + '</h2><a class="linkbtn" href="#insights">' + L('كل التحليلات', 'All insights') + '</a></div><div class="in-dash-g">' +
      '<a class="in-tile' + (open ? ' warn' : '') + '" href="#discuss"><span class="tile-ic k-gold">' + ic('help', 'l') + '</span><b class="num">' + n(open) + '</b><span class="xs muted">' + L('سؤال بانتظار ردك', 'questions awaiting you') + '</span></a>' +
      '<a class="in-tile" href="#insights"><span class="tile-ic k-rose">' + ic('users', 'l') + '</span><b class="num">' + n(beh) + '</b><span class="xs muted">' + L('طالب يحتاج متابعة', 'students need a nudge') + '</span></a>' +
      (worst ? '<a class="in-tile wide" href="#insights"><span class="tile-ic k-indigo">' + ic('trend', 'l') + '</span><span class="grow"><b class="small">' + L('أكبر انخفاض مشاهدة', 'Biggest viewing drop') + '</b><span class="xs muted">' + esc(T(worst.it.l.t)) + ' · <bdi dir="ltr">' + clock(worst.r.dropT) + '</bdi> (−' + n(worst.r.drop) + '%)</span></span>' + spark(worst.r.pct, worst.r.dropAt) + '</a>' : '') + '</div></section>';
  }

  function click(a, v) {
    switch (a) {
      case 'in-c': st.cid = v; st.open = null; S.open = null; H.haptic(); H.render(); return true;
      case 'in-lec': st.open = st.open === +v ? null : +v; H.haptic(); H.render(); return true;
      case 'in-nudge':
        var c = H.course(st.cid); st.nudged[v] = true;
        if (D && !/^s\d+$/.test(v)) D.nudge({ to: v, cid: st.cid, x: L('تابع دروسك في «' + T(c.t) + '» — أنت قريب من الهدف!', 'Keep going with “' + T(c.t) + '” — you’re close!'), link: '#course-' + st.cid });
        H.haptic('ok'); H.say('k-green', 'bell', '<b>' + L('أُرسل التذكير.', 'Reminder sent.') + '</b> ' + L('يصل الطالب كإشعار.', 'The student gets it as a notification.'), 3000); H.render(); return true;
    }
    return false;
  }
  return { page: page, dashCard: dashCard, click: click };
};

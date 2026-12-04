/* Pharmosia — lesson player page opened with a short-lived ticket (#t=…) from the Android app, the Telegram Mini App
   or the website. It runs in the phone's own browser engine, where YouTube plays without the "confirm you're not a bot"
   check that app web views get. Under the video: the lesson's chapters, discussion, the student's notes and the
   lecture questions — the same data and rules as in the app (/api/watch/lecture, acting for the ticket's owner).
   «Back to the lecture» returns to the exact lesson it came from: the app (Android intent), Telegram, or the website.
   Position is saved every 10 s and when leaving. */
'use strict';
(function () {
  var Y = 'https://www.youtube.com', H = location.hash;
  var T = (/(?:^|[#&])t=([A-Za-z0-9_-]{43})/.exec(H) || [])[1] || '';
  var FROM = (/(?:^|[#&])f=(app|tg|web)\b/.exec(H) || [])[1] || '';
  var PART = +((/(?:^|[#&])p=(\d{1,2})\b/.exec(H) || [])[1] || 0);
  var BACK = decodeURIComponent((/(?:^|[#&])b=([^&]*)/.exec(H) || [])[1] || '');
  if (!/^[A-Za-z0-9_-]{1,160}$/.test(BACK)) BACK = '';
  try {
    if (T) sessionStorage.setItem('ph.wt', JSON.stringify({ t: T, f: FROM, b: BACK, p: PART }));
    else { var sv = JSON.parse(sessionStorage.getItem('ph.wt') || 'null'); if (sv && typeof sv === 'object') { T = sv.t || ''; FROM = sv.f || ''; BACK = sv.b || ''; PART = +sv.p || 0; } }
  } catch (e) { /* */ }
  try { history.replaceState(null, '', location.pathname); } catch (e) { /* */ }
  var $ = function (id) { return document.getElementById(id); };
  var st = { t: 0, d: 0, saved: -1, playing: false, data: null, lec: null, tab: '', kind: 'q', busy: false, open: {} };
  function msg(html) { $('w-player').innerHTML = '<div class="w-msg">' + html + '</div>'; }
  function api(path, body, keep) {
    return fetch(path, { method: 'POST', credentials: 'omit', keepalive: !!keep, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ t: T }, body || {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function lec(op, data) { return api('/api/watch/lecture', { op: op, data: data || {} }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clock(s) { s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
  function ago(t) {
    var ms = typeof t === 'number' ? t * 1000 : Date.parse(String(t).replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(String(t)) ? '' : 'Z'));
    var m = Math.max(1, Math.round((Date.now() - ms) / 60000)); if (!isFinite(m)) return '';
    return m < 60 ? 'قبل ' + m + ' د' : m < 1440 ? 'قبل ' + Math.round(m / 60) + ' س' : 'قبل ' + Math.round(m / 1440) + ' يوم';
  }
  function toast(t) { var el = $('w-toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.k); toast.k = setTimeout(function () { el.hidden = true; }, 2600); }
  function cmd(f, a) { var fr = $('w-yt'); if (fr && fr.contentWindow) try { fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func: f, args: a || [] }), Y); } catch (e) { /* */ } }
  function seek(s) { cmd('seekTo', [s, true]); cmd('playVideo'); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); } }
  function save(keep) {
    if (!st.d || Math.abs(st.t - st.saved) < 3) return;
    st.saved = st.t; api('/api/watch/progress', { position: Math.floor(st.t), duration: Math.floor(st.d) }, keep).catch(function () { st.saved = -1; });
  }
  /* back to the exact lesson it came from */
  function backUrl(route) {
    var r = route || BACK || (st.data && st.data.app ? st.data.app.split('#')[1] : '') || 'home';
    // the app opens its own links (https …/app/), so this hands the lesson back to the running app
    if (FROM === 'app') return 'intent://' + location.host + '/app/index.html?back=' + encodeURIComponent(r) + '#Intent;scheme=https;package=com.pharmosia.app;S.browser_fallback_url=' + encodeURIComponent(location.origin + '/app/index.html#' + r) + ';end';
    if (FROM === 'tg') return 'https://t.me/Pharmoapp';
    return '/app/index.html#' + r;
  }
  function setBack() { $('w-back').href = backUrl(); }
  setBack();
  $('w-back').addEventListener('click', function () { save(true); });
  var expired = '<b>انتهت صلاحية رابط المشاهدة</b><span>ارجع إلى فارموسيا واضغط تشغيل مرة أخرى.</span><a href="' + esc(backUrl()) + '">العودة إلى فارموسيا</a>';
  if (!T) { msg(expired); return; }

  /* ---------- the panes under the video ---------- */
  function tabs() {
    var L = st.lec, t = (L && L.tools) || {}, out = [];
    if (st.data.chapters && st.data.chapters.length) out.push(['ch', 'الفصول', st.data.chapters.length]);
    if (L && (t.qa || L.owner)) out.push(['qa', 'النقاش', (L.threads || []).length]);
    if (L && t.notes && !L.owner) out.push(['notes', 'ملاحظاتي', (L.notes || []).length]);
    if (L && (L.questions || []).length) out.push(['quiz', 'أسئلة المحاضرة', L.questions.length]);
    out.push(['ai', 'المساعد', 0]);
    return out;
  }
  function drawTabs() {
    var ts = tabs(); if (!ts.length) return;
    if (!st.tab || !ts.some(function (x) { return x[0] === st.tab; })) st.tab = ts[0][0];
    $('w-tabs').hidden = false; $('w-pane').hidden = false;
    $('w-tabs').innerHTML = ts.map(function (x) { return '<button type="button" role="tab" data-tab="' + x[0] + '" aria-selected="' + (st.tab === x[0]) + '">' + x[1] + (x[2] ? ' <i>' + x[2] + '</i>' : '') + '</button>'; }).join('');
    drawPane();
  }
  function drawPane() {
    var p = $('w-pane'), L = st.lec || {}, d = st.data;
    if (st.tab === 'ch') {
      p.innerHTML = '<div class="w-chl">' + d.chapters.map(function (c, i) { return '<button type="button" class="w-c" data-at="' + (+c.at || 0) + '" data-i="' + i + '"><i>' + clock(c.at) + '</i><span>' + esc(c.title) + '</span></button>'; }).join('') + '</div>';
      markChapter(); return;
    }
    if (st.tab === 'qa') {
      var can = L.enrolled && !L.owner;
      var comp = can ? '<div class="w-comp"><div class="w-seg"><button type="button" data-kind="q" aria-pressed="' + (st.kind === 'q') + '">سؤال للأستاذ</button><button type="button" data-kind="c" aria-pressed="' + (st.kind === 'c') + '">تعليق</button></div>' +
        '<div class="w-row"><span class="w-av me">' + esc((d.viewer || '؟').trim().charAt(0)) + '</span><textarea id="w-text" rows="2" maxlength="1000" placeholder="' + (st.kind === 'q' ? 'اكتب سؤالك عن هذه المحاضرة…' : 'اكتب تعليقك…') + '">' + esc(st.draft || '') + '</textarea></div>' +
        '<div class="w-row end"><span class="w-hint">يصل للأستاذ، ويظهر ردّه هنا وفي التطبيق.</span><button type="button" class="w-btn" data-act="post"' + (st.busy ? ' disabled' : '') + '>نشر</button></div></div>' : L.owner ? '<p class="w-hint">أنت صاحب الكورس: ردّ على الأسئلة من الاستوديو في التطبيق.</p>' : '<p class="w-hint">النقاش للمشتركين في الكورس.</p>';
      var th = L.threads || [];
      function acts(kind, x, tid) {
        return '<div class="w-meta">' + ago(x.created_at) + ' · <button type="button" class="w-link' + (x.liked ? ' on' : '') + '" data-act="like" data-k="' + kind + '" data-id="' + esc(x.id) + '">' + (x.liked ? 'أعجبني' : 'إعجاب') + (x.likes ? ' ' + x.likes : '') + '</button>' + (L.can_post ? ' · <button type="button" class="w-link" data-act="rep" data-id="' + esc(tid) + '"' + (kind === 'r' ? ' data-to="' + esc(x.id) + '" data-name="' + esc(x.author) + '"' : '') + '>ردّ</button>' : '') + '</div>';
      }
      p.innerHTML = comp + (th.length ? '<div class="w-th">' + th.map(function (x) {
        var rs = x.replies || [], r = st.rep && st.rep.tid === x.id ? st.rep : null, answered = rs.some(function (y) { return y.instructor; });
        return '<article class="w-post"><div class="w-row"><span class="w-av' + (x.instructor ? ' t' : '') + '">' + esc(String(x.author || '؟').charAt(0)) + '</span><div class="w-bub"><div class="w-who"><b>' + esc(x.author) + '</b>' + (x.mine ? '<em>أنت</em>' : '') + (x.kind === 'q' ? '<span class="w-k ' + (answered ? 'ok' : 'q') + '">' + (answered ? 'أجاب الأستاذ' : 'سؤال') + '</span>' : '') + '</div><p dir="auto">' + esc(x.body) + '</p></div></div>' + acts('t', x, x.id) +
          (rs.length ? '<div class="w-reps">' + rs.map(function (y) { return '<div class="w-row"><span class="w-av sm' + (y.instructor ? ' t' : '') + '">' + esc(String(y.author || '؟').charAt(0)) + '</span><div class="w-bub' + (y.instructor ? ' t' : '') + '"><div class="w-who"><b>' + esc(y.author) + '</b>' + (y.instructor ? '<span class="w-k t">الأستاذ</span>' : '') + '</div><p dir="auto">' + (y.to ? '<span class="w-to">@' + esc(y.to) + '</span> ' : '') + esc(y.body) + '</p></div></div>' + acts('r', y, x.id).replace('class="w-meta"', 'class="w-meta in"'); }).join('') + '</div>' : '') +
          (r ? '<div class="w-rbox">' + (r.name ? '<span class="w-hint">ردّ على @' + esc(r.name) + '</span>' : '') + '<div class="w-row"><textarea id="w-rtext" rows="1" maxlength="1000" placeholder="اكتب ردّاً…">' + esc(r.text || '') + '</textarea><button type="button" class="w-btn" data-act="send" data-id="' + esc(x.id) + '"' + (st.busy ? ' disabled' : '') + '>ردّ</button></div></div>' : '') + '</article>';
      }).join('') + '</div>' : '<p class="w-empty">لا نقاش بعد' + (can ? ' — كن أول من يسأل.' : '.') + '</p>');
      return;
    }
    if (st.tab === 'notes') {
      var ns = (L.notes || []).slice().sort(function (a, b) { return a.at - b.at; });
      p.innerHTML = '<div class="w-comp"><div class="w-row"><span class="w-time" id="w-nt">' + clock(st.t) + '</span><textarea id="w-note" rows="2" maxlength="500" placeholder="ملاحظة عند هذه الدقيقة…">' + esc(st.ndraft || '') + '</textarea></div><div class="w-row end"><span class="w-hint">ملاحظاتك خاصة بك وتظهر في التطبيق أيضاً.</span><button type="button" class="w-btn" data-act="note"' + (st.busy ? ' disabled' : '') + '>حفظ</button></div></div>' +
        (ns.length ? '<div class="w-notes">' + ns.map(function (x) { return '<div class="w-nrow"><button type="button" class="w-c" data-at="' + x.at + '"><i>' + clock(x.at) + '</i></button><p dir="auto">' + esc(x.body) + '</p><button type="button" class="w-x" data-act="ndel" data-id="' + esc(x.id) + '" aria-label="حذف">✕</button></div>'; }).join('') + '</div>' : '<p class="w-empty">لا ملاحظات بعد. اكتب ما تريد تذكّره، وتُحفظ مع وقت الفيديو.</p>');
      return;
    }
    if (st.tab === 'quiz') {
      p.innerHTML = '<div class="w-qs">' + (L.questions || []).map(function (q, i) {
        var m = q.mine, opts = q.options || [];
        if (q.kind === 'sa') return '<div class="w-q"><b>' + (i + 1) + '. ' + esc(q.prompt) + '</b>' + (m ? '<p class="w-ans">إجابتك: ' + esc(m.text || '') + '</p>' + (q.explanation ? '<p class="w-exp">' + esc(q.explanation) + '</p>' : '') : '<textarea data-sa="' + esc(q.id) + '" rows="2" maxlength="2000" placeholder="اكتب إجابتك…"></textarea><button type="button" class="w-btn sm" data-act="sa" data-id="' + esc(q.id) + '">إرسال</button>') + '</div>';
        return '<div class="w-q"><b>' + (i + 1) + '. ' + esc(q.prompt) + '</b><div class="w-opts">' + opts.map(function (o, k) {
          var picked = m && (m.picks || []).indexOf(k) >= 0, right = m && (q.answer || []).indexOf(k) >= 0;
          return '<button type="button" class="w-opt' + (m ? (right ? ' ok' : picked ? ' no' : '') : '') + '" data-act="pick" data-id="' + esc(q.id) + '" data-k="' + k + '"' + (m ? ' disabled' : '') + '>' + esc(o) + '</button>';
        }).join('') + '</div>' + (m ? '<p class="w-exp">' + (m.correct ? '✅ إجابة صحيحة' : '❌ ليست صحيحة') + (q.explanation ? ' — ' + esc(q.explanation) : '') + '</p>' : q.kind === 'multi' ? '<span class="w-hint">اختر كل الإجابات الصحيحة ثم اضغط تأكيد.</span><button type="button" class="w-btn sm" data-act="multi" data-id="' + esc(q.id) + '">تأكيد</button>' : '') + '</div>';
      }).join('') + '</div>';
      return;
    }
    if (st.tab === 'ai') {
      p.innerHTML = '<div class="w-ai"><b>اسأل مساعد فارموسيا عن هذه المحاضرة</b><span>يفتح المساعد في التطبيق ومعه عنوان المحاضرة، ثم تعود للفيديو من نفس المكان.</span><a class="w-btn" href="' + esc(backUrl('assistant')) + '">افتح المساعد</a></div>';
    }
  }
  function markChapter() { var cs = document.querySelectorAll('.w-chl .w-c'), cur = -1; cs.forEach(function (b, i) { if (st.t >= +b.dataset.at) cur = i; }); cs.forEach(function (b, i) { b.classList.toggle('on', i === cur); }); }
  function loadLecture() { return lec('lesson').then(function (r) { if (r.ok) { st.lec = r.data; drawTabs(); } else if (!st.lec) drawTabs(); }); }

  $('w-tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; st.tab = b.dataset.tab; drawTabs(); });
  $('w-pane').addEventListener('input', function (e) { if (e.target.id === 'w-text') st.draft = e.target.value; if (e.target.id === 'w-note') st.ndraft = e.target.value; if (e.target.id === 'w-rtext' && st.rep) st.rep.text = e.target.value; });
  $('w-pane').addEventListener('click', function (e) {
    var at = e.target.closest('[data-at]'); if (at) { seek(+at.dataset.at); return; }
    var k = e.target.closest('[data-kind]'); if (k) { st.kind = k.dataset.kind; drawPane(); return; }
    var b = e.target.closest('[data-act]'); if (!b || st.busy) return;
    var a = b.dataset.act, id = b.dataset.id;
    if (a === 'rep') { st.rep = { tid: id, to: b.dataset.to || null, name: b.dataset.name || '', text: '' }; drawPane(); var rt = $('w-rtext'); if (rt) rt.focus(); return; }
    if (a === 'like') { lec('like', { kind: b.dataset.k, id: id }).then(function (r) { if (r.ok) loadLecture(); else toast('تعذّر الإعجاب'); }); return; }
    if (a === 'send') {
      var rb = (st.rep && st.rep.text || '').trim(); if (!rb) { toast('اكتب ردّك أولاً'); return; }
      st.busy = true; drawPane();
      lec('reply', { thread_id: id, body: rb, reply_to: st.rep.to }).then(function (r) { st.busy = false; if (!r.ok) { toast('تعذّر الإرسال'); drawPane(); return; } st.rep = null; toast('نُشر ردّك ✓'); loadLecture(); });
      return;
    }
    if (a === 'post') {
      var body = (st.draft || '').trim(); if (body.length < 2) { toast('اكتب سؤالك أو تعليقك أولاً'); return; }
      st.busy = true; drawPane();
      lec('thread', { lesson_id: st.data.lesson_id, kind: st.kind, body: body }).then(function (r) { st.busy = false; if (!r.ok) { toast(r.status === 429 ? 'وصلت حدّ اليوم، حاول غداً' : 'تعذّر النشر'); drawPane(); return; } st.draft = ''; toast(st.kind === 'q' ? 'وصل سؤالك للأستاذ ✓' : 'نُشر تعليقك ✓'); loadLecture(); });
      return;
    }
    if (a === 'note') {
      var nb = (st.ndraft || '').trim(); if (!nb) { toast('اكتب ملاحظتك أولاً'); return; }
      st.busy = true; drawPane();
      lec('note', { lesson_id: st.data.lesson_id, at: Math.floor(st.t), body: nb }).then(function (r) { st.busy = false; if (!r.ok) { toast('تعذّر الحفظ'); drawPane(); return; } st.ndraft = ''; toast('حُفظت الملاحظة عند ' + clock(st.t)); loadLecture(); });
      return;
    }
    if (a === 'ndel') { lec('note/delete', { id: id }).then(function () { loadLecture(); }); return; }
    if (a === 'pick') {
      var q = (st.lec.questions || []).find(function (x) { return x.id === id; }); if (!q) return;
      if (q.kind === 'multi') { b.classList.toggle('sel'); return; }
      lec('answer', { question_id: id, picks: [+b.dataset.k] }).then(function (r) { if (r.ok) loadLecture(); else toast('تعذّر الإرسال'); });
      return;
    }
    if (a === 'multi') {
      var ks = []; document.querySelectorAll('.w-opt.sel[data-id="' + id + '"]').forEach(function (x) { ks.push(+x.dataset.k); });
      if (!ks.length) { toast('اختر إجابة واحدة على الأقل'); return; }
      lec('answer', { question_id: id, picks: ks }).then(function (r) { if (r.ok) loadLecture(); else toast('تعذّر الإرسال'); });
      return;
    }
    if (a === 'sa') {
      var ta = document.querySelector('[data-sa="' + id + '"]'), tx = ta && ta.value.trim(); if (!tx) { toast('اكتب إجابتك أولاً'); return; }
      lec('answer', { question_id: id, text: tx }).then(function (r) { if (r.ok) loadLecture(); else toast('تعذّر الإرسال'); });
    }
  });

  /* ---------- open the lesson ---------- */
  api('/api/watch/open').then(function (r) {
    if (!r.ok) {
      var e = r.data && r.data.error;
      msg(e === 'ticket_expired' ? expired : e === 'no_access' ? '<b>هذه المحاضرة للمشتركين</b><span>فعّل اشتراكك في الكورس من فارموسيا.</span><a href="' + esc(backUrl()) + '">العودة إلى فارموسيا</a>' : '<b>تعذّر فتح المحاضرة</b><span>تحقّق من الإنترنت ثم أعد المحاولة.</span><a href="#" id="w-retry">إعادة المحاولة</a>');
      var rt = $('w-retry'); if (rt) rt.addEventListener('click', function (ev) { ev.preventDefault(); location.reload(); });
      return;
    }
    var d = st.data = r.data;
    document.title = d.lesson + ' — فارموسيا';
    $('w-course').textContent = d.course; $('w-lesson').textContent = d.lesson + ' · ' + d.instructor;
    setBack();
    st.vids = (d.videos && d.videos.length ? d.videos : [{ youtube: d.youtube, title: null }]); st.part = Math.min(PART, st.vids.length - 1);
    var start = d.position > 5 && st.vids.length === 1 ? Math.floor(d.position) : 0; st.t = start;
    play(st.part, start);
    drawParts(); drawTabs(); loadLecture();
    // the viewer's name drifts slowly over the video (screen recordings stay traceable)
    var pos = [[10, 6], [70, 8], [40, 60], [12, 78], [62, 44]], k = 0;
    setInterval(function () { var w = $('w-wm'); if (!w) return; k = (k + 1) % pos.length; w.style.setProperty('top', pos[k][0] + '%'); w.style.setProperty('inset-inline-start', pos[k][1] + '%'); }, 20000);
  }, function () { msg('<b>تعذّر الاتصال</b><span>تحقّق من الإنترنت ثم أعد المحاولة.</span>'); });
  function play(part, start) {
    var d = st.data, yt = st.vids[part].youtube; st.part = part; st.started = false; st.d = 0;
    var src = Y + '/embed/' + encodeURIComponent(yt) + '?enablejsapi=1&playsinline=1&rel=0&modestbranding=1&autoplay=1&fs=1&iv_load_policy=3&start=' + start + '&origin=' + encodeURIComponent(location.origin) + '&widget_referrer=' + encodeURIComponent(location.origin);
    $('w-player').innerHTML = '<iframe id="w-yt" title="' + esc(d.lesson) + '" src="' + src + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><span class="w-wm" id="w-wm">' + esc(d.viewer) + '</span>';
    $('w-yt').addEventListener('load', function () { try { this.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'w-yt', channel: 'widget' }), Y); } catch (e) { /* */ } });
    $('w-yta').href = Y + '/watch?v=' + encodeURIComponent(yt) + (start ? '&t=' + start + 's' : '');
    clearTimeout(st.helpT); $('w-help').hidden = true; st.helpT = setTimeout(function () { if (!st.started) $('w-help').hidden = false; }, 12000);
  }
  function drawParts() {
    var el = $('w-parts'); if (!el) return;
    if (!st.vids || st.vids.length < 2) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = '<b>فيديوهات الموضوع <i>' + (st.part + 1) + ' / ' + st.vids.length + '</i></b><div class="w-pl">' + st.vids.map(function (v, i) { return '<button type="button" class="w-pt' + (i === st.part ? ' on' : '') + '" data-part="' + i + '"><img src="https://i.ytimg.com/vi/' + encodeURIComponent(v.youtube) + '/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span><i>الجزء ' + (i + 1) + '</i>' + esc(v.title || ('الجزء ' + (i + 1))) + '</span></button>'; }).join('') + '</div>';
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-part]'); if (!b) return; var i = +b.dataset.part; if (i === st.part) return; save(); play(i, 0); drawParts(); try { sessionStorage.setItem('ph.wt', JSON.stringify({ t: T, f: FROM, b: BACK, p: i })); } catch (x) { /* */ } try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { /* */ } });
  window.addEventListener('message', function (e) {
    if (e.origin !== Y) return;
    var m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!m || m.event !== 'infoDelivery' || !m.info) return;
    if (m.info.duration) st.d = m.info.duration;
    if (typeof m.info.currentTime === 'number') { st.t = m.info.currentTime; var nt = $('w-nt'); if (nt) nt.textContent = clock(st.t); }
    if (m.info.playerState !== undefined) { st.playing = m.info.playerState === 1; if (st.playing) { st.started = true; $('w-help').hidden = true; } if (m.info.playerState === 2 || m.info.playerState === 0) save(); }
    markChapter();
  });
  setInterval(function () { if (st.playing) save(); }, 10000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') save(true); });
  window.addEventListener('pagehide', function () { save(true); });
})();

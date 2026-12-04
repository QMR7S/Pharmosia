/* Pharmosia — Studio authoring in live mode (I2c).
   Inside the live course editor: lesson tools for the course, and an inline panel under each lesson with
   Questions (MCQ / multiple answers / short answer), Chapters and the lesson's Discussion (reply / hide).
   Everything is saved through /api/lecture/*; the server re-validates and audits every change. */
'use strict';
(function () {
  window.PH_LAUTH = function (H) {
    var S = H.S, L = H.L, esc = H.esc, ic = H.ic, n = H.n;
    function A() { return window.PH_API; }
    function get(p) { return A().call(p); }
    function post(p, b) { return A().call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
    var st = { yt: {}, up: null, course: {}, lesson: {}, open: null, tab: 'md', qs: null, ch: null, reply: {}, busy: false, err: '', editing: null };
    var TYPES = [['mcq', 'quiz', ['اختيار من متعدد', 'Multiple choice']], ['multi', 'checkc', ['إجابات متعددة', 'Multiple answers']], ['sa', 'edit', ['إجابة قصيرة', 'Short answer']]];
    var TOOLS = [['quiz', 'quiz', ['أسئلة المحاضرة', 'Lecture questions']], ['notes', 'edit', ['ملاحظات الطالب', 'Student notes']], ['qa', 'msg', ['النقاش والأسئلة', 'Discussion']], ['files', 'file', ['الملفات', 'Files']], ['download', 'download', ['التنزيل للمشاهدة دون إنترنت', 'Offline download']]];
    function clock(s) { s = Math.max(0, s | 0); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
    function secs(v) { var m = /^\s*(\d{1,3})(?::([0-5]?\d))?\s*$/.exec(String(v || '')); return m ? (+m[1]) * (m[2] === undefined ? 1 : 60) + (m[2] === undefined ? 0 : +m[2]) : null; }
    function done(msg) { st.busy = false; st.err = ''; H.haptic('ok'); if (msg) H.say('k-green', 'checkc', msg, 2600); H.render(); }
    function fail(r) { st.busy = false; st.err = r && r.data && r.data.error === 'invalid_question' ? L('سؤال غير مكتمل: تأكد من النص والخيارات والإجابة الصحيحة.', 'A question is incomplete: check its text, options and correct answer.') : L('تعذّر الحفظ. حاول مرة أخرى.', 'Couldn’t save. Please try again.'); H.haptic('err'); H.render(); }

    function loadCourse(cid) { if (st.course[cid] === 'loading') return; st.course[cid] = 'loading'; get('/api/lecture/course?id=' + encodeURIComponent(cid)).then(function (r) { st.course[cid] = r.ok ? r.data : { error: true }; H.render(); }); }
    function loadLesson(lid) { st.lesson[lid] = 'loading'; return get('/api/lecture/lesson?id=' + encodeURIComponent(lid)).then(function (r) { st.lesson[lid] = r.ok ? r.data : { error: true }; if (st.open === lid) { st.qs = null; st.ch = null; } H.render(); }); }
    function draftQs(d) { return (d.questions || []).map(function (x) { return { id: x.id, kind: x.kind, prompt: x.prompt, options: (x.options || []).slice(), answer: x.kind === 'sa' ? (x.answer || '') : (x.answer || []).slice(), explanation: x.explanation || '', stats: x.stats }; }); }

    /* ---- course tools ---- */
    function toolsBlock(cid) {
      var c = st.course[cid]; if (!c) { loadCourse(cid); return ''; }
      if (c === 'loading' || c.error) return '';
      var t = c.tools, ed = c.editable;
      return '<section class="card glass stack la-tools" data-key="la-tools"><h2>' + ic('sliders') + L('أدوات الدرس للطلاب', 'Lesson tools for students') + '</h2>' +
        TOOLS.map(function (x) { return '<label class="sw-row"><span class="grow"><b>' + ic(x[1], 's') + ' ' + H.tx(x[2]) + '</b></span><span class="sw"><input type="checkbox" data-la-tool="' + x[0] + '"' + (t[x[0]] ? ' checked' : '') + (ed ? '' : ' disabled') + '><span class="tr"></span></span></label>'; }).join('') +
        '<div class="set-row"><span class="grow"><b>' + L('أنواع الأسئلة المسموحة', 'Allowed question types') + '</b></span><div class="row wrap">' + TYPES.map(function (x) { var on = (t.qtypes || []).indexOf(x[0]) >= 0; return '<button type="button" class="chip sm" data-act="la-qtype" data-v="' + x[0] + '" aria-pressed="' + on + '"' + (ed ? '' : ' disabled') + '>' + H.tx(x[2]) + '</button>'; }).join('') + '</div></div>' +
        '<p class="xs muted">' + L('الإيقاف يطبَّق على الخادم فوراً: لا يستطيع الطالب الإجابة أو الكتابة في أداة متوقفة.', 'Applies on the server at once: students can’t answer or post in a tool that is off.') + '</p></section>';
    }
    function counts(cid, lid) { var c = st.course[cid]; return c && c.lessons ? c.lessons.find(function (x) { return x.id === lid; }) : null; }
    /* a small badge row on each lesson */
    function badges(cid, lid) {
      var x = counts(cid, lid); if (!x) return '';
      return '<span class="la-b">' + (x.questions ? '<i class="k-indigo">' + ic('quiz', 's') + n(x.questions) + '</i>' : '') + (x.chapters ? '<i class="k-sky">' + ic('list', 's') + n(x.chapters) + '</i>' : '') + (x.waiting ? '<i class="k-gold">' + ic('msg', 's') + n(x.waiting) + '</i>' : '') + '</span>';
    }

    /* ---- inline lesson panel ---- */
    function panel(cid, l) {
      if (st.open !== l.id) return '';
      var d = st.lesson[l.id];
      if (!d || d === 'loading') { if (!d) loadLesson(l.id); return '<div class="la-panel reveal" data-key="la-p-' + l.id + '"><p class="small muted">' + L('جارٍ التحميل…', 'Loading…') + '</p></div>'; }
      if (d.error) return '<div class="la-panel" data-key="la-p-' + l.id + '"><p class="err">' + ic('warn') + L('تعذّر تحميل الدرس.', 'Couldn’t load the lesson.') + '</p></div>';
      var c = st.course[cid] || {}, ed = c.editable !== false, waiting = (d.threads || []).filter(function (t) { return t.kind === 'q' && !t.hidden && !(t.replies || []).some(function (r) { return r.instructor; }); }).length;
      var tabs = [['md', 'video', L('الفيديو والملفات', 'Video & files'), (d.files || []).length + (d.media && d.media.youtube ? 1 : 0)], ['qs', 'quiz', L('الأسئلة', 'Questions'), (d.questions || []).length], ['ch', 'list', L('الفصول', 'Chapters'), (d.chapters || []).length], ['qa', 'msg', L('النقاش', 'Discussion'), waiting]];
      var body = st.tab === 'md' ? media(d, l.id) : st.tab === 'ch' ? chapters(d, ed) : st.tab === 'qa' ? discussion(d) : questions(d, ed, c.tools || {});
      return '<div class="la-panel reveal" data-key="la-p-' + l.id + '"><div class="lt-tabs fixed" role="tablist">' + tabs.map(function (t) { var on = st.tab === t[0]; return '<button type="button" role="tab" class="lt-t' + (on ? ' on' : '') + '" data-act="la-tab" data-v="' + t[0] + '" aria-selected="' + on + '">' + ic(t[1], 's') + '<span>' + t[2] + '</span>' + (t[3] ? '<i class="num">' + n(t[3]) + '</i>' : '') + '</button>'; }).join('') + '</div>' +
        (ed ? '' : '<div class="alert k-indigo"><span class="ic">' + ic('lock') + '</span><div class="small">' + L('الكورس قيد المراجعة؛ الأسئلة والفصول للقراءة فقط الآن.', 'The course is under review; questions and chapters are read-only for now.') + '</div></div>') +
        body + (st.err ? '<p class="err" role="alert">' + ic('warn') + esc(st.err) + '</p>' : '') + '</div>';
    }
    /* ---- Phase 2: the lecture video (unlisted YouTube) and files (PDF / images in free storage) ---- */
    function ytId(v) { var s = String(v || '').trim(); if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s; var m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/.exec(s); return m ? m[1] : ''; }
    function size(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
    /* the topic's videos: several parts in order, each with an optional title (first = the lesson's main video) */
    function savedVids(d) { return ((d.media && d.media.videos) || []).map(function (v) { return { u: 'https://youtu.be/' + v.youtube, t: v.title || '' }; }); }
    function vidsOf(d, lid) { if (!st.vids) st.vids = {}; if (!st.vids[lid]) st.vids[lid] = savedVids(d); if (!st.vids[lid].length) st.vids[lid].push({ u: '', t: '' }); return st.vids[lid]; }
    function vidsKey(list) { return JSON.stringify(list.filter(function (v) { return v.u.trim(); }).map(function (v) { return [ytId(v.u), (v.t || '').trim()]; })); }
    function videosSec(d, lid) {
      var list = vidsOf(d, lid), saved = savedVids(d), dirty = vidsKey(list) !== vidsKey(saved), bad = list.some(function (v) { return v.u.trim() && !ytId(v.u); });
      return '<div class="la-sec la-vids"><div class="row between"><b class="small">' + ic('video', 's') + ' ' + L('فيديوهات الموضوع', 'Topic videos') + ' <span class="xs muted">(' + n(list.filter(function (v) { return ytId(v.u); }).length) + '/20)</span></b></div>' +
        '<p class="xs muted">' + L('أضف فيديو أو أكثر لنفس الموضوع (أجزاء بالترتيب). ارفع كل فيديو على يوتيوب بخصوصية «غير مدرج» (Unlisted) والصق رابطه. يظهر للطالب بأسماء الأجزاء، وعليه اسمه كعلامة مائية.', 'Add one or more videos for this topic (parts, in order). Upload each to YouTube as Unlisted and paste its link. Students see the part names, with their name as a watermark.') + '</p>' +
        '<div class="la-vlist">' + list.map(function (v, i) {
          var id = ytId(v.u);
          return '<div class="la-v" data-key="lv-' + lid + '-' + i + '"><div class="la-vh"><span class="la-vn num">' + n(i + 1) + '</span><input data-la-vt="' + i + '" data-lid="' + lid + '" value="' + esc(v.t) + '" maxlength="120" placeholder="' + L('عنوان الجزء (اختياري) — مثل: الجزء الأول', 'Part title (optional) — e.g. Part one') + '"><span class="la-vb"><button type="button" class="ibtn sm" data-act="la-vup" data-v="' + i + '"' + (i ? '' : ' disabled') + ' aria-label="' + L('للأعلى', 'Up') + '">' + ic('chevu', 's') + '</button><button type="button" class="ibtn sm" data-act="la-vdn" data-v="' + i + '"' + (i < list.length - 1 ? '' : ' disabled') + ' aria-label="' + L('للأسفل', 'Down') + '">' + ic('chev', 's') + '</button><button type="button" class="ibtn sm k-rose" data-act="la-vdel" data-v="' + i + '" aria-label="' + L('حذف', 'Remove') + '">' + ic('trash', 's') + '</button></span></div>' +
            '<div class="fld">' + ic('link') + '<input' + (i === 0 ? ' id="la-yt"' : '') + ' data-la-v="' + i + '" data-lid="' + lid + '" class="ltr" dir="ltr" inputmode="url" placeholder="https://youtu.be/…" value="' + esc(v.u) + '"></div>' +
            (v.u.trim() && !id ? '<p class="err xs" role="alert">' + ic('warn') + L('هذا ليس رابط فيديو يوتيوب.', 'That isn’t a YouTube video link.') + '</p>' : '') +
            (id ? (st.ytPlay === id + ':' + i
              ? '<div class="la-yt-player"><iframe title="' + L('معاينة الفيديو', 'Video preview') + '" src="https://www.youtube.com/embed/' + id + '?rel=0&modestbranding=1&playsinline=1&autoplay=1&origin=' + encodeURIComponent(location.origin) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>'
              : '<button type="button" class="la-yt-prev" data-act="la-ytplay" data-v="' + id + ':' + i + '" aria-label="' + L('تشغيل المعاينة', 'Play preview') + '"><span class="la-yt-thumb"><img src="https://i.ytimg.com/vi/' + id + '/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><i class="la-yt-play">' + ic('play') + '</i></span><span class="xs muted">' + L('معاينة', 'Preview') + '</span></button>') : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="row wrap">' + (list.length < 20 ? '<button type="button" class="btn sm" data-act="la-vadd" data-v="' + lid + '">' + ic('plus', 's') + L('إضافة فيديو', 'Add a video') + '</button>' : '') + '<span class="grow"></span>' +
        (dirty && !bad ? '<button type="button" class="gbtn sm" data-act="la-ytsave" data-v="' + lid + '"' + (st.busy ? ' disabled' : '') + '>' + ic('check', 's') + L('حفظ الفيديوهات', 'Save videos') + '</button>' : !dirty && saved.length ? H.pill('k-green', 'check', saved.length > 1 ? L('حُفظت ' + n(saved.length) + ' فيديوهات', saved.length + ' videos saved') : L('الفيديو محفوظ', 'Video saved')) : '') + '</div></div>';
    }
    function media(d, lid) {
      var cur = d.media && d.media.youtube || '', val = st.yt[lid] !== undefined ? st.yt[lid] : (cur ? 'https://youtu.be/' + cur : ''), id = ytId(val), dirty = (id || '') !== cur;
      var fs = d.files || [], up = st.up && st.up.lid === lid ? st.up : null;
      return '<div class="la-media stack">' +
        videosSec(d, lid) +
        '<div class="la-sec"><b class="small">' + ic('file', 's') + ' ' + L('ملفات المحاضرة', 'Lecture files') + ' <span class="xs muted">(' + n(fs.length) + '/10)</span></b>' +
        '<p class="xs muted">' + L('PDF أو صور (PNG وJPG وWebP) حتى ٢٠ ميغابايت للملف. يفتحها الطالب داخل التطبيق فقط مع علامة مائية باسمه.', 'PDF or images (PNG, JPG, WebP) up to 20 MB each. Students open them inside the app only, with their name as a watermark.') + '</p>' +
        (fs.length ? '<div class="la-files">' + fs.map(function (f) { return '<div class="li"><span class="ft ' + (/^image/.test(f.mime) ? 'img">' + L('صورة', 'IMG') : 'pdf">PDF') + '</span><span class="t"><b dir="auto">' + esc(f.name) + '</b><span>' + size(f.size) + '</span></span><button type="button" class="ibtn sm" data-act="la-fview" data-v="' + f.id + '" aria-label="' + L('عرض', 'View') + '">' + ic('eye', 's') + '</button><button type="button" class="ibtn sm" data-act="la-fdel" data-v="' + f.id + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button></div>'; }).join('') + '</div>' : '') +
        (up ? '<div class="la-up"><span class="xs">' + esc(up.name) + '</span><div class="bar"><i class="pct-' + Math.round(up.pct / 5) * 5 + '"></i></div><span class="xs num">' + up.pct + '%</span></div>' : '') +
        (fs.length < 10 && !up ? '<label class="btn sm la-upbtn">' + ic('upload', 's') + L('إضافة ملف', 'Add a file') + '<input type="file" class="sr" data-la-file="' + lid + '" accept="application/pdf,image/png,image/jpeg,image/webp" multiple></label>' : '') + '</div></div>';
    }
    function uploadNext(lid, list) {
      var f = list.shift(); if (!f) { st.up = null; loadLesson(lid); var cid = st.lesson[lid] && st.lesson[lid].course_id; if (cid) loadCourse(cid); return; }
      if (f.size > 20 * 1048576) { H.say('k-red', 'warn', esc(f.name) + ' — ' + L('أكبر من ٢٠ ميغابايت.', 'is over 20 MB.')); return uploadNext(lid, list); }
      st.up = { lid: lid, name: f.name, pct: 0 }; H.render();
      var x = new XMLHttpRequest();
      x.open('POST', '/api/lecture/file/upload?lesson_id=' + encodeURIComponent(lid) + '&name=' + encodeURIComponent(f.name.replace(/\.[a-z0-9]{2,5}$/i, '')));
      x.withCredentials = true; x.setRequestHeader('Content-Type', f.type || 'application/octet-stream');
      x.upload.onprogress = function (e) { if (e.lengthComputable && st.up) { var p = Math.round(e.loaded / e.total * 100); if (p !== st.up.pct) { st.up.pct = p; H.render(); } } };
      x.onload = function () {
        var ok = x.status === 201, e = ''; try { e = JSON.parse(x.responseText).error || ''; } catch (y) { /* */ }
        if (!ok) H.say('k-red', 'warn', esc(f.name) + ' — ' + ({ unsupported_type: L('النوع غير مدعوم (PDF أو PNG أو JPG أو WebP فقط).', 'unsupported type (PDF, PNG, JPG or WebP only).'), too_large: L('أكبر من ٢٠ ميغابايت.', 'over 20 MB.'), too_many_files: L('وصل الدرس إلى ١٠ ملفات.', 'the lesson already has 10 files.'), storage_unavailable: L('التخزين غير متاح الآن.', 'storage is unavailable right now.') }[e] || L('تعذّر الرفع.', 'upload failed.')), 5000);
        else H.haptic('ok');
        uploadNext(lid, list);
      };
      x.onerror = function () { H.say('k-red', 'warn', esc(f.name) + ' — ' + L('انقطع الاتصال أثناء الرفع.', 'the connection dropped during upload.')); uploadNext(lid, list); };
      x.send(f);
    }
    function questions(d, ed, tools) {
      if (!st.qs) st.qs = draftQs(d);
      var allowed = tools.qtypes || ['mcq', 'multi', 'sa'];
      var list = st.qs.map(function (q, i) {
        var open = st.editing === i, ty = TYPES.find(function (t) { return t[0] === q.kind; }) || TYPES[0];
        var stat = q.stats && q.stats.answered ? '<span class="xs muted">' + L(n(q.stats.answered) + ' إجابة · ' + n(Math.round(q.stats.correct / q.stats.answered * 100)) + '% صحيحة', q.stats.answered + ' answers · ' + Math.round(q.stats.correct / q.stats.answered * 100) + '% right') + '</span>' : '';
        var head = '<div class="la-qh"><span class="num la-qn">' + n(i + 1) + '</span><span class="grow"><span class="xs muted">' + H.tx(ty[2]) + '</span><b class="small d-block" dir="auto">' + esc(q.prompt || L('سؤال جديد', 'New question')) + '</b>' + stat + '</span>' +
          (ed ? '<button type="button" class="ibtn xs" data-act="la-qup" data-v="' + i + '" aria-label="' + L('للأعلى', 'Move up') + '"' + (i ? '' : ' disabled') + '>' + ic('chevu', 's') + '</button><button type="button" class="ibtn xs" data-act="la-qedit" data-v="' + i + '" aria-expanded="' + open + '" aria-label="' + L('تعديل', 'Edit') + '">' + ic('edit', 's') + '</button><button type="button" class="ibtn xs" data-act="la-qdel" data-v="' + i + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button>' : '') + '</div>';
        if (!open || !ed) return '<div class="la-q" data-key="la-q' + i + '">' + head + '</div>';
        var form = '<div class="la-qf stack">' + H.seg('la-qkind', q.kind, TYPES.filter(function (t) { return allowed.indexOf(t[0]) >= 0 || t[0] === q.kind; }).map(function (t) { return [t[0], H.tx(t[2])]; })) +
          '<div class="fld ta"><textarea dir="auto" data-la-q="prompt" data-i="' + i + '" rows="2" maxlength="1000" placeholder="' + L('نص السؤال', 'Question text') + '">' + esc(q.prompt) + '</textarea></div>';
        if (q.kind === 'sa') form += '<div class="field"><span class="lab">' + L('الإجابة النموذجية (تظهر للطالب بعد إجابته)', 'Model answer (shown after the student answers)') + '</span><div class="fld ta"><textarea dir="auto" data-la-q="answer" data-i="' + i + '" rows="2" maxlength="2000">' + esc(q.answer) + '</textarea></div></div>';
        else form += '<span class="lab">' + (q.kind === 'multi' ? L('الخيارات — حدّد كل الإجابات الصحيحة', 'Options — tick every correct answer') : L('الخيارات — حدّد الإجابة الصحيحة', 'Options — tick the correct answer')) + '</span>' + q.options.map(function (o, j) {
            var ok = q.answer.indexOf(j) >= 0;
            return '<div class="la-opt"><button type="button" class="la-ok' + (ok ? ' on' : '') + '" data-act="la-ans" data-v="' + i + ':' + j + '" role="' + (q.kind === 'multi' ? 'checkbox' : 'radio') + '" aria-checked="' + ok + '" aria-label="' + L('صحيحة', 'Correct') + '">' + ic('check', 's') + '</button><div class="fld grow"><input dir="auto" data-la-o="' + i + ':' + j + '" value="' + esc(o) + '" maxlength="300" placeholder="' + L('الخيار ', 'Option ') + (j + 1) + '"></div>' + (q.options.length > 2 ? '<button type="button" class="ibtn xs" data-act="la-odel" data-v="' + i + ':' + j + '" aria-label="' + L('حذف الخيار', 'Remove option') + '">' + ic('x', 's') + '</button>' : '') + '</div>';
          }).join('') + (q.options.length < 8 ? '<button type="button" class="linkbtn small" data-act="la-oadd" data-v="' + i + '">' + ic('plus', 's') + L('أضف خياراً', 'Add an option') + '</button>' : '');
        form += '<div class="field"><span class="lab">' + L('التوضيح (اختياري — يظهر بعد الإجابة)', 'Explanation (optional — shown after answering)') + '</span><div class="fld ta"><textarea dir="auto" data-la-q="explanation" data-i="' + i + '" rows="2" maxlength="2000">' + esc(q.explanation) + '</textarea></div></div></div>';
        return '<div class="la-q open" data-key="la-q' + i + '">' + head + form + '</div>';
      }).join('');
      return '<div class="stack">' + (list || '<p class="small muted">' + L('لا أسئلة بعد. أضف أول سؤال ليظهر للطلاب تحت المحاضرة.', 'No questions yet. Add the first one; students see it under the lecture.') + '</p>') +
        (ed ? '<div class="row wrap la-acts">' + (st.qs.length < 50 ? '<button type="button" class="btn sm" data-act="la-qadd">' + ic('plus', 's') + L('أضف سؤالاً', 'Add a question') + '</button>' : '') + '<span class="grow"></span><button type="button" class="gbtn sm" data-act="la-qsave"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ الأسئلة', 'Save questions') + '</button></div>' +
          '<p class="xs muted">' + L('الإجابات الصحيحة لا تُرسل للطالب إلا بعد أن يجيب. حذف سؤال يخفيه عن الطلاب ويحفظ إجاباتهم السابقة.', 'Correct answers reach a student only after they answer. Deleting a question hides it and keeps past answers.') + '</p>' : '') + '</div>';
    }
    function chapters(d, ed) {
      if (!st.ch) st.ch = (d.chapters || []).map(function (x) { return { t: clock(x.at), title: x.title }; });
      return '<div class="stack">' + (st.ch.length ? st.ch.map(function (x, i) { return '<div class="la-ch"><div class="fld la-time"><input data-la-ch="t" data-i="' + i + '" value="' + esc(x.t) + '" class="ltr num" dir="ltr" inputmode="numeric" maxlength="6" placeholder="0:00"' + (ed ? '' : ' disabled') + '></div><div class="fld grow"><input dir="auto" data-la-ch="title" data-i="' + i + '" value="' + esc(x.title) + '" maxlength="120" placeholder="' + L('عنوان الفصل', 'Chapter title') + '"' + (ed ? '' : ' disabled') + '></div>' + (ed ? '<button type="button" class="ibtn xs" data-act="la-chdel" data-v="' + i + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button>' : '') + '</div>'; }).join('') : '<p class="small muted">' + L('قسّم المحاضرة إلى فصول ليقفز الطالب للجزء الذي يحتاجه.', 'Split the lecture into chapters so students can jump to what they need.') + '</p>') +
        (ed ? '<div class="row wrap la-acts">' + (st.ch.length < 30 ? '<button type="button" class="btn sm" data-act="la-chadd">' + ic('plus', 's') + L('أضف فصلاً', 'Add a chapter') + '</button>' : '') + '<span class="grow"></span><button type="button" class="gbtn sm" data-act="la-chsave"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ الفصول', 'Save chapters') + '</button></div><p class="xs muted">' + L('الوقت بصيغة دقائق:ثوانٍ، مثل 12:30.', 'Time as minutes:seconds, e.g. 12:30.') + '</p>' : '') + '</div>';
    }
    function discussion(d) {
      var FD = H.FEED || (H.FEED = window.PH_FEED ? window.PH_FEED(H) : null);
      return FD ? FD.render(d, { owner: true }) : '';
    }

    function validate(list) {
      for (var i = 0; i < list.length; i++) {
        var q = list[i], bad = String(q.prompt || '').trim().length < 3;
        if (!bad && q.kind === 'sa') bad = !String(q.answer || '').trim();
        if (!bad && q.kind !== 'sa') bad = q.options.length < 2 || q.options.some(function (o) { return !String(o).trim(); }) || !q.answer.length || (q.kind === 'mcq' && q.answer.length !== 1);
        if (bad) return i;
      }
      return -1;
    }
    function click(a, v, b) {
      var p, q, cid;
      switch (a) {
        case 'la-open': st.vids = {}; st.open = st.open === v ? null : v; st.tab = 'md'; st.qs = null; st.ch = null; st.err = ''; st.editing = null; if (st.open) loadLesson(v); H.haptic(); H.render(); return true;
        case 'la-tab': st.tab = v; st.err = ''; H.haptic(); H.render(); return true;
        case 'la-ytplay': st.ytPlay = v; H.render(); return true;
        case 'la-ytsave':
          var vl = ((st.vids || {})[v] || []).filter(function (x) { return x.u.trim(); }).map(function (x) { return { youtube: ytId(x.u), title: (x.t || '').trim() || null }; });
          if (vl.some(function (x) { return !x.youtube; })) { H.haptic('err'); return true; }
          st.busy = true; H.render();
          post('/api/lecture/videos', { lesson_id: v, videos: vl }).then(function (r) { if (!r.ok) return fail(r); var dd = st.lesson[v]; if (dd) { dd.media = dd.media || {}; dd.media.videos = r.data.videos; dd.media.youtube = r.data.videos[0] ? r.data.videos[0].youtube : null; } if (st.vids) delete st.vids[v]; done(r.data.videos.length ? (r.data.videos.length > 1 ? L('حُفظت ' + n(r.data.videos.length) + ' فيديوهات للموضوع.', r.data.videos.length + ' videos saved.') : L('حُفظ فيديو المحاضرة.', 'Lecture video saved.')) : L('أُزيلت الفيديوهات.', 'Videos removed.')); });
          return true;
        case 'la-vadd': if (st.vids && st.vids[v] && st.vids[v].length < 20) { st.vids[v].push({ u: '', t: '' }); H.haptic(); H.render('[data-la-v="' + (st.vids[v].length - 1) + '"][data-lid="' + v + '"]'); } return true;
        case 'la-vup': case 'la-vdn': case 'la-vdel':
          var vlist = st.vids && st.vids[st.open]; if (!vlist) return true; var vi = +v;
          if (a === 'la-vdel') { vlist.splice(vi, 1); if (!vlist.length) vlist.push({ u: '', t: '' }); }
          else { var vj = vi + (a === 'la-vup' ? -1 : 1); if (vj < 0 || vj >= vlist.length) return true; var vx = vlist[vi]; vlist[vi] = vlist[vj]; vlist[vj] = vx; }
          H.haptic(); H.render(); return true;
        case 'la-fdel':
          if (st.busy) return true; st.busy = true; H.render();
          post('/api/lecture/file/delete', { file_id: v }).then(function (r) { if (!r.ok) return fail(r); loadLesson(st.open); done(L('حُذف الملف.', 'File deleted.')); });
          return true;
        case 'la-fview':
          var dl = st.lesson[st.open], fv = dl && (dl.files || []).find(function (x) { return x.id === v; }); if (fv && window.PH_FILEVIEW) PH_FILEVIEW.open(fv, L('معاينة الأستاذ', 'Instructor preview'));
          return true;
        case 'la-qadd': st.qs.push({ id: null, kind: 'mcq', prompt: '', options: ['', ''], answer: [], explanation: '' }); st.editing = st.qs.length - 1; H.haptic(); H.render('[data-la-q=prompt][data-i="' + st.editing + '"]'); return true;
        case 'la-qedit': st.editing = st.editing === +v ? null : +v; H.haptic(); H.render(); return true;
        case 'la-qdel': st.qs.splice(+v, 1); st.editing = null; H.haptic(); H.render(); return true;
        case 'la-qup': p = +v; if (p > 0) { q = st.qs[p]; st.qs[p] = st.qs[p - 1]; st.qs[p - 1] = q; } st.editing = null; H.haptic(); H.render(); return true;
        case 'la-qkind': q = st.qs[st.editing]; if (!q) return true; q.kind = v; if (v === 'sa') { q.answer = typeof q.answer === 'string' ? q.answer : ''; q.options = []; } else { if (!Array.isArray(q.answer)) q.answer = []; if (q.options.length < 2) q.options = ['', '']; if (v === 'mcq' && q.answer.length > 1) q.answer = q.answer.slice(0, 1); } H.haptic(); H.render(); return true;
        case 'la-ans': p = v.split(':'); q = st.qs[+p[0]]; var j = +p[1]; if (q.kind === 'mcq') q.answer = [j]; else { var k = q.answer.indexOf(j); if (k >= 0) q.answer.splice(k, 1); else q.answer.push(j); } H.haptic(); H.render(); return true;
        case 'la-oadd': q = st.qs[+v]; if (q.options.length < 8) q.options.push(''); H.haptic(); H.render('[data-la-o="' + v + ':' + (q.options.length - 1) + '"]'); return true;
        case 'la-odel': p = v.split(':'); q = st.qs[+p[0]]; var o = +p[1]; q.options.splice(o, 1); q.answer = q.answer.filter(function (x) { return x !== o; }).map(function (x) { return x > o ? x - 1 : x; }); H.haptic(); H.render(); return true;
        case 'la-qsave':
          var bad = validate(st.qs); if (bad >= 0) { st.editing = bad; st.err = L('أكمل السؤال ' + n(bad + 1) + ': النص، والخيارات، والإجابة الصحيحة.', 'Complete question ' + (bad + 1) + ': text, options and the correct answer.'); H.haptic('err'); H.render(); return true; }
          st.busy = true; H.render();
          post('/api/lecture/questions', { lesson_id: st.open, questions: st.qs.map(function (x) { var o = { kind: x.kind, prompt: x.prompt.trim(), answer: x.kind === 'sa' ? String(x.answer).trim() : x.answer.slice().sort(function (m, k2) { return m - k2; }), explanation: String(x.explanation || '').trim() || null }; if (x.id) o.id = x.id; if (x.kind !== 'sa') o.options = x.options.map(function (y) { return y.trim(); }); return o; }) })
            .then(function (r) { if (!r.ok) return fail(r); st.editing = null; cid = st.lesson[st.open] && st.lesson[st.open].course_id; loadLesson(st.open); if (cid) loadCourse(cid); done(L('حُفظت الأسئلة وتظهر للطلاب الآن.', 'Questions saved — students see them now.')); });
          return true;
        case 'la-chadd': st.ch.push({ t: '', title: '' }); H.haptic(); H.render('[data-la-ch=t][data-i="' + (st.ch.length - 1) + '"]'); return true;
        case 'la-chdel': st.ch.splice(+v, 1); H.haptic(); H.render(); return true;
        case 'la-chsave':
          var out = [], seen = {};
          for (var i = 0; i < st.ch.length; i++) { var s0 = secs(st.ch[i].t), tt = String(st.ch[i].title || '').trim(); if (s0 === null || !tt || seen[s0]) { st.err = L('تحقّق من الفصل ' + n(i + 1) + ': الوقت بصيغة 12:30 وعنوان غير فارغ، بدون تكرار للوقت.', 'Check chapter ' + (i + 1) + ': time like 12:30, a title, and no duplicate times.'); H.haptic('err'); H.render(); return true; } seen[s0] = 1; out.push({ at: s0, title: tt }); }
          st.busy = true; H.render();
          post('/api/lecture/chapters', { lesson_id: st.open, chapters: out }).then(function (r) { if (!r.ok) return fail(r); loadLesson(st.open); cid = st.lesson[st.open] && st.lesson[st.open].course_id; if (cid) loadCourse(cid); done(L('حُفظت الفصول.', 'Chapters saved.')); });
          return true;
        case 'la-reply':
          var txt = String(st.reply[v] || '').trim(); if (!txt) { H.haptic('err'); return true; }
          post('/api/lecture/reply', { thread_id: v, body: txt }).then(function (r) { if (!r.ok) return fail(r); st.reply[v] = ''; loadLesson(st.open); cid = st.lesson[st.open] && st.lesson[st.open].course_id; if (cid) loadCourse(cid); done(L('أُرسل ردّك للطالب.', 'Reply sent to the student.')); });
          return true;
        case 'la-hide':
          p = v.split(':'); post('/api/lecture/hide', p[0] === 't' ? { thread_id: p[1] } : { reply_id: p[1] }).then(function (r) { if (!r.ok) return fail(r); loadLesson(st.open); done(L('أُخفي المنشور عن الطلاب.', 'Hidden from students.')); });
          return true;
        case 'la-qtype':
          cid = b.closest('[data-la-cid]') && b.closest('[data-la-cid]').dataset.laCid; var c = cid && st.course[cid]; if (!c || !c.tools) return true;
          var qt = (c.tools.qtypes || []).slice(), at = qt.indexOf(v); if (at >= 0) { if (qt.length === 1) { H.haptic('err'); H.say('k-gold', 'info', L('اترك نوعاً واحداً على الأقل.', 'Keep at least one type.'), 2500); return true; } qt.splice(at, 1); } else qt.push(v);
          saveTools(cid, { qtypes: qt }); return true;
      }
      return false;
    }
    function saveTools(cid, patch) {
      post('/api/lecture/tools', { course_id: cid, tools: patch }).then(function (r) { if (!r.ok) return fail(r); var c = st.course[cid]; if (c && r.data && r.data.tools) c.tools = r.data.tools; Object.keys(st.lesson).forEach(function (k) { if (st.lesson[k] && st.lesson[k].course_id === cid) delete st.lesson[k]; }); done(L('حُفظت أدوات الدرس.', 'Lesson tools saved.')); });
    }
    function input(t) {
      var i = +t.dataset.i;
      if (t.dataset.laQ && st.qs && st.qs[i]) { st.qs[i][t.dataset.laQ] = t.value; return true; }
      if (t.dataset.laO && st.qs) { var p = t.dataset.laO.split(':'); st.qs[+p[0]].options[+p[1]] = t.value; return true; }
      if (t.dataset.laCh && st.ch && st.ch[i]) { st.ch[i][t.dataset.laCh] = t.value; return true; }
      if (t.dataset.laReply) { st.reply[t.dataset.laReply] = t.value; return true; }
      if (t.dataset.laV !== undefined || t.dataset.laVt !== undefined) {
        var vl2 = st.vids && st.vids[t.dataset.lid]; if (!vl2) return true;
        if (t.dataset.laVt !== undefined) { vl2[+t.dataset.laVt].t = t.value; var sb = document.querySelector('[data-act=la-ytsave]'); if (!sb) H.render('[data-la-vt="' + t.dataset.laVt + '"][data-lid="' + t.dataset.lid + '"]'); return true; }
        var k = +t.dataset.laV, before = ytId(vl2[k].u) + '|' + !!vl2[k].u.trim(); vl2[k].u = t.value;
        if (ytId(t.value) + '|' + !!t.value.trim() !== before || !document.querySelector('[data-act=la-ytsave]')) H.render('[data-la-v="' + k + '"][data-lid="' + t.dataset.lid + '"]');
        return true;
      }
      if (t.dataset.laYt) { var o0 = st.yt[t.dataset.laYt] || '', k0 = ytId(o0) + '|' + !!o0; st.yt[t.dataset.laYt] = t.value; if (ytId(t.value) + '|' + !!t.value !== k0 || (t.value && !ytId(t.value)) !== (o0 && !ytId(o0))) H.render('#la-yt'); return true; }
      return false;
    }
    function change(t) {
      if (t.dataset.laFile && t.files && t.files.length) { var lid = t.dataset.laFile, list = Array.prototype.slice.call(t.files, 0, 10); t.value = ''; uploadNext(lid, list); return true; }
      if (!t.dataset.laTool) return false;
      var cid = t.closest('[data-la-cid]') && t.closest('[data-la-cid]').dataset.laCid; if (!cid) return true;
      var o = {}; o[t.dataset.laTool] = t.checked; saveTools(cid, o); return true;
    }
    return { tools: toolsBlock, badges: badges, panel: panel, click: click, input: input, change: change, state: st };
  };
})();

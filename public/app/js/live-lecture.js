/* Pharmosia — the lecture page in live mode (I2b).
   Questions, answers, notes, Q&A, chapters, tools and the resume point come from /api/lecture/*.
   The server holds the correct answers: a question arrives without them and the answer, explanation and
   class statistics come back only with this student's own answer. Nothing is scored on the device. */
'use strict';
(function () {
  function api() { return window.PH_API; }
  function get(p) { return api().call(p); }
  function post(p, b) { return api().call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
  function at(s) { var t = Date.parse(String(s || '').replace(' ', 'T') + 'Z'); return isNaN(t) ? Date.now() : t; }
  var state = {}, watchAt = {};
  function picksArray(q, st) { var a = (q.options || []).map(function () { return 0; }); Object.keys((st && st.picks) || {}).forEach(function (k) { if (a[+k] !== undefined) a[+k] = st.picks[k]; }); return a; }
  function toClient(x) {
    var q = { id: x.id, k: x.kind, q: x.prompt, o: x.options || [], srv: true };
    if (x.answer !== undefined) applyResult(q, { answer: x.answer, explanation: x.explanation, stats: x.stats });
    return q;
  }
  function applyResult(q, r) {
    if (q.k === 'sa') q.model = r.answer; else q.a = r.answer;
    q.why = r.explanation || '';
    q.stats = q.k === 'sa' ? [] : picksArray({ options: q.o }, r.stats);
  }
  var L = {
    state: state,
    /* load once per lesson; the page re-renders when it arrives */
    ensure: function (c, l, lk, S, lqState, render) {
      if (!l || !l.lid || state[l.lid]) return;
      state[l.lid] = 'loading';
      get('/api/lecture/lesson?id=' + encodeURIComponent(l.lid)).then(function (r) {
        if (!r.ok || !r.data) { state[l.lid] = 'error'; return; }
        var d = r.data; state[l.lid] = d;
        c.tools = d.tools || c.tools;
        l.qs = (d.questions || []).map(toClient);
        l.qsLive = true;
        l.ch = (d.chapters || []).map(function (x) { return { s: x.at, t: x.title }; });
        // Phase 2: the lesson's real video (unlisted YouTube) and its files
        if (d.media && d.media.youtube) { l.src = { kind: 'yt', url: 'https://www.youtube.com/watch?v=' + d.media.youtube }; l.yt = d.media.youtube; }
        l.videos = d.media && d.media.videos && d.media.videos.length > 1 ? d.media.videos : null;
        if (d.files && d.files.length) l.files = d.files.map(function (f) { return { t: [f.name, f.name], d: (f.size >= 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB'), srv: f }; });
        S.notes[lk] = (d.notes || []).map(function (x) { return { id: x.id, t: x.at, x: x.body }; });
        if (d.watch && d.watch.position && !(S.pos[lk] > d.watch.position)) S.pos[lk] = d.watch.position;
        S.qaLive = S.qaLive || {};
        S.qaLive[lk] = (d.threads || []).filter(function (t) { return t.mine; }).map(function (t) {
          return { id: t.id, k: t.kind, x: t.body, at: at(t.created_at), replies: (t.replies || []).filter(function (x) { return x.instructor; }).map(function (x) { return { name: x.author, x: x.body, at: at(x.created_at) }; }) };
        });
        var st = lqState(lk);
        (d.questions || []).forEach(function (x, i) {
          if (!x.mine) return;
          if (x.kind === 'sa') st.ans[i] = x.mine.text || ''; else st.ans[i] = x.mine.picks || [];
          if (x.mine.correct !== null && x.mine.correct !== undefined) st.ok[i] = !!x.mine.correct;
        });
        render();
      }, function () { state[l.lid] = 'error'; });
    },
    reload: function (lid) { delete state[lid]; },
    isLive: function (l) { return !!(l && l.lid && l.qsLive); },
    /* picks: array of option indexes; or { text } for a short answer; or { self: bool } */
    answer: function (q, payload) {
      var b = { question_id: q.id }; Object.keys(payload).forEach(function (k) { b[k] = payload[k]; });
      return post('/api/lecture/answer', b).then(function (r) {
        if (!r.ok || !r.data) throw new Error((r.data && r.data.error) || 'answer_failed');
        if (payload.self === undefined) applyResult(q, r.data);
        return r.data;
      });
    },
    addNote: function (lid, t, body) { return post('/api/lecture/note', { lesson_id: lid, at: Math.max(0, Math.floor(t)), body: body }).then(function (r) { if (!r.ok) throw new Error((r.data && r.data.error) || 'note_failed'); return r.data; }); },
    delNote: function (id) { return post('/api/lecture/note/delete', { id: id }).then(function (r) { if (!r.ok) throw new Error('note_delete_failed'); }); },
    thread: function (lid, kind, body) { return post('/api/lecture/thread', { lesson_id: lid, kind: kind, body: body }).then(function (r) { if (!r.ok) throw new Error((r.data && r.data.error) || 'thread_failed'); return r.data; }); },
    /* resume point + watch map: at most every 10 s per lesson, and on pause */
    watch: function (lid, t, dur, force) {
      if (!lid || !dur) return; var now = Date.now();
      if (!force && watchAt[lid] && now - watchAt[lid] < 10000) return; watchAt[lid] = now;
      post('/api/lecture/watch', { lesson_id: lid, position: Math.max(0, Math.min(Math.floor(t), Math.floor(dur))), duration: Math.max(1, Math.floor(dur)) });
    }
  };
  window.PH_LLEC = L;
})();

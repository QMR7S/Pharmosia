/* Pharmosia — question bank data in live mode (/api/qbank/*).
   Keeps the shapes the student pages already use: a set is { id, t, type, disc, lvl, qs } and a question is
   { id, q, o, a, why, subj }. Progress mirrors the server: answers are graded there and queued from here in
   small batches, marks and reports go straight away. Nothing is kept in localStorage. */
'use strict';
(function () {
  var api = function () { return window.PH_API; };
  function pair(s) { return s == null || s === '' ? null : [String(s), String(s)]; }
  function post(path, body) { return api().call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), timeout: 20000 }); }
  function get(path) { return api().call(path, { timeout: 20000 }); }
  var QB = {
    state: 'idle', cat: null, me: null, sets: {}, qs: {}, loadingSets: {}, queue: [], timer: null, pending: null,
    blank: function () { return { ans: 0, cor: 0, topics: {}, sets: {}, wrong: {}, marks: [] }; },
    load: function (force) {
      var self = this;
      if (this.pending) return this.pending;
      if (this.state === 'ok' && !force) return Promise.resolve();
      if (this.state !== 'ok') this.state = 'loading';
      this.pending = Promise.all([get('/api/qbank/catalog'), get('/api/qbank/me')]).then(function (r) {
        self.pending = null;
        if (!r[0] || !r[0].ok || !r[1] || !r[1].ok) { if (self.state !== 'ok') self.state = 'error'; return; }
        self.cat = r[0].data; self.subjects = {};
        (self.cat.subjects || []).forEach(function (s) { self.subjects[s.id] = s; });
        var keep = self.sets; self.sets = {};
        (self.cat.sets || []).forEach(function (x) {
          var sub = self.subjects[x.subject_id] || {}, old = keep[x.id];
          self.sets[x.id] = { id: x.id, live: true, t: pair(x.title), desc: x.description || '', subj: pair(sub.name || ''), type: x.type, disc: sub.field, sub: x.subject_id, subName: sub.name, stage: sub.stage, lvl: x.level, count: x.count, cases: x.cases, minutes: x.minutes, outdated: !!x.outdated, locked: !!x.locked, curriculum: x.curriculum, qs: old && !x.locked ? old.qs : null };
        });
        self.me = self.merge(r[1].data);
        self.state = 'ok';
      }).catch(function () { self.pending = null; if (self.state !== 'ok') self.state = 'error'; });
      return this.pending;
    },
    /* Queued answers that the server hasn't recorded yet stay counted locally. */
    merge: function (m) {
      var me = this.blank(); Object.keys(me).forEach(function (k) { if (m && m[k] != null) me[k] = m[k]; });
      return me;
    },
    list: function () { var s = this.sets; return Object.keys(s).map(function (k) { return s[k]; }); },
    set: function (id) { return this.sets[id] || null; },
    q: function (id) { return this.qs[id] || null; },
    toQ: function (x, set, cases) {
      var c = x.case || (x.case_id && cases ? cases[x.case_id] : null);
      return { id: x.id, live: true, kind: x.kind, q: pair(x.stem), o: x.options.map(pair), a: x.answer[0], answer: x.answer, why: pair(x.explanation), ref: x.reference, subj: pair(x.subject || (set && set.subName) || ''),
        case: c ? { id: c.id, title: c.title || '', body: c.body, data: c.data || null } : null, set: x.set_id, rat: x.rationale || null, pearl: x.pearl || null, topic: x.topic || null, lvl: x.level || null, step: x.extra || null };
    },
    loadSet: function (id) {
      var self = this, set = this.sets[id];
      if (!set || set.locked) return Promise.resolve(false);
      if (set.qs) return Promise.resolve(true);
      if (this.loadingSets[id]) return this.loadingSets[id];
      return (this.loadingSets[id] = get('/api/qbank/set?id=' + encodeURIComponent(id)).then(function (r) {
        delete self.loadingSets[id];
        if (!r || !r.ok) { set.err = r && r.data && r.data.error || 'network'; return false; }
        var cases = {}; (r.data.cases || []).forEach(function (c) { cases[c.id] = c; });
        set.caseList = r.data.cases || [];
        set.qs = r.data.questions.map(function (x) { var q = self.toQ(x, set, cases); self.qs[q.id] = q; return q.id; });
        set.err = null; return true;
      }).catch(function () { delete self.loadingSets[id]; set.err = 'network'; return false; }));
    },
    /* Load questions by id (mistakes review, saved questions). */
    ensure: function (ids) {
      var self = this, miss = ids.filter(function (id) { return !self.qs[id] && !self.gone[id]; });
      if (!miss.length) return Promise.resolve(true);
      var chunks = []; for (var i = 0; i < miss.length; i += 100) chunks.push(miss.slice(i, i + 100));
      return Promise.all(chunks.map(function (c) {
        return get('/api/qbank/questions?ids=' + c.map(encodeURIComponent).join(',')).then(function (r) {
          if (!r || !r.ok) return false;
          r.data.questions.forEach(function (x) { var q = self.toQ(x, self.sets[x.set_id], null); self.qs[q.id] = q; });
          c.forEach(function (id) { if (!self.qs[id]) self.gone[id] = true; });   // retired or no longer accessible
          return true;
        });
      })).then(function (all) { return all.every(Boolean); }).catch(function () { return false; });
    },
    gone: {},
    record: function (q, picks) {
      this.queue.push({ question_id: q.id, picks: picks });
      var self = this; clearTimeout(this.timer);
      if (this.queue.length >= 10) this.flush(); else this.timer = setTimeout(function () { self.flush(); }, 4000);
    },
    flush: function () {
      clearTimeout(this.timer); if (!this.queue.length || this.flushing) return this.flushing || Promise.resolve();
      var self = this, items = this.queue.splice(0, 50);
      this.flushing = post('/api/qbank/answers', { items: items }).then(function (r) {
        self.flushing = null;
        if (!r || (!r.ok && (r.status === 0 || r.status === 429 && !(r.data && r.data.error === 'daily_limit')))) { self.queue = items.concat(self.queue); self.timer = setTimeout(function () { self.flush(); }, 15000); }
        else if (self.queue.length) self.flush();
      }).catch(function () { self.flushing = null; self.queue = items.concat(self.queue); });
      return this.flushing;
    },
    attempt: function (setId, mode, answers, seconds) {
      var self = this;
      return this.flush().then(function () { return post('/api/qbank/attempt', { set_id: setId, mode: mode, answers: answers, seconds: seconds }); }).then(function (r) {
        if (r && r.ok && self.me) { var prev = self.me.sets[setId]; self.me.sets[setId] = { best: Math.max(r.data.percent, prev ? prev.best : 0), last: r.data.percent }; }
        return r;
      });
    },
    mark: function (id, on) { return post('/api/qbank/mark', { question_id: id, on: !!on }); },
    report: function (id, reason) { return post('/api/qbank/report', { question_id: id, reason: reason }); },
    redeem: function (code) { var self = this; return post('/api/qbank/redeem', { code: code }).then(function (r) { if (r && r.ok) { Object.keys(self.sets).forEach(function (k) { self.sets[k].qs = null; }); return self.load(true).then(function () { return r; }); } return r; }); },
    reset: function () { this.state = 'idle'; this.cat = null; this.me = null; this.sets = {}; this.qs = {}; this.gone = {}; }
  };
  window.addEventListener('pagehide', function () { if (QB.queue.length) QB.flush(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && QB.queue.length) QB.flush(); });
  window.PH_QB = QB;
})();

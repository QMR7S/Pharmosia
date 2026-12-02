/* Pharmosia — lecture discussion & answer log (shared by students and instructors).
   In the preview every role runs in the same browser, so threads and answers live in
   localStorage; the live app moves the same shapes to the server.
     thread: { id, cid, key, by, name, k: 'q' | 'c', x, at, replies: [{ by: 'doc', name, x, at }] }
     answer: { cid, key, qid, by, pick: [..] | null, ok: true | false, at } */
'use strict';
window.PH_DISC = (function () {
  function get(k, d) { try { var v = localStorage.getItem('ph.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem('ph.' + k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  var api = {
    all: function () { return get('disc', []); },
    add: function (t) { var a = api.all(); t.id = id(); t.at = Date.now(); t.replies = []; a.push(t); set('disc', a); return t; },
    reply: function (tid, x, name) { var a = api.all(), t = a.find(function (r) { return r.id === tid; }); if (!t) return null; t.replies.push({ by: 'doc', name: name || '', x: x, at: Date.now() }); set('disc', a); return t; },
    remove: function (tid) { set('disc', api.all().filter(function (r) { return r.id !== tid; })); },
    forLesson: function (cid, key) { return api.all().filter(function (r) { return r.cid === cid && r.key === key; }); },
    byUser: function (by) { return api.all().filter(function (r) { return r.by === by; }); },
    open: function () { return api.all().filter(function (r) { return r.k === 'q' && !r.replies.length; }).length; },
    /* answers to lecture questions */
    answers: function () { return get('lqlog', []); },
    answer: function (a) { var l = api.answers(); l = l.filter(function (x) { return !(x.by === a.by && x.cid === a.cid && x.key === a.key && x.qid === a.qid); }); a.at = Date.now(); l.push(a); if (l.length > 4000) l = l.slice(-4000); set('lqlog', l); },
    /* answer counts per option (sample counts + real answers); short answers: [right, wrong] */
    stats: function (q, cid, key) {
      var base = (q.stats || []).slice(), sa = q.k === 'sa', len = sa ? 2 : (q.o || []).length;
      while (base.length < len) base.push(0);
      api.answers().forEach(function (x) {
        if (x.cid !== cid || x.qid !== q.id || (key && x.key !== key)) return;
        if (sa) { if (x.ok === true) base[0]++; else if (x.ok === false) base[1]++; }
        else (x.pick || []).forEach(function (j) { if (j < len) base[j]++; });
      });
      return base;
    }
  };
  return api;
})();

/* Pharmosia — shared join-request inbox (preview).
   In the preview every role runs in the same browser, so requests live in localStorage:
   ph.inbox  — request records   { id, at, by:{name,contact}, f, sample, file, status, note, code, decidedAt, seen }
   ph.ilog   — append-only event log { rid, k, at }  (k: submitted | resubmitted | changes | approved | rejected | active)
   With the real backend these become D1 tables, documents go to a private R2 bucket,
   and the owner is notified by in-app notification + email to the owner account. */
(function () {
  'use strict';
  function get(k, d) { try { var v = localStorage.getItem('ph.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem('ph.' + k, JSON.stringify(v)); } catch (e) { /* storage full or unavailable */ } }
  var CODE_A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  window.PH_INBOX = {
    OWNER: 'supportpharmosia@gmail.com',
    all: function () { return get('inbox', []); },
    log: function () { return get('ilog', []); },
    find: function (id) { return this.all().find(function (r) { return r.id === id; }) || null; },
    save: function (rec) { var a = this.all(), i = a.findIndex(function (r) { return r.id === rec.id; }); if (i >= 0) a[i] = rec; else a.push(rec); set('inbox', a); },
    event: function (rid, k) { var l = this.log(); l.push({ rid: rid, k: k, at: Date.now() }); set('ilog', l); },
    update: function (id, patch, k) { var r = this.find(id); if (!r) return null; Object.keys(patch).forEach(function (x) { r[x] = patch[x]; }); this.save(r); if (k) this.event(id, k); return r; },
    code: function () { var o = 'PHD'; for (var i = 0; i < 12; i++) { if (i % 4 === 0) o += '-'; o += CODE_A[Math.floor(Math.random() * CODE_A.length)]; } return o; },
    newId: function () { return 'PHJ-' + String(Date.now()).slice(-6); },
    isOwner: function (contact) { return String(contact || '').trim().toLowerCase() === this.OWNER; }
  };
})();

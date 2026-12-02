/* Pharmosia — platform controls shared by every role (Stage 10, preview).
   The owner panel writes these; the sign-up page, the app and the assistant read them.
   ph.platform { aiLimit, regStudent, regDoctor, maint:{on,msg}, upd }
   ph.bcast    [{ id, at, t, x, aud:'all'|'student'|'doctor', disc:''|id, k:'info'|'important', by }]
   ph.bseen    [broadcastId]               (read state, per device in the preview)
   ph.unireq   [{ id, at, name, gov, type, site, disc, by:{name,contact,role}, status:'open'|'added'|'declined', note }]
   ph.unis     [{ id, name:[ar,en], city:[ar,en], type, groups }]   approved additions, merged into REF
   ph.ausers   { [contact]: { status:'suspended', note, at } }
   ph.audit    [{ at, k, x }]                owner actions (append-only, last 500)
   With the live backend these become D1 tables guarded by the owner's MFA session. */
(function () {
  'use strict';
  function get(k, d) { try { var v = localStorage.getItem('ph.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem('ph.' + k, JSON.stringify(v)); } catch (e) { /* storage full or unavailable */ } }
  var DEF = { aiLimit: 20, regStudent: true, regDoctor: true, maint: { on: false, msg: '' }, upd: 0 };
  function id(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function key(c) { return String(c || '').trim().toLowerCase(); }

  var P = window.PH_PLATFORM = {
    get: function () { var v = get('platform', {}); var o = Object.assign({}, DEF, v); o.maint = Object.assign({}, DEF.maint, v.maint || {}); return o; },
    set: function (patch) { var o = Object.assign(this.get(), patch, { upd: Date.now() }); set('platform', o); return o; },
    /* announcements */
    bcasts: function () { return get('bcast', []); },
    addBcast: function (o) { var a = this.bcasts(); o.id = id('b'); o.at = Date.now(); a.push(o); set('bcast', a.slice(-100)); return o; },
    delBcast: function (bid) { set('bcast', this.bcasts().filter(function (b) { return b.id !== bid; })); },
    forUser: function (u) {
      if (!u || u.role === 'owner') return [];
      return this.bcasts().filter(function (b) { return (b.aud === 'all' || b.aud === u.role) && (!b.disc || b.disc === u.disc); });
    },
    seen: function () { return get('bseen', []); },
    markSeen: function (ids) { var s = this.seen(); ids.forEach(function (i) { if (s.indexOf(i) < 0) s.push(i); }); set('bseen', s.slice(-300)); },
    /* universities */
    uniReqs: function () { return get('unireq', []); },
    addUniReq: function (p, by) {
      if (!p || !p.name) return null; var a = this.uniReqs();
      if (a.some(function (r) { return r.status === 'open' && key(r.name) === key(p.name); })) return null;
      var o = { id: id('u'), at: Date.now(), name: p.name, gov: p.gov || '', type: p.type || 'gov', site: p.site || '', disc: p.disc || '', by: by || {}, status: 'open', note: '' };
      a.push(o); set('unireq', a); return o;
    },
    updUniReq: function (rid, patch) { var a = this.uniReqs(), r = a.find(function (x) { return x.id === rid; }); if (!r) return null; Object.assign(r, patch); set('unireq', a); return r; },
    addUni: function (u) { var a = get('unis', []); a.push(u); set('unis', a); this.mergeUnis(); return u; },
    mergeUnis: function () {
      var R = window.REF; if (!R || !R.universities) return;
      get('unis', []).forEach(function (u) { if (!R.universities.some(function (x) { return x.id === u.id; })) R.universities.push(u); });
    },
    /* users */
    users: function () { return get('ausers', {}); },
    status: function (contact) { var u = this.users()[key(contact)]; return u ? u.status : 'ok'; },
    setStatus: function (contact, status, note) { var a = this.users(), k = key(contact); if (status === 'ok') delete a[k]; else a[k] = { status: status, note: note || '', at: Date.now() }; set('ausers', a); },
    /* audit */
    audit: function () { return get('audit', []); },
    log: function (k, x) { var a = this.audit(); a.push({ at: Date.now(), k: k, x: x || '' }); set('audit', a.slice(-500)); }
  };
  P.mergeUnis();
})();

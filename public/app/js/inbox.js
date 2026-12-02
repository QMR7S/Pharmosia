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
    isOwner: function (contact) { return String(contact || '').trim().toLowerCase() === this.OWNER; },
    /* ---- student subscriptions to studio courses (3.2b) ----
       ph.subs  { id, cid, at, student:{name,contact,uni,stage}, status: sent|awaiting|paid|issued|declined|cancelled, note, pay, receipt, code }
       ph.scodes { code, cid, rid, forName, at, used, usedBy, usedAt, revoked }
       ph.slog  { rid, k, at }  k: req | accepted | declined | paid | issued | redeemed | cancelled */
    subs: function () { return get('subs', []); },
    sub: function (id) { return this.subs().find(function (r) { return r.id === id; }) || null; },
    addSub: function (o) { var a = this.subs(); a.push(o); set('subs', a); this.sev(o.id, 'req'); return o; },
    updSub: function (id, patch, k) { var a = this.subs(), r = a.find(function (x) { return x.id === id; }); if (!r) return null; Object.keys(patch).forEach(function (x) { r[x] = patch[x]; }); set('subs', a); if (k) this.sev(id, k); return r; },
    slog: function () { return get('slog', []); },
    sev: function (rid, k) { var l = this.slog(); l.push({ rid: rid, k: k, at: Date.now() }); set('slog', l); },
    codes: function () { return get('scodes', []); },
    findCode: function (c) { c = String(c || '').trim().toUpperCase(); return this.codes().find(function (x) { return x.code === c; }) || null; },
    issueCode: function (cid, forName, rid) {
      var A = CODE_A, all = this.codes(), code;
      do { code = 'PHC-'; for (var i = 0; i < 8; i++) { code += A[Math.floor(Math.random() * A.length)]; if (i === 3) code += '-'; } } while (all.some(function (x) { return x.code === code; }));
      var o = { code: code, cid: cid, rid: rid || null, forName: forName || '', at: Date.now(), used: false, usedBy: '', usedAt: 0, revoked: false };
      all.push(o); set('scodes', all); return o;
    },
    updCode: function (code, patch) { var a = this.codes(), r = a.find(function (x) { return x.code === code; }); if (!r) return null; Object.keys(patch).forEach(function (x) { r[x] = patch[x]; }); set('scodes', a); return r; },
    /* ---- 3.3: reports from students ---- { id, cid, at, by:{name,contact}, reason, note, status: open|resolved, reply } */
    reports: function () { return get('reports', []); },
    addReport: function (o) { var a = this.reports(); a.push(o); set('reports', a); this.event(o.id, 'report'); return o; },
    updReport: function (id, patch) { var a = this.reports(), r = a.find(function (x) { return x.id === id; }); if (!r) return null; Object.keys(patch).forEach(function (x) { r[x] = patch[x]; }); set('reports', a); return r; },
    licenceEnd: function (r) { return r ? (r.exp || (r.activatedAt ? r.activatedAt + 365 * 864e5 : 0)) : 0; },
    studio: function () { var v = get('studio', null); return v && v.courses ? v : { courses: [] }; },
    saveStudio: function (v) { set('studio', v); },
    /* Put the active instructor's published studio courses into the catalogue every role sees. */
    injectStudio: function (DB) {
      var dj = get('dj', null), st = this.studio(), self = this;
      if (!dj || !dj.rid) return;
      var rec = this.find(dj.rid); if (!rec || rec.status !== 'active') return;
      var f = dj.f, pr = st.profile || {}, pub = st.courses.filter(function (c) { return c.status === 'published' && !c.blocked; });
      var ini = String(f.display || '').replace(/^(د\.|م\.|أ\.|Dr\.?)\s*/i, '').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('');
      var dur = function (x) { var v = +x.d || 0; return x.k === 'video' ? v + ':00' : x.k === 'file' ? 'PDF · ' + v + ' ص' : x.k === 'quiz' ? v + ' سؤال' : v + ' دقائق قراءة'; };
      var doc = { id: 'dS', studio: true, name: [f.display, f.display], initials: ini || 'أ', g: '', title: [f.about ? f.about.slice(0, 60) : 'أستاذ في فارموسيا', 'Pharmosia instructor'], deg: ['أستاذ موثّق من فريق فارموسيا', 'Verified by the Pharmosia team'], disc: f.disc, uni: f.uni === 'other' ? 'uob' : f.uni, years: 0,
        bio: [f.bio, f.bio], channel: f.channel === 'none' ? { type: 'telegram', handle: '—' } : { type: f.channel, handle: f.channel === 'telegram' ? '@' + String(f.handle).replace(/^@/, '') : '+964 ' + String(f.handle).replace(/\D/g, '').replace(/^(964|0)/, '') },
        response: pr.resp ? [pr.resp[0], pr.resp[1]] : ['—', '—'], hours: pr.hours ? [pr.hours, pr.hours] : ['حسب جدول الأستاذ', 'Per the instructor’s schedule'], rating: 0, reviews: 0, students: this.codes().filter(function (x) { return x.used && !x.revoked; }).length, courses: pub.map(function (c) { return c.id; }),
        joined: new Date(rec.activatedAt || Date.now()).toISOString().slice(0, 7), cover: pub[0] ? pub[0].cover : 'cv-mint', langs: ['العربية', 'Arabic'], creds: [],
        terms: pr.terms && pr.terms.length ? pr.terms.map(function (t) { return [t, t]; }) : [['الاشتراك شخصي لحساب واحد، ومشاركة الكود تلغي الوصول.', 'One account per subscription; sharing the code cancels access.'], ['يُصدر الكود بعد تأكيد الدفع عبر قناة الأستاذ.', 'The code is issued after payment is confirmed on the instructor’s channel.']], pay: pr.pay || '' };
      DB.doctors = DB.doctors.filter(function (d) { return d.id !== 'dS'; }).concat(pub.length ? [doc] : []);
      var LV = [['مبتدئ', 'Beginner'], ['متوسط', 'Intermediate'], ['متقدم', 'Advanced'], ['مراجعة', 'Review']];
      DB.courses = DB.courses.filter(function (c) { return !c.studio; }).concat(pub.map(function (c) {
        var all = []; c.units.forEach(function (u) { all = all.concat(u.l); });
        var mins = all.filter(function (x) { return x.k === 'video'; }).reduce(function (a, x) { return a + (+x.d || 0); }, 0);
        return { id: c.id, studio: true, t: [c.title, c.title], doc: 'dS', disc: c.disc, stage: c.stage || 0, price: c.price === 'free' ? 0 : +String(c.amount).replace(/\D/g, '') || 0, access: c.access, lessons: all.length, hours: Math.max(1, Math.round(mins / 60)),
          files: all.filter(function (x) { return x.k === 'file'; }).length, quizzes: all.filter(function (x) { return x.k === 'quiz'; }).length, rating: 0, rc: 0, students: self.codes().filter(function (x) { return x.cid === c.id && x.used && !x.revoked; }).length, level: LV[c.level] || LV[1], cover: c.cover, badge: c.price === 'free' ? 'free' : 'new',
          updated: new Date(c.updated).toISOString().slice(0, 7), desc: [c.desc, c.desc],
          curr: c.units.filter(function (u) { return u.l.length; }).map(function (u) { return { t: [u.t, u.t], l: u.l.map(function (x) { return { t: [x.t, x.t], k: x.k, d: dur(x), p: !!x.p, src: x.src, qs: x.qs && x.qs.length ? x.qs : undefined, ch: x.ch && x.ch.length ? x.ch : undefined }; }) }; }),
          outcomes: c.outcomes.length ? c.outcomes.map(function (o) { return [o, o]; }) : [['محتوى منظّم بوحدات ودروس', 'Structured units and lessons']],
          reqs: [['حساب فارموسيا موثّق', 'A verified Pharmosia account']], tools: c.tools, img: c.img || null, links: c.links || null };
      }));
      void self;
    }
  };
})();

/* Pharmosia — live learning data (Stage 4.2).
   In live mode the catalogue, course pages, library, favourites, lesson progress and code redemption come
   from the Worker (/api/learn/*, /api/codes/redeem). The sample catalogue is replaced, never mixed in.
   The server returns only visible (published, reviewed, licensed-instructor) courses and never exposes
   non-preview lessons to students without access. */
'use strict';
(function () {
  var API = function () { return window.PH_API; };
  var DMAP = { pharmacy: 'pharm', medicine: 'med', dentistry: 'dent', nursing: 'nurs', engineering: 'eng', computing: 'cs', law: 'law', business: 'biz', science: 'sci', humanities: 'other', other: 'other' };
  var COVERS = ['cv-mint', 'cv-indigo', 'cv-sky', 'cv-gold', 'cv-rose', 'cv-green', 'cv-slate'];
  var TOKEN = /^[A-Za-z0-9_-]{43}$/;
  function hashStr(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function ini(s) { return String(s || '؟').replace(/^(د\.|م\.|أ\.|Dr\.?)\s*/i, '').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join(''); }
  function post(path, body, method) { return API().call(path, { method: method || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  function get(path) { return API().call(path); }

  var L = {
    ready: false, error: '', state: { enroll: {}, saved: [], ids: {} },
    /* Load everything the student screens need, then hand control to the app. */
    load: function (DB) {
      var self = this;
      return Promise.all([get('/api/learn/disciplines'), get('/api/learn/catalog?page=0'), get('/api/learn/library?page=0'), get('/api/learn/favorites?page=0')]).then(function (r) {
        if (r.some(function (x) { return x.status === 401; })) throw new Error('unauthenticated');
        var bad = r.find(function (x) { return !x.ok; });
        if (bad) self.error = (bad.data && bad.data.error) || ('http_' + bad.status);
        var cat = (r[1].ok && r[1].data.courses) || [], lib = (r[2].ok && r[2].data.courses) || [], fav = (r[3].ok && r[3].data.courses) || [];
        var all = {}; cat.concat(lib, fav).forEach(function (c) { all[c.id] = Object.assign(all[c.id] || {}, c); });
        var docs = {};
        DB.courses = Object.keys(all).map(function (id) { return self.mapCourse(all[id], docs); });
        DB.doctors = Object.keys(docs).map(function (k) { return docs[k]; }); window.PH_DB_REF = DB;
        DB.reviews = []; DB.live = []; DB.notifications = [];
        self.hasMore = !!(r[1].ok && r[1].data.has_more);
        self.disciplines = (r[0].ok && r[0].data.disciplines) || [];
        var enroll = {}; lib.forEach(function (c) { enroll[c.id] = { live: true, code: '', since: 0, ends: Date.now() + 3650 * 864e5, done: [], total: c.lesson_count || 0, completed: c.completed_count || 0 }; });
        self.state.enroll = enroll; self.state.saved = fav.map(function (c) { return c.id; });
        self.ready = true;
        // Enrolled courses: load their lessons now so progress and “continue” work offline-first on the home screen.
        return Promise.all(DB.courses.filter(function (c) { return enroll[c.id]; }).slice(0, 8).map(function (c) { return self.detail(c).catch(function () { return c; }); })).then(function () { return DB; });
      });
    },
    mapCourse: function (c, docs) {
      // One instructor page per real instructor (server id); older servers fall back to name + academy.
      var did = c.instructor_id ? 'li-' + c.instructor_id : 'li-' + hashStr(c.instructor + '|' + c.academy);
      var disc = DMAP[c.discipline_id] || 'other', img = function (id) { return id ? '/api/img/' + encodeURIComponent(id) : ''; };
      if (!docs[did]) docs[did] = { id: did, uid: c.instructor_id || '', srv: true, studio: true, name: [c.instructor, c.instructor], initials: ini(c.instructor), g: '', title: [c.instructor_headline || c.academy, c.instructor_headline || c.academy], deg: ['أستاذ معتمد في فارموسيا', 'Approved Pharmosia instructor'], disc: disc, uni: null, years: 0,
        bio: ['', ''], channel: { type: 'telegram', handle: '' }, response: ['—', '—'], hours: ['—', '—'], rating: 0, reviews: 0, students: 0, courses: [], joined: '', cover: COVERS[hashStr(did) % COVERS.length], langs: ['العربية', 'Arabic'], creds: [], terms: [], photo: img(c.instructor_photo), academy: c.academy };
      var d = docs[did]; if (!d.photo && c.instructor_photo) d.photo = img(c.instructor_photo);
      if (d.courses.indexOf(c.id) < 0) d.courses.push(c.id);
      var rc = +c.rating_count || 0, rt = rc ? +c.rating || 0 : 0;
      return { id: c.id, srv: true, studio: true, t: [c.title, c.title], desc: [c.description || '', c.description || ''], doc: did, disc: disc, stage: 0, noStage: true, price: c.price_iqd || 0, access: 365,
        lessons: c.lesson_count || 0, hours: 0, files: 0, quizzes: 0, rating: rt, rc: rc, students: +c.students || 0, level: ['—', '—'], cover: COVERS[hashStr(c.id) % COVERS.length], img: img(c.cover_id), badge: c.price_iqd ? '' : 'free', updated: String(c.created_at || '').slice(0, 10),
        curr: [], detail: false, outcomes: [], reqs: [['حساب فارموسيا', 'A Pharmosia account'], ['كود وصول مرتبط بحسابك من الأستاذ', 'An access code bound to your account, from the instructor']], discName: [c.name_ar, c.name_en], academy: c.academy };
    },
    /* Showcase fields from the course page: course channel, outcomes, requirements and the instructor's contacts and terms. */
    showcase: function (c, k) {
      var lines = function (v) { return String(v || '').split(/\n+/).map(function (x) { return x.replace(/^[-•*\s]+/, '').trim(); }).filter(Boolean); };
      c.tgChannel = k.telegram_channel || ''; if (k.cover_id) c.img = '/api/img/' + encodeURIComponent(k.cover_id);
      c.outcomes = lines(k.outcomes).map(function (x) { return [x, x]; });
      var base = [['حساب فارموسيا', 'A Pharmosia account'], ['كود وصول مرتبط بحسابك من الأستاذ', 'An access code bound to your account, from the instructor']];
      c.reqs = lines(k.requirements).map(function (x) { return [x, x]; }).concat(base);
      c.rating = +k.rating_count ? +k.rating || 0 : 0; c.rc = +k.rating_count || 0; c.students = +k.students || 0;
      var d = (window.PH_DB_REF || {}).doctors; d = d && d.find(function (x) { return x.id === c.doc; });
      if (d) {
        d.links = { tg: k.instructor_telegram || '', tgc: k.instructor_channel || '', wa: k.instructor_whatsapp || '', ig: k.instructor_instagram || '', yt: k.instructor_youtube || '' };
        d.channel = k.instructor_telegram ? { type: 'telegram', handle: '@' + k.instructor_telegram } : k.instructor_whatsapp ? { type: 'whatsapp', handle: '+' + k.instructor_whatsapp } : { type: 'telegram', handle: '' };
        d.termsText = k.instructor_terms || ''; d.terms = lines(k.instructor_terms).map(function (x) { return [x, x]; });
        d.replyTime = k.instructor_reply_time || ''; d.hoursText = k.instructor_hours || '';
        if (k.instructor_cover) d.coverImg = '/api/img/' + encodeURIComponent(k.instructor_cover);
        if (k.instructor_photo) d.photo = '/api/img/' + encodeURIComponent(k.instructor_photo);
        if (k.instructor_headline) d.title = [k.instructor_headline, k.instructor_headline];
      }
    },
    /* Course page: sections and lessons (the server hides non-preview lessons from students without access). */
    detail: function (c) {
      var self = this;
      return get('/api/learn/course?id=' + encodeURIComponent(c.id)).then(function (r) {
        if (!r.ok) { c.detailError = (r.data && r.data.error) || 'http_' + r.status; return c; }
        var secs = [], by = {};
        (r.data.lessons || []).forEach(function (l) {
          if (!by[l.section]) { by[l.section] = { t: [l.section, l.section], l: [] }; secs.push(by[l.section]); }
          by[l.section].l.push({ t: [l.title, l.title], k: l.kind, d: { video: 'فيديو', file: 'ملف', quiz: 'اختبار', text: 'قراءة' }[l.kind] || '', p: !!l.preview, lid: l.id, completed: !!l.completed });
        });
        if (r.data.course) self.showcase(c, r.data.course);
        c.curr = secs; c.detail = true; c.lessons = Math.max(c.lessons, (r.data.lessons || []).length);
        c.files = (r.data.lessons || []).filter(function (l) { return l.kind === 'file'; }).length; c.quizzes = (r.data.lessons || []).filter(function (l) { return l.kind === 'quiz'; }).length;
        var en = r.data.course && r.data.course.enrolled;
        if (en) {
          var e = self.state.enroll[c.id] || (self.state.enroll[c.id] = { live: true, code: '', since: 0, ends: Date.now() + 3650 * 864e5, done: [] });
          e.done = []; secs.forEach(function (s, i) { s.l.forEach(function (x, j) { if (x.completed) e.done.push(i + '-' + j); }); });
        } else delete self.state.enroll[c.id];
        return c;
      });
    },
    favorite: function (id, on) { return post('/api/learn/favorite', { course_id: id }, on ? 'POST' : 'DELETE'); },
    progress: function (lessonId, done) { return post('/api/learn/progress', { lesson_id: lessonId, completed: !!done }); },
    isToken: function (v) { return TOKEN.test(String(v || '').trim()); },
    redeem: function (code) { return post('/api/codes/redeem', { code: String(code).trim() }); },
    codeError: function (r, lang) {
      var ar = lang !== 'en', e = r.data && r.data.error;
      if (r.status === 429) return ar ? 'محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.' : 'Too many attempts. Wait a minute and retry.';
      if (r.status === 401) return ar ? 'انتهت الجلسة. سجّل الدخول من جديد.' : 'Your session ended. Sign in again.';
      if (e === 'codes_disabled' || r.status === 503) return ar ? 'تفعيل الأكواد متوقف مؤقتاً.' : 'Code activation is paused for now.';
      if (e === 'invalid_code') return ar ? 'صيغة الكود غير صحيحة. الصقه كما وصلك تماماً.' : 'That doesn’t look like a code. Paste it exactly as you received it.';
      if (e === 'policy_conflict_or_denied') return ar ? 'لديك وصول فعّال لهذا الكورس أصلاً، أو أن السياسة الحالية لا تسمح بالتفعيل.' : 'You already have access to this course, or the current policy doesn’t allow it.';
      return ar ? 'الكود غير متاح: قد يكون مستخدماً أو منتهياً أو صادراً لحساب آخر.' : 'This code isn’t available: it may be used, expired or issued to another account.';
    }
  };
  window.PH_LIVE = L;
})();

/* Pharmosia — Stage 2: the student app.
   Preview build: sample data only (js/data.js); enrolments, saved courses,
   photo and settings live in this browser. Real data comes from the Workers
   API later. Owner rules: lists open as inline drop-downs (no pop-ups); the
   page layout stays right-to-left in both languages; language and theme
   follow the device until changed. */
'use strict';
(function () {
  var DB = window.DB, REF = window.REF, LEARN = window.LEARN, ic = window.ic;
  var AVATAR = 'assets/avatar-default.svg';

  /* ---------- storage ---------- */
  function lget(k, d) { try { var v = localStorage.getItem('ph.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem('ph.' + k, JSON.stringify(v)); } catch (e) { /* unavailable */ } }
  function rawGet(k) { try { return localStorage.getItem('ph.' + k); } catch (e) { return null; } }
  function rawSet(k, v) { try { localStorage.setItem('ph.' + k, v); } catch (e) { /* unavailable */ } }
  var mqDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function deviceLang() { var l = (navigator.languages && navigator.languages[0]) || navigator.language || 'ar'; return /^(ar|ku|ckb|fa)/i.test(l) ? 'ar' : (/^en/i.test(l) ? 'en' : 'ar'); }
  function deviceTheme() { return mqDark && mqDark.matches ? 'dark' : 'light'; }

  var user = lget('user', null);
  if (!user) { location.replace('auth.html#signup'); return; }   // no session → sign-up first
  var welcome = false; try { welcome = sessionStorage.getItem('ph.welcome') === '1'; sessionStorage.removeItem('ph.welcome'); } catch (e) { /* none */ }

  var S0chat = lget('chat', []).map(function (m) { if (m.who === 'me') m.who = 'mine'; return m; });
  var S = {
    lang: rawGet('lang') || deviceLang(), langAuto: !rawGet('lang'),
    theme: rawGet('theme') || deviceTheme(), themeAuto: !rawGet('theme'),
    route: { name: 'home', id: null }, prevRoute: null,
    enroll: lget('enroll', {}), saved: lget('saved', []), read: lget('read', []),
    prefs: lget('prefs', { newCourses: true, live: true, expiry: true, offers: !!user.news, showName: true, visible: true }),
    q: '', disc: 'all', stage: null, price: null, sort: '0',
    open: null, drawer: false, mini: rawGet('mini') === '1', dtab: 'about', mytab: 'active', ntab: 'all',
    code: '', codeErr: '', codeFor: null, notice: welcome ? { k: 'k-green', icon: 'sparkle', html: '' } : null, edit: {},
    log: lget('log', {}), qb: lget('qb', { ans: 0, cor: 0, topics: {}, sets: {} }), goal: lget('goal', 240), fs: rawGet('fs') || 'm',
    qtype: 'general', qdisc: user.disc || 'all', prac: null, chat: S0chat, recent: lget('recent', []), sug: false,
    compact: false, dockAway: false, dir: ''
  };
  function L(a, e) { return S.lang === 'ar' ? a : e; }
  function tx(p) { return p ? (S.lang === 'ar' ? p[0] : p[1]) : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function n(v) { return S.lang === 'ar' ? Number(v).toLocaleString('ar-IQ') : Number(v).toLocaleString('en-US'); }
  function iqd(v) { return v === 0 ? L('مجاني', 'Free') : '<span class="num">' + Number(v).toLocaleString('en-US') + '</span> <small>' + L('د.ع', 'IQD') + '</small>'; }
  function course(id) { return DB.courses.find(function (c) { return c.id === id; }); }
  function doctor(id) { return DB.doctors.find(function (d) { return d.id === id; }); }
  function disc(id) { return REF.disciplines.find(function (d) { return d.id === id; }); }
  function uniName(id) { if (id === 'pending') return user.uniPending ? user.uniPending.name : ''; var u = REF.universities.find(function (x) { return x.id === id; }); return u ? tx(u.name) : ''; }
  function w5(p) { return 'w' + Math.max(0, Math.min(100, Math.round(p / 5) * 5)); }
  function firstName() { var nm = (user.name || '').replace(/^(د\.|م\.)\s*/, ''); return nm.split(/\s+/)[0] || L('صديقنا', 'there'); }

  /* ---------- feedback ---------- */
  function haptic(kind) { if (!navigator.vibrate) return; try { navigator.vibrate(kind === 'err' ? [28, 50, 28] : kind === 'ok' ? [14, 40, 22] : 9); } catch (e) { /* not allowed */ } }
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('button, .chk, a.cc, a.dc, a.nav, .dock a');
    if (!b || b.disabled) return;
    var r = b.getBoundingClientRect(), cs = getComputedStyle(b), d = Math.max(r.width, r.height) * 2.2;
    var box = document.createElement('span'), s = document.createElement('span');
    box.className = 'rip-box'; box.style.left = r.left + 'px'; box.style.top = r.top + 'px'; box.style.width = r.width + 'px'; box.style.height = r.height + 'px'; box.style.borderRadius = cs.borderRadius; box.style.color = cs.color;
    s.className = 'rip'; s.style.width = s.style.height = d + 'px'; s.style.left = (e.clientX - r.left - d / 2) + 'px'; s.style.top = (e.clientY - r.top - d / 2) + 'px';
    box.appendChild(s); document.body.appendChild(box); setTimeout(function () { box.remove(); }, 650);
  }, { passive: true });

  /* ---------- morphing render ---------- */
  function keyOf(x) { return x.nodeType === 1 ? (x.getAttribute('data-key') || x.id || '') : ''; }
  function patch(a, b) {
    var live = [].slice.call(a.childNodes), next = [].slice.call(b.childNodes);
    next.forEach(function (y, i) {
      var x = live[i];
      if (!x) { a.appendChild(y); return; }
      if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName || keyOf(x) !== keyOf(y)) { a.replaceChild(y, x); return; }
      if (x.nodeType !== 1) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
      var j, at;
      for (j = x.attributes.length - 1; j >= 0; j--) { at = x.attributes[j].name; if (!y.hasAttribute(at) && at !== 'style') x.removeAttribute(at); }
      for (j = 0; j < y.attributes.length; j++) { at = y.attributes[j]; if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value); }
      if (x.nodeName === 'INPUT') { if (x.type === 'checkbox') x.checked = y.hasAttribute('checked'); else if (document.activeElement !== x && x.value !== (y.getAttribute('value') || '')) x.value = y.getAttribute('value') || ''; }
      if (x.nodeName === 'IMG' && x.getAttribute('src') !== y.getAttribute('src')) x.src = y.getAttribute('src');
      patch(x, y);
    });
    for (var k = next.length; k < live.length; k++) if (live[k].parentNode === a) a.removeChild(live[k]);
  }
  function morph(root, html) { var t = document.createElement('div'); t.innerHTML = html; patch(root, t); }
  function placeIndicators() {
    document.querySelectorAll('.seg-ind').forEach(function (ind) {
      var on = ind.parentNode.querySelector('[aria-pressed=true],[aria-current=page],[aria-selected=true]');
      if (!on) { ind.style.opacity = '0'; return; }
      var pr = ind.parentNode.getBoundingClientRect(), r = on.getBoundingClientRect(), sc = ind.parentNode.offsetWidth ? pr.width / ind.parentNode.offsetWidth : 1;
      ind.style.opacity = '1'; ind.style.width = (r.width / sc) + 'px'; ind.style.transform = 'translateX(' + ((r.left - pr.left) / sc - ind.parentNode.clientLeft + ind.parentNode.scrollLeft) + 'px)';
    });
  }
  var piT; function placeLater() { clearTimeout(piT); piT = setTimeout(placeIndicators, 460); }
  window.addEventListener('resize', placeIndicators);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeIndicators);
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function vt(kind, x, y, fn) {
    if (!document.startViewTransition || reduced) { fn(); return; }
    var h = document.documentElement; h.style.setProperty('--vx', x + 'px'); h.style.setProperty('--vy', y + 'px'); h.dataset.vt = kind;
    var t = document.startViewTransition(fn); t.finished.then(function () { delete h.dataset.vt; }, function () { delete h.dataset.vt; });
  }

  /* ---------- small components ---------- */
  function seg(act, cur, opts, cls) {
    return '<div class="seg fixed ' + (cls || 'full') + '" role="group"><span class="seg-ind" aria-hidden="true"></span>' + opts.map(function (o) { return '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function dd(o) {
    var open = S.open === o.id;
    return '<div class="dd' + (open ? ' open' : '') + (o.cls ? ' ' + o.cls : '') + '" data-dd="' + o.id + '"><button type="button" class="dd-head" data-act="dd" data-v="' + o.id + '" aria-expanded="' + open + '">' +
      (o.icon ? '<span class="dd-ic' + (o.k ? ' ' + o.k : '') + '">' + ic(o.icon) + '</span>' : '') + '<span class="dd-t">' + (o.label ? '<span class="dd-l">' + o.label + '</span>' : '') + '<span class="dd-v' + (o.value ? '' : ' ph') + '">' + (o.value || o.ph || '') + '</span></span>' + (o.badge || '') +
      '<span class="dd-chev">' + ic('chev') + '</span></button><div class="dd-body"' + (open ? '' : ' inert') + '><div class="dd-in"><div class="dd-panel">' + o.panel() + '</div></div></div></div>';
  }
  function opts(id, list, cur, any) {
    return '<div class="dd-list" role="listbox">' + (any ? '<button type="button" class="opt" role="option" data-act="pick" data-dd="' + id + '" data-v="" aria-selected="' + (cur === null) + '"><span class="grow"><b>' + any + '</b></span>' + (cur === null ? ic('check') : '') + '</button>' : '') + list.map(function (t, i) {
      return '<button type="button" class="opt" role="option" data-act="pick" data-dd="' + id + '" data-v="' + i + '" aria-selected="' + (cur === String(i)) + '"><span class="grow"><b>' + tx(t) + '</b></span>' + (cur === String(i) ? ic('check') : '') + '</button>';
    }).join('') + '</div>';
  }
  function avatarImg(cls) { return '<img class="av-img ' + (cls || '') + '" src="' + esc(user.photo || AVATAR) + '" alt="" width="56" height="56">'; }
  function docAv(d, size) { return '<span class="av ' + (d.g || '') + ' ' + (size || '') + '" aria-hidden="true">' + esc(d.initials) + '</span>'; }
  function stars(r, c) { return '<span class="stars">' + ic('star') + '<span class="num">' + r.toFixed(1) + '</span>' + (c != null ? '<span class="muted">(' + n(c) + ')</span>' : '') + '</span>'; }
  function pill(k, icon, t) { return '<span class="pill ' + k + '"><i>' + ic(icon) + '</i>' + t + '</span>'; }
  function backBtn() { return '<button type="button" class="ibtn" data-act="back" aria-label="' + L('رجوع', 'Back') + '">' + ic('back', 'dir') + '</button>'; }
  function isEnrolled(id) { var e = S.enroll[id]; return e && e.ends > Date.now(); }
  function lessonsOf(c) { var out = []; c.curr.forEach(function (s, i) { s.l.forEach(function (l, j) { out.push({ key: i + '-' + j, s: s, l: l }); }); }); return out; }
  function progOf(id) { var e = S.enroll[id], c = course(id); if (!e || !c) return 0; var t = lessonsOf(c).length; return t ? Math.round(((e.done || []).length / t) * 100) : 0; }
  function nextLesson(id) { var e = S.enroll[id] || {}, done = e.done || []; return lessonsOf(course(id)).find(function (x) { return done.indexOf(x.key) < 0; }); }
  function today(off) { var d = new Date(); d.setDate(d.getDate() - (off || 0)); return d.toISOString().slice(0, 10); }
  function logAdd(min, les, q) { var k = today(), e = S.log[k] || { min: 0, les: 0, q: 0 }; e.min += min || 0; e.les += les || 0; e.q += q || 0; S.log[k] = e; lset('log', S.log); }
  function weekMin() { var t = 0; for (var i = 0; i < 7; i++) { var e = S.log[today(i)]; if (e) t += e.min; } return t; }
  function streak() { var n0 = 0; for (var i = 0; i < 365; i++) { var e = S.log[today(i)]; if (e && (e.min || e.q)) n0++; else if (i > 0) break; } return n0; }
  function accuracy() { return S.qb.ans ? Math.round(S.qb.cor / S.qb.ans * 100) : 0; }
  function hm(min) { if (min < 60) return S.lang === 'ar' ? n(min) + ' د' : min + 'm'; var h = Math.round(min / 6) / 10; return S.lang === 'ar' ? h.toLocaleString('ar-IQ') + ' س' : h + 'h'; }
  function daysLeft(id) { var e = S.enroll[id]; return e ? Math.max(0, Math.ceil((e.ends - Date.now()) / 864e5)) : 0; }
  function ring(p, size) { var r = (size - 8) / 2, c = 2 * Math.PI * r; return '<span class="ring-p"><svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true"><circle class="bgc" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="7"/><circle class="fgc" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="7" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - p / 100)).toFixed(1) + '"/></svg><b>' + Math.round(p) + '%</b></span>'; }
  function badge(c) {
    if (c.badge === 'best') return '<span class="tag gold">' + ic('star', 's') + L('الأكثر طلباً', 'Bestseller') + '</span>';
    if (c.badge === 'new') return '<span class="tag">' + ic('sparkle', 's') + L('جديد', 'New') + '</span>';
    if (c.badge === 'free') return '<span class="tag">' + ic('gift', 's') + L('مجاني', 'Free') + '</span>';
    return '';
  }
  function courseCard(c) {
    var d = doctor(c.doc), saved = S.saved.indexOf(c.id) >= 0, en = isEnrolled(c.id);
    return '<article class="cc glass lift" data-key="cc-' + c.id + '"><a class="cc-cover cover ' + c.cover + '" href="#course-' + c.id + '" aria-label="' + esc(tx(c.t)) + '"><span class="cc-disc">' + tx(disc(c.disc).name) + '</span><span class="play">' + ic('play') + '</span></a>' +
      '<span class="bm"><button type="button" class="ibtn sm' + (saved ? ' on' : '') + '" data-act="save" data-v="' + c.id + '" aria-pressed="' + saved + '" aria-label="' + L('حفظ', 'Save') + '">' + ic('bookmark') + '</button></span>' +
      '<div class="row wrap">' + badge(c) + (en ? pill('k-green', 'check', L('مشترك', 'Enrolled')) : '') + '</div>' +
      '<a class="cc-t" href="#course-' + c.id + '"><h3>' + esc(tx(c.t)) + '</h3></a>' +
      '<a class="doc" href="#doctor-' + d.id + '">' + docAv(d, 's32') + '<span>' + esc(tx(d.name)) + '</span><span class="verified">' + ic('check') + '</span></a>' +
      '<div class="meta">' + stars(c.rating, c.rc) + '<span class="dot-sep"></span><span>' + n(c.lessons) + ' ' + L('درس', 'lessons') + '</span><span class="dot-sep"></span><span>' + tx(REF.stages[c.stage]) + '</span></div>' +
      '<div class="cc-foot"><span class="price">' + iqd(c.price) + '</span><a class="btn sm" href="#course-' + c.id + '">' + L('التفاصيل', 'Details') + ic('arrow', 'dir s') + '</a></div></article>';
  }
  function doctorCard(d) {
    return '<a class="dc glass lift" href="#doctor-' + d.id + '" data-key="dc-' + d.id + '"><span class="av-wrap">' + docAv(d, 's72 ring') + '<span class="verified">' + ic('check') + '</span></span><h3>' + esc(tx(d.name)) + '</h3><span class="spec">' + esc(tx(d.title)) + '</span>' +
      '<span class="xs muted">' + esc(uniName(d.uni)) + '</span><div class="row">' + stars(d.rating, d.reviews) + '</div><span class="tag">' + ic(d.channel.type === 'telegram' ? 'tg' : 'wa', 's') + (d.channel.type === 'telegram' ? L('تيليجرام', 'Telegram') : L('واتساب', 'WhatsApp')) + '</span></a>';
  }
  function notice() {
    if (!S.notice) return '';
    var html = S.notice.html || ('<b>' + L('حسابك جاهز يا ' + esc(firstName()) + ' 🎉', 'You’re all set, ' + esc(firstName()) + ' 🎉') + '</b>');
    return '<div class="alert ' + S.notice.k + ' notice" role="status"><span class="ic">' + ic(S.notice.icon) + '</span><div class="grow small">' + html + '</div><button type="button" class="ibtn xs" data-act="unnotice" aria-label="' + L('إخفاء', 'Dismiss') + '">' + ic('x', 's') + '</button></div>';
  }
  var nTimer;
  function say(k, icon, html, ms) { S.notice = { k: k, icon: icon, html: html }; var el = $('#notice'); if (el) el.innerHTML = notice(); clearTimeout(nTimer); nTimer = setTimeout(function () { S.notice = null; var e2 = $('#notice'); if (e2) e2.innerHTML = ''; }, ms || 6000); }

  /* ---------- activation code ---------- */
  var CODE_RX = /^PHC-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
  function normCode(v) { var c = String(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.indexOf('PHC') === 0) c = c.slice(3); c = c.slice(0, 8); return 'PHC-' + c.slice(0, 4) + (c.length > 4 ? '-' + c.slice(4) : ''); }
  function codeBox(forId) {
    var c = forId ? course(forId) : null;
    return '<div class="codebox" data-key="code-' + (forId || 'any') + '"><label class="lab" for="code-in">' + L('كود التفعيل', 'Activation code') + '</label>' +
      '<div class="row fixed codeflow"><div class="fld codein grow' + (S.codeErr && S.codeFor === (forId || '') ? ' bad' : '') + '">' + ic('key') + '<input id="code-in" data-for="' + (forId || '') + '" value="' + esc(S.codeFor === (forId || '') ? S.code : '') + '" placeholder="PHC-XXXX-XXXX" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="13" enterkeyhint="done" dir="ltr"></div>' +
      '<button type="button" class="gbtn" data-act="redeem" data-v="' + (forId || '') + '">' + L('تفعيل', 'Activate') + '</button></div>' +
      (S.codeErr && S.codeFor === (forId || '') ? '<p class="err" role="alert">' + ic('warn') + esc(S.codeErr) + '</p>' : '') +
      '<p class="hint">' + (c ? L('يصلك الكود من ' + esc(tx(doctor(c.doc).name)) + ' بعد إتمام الاشتراك معه.', 'You get the code from ' + esc(tx(doctor(c.doc).name)) + ' once you subscribe with them.') : L('الكود يحدد الكورس تلقائياً ويرتبط بحسابك فقط.', 'The code identifies the course and is tied to your account only.')) + '</p></div>';
  }
  function redeem(forId) {
    var v = S.codeFor === (forId || '') ? S.code : '';
    S.codeFor = forId || '';
    if (!CODE_RX.test(v)) { S.codeErr = L('صيغة الكود غير صحيحة. مثال: PHC-7KQ2-M9XA', 'Invalid format. Example: PHC-7KQ2-M9XA'); haptic('err'); render('#code-in'); return; }
    var id = forId || (DB.courses.find(function (c) { return !isEnrolled(c.id) && c.price > 0; }) || DB.courses[0]).id, c = course(id);
    S.enroll[id] = { code: v, since: Date.now(), ends: Date.now() + c.access * 864e5, done: [] }; lset('enroll', S.enroll);
    S.code = ''; S.codeErr = ''; haptic('ok');
    say('k-green', 'checkc', '<b>' + L('تم التفعيل!', 'Activated!') + '</b> ' + esc(tx(c.t)) + ' — ' + L('متاح لمدة ' + n(c.access) + ' يوماً. (معاينة: يُقبل أي كود بالصيغة الصحيحة)', 'available for ' + c.access + ' days. (Preview: any correctly formatted code works)'), 8000);
    render();
  }

  /* ---------- shell ---------- */
  var NAV = [
    ['home', 'home', ['الرئيسية', 'Home']], ['explore', 'compass', ['استكشف', 'Explore']], ['assistant', 'sparkle', ['المساعد', 'Assistant']],
    ['my', 'book', ['كورساتي', 'Courses']], ['progress', 'chart', ['تقدّمي', 'Progress']]
  ];
  function unread() { return DB.notifications.filter(function (x, i) { return x.unread && S.read.indexOf(i) < 0; }).length; }
  function navItem(id, icon, label, count, k) {
    var r = S.route.name, on = r === id || (id === 'explore' && (r === 'course' || r === 'doctor')) || (id === 'qbank' && r === 'practice');
    return '<a class="nav" href="#' + id + '"' + (on ? ' aria-current="page"' : '') + '><span class="nav-ic' + (k ? ' ' + k : '') + '">' + ic(icon) + '</span><span class="lbl">' + tx(label) + '</span>' + (count ? '<span class="cnt hot num">' + count + '</span>' : '') + '</a>';
  }
  function menuBody() {
    var myCount = Object.keys(S.enroll).filter(isEnrolled).length;
    return '<div class="side-top"><a class="brand" href="#home"><span class="logo" aria-hidden="true"></span><span class="brand-t"><b>Pharmosia</b><b>فارموسيا</b></span></a>' +
      '<button type="button" class="ibtn sm hide-m" data-act="mini" aria-label="' + L('طي القائمة', 'Collapse menu') + '">' + ic('sidebar') + '</button><button type="button" class="ibtn sm show-m" data-act="drawer" aria-label="' + L('إغلاق القائمة', 'Close menu') + '">' + ic('x') + '</button></div>' +
      '<a class="me glass" href="#account">' + avatarImg('s40') + '<span class="me-t"><b>' + esc(user.name) + '</b><span>' + esc(tx(disc(user.disc) && disc(user.disc).name)) + ' · ' + esc(uniName(user.uni)) + '</span></span><span class="me-go">' + L('حسابي', 'Account') + ic('chev', 'dir-chev s') + '</span></a>' +
      '<div class="side-sec">' + L('التعلّم', 'Learning') + '</div>' +
      navItem('home', 'home', NAV[0][2]) + navItem('explore', 'compass', NAV[1][2]) + navItem('my', 'book', ['كورساتي', 'My courses'], myCount) + navItem('saved', 'bookmark', ['المحفوظات', 'Saved'], S.saved.length) +
      '<div class="side-sec">' + L('الدراسة الذكية', 'Smart study') + '</div>' +
      navItem('assistant', 'sparkle', ['المساعد الذكي', 'AI assistant'], 0, 'k-violet') + navItem('qbank', 'quiz', ['بنك الأسئلة', 'Question bank'], 0, 'k-indigo') + navItem('progress', 'chart', ['تقدّمي وتحليلاتي', 'My progress'], 0, 'k-mint') +
      '<div class="side-sec">' + L('الحساب', 'Account') + '</div>' +
      navItem('notifications', 'bell', ['الإشعارات', 'Notifications'], unread()) + navItem('account', 'user', ['حسابي', 'My account']) + navItem('settings', 'settings', ['الإعدادات', 'Settings']) +
      '<div class="side-sec">' + L('الدعم', 'Support') + '</div>' +
      navItem('terms', 'review', ['الشروط والتعليمات', 'Terms & instructions']) + navItem('help', 'help', ['المساعدة والأسئلة', 'Help & FAQ']) +
      '<div class="side-prefs fixed">' + prefSw('lang', S.lang, [['ar', 'ع', 'ar'], ['en', 'EN', 'en']], S.langAuto) + prefSw('theme', S.theme, [['light', ic('sun')], ['dark', ic('moon')]], S.themeAuto) + '</div>' +
      '<button type="button" class="nav danger" data-act="logout"><span class="nav-ic">' + ic('logout') + '</span><span class="lbl">' + L('تسجيل الخروج', 'Sign out') + '</span></button>';
  }
  function prefSw(act, cur, list, auto) {
    return '<div class="pref-sw glass fixed" role="group"><span class="seg-ind" aria-hidden="true"></span>' + list.map(function (o) { return '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '"' + (o[2] ? ' lang="' + o[2] + '"' : '') + '>' + o[1] + '</button>'; }).join('') + (auto ? '<span class="auto">' + L('تلقائي', 'Auto') + '</span>' : '') + '</div>';
  }
  var TITLES = { home: ['الرئيسية', 'Home'], explore: ['استكشف', 'Explore'], my: ['كورساتي', 'My courses'], saved: ['المحفوظات', 'Saved'], notifications: ['الإشعارات', 'Notifications'], account: ['حسابي', 'My account'], settings: ['الإعدادات', 'Settings'], terms: ['الشروط والتعليمات', 'Terms & instructions'], help: ['المساعدة والأسئلة', 'Help & FAQ'], progress: ['تقدّمي', 'My progress'], qbank: ['بنك الأسئلة', 'Question bank'], assistant: ['المساعد الذكي', 'AI assistant'], practice: ['تدريب', 'Practice'], course: ['الكورس', 'Course'], doctor: ['ملف الأستاذ', 'Instructor'] };
  var SUBS = { explore: ['كورسات وأساتذة في كل التخصصات', 'Courses and instructors across every field'], my: ['اشتراكاتك وتفعيل الأكواد', 'Your subscriptions and activation codes'], saved: ['كورسات حفظتها لوقت لاحق', 'Courses you saved for later'], notifications: ['آخر التحديثات من كورساتك وأساتذتك', 'Latest from your courses and instructors'], account: ['معلوماتك الشخصية والدراسية', 'Your personal and study details'], settings: ['اللغة والمظهر والإشعارات والخصوصية', 'Language, appearance, notifications and privacy'], terms: ['كل ما تحتاج معرفته قبل الاشتراك وبعده', 'Everything to know before and after subscribing'], help: ['إجابات سريعة وبلاغات', 'Quick answers and reports'], progress: ['تحليلات تتحدّث مع كل درس وسؤال', 'Analytics that update with every lesson and question'], qbank: ['أسئلة عامة، بأسلوب الوزاري، وحالات سريرية', 'General, ministerial-style and clinical cases'] };
  function pageHead(r) {
    var t = TITLES[r], sub = SUBS[r]; if (!t) return '';
    var act = r === 'notifications' && unread() ? '<button type="button" class="btn sm" data-act="readall">' + ic('checkc', 's') + L('تعليم الكل كمقروء', 'Mark all read') + '</button>' : r === 'my' ? '<a class="btn sm" href="#explore">' + ic('compass', 's') + L('تصفّح', 'Browse') + '</a>' : '';
    return '<header class="page-h fixed" data-key="ph-' + r + '"><div class="grow"><h1>' + tx(t) + '</h1>' + (sub ? '<p class="muted">' + tx(sub) + '</p>' : '') + '</div>' + act + '</header>';
  }
  function topBar() {
    var sub = ['course', 'doctor', 'practice'].indexOf(S.route.name) >= 0;
    return '<header class="top glass fixed' + (S.compact ? ' compact' : '') + '" id="topbar">' +
      (sub ? backBtn() : '') +
      '<a class="brand top-brand" href="#home" aria-label="Pharmosia — ' + L('الرئيسية', 'Home') + '"><span class="logo" aria-hidden="true"></span><span class="brand-t"><b>Pharmosia</b><b>فارموسيا</b></span></a>' +
      '<span class="grow"></span><span class="pill k-gold plain hide-s">' + L('بيانات توضيحية', 'Sample data') + '</span>' +
      '<button type="button" class="ibtn menu-btn" data-act="drawer" aria-label="' + L('القائمة', 'Menu') + '" aria-expanded="' + S.drawer + '">' + ic('list') + (unread() ? '<span class="dot"></span>' : '') + '</button></header>';
  }
  function dock() {
    var r = S.route.name, cur = r === 'course' || r === 'doctor' ? 'explore' : r === 'saved' ? 'my' : r;
    var hide = ['course', 'doctor', 'practice', 'assistant'].indexOf(r) >= 0;
    return '<nav class="dock glass fixed' + (S.dockAway || hide ? ' away' : '') + '" aria-label="' + L('التنقل', 'Navigation') + '"' + (hide ? ' inert' : '') + '>' + NAV.map(function (x) {
      var on = cur === x[0];
      if (x[0] === 'assistant') return '<a class="fab" href="#assistant" aria-label="' + tx(x[2]) + '"' + (on ? ' aria-current="page"' : '') + '><span class="fab-in">' + ic('sparkle', 'l') + '</span><span class="lbl">' + tx(x[2]) + '</span></a>';
      return '<a class="dk" href="#' + x[0] + '"' + (on ? ' aria-current="page"' : '') + '><span class="dk-ic">' + ic(x[1]) + '</span><span class="lbl">' + tx(x[2]) + '</span></a>';
    }).join('') + '</nav>';
  }

  /* ---------- views ---------- */
  function sec(title, link, body, key) { return '<section class="stack" data-key="' + (key || '') + '"><div class="sec-h"><h2>' + title + '</h2>' + (link || '') + '</div>' + body + '</section>'; }
  function home() {
    var mine = Object.keys(S.enroll).filter(isEnrolled), d = disc(user.disc), un = unread();
    var forYou = DB.courses.filter(function (c) { return !user.disc || REF.groupOf[c.disc] === REF.groupOf[user.disc]; }).sort(function (a, b) { return (b.disc === user.disc) - (a.disc === user.disc) || b.rating - a.rating; });
    var hero = '<section class="hello glass fixed" data-key="hero"><div class="grow"><span class="eyebrow">' + greeting() + '</span><h1>' + L('أهلاً، ', 'Hi, ') + esc(firstName()) + '</h1>' +
      '<div class="chips-l">' + (d ? '<span>' + ic(d.icon, 's') + tx(d.name) + '</span>' : '') + '<span>' + ic('building', 's') + esc(uniName(user.uni)) + '</span>' + (user.stage != null ? '<span>' + ic('cap', 's') + tx(REF.stages[+user.stage]) + '</span>' : '') + '</div></div>' +
      '<a class="bell-card glass" href="#notifications" aria-label="' + L('الإشعارات', 'Notifications') + '">' + ic('bell', 'l') + (un ? '<i class="bdg num">' + un + '</i>' : '') + '<span class="xs">' + (un ? L(n(un) + ' جديد', un + ' new') : L('لا جديد', 'All read')) + '</span></a></section>';
    var cont = '';
    if (mine.length) {
      var id = mine.slice().sort(function (a, b) { return (S.enroll[b].last || 0) - (S.enroll[a].last || 0); })[0], c = course(id), nx = nextLesson(id), p = progOf(id);
      cont = '<a class="resume glass fixed" href="#course-' + id + '" data-key="resume"><span class="mcover cover ' + c.cover + '">' + ic('play', 'l') + '</span><span class="grow"><span class="xs eyebrow">' + L('أكمل من حيث توقفت', 'Pick up where you left off') + '</span><b>' + esc(tx(c.t)) + '</b><span class="xs muted">' + (nx ? L('التالي: ', 'Next: ') + esc(tx(nx.l.t)) : L('أنهيت كل الدروس 🎉', 'All lessons done 🎉')) + '</span><span class="bar"><i class="' + w5(p) + '"></i></span></span>' + ring(p, 58) + '</a>';
    }
    var tiles = [['my', 'key', 'k-mint', ['تفعيل كود', 'Activate code'], ['افتح كورسك', 'Unlock a course']], ['qbank', 'quiz', 'k-indigo', ['بنك الأسئلة', 'Question bank'], ['عامة ووزارية وحالات', 'General, ministerial, cases']], ['assistant', 'sparkle', 'k-violet', ['المساعد الذكي', 'AI assistant'], ['اشرح، لخّص، اختبرني', 'Explain, summarise, quiz']], ['progress', 'chart', 'k-sky', ['تقدّمي', 'My progress'], ['تحليلات دراستك', 'Your study analytics']], ['saved', 'bookmark', 'k-gold', ['المحفوظات', 'Saved'], [n(S.saved.length) + ' كورس', S.saved.length + ' courses']], ['terms', 'review', 'k-rose', ['الشروط', 'Terms'], ['قبل أن تشترك', 'Before you subscribe']]];
    var quick = '<section class="tiles fixed" data-key="tiles">' + tiles.map(function (t) { return '<a class="tile glass ' + t[2] + '" href="#' + t[0] + '"><span class="tile-ic">' + ic(t[1], 'l') + '</span><b>' + tx(t[3]) + '</b><span class="xs muted">' + tx(t[4]) + '</span></a>'; }).join('') + '</section>';
    var wm = weekMin(), gp = Math.min(100, Math.round(wm / S.goal * 100));
    var snap = '<a class="snap glass fixed" href="#progress" data-key="snap">' + ring(gp, 76) + '<span class="grow"><b>' + L('هدف الأسبوع', 'Weekly goal') + '</b><span class="small muted">' + hm(wm) + ' / ' + hm(S.goal) + '</span></span>' +
      '<span class="snap-k"><b class="num">' + n(streak()) + '</b><span class="xs muted">' + L('أيام متتالية', 'day streak') + '</span></span><span class="snap-k"><b class="num">' + (S.qb.ans ? accuracy() + '%' : '—') + '</b><span class="xs muted">' + L('دقة الأسئلة', 'accuracy') + '</span></span>' + ic('chev', 'dir-chev') + '</a>';
    var act = mine.length ? '' : '<section class="card glass activate fixed" data-key="act"><div class="grow stack"><h2>' + ic('key') + L('فعّل أول كورس لك', 'Activate your first course') + '</h2>' +
      '<ol class="mini-steps"><li><b>' + L('اختر كورساً', 'Pick a course') + '</b>' + L('حسب تخصصك ومرحلتك', 'By field and year') + '</li><li><b>' + L('راسل الأستاذ', 'Message the instructor') + '</b>' + L('تيليجرام أو واتساب', 'Telegram or WhatsApp') + '</li><li><b>' + L('أدخل الكود', 'Enter the code') + '</b>' + L('يُفتح فوراً', 'Opens instantly') + '</li></ol>' + codeBox('') + '</div></section>';
    var liveSec = sec(L('دروس اليوم المباشرة', 'Today’s live lessons'), '', '<div class="tl">' + DB.live.map(function (l) {
      var dd2 = doctor(l.doc);
      return '<div class="tl-i ' + l.k + '"><span class="ic">' + ic(l.icon, 'l') + '</span><div class="grow"><span class="when">' + tx(l.when) + '</span><b class="d-block">' + tx(l.t) + '</b><a class="xs" href="#doctor-' + dd2.id + '">' + esc(tx(dd2.name)) + '</a></div><button type="button" class="btn sm" data-act="remind">' + ic('bell', 's') + L('ذكّرني', 'Remind me') + '</button></div>';
    }).join('') + '</div>', 'live');
    return hero + cont + quick + snap + act +
      sec(L('مقترحة لك', 'Recommended for you'), '<a class="linkbtn" href="#explore">' + L('عرض الكل', 'See all') + '</a>', '<div class="hscroll fixed">' + forYou.slice(0, 6).map(courseCard).join('') + '</div>', 'rec') +
      '<div class="cols">' + liveSec + sec(L('تصفّح حسب التخصص', 'Browse by field'), '', '<div class="disc-grid fixed">' + REF.disciplines.filter(function (x) { return x.id !== 'other'; }).map(function (x) { return '<button type="button" class="disc" data-act="go-disc" data-v="' + x.id + '"><span class="di ' + x.k + '">' + ic(x.icon) + '</span>' + tx(x.name) + '</button>'; }).join('') + '</div>', 'fields') + '</div>' +
      sec(L('أساتذة مميزون', 'Featured instructors'), '<a class="linkbtn" href="#explore">' + L('الكل', 'All') + '</a>', '<div class="hscroll fixed">' + DB.doctors.map(doctorCard).join('') + '</div>', 'docs');
  }
  function greeting() { var h = new Date().getHours(); return h < 12 ? L('صباح الخير', 'Good morning') : h < 18 ? L('نهارك سعيد', 'Good afternoon') : L('مساء الخير', 'Good evening'); }

  /* ---------- progress & analytics (synced with lessons and question bank) ---------- */
  var GOALS = [[120, ['ساعتان', '2 hours']], [240, ['٤ ساعات', '4 hours']], [360, ['٦ ساعات', '6 hours']], [600, ['١٠ ساعات', '10 hours']]];
  function progressPage() {
    var mine = Object.keys(S.enroll).filter(isEnrolled), wm = weekMin(), gp = Math.min(100, Math.round(wm / S.goal * 100));
    var totalDone = mine.reduce(function (t, id) { return t + ((S.enroll[id].done || []).length); }, 0);
    var avg = mine.length ? Math.round(mine.reduce(function (t, id) { return t + progOf(id); }, 0) / mine.length) : 0;
    var days = [], mx = 30;
    for (var i = 6; i >= 0; i--) { var k = today(i), e = S.log[k] || { min: 0, q: 0 }; mx = Math.max(mx, e.min); days.push({ k: k, e: e, d: new Date(k) }); }
    var wd = S.lang === 'ar' ? ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var bars = '<div class="wbars fixed" role="img" aria-label="' + L('دقائق الدراسة آخر ٧ أيام', 'Study minutes, last 7 days') + '">' + days.map(function (x, j) {
      return '<div class="wb' + (j === 6 ? ' now' : '') + '"><span class="wb-v num">' + (x.e.min ? x.e.min : '') + '</span><span class="wb-c"><i class="h' + Math.round(x.e.min / mx * 20) * 5 + '"></i></span><span class="wb-l">' + wd[x.d.getDay()] + '</span></div>';
    }).join('') + '</div>';
    var kpis = '<div class="grid g4 keep" data-key="kpi">' + [['clock', hm(wm), L('دراسة هذا الأسبوع', 'studied this week'), 'k-mint'], ['sparkle', n(streak()), L('أيام متتالية', 'day streak'), 'k-gold'], ['video', n(totalDone), L('دروس مكتملة', 'lessons done'), 'k-indigo'], ['quiz', S.qb.ans ? accuracy() + '%' : '—', L('دقة الإجابات (' + n(S.qb.ans) + ')', 'accuracy (' + S.qb.ans + ')'), 'k-sky']].map(function (s) { return '<div class="stat glass ' + s[3] + '"><span class="si">' + ic(s[0]) + '</span><span><span class="sv">' + s[1] + '</span><span class="sl d-block">' + s[2] + '</span></span></div>'; }).join('') + '</div>';
    var goal = '<section class="card glass goal fixed" data-key="goal">' + ring(gp, 110) + '<div class="grow stack"><h2>' + L('هدف الأسبوع', 'Weekly goal') + '</h2><p class="muted small">' + (gp >= 100 ? L('أحسنت! حققت هدفك هذا الأسبوع.', 'Well done — you hit this week’s goal.') : L('متبقٍ ' + hm(Math.max(0, S.goal - wm)) + ' لتحقيق هدفك.', hm(Math.max(0, S.goal - wm)) + ' left to reach your goal.')) + '</p>' +
      dd({ id: 'goal', icon: 'clock', label: L('الهدف الأسبوعي', 'Weekly target'), value: tx((GOALS.find(function (g) { return g[0] === S.goal; }) || GOALS[1])[1]), panel: function () { return '<div class="dd-list chips-list">' + GOALS.map(function (g) { return '<button type="button" class="chip" data-act="goal" data-v="' + g[0] + '" aria-pressed="' + (S.goal === g[0]) + '">' + tx(g[1]) + '</button>'; }).join('') + '</div>'; } }) + '</div></section>';
    var courses = mine.length ? '<div class="stack">' + mine.map(function (id) {
      var c = course(id), p = progOf(id), nx = nextLesson(id), all = lessonsOf(c).length, dn = (S.enroll[id].done || []).length;
      return '<a class="pc glass fixed" href="#course-' + id + '" data-key="pc-' + id + '">' + ring(p, 58) + '<span class="grow"><b>' + esc(tx(c.t)) + '</b><span class="xs muted d-block">' + L(n(dn) + ' من ' + n(all) + ' عنصر · متبقٍ ' + n(daysLeft(id)) + ' يوماً', dn + ' of ' + all + ' items · ' + daysLeft(id) + ' days left') + '</span>' + (nx ? '<span class="xs d-block next">' + ic('play', 's') + esc(tx(nx.l.t)) + '</span>' : '') + '</span>' + ic('chev', 'dir-chev') + '</a>';
    }).join('') + '</div>' : '<div class="empty glass card"><span class="ti">' + ic('book', 'xl') + '</span><h3>' + L('لا توجد كورسات مفعّلة بعد', 'No active courses yet') + '</h3><p class="muted small">' + L('فعّل كورساً وسيظهر تقدّمك هنا تلقائياً مع كل درس.', 'Activate a course and your progress shows up here with every lesson.') + '</p><a class="gbtn" href="#my">' + ic('key') + L('تفعيل كود', 'Activate a code') + '</a></div>';
    var topics = Object.keys(S.qb.topics);
    var strength = topics.length ? '<div class="stack">' + topics.map(function (t) { var o = S.qb.topics[t], pc = Math.round(o.c / o.a * 100); return '<div class="sk"><span class="grow"><b class="small">' + esc(t) + '</b><span class="bar ' + (pc < 60 ? 'weak' : '') + '"><i class="' + w5(pc) + '"></i></span></span><span class="num small">' + pc + '%</span>' + (pc < 60 ? '<span class="pill k-rose plain">' + L('يحتاج مراجعة', 'Needs review') + '</span>' : pc >= 85 ? '<span class="pill k-green plain">' + L('قوي', 'Strong') + '</span>' : '') + '</div>'; }).join('') + '</div>'
      : '<p class="muted small">' + L('حلّ أسئلة من بنك الأسئلة لنحدد نقاط قوتك وضعفك حسب المادة.', 'Answer questions in the Question bank to see strengths and weak spots by subject.') + '</p><a class="btn sm" href="#qbank">' + ic('quiz', 's') + L('ابدأ التدريب', 'Start practising') + '</a>';
    var ach = [[totalDone >= 1, 'play', ['أول درس', 'First lesson']], [totalDone >= 5, 'video', ['٥ دروس', '5 lessons']], [streak() >= 3, 'sparkle', ['٣ أيام متتالية', '3-day streak']], [S.qb.ans >= 10, 'quiz', ['١٠ أسئلة', '10 questions']], [S.qb.ans >= 10 && accuracy() >= 80, 'badge', ['دقة ٨٠٪', '80% accuracy']], [gp >= 100, 'checkc', ['هدف الأسبوع', 'Weekly goal']]];
    return kpis + goal +
      '<section class="card glass stack" data-key="week"><div class="sec-h"><h2>' + ic('chart') + L('آخر ٧ أيام', 'Last 7 days') + '</h2><span class="xs muted">' + L('دقائق الدراسة', 'study minutes') + '</span></div>' + bars + '</section>' +
      '<div class="cols fixed"><section class="stack" data-key="pcs"><h2>' + L('تقدّم الكورسات', 'Course progress') + '</h2>' + courses + '</section>' +
      '<aside class="stack"><section class="card glass stack" data-key="str"><h2>' + ic('trend') + L('القوة والضعف', 'Strengths & weak spots') + '</h2>' + strength + '</section>' +
      '<section class="card glass stack" data-key="ach"><h2>' + ic('badge') + L('الإنجازات', 'Achievements') + '</h2><div class="ach fixed">' + ach.map(function (a) { return '<span class="ach-i' + (a[0] ? ' on' : '') + '"><span class="ach-ic">' + ic(a[0] ? a[1] : 'lock') + '</span><span class="xs">' + tx(a[2]) + '</span></span>'; }).join('') + '</div></section></aside></div>' +
      '<p class="xs muted center">' + L('تُحسب التحليلات من نشاطك في هذا الجهاز (معاينة). في النسخة الحية تتزامن على كل أجهزتك.', 'Analytics are computed from your activity on this device (preview). In the live app they sync across devices.') + '</p>';
  }

  /* ---------- question bank ---------- */
  var QTYPES = [['general', ['عامة', 'General'], 'quiz'], ['ministerial', ['بأسلوب الوزاري', 'Ministerial-style'], 'review'], ['cases', ['حالات سريرية', 'Clinical cases'], 'stethoscope']];
  var LVL = [null, ['سهل', 'Easy', 'k-green'], ['متوسط', 'Medium', 'k-gold'], ['متقدم', 'Hard', 'k-rose']];
  function qbankPage() {
    var sets = LEARN.sets.filter(function (x) { return x.type === S.qtype && (S.qdisc === 'all' || x.disc === S.qdisc || REF.groupOf[x.disc] === REF.groupOf[S.qdisc]); });
    var d = disc(S.qdisc);
    return '<div class="grid g3 qstats" data-key="qs">' + [['quiz', n(S.qb.ans), L('سؤال محلول', 'answered'), 'k-indigo'], ['checkc', S.qb.ans ? accuracy() + '%' : '—', L('الدقة', 'accuracy'), 'k-green'], ['layers', n(Object.keys(S.qb.sets).length), L('مجموعات جرّبتها', 'sets tried'), 'k-gold']].map(function (s) { return '<div class="stat glass ' + s[3] + '"><span class="si">' + ic(s[0]) + '</span><span><span class="sv">' + s[1] + '</span><span class="sl d-block">' + s[2] + '</span></span></div>'; }).join('') + '</div>' +
      seg('qtype', S.qtype, QTYPES.map(function (q) { return [q[0], ic(q[2], 's') + tx(q[1])]; }), 'full tabs-seg') +
      dd({ id: 'qdisc', icon: d ? d.icon : 'cap', label: L('التخصص', 'Field'), value: d ? tx(d.name) : L('كل التخصصات', 'All fields'), panel: function () { return '<div class="dd-list chips-list"><button type="button" class="chip" data-act="qdisc" data-v="all" aria-pressed="' + (S.qdisc === 'all') + '">' + L('الكل', 'All') + '</button>' + REF.disciplines.filter(function (x) { return x.id !== 'other'; }).map(function (x) { return '<button type="button" class="chip" data-act="qdisc" data-v="' + x.id + '" aria-pressed="' + (S.qdisc === x.id) + '">' + tx(x.name) + '</button>'; }).join('') + '</div>'; } }) +
      (S.qtype === 'ministerial' ? '<div class="alert k-gold"><span class="ic">' + ic('info') + '</span><div class="small">' + L('نماذج تحاكي أسلوب الأسئلة الوزارية وتوقيتها. ليست أوراقاً رسمية صادرة عن الوزارة.', 'Papers that imitate ministerial exam style and timing. They are not official ministry papers.') + '</div></div>' : '') +
      '<div class="grid g2 qsets view-in" data-key="qt-' + S.qtype + S.qdisc + '">' + (sets.length ? sets.map(function (x) {
        var r = S.qb.sets[x.id], lv = LVL[x.lvl];
        return '<article class="qset glass card" data-key="qs-' + x.id + '"><span class="qset-ic ' + (x.type === 'cases' ? 'k-rose' : x.type === 'ministerial' ? 'k-gold' : 'k-indigo') + '">' + ic(QTYPES.find(function (q) { return q[0] === x.type; })[2], 'l') + '</span><div class="grow stack"><div class="row wrap"><span class="tag">' + tx(x.subj) + '</span><span class="pill ' + lv[2] + ' plain">' + tx(lv) + '</span>' + (x.year ? '<span class="tag num">' + x.year + '</span>' : '') + '</div><h3>' + tx(x.t) + '</h3>' +
          '<span class="xs muted">' + L(n(x.qs.length) + ' أسئلة', x.qs.length + ' questions') + (r ? ' · ' + L('أفضل نتيجة ', 'best ') + '<b class="num">' + r.best + '%</b>' : '') + '</span>' + (r ? '<span class="bar"><i class="' + w5(r.best) + '"></i></span>' : '') +
          '<a class="gbtn sm" href="#practice-' + x.id + '">' + ic('play', 's') + (r ? L('أعد التدريب', 'Practise again') : L('ابدأ', 'Start')) + '</a></div></article>';
      }).join('') : '<div class="empty glass card"><span class="ti">' + ic('quiz', 'xl') + '</span><h3>' + L('لا توجد مجموعات لهذا التخصص بعد', 'No sets for this field yet') + '</h3><p class="muted small">' + L('سيضيف الأساتذة أسئلة جديدة باستمرار.', 'Instructors add new questions all the time.') + '</p></div>') + '</div>' +
      '<p class="xs muted center">' + L('أسئلة نموذجية للمعاينة. بنك الأسئلة الكامل يُبنى مع الأساتذة.', 'Sample questions for the preview. The full bank is built with instructors.') + '</p>';
  }
  function practicePage(id) {
    var set = LEARN.sets.find(function (x) { return x.id === id; }); if (!set) return notFound();
    if (!S.prac || S.prac.set !== id) S.prac = { set: id, i: 0, picked: null, right: 0, t0: Date.now() };
    var P = S.prac, total = set.qs.length;
    if (P.i >= total) {
      var pc = Math.round(P.right / total * 100);
      return '<section class="card glass lg result center stack" data-key="res-' + id + '">' + ring(pc, 120) + '<h1>' + (pc >= 80 ? L('ممتاز!', 'Excellent!') : pc >= 50 ? L('جيد، واصل', 'Good — keep going') : L('تحتاج مراجعة', 'Needs review')) + '</h1><p class="muted">' + L('أجبت ' + n(P.right) + ' من ' + n(total) + ' إجابة صحيحة.', P.right + ' of ' + total + ' correct.') + '</p>' +
        '<div class="row fixed center-row"><button type="button" class="btn" data-act="prac-again">' + ic('refresh', 's') + L('أعد المحاولة', 'Try again') + '</button><a class="gbtn" href="#progress">' + ic('chart', 's') + L('شاهد تقدّمي', 'See my progress') + '</a></div><a class="linkbtn small" href="#qbank">' + L('العودة لبنك الأسئلة', 'Back to the question bank') + '</a></section>';
    }
    var q = LEARN.questions.find(function (x) { return x.id === set.qs[P.i]; }), answered = P.picked !== null;
    var steps = ''; for (var j = 0; j < total; j++) steps += '<i class="' + (j < P.i ? 'on' : j === P.i ? 'now' : '') + '"></i>';
    return '<section class="prac stack" data-key="pq-' + id + '-' + P.i + '"><div class="row between"><span class="tag">' + tx(set.subj) + '</span><span class="small muted num">' + (P.i + 1) + ' / ' + total + '</span></div><div class="hsteps fixed">' + steps + '</div>' +
      '<div class="card glass lg stack"><h2 class="q">' + tx(q.q) + '</h2><div class="answers">' + q.o.map(function (o, k) {
        var cls = answered ? (k === q.a ? ' right' : k === P.picked ? ' wrong' : ' dim') : '';
        return '<button type="button" class="ans' + cls + '" data-act="answer" data-v="' + k + '"' + (answered ? ' disabled' : '') + '><span class="ans-k num">' + 'أبجد'.charAt(k) + '</span><span class="grow">' + tx(o) + '</span>' + (answered && k === q.a ? ic('checkc') : answered && k === P.picked ? ic('xc') : '') + '</button>';
      }).join('') + '</div>' +
      (answered ? '<div class="alert ' + (P.picked === q.a ? 'k-green' : 'k-rose') + ' explain"><span class="ic">' + ic(P.picked === q.a ? 'checkc' : 'info') + '</span><div><b>' + (P.picked === q.a ? L('إجابة صحيحة', 'Correct') : L('الإجابة الصحيحة: ', 'Correct answer: ') + tx(q.o[q.a])) + '</b><p class="small">' + tx(q.why) + '</p></div></div>' +
        '<div class="row fixed"><a class="btn sm" href="#assistant" data-act="ask-ai" data-v="' + q.id + '">' + ic('sparkle', 's') + L('اشرحه لي أكثر', 'Explain more') + '</a><span class="grow"></span><button type="button" class="gbtn" data-act="next-q">' + (P.i + 1 < total ? L('السؤال التالي', 'Next question') : L('النتيجة', 'See result')) + ic('arrow', 'dir') + '</button></div>' : '') + '</div></section>';
  }

  /* ---------- AI assistant (interface preview) ---------- */
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }
  function assistantPage() {
    var empty = !S.chat.length;
    return '<section class="ai glass fixed" data-key="ai"><div class="ai-head"><span class="ai-av">' + ic('sparkle', 'l') + '</span><div class="grow"><h2>' + L('المساعد الذكي', 'AI assistant') + '</h2><span class="xs muted">' + L('يشرح، يلخّص، يختبرك، ويضع خطة دراستك', 'Explains, summarises, quizzes you and plans your study') + '</span></div><span class="pill k-violet plain">' + L('معاينة', 'Preview') + '</span>' + (empty ? '' : '<button type="button" class="ibtn sm" data-act="ai-clear" aria-label="' + L('محادثة جديدة', 'New chat') + '">' + ic('refresh', 's') + '</button>') + '</div>' +
      '<div class="ai-log" id="ai-log" aria-live="polite">' + (empty ? '<div class="ai-empty"><span class="ai-orb">' + ic('sparkle', 'xl') + '</span><h3>' + L('كيف أساعدك اليوم يا ' + esc(firstName()) + '؟', 'How can I help today, ' + esc(firstName()) + '?') + '</h3><p class="small muted">' + L('اختر اقتراحاً أو اكتب سؤالك.', 'Pick a suggestion or type your question.') + '</p><div class="ai-sug">' +
        LEARN.prompts.map(function (p, i) { return '<button type="button" class="ai-chip glass" data-act="ai-prompt" data-v="' + i + '">' + ic(['book', 'text', 'quiz', 'cal'][i], 's') + tx(p.t) + '</button>'; }).join('') + '</div></div>'
        : S.chat.map(function (m, i) { return '<div class="msg ' + m.who + '" data-key="m' + i + '">' + (m.who === 'ai' ? '<span class="ai-av sm">' + ic('sparkle', 's') + '</span>' : '') + '<div class="bubble">' + (m.typing ? '<span class="typing"><i></i><i></i><i></i></span>' : md(m.t)) + '</div></div>'; }).join('')) + '</div>' +
      '<form class="ai-input fixed" data-form="ai"><div class="fld grow"><input id="ai-q" placeholder="' + L('اسأل عن أي مادة…', 'Ask about any subject…') + '" autocomplete="off" enterkeyhint="send" maxlength="500"></div><button type="submit" class="gbtn ai-send" aria-label="' + L('إرسال', 'Send') + '">' + ic('send') + '</button></form>' +
      '<p class="xs muted center">' + L('المساعد قد يخطئ. راجع المعلومة مع أستاذك ومصادر كورسك.', 'The assistant can make mistakes. Check with your instructor and course materials.') + '</p></section>';
  }
  function aiSend(text, preset) {
    if (!text.trim()) return;
    S.chat.push({ who: 'mine', t: text.trim() }); S.chat.push({ who: 'ai', typing: true }); render(); scrollChat(); haptic();
    setTimeout(function () {
      var reply = preset != null ? tx(LEARN.prompts[preset].r) : L('هذه معاينة لواجهة المساعد. في النسخة الحية سيجيب على سؤالك «' + text.trim().slice(0, 60) + '» اعتماداً على محتوى كورساتك وأسئلتك السابقة.', 'This is a preview of the assistant. In the live app it will answer “' + text.trim().slice(0, 60) + '” using your courses and past questions.');
      S.chat[S.chat.length - 1] = { who: 'ai', t: reply }; lset('chat', S.chat.slice(-30)); render(); scrollChat(); haptic('ok');
    }, 900);
  }
  function scrollChat() { var l = $('#ai-log'); if (l) l.scrollTo({ top: l.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }); }

  var SORTS = [['الأعلى تقييماً', 'Top rated'], ['الأكثر طلاباً', 'Most students'], ['الأحدث', 'Newest'], ['السعر: الأقل أولاً', 'Price: low to high']];
  var PRICES = [['مجاني', 'Free'], ['أقل من ٢٥ ألف', 'Under 25k'], ['٢٥–٤٠ ألف', '25k–40k'], ['أكثر من ٤٠ ألف', 'Over 40k']];
  function filtered() {
    var q = S.q.trim().toLowerCase();
    var list = DB.courses.filter(function (c) {
      var d = doctor(c.doc);
      if (S.disc !== 'all' && c.disc !== S.disc) return false;
      if (S.stage !== null && String(c.stage) !== S.stage) return false;
      if (S.price !== null) { var p = c.price; if ((S.price === '0' && p !== 0) || (S.price === '1' && !(p > 0 && p < 25000)) || (S.price === '2' && !(p >= 25000 && p <= 40000)) || (S.price === '3' && !(p > 40000))) return false; }
      return !q || (c.t[0] + c.t[1] + d.name[0] + d.name[1] + disc(c.disc).name[0] + disc(c.disc).name[1]).toLowerCase().indexOf(q) >= 0;
    });
    var s = +S.sort;
    return list.sort(function (a, b) { return s === 0 ? b.rating - a.rating : s === 1 ? b.students - a.students : s === 2 ? (b.updated > a.updated ? 1 : -1) : a.price - b.price; });
  }
  function explore() {
    var list = filtered(), q = S.q.trim().toLowerCase();
    var docs = q ? DB.doctors.filter(function (d) { return (d.name[0] + d.name[1] + d.title[0] + d.title[1]).toLowerCase().indexOf(q) >= 0; }) : [];
    var active = (S.disc !== 'all') + (S.stage !== null) + (S.price !== null);
    var qq = S.q.trim().toLowerCase(), sugs = '';
    if (S.sug && !qq && S.recent.length) sugs = '<div class="sug"><div class="sug-h xs muted"><span class="grow">' + L('عمليات بحث أخيرة', 'Recent searches') + '</span><button type="button" class="linkbtn xs" data-act="clear-recent">' + L('مسح', 'Clear') + '</button></div><div class="chips">' + S.recent.map(function (r) { return '<button type="button" class="chip sm" data-act="use-q" data-v="' + esc(r) + '">' + ic('clock', 's') + esc(r) + '</button>'; }).join('') + '</div></div>';
    else if (S.sug && qq) { var hits = DB.courses.filter(function (c) { return (c.t[0] + ' ' + c.t[1]).toLowerCase().indexOf(qq) >= 0; }).slice(0, 4).map(function (c) { return '<a class="sug-i" href="#course-' + c.id + '">' + ic('book', 's') + '<span class="grow">' + esc(tx(c.t)) + '</span><span class="xs muted">' + tx(disc(c.disc).name) + '</span></a>'; })
      .concat(DB.doctors.filter(function (d) { return (d.name[0] + ' ' + d.name[1]).toLowerCase().indexOf(qq) >= 0; }).slice(0, 3).map(function (d) { return '<a class="sug-i" href="#doctor-' + d.id + '">' + ic('teacher', 's') + '<span class="grow">' + esc(tx(d.name)) + '</span><span class="xs muted">' + esc(tx(d.title)) + '</span></a>'; }));
      if (hits.length) sugs = '<div class="sug">' + hits.join('') + '</div>'; }
    return '<div class="card glass stack search-card" data-key="search"><div class="fld big">' + ic('search') + '<input id="q" type="search" value="' + esc(S.q) + '" placeholder="' + L('ابحث عن كورس، مادة، أو أستاذ…', 'Search courses, subjects or instructors…') + '" enterkeyhint="search" autocomplete="off"></div><div class="sug-slot">' + sugs + '</div>' +
      '<div class="chips scroll fixed">' + [['all', ['الكل', 'All']]].concat(REF.disciplines.filter(function (x) { return x.id !== 'other'; }).map(function (x) { return [x.id, x.name]; })).map(function (x) { return '<button type="button" class="chip" data-act="disc" data-v="' + x[0] + '" aria-pressed="' + (S.disc === x[0]) + '">' + tx(x[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="grid g3 filters">' +
      dd({ id: 'f-stage', icon: 'cap', label: L('المرحلة', 'Year'), value: S.stage !== null ? tx(REF.stages[+S.stage]) : '', ph: L('كل المراحل', 'All years'), panel: function () { return opts('f-stage', REF.stages, S.stage, L('كل المراحل', 'All years')); } }) +
      dd({ id: 'f-price', icon: 'card', label: L('السعر', 'Price'), value: S.price !== null ? tx(PRICES[+S.price]) : '', ph: L('كل الأسعار', 'Any price'), panel: function () { return opts('f-price', PRICES, S.price, L('كل الأسعار', 'Any price')); } }) +
      dd({ id: 'f-sort', icon: 'sliders', label: L('الترتيب', 'Sort'), value: tx(SORTS[+S.sort]), panel: function () { return opts('f-sort', SORTS, S.sort); } }) +
      '</div>' + (active ? '<button type="button" class="linkbtn small" data-act="clear">' + ic('x', 's') + L('مسح الفلاتر (' + active + ')', 'Clear filters (' + active + ')') + '</button>' : '') + '</div>' +
      (docs.length ? sec(L('أساتذة', 'Instructors'), '', '<div class="hscroll fixed">' + docs.map(doctorCard).join('') + '</div>', 'sdocs') : '') +
      sec(L('الكورسات', 'Courses') + ' <span class="cnt num">' + list.length + '</span>', '', list.length ? '<div class="grid g3 cgrid" data-key="res">' + list.map(courseCard).join('') + '</div>' :
        '<div class="empty glass card"><span class="ti">' + ic('search', 'xl') + '</span><h3>' + L('لا توجد نتائج', 'No results') + '</h3><p class="muted small">' + L('جرّب كلمة أخرى أو امسح الفلاتر.', 'Try another word or clear the filters.') + '</p><button type="button" class="btn" data-act="clear">' + L('مسح الفلاتر', 'Clear filters') + '</button></div>', 'courses');
  }

  function howTo(d, c) {
    var ch = d.channel, tg = ch.type === 'telegram';
    return '<div class="steps">' +
      '<div class="step done"><div class="sn"><span class="num">1</span></div><div class="sc"><b>' + L('اختر الكورس وراجع الشروط', 'Choose the course and read the terms') + '</b><span>' + L('السعر ومدة الوصول وشروط الأستاذ ظاهرة في هذه الصفحة.', 'Price, access period and the instructor’s terms are on this page.') + '</span></div></div>' +
      '<div class="step now"><div class="sn"><span class="num">2</span></div><div class="sc"><b>' + L('تواصل مع الأستاذ عبر ' + (tg ? 'تيليجرام' : 'واتساب'), 'Message the instructor on ' + (tg ? 'Telegram' : 'WhatsApp')) + '</b><span>' + L('أرسل اسم الكورس واسم المستخدم في فارموسيا. الأستاذ يحدد طريقة الدفع.', 'Send the course name and your Pharmosia username. The instructor sets the payment method.') + '</span></div></div>' +
      '<div class="step"><div class="sn"><span class="num">3</span></div><div class="sc"><b>' + L('استلم كود التفعيل', 'Receive your activation code') + '</b><span>' + L('كود خاص بحسابك، يصلك بعد تأكيد الدفع — ' + tx(d.response) + ' عادةً.', 'A code for your account only, sent after payment is confirmed — usually ' + tx(d.response) + '.') + '</span></div></div>' +
      '<div class="step"><div class="sn"><span class="num">4</span></div><div class="sc"><b>' + L('أدخل الكود وابدأ', 'Enter the code and start') + '</b><span>' + L('يُفتح الكورس فوراً لمدة ' + n(c ? c.access : 365) + ' يوماً.', 'The course opens instantly' + (c ? ' for ' + c.access + ' days' : '') + '.') + '</span></div></div></div>';
  }
  function contactCard(d) {
    var tg = d.channel.type === 'telegram';
    return '<div class="contact glass"><div class="ch fixed"><span class="ic ' + (tg ? 'tg' : 'wa') + '">' + ic(tg ? 'tg' : 'wa', 'l') + '</span><div class="grow"><b>' + (tg ? L('تيليجرام', 'Telegram') : L('واتساب', 'WhatsApp')) + '</b><span class="ltr d-block small">' + esc(d.channel.handle) + '</span></div>' + pill('k-green', 'check', L('موثّق', 'Verified')) + '</div>' +
      '<dl class="kv"><dt>' + L('وقت الرد', 'Replies') + '</dt><dd>' + tx(d.response) + '</dd><dt>' + L('ساعات التواصل', 'Hours') + '</dt><dd>' + tx(d.hours) + '</dd><dt>' + L('اللغات', 'Languages') + '</dt><dd>' + tx(d.langs) + '</dd></dl>' +
      '<button type="button" class="' + (tg ? 'tgbtn' : 'wabtn') + ' full" data-act="contact" data-v="' + d.id + '">' + ic(tg ? 'tg' : 'wa') + L('راسل الأستاذ للاشتراك', 'Message to subscribe') + '</button>' +
      '<p class="xs muted row top-al">' + ic('shield', 's') + L('ادفع فقط عبر الحساب الظاهر هنا. فارموسيا لا تطلب منك الدفع لأي حساب آخر.', 'Only pay through the account shown here. Pharmosia never asks you to pay any other account.') + '</p></div>';
  }
  function reviewsBlock(list, total, rating) {
    var dist = [0.78, 0.15, 0.04, 0.02, 0.01];
    return '<div class="card glass"><div class="row fixed top-al rv-head"><div class="center"><span class="bigscore">' + rating.toFixed(1) + '</span><div>' + stars(rating) + '</div><span class="xs muted">' + n(total) + ' ' + L('تقييم', 'ratings') + '</span></div><div class="rbars">' +
      dist.map(function (p, i) { return '<div class="rbar"><span>' + (5 - i) + '</span><span class="bar"><i class="' + w5(p * 100) + '"></i></span><span class="muted">' + Math.round(p * 100) + '%</span></div>'; }).join('') + '</div></div>' +
      '<div class="list">' + list.map(function (r) {
        return '<div class="review"><div class="row"><span class="av ' + r.g + ' s32">' + esc(r.av) + '</span><b class="grow">' + tx(r.by) + '</b>' + stars(r.stars) + '<span class="xs muted">' + tx(r.when) + '</span></div><p class="small">' + tx(r.txt) + '</p>' + (r.reply ? '<div class="reply"><b>' + L('رد الأستاذ: ', 'Instructor reply: ') + '</b>' + tx(r.reply) + '</div>' : '') + '</div>';
      }).join('') + '</div><p class="xs muted">' + L('يستطيع تقييم الكورس فقط من فعّله بكود صحيح.', 'Only students who activated the course with a valid code can rate it.') + '</p></div>';
  }
  function coursePage(id) {
    var c = course(id); if (!c) return notFound();
    var d = doctor(c.doc), en = isEnrolled(id), saved = S.saved.indexOf(id) >= 0;
    var revs = DB.reviews.filter(function (r) { return r.c === id; }); if (!revs.length) revs = DB.reviews.slice(0, 2);
    var head = '<section class="c-hero cover ' + c.cover + '" data-key="ch-' + id + '"><div class="c-hero-in"><div class="row wrap">' + badge(c) + '<span class="tag on-dark">' + tx(disc(c.disc).name) + ' · ' + tx(REF.stages[c.stage]) + '</span></div><h1>' + esc(tx(c.t)) + '</h1>' +
      '<a class="doc on-dark" href="#doctor-' + d.id + '">' + docAv(d, 's40') + '<span><b>' + esc(tx(d.name)) + '</b><span class="xs d-block">' + esc(tx(d.title)) + '</span></span><span class="verified">' + ic('check') + '</span></a>' +
      '<div class="row wrap c-meta">' + stars(c.rating, c.rc) + '<span>' + ic('users', 's') + n(c.students) + ' ' + L('طالب', 'students') + '</span><span>' + ic('clock', 's') + L('آخر تحديث ', 'Updated ') + '<span class="num">' + c.updated + '</span></span></div></div></section>';
    var facts = '<div class="grid g4 keep facts">' + [['video', c.lessons, L('درس', 'lessons')], ['clock', c.hours, L('ساعة', 'hours')], ['file', c.files, L('ملف', 'files')], ['quiz', c.quizzes, L('اختبار', 'quizzes')]].map(function (f) { return '<div class="stat glass"><span class="si">' + ic(f[0]) + '</span><span><span class="sv">' + n(f[1]) + '</span><span class="sl d-block">' + f[2] + '</span></span></div>'; }).join('') + '</div>';
    var curr = '<div class="stack">' + c.curr.map(function (s, i) {
      var ddId = 'sec-' + i;
      return dd({ id: ddId, icon: 'layers', label: L('الوحدة ' + (i + 1), 'Unit ' + (i + 1)), value: esc(tx(s.t)), badge: '<span class="xs muted num nowrap">' + (en ? (S.enroll[id].done || []).filter(function (k) { return k.indexOf(i + '-') === 0; }).length + '/' : '') + s.l.length + ' ' + L('عناصر', 'items') + '</span>', panel: function () {
        var done = en ? (S.enroll[id].done || []) : [];
        return s.l.map(function (l, j) { var k = { video: 'video', file: 'file', quiz: 'quiz', text: 'text' }[l.k], key = i + '-' + j, ok = done.indexOf(key) >= 0, open = en || l.p;
          return '<div class="lesson' + (ok ? ' done' : '') + '"><span class="ic-s">' + ic(ok ? 'check' : open ? k : 'lock', 's') + '</span><span class="grow"><b>' + esc(tx(l.t)) + '</b><span class="lk xs">' + esc(l.d) + '</span></span>' + (l.p && !en ? '<span class="pill k-sky plain">' + L('معاينة مجانية', 'Free preview') + '</span>' : '') +
            (en ? '<button type="button" class="lbtn' + (ok ? ' on' : '') + '" data-act="lesson" data-c="' + id + '" data-v="' + key + '" aria-pressed="' + ok + '">' + (ok ? ic('checkc', 's') + L('مكتمل', 'Done') : ic(k === 'video' ? 'play' : 'arrow', 's') + L('ابدأ', 'Start')) + '</button>' : open ? '<button type="button" class="ibtn sm" data-act="play" aria-label="' + L('فتح', 'Open') + '">' + ic('play', 's') + '</button>' : '') + '</div>'; }).join('');
      } });
    }).join('') + '</div>';
    var buy = '<aside class="stack sticky" data-key="buy-' + id + '"><div class="card glass stack buy">' +
      (en ? '<div class="ticket"><span class="xs muted">' + L('اشتراكك فعّال', 'Your subscription is active') + '</span><div class="code">' + esc(S.enroll[id].code) + '</div><div class="cut"></div><div class="row between"><span>' + L('متبقٍ', 'Remaining') + '</span><b class="num">' + n(daysLeft(id)) + ' ' + L('يوماً', 'days') + '</b></div></div><div class="row fixed">' + ring(progOf(id), 64) + '<span class="grow small"><b class="d-block">' + L('تقدّمك', 'Your progress') + '</b>' + (nextLesson(id) ? L('التالي: ', 'Next: ') + esc(tx(nextLesson(id).l.t)) : L('أنهيت الكورس!', 'Course complete!')) + '</span></div>' + (nextLesson(id) ? '<button type="button" class="gbtn lg full" data-act="lesson" data-c="' + id + '" data-v="' + nextLesson(id).key + '">' + ic('play') + L('أكمل الدرس التالي', 'Continue next lesson') + '</button>' : '') + '<a class="btn full" href="#progress">' + ic('chart', 's') + L('تحليلات تقدّمي', 'My analytics') + '</a>'
        : '<div class="row between"><span class="price big">' + iqd(c.price) + '</span><button type="button" class="ibtn' + (saved ? ' on' : '') + '" data-act="save" data-v="' + id + '" aria-pressed="' + saved + '" aria-label="' + L('حفظ', 'Save') + '">' + ic('bookmark') + '</button></div>' +
          '<ul class="feats-l"><li>' + ic('clock', 's') + L('وصول لمدة ' + n(c.access) + ' يوماً من التفعيل', c.access + ' days of access from activation') + '</li><li>' + ic('video', 's') + L(n(c.lessons) + ' درساً و' + n(c.files) + ' ملفاً', c.lessons + ' lessons and ' + c.files + ' files') + '</li><li>' + ic('quiz', 's') + L(n(c.quizzes) + ' اختبارات تفاعلية', c.quizzes + ' interactive quizzes') + '</li>' + (c.live ? '<li>' + ic('live', 's') + L('جلسات مباشرة أسبوعية', 'Weekly live sessions') + '</li>' : '') + '<li>' + ic('tg', 's') + L('قناة نقاش خاصة بالمشتركين', 'Private subscriber channel') + '</li></ul>' +
          (c.price === 0 ? '<button type="button" class="gbtn lg full" data-act="free" data-v="' + id + '">' + ic('gift') + L('سجّل مجاناً', 'Enrol for free') + '</button>' : contactCard(d) + codeBox(id))) +
      '</div></aside>';
    var main = '<div class="stack">' + facts +
      '<section class="card glass stack"><h2>' + L('ماذا ستتعلّم', 'What you’ll learn') + '</h2><div class="grid g2">' + c.outcomes.map(function (o) { return '<p class="feat">' + ic('checkc') + tx(o) + '</p>'; }).join('') + '</div></section>' +
      '<section class="stack"><div class="sec-h"><h2>' + L('محتوى الكورس', 'Course content') + '</h2><span class="xs muted">' + n(c.curr.length) + ' ' + L('وحدات', 'units') + '</span></div>' + curr + '</section>' +
      (c.price ? '<section class="card glass stack"><h2>' + L('طريقة الاشتراك', 'How to subscribe') + '</h2>' + howTo(d, c) + '</section>' : '') +
      '<section class="stack">' + dd({ id: 'c-req', icon: 'info', k: 'k-sky', value: L('المتطلبات', 'Requirements'), panel: function () { return '<ul class="plain-l">' + c.reqs.map(function (r) { return '<li>' + ic('check', 's') + tx(r) + '</li>'; }).join('') + '</ul>'; } }) +
      dd({ id: 'c-terms', icon: 'review', k: 'k-gold', value: L('شروط الأستاذ لهذا الكورس', 'Instructor’s terms for this course'), panel: function () { return '<ul class="plain-l">' + d.terms.map(function (t) { return '<li>' + ic('check', 's') + tx(t) + '</li>'; }).join('') + '</ul><a class="linkbtn small" href="#terms">' + L('شروط فارموسيا العامة', 'Pharmosia general terms') + '</a>'; } }) +
      dd({ id: 'c-faq', icon: 'help', k: 'k-mint', value: L('أسئلة شائعة', 'FAQ'), panel: function () { return faqList(FAQ_COURSE); } }) + '</section>' +
      '<section class="stack"><h2>' + L('التقييمات', 'Reviews') + '</h2>' + reviewsBlock(revs, c.rc, c.rating) + '</section>' +
      '<section class="stack"><div class="sec-h"><h2>' + L('كورسات أخرى للأستاذ', 'More from this instructor') + '</h2><a class="linkbtn" href="#doctor-' + d.id + '">' + L('ملف الأستاذ', 'Profile') + '</a></div><div class="hscroll fixed">' + d.courses.filter(function (x) { return x !== id; }).map(function (x) { return courseCard(course(x)); }).join('') + '</div></section></div>';
    var cta = '<div class="cta-bar glass fixed">' + (en ? '<span class="grow small"><b class="d-block">' + L('تقدّمك ' + progOf(id) + '%', 'Progress ' + progOf(id) + '%') + '</b><span class="bar"><i class="' + w5(progOf(id)) + '"></i></span></span>' + (nextLesson(id) ? '<button type="button" class="gbtn" data-act="lesson" data-c="' + id + '" data-v="' + nextLesson(id).key + '">' + ic('play', 's') + L('أكمل', 'Continue') + '</button>' : '')
      : '<span class="grow"><span class="price">' + iqd(c.price) + '</span><span class="xs muted d-block">' + L(n(c.access) + ' يوماً وصول', c.access + ' days access') + '</span></span>' + (c.price === 0 ? '<button type="button" class="gbtn" data-act="free" data-v="' + id + '">' + L('سجّل مجاناً', 'Enrol free') + '</button>' : '<button type="button" class="ibtn" data-act="to-code" aria-label="' + L('عندي كود', 'I have a code') + '">' + ic('key') + '</button><button type="button" class="' + (d.channel.type === 'telegram' ? 'tgbtn' : 'wabtn') + '" data-act="contact" data-v="' + d.id + '">' + ic(d.channel.type === 'telegram' ? 'tg' : 'wa', 's') + L('اشترك', 'Subscribe') + '</button>')) + '</div>';
    CTA = cta;
    return head + '<div class="cols wide-side fixed">' + main + buy + '</div>';
  }
  var FAQ_COURSE = [
    [['هل يمكنني مشاهدة الكورس على أكثر من جهاز؟', 'Can I watch on more than one device?'], ['نعم على أجهزتك الشخصية، مع حد أقصى يحدده الأستاذ. لا يجوز مشاركة الحساب.', 'Yes, on your own devices up to the instructor’s limit. Accounts can’t be shared.']],
    [['متى يبدأ احتساب مدة الوصول؟', 'When does the access period start?'], ['من لحظة إدخال الكود وتفعيل الكورس، وليس من تاريخ الدفع.', 'From the moment you enter the code, not from the payment date.']],
    [['ماذا لو لم يصلني الكود؟', 'What if I don’t get my code?'], ['راسل الأستاذ على قناته الظاهرة. إن تأخر أكثر من ٤٨ ساعة بعد الدفع، أبلغ الدعم من «المساعدة».', 'Message the instructor on their listed channel. If it takes more than 48 h after payment, report it from Help.']],
    [['هل يمكن استرداد المبلغ؟', 'Can I get a refund?'], ['الاسترداد يخضع لشروط الأستاذ المعروضة أعلاه، ويُتفق عليه معه مباشرة.', 'Refunds follow the instructor’s terms above and are agreed with them directly.']]
  ];
  function faqList(list) { return '<div class="faq">' + list.map(function (q) { return '<div class="faq-i"><b>' + tx(q[0]) + '</b><p class="small muted">' + tx(q[1]) + '</p></div>'; }).join('') + '</div>'; }

  function doctorPage(id) {
    var d = doctor(id); if (!d) return notFound();
    var cs = d.courses.map(course), revs = DB.reviews.filter(function (r) { return d.courses.indexOf(r.c) >= 0; }); if (!revs.length) revs = DB.reviews.slice(0, 2);
    var tg = d.channel.type === 'telegram';
    var head = '<section class="dhead" data-key="dh-' + id + '"><div class="pbanner cover ' + d.cover + '"><span class="wave"></span></div><div class="pbody fixed"><span class="av-wrap">' + docAv(d, 's128 ring') + '<span class="verified big">' + ic('check') + '</span></span>' +
      '<div class="grow"><h1>' + esc(tx(d.name)) + '</h1><p class="muted">' + esc(tx(d.title)) + ' · ' + esc(tx(d.deg)) + '</p><div class="row wrap"><span class="tag">' + ic('building', 's') + esc(uniName(d.uni)) + '</span><span class="tag">' + ic(disc(d.disc).icon, 's') + tx(disc(d.disc).name) + '</span><span class="tag">' + ic('briefcase', 's') + L(n(d.years) + ' سنوات خبرة', d.years + ' years’ experience') + '</span><span class="tag">' + ic(tg ? 'tg' : 'wa', 's') + (tg ? L('يتواصل عبر تيليجرام', 'Contact via Telegram') : L('يتواصل عبر واتساب', 'Contact via WhatsApp')) + '</span></div></div>' +
      '<div class="row hd-act"><button type="button" class="' + (tg ? 'tgbtn' : 'wabtn') + '" data-act="contact" data-v="' + d.id + '">' + ic(tg ? 'tg' : 'wa') + L('راسل للاشتراك', 'Message to subscribe') + '</button><button type="button" class="ibtn" data-act="share" aria-label="' + L('مشاركة', 'Share') + '">' + ic('share') + '</button></div></div></section>';
    var stats = '<div class="grid g4 keep">' + [['users', n(d.students), L('طالب', 'students'), 'k-mint'], ['book', n(d.courses.length), L('كورسات', 'courses'), 'k-indigo'], ['star', d.rating.toFixed(1), L('التقييم', 'rating'), 'k-gold'], ['msg', n(d.reviews), L('مراجعة', 'reviews'), 'k-sky']].map(function (s) { return '<div class="stat glass ' + s[3] + '"><span class="si">' + ic(s[0]) + '</span><span><span class="sv">' + s[1] + '</span><span class="sl d-block">' + s[2] + '</span></span></div>'; }).join('') + '</div>';
    var tabs = seg('dtab', S.dtab, [['about', L('نبذة', 'About')], ['courses', L('الكورسات', 'Courses')], ['reviews', L('التقييمات', 'Reviews')], ['join', L('الاشتراك والشروط', 'Subscribe & terms')]], 'full tabs-seg');
    var body;
    if (S.dtab === 'courses') body = '<div class="grid g3 cgrid">' + cs.map(courseCard).join('') + '</div>';
    else if (S.dtab === 'reviews') body = reviewsBlock(revs, d.reviews, d.rating);
    else if (S.dtab === 'join') {
      body = '<div class="cols fixed"><div class="stack"><section class="card glass stack"><h2>' + L('طريقة الاشتراك', 'How to subscribe') + '</h2>' + howTo(d, null) + '</section>' +
        '<section class="card glass stack"><h2>' + L('الأسعار ومدة الوصول', 'Prices & access') + '</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + L('الكورس', 'Course') + '</th><th>' + L('المرحلة', 'Year') + '</th><th>' + L('السعر', 'Price') + '</th><th>' + L('مدة الوصول', 'Access') + '</th></tr></thead><tbody>' +
        cs.map(function (c) { return '<tr><td><a href="#course-' + c.id + '">' + esc(tx(c.t)) + '</a></td><td>' + tx(REF.stages[c.stage]) + '</td><td class="price nowrap">' + iqd(c.price) + '</td><td class="nowrap">' + L(n(c.access) + ' يوماً', c.access + ' days') + '</td></tr>'; }).join('') + '</tbody></table></div></section>' +
        '<section class="card glass stack"><h2>' + L('شروط وتعليمات الأستاذ', 'Instructor’s terms & instructions') + '</h2><ul class="plain-l">' + d.terms.map(function (t) { return '<li>' + ic('check', 's') + tx(t) + '</li>'; }).join('') + '</ul>' +
        '<h3>' + L('قواعد فارموسيا التي تنطبق على كل اشتراك', 'Pharmosia rules for every subscription') + '</h3><ul class="plain-l">' + PLATFORM_RULES.map(function (t) { return '<li>' + ic('shield', 's') + tx(t) + '</li>'; }).join('') + '</ul><a class="linkbtn small" href="#terms">' + L('اقرأ الشروط الكاملة', 'Read the full terms') + '</a></section></div>' +
        '<aside class="stack sticky">' + contactCard(d) + '<div class="card glass">' + codeBox('') + '</div></aside></div>';
    } else {
      body = '<div class="cols fixed"><div class="stack"><section class="card glass stack"><h2>' + L('نبذة', 'About') + '</h2><p>' + esc(tx(d.bio)) + '</p></section>' +
        '<section class="card glass stack"><h2>' + L('المؤهلات والخبرة', 'Qualifications & experience') + '</h2><ul class="plain-l">' + [d.deg].concat(d.creds).map(function (t) { return '<li>' + ic('badge', 's') + tx(t) + '</li>'; }).join('') + '</ul><p class="xs muted row">' + ic('shield', 's') + L('تمت مراجعة الوثائق من فريق فارموسيا قبل فتح الكورسات.', 'Documents were reviewed by the Pharmosia team before courses opened.') + '</p></section>' +
        '<section class="stack"><div class="sec-h"><h2>' + L('الكورسات', 'Courses') + '</h2><button type="button" class="linkbtn" data-act="dtab" data-v="courses">' + L('الكل', 'All') + '</button></div><div class="hscroll fixed">' + cs.map(courseCard).join('') + '</div></section></div>' +
        '<aside class="stack sticky">' + contactCard(d) + '<div class="card glass stack"><h3>' + L('ملخص التقييمات', 'Rating summary') + '</h3><div class="row">' + stars(d.rating, d.reviews) + '</div><button type="button" class="btn sm" data-act="dtab" data-v="reviews">' + L('اقرأ التقييمات', 'Read reviews') + '</button></div></aside></div>';
    }
    var cta = '<div class="cta-bar glass fixed">' + docAv(d, 's40') + '<span class="grow small"><b class="d-block">' + esc(tx(d.name)) + '</b><span class="muted">' + tx(d.response) + '</span></span><button type="button" class="' + (tg ? 'tgbtn' : 'wabtn') + '" data-act="contact" data-v="' + d.id + '">' + ic(tg ? 'tg' : 'wa', 's') + L('راسل للاشتراك', 'Message') + '</button></div>';
    CTA = cta;
    return head + stats + tabs + '<div class="view-in" data-key="dt-' + S.dtab + '">' + body + '</div>';
  }
  var PLATFORM_RULES = [
    ['الكود شخصي ومرتبط بحسابك وبكورس واحد ويُستخدم مرة واحدة.', 'Codes are personal, tied to your account and one course, and work once.'],
    ['مشاركة الكود أو الحساب أو تسجيل المحتوى يلغي الوصول دون استرداد.', 'Sharing a code or account, or recording content, cancels access without refund.'],
    ['الدفع يتم مع الأستاذ مباشرة عبر قناته الموثّقة فقط.', 'Payment is made directly with the instructor through their verified channel only.'],
    ['يمكنك الإبلاغ عن أي مخالفة أو احتيال من صفحة المساعدة.', 'Report any violation or scam from the Help page.']
  ];

  function myCourses() {
    var ids = Object.keys(S.enroll), act = ids.filter(isEnrolled), exp = ids.filter(function (i) { return !isEnrolled(i); });
    var tabs = seg('mytab', S.mytab, [['active', L('النشطة', 'Active') + ' <span class="num">' + act.length + '</span>'], ['expired', L('المنتهية', 'Expired') + ' <span class="num">' + exp.length + '</span>'], ['saved', L('المحفوظة', 'Saved') + ' <span class="num">' + S.saved.length + '</span>']], 'full');
    var list = S.mytab === 'active' ? act : S.mytab === 'expired' ? exp : S.saved;
    var body = list.length ? '<div class="stack">' + list.map(function (id) {
      var c = course(id), e = S.enroll[id], p = e ? progOf(id) : 0;
      return '<a class="mrow glass card fixed" href="#course-' + id + '" data-key="m-' + id + '"><span class="mcover cover ' + c.cover + '">' + ic('play') + '</span><span class="grow"><b>' + esc(tx(c.t)) + '</b><span class="xs muted d-block">' + esc(tx(doctor(c.doc).name)) + '</span>' +
        (e && S.mytab !== 'saved' ? '<span class="row small"><span class="bar grow"><i class="' + w5(p) + '"></i></span><span class="num">' + p + '%</span></span><span class="xs ' + (isEnrolled(id) ? 'muted' : 'err-t') + '">' + (isEnrolled(id) ? L('ينتهي بعد ' + n(daysLeft(id)) + ' يوماً', 'Ends in ' + daysLeft(id) + ' days') : L('انتهى الاشتراك — جدّده مع الأستاذ', 'Expired — renew with the instructor')) + '</span>' : '<span class="price small">' + iqd(c.price) + '</span>') +
        '</span>' + ic('chev', 'dir-chev') + '</a>';
    }).join('') + '</div>' : '<div class="empty glass card"><span class="ti">' + ic(S.mytab === 'saved' ? 'bookmark' : 'book', 'xl') + '</span><h3>' + (S.mytab === 'saved' ? L('لا توجد كورسات محفوظة', 'Nothing saved yet') : L('لا توجد كورسات هنا بعد', 'No courses here yet')) + '</h3><p class="muted small">' + L('تصفّح الكورسات أو فعّل كورساً بالكود.', 'Browse courses or activate one with a code.') + '</p><a class="gbtn" href="#explore">' + ic('compass') + L('استكشف الكورسات', 'Explore courses') + '</a></div>';
    return '<section class="card glass activate fixed" data-key="act"><div class="grow stack"><h2>' + ic('key') + L('تفعيل كورس بالكود', 'Activate a course with a code') + '</h2>' + codeBox('') + '</div></section>' + tabs + '<div class="view-in" data-key="my-' + S.mytab + '">' + body + '</div>';
  }
  function savedPage() { S.mytab = 'saved'; return myCourses(); }

  function notificationsPage() {
    var items = DB.notifications.map(function (x, i) { return { x: x, i: i, unread: x.unread && S.read.indexOf(i) < 0 }; });
    var list = S.ntab === 'unread' ? items.filter(function (o) { return o.unread; }) : items;
    return '<div class="row between wrap">' + seg('ntab', S.ntab, [['all', L('الكل', 'All')], ['unread', L('غير مقروءة', 'Unread') + (unread() ? ' <span class="num">' + unread() + '</span>' : '')]], 'w-auto') + (unread() ? '<button type="button" class="btn sm" data-act="readall">' + ic('checkc', 's') + L('تعليم الكل كمقروء', 'Mark all read') + '</button>' : '') + '</div>' +
      '<div class="card glass list" data-key="nl-' + S.ntab + '">' + (list.length ? list.map(function (o) {
        return '<button type="button" class="li nrow' + (o.unread ? ' unread' : '') + '" data-act="readone" data-v="' + o.i + '"><span class="ic ' + o.x.k + '">' + ic(o.x.icon) + '</span><span class="t"><b>' + tx(o.x.t) + '</b><span>' + tx(o.x.s) + '</span></span><span class="xs muted nowrap">' + tx(o.x.when) + '</span>' + (o.unread ? '<span class="udot" aria-label="' + L('غير مقروء', 'unread') + '"></span>' : '') + '</button>';
      }).join('') : '<div class="empty"><span class="ti">' + ic('bell', 'xl') + '</span><h3>' + L('لا جديد', 'All caught up') + '</h3></div>') + '</div>';
  }

  function accountPage() {
    var E = S.edit, val = function (k, d) { return E[k] !== undefined ? E[k] : d; };
    var uniDd = dd({ id: 'a-uni', icon: 'building', label: L('الجامعة', 'University'), value: esc(uniName(val('uni', user.uni))), panel: function () {
      var g = REF.groupOf[val('disc', user.disc)] || 'any';
      return '<div class="dd-list scroll">' + REF.universities.filter(function (u) { return g === 'any' || u.groups.indexOf(g) >= 0; }).map(function (u) { var on = val('uni', user.uni) === u.id; return '<button type="button" class="opt" data-act="pick" data-dd="a-uni" data-v="' + u.id + '" aria-selected="' + on + '"><span class="uic">' + ic('building', 's') + '</span><span class="grow"><b>' + tx(u.name) + '</b><span>' + tx(u.city) + '</span></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>';
    } });
    var discDd = dd({ id: 'a-disc', icon: 'cap', label: L('التخصص', 'Field'), value: tx(disc(val('disc', user.disc)) && disc(val('disc', user.disc)).name), panel: function () { return '<div class="dd-list">' + REF.disciplines.map(function (x) { var on = val('disc', user.disc) === x.id; return '<button type="button" class="opt" data-act="pick" data-dd="a-disc" data-v="' + x.id + '" aria-selected="' + on + '"><span class="uic ' + x.k + '">' + ic(x.icon, 's') + '</span><span class="grow"><b>' + tx(x.name) + '</b></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>'; } });
    var stageDd = dd({ id: 'a-stage', icon: 'book', label: L('المرحلة', 'Year'), value: val('stage', user.stage) != null ? tx(REF.stages[+val('stage', user.stage)]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return opts('a-stage', REF.stages, val('stage', user.stage)); } });
    var dirty = Object.keys(E).length > 0;
    return '<section class="card glass lg prof fixed" data-key="prof"><div class="av-edit-wrap">' + avatarImg('s96') + '<label class="av-edit" aria-label="' + L('تغيير الصورة', 'Change photo') + '">' + ic('edit', 's') + '<input type="file" accept="image/*" id="photo-in" class="sr"></label></div>' +
      '<div class="grow"><h2>' + esc(user.name) + '</h2><p class="muted small ltr-auto">' + esc(user.contact || '') + '</p><div class="row wrap"><span class="tag">' + ic('user', 's') + L('طالب', 'Student') + '</span>' + (user.via === 'google' || /gmail/.test(user.contact || '') ? '<span class="tag">' + ic('checkc', 's') + L('مرتبط بـ Google', 'Linked to Google') + '</span>' : '') + '</div>' +
      '<div class="row wrap"><label class="btn sm">' + ic('upload', 's') + L('رفع صورة', 'Upload photo') + '<input type="file" accept="image/*" class="sr" data-photo></label>' + (user.photo ? '<button type="button" class="btn sm" data-act="photo-reset">' + ic('refresh', 's') + L('الصورة الافتراضية', 'Use default') + '</button>' : '') + '</div><p class="xs muted">' + L('الصورة اختيارية. JPG أو PNG حتى ٢ ميغابايت.', 'Optional. JPG or PNG up to 2 MB.') + '</p></div></section>' +
      '<section class="card glass stack" data-key="pinfo"><h2>' + L('المعلومات الشخصية', 'Personal details') + '</h2><div class="form g2">' +
      '<div class="field"><label class="lab" for="a-name">' + L('الاسم الكامل', 'Full name') + '</label><div class="fld">' + ic('user') + '<input id="a-name" data-edit="name" value="' + esc(val('name', user.name)) + '" maxlength="60" autocomplete="name"></div></div>' +
      '<div class="field"><label class="lab" for="a-ph">' + L('رقم الهاتف', 'Phone') + ' <span class="optl">' + L('(اختياري — لا يظهر للأساتذة)', '(optional — hidden from instructors)') + '</span></label><div class="fld"><span class="pre">+964</span><input id="a-ph" data-edit="phone" value="' + esc(val('phone', user.phone || '')) + '" class="ltr" dir="ltr" inputmode="tel" placeholder="770 123 4567" maxlength="14"></div></div></div></section>' +
      '<section class="card glass stack" data-key="sinfo"><h2>' + L('الدراسة', 'Study') + '</h2>' + discDd + uniDd + stageDd +
      '<div class="field"><label class="lab" for="a-col">' + L('الكلية', 'College') + ' <span class="optl">' + L('(اختياري)', '(optional)') + '</span></label><div class="fld">' + ic('book') + '<input id="a-col" data-edit="college" value="' + esc(val('college', user.college || '')) + '" maxlength="80"></div></div></section>' +
      '<div class="savebar glass fixed' + (dirty ? ' on' : '') + '"' + (dirty ? '' : ' inert') + '><span class="grow small">' + L('لديك تغييرات غير محفوظة', 'You have unsaved changes') + '</span><button type="button" class="btn sm" data-act="edit-cancel">' + L('تجاهل', 'Discard') + '</button><button type="button" class="gbtn sm" data-act="edit-save">' + ic('check', 's') + L('حفظ', 'Save') + '</button></div>' +
      '<section class="card glass stack" data-key="links"><h2>' + L('الحسابات المرتبطة', 'Linked accounts') + '</h2><div class="li"><span class="ic k-sky">' + ic('globe') + '</span><span class="t"><b>Google</b><span>' + esc(user.contact || '') + '</span></span>' + pill('k-green', 'check', L('مرتبط', 'Linked')) + '</div><div class="li"><span class="ic tg">' + ic('tg') + '</span><span class="t"><b>' + L('تيليجرام', 'Telegram') + '</b><span>' + L('لاستلام التنبيهات وروابط القنوات', 'For alerts and channel links') + '</span></span><button type="button" class="btn sm" data-act="soon">' + L('ربط', 'Connect') + '</button></div></section>';
  }

  function settingsPage() {
    function tg(k, t, s) { return '<label class="sw-row"><span class="grow"><b>' + t + '</b>' + (s ? '<span class="xs muted d-block">' + s + '</span>' : '') + '</span><span class="sw"><input type="checkbox" data-pref="' + k + '"' + (S.prefs[k] ? ' checked' : '') + '><span class="tr"></span></span></label>'; }
    return '<section class="card glass stack" data-key="look"><h2>' + ic('sun') + L('اللغة والمظهر', 'Language & appearance') + '</h2>' +
      '<div class="set-row"><span class="grow"><b>' + L('اللغة', 'Language') + '</b><span class="xs muted d-block">' + (S.langAuto ? L('تتبع لغة جهازك الآن', 'Following your device now') : L('اخترتها يدوياً', 'Chosen manually')) + '</span></span>' + prefSw('lang', S.lang, [['ar', 'العربية', 'ar'], ['en', 'English', 'en']], false) + '</div>' +
      '<div class="set-row"><span class="grow"><b>' + L('المظهر', 'Appearance') + '</b><span class="xs muted d-block">' + (S.themeAuto ? L('يتبع جهازك الآن', 'Following your device now') : L('اخترته يدوياً', 'Chosen manually')) + '</span></span>' + prefSw('theme', S.theme, [['light', ic('sun')], ['dark', ic('moon')]], false) + '</div>' +
      '<div class="set-row"><span class="grow"><b>' + L('حجم الخط', 'Text size') + '</b><span class="xs muted d-block">' + L('لقراءة أريح', 'For easier reading') + '</span></span>' + prefSw('fs', S.fs, [['m', '<span class="fs-a">' + L('أ', 'A') + '</span>'], ['l', '<span class="fs-a l">' + L('أ', 'A') + '</span>'], ['xl', '<span class="fs-a xl">' + L('أ', 'A') + '</span>']], false) + '</div>' +
      ((!S.langAuto || !S.themeAuto) ? '<button type="button" class="linkbtn small" data-act="auto">' + ic('refresh', 's') + L('العودة لإعدادات الجهاز', 'Follow my device again') + '</button>' : '') + '</section>' +
      '<section class="card glass install fixed" data-key="inst"><img src="assets/icon-192.png" alt="" width="64" height="64"><div class="grow"><b>' + L('ثبّت فارموسيا كتطبيق', 'Install Pharmosia as an app') + '</b><span class="xs muted d-block">' + (standalone() ? L('التطبيق مثبّت على هذا الجهاز ✓', 'Installed on this device ✓') : /iPhone|iPad/.test(navigator.userAgent) ? L('في Safari: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».', 'In Safari: Share, then “Add to Home Screen”.') : L('يفتح بملء الشاشة ومن الشاشة الرئيسية مباشرة.', 'Opens full screen, straight from your home screen.')) + '</span></div>' + (standalone() || /iPhone|iPad/.test(navigator.userAgent) ? '' : '<button type="button" class="gbtn sm" data-act="install">' + ic('download', 's') + L('تثبيت', 'Install') + '</button>') + '</section>' +
      '<section class="card glass stack" data-key="notif"><h2>' + ic('bell') + L('الإشعارات', 'Notifications') + '</h2>' + tg('newCourses', L('كورسات جديدة في تخصصي', 'New courses in my field')) + tg('live', L('تذكير الدروس المباشرة', 'Live lesson reminders')) + tg('expiry', L('قرب انتهاء الاشتراك', 'Subscription ending soon'), L('قبل ١٤ يوماً و٣ أيام', '14 and 3 days before')) + tg('offers', L('العروض والأخبار', 'Offers & news')) + '</section>' +
      '<section class="card glass stack" data-key="priv"><h2>' + ic('shield') + L('الخصوصية', 'Privacy') + '</h2>' + tg('showName', L('إظهار اسمي في التقييمات', 'Show my name on reviews'), L('عند الإيقاف يظهر «طالب فارموسيا»', 'Otherwise shown as “Pharmosia student”')) + tg('visible', L('السماح للأساتذة برؤية تقدّمي', 'Let instructors see my progress'), L('للكورسات المشترك بها فقط', 'Only for courses you’re enrolled in')) + '</section>' +
      '<section class="card glass stack" data-key="sec"><h2>' + ic('lock') + L('الأمان والأجهزة', 'Security & devices') + '</h2>' +
      '<div class="li"><span class="ic k-mint">' + ic('devices') + '</span><span class="t"><b>' + L('هذا الجهاز', 'This device') + '</b><span>' + esc(deviceName()) + ' · ' + L('نشط الآن', 'Active now') + '</span></span>' + pill('k-green', 'check', L('الحالي', 'Current')) + '</div>' +
      '<button type="button" class="btn" data-act="soon">' + ic('logout', 's') + L('تسجيل الخروج من الأجهزة الأخرى', 'Sign out of other devices') + '</button></section>' +
      '<section class="stack" data-key="more">' +
      '<a class="li glass card link-row fixed" href="#terms"><span class="ic k-gold">' + ic('review') + '</span><span class="t"><b>' + L('الشروط والتعليمات', 'Terms & instructions') + '</b></span>' + ic('chev', 'dir-chev') + '</a>' +
      '<a class="li glass card link-row fixed" href="#help"><span class="ic k-sky">' + ic('help') + '</span><span class="t"><b>' + L('المساعدة والأسئلة', 'Help & FAQ') + '</b></span>' + ic('chev', 'dir-chev') + '</a>' +
      '<button type="button" class="li glass card link-row fixed" data-act="soon"><span class="ic k-indigo">' + ic('download') + '</span><span class="t"><b>' + L('تنزيل نسخة من بياناتي', 'Download my data') + '</b></span>' + ic('chev', 'dir-chev') + '</button>' +
      '<button type="button" class="li glass card link-row fixed" data-act="logout"><span class="ic k-slate">' + ic('logout') + '</span><span class="t"><b>' + L('تسجيل الخروج', 'Sign out') + '</b></span></button>' +
      dd({ id: 'del', icon: 'trash', k: 'k-red', value: L('حذف الحساب', 'Delete account'), cls: 'danger-dd', panel: function () { return '<div class="alert k-red"><span class="ic">' + ic('warn') + '</span><div class="small"><b>' + L('هذا الإجراء لا يمكن التراجع عنه.', 'This can’t be undone.') + '</b> ' + L('ستفقد اشتراكاتك الفعّالة وتقدّمك وتقييماتك.', 'You’ll lose active subscriptions, progress and reviews.') + '</div></div><button type="button" class="dbtn full" data-act="delete">' + ic('trash', 's') + L('نعم، احذف حسابي', 'Yes, delete my account') + '</button>'; } }) +
      '</section><p class="xs muted center">Pharmosia · ' + L('نسخة معاينة', 'Preview build') + ' 0.2</p>';
  }
  function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  var installEvt = null; window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; });
  function deviceName() { var u = navigator.userAgent; return /iPhone|iPad/.test(u) ? 'iPhone / iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : L('متصفح', 'Browser'); }

  var TERMS = [
    ['subs', 'key', 'k-mint', ['كيف يعمل الاشتراك', 'How subscriptions work'], [
      ['تختار الكورس وتراجع سعره ومدة الوصول وشروط الأستاذ في صفحته.', 'Choose a course and review its price, access period and the instructor’s terms on its page.'],
      ['تتواصل مع الأستاذ عبر القناة التي يحددها (تيليجرام أو واتساب) وتتفق معه على الدفع.', 'Contact the instructor on the channel they set (Telegram or WhatsApp) and agree on payment.'],
      ['يصدر لك الأستاذ كود تفعيل خاص بحسابك من الاستوديو، فتدخله في التطبيق ويُفتح الكورس فوراً.', 'The instructor issues a code for your account from their studio; enter it and the course opens instantly.'],
      ['مدة الوصول تبدأ من لحظة التفعيل وتظهر في «كورساتي».', 'Access starts when you activate and is shown in My courses.']]],
    ['codes', 'ticket', 'k-indigo', ['أكواد التفعيل', 'Activation codes'], [
      ['صيغة الكود PHC-XXXX-XXXX، ويرتبط بكورس واحد وحساب واحد ويُستخدم مرة واحدة.', 'Codes look like PHC-XXXX-XXXX, are tied to one course and one account, and work once.'],
      ['لا تشارك الكود أو تشترِه من غير الأستاذ؛ الكود المستخدم أو المسروق يُلغى.', 'Don’t share a code or buy one from anyone but the instructor; used or stolen codes are cancelled.'],
      ['إن ظهر خطأ «الكود مستخدم» راسل الأستاذ ثم الدعم.', 'If you see “code already used”, message the instructor, then support.']]],
    ['pay', 'card', 'k-gold', ['الدفع والتواصل الخارجي', 'Payment & external contact'], [
      ['الدفع يتم مباشرة مع الأستاذ؛ فارموسيا لا تستلم أموالاً في هذه المرحلة.', 'Payment is made directly with the instructor; Pharmosia doesn’t handle money at this stage.'],
      ['ادفع فقط للحساب الظاهر في ملف الأستاذ الموثّق.', 'Only pay the account shown on the verified instructor profile.'],
      ['لن يطلب منك فريق فارموسيا كلمة المرور أو رمز التحقق أبداً.', 'The Pharmosia team will never ask for your password or verification code.']]],
    ['refund', 'refresh', 'k-sky', ['الاسترداد والإلغاء', 'Refunds & cancellation'], [
      ['لكل أستاذ شروط استرداد معروضة في صفحته وصفحة الكورس.', 'Each instructor shows their refund terms on their profile and course pages.'],
      ['الخلافات المالية تُحل مع الأستاذ أولاً، ويمكنك إبلاغ الدعم لمراجعة الحالة.', 'Payment disputes are settled with the instructor first; you can ask support to review.']]],
    ['content', 'lock', 'k-rose', ['حماية المحتوى', 'Content protection'], [
      ['المحتوى ملك الأستاذ؛ يُمنع التسجيل أو التصوير أو إعادة النشر.', 'Content belongs to the instructor; recording, screenshots for sharing or republishing are not allowed.'],
      ['قد تظهر علامة مائية باسم حسابك على المحاضرات.', 'Lectures may show a watermark with your account name.'],
      ['المخالفة تؤدي لإلغاء الوصول وإيقاف الحساب.', 'Violations lead to loss of access and account suspension.']]],
    ['account', 'user', 'k-green', ['الحساب والأجهزة', 'Account & devices'], [
      ['حساب واحد لكل طالب ولا يجوز مشاركته.', 'One account per student; accounts can’t be shared.'],
      ['يمكن مشاهدة الكورس على أجهزتك ضمن الحد الذي يحدده الأستاذ.', 'Watch on your own devices within the instructor’s limit.'],
      ['يمكنك حذف حسابك وبياناتك من الإعدادات في أي وقت.', 'You can delete your account and data from Settings anytime.']]],
    ['reviews', 'star', 'k-gold', ['التقييمات', 'Reviews'], [
      ['يقيّم الكورس فقط من فعّله بكود صحيح.', 'Only students who activated a course can rate it.'],
      ['تُحذف التقييمات المسيئة أو المزيفة أو التي تحتوي معلومات شخصية.', 'Abusive, fake or personal-information reviews are removed.']]],
    ['privacy', 'shield', 'k-slate', ['الخصوصية', 'Privacy'], [
      ['لا نعرض هاتفك للأساتذة أو الطلاب.', 'Your phone number is never shown to instructors or students.'],
      ['يرى الأستاذ اسمك وتقدّمك في كورسه فقط إن سمحت بذلك من الإعدادات.', 'Instructors see your name and progress in their course only if you allow it in Settings.']]],
    ['report', 'warn', 'k-red', ['الإبلاغ عن مشكلة أو احتيال', 'Reporting a problem or scam'], [
      ['استخدم «المساعدة» للإبلاغ عن أستاذ أو كود أو محتوى.', 'Use Help to report an instructor, a code or content.'],
      ['أرفق صوراً للمحادثة ووصل الدفع إن وجد.', 'Attach screenshots of the chat and the payment receipt if any.']]]
  ];
  function termsPage() {
    return '<section class="hero glass tint-gold fixed" data-key="th"><div class="grow"><span class="eyebrow">' + L('للطلاب', 'For students') + '</span><h1>' + L('الشروط والتعليمات', 'Terms & instructions') + '</h1><p class="muted">' + L('كل ما تحتاج معرفته قبل الاشتراك وبعده، باختصار ووضوح. افتح أي قسم للتفاصيل.', 'Everything you need to know before and after subscribing. Open any section for details.') + '</p><span class="xs muted">' + L('مسودة ما قبل الإطلاق · كانون الأول ٢٠٢٦ · تخضع للمراجعة القانونية', 'Pre-launch draft · December 2026 · subject to legal review') + '</span></div><span class="hero-ic">' + ic('review', 'xl') + '</span></section>' +
      '<div class="stack">' + TERMS.map(function (t, i) {
        return dd({ id: 't-' + t[0], icon: t[1], k: t[2], label: L('القسم ' + (i + 1), 'Section ' + (i + 1)), value: tx(t[3]), panel: function () { return '<ul class="plain-l">' + t[4].map(function (x) { return '<li>' + ic('check', 's') + tx(x) + '</li>'; }).join('') + '</ul>'; } });
      }).join('') + '</div>';
  }
  var FAQ = [
    [['لم يصلني كود التفعيل بعد الدفع', 'I paid but didn’t get a code'], ['راسل الأستاذ أولاً على قناته الموثّقة. إذا مرّت ٤٨ ساعة دون رد، أبلغنا من الزر أدناه مع صورة الوصل.', 'Message the instructor on their verified channel first. If 48 h pass with no reply, report it below with your receipt.']],
    [['يظهر أن الكود غير صحيح', 'My code says invalid'], ['تأكد من الصيغة PHC-XXXX-XXXX وأنك مسجّل بنفس الحساب الذي أعطيته للأستاذ.', 'Check the PHC-XXXX-XXXX format and that you’re signed in with the account you gave the instructor.']],
    [['كيف أغيّر صورتي أو جامعتي؟', 'How do I change my photo or university?'], ['من «حسابي» يمكنك رفع صورة أو العودة للصورة الافتراضية وتعديل الدراسة.', 'In My account you can upload a photo, revert to the default and edit your study details.']],
    [['كيف أجدد اشتراكاً منتهياً؟', 'How do I renew an expired subscription?'], ['تواصل مع الأستاذ من صفحة الكورس للحصول على كود جديد.', 'Contact the instructor from the course page for a new code.']],
    [['هل التطبيق مجاني؟', 'Is the app free?'], ['التسجيل والتصفح مجانيان؛ تدفع فقط للكورسات التي تختارها مع أستاذها.', 'Signing up and browsing are free; you only pay instructors for courses you choose.']]
  ];
  function helpPage() {
    return '<section class="stack"><h2>' + L('الأسئلة الشائعة', 'Frequently asked') + '</h2>' + FAQ.map(function (q, i) { return dd({ id: 'q-' + i, icon: 'help', k: 'k-sky', value: tx(q[0]), panel: function () { return '<p>' + tx(q[1]) + '</p>'; } }); }).join('') + '</section>' +
      '<section class="card glass stack" data-key="report"><h2>' + ic('warn') + L('أبلغ عن مشكلة', 'Report a problem') + '</h2>' +
      dd({ id: 'r-type', icon: 'list', label: L('نوع المشكلة', 'Problem type'), value: S.rtype != null ? tx(RTYPES[+S.rtype]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return opts('r-type', RTYPES, S.rtype != null ? S.rtype : null); } }) +
      '<div class="fld ta">' + ic('msg') + '<textarea id="r-msg" placeholder="' + L('اشرح ما حدث…', 'Describe what happened…') + '" maxlength="1000"></textarea></div>' +
      '<label class="drop"><input type="file" accept="image/*" multiple><span class="ti">' + ic('upload') + '</span><b>' + L('أرفق صوراً (اختياري)', 'Attach screenshots (optional)') + '</b><span class="xs muted">' + L('محادثة، وصل دفع، أو لقطة الخطأ', 'Chat, receipt or error screen') + '</span></label>' +
      '<button type="button" class="gbtn" data-act="report">' + ic('send', 's') + L('إرسال', 'Send') + '</button></section>';
  }
  var RTYPES = [['لم يصلني الكود', 'Didn’t receive a code'], ['الكود لا يعمل', 'Code doesn’t work'], ['مشكلة في المحتوى', 'Content problem'], ['احتيال أو حساب مزيف', 'Scam or fake account'], ['أخرى', 'Other']];
  function notFound() { return '<div class="empty glass card"><span class="ti">' + ic('search', 'xl') + '</span><h3>' + L('الصفحة غير موجودة', 'Page not found') + '</h3><a class="gbtn" href="#home">' + L('الرئيسية', 'Home') + '</a></div>'; }

  /* ---------- render ---------- */
  var CTA = '';
  function page() {
    CTA = '';
    var r = S.route.name, body = r === 'home' ? home() : r === 'explore' ? explore() : r === 'course' ? coursePage(S.route.id) : r === 'doctor' ? doctorPage(S.route.id) :
      r === 'my' ? myCourses() : r === 'saved' ? savedPage() : r === 'notifications' ? notificationsPage() : r === 'account' ? accountPage() :
      r === 'settings' ? settingsPage() : r === 'terms' ? termsPage() : r === 'help' ? helpPage() : r === 'progress' ? progressPage() :
      r === 'qbank' ? qbankPage() : r === 'practice' ? practicePage(S.route.id) : r === 'assistant' ? assistantPage() : notFound();
    var head = ['home', 'course', 'doctor', 'practice', 'assistant'].indexOf(r) >= 0 || r === 'terms' ? '' : pageHead(r);
    return head + body;
  }
  function render(focusSel) {
    var h = document.documentElement;
    h.lang = S.lang; h.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; h.dataset.theme = S.theme; h.dataset.fs = S.fs;
    var meta = $('meta[name=theme-color]'); if (meta) meta.content = S.theme === 'dark' ? '#0C1928' : '#F4F7FA';
    document.title = tx(TITLES[S.route.name] || ['فارموسيا', 'Pharmosia']) + ' · Pharmosia';
    $('.skip').textContent = L('انتقل إلى المحتوى', 'Skip to content');
    var key = S.route.name + (S.route.id ? '-' + S.route.id : '');
    morph($('#app'), '<div class="shell fixed r-' + S.route.name + (S.drawer ? ' drawer-open' : '') + '"><aside class="side glass' + (S.mini ? ' mini' : '') + '" id="side" aria-label="' + L('القائمة', 'Menu') + '">' + menuBody() + '</aside>' +
      '<button type="button" class="scrim" data-act="drawer" aria-label="' + L('إغلاق القائمة', 'Close menu') + '" tabindex="-1"></button>' +
      '<div class="main">' + topBar() + '<div id="notice">' + notice() + '</div><main id="view" class="view ' + S.dir + '" data-key="' + key + '" tabindex="-1">' + page() + '</main></div>' + dock() + (CTA ? CTA.replace('class="cta-bar', 'data-key="cta-' + key + '" class="cta-bar') : '') + '</div>');
    placeIndicators(); placeLater();
    if (focusSel) { var el = $(focusSel); if (el) el.focus({ preventScroll: true }); }
  }
  function parse() {
    var h = (location.hash || '#home').slice(1), m = h.match(/^(course|doctor|practice)-([\w-]+)$/);
    return m ? { name: m[1], id: m[2] } : { name: h || 'home', id: null };
  }
  var ORDER = { home: 0, explore: 1, assistant: 2, my: 3, saved: 3, progress: 4, qbank: 5, notifications: 6, account: 7, settings: 8, terms: 9, help: 10 };
  function go() {
    var r = parse(), p = S.prevRoute, changed = !p || r.name !== p.name || r.id !== p.id;
    if (r.name === 'doctor' && changed) S.dtab = 'about';
    if (r.name === 'my' && changed && p && p.name !== 'saved') S.mytab = 'active';
    if (r.name === 'practice' && changed) S.prac = null;
    if (!p) S.dir = '';
    else if (['course', 'doctor', 'practice'].indexOf(r.name) >= 0 && ['course', 'doctor', 'practice'].indexOf(p.name) < 0) S.dir = 'slide-f';
    else if (['course', 'doctor', 'practice'].indexOf(p.name) >= 0 && ['course', 'doctor', 'practice'].indexOf(r.name) < 0) S.dir = 'slide-b';
    else S.dir = (ORDER[r.name] || 0) >= (ORDER[p.name] || 0) ? 'slide-f' : 'slide-b';
    S.route = r; S.open = null; S.drawer = false; S.codeErr = ''; S.sug = false; S.dockAway = false;
    render();
    if (changed) { window.scrollTo({ top: 0, behavior: 'instant' }); var v = $('#view'); if (v && p) v.focus({ preventScroll: true }); if (r.name === 'assistant') scrollChat(); }
    S.prevRoute = r;
  }
  function markLesson(cid, key) {
    var e = S.enroll[cid]; if (!e) return;
    e.done = e.done || []; var i = e.done.indexOf(key);
    if (i >= 0) { e.done.splice(i, 1); haptic(); }
    else { e.done.push(key); e.last = Date.now(); logAdd(18, 1, 0); haptic('ok'); say('k-green', 'checkc', L('أُضيف الدرس إلى تقدّمك.', 'Lesson added to your progress.') + (nextLesson(cid) ? '' : ' <b>' + L('أنهيت الكورس!', 'Course complete!') + '</b>'), 3500); }
    lset('enroll', S.enroll); render();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    var a0 = e.target.closest('a[href^="#"]');
    if (a0 && !b) { haptic(); if (S.drawer) S.drawer = false; if (a0.closest('.sug') && S.q.trim()) saveRecent(S.q.trim()); return; }
    if (!b) return;
    var a = b.dataset.act, v = b.dataset.v;
    switch (a) {
      case 'drawer': S.drawer = !S.drawer; haptic(); render(S.drawer ? '#side .me' : '.menu-btn'); break;
      case 'mini': S.mini = !S.mini; rawSet('mini', S.mini ? '1' : '0'); haptic(); render(); break;
      case 'lang': if (v !== S.lang || S.langAuto) { haptic(); S.langAuto = false; rawSet('lang', v); vt('lang', 0, 0, function () { S.lang = v; render(); }); } break;
      case 'theme': if (v !== S.theme || S.themeAuto) { haptic(); S.themeAuto = false; rawSet('theme', v); var r = b.getBoundingClientRect(); vt('theme', r.left + r.width / 2, r.top + r.height / 2, function () { S.theme = v; render(); }); } break;
      case 'fs': S.fs = v; rawSet('fs', v); haptic(); render(); break;
      case 'auto': try { localStorage.removeItem('ph.lang'); localStorage.removeItem('ph.theme'); } catch (x) { /* */ } S.langAuto = S.themeAuto = true; S.lang = deviceLang(); S.theme = deviceTheme(); haptic('ok'); render(); break;
      case 'dd': S.open = S.open === v ? null : v; haptic(); render(); break;
      case 'pick':
        var id = b.dataset.dd, val = v === '' ? null : v;
        if (id === 'f-stage') S.stage = val; else if (id === 'f-price') S.price = val; else if (id === 'f-sort') S.sort = val || '0';
        else if (id === 'r-type') S.rtype = val;
        else if (id === 'a-uni') S.edit.uni = val; else if (id === 'a-disc') { S.edit.disc = val; var u = REF.universities.find(function (x) { return x.id === (S.edit.uni || user.uni); }), g = REF.groupOf[val]; if (u && g !== 'any' && u.groups.indexOf(g) < 0) S.edit.uni = null; } else if (id === 'a-stage') S.edit.stage = val;
        S.open = null; haptic(); render(); break;
      case 'disc': S.disc = v; haptic(); render(); break;
      case 'go-disc': S.disc = v; haptic(); location.hash = '#explore'; break;
      case 'clear': S.disc = 'all'; S.stage = S.price = null; S.q = ''; haptic(); render(); break;
      case 'use-q': S.q = v; S.sug = false; haptic(); render(); break;
      case 'clear-recent': S.recent = []; lset('recent', []); render('#q'); break;
      case 'save': var i = S.saved.indexOf(v); if (i >= 0) S.saved.splice(i, 1); else S.saved.push(v); lset('saved', S.saved); haptic(i >= 0 ? null : 'ok'); render(); break;
      case 'dtab': S.dtab = v; haptic(); render(); var t = $('.tabs-seg'); if (t && t.getBoundingClientRect().top < 0) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'mytab': S.mytab = v; haptic(); render(); break;
      case 'ntab': S.ntab = v; haptic(); render(); break;
      case 'qtype': S.qtype = v; haptic(); render(); break;
      case 'qdisc': S.qdisc = v; S.open = null; haptic(); render(); break;
      case 'goal': S.goal = +v; lset('goal', S.goal); S.open = null; haptic('ok'); render(); break;
      case 'answer':
        var P = S.prac, set = LEARN.sets.find(function (x) { return x.id === P.set; }), q = LEARN.questions.find(function (x) { return x.id === set.qs[P.i]; }), ok = +v === q.a, tp = tx(q.subj);
        P.picked = +v; if (ok) P.right++;
        S.qb.ans++; if (ok) S.qb.cor++; S.qb.topics[tp] = S.qb.topics[tp] || { a: 0, c: 0 }; S.qb.topics[tp].a++; if (ok) S.qb.topics[tp].c++;
        lset('qb', S.qb); logAdd(2, 0, 1); haptic(ok ? 'ok' : 'err'); render(); break;
      case 'next-q':
        var P2 = S.prac, set2 = LEARN.sets.find(function (x) { return x.id === P2.set; });
        P2.i++; P2.picked = null;
        if (P2.i >= set2.qs.length) { var pc = Math.round(P2.right / set2.qs.length * 100), prev = S.qb.sets[P2.set]; S.qb.sets[P2.set] = { best: Math.max(pc, prev ? prev.best : 0), last: pc }; lset('qb', S.qb); haptic('ok'); }
        else haptic();
        render(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
      case 'prac-again': S.prac = null; haptic(); render(); break;
      case 'ask-ai': e.preventDefault(); var qq = LEARN.questions.find(function (x) { return x.id === v; }); location.hash = '#assistant'; setTimeout(function () { aiSend(L('اشرح لي: ', 'Explain: ') + tx(qq.q)); }, 50); break;
      case 'ai-prompt': aiSend(tx(LEARN.prompts[+v].t), +v); break;
      case 'ai-clear': S.chat = []; lset('chat', []); haptic(); render(); break;
      case 'lesson': markLesson(b.dataset.c, v); break;
      case 'to-code': haptic(); var cb = $('.buy #code-in'); if (cb) { cb.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { cb.focus({ preventScroll: true }); }, 350); } break;
      case 'readall': S.read = DB.notifications.map(function (x, k) { return k; }); lset('read', S.read); haptic('ok'); render(); break;
      case 'readone': if (S.read.indexOf(+v) < 0) { S.read.push(+v); lset('read', S.read); } haptic(); render(); break;
      case 'redeem': redeem(v); break;
      case 'free': S.enroll[v] = { code: 'FREE', since: Date.now(), ends: Date.now() + course(v).access * 864e5, done: [] }; lset('enroll', S.enroll); haptic('ok'); say('k-green', 'gift', L('تم التسجيل في الكورس المجاني.', 'You’re enrolled in this free course.')); render(); break;
      case 'contact': var d = doctor(v); haptic(); say('k-sky', d.channel.type === 'telegram' ? 'tg' : 'wa', L('معاينة: في النسخة الحية يفتح هذا الزر محادثة ', 'Preview: in the live app this opens a chat with ') + '<b class="ltr">' + esc(d.channel.handle) + '</b>' + L(' مع رسالة جاهزة تتضمن اسم الكورس واسم المستخدم.', ' with a ready message including the course and your username.'), 8000); break;
      case 'play': e.preventDefault(); haptic(); say('k-gold', 'play', L('المعاينة المجانية ومشغّل الدروس يأتيان في مرحلة قادمة.', 'Free previews and the lesson player come in a later stage.')); break;
      case 'remind': haptic('ok'); b.classList.add('on'); say('k-green', 'bell', L('سنذكّرك قبل بدء الدرس بـ ١٥ دقيقة.', 'We’ll remind you 15 minutes before it starts.')); break;
      case 'share': haptic(); if (navigator.share) navigator.share({ title: document.title, url: location.href }).catch(function () { /* cancelled */ }); else say('k-sky', 'link', L('انسخ الرابط من شريط العنوان لمشاركته.', 'Copy the link from the address bar to share.')); break;
      case 'install': haptic(); if (installEvt) { installEvt.prompt(); installEvt.userChoice.then(function () { installEvt = null; render(); }); } else say('k-sky', 'info', L('افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'Open the browser menu and choose “Install app” or “Add to Home screen”.')); break;
      case 'edit-save': Object.keys(S.edit).forEach(function (k) { if (S.edit[k] !== null) user[k] = S.edit[k]; }); S.edit = {}; lset('user', user); haptic('ok'); say('k-green', 'checkc', L('تم حفظ التغييرات.', 'Changes saved.')); render(); break;
      case 'edit-cancel': S.edit = {}; haptic(); render(); break;
      case 'photo-reset': user.photo = null; lset('user', user); haptic(); render(); break;
      case 'notify': case 'soon': haptic(); say('k-sky', 'info', L('هذه الميزة تُفعَّل مع النسخة الحية.', 'This turns on with the live app.')); break;
      case 'report': haptic('ok'); say('k-green', 'send', L('وصل بلاغك (معاينة). سيرد الدعم عبر الإشعارات.', 'Report received (preview). Support will reply via notifications.')); break;
      case 'logout': haptic(); try { localStorage.removeItem('ph.user'); } catch (x) { /* */ } location.href = 'auth.html'; break;
      case 'delete': haptic('err'); ['user', 'enroll', 'saved', 'read', 'prefs', 'log', 'qb', 'chat', 'recent', 'goal'].forEach(function (k) { try { localStorage.removeItem('ph.' + k); } catch (x) { /* */ } }); location.href = 'auth.html#signup'; break;
      case 'unnotice': S.notice = null; $('#notice').innerHTML = ''; break;
      case 'back': haptic(); if (history.length > 1 && S.prevRoute) history.back(); else location.hash = '#home'; break;
    }
  });
  function saveRecent(q) { S.recent = [q].concat(S.recent.filter(function (x) { return x !== q; })).slice(0, 6); lset('recent', S.recent); }
  document.addEventListener('focusin', function (e) { if (e.target.id === 'q' && !S.sug) { S.sug = true; render(); } });
  document.addEventListener('focusout', function (e) { if (e.target.id === 'q') setTimeout(function () { if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.search-card')) return; if (S.sug) { S.sug = false; if (S.q.trim()) saveRecent(S.q.trim()); render(); } }, 180); });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'q') { S.q = t.value; clearTimeout(t._q); t._q = setTimeout(function () { render(); }, 160); }
    else if (t.id === 'code-in') { var c = normCode(t.value); if (t.value.length && c !== t.value) { t.value = c; } S.code = c === 'PHC-' && !t.value ? '' : c; S.codeFor = t.dataset.for; if (S.codeErr) { S.codeErr = ''; render(); } }
    else if (t.dataset.edit) { S.edit[t.dataset.edit] = t.value; var sb = $('.savebar'); if (sb && !sb.classList.contains('on')) render(); }
  });
  document.addEventListener('submit', function (e) { if (e.target.dataset.form === 'ai') { e.preventDefault(); var i = $('#ai-q'); var v = i.value; i.value = ''; aiSend(v); setTimeout(function () { var j = $('#ai-q'); if (j) j.focus(); }, 50); } });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.pref) { S.prefs[t.dataset.pref] = t.checked; lset('prefs', S.prefs); haptic(); }
    if ((t.id === 'photo-in' || t.hasAttribute('data-photo')) && t.files && t.files[0]) {
      var f = t.files[0];
      if (!/^image\//.test(f.type) || f.size > 2 * 1024 * 1024) { haptic('err'); say('k-red', 'warn', L('اختر صورة JPG أو PNG أقل من ٢ ميغابايت.', 'Choose a JPG or PNG under 2 MB.')); return; }
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () { var cv = document.createElement('canvas'), s = 256, m = Math.min(img.width, img.height); cv.width = cv.height = s; cv.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s); user.photo = cv.toDataURL('image/jpeg', 0.85); URL.revokeObjectURL(url); lset('user', user); haptic('ok'); say('k-green', 'checkc', L('تم تحديث صورتك.', 'Photo updated.')); render(); };
      img.src = url;
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (S.drawer) { S.drawer = false; render('.menu-btn'); } else if (S.open) { S.open = null; render(); } }
    if (e.key === 'Enter' && e.target.id === 'code-in') { e.preventDefault(); redeem(e.target.dataset.for); }
    if (e.key === 'Enter' && e.target.id === 'q') { e.preventDefault(); if (S.q.trim()) saveRecent(S.q.trim()); S.sug = false; e.target.blur(); render(); }
  });

  /* scroll: compact header, dock hides while reading down and returns on the way up */
  var lastY = 0, ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false; var y = window.scrollY, tb = $('#topbar'), dk = $('.dock');
      var c = y > 24; if (c !== S.compact) { S.compact = c; if (tb) tb.classList.toggle('compact', c); }
      var away = y > 140 && y > lastY + 4 ? true : (y < lastY - 4 || y < 140) ? false : S.dockAway;
      if (away !== S.dockAway) { S.dockAway = away; if (dk && ['course', 'doctor', 'practice', 'assistant'].indexOf(S.route.name) < 0) dk.classList.toggle('away', away); }
      lastY = y;
    });
  }, { passive: true });

  /* touch gestures: edge swipe opens the menu, swipe closes it, pull down to refresh */
  var tg0 = null, ptr = $('#ptr');
  document.addEventListener('touchstart', function (e) {
    var x = e.touches[0].clientX, y = e.touches[0].clientY;
    tg0 = { x: x, y: y, edge: innerWidth < 980 && (S.drawer || x > innerWidth - 24), pull: window.scrollY <= 0 && !S.drawer && ['home', 'notifications', 'progress', 'explore', 'my'].indexOf(S.route.name) >= 0 && !e.target.closest('.hscroll, input, textarea'), dy: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!tg0 || !tg0.pull) return;
    var dy = e.touches[0].clientY - tg0.y, dx = Math.abs(e.touches[0].clientX - tg0.x);
    if (dy <= 0 || dx > dy) { tg0.dy = 0; ptr.className = 'ptr'; return; }
    tg0.dy = dy; var p = Math.min(1, dy / 110);
    ptr.className = 'ptr show' + (p >= 1 ? ' ready' : ''); ptr.style.transform = 'translate(-50%,' + Math.min(90, dy * 0.6) + 'px) rotate(' + Math.round(p * 270) + 'deg)';
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!tg0) return; var s0 = tg0; tg0 = null;
    if (s0.pull && s0.dy) {
      if (s0.dy >= 110) { ptr.className = 'ptr show spin'; ptr.style.transform = 'translate(-50%,56px)'; haptic('ok'); setTimeout(function () { S.log = lget('log', {}); S.enroll = lget('enroll', {}); render(); ptr.className = 'ptr'; ptr.style.transform = ''; say('k-green', 'refresh', L('تم التحديث', 'Updated'), 2000); }, 700); }
      else { ptr.className = 'ptr'; ptr.style.transform = ''; }
      return;
    }
    if (!s0.edge) return;
    var dx = e.changedTouches[0].clientX - s0.x, dy2 = e.changedTouches[0].clientY - s0.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy2) * 1.5) return;
    if (!S.drawer && dx < 0) { S.drawer = true; haptic(); render(); } else if (S.drawer && dx > 0) { S.drawer = false; haptic(); render(); }
  }, { passive: true });

  if (mqDark && mqDark.addEventListener) mqDark.addEventListener('change', function () { if (S.themeAuto) { S.theme = deviceTheme(); render(); } });
  window.addEventListener('languagechange', function () { if (S.langAuto) { S.lang = deviceLang(); render(); } });
  window.addEventListener('hashchange', go);
  if (!location.hash) history.replaceState(null, '', '#home');
  if (welcome) setTimeout(function () { S.notice = null; var el = $('#notice'); if (el) el.innerHTML = ''; }, 4500);
  go();
})();

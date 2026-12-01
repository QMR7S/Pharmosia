/* Pharmosia — Stage 2: the student app.
   Preview build: sample data only (js/data.js); enrolments, saved courses,
   photo and settings live in this browser. Real data comes from the Workers
   API later. Owner rules: lists open as inline drop-downs (no pop-ups); the
   page layout stays right-to-left in both languages; language and theme
   follow the device until changed. */
'use strict';
(function () {
  var DB = window.DB, REF = window.REF, ic = window.ic;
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

  var S = {
    lang: rawGet('lang') || deviceLang(), langAuto: !rawGet('lang'),
    theme: rawGet('theme') || deviceTheme(), themeAuto: !rawGet('theme'),
    route: { name: 'home', id: null }, prevRoute: null,
    enroll: lget('enroll', {}), saved: lget('saved', []), read: lget('read', []),
    prefs: lget('prefs', { newCourses: true, live: true, expiry: true, offers: !!user.news, showName: true, visible: true }),
    q: '', disc: 'all', stage: null, price: null, sort: '0',
    open: null, drawer: false, mini: rawGet('mini') === '1', dtab: 'about', mytab: 'active', ntab: 'all',
    code: '', codeErr: '', codeFor: null, notice: welcome ? { k: 'k-green', icon: 'sparkle', html: '' } : null, edit: {}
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
    var html = S.notice.html || ('<b>' + L('أهلاً ' + esc(firstName()) + '، حسابك جاهز!', 'Welcome, ' + esc(firstName()) + ' — your account is ready!') + '</b> ' + L('اختر من القائمة السفلية أو الجانبية للتنقل. صورتك الافتراضية يمكن تغييرها من «حسابي».', 'Use the bottom bar or side menu to get around. You can change your default photo in My account.'));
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
    S.enroll[id] = { code: v, since: Date.now(), ends: Date.now() + c.access * 864e5, prog: 0 }; lset('enroll', S.enroll);
    S.code = ''; S.codeErr = ''; haptic('ok');
    say('k-green', 'checkc', '<b>' + L('تم التفعيل!', 'Activated!') + '</b> ' + esc(tx(c.t)) + ' — ' + L('متاح لمدة ' + n(c.access) + ' يوماً. (معاينة: يُقبل أي كود بالصيغة الصحيحة)', 'available for ' + c.access + ' days. (Preview: any correctly formatted code works)'), 8000);
    render();
  }

  /* ---------- shell ---------- */
  var NAV = [
    ['home', 'home', ['الرئيسية', 'Home']], ['explore', 'compass', ['استكشف', 'Explore']], ['my', 'book', ['كورساتي', 'My courses']],
    ['notifications', 'bell', ['الإشعارات', 'Notifications']], ['account', 'user', ['حسابي', 'Account']]
  ];
  function unread() { return DB.notifications.filter(function (x, i) { return x.unread && S.read.indexOf(i) < 0; }).length; }
  function navItem(id, icon, label, count) {
    var on = S.route.name === id || (id === 'explore' && (S.route.name === 'course' || S.route.name === 'doctor'));
    return '<a class="nav" href="#' + id + '"' + (on ? ' aria-current="page"' : '') + '>' + ic(icon) + '<span class="lbl">' + tx(label) + '</span>' + (count ? '<span class="cnt hot num">' + count + '</span>' : '') + '</a>';
  }
  function menuBody() {
    var myCount = Object.keys(S.enroll).filter(isEnrolled).length;
    return '<div class="side-top"><a class="brand" href="#home"><span class="logo" aria-hidden="true"></span><span class="brand-t"><b>Pharmosia</b><b>فارموسيا</b></span></a>' +
      '<button type="button" class="ibtn sm hide-m" data-act="mini" aria-label="' + L('طي القائمة', 'Collapse menu') + '">' + ic('sidebar') + '</button><button type="button" class="ibtn sm show-m" data-act="drawer" aria-label="' + L('إغلاق القائمة', 'Close menu') + '">' + ic('x') + '</button></div>' +
      '<a class="me" href="#account">' + avatarImg('s40') + '<span class="me-t"><b>' + esc(user.name) + '</b><span>' + esc(tx(disc(user.disc) && disc(user.disc).name)) + ' · ' + esc(uniName(user.uni)) + '</span></span>' + ic('chev', 'dir-chev') + '</a>' +
      '<div class="side-sec">' + L('التعلّم', 'Learning') + '</div>' +
      navItem('home', 'home', NAV[0][2]) + navItem('explore', 'compass', NAV[1][2]) + navItem('my', 'book', NAV[2][2], myCount) + navItem('saved', 'bookmark', ['المحفوظات', 'Saved'], S.saved.length) +
      '<div class="side-sec">' + L('الحساب', 'Account') + '</div>' +
      navItem('notifications', 'bell', NAV[3][2], unread()) + navItem('account', 'user', NAV[4][2]) + navItem('settings', 'settings', ['الإعدادات', 'Settings']) +
      '<div class="side-sec">' + L('الدعم', 'Support') + '</div>' +
      navItem('terms', 'review', ['الشروط والتعليمات', 'Terms & instructions']) + navItem('help', 'help', ['المساعدة والأسئلة', 'Help & FAQ']) +
      '<div class="side-promo glass tint-mint"><b class="row">' + ic('key', 's') + L('عندك كود تفعيل؟', 'Got an activation code?') + '</b><span class="xs muted">' + L('فعّل كورسك خلال ثوانٍ.', 'Unlock your course in seconds.') + '</span><a class="gbtn sm" href="#my">' + L('أدخل الكود', 'Enter code') + '</a></div>' +
      '<div class="side-prefs fixed">' + prefSw('lang', S.lang, [['ar', 'ع', 'ar'], ['en', 'EN', 'en']], S.langAuto) + prefSw('theme', S.theme, [['light', ic('sun')], ['dark', ic('moon')]], S.themeAuto) + '</div>' +
      '<button type="button" class="nav danger" data-act="logout">' + ic('logout') + '<span class="lbl">' + L('تسجيل الخروج', 'Sign out') + '</span></button>';
  }
  function prefSw(act, cur, list, auto) {
    return '<div class="pref-sw glass fixed" role="group"><span class="seg-ind" aria-hidden="true"></span>' + list.map(function (o) { return '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '"' + (o[2] ? ' lang="' + o[2] + '"' : '') + '>' + o[1] + '</button>'; }).join('') + (auto ? '<span class="auto">' + L('تلقائي', 'Auto') + '</span>' : '') + '</div>';
  }
  var TITLES = { home: ['الرئيسية', 'Home'], explore: ['استكشف', 'Explore'], my: ['كورساتي', 'My courses'], saved: ['المحفوظات', 'Saved'], notifications: ['الإشعارات', 'Notifications'], account: ['حسابي', 'My account'], settings: ['الإعدادات', 'Settings'], terms: ['الشروط والتعليمات', 'Terms & instructions'], help: ['المساعدة والأسئلة', 'Help & FAQ'] };
  function topBar() {
    var r = S.route, t = TITLES[r.name], crumb = '';
    if (r.name === 'course') { var c = course(r.id); t = c ? c.t : ['', '']; crumb = L('الكورس', 'Course'); }
    if (r.name === 'doctor') { var d = doctor(r.id); t = d ? d.name : ['', '']; crumb = L('ملف الأستاذ', 'Instructor profile'); }
    var sub = r.name === 'course' || r.name === 'doctor';
    return '<header class="top glass fixed">' + (sub ? backBtn() : '<button type="button" class="ibtn" data-act="drawer" aria-label="' + L('القائمة', 'Menu') + '" aria-expanded="' + S.drawer + '">' + ic('list') + '</button>') +
      '<span class="logo mtop-logo" aria-hidden="true"></span><h1>' + (crumb ? '<span class="crumb">' + crumb + '</span>' : '') + esc(tx(t)) + '</h1>' +
      '<div class="top-actions"><span class="pill k-gold plain hide-s">' + L('بيانات توضيحية', 'Sample data') + '</span>' +
      '<a class="ibtn" href="#explore" aria-label="' + L('بحث', 'Search') + '">' + ic('search') + '</a>' +
      '<a class="ibtn" href="#notifications" aria-label="' + L('الإشعارات', 'Notifications') + '">' + ic('bell') + (unread() ? '<span class="dot"></span>' : '') + '</a>' +
      '<a class="top-me" href="#account" aria-label="' + L('حسابي', 'My account') + '">' + avatarImg('s40') + '</a></div></header>';
  }
  function dock() {
    var cur = S.route.name === 'course' || S.route.name === 'doctor' ? 'explore' : S.route.name;
    return '<nav class="dock glass fixed" aria-label="' + L('التنقل', 'Navigation') + '"><span class="seg-ind" aria-hidden="true"></span>' + NAV.map(function (x) {
      return '<a href="#' + x[0] + '"' + (cur === x[0] ? ' aria-current="page"' : '') + '>' + ic(x[1]) + '<span>' + tx(x[2]) + '</span>' + (x[0] === 'notifications' && unread() ? '<i class="bdg num">' + unread() + '</i>' : '') + '</a>';
    }).join('') + '</nav>';
  }

  /* ---------- views ---------- */
  function sec(title, link, body, key) { return '<section class="stack" data-key="' + (key || '') + '"><div class="sec-h"><h2>' + title + '</h2>' + (link || '') + '</div>' + body + '</section>'; }
  function home() {
    var mine = Object.keys(S.enroll).filter(isEnrolled), d = disc(user.disc);
    var forYou = DB.courses.filter(function (c) { return !user.disc || REF.groupOf[c.disc] === REF.groupOf[user.disc]; }).sort(function (a, b) { return (b.disc === user.disc) - (a.disc === user.disc) || b.rating - a.rating; });
    var heroCard = '<section class="hero glass tint-mint fixed" data-key="hero"><div class="grow"><span class="eyebrow">' + greeting() + '</span><h1>' + L('أهلاً ' + esc(firstName()), 'Hi ' + esc(firstName())) + '</h1>' +
      '<p class="muted">' + (mine.length ? L('واصل من حيث توقفت.', 'Pick up where you left off.') : L('ابدأ بأول كورس في تخصصك. كل شيء هنا مرتب حسب مرحلتك.', 'Start your first course. Everything here is sorted for your year.')) + '</p>' +
      '<div class="row wrap">' + (d ? '<span class="tag">' + ic(d.icon, 's') + tx(d.name) + '</span>' : '') + '<span class="tag">' + ic('building', 's') + esc(uniName(user.uni)) + '</span>' + (user.stage != null ? '<span class="tag">' + ic('cap', 's') + tx(REF.stages[+user.stage]) + '</span>' : '') + '</div></div>' +
      '<div class="hero-art">' + avatarImg('s96') + '</div></section>';
    var cont = mine.length ? sec(L('أكمل التعلّم', 'Continue learning'), '<a class="linkbtn" href="#my">' + L('الكل', 'All') + '</a>', '<div class="grid g2">' + mine.slice(0, 2).map(function (id) {
      var c = course(id), p = S.enroll[id].prog || 0;
      return '<a class="cont glass card fixed" href="#course-' + id + '">' + ring(p, 64) + '<span class="grow"><b>' + esc(tx(c.t)) + '</b><span class="xs muted">' + esc(tx(doctor(c.doc).name)) + ' · ' + L('متبقٍ ' + n(daysLeft(id)) + ' يوماً', daysLeft(id) + ' days left') + '</span><span class="bar"><i class="' + w5(p) + '"></i></span></span>' + ic('chev', 'dir-chev') + '</a>';
    }).join('') + '</div>', 'cont')
      : '<section class="card glass activate fixed" data-key="act"><div class="grow stack"><h2>' + ic('key') + L('فعّل أول كورس لك', 'Activate your first course') + '</h2>' +
        '<ol class="mini-steps"><li><b>' + L('اختر كورساً', 'Pick a course') + '</b>' + L('تصفّح حسب تخصصك ومرحلتك', 'Browse by field and year') + '</li><li><b>' + L('تواصل مع الأستاذ', 'Contact the instructor') + '</b>' + L('عبر تيليجرام أو واتساب الظاهر في ملفه', 'On the Telegram or WhatsApp shown on their profile') + '</li><li><b>' + L('أدخل الكود', 'Enter the code') + '</b>' + L('يُفتح الكورس فوراً', 'The course opens instantly') + '</li></ol>' + codeBox('') + '</div></section>';
    var liveSec = sec(L('دروس اليوم المباشرة', 'Today’s live lessons'), '', '<div class="tl">' + DB.live.map(function (l) {
      var dd2 = doctor(l.doc);
      return '<div class="tl-i ' + l.k + '"><span class="ic">' + ic(l.icon, 'l') + '</span><div class="grow"><span class="when">' + tx(l.when) + '</span><b class="d-block">' + tx(l.t) + '</b><a class="xs" href="#doctor-' + dd2.id + '">' + esc(tx(dd2.name)) + '</a></div><button type="button" class="btn sm" data-act="remind">' + ic('bell', 's') + L('ذكّرني', 'Remind me') + '</button></div>';
    }).join('') + '</div>', 'live');
    return heroCard + cont +
      sec(L('مقترحة لك', 'Recommended for you'), '<a class="linkbtn" href="#explore">' + L('عرض الكل', 'See all') + '</a>', '<div class="hscroll fixed">' + forYou.slice(0, 6).map(courseCard).join('') + '</div>', 'rec') +
      '<div class="cols">' + liveSec + sec(L('تصفّح حسب التخصص', 'Browse by field'), '', '<div class="disc-grid fixed">' + REF.disciplines.filter(function (x) { return x.id !== 'other'; }).map(function (x) { return '<button type="button" class="disc" data-act="go-disc" data-v="' + x.id + '"><span class="di ' + x.k + '">' + ic(x.icon) + '</span>' + tx(x.name) + '</button>'; }).join('') + '</div>', 'fields') + '</div>' +
      sec(L('أساتذة مميزون', 'Featured instructors'), '<a class="linkbtn" href="#explore">' + L('الكل', 'All') + '</a>', '<div class="hscroll fixed">' + DB.doctors.map(doctorCard).join('') + '</div>', 'docs');
  }
  function greeting() { var h = new Date().getHours(); return h < 12 ? L('صباح الخير', 'Good morning') : h < 18 ? L('نهارك سعيد', 'Good afternoon') : L('مساء الخير', 'Good evening'); }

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
    return '<div class="card glass stack search-card" data-key="search"><div class="fld big">' + ic('search') + '<input id="q" type="search" value="' + esc(S.q) + '" placeholder="' + L('ابحث عن كورس، مادة، أو أستاذ…', 'Search courses, subjects or instructors…') + '" enterkeyhint="search" autocomplete="off"></div>' +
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
      return dd({ id: ddId, icon: 'layers', label: L('الوحدة ' + (i + 1), 'Unit ' + (i + 1)), value: esc(tx(s.t)), badge: '<span class="xs muted num nowrap">' + s.l.length + ' ' + L('عناصر', 'items') + '</span>', panel: function () {
        return s.l.map(function (l) { var k = { video: 'video', file: 'file', quiz: 'quiz', text: 'text' }[l.k]; var open = en || l.p; return '<div class="lesson"><span class="ic-s">' + ic(open ? k : 'lock', 's') + '</span><span class="grow"><b>' + esc(tx(l.t)) + '</b><span class="lk xs">' + esc(l.d) + '</span></span>' + (l.p && !en ? '<span class="pill k-sky plain">' + L('معاينة مجانية', 'Free preview') + '</span>' : '') + (open ? '<button type="button" class="ibtn sm" data-act="play" aria-label="' + L('فتح', 'Open') + '">' + ic(k === 'video' ? 'play' : 'arrow', 'dir') + '</button>' : '') + '</div>'; }).join('');
      } });
    }).join('') + '</div>';
    var buy = '<aside class="stack sticky" data-key="buy-' + id + '"><div class="card glass stack buy">' +
      (en ? '<div class="ticket"><span class="xs muted">' + L('اشتراكك فعّال', 'Your subscription is active') + '</span><div class="code">' + esc(S.enroll[id].code) + '</div><div class="cut"></div><div class="row between"><span>' + L('متبقٍ', 'Remaining') + '</span><b class="num">' + n(daysLeft(id)) + ' ' + L('يوماً', 'days') + '</b></div></div><a class="gbtn lg full" href="#course-' + id + '" data-act="play">' + ic('play') + L('ابدأ التعلّم', 'Start learning') + '</a>'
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
      var c = course(id), e = S.enroll[id], p = e ? e.prog || 0 : 0;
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
      ((!S.langAuto || !S.themeAuto) ? '<button type="button" class="linkbtn small" data-act="auto">' + ic('refresh', 's') + L('العودة لإعدادات الجهاز', 'Follow my device again') + '</button>' : '') + '</section>' +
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
  function page() {
    var r = S.route.name;
    return r === 'home' ? home() : r === 'explore' ? explore() : r === 'course' ? coursePage(S.route.id) : r === 'doctor' ? doctorPage(S.route.id) :
      r === 'my' ? myCourses() : r === 'saved' ? savedPage() : r === 'notifications' ? notificationsPage() : r === 'account' ? accountPage() :
      r === 'settings' ? settingsPage() : r === 'terms' ? termsPage() : r === 'help' ? helpPage() : notFound();
  }
  function render(focusSel) {
    var h = document.documentElement;
    h.lang = S.lang; h.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; h.dataset.theme = S.theme;
    var meta = $('meta[name=theme-color]'); if (meta) meta.content = S.theme === 'dark' ? '#0C1928' : '#F4F7FA';
    document.title = tx(TITLES[S.route.name] || ['فارموسيا', 'Pharmosia']) + ' · Pharmosia';
    $('.skip').textContent = L('انتقل إلى المحتوى', 'Skip to content');
    var key = S.route.name + (S.route.id ? '-' + S.route.id : '');
    morph($('#app'), '<div class="shell fixed' + (S.drawer ? ' drawer-open' : '') + '"><aside class="side glass' + (S.mini ? ' mini' : '') + '" id="side" aria-label="' + L('القائمة', 'Menu') + '">' + menuBody() + '</aside>' +
      '<button type="button" class="scrim" data-act="drawer" aria-label="' + L('إغلاق القائمة', 'Close menu') + '" tabindex="-1"></button>' +
      '<div class="main">' + topBar() + '<div id="notice">' + notice() + '</div><main id="view" class="view" data-key="' + key + '" tabindex="-1">' + page() + '</main></div>' + dock() + '</div>');
    placeIndicators(); placeLater();
    if (focusSel) { var el = $(focusSel); if (el) el.focus({ preventScroll: true }); }
  }
  function parse() {
    var h = (location.hash || '#home').slice(1), m = h.match(/^(course|doctor)-(\w+)$/);
    return m ? { name: m[1], id: m[2] } : { name: h || 'home', id: null };
  }
  function go() {
    var r = parse(), changed = !S.prevRoute || r.name !== S.prevRoute.name || r.id !== S.prevRoute.id;
    if (r.name === 'doctor' && changed) S.dtab = 'about';
    if (r.name === 'my' && changed && S.prevRoute && S.prevRoute.name !== 'saved') S.mytab = 'active';
    S.route = r; S.open = null; S.drawer = false; S.codeErr = '';
    render();
    if (changed) { window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'instant' }); var v = $('#view'); if (v && S.prevRoute) v.focus({ preventScroll: true }); }
    S.prevRoute = r;
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var a0 = e.target.closest('a[href^="#"]'); if (a0) { haptic(); if (S.drawer) S.drawer = false; return; }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act, v = b.dataset.v;
    switch (a) {
      case 'drawer': S.drawer = !S.drawer; haptic(); render(S.drawer ? '#side .nav[aria-current=page], #side a' : null); break;
      case 'mini': S.mini = !S.mini; rawSet('mini', S.mini ? '1' : '0'); haptic(); render(); break;
      case 'lang': if (v !== S.lang || S.langAuto) { haptic(); S.langAuto = false; rawSet('lang', v); vt('lang', 0, 0, function () { S.lang = v; render(); }); } break;
      case 'theme': if (v !== S.theme || S.themeAuto) { haptic(); S.themeAuto = false; rawSet('theme', v); var r = b.getBoundingClientRect(); vt('theme', r.left + r.width / 2, r.top + r.height / 2, function () { S.theme = v; render(); }); } break;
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
      case 'save': var i = S.saved.indexOf(v); if (i >= 0) S.saved.splice(i, 1); else S.saved.push(v); lset('saved', S.saved); haptic(i >= 0 ? null : 'ok'); render(); break;
      case 'dtab': S.dtab = v; haptic(); render(); var t = $('.tabs-seg'); if (t && t.getBoundingClientRect().top < 0) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'mytab': S.mytab = v; haptic(); render(); break;
      case 'ntab': S.ntab = v; haptic(); render(); break;
      case 'readall': S.read = DB.notifications.map(function (x, k) { return k; }); lset('read', S.read); haptic('ok'); render(); break;
      case 'readone': if (S.read.indexOf(+v) < 0) { S.read.push(+v); lset('read', S.read); } haptic(); render(); break;
      case 'redeem': redeem(v); break;
      case 'free': S.enroll[v] = { code: 'FREE', since: Date.now(), ends: Date.now() + course(v).access * 864e5, prog: 0 }; lset('enroll', S.enroll); haptic('ok'); say('k-green', 'gift', L('تم التسجيل في الكورس المجاني.', 'You’re enrolled in this free course.')); render(); break;
      case 'contact': var d = doctor(v); haptic(); say('k-sky', d.channel.type === 'telegram' ? 'tg' : 'wa', L('معاينة: في النسخة الحية يفتح هذا الزر محادثة ', 'Preview: in the live app this opens a chat with ') + '<b class="ltr">' + esc(d.channel.handle) + '</b>' + L(' مع رسالة جاهزة تتضمن اسم الكورس واسم المستخدم.', ' with a ready message including the course and your username.'), 8000); break;
      case 'play': e.preventDefault(); haptic(); say('k-gold', 'play', L('مشغّل الدروس هو جزء من مرحلة قادمة.', 'The lesson player is part of a later stage.')); break;
      case 'remind': haptic('ok'); b.classList.add('on'); say('k-green', 'bell', L('سنذكّرك قبل بدء الدرس بـ ١٥ دقيقة.', 'We’ll remind you 15 minutes before it starts.')); break;
      case 'share': haptic(); if (navigator.share) navigator.share({ title: document.title, url: location.href }).catch(function () { /* cancelled */ }); else say('k-sky', 'link', L('انسخ الرابط من شريط العنوان لمشاركته.', 'Copy the link from the address bar to share.')); break;
      case 'edit-save': Object.keys(S.edit).forEach(function (k) { if (S.edit[k] !== null) user[k] = S.edit[k]; }); if (S.edit.uni === null) user.uni = user.uni; S.edit = {}; lset('user', user); haptic('ok'); say('k-green', 'checkc', L('تم حفظ التغييرات.', 'Changes saved.')); render(); break;
      case 'edit-cancel': S.edit = {}; haptic(); render(); break;
      case 'photo-reset': user.photo = null; lset('user', user); haptic(); render(); break;
      case 'notify': case 'soon': haptic(); say('k-sky', 'info', L('هذه الميزة تُفعَّل مع النسخة الحية.', 'This turns on with the live app.')); break;
      case 'report': haptic('ok'); say('k-green', 'send', L('وصل بلاغك (معاينة). سيرد الدعم عبر الإشعارات.', 'Report received (preview). Support will reply via notifications.')); break;
      case 'logout': haptic(); try { localStorage.removeItem('ph.user'); } catch (x) { /* */ } location.href = 'auth.html'; break;
      case 'delete': haptic('err'); ['user', 'enroll', 'saved', 'read', 'prefs'].forEach(function (k) { try { localStorage.removeItem('ph.' + k); } catch (x) { /* */ } }); location.href = 'auth.html#signup'; break;
      case 'unnotice': S.notice = null; $('#notice').innerHTML = ''; break;
      case 'back': haptic(); if (history.length > 1 && S.prevRoute) history.back(); else location.hash = '#home'; break;
    }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'q') { S.q = t.value; clearTimeout(t._q); t._q = setTimeout(function () { render(); }, 160); }
    else if (t.id === 'code-in') { var c = normCode(t.value); if (t.value.length && c !== t.value) { t.value = c; } S.code = c === 'PHC-' && !t.value ? '' : c; S.codeFor = t.dataset.for; if (S.codeErr) { S.codeErr = ''; render(); } }
    else if (t.dataset.edit) { S.edit[t.dataset.edit] = t.value; var sb = $('.savebar'); if (sb && !sb.classList.contains('on')) render(); }
  });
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
    if (e.key === 'Escape') { if (S.drawer) { S.drawer = false; render('[data-act=drawer]'); } else if (S.open) { S.open = null; render(); } }
    if (e.key === 'Enter' && e.target.id === 'code-in') { e.preventDefault(); redeem(e.target.dataset.for); }
  });
  /* drawer gestures: swipe from the right edge to open, swipe back to close (layout is fixed RTL) */
  var tsx = null;
  document.addEventListener('touchstart', function (e) { var x = e.touches[0].clientX; tsx = (S.drawer || x > innerWidth - 24) && innerWidth < 980 ? { x: x, y: e.touches[0].clientY } : null; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!tsx) return; var dx = e.changedTouches[0].clientX - tsx.x, dy = e.changedTouches[0].clientY - tsx.y; tsx = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (!S.drawer && dx < 0) { S.drawer = true; haptic(); render(); } else if (S.drawer && dx > 0) { S.drawer = false; haptic(); render(); }
  }, { passive: true });

  if (mqDark && mqDark.addEventListener) mqDark.addEventListener('change', function () { if (S.themeAuto) { S.theme = deviceTheme(); render(); } });
  window.addEventListener('languagechange', function () { if (S.langAuto) { S.lang = deviceLang(); render(); } });
  window.addEventListener('hashchange', go);
  if (!location.hash) history.replaceState(null, '', '#home');
  go();
})();

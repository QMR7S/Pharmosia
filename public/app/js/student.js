/* Pharmosia — Stage 2: the student app.
   Preview build: sample data only (js/data.js); enrolments, saved courses,
   photo and settings live in this browser. Real data comes from the Workers
   API later. Owner rules: lists open as inline drop-downs (no pop-ups); the
   page layout stays right-to-left in both languages; language and theme
   follow the device until changed. */
'use strict';
window.PH_BOOT = function () {
  var DB = window.DB, REF = window.REF, LEARN = window.LEARN, ic = window.ic;
  var LV = window.PH_LIVE;
  if (window.PH_INBOX && !(LV && LV.ready)) PH_INBOX.injectStudio(DB);   // published studio courses join the catalogue (preview only)
  var AVATAR = 'assets/avatar-default.svg';

  /* ---------- storage ---------- */
  function lget(k, d) { try { var v = localStorage.getItem('ph.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem('ph.' + k, JSON.stringify(v)); } catch (e) { /* unavailable */ } if (k === 'user' && v && v.live && window.PH_API) window.PH_API.saveProfile(v); if (user && user.live && window.PH_API && PH_API.queuePref && ['prefs', 'goal', 'autoNext', 'quiet', 'exams'].indexOf(k) >= 0) PH_API.queuePref(k, v); }
  function rawGet(k) { try { return localStorage.getItem('ph.' + k); } catch (e) { return null; } }
  function rawSet(k, v) { try { localStorage.setItem('ph.' + k, v); } catch (e) { /* unavailable */ } if (user.live && window.PH_API && PH_API.queuePref && ['lang', 'theme', 'fs', 'nums', 'palette', 'fa', 'fe'].indexOf(k) >= 0) PH_API.queuePref(k, v); }
  function lookSet(k, v) { if (v) rawSet(k, v); else { try { localStorage.removeItem('ph.' + k); } catch (e) { /* */ } if (user.live && window.PH_API && PH_API.queuePref) PH_API.queuePref(k, null); } }
  var mqDark = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function deviceLang() { var l = (navigator.languages && navigator.languages[0]) || navigator.language || 'ar'; return /^(ar|ku|ckb|fa)/i.test(l) ? 'ar' : (/^en/i.test(l) ? 'en' : 'ar'); }
  function deviceTheme() { return mqDark && mqDark.matches ? 'dark' : 'light'; }

  var user = lget('user', null);
  if (!user) { location.replace('auth.html#signup'); return; }   // no session → sign-up first
  if (!user.live && window.PH_INBOX && PH_INBOX.isOwner(user.contact)) user.role = 'owner';
  var QB = user.live && window.PH_QB ? window.PH_QB : null;   // live question bank (server data, no localStorage)
  var RK = user.role === 'doctor' || user.role === 'owner' ? 'read.' + user.role : 'read';
  var welcome = false; try { welcome = sessionStorage.getItem('ph.welcome') === '1'; sessionStorage.removeItem('ph.welcome'); } catch (e) { /* none */ }

  var S0chat = lget('chat', []).map(function (m) { if (m.who === 'me') m.who = 'mine'; return m; });
  var S = {
    lang: rawGet('lang') || deviceLang(), langAuto: !rawGet('lang'),
    theme: rawGet('theme') || deviceTheme(), themeAuto: !rawGet('theme'), palette: rawGet('palette') || '', style: rawGet('style') === 'simple' ? 'simple' : '', fa: rawGet('fa') || '', fe: rawGet('fe') || '', fold: lget('fold', {}),
    route: { name: 'home', id: null }, prevRoute: null,
    enroll: LV && LV.ready ? LV.state.enroll : lget('enroll', {}), saved: LV && LV.ready ? LV.state.saved : lget('saved', []), read: lget(RK, []),
    prefs: lget('prefs', { newCourses: true, live: true, expiry: true, offers: !!user.news, showName: true, visible: true }),
    q: '', disc: user.role === 'student' && user.disc ? user.disc : 'all', stage: null, price: null, sort: '0', etab: 'courses', eview: rawGet('eview') || (innerWidth < 640 ? 'list' : 'grid'),
    open: null, drawer: false, mini: rawGet('mini') === '1', dtab: 'about', mytab: 'active', ntab: 'all',
    code: '', codeErr: '', codeFor: null, notice: null, allFields: false, setupHide: lget('setupHide', false), goalSet: lget('goalSet', false) || rawGet('goal') !== null, edit: {},
    log: lget('log', {}), qb: QB ? QB.blank() : lget('qb', { ans: 0, cor: 0, topics: {}, sets: {} }), goal: lget('goal', 240), fs: rawGet('fs') || 'm',
    qtype: 'general', qdisc: user.disc || 'all', prac: null, chat: S0chat, recent: lget('recent', []), sug: false,
    compact: false, dockAway: false, dir: '', ptab: 'notes', lq: {}, autoNext: lget('autoNext', true), dlm: null, fopen: null, ltab: null, dl: lget('dl', {}), dpage: {}, dzoom: 100, plMenu: null, qak: 'q', plu: null, req: lget('req', {}), fails: lget('fails', { n: 0, until: 0 }), devices: lget('devices', [{ id: 'd2', name: 'iPhone', place: ['بغداد', 'Baghdad'], when: ['أمس', 'Yesterday'] }]), nums: rawGet('nums') || 'en', exams: lget('exams', []), remind: lget('remind', []), groups: lget('groups', {}), quiet: lget('quiet', { on: false, from: 22, to: 7 }), pos: lget('pos', {}), notes: lget('notes', {}), qa: lget('qa', {}), aimode: 'explain', aiState: null, aiUse: lget('aiUse', null)
  };
  function L(a, e) { return S.lang === 'ar' ? a : e; }
  function tx(p) { return p ? (S.lang === 'ar' ? p[0] : p[1]) : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function n(v) { return S.lang === 'ar' && S.nums !== 'en' ? Number(v).toLocaleString('ar-IQ') : Number(v).toLocaleString('en-US'); }
  function iqd(v) { return v === 0 ? L('مجاني', 'Free') : '<span class="num">' + n(v) + '</span> <small>' + L('د.ع', 'IQD') + '</small>'; }
  function course(id) { return normCurr(DB.courses.find(function (c) { return c.id === id; })); }
  function doctor(id) { return DB.doctors.find(function (d) { return d.id === id; }); }
  function disc(id) { return REF.disciplines.find(function (d) { return d.id === id; }); }
  function uniName(id) { if (id === 'pending') return user.uniPending ? user.uniPending.name : ''; var u = REF.universities.find(function (x) { return x.id === id; }); return u ? tx(u.name) : ''; }
  function w5(p) { return 'w' + Math.max(0, Math.min(100, Math.round(p / 5) * 5)); }
  function firstName() { var nm = (user.name || '').replace(/^(د\.|م\.)\s*/, ''); return nm.split(/\s+/)[0] || L('صديقنا', 'there'); }

  /* ---------- feedback ---------- */
  var hapAt = 0;
  function haptic(kind) { if (!navigator.vibrate || S.prefs.haptics === false) return; var t = Date.now(); if (t - hapAt < (kind ? 120 : 70)) return; hapAt = t; try { navigator.vibrate(kind === 'err' ? [22, 60, 22] : kind === 'ok' ? [12, 50, 16] : 8); } catch (e) { /* not allowed */ } }
  /* no tap ripple: the pressed state comes from CSS (:active) only, so feedback is always exactly under the finger */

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
  /* theme / language / style / text size: one cross-fade; every CSS transition is frozen during the swap so nothing tears */
  var vtBusy = false;
  function vt(kind, x, y, fn) {
    var h = document.documentElement;
    function settle() { requestAnimationFrame(function () { requestAnimationFrame(function () { delete h.dataset.vt; vtBusy = false; }); }); }
    if (vtBusy || !document.startViewTransition || reduced) { h.dataset.vt = kind; fn(); settle(); return; }
    vtBusy = true; h.dataset.vt = kind;
    try { var t = document.startViewTransition(fn); t.finished.then(settle, settle); } catch (e) { fn(); settle(); }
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
  function docAv(d, size) { return '<span class="av ' + (d.g || '') + ' ' + (size || '') + '" aria-hidden="true">' + (d.photo ? '<img src="' + esc(d.photo) + '" alt="" loading="lazy">' : esc(d.initials)) + '</span>'; }
  function stars(r, c) { if (!r) return '<span class="stars new">' + ic('sparkle') + '<span>' + L('جديد', 'New') + '</span></span>'; return '<span class="stars">' + ic('star') + '<span class="num">' + r.toFixed(1) + '</span>' + (c != null ? '<span class="muted">(' + n(c) + ')</span>' : '') + '</span>'; }
  function pill(k, icon, t) { return '<span class="pill ' + k + '"><i>' + ic(icon) + '</i>' + t + '</span>'; }
  function backBtn() { return '<button type="button" class="ibtn" data-act="back" aria-label="' + L('رجوع', 'Back') + '">' + ic('back', 'dir') + '</button>'; }
  function isEnrolled(id) { var e = S.enroll[id]; return e && e.ends > Date.now(); }
  function lessonsOf(c) { var out = []; c.curr.forEach(function (s, i) { s.l.forEach(function (l, j) { out.push({ key: i + '-' + j, s: s, l: l }); }); }); return out; }
  function progOf(id) { var e = S.enroll[id], c = course(id); if (!e || !c) return 0; if (e.live && !c.detail) return e.total ? Math.round(e.completed / e.total * 100) : 0; var t = lessonsOf(c).length; return t ? Math.round(((e.done || []).length / t) * 100) : 0; }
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
    return '<article class="cc glass lift" data-key="cc-' + c.id + '"><a class="cc-cover cover ' + c.cover + (c.img ? ' has-img' : '') + '" href="#course-' + c.id + '" aria-label="' + esc(tx(c.t)) + '">' + (c.img ? '<img class="c-img" src="' + esc(c.img) + '" alt="" loading="lazy">' : '') + '<span class="cc-disc">' + tx(disc(c.disc).name) + '</span><span class="play">' + ic('play') + '</span></a>' +
      '<span class="bm"><button type="button" class="ibtn sm' + (saved ? ' on' : '') + '" data-act="save" data-v="' + c.id + '" aria-pressed="' + saved + '" aria-label="' + L('حفظ', 'Save') + '">' + ic('bookmark') + '</button></span>' +
      '<div class="row wrap">' + badge(c) + (en ? pill('k-green', 'check', L('مشترك', 'Enrolled')) : '') + '</div>' +
      '<a class="cc-t" href="#course-' + c.id + '"><h3>' + esc(tx(c.t)) + '</h3></a>' +
      '<a class="doc" href="#doctor-' + d.id + '">' + docAv(d, 's32') + '<span>' + esc(tx(d.name)) + '</span><span class="verified">' + ic('check') + '</span></a>' +
      '<div class="meta">' + stars(c.rating, c.rc) + '<span class="dot-sep"></span><span>' + n(c.lessons) + ' ' + L('درس', 'lessons') + '</span><span class="dot-sep"></span><span>' + (c.noStage ? esc(tx(c.discName)) : tx(REF.stages[c.stage])) + '</span></div>' +
      '<div class="cc-foot"><span class="price">' + iqd(c.price) + '</span><a class="btn sm" href="#course-' + c.id + '">' + L('التفاصيل', 'Details') + ic('arrow', 'dir s') + '</a></div></article>';
  }
  function doctorCard(d) {
    return '<a class="dc glass lift" href="#doctor-' + d.id + '" data-key="dc-' + d.id + '"><span class="av-wrap">' + docAv(d, 's72 ring') + '<span class="verified">' + ic('check') + '</span></span><h3>' + esc(tx(d.name)) + '</h3><span class="spec">' + esc(tx(d.title)) + '</span>' +
      '<span class="xs muted">' + esc(uniName(d.uni)) + '</span><div class="row">' + stars(d.rating, d.reviews) + '</div><span class="tag">' + ic(d.channel.type === 'telegram' ? 'tg' : 'wa', 's') + (d.channel.type === 'telegram' ? L('تيليجرام', 'Telegram') : L('واتساب', 'WhatsApp')) + '</span></a>';
  }
  /* notices are modern toasts (js/toast.js); notice() stays for older callers and renders nothing */
  function notice() { return ''; }
  function say(k, icon, html, ms, tag) { S.notice = null; if (window.PH_TOAST) PH_TOAST.say(k, icon, digits(String(html)), ms, tag); }

  /* ---------- activation code ---------- */
  var CODE_RX = /^PHC-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
  function normCode(v) { var c = String(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.indexOf('PHC') === 0) c = c.slice(3); c = c.slice(0, 8); return 'PHC-' + c.slice(0, 4) + (c.length > 4 ? '-' + c.slice(4) : ''); }
  function codeBox(forId) {
    var c = forId ? course(forId) : null;
    return '<div class="codebox" data-key="code-' + (forId || 'any') + '"><label class="lab" for="code-in">' + L('كود التفعيل', 'Activation code') + '</label>' +
      '<div class="row fixed codeflow"><div class="fld codein grow' + (S.codeErr && S.codeFor === (forId || '') ? ' bad' : '') + '">' + ic('key') + '<input id="code-in" data-for="' + (forId || '') + '" value="' + esc(S.codeFor === (forId || '') ? S.code : '') + '" placeholder="' + (user.live ? L('الصق الكود هنا', 'Paste the code here') : 'PHC-XXXX-XXXX') + '" autocomplete="one-time-code" autocapitalize="' + (user.live ? 'off' : 'characters') + '" spellcheck="false" maxlength="' + (user.live ? 64 : 13) + '" enterkeyhint="done" dir="ltr"></div>' +
      (navigator.clipboard && navigator.clipboard.readText ? '<button type="button" class="btn paste" data-act="paste" data-v="' + (forId || '') + '" aria-label="' + L('لصق الكود', 'Paste code') + '">' + ic('copy', 's') + '<span class="hide-xs">' + L('لصق', 'Paste') + '</span></button>' : '') +
      '<button type="button" class="gbtn" data-act="redeem" data-v="' + (forId || '') + '"' + (S.busyCode ? ' aria-busy="true" disabled' : '') + '>' + L('تفعيل', 'Activate') + '</button></div>' +
      (S.codeErr && S.codeFor === (forId || '') ? '<p class="err" role="alert">' + ic('warn') + esc(S.codeErr) + '</p>' : '<p class="code-ok" id="code-ok-' + (forId || 'any') + '"' + (codeOk(forId) ? '' : ' hidden') + '>' + ic('checkc', 's') + L('صيغة الكود صحيحة — اضغط تفعيل', 'Code format looks right — tap Activate') + '</p>') +
      '<p class="hint">' + (c ? L('يصلك الكود من ' + esc(tx(doctor(c.doc).name)) + ' بعد إتمام الاشتراك معه.', 'You get the code from ' + esc(tx(doctor(c.doc).name)) + ' once you subscribe with them.') : L('الكود يحدد الكورس تلقائياً ويرتبط بحسابك فقط.', 'The code identifies the course and is tied to your account only.')) + '</p></div>';
  }
  function codeOk(forId) { var v = S.codeFor === (forId || '') ? S.code : ''; return user.live && LV ? LV.isToken(v) : CODE_RX.test(v); }
  function redeem(forId) {
    var v = S.codeFor === (forId || '') ? S.code : '';
    S.codeFor = forId || '';
    if (user.live && LV && LV.ready) {
      if (!LV.isToken(v)) { S.codeErr = L('الصق الكود كما وصلك من الأستاذ تماماً (٤٣ حرفاً ورقماً).', 'Paste the code exactly as the instructor sent it (43 characters).'); haptic('err'); render('#code-in'); return; }
      S.busyCode = true; render();
      LV.redeem(v).then(function (r) {
        S.busyCode = false;
        if (!r.ok) { S.codeErr = LV.codeError(r, S.lang); haptic('err'); say('k-red', 'key', '<b>' + L('تعذّر التفعيل.', 'Couldn’t activate.') + '</b> ' + esc(S.codeErr)); render('#code-in'); return; }
        S.code = ''; S.codeErr = ''; haptic('ok');
        if (r.data && r.data.kind === 'instructor') { say('k-green', 'key', L('فُعّل ترخيص الأستاذ. أعد تحميل الصفحة لفتح الاستوديو.', 'Instructor licence activated. Reload to open the studio.'), 8000); render(); return; }
        return LV.load(DB).then(function () { S.enroll = LV.state.enroll; S.saved = LV.state.saved; say('k-green', 'checkc', '<b>' + (r.data && r.data.status === 'renewed' ? L('تم التجديد!', 'Renewed!') : L('تم التفعيل!', 'Activated!')) + '</b> ' + L('الكورس الآن في «كورساتي».', 'The course is now in My courses.'), 7000); location.hash = '#my'; render(); });
      });
      return;
    }
    if (S.fails.until > Date.now()) { S.codeErr = L('محاولات كثيرة. انتظر ' + n(Math.ceil((S.fails.until - Date.now()) / 60000)) + ' دقيقة ثم أعد المحاولة.', 'Too many attempts. Wait ' + Math.ceil((S.fails.until - Date.now()) / 60000) + ' min and try again.'); haptic('err'); render('#code-in'); return; }
    if (!CODE_RX.test(v)) { S.fails.n++; if (S.fails.n >= 5) { S.fails = { n: 0, until: Date.now() + 10 * 60000 }; } lset('fails', S.fails); S.codeErr = L('صيغة الكود غير صحيحة. مثال: PHC-7KQ2-M9XA', 'Invalid format. Example: PHC-7KQ2-M9XA') + (S.fails.n >= 3 ? ' · ' + L('تبقّت ' + n(5 - S.fails.n) + ' محاولات', (5 - S.fails.n) + ' tries left') : ''); haptic('err'); render('#code-in'); return; }
    var shared = window.PH_INBOX ? PH_INBOX.findCode(v) : null, target = forId ? course(forId) : null;
    if (shared || (target && target.studio)) {
      var bad = !shared ? L('هذا الكود غير صحيح. تأكد منه مع الأستاذ.', 'This code isn’t valid. Check it with the instructor.') : shared.revoked ? L('هذا الكود موقوف من الأستاذ.', 'The instructor revoked this code.') : shared.used && shared.usedBy !== user.name ? L('هذا الكود مستخدم من حساب آخر.', 'This code was used by another account.') : forId && shared.cid !== forId ? L('هذا الكود لكورس آخر.', 'This code is for another course.') : !course(shared.cid) ? L('الكورس غير متاح حالياً.', 'This course isn’t available right now.') : '';
      if (bad) { S.fails.n++; if (S.fails.n >= 5) { S.fails = { n: 0, until: Date.now() + 10 * 60000 }; } lset('fails', S.fails); S.codeErr = bad; haptic('err'); say('k-red', 'key', '<b>' + L('تعذّر التفعيل.', 'Couldn’t activate.') + '</b> ' + esc(bad)); render('#code-in'); return; }
      PH_INBOX.updCode(shared.code, { used: true, usedBy: user.name, usedAt: Date.now() }); if (shared.rid) PH_INBOX.sev(shared.rid, 'redeemed');
      forId = shared.cid;
    }
    var id = forId || (DB.courses.find(function (c) { return !isEnrolled(c.id) && c.price > 0 && !c.studio; }) || DB.courses[0]).id, c = course(id);
    S.enroll[id] = { code: v, since: Date.now(), ends: Date.now() + c.access * 864e5, done: [] }; lset('enroll', S.enroll);
    S.code = ''; S.codeErr = ''; S.fails = { n: 0, until: 0 }; lset('fails', S.fails); if (S.req[id]) { delete S.req[id]; lset('req', S.req); } haptic('ok');
    say('k-green', 'checkc', '<b>' + L('تم التفعيل!', 'Activated!') + '</b> ' + esc(tx(c.t)) + ' — ' + L('متاح لمدة ' + n(c.access) + ' يوماً.', 'available for ' + c.access + ' days.') + (c.studio ? '' : ' ' + L('(معاينة: يُقبل أي كود بالصيغة الصحيحة للكورسات التوضيحية)', '(Preview: any well-formed code works for sample courses)')), 8000);
    render();
  }

  /* ---------- shell ---------- */
  var NAV = [
    ['home', 'home', ['الرئيسية', 'Home']], ['explore', 'compass', ['استكشف', 'Explore']], ['assistant', 'sparkle', ['المساعد', 'Assistant']],
    ['my', 'book', ['كورساتي', 'Courses']], ['progress', 'chart', ['تقدّمي', 'Progress']]
  ];
  function unread() { return DB.notifications.filter(function (x, i) { return x.unread && S.read.indexOf(i) < 0; }).length; }
  /* the general question banks are on the way: listed, but marked "soon" */
  var SOON = [['quiz', ['بنك الأسئلة العامة', 'General question bank']], ['stethoscope', ['الكيسات', 'Clinical cases']], ['cert', ['الأسئلة الوزارية', 'Ministerial questions']]];
  function soonNav() { return SOON.map(function (x) { return '<a class="nav soon" href="#qbank" aria-disabled="true"><span class="nav-ic k-slate">' + ic(x[0]) + '</span><span class="lbl">' + tx(x[1]) + '</span><span class="soon-pill">' + L('قريباً', 'Soon') + '</span></a>'; }).join(''); }
  function qbNav() {
    return [['general', 'quiz', ['بنك الأسئلة العامة', 'General question bank']], ['cases', 'stethoscope', ['الكيسات', 'Clinical cases']], ['ministerial', 'cert', ['الأسئلة الوزارية', 'Ministerial questions']]].map(function (x) {
      var on = (S.route.name === 'qbank' || S.route.name === 'practice' || S.route.name === 'exam') && S.qtype === x[0];
      return '<a class="nav" href="#qbank" data-act="qbtype" data-v="' + x[0] + '"' + (on ? ' aria-current="page"' : '') + '><span class="nav-ic">' + ic(x[1]) + '</span><span class="lbl">' + tx(x[2]) + '</span></a>';
    }).join('');
  }
  function navItem(id, icon, label, count, k) {
    var r = S.route.name, on = r === id || (id === 'explore' && (r === 'course' || r === 'doctor')) || (id === 'qbank' && r === 'practice');
    return '<a class="nav" href="#' + id + '"' + (on ? ' aria-current="page"' : '') + '><span class="nav-ic' + (k ? ' ' + k : '') + '">' + ic(icon) + '</span><span class="lbl">' + tx(label) + '</span>' + (count ? '<span class="cnt hot num">' + count + '</span>' : '') + '</a>';
  }
  function grp(id, label, html) { var shut = S.groups[id]; return '<button type="button" class="side-sec gbtn-sec" data-act="grp" data-v="' + id + '" aria-expanded="' + !shut + '"><span class="grow">' + label + '</span>' + ic('chev', 's') + '</button><div class="side-grp' + (shut ? ' shut' : '') + '"><div class="side-grp-in">' + html + '</div></div>'; }
  function menuBody() {
    if (EXT) return EXT.menu();
    var myCount = Object.keys(S.enroll).filter(isEnrolled).length;
    return sideTop() +
      '<a class="me glass" href="#account">' + avatarImg('s40') + '<span class="me-t"><b>' + esc(user.name) + '</b><span>' + esc(tx(disc(user.disc) && disc(user.disc).name)) + ' · ' + esc(uniName(user.uni)) + '</span></span><span class="me-go">' + L('حسابي', 'Account') + ic('chev', 'dir-chev s') + '</span></a>' +
      grp('learn', L('التعلّم', 'Learning'), navItem('home', 'home', NAV[0][2]) + navItem('explore', 'compass', NAV[1][2]) + navItem('my', 'book', ['كورساتي', 'My courses'], myCount) + navItem('saved', 'bookmark', ['المحفوظات', 'Saved'], S.saved.length) + (window.PH_OFFLINE && window.caches ? navItem('downloads', 'download', ['تنزيلاتي', 'My downloads'], PH_OFFLINE.list().length) : '')) +
      grp('smart', L('الدراسة الذكية', 'Smart study'), navItem('assistant', 'sparkle', ['المساعد الذكي', 'AI assistant'], 0, 'k-violet') + (QB ? qbNav() : soonNav()) + navItem('progress', 'chart', ['تقدّمي وتحليلاتي', 'My progress'], 0, 'k-mint')) +
      menuTail();
  }
  function sideTop() {
    return '<div class="side-top"><a class="brand" href="#home" aria-label="Pharmosia — ' + L('الرئيسية', 'Home') + '"><span class="logo" aria-hidden="true"></span><span class="brand-t"><b>Pharmosia</b><b>فارموسيا</b></span></a>' +
      '<button type="button" class="ibtn sm hide-m" data-act="mini" aria-label="' + L('طي القائمة', 'Collapse menu') + '">' + ic('sidebar') + '</button><button type="button" class="ibtn sm show-m" data-act="drawer" aria-label="' + L('إغلاق القائمة', 'Close menu') + '">' + ic('x') + '</button></div>' + sidePv();
  }
  var LOOKS = [['light', 'فاتح', 'Light'], ['dark', 'داكن', 'Dark'], ['black', 'أسود', 'Black'], ['indigo', 'نيلي', 'Indigo'], ['sand', 'رملي', 'Sand']];
  function sideLooks() {
    var look = S.themeAuto ? 'auto' : (S.palette || S.theme), cur = LOOKS.find(function (o) { return o[0] === look; });
    return '<div class="side-look" data-key="side-look"><div class="sk-h"><b>' + L('المظهر', 'Appearance') + '</b><span>' + (cur ? L(cur[1], cur[2]) : L('تلقائي', 'Auto')) + '</span></div>' +
      '<div class="sk-row fixed"><div class="sk-mode" role="group" aria-label="' + L('نمط التصميم', 'Design style') + '"><button type="button" data-act="style" data-v="" aria-pressed="' + (S.style !== 'simple') + '">' + ic('sparkle', 's') + L('متقدم', 'Advanced') + '</button><button type="button" data-act="style" data-v="simple" aria-pressed="' + (S.style === 'simple') + '">' + ic('grid', 's') + L('عادي', 'Simple') + '</button></div>' +
      '<div class="sk-lang" role="group" aria-label="' + L('اللغة', 'Language') + '"><button type="button" data-act="lang" data-v="ar" lang="ar" aria-pressed="' + (S.lang === 'ar') + '">عربي</button><button type="button" data-act="lang" data-v="en" lang="en" aria-pressed="' + (S.lang === 'en') + '">EN</button></div></div>' +
      '<div class="side-looks fixed" role="group" aria-label="' + L('الثيم', 'Theme') + '">' + LOOKS.map(function (o) { return '<button type="button" class="sl sl-' + o[0] + '" data-act="look" data-v="' + o[0] + '" aria-pressed="' + (look === o[0]) + '" aria-label="' + L(o[1], o[2]) + '" title="' + L(o[1], o[2]) + '"><i aria-hidden="true"></i><span>' + L(o[1], o[2]) + '</span></button>'; }).join('') + '</div></div>';
  }
  function menuTail() {
    return grp('acct', L('الحساب', 'Account'), navItem('notifications', 'bell', ['الإشعارات', 'Notifications'], unread()) + navItem('account', 'user', ['حسابي', 'My account']) + navItem('settings', 'settings', ['الإعدادات', 'Settings'])) +
      grp('help', L('الدعم', 'Support'), navItem('terms', 'review', ['الشروط والتعليمات', 'Terms & instructions']) + navItem('help', 'help', ['المساعدة والأسئلة', 'Help & FAQ'])) +
      sideLooks() +
      '<button type="button" class="nav danger" data-act="logout"><span class="nav-ic">' + ic('logout') + '</span><span class="lbl">' + L('تسجيل الخروج', 'Sign out') + '</span></button>';
  }
  function prefSw(act, cur, list, auto) {
    return '<div class="pref-sw glass fixed" role="group"><span class="seg-ind" aria-hidden="true"></span>' + list.map(function (o) { return '<button type="button" data-act="' + act + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '"' + (o[2] ? ' lang="' + o[2] + '"' : '') + (act === 'theme' ? ' aria-label="' + (o[0] === 'dark' ? L('المظهر الداكن', 'Dark theme') : L('المظهر الفاتح', 'Light theme')) + '"' : '') + '>' + o[1] + '</button>'; }).join('') + (auto ? '<span class="auto">' + L('تلقائي', 'Auto') + '</span>' : '') + '</div>';
  }
  var TITLES = { home: ['الرئيسية', 'Home'], explore: ['استكشف', 'Explore'], my: ['كورساتي', 'My courses'], saved: ['المحفوظات', 'Saved'], downloads: ['تنزيلاتي', 'My downloads'], notifications: ['الإشعارات', 'Notifications'], account: ['حسابي', 'My account'], settings: ['الإعدادات', 'Settings'], terms: ['الشروط والتعليمات', 'Terms & instructions'], help: ['المساعدة والأسئلة', 'Help & FAQ'], progress: ['تقدّمي', 'My progress'], qbank: ['بنك الأسئلة', 'Question bank'], assistant: ['المساعد الذكي', 'AI assistant'], practice: ['تدريب', 'Practice'], exam: ['امتحان', 'Exam'], lesson: ['الدرس', 'Lesson'], course: ['الكورس', 'Course'], doctor: ['ملف الأستاذ', 'Instructor'] };
  var SUBS = { downloads: ['ملفات المحاضرات المحفوظة للقراءة دون إنترنت', 'Lecture files saved for reading offline'], explore: ['كورسات وأساتذة في كل التخصصات', 'Courses and instructors across every field'], my: ['اشتراكاتك وتفعيل الأكواد', 'Your subscriptions and activation codes'], saved: ['كورسات حفظتها لوقت لاحق', 'Courses you saved for later'], notifications: ['آخر التحديثات من كورساتك وأساتذتك', 'Latest from your courses and instructors'], account: ['معلوماتك الشخصية والدراسية', 'Your personal and study details'], settings: ['اللغة والمظهر والإشعارات والخصوصية', 'Language, appearance, notifications and privacy'], terms: ['كل ما تحتاج معرفته قبل الاشتراك وبعده', 'Everything to know before and after subscribing'], help: ['إجابات سريعة وبلاغات', 'Quick answers and reports'], progress: ['تحليلات تتحدّث مع كل درس وسؤال', 'Analytics that update with every lesson and question'], qbank: ['أسئلة عامة، بأسلوب الوزاري، وحالات سريرية', 'General, ministerial-style and clinical cases'] };
  function pageHead(r) {
    var t = TITLES[r], sub = SUBS[r]; if (!t) return '';
    var act = r === 'my' ? '<a class="btn sm" href="#explore">' + ic('compass', 's') + L('تصفّح', 'Browse') + '</a>' : '';
    return '<header class="page-h fixed" data-key="ph-' + r + '"><div class="grow"><h1>' + tx(t) + '</h1>' + (sub ? '<p class="muted">' + tx(sub) + '</p>' : '') + '</div>' + act + '</header>';
  }
  function topBar() {
    var sub = ['course', 'doctor', 'practice', 'exam', 'lesson', 'scourse'].indexOf(S.route.name) >= 0;
    return '<header class="top glass fixed' + (S.compact ? ' compact' : '') + '" id="topbar">' +
      (sub ? backBtn() : '') +
      '<a class="brand top-brand" href="#home" aria-label="Pharmosia — ' + L('الرئيسية', 'Home') + '"><span class="logo" aria-hidden="true"></span><span class="brand-t"><b>Pharmosia</b><b>فارموسيا</b></span></a>' +
      '<span class="grow"></span>' + (user.live && pvRoles().length < 2 ? '<span class="pill k-green plain hide-s">' + ic('checkc', 's') + L('متصل', 'Connected') + '</span>' : '') +
      (QS ? '<button type="button" class="ibtn qs-btn" data-act="qs" aria-label="' + L('بحث سريع', 'Quick search') + '">' + ic('search') + '</button>' : '') +
      '<button type="button" class="ibtn menu-btn" data-act="drawer" aria-label="' + L('القائمة', 'Menu') + '" aria-expanded="' + S.drawer + '">' + ic('list') + (unread() ? '<span class="dot"></span>' : '') + '</button></header>';
  }
  var ROLES = [['student', 'user', ['طالب', 'Student'], ['كيف يرى الطالب الكورسات والدروس', 'How students see courses and lessons']], ['doctor', 'teacher', ['أستاذ', 'Instructor'], ['طلب الانضمام والاستوديو', 'Join request and studio']], ['owner', 'shield', ['المالك', 'Owner'], ['طلبات الانضمام والقرارات', 'Join requests and decisions']]];
  function roleOf(r) { return ROLES.find(function (x) { return x[0] === r; }) || ROLES[0]; }
  /* "View as" lives in the side panel and only for accounts allowed to preview:
     instructor → student + instructor · owner → student + instructor + owner · student → hidden */
  var PV_ALLOW = { owner: ['student', 'doctor', 'owner'], doctor: ['student', 'doctor'], student: [] };
  function baseRole() {
    var b = lget('base', null);
    if (!b || !PV_ALLOW[b]) { b = user.role; lset('base', b); }
    return b;
  }
  function isAdmin() { var r = user.roles || []; return r.indexOf('owner') >= 0 || r.indexOf('admin') >= 0; }
  function pvRoles() {
    if (user.live) return ROLES.filter(function (r) { return window.PH_API.canView(user, r[0]); });
    var allow = PV_ALLOW[baseRole()] || [];
    return ROLES.filter(function (r) { return allow.indexOf(r[0]) >= 0; });
  }
  function sidePv() {
    var list = pvRoles(); if (list.length < 2) return '';
    var open = !!S.pv, cur = roleOf(user.role), sw = user.live && !isAdmin();
    var SWD = { student: ['التعلّم: كورساتك وأسئلتك', 'Learning: your courses and questions'], doctor: [(user.roles || []).indexOf('instructor') >= 0 ? 'الاستوديو وكورساتك وطلابك' : 'طلب الانضمام كأستاذ ومتابعته', (user.roles || []).indexOf('instructor') >= 0 ? 'Your studio, courses and students' : 'Your instructor application'] };
    return '<div class="side-pv' + (open ? ' open' : '') + '"><button type="button" class="side-pv-h" data-act="pv" aria-expanded="' + open + '" aria-controls="side-pv-list"><span class="nav-ic k-gold">' + ic(sw ? 'refresh' : 'eye') + '</span><span class="grow"><span class="xs muted d-block">' + (sw ? L('تستخدم الحساب كـ', 'Using your account as') : L('معاينة كـ', 'View as')) + '</span><b>' + tx(cur[2]) + '</b></span>' + ic('chev', 'pv-chev s') + '</button>' +
      '<div class="side-pv-b" id="side-pv-list"' + (open ? '' : ' inert') + '><div class="side-pv-in">' + list.map(function (r) { var on = user.role === r[0]; return '<button type="button" class="pv-opt' + (on ? ' on' : '') + '" data-act="pv-go" data-v="' + r[0] + '" aria-pressed="' + on + '"><span class="ic ' + (on ? 'k-mint' : 'k-slate') + '">' + ic(r[1]) + '</span><span class="t"><b>' + tx(r[2]) + '</b><span>' + tx(sw && SWD[r[0]] ? SWD[r[0]] : r[3]) + '</span></span>' + (on ? ic('checkc', 's') : '') + '</button>'; }).join('') +
      '<p class="xs muted">' + (sw ? L('بياناتك واحدة في الوضعين.', 'Your data is the same in both.') : user.live ? L('الصلاحيات حقيقية من الخادم.', 'Roles come from the server.') : L('بيانات توضيحية — كل حساب يحتفظ ببياناته.', 'Sample data — each view keeps its own data.')) + '</p></div></div></div>';
  }
  var DEMO = {
    student: { name: 'حسين علي', contact: 'student.demo@pharmosia.app', via: 'google', role: 'student', disc: 'pharm', uni: 'uob', stage: '2', photo: null },
    doctor: { name: 'د. سارة الكاظمي', contact: 'doctor.demo@pharmosia.app', via: 'google', role: 'doctor', title: '2', disc: 'pharm', uni: 'uob', photo: null },
    owner: { name: 'إدارة فارموسيا', contact: 'SupportPharmosia@gmail.com', via: 'google', role: 'owner', photo: null }
  };
  function switchRole(v, h) {
    if (user.live) {
      if (!window.PH_API.canView(user, v)) { haptic('err'); say('k-gold', 'lock', L('حسابك لا يملك هذه الصلاحية.', 'Your account doesn’t have this role.')); return; }
      if (v === user.role) { S.pv = false; if (h) location.hash = '#' + h; else render(); return; }
      user.view = v; user.role = v; lset('user', user); haptic('ok'); location.hash = '#' + (h || 'home'); location.reload(); return;
    }
    if (!DEMO[v] || pvRoles().every(function (r) { return r[0] !== v; })) { haptic('err'); say('k-gold', 'lock', L('حسابك لا يملك هذه المعاينة.', 'Your account can’t preview this view.')); return; }
    if (v === user.role) { S.pv = false; if (h) location.hash = '#' + h; else render(); return; }
    var prof = lget('profiles', {}); prof[user.role] = user;
    var nu = prof[v] || DEMO[v]; nu.role = v; prof[v] = nu; lset('profiles', prof); lset('user', nu);
    haptic('ok'); location.hash = '#' + (h || 'home'); location.reload();
  }
  function dock() {
    var r = S.route.name, cur = ['scourse', 'subs', 'codes', 'channel', 'stats'].indexOf(r) >= 0 ? 'studio' : r === 'course' || r === 'doctor' ? 'explore' : r === 'saved' ? 'my' : r;
    var hide = ['course', 'doctor', 'practice', 'exam', 'lesson', 'scourse', 'assistant'].indexOf(r) >= 0;
    return '<nav class="dock glass fixed' + (S.dockAway || hide ? ' away' : '') + '" aria-label="' + L('التنقل', 'Navigation') + '"' + (hide ? ' inert' : '') + '>' + NAV.map(function (x) {
      var on = cur === x[0];
      if (x[0] === 'assistant') return '<a class="fab" href="#assistant" aria-label="' + tx(x[2]) + '"' + (on ? ' aria-current="page"' : '') + '>' + orb(unread() ? 'surprised' : 'idle', '', 'dock-orb') + '<span class="lbl">' + tx(x[2]) + '</span></a>';
      return '<a class="dk" href="#' + x[0] + '"' + (on ? ' aria-current="page"' : '') + '><span class="dk-ic">' + ic(x[1]) + '</span><span class="lbl">' + tx(x[2]) + '</span></a>';
    }).join('') + '</nav>';
  }

  /* ---------- views ---------- */
  function sec(title, link, body, key) { return '<section class="stack" data-key="' + (key || '') + '"><div class="sec-h"><h2>' + title + '</h2>' + (link || '') + '</div>' + body + '</section>'; }
  /* live lesson timing (local clock): live now / starts in / ended */
  var SLOT = { morning: [9, 0], midday: [13, 30], evening: [20, 0] };
  function liveState(l) {
    var t = SLOT[l.slot] || [12, 0], st = new Date(); st.setHours(t[0], t[1], 0, 0);
    var d = st - Date.now();
    if (d > 0) return { k: 'soon', min: Math.ceil(d / 6e4) };
    if (d > -60 * 6e4) return { k: 'live', min: Math.ceil((d + 60 * 6e4) / 6e4) };
    return { k: 'done', min: 0 };
  }
  function dur(min) { var h = Math.floor(min / 60), m = min % 60; return h ? L(n(h) + 'س ' + (m ? n(m) + 'د' : ''), h + 'h ' + (m ? m + 'm' : '')) : L(n(m) + ' د', m + ' min'); }
  function liveBadge(l) {
    var ls = liveState(l);
    if (ls.k === 'live') return '<span class="pill k-red plain live-now"><span class="pulse" aria-hidden="true"></span>' + L('مباشر الآن', 'Live now') + '</span>';
    if (ls.k === 'soon') return '<span class="pill k-sky plain">' + ic('clock', 's') + L('يبدأ بعد ' + dur(ls.min), 'Starts in ' + dur(ls.min)) + '</span>';
    return '<span class="pill k-slate plain">' + L('انتهى اليوم', 'Ended today') + '</span>';
  }
  /* weekly targets offered as a daily habit on the home page (stored as weekly minutes) */
  var DAILY = [[120, ['20 دقيقة يومياً', '20 min a day'], ['ساعتان أسبوعياً', '2 h a week']], [240, ['35 دقيقة يومياً', '35 min a day'], ['4 ساعات أسبوعياً', '4 h a week']], [360, ['ساعة تقريباً يومياً', 'About 1 h a day'], ['6 ساعات أسبوعياً', '6 h a week']], [600, ['ساعة ونصف يومياً', '1.5 h a day'], ['10 ساعات أسبوعياً', '10 h a week']]];
  function emptyBox(icon, t, sub, cta) { return '<div class="empty glass card mini-empty"><span class="ti">' + ic(icon, 'l') + '</span><h3>' + t + '</h3><p class="muted small">' + sub + '</p>' + (cta || '') + '</div>'; }
  function home() {
    var mine = Object.keys(S.enroll).filter(isEnrolled), d = disc(user.disc), un = unread();
    var st = user.stage != null ? +user.stage : null;
    /* recommendations follow the student's own field and year first */
    var forYou = DB.courses.filter(function (c) { return !c.blocked && (!user.disc || c.disc === user.disc || REF.groupOf[c.disc] === REF.groupOf[user.disc]); }).sort(function (a, b) {
      function sc(c) { return (c.disc === user.disc ? 4 : 0) + (st !== null && c.stage === st ? 3 : st !== null && Math.abs(c.stage - st) === 1 ? 1 : 0); }
      return sc(b) - sc(a) || b.rating - a.rating;
    });
    var exact = forYou.filter(function (c) { return c.disc === user.disc && (st === null || c.stage === st); }).length;
    var hero = '<section class="hello glass fixed" data-key="hero"><div class="grow"><span class="eyebrow">' + greeting() + '</span><h1>' + L('أهلاً، ', 'Hi, ') + esc(firstName()) + '</h1>' +
      '<div class="chips-l">' + (d ? '<span>' + ic(d.icon, 's') + tx(d.name) + '</span>' : '') + '<span>' + ic('building', 's') + esc(uniName(user.uni)) + '</span>' + (st !== null ? '<span>' + ic('cap', 's') + tx(REF.stages[st]) + '</span>' : '') + '</div></div>' +
      '<a class="bell-card glass" href="#notifications" aria-label="' + L('الإشعارات', 'Notifications') + '">' + ic('bell', 'l') + (un ? '<i class="bdg num">' + n(un) + '</i>' : '') + '<span class="xs">' + (un ? L(n(un) + ' جديد', un + ' new') : L('لا جديد', 'All read')) + '</span></a></section>';

    /* complete your profile: three steps, disappears when done or dismissed */
    var steps = [
      ['photo', 'user', L('أضف صورتك', 'Add your photo'), L('تظهر للأساتذة في المجموعات', 'Shown to instructors in groups'), !!user.photo, '#account'],
      ['goal', 'clock', L('حدّد هدفك اليومي', 'Set a daily goal'), L('نذكّرك ونقيس تقدّمك', 'We remind you and track progress'), S.goalSet, null],
      ['course', 'key', L('فعّل أول كورس', 'Activate a first course'), L('بكود من أستاذك', 'With a code from your instructor'), mine.length > 0, '#explore']
    ];
    var doneN = steps.filter(function (x) { return x[4]; }).length;
    var setup = (S.setupHide || doneN === 3) ? '' : '<section class="card glass setup fixed" data-key="setup"><div class="row between"><div class="grow"><h2>' + ic('sparkle') + L('أكمل ملفك', 'Finish your profile') + '</h2><p class="muted small">' + L(n(doneN) + ' من ' + n(3) + ' خطوات مكتملة', doneN + ' of 3 steps done') + '</p></div>' + ring(Math.round(doneN / 3 * 100), 54) +
      '<button type="button" class="ibtn xs" data-act="setup-hide" aria-label="' + L('إخفاء', 'Hide') + '">' + ic('x', 's') + '</button></div><div class="setup-steps">' + steps.map(function (x, i) {
        var inner = '<span class="ss-n' + (x[4] ? ' ok' : '') + '">' + (x[4] ? ic('check', 's') : n(i + 1)) + '</span><span class="grow"><b>' + x[2] + '</b><span class="xs muted">' + x[3] + '</span></span>' + (x[4] ? '<span class="pill k-green plain xs">' + L('تم', 'Done') + '</span>' : ic(S.lang === 'ar' ? 'chevl' : 'chevr', 's'));
        return x[5] ? '<a class="ss' + (x[4] ? ' done' : '') + '" href="' + x[5] + '">' + inner + '</a>' : '<button type="button" class="ss' + (x[4] ? ' done' : '') + '" data-act="setup-goal">' + inner + '</button>';
      }).join('') + '</div></section>';

    var cont = '';
    if (mine.length) {
      var id = mine.slice().sort(function (a, b) { return (S.enroll[b].last || 0) - (S.enroll[a].last || 0); })[0], c = course(id), nx = nextLesson(id), p = progOf(id);
      cont = '<a class="resume glass fixed" href="' + (nx ? '#lesson-' + id + '-' + nx.key : '#course-' + id) + '" data-key="resume"><span class="mcover cover ' + c.cover + '">' + ic('play', 'l') + '</span><span class="grow"><span class="xs eyebrow">' + L('أكمل من حيث توقفت', 'Pick up where you left off') + '</span><b>' + esc(tx(c.t)) + '</b><span class="xs muted">' + (nx ? L('التالي: ', 'Next: ') + esc(tx(nx.l.t)) : L('أنهيت كل الدروس 🎉', 'All lessons done 🎉')) + '</span><span class="bar"><i class="' + w5(p) + '"></i></span></span>' + ring(p, 58) + '</a>';
    }
    var act = mine.length ? '' : '<section class="card glass activate fixed" data-key="act"><div class="grow stack"><h2>' + ic('key') + L('فعّل أول كورس لك', 'Activate your first course') + '</h2>' +
      '<ol class="mini-steps"><li><b>' + L('اختر كورساً', 'Pick a course') + '</b>' + L('حسب تخصصك ومرحلتك', 'By field and year') + '</li><li><b>' + L('راسل الأستاذ', 'Message the instructor') + '</b>' + L('تيليجرام أو واتساب', 'Telegram or WhatsApp') + '</li><li><b>' + L('أدخل الكود', 'Enter the code') + '</b>' + L('يُفتح فوراً', 'Opens instantly') + '</li></ol>' + codeBox('') + '</div></section>';

    /* shortcuts: brand colours; the sixth tile follows the student's state */
    var tiles = [['my', 'key', 'k-mint', ['تفعيل كود', 'Activate code'], ['افتح كورسك', 'Unlock a course']], ['qbank', 'quiz', 'k-mint', ['بنك الأسئلة', 'Question bank'], ['قريباً', 'Coming soon']], ['assistant', 'sparkle', 'k-mint', ['المساعد الذكي', 'AI assistant'], ['اشرح، لخّص، اختبرني', 'Explain, summarise, quiz']],
      ['progress', 'chart', 'k-mint', ['تقدّمي', 'My progress'], ['تحليلات دراستك', 'Your study analytics']], ['saved', 'bookmark', 'k-gold', ['المحفوظات', 'Saved'], [n(S.saved.length) + ' كورس', S.saved.length + ' courses']],
      mine.length ? ['my', 'book', 'k-gold', ['كورساتي', 'My courses'], [n(mine.length) + ' مفعّل', mine.length + ' active']] : ['explore', 'compass', 'k-gold', ['استكشف', 'Explore'], ['كورسات تخصصك', 'Courses in your field']]];
    var quick = '<section class="tiles fixed" data-key="tiles">' + tiles.map(function (t) { return '<a class="tile glass ' + t[2] + '" href="#' + t[0] + '">' + (t[0] === 'assistant' ? orb('idle', '', 'tile-orb') : '<span class="tile-ic">' + ic(t[1], 'l') + '</span>') + '<b>' + tx(t[3]) + '</b><span class="xs muted">' + tx(t[4]) + '</span></a>'; }).join('') + '</section>';

    /* weekly goal: a quick inline choice for new students, then the ring */
    var wm = weekMin(), gp = Math.min(100, Math.round(wm / S.goal * 100)), snap;
    if (!S.goalSet) {
      snap = '<section class="card glass goal-pick fixed" data-key="snap"><div class="row"><span class="tile-ic k-mint">' + ic('clock', 'l') + '</span><div class="grow"><h2>' + L('كم تريد أن تدرس يومياً؟', 'How much do you want to study daily?') + '</h2><p class="muted small">' + L('اختر هدفاً واقعياً، ويمكنك تغييره متى شئت.', 'Pick a realistic goal — change it any time.') + '</p></div></div>' +
        dd({ id: 'hgoal', icon: 'trend', label: L('هدفك اليومي', 'Daily goal'), ph: L('اختر هدفك…', 'Choose a goal…'), value: '', panel: function () {
          return '<div class="dd-list" role="listbox">' + DAILY.map(function (g) { return '<button type="button" class="opt" role="option" data-act="hgoal" data-v="' + g[0] + '" aria-selected="false"><span class="grow"><b>' + tx(g[1]) + '</b><small class="d-block muted">' + tx(g[2]) + '</small></span>' + (g[0] === 240 ? '<span class="pill k-mint plain xs">' + L('الأكثر اختياراً', 'Most picked') + '</span>' : '') + '</button>'; }).join('') + '</div>';
        } }) + '</section>';
    } else {
      snap = '<a class="snap glass fixed" href="#progress" data-key="snap">' + ring(gp, 76) + '<span class="grow"><b>' + L('هدف الأسبوع', 'Weekly goal') + '</b><span class="small muted">' + hm(wm) + ' / ' + hm(S.goal) + '</span></span>' +
        '<span class="snap-k"><b class="num">' + n(streak()) + '</b><span class="xs muted">' + L('أيام متتالية', 'day streak') + '</span></span><span class="snap-k"><b class="num">' + (S.qb.ans ? n(accuracy()) + '%' : '—') + '</b><span class="xs muted">' + L('دقة الأسئلة', 'accuracy') + '</span></span>' + ic('chev', 'dir-chev') + '</a>';
    }

    var lives = DB.live.slice().sort(function (a, b) { var o = { live: 0, soon: 1, done: 2 }; return o[liveState(a).k] - o[liveState(b).k]; });
    var liveSec = sec(L('دروس اليوم المباشرة', 'Today’s live lessons'), '', lives.length ? '<div class="tl">' + lives.map(function (l) {
      var dd2 = doctor(l.doc), on = S.remind.indexOf(l.slot) >= 0, ls = liveState(l);
      return '<div class="tl-i ' + l.k + (ls.k === 'live' ? ' is-live' : ls.k === 'done' ? ' is-done' : '') + '"><span class="ic">' + ic(l.icon, 'l') + '</span><div class="grow"><div class="row tl-meta"><span class="when">' + tx(l.when) + '</span>' + liveBadge(l) + '</div><b class="d-block">' + tx(l.t) + '</b><a class="xs" href="#doctor-' + dd2.id + '">' + esc(tx(dd2.name)) + '</a></div>' +
        (ls.k === 'done' ? '' : '<div class="row tl-act"><button type="button" class="btn sm' + (on ? ' on' : '') + '" data-act="remind" data-v="' + l.slot + '" aria-pressed="' + on + '">' + ic(on ? 'checkc' : 'bell', 's') + (on ? L('سأذكّرك', 'Reminding') : L('ذكّرني', 'Remind me')) + '</button><a class="ibtn sm" href="' + icsHref(l) + '" download="pharmosia-live.ics" aria-label="' + L('أضف إلى التقويم', 'Add to calendar') + '">' + ic('cal', 's') + '</a></div>') + '</div>';
    }).join('') + '</div>' : emptyBox('live', L('لا دروس مباشرة اليوم', 'No live lessons today'), L('سنبلغك عندما يجدول أساتذتك درساً جديداً.', 'We’ll tell you when your instructors schedule one.')), 'live');

    var rec = sec(L('مقترحة لك', 'Recommended for you') + (d ? '<span class="sec-sub">' + tx(d.name) + (st !== null ? ' · ' + tx(REF.stages[st]) : '') + '</span>' : ''), '<a class="linkbtn" href="#explore">' + L('عرض الكل', 'See all') + '</a>',
      forYou.length ? (exact ? '' : '<p class="xs muted rec-note">' + ic('info', 's') + L('لا كورسات لمرحلتك بعد — هذه الأقرب لتخصصك.', 'Nothing for your year yet — these are closest to your field.') + '</p>') + '<div class="hscroll fixed">' + forYou.slice(0, 6).map(courseCard).join('') + '</div>'
        : emptyBox('book', L('لا كورسات لتخصصك بعد', 'No courses for your field yet'), L('نضيف أساتذة جدداً باستمرار. تصفّح بقية التخصصات الآن.', 'New instructors join all the time. Browse other fields meanwhile.'), '<a class="btn sm" href="#explore">' + ic('compass', 's') + L('استكشف', 'Explore') + '</a>'), 'rec');

    var docsList = DB.doctors.slice().sort(function (a, b) { return (b.disc === user.disc) - (a.disc === user.disc) || (b.rating || 0) - (a.rating || 0); });
    var docs = sec(L('أساتذة مميزون', 'Featured instructors'), '<a class="linkbtn" href="#explore">' + L('الكل', 'All') + '</a>', docsList.length ? '<div class="hscroll fixed">' + docsList.map(doctorCard).join('') + '</div>' : emptyBox('teacher', L('لا أساتذة بعد', 'No instructors yet'), L('يظهر الأساتذة هنا بعد مراجعتهم.', 'Instructors appear here once reviewed.')), 'docs');

    var fl = REF.disciplines.filter(function (x) { return x.id !== 'other'; }).sort(function (a, b) { return (b.id === user.disc) - (a.id === user.disc); });
    var shown = S.allFields ? fl : fl.slice(0, 3);
    var fields = sec(L('تصفّح حسب التخصص', 'Browse by field'), fl.length > 3 ? '<button type="button" class="linkbtn" data-act="fields-all" aria-expanded="' + S.allFields + '">' + (S.allFields ? L('عرض أقل', 'Show less') : L('عرض الكل (' + n(fl.length) + ')', 'See all (' + fl.length + ')')) + '</button>' : '',
      '<div class="disc-grid fixed">' + shown.map(function (x) { return '<button type="button" class="disc' + (x.id === user.disc ? ' mine' : '') + '" data-act="go-disc" data-v="' + x.id + '"><span class="di ' + x.k + '">' + ic(x.icon) + '</span>' + tx(x.name) + (x.id === user.disc ? '<span class="pill k-mint plain xs">' + L('تخصصك', 'Yours') + '</span>' : '') + '</button>'; }).join('') + '</div>', 'fields');

    return hero + setup + cont + act + quick + snap + liveSec + rec + docs + fields;
  }
  function icsHref(l) { var hh = { morning: '090000', midday: '133000', evening: '200000' }[l.slot], d0 = today().replace(/-/g, ''), d = doctor(l.doc); var ics = 'BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nDTSTART:' + d0 + 'T' + hh + '\nDURATION:PT1H\nSUMMARY:' + tx(l.t) + ' — ' + tx(d.name) + '\nBEGIN:VALARM\nTRIGGER:-PT15M\nACTION:DISPLAY\nDESCRIPTION:Pharmosia\nEND:VALARM\nEND:VEVENT\nEND:VCALENDAR'; return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics); }
  function greeting() { var h = new Date().getHours(); return h < 12 ? L('صباح الخير', 'Good morning') : h < 18 ? L('نهارك سعيد', 'Good afternoon') : L('مساء الخير', 'Good evening'); }

  /* ---------- progress & analytics (synced with lessons and question bank) ---------- */
  var GOALS = [[120, ['ساعتان', '2 hours']], [240, ['٤ ساعات', '4 hours']], [360, ['٦ ساعات', '6 hours']], [600, ['١٠ ساعات', '10 hours']]];
  /* lecture questions: accuracy overall, per course, and the lecture to revisit */
  function lectureStats() {
    var logs = window.PH_DISC ? PH_DISC.answers().filter(function (x) { return x.by === meId() && typeof x.ok === 'boolean' && course(x.cid); }) : [];
    if (!logs.length) return '<section class="card glass stack lstat" data-key="lstat"><div class="sec-h"><h2>' + ic('quiz') + L('أسئلة المحاضرات', 'Lecture questions') + '</h2></div><div class="lq-empty">' + ic('quiz', 'l') + '<b>' + L('لم تحل أسئلة محاضرات بعد', 'No lecture questions answered yet') + '</b><span class="xs muted">' + L('افتح أي محاضرة واختر تبويب «الأسئلة» تحت الفيديو.', 'Open any lecture and pick the Questions tab under the video.') + '</span></div></section>';
    var right = logs.filter(function (x) { return x.ok; }).length, pc = Math.round(right / logs.length * 100), by = {};
    logs.forEach(function (x) { var o = by[x.cid] = by[x.cid] || { r: 0, t: 0, lec: {} }; o.t++; if (x.ok) o.r++; var lo = o.lec[x.key] = o.lec[x.key] || { r: 0, t: 0 }; lo.t++; if (x.ok) lo.r++; });
    var rows = Object.keys(by).map(function (cid) {
      var o = by[cid], c = course(cid), p2 = Math.round(o.r / o.t * 100), weak = Object.keys(o.lec).map(function (k) { return [o.lec[k].r / o.lec[k].t, k]; }).sort(function (a, b) { return a[0] - b[0]; })[0], wl = weak && weak[0] < 0.7 ? lessonsOf(c).find(function (x) { return x.key === weak[1]; }) : null;
      return '<div class="ls-row"><span class="grow"><b class="small">' + esc(tx(c.t)) + '</b><span class="bar ' + (p2 < 60 ? 'weak' : '') + '"><i class="' + w5(p2) + '"></i></span><span class="xs muted">' + L(n(o.r) + ' صحيحة من ' + n(o.t), o.r + ' right of ' + o.t) + '</span></span><b class="num ls-pc">' + n(p2) + '%</b>' +
        (wl ? '<a class="btn sm" href="#lesson-' + cid + '-' + wl.key + '">' + ic('refresh', 's') + L('راجع: المحاضرة ' + n(lecNo(c, wl.key)), 'Review: lecture ' + lecNo(c, wl.key)) + '</a>' : '') + '</div>';
    }).join('');
    return '<section class="card glass stack lstat" data-key="lstat"><div class="sec-h"><h2>' + ic('quiz') + L('أسئلة المحاضرات', 'Lecture questions') + '</h2><span class="xs muted">' + L(n(logs.length) + ' إجابة', logs.length + (logs.length === 1 ? ' answer' : ' answers')) + '</span></div><div class="ls-top fixed">' + ring(pc, 92) + '<div class="lq-stats grow"><span class="ls ok">' + ic('checkc', 's') + '<b class="num">' + n(right) + '</b>' + L('صحيحة', 'right') + '</span><span class="ls bad">' + ic('xc', 's') + '<b class="num">' + n(logs.length - right) + '</b>' + L('خاطئة', 'wrong') + '</span><span class="ls">' + ic('book', 's') + '<b class="num">' + n(Object.keys(by).length) + '</b>' + L('كورس', 'courses') + '</span></div></div><div class="stack">' + rows + '</div></section>';
  }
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
    var kpis = '<div class="grid g4 keep" data-key="kpi">' + [['clock', hm(wm), L('دراسة هذا الأسبوع', 'studied this week'), 'k-mint'], ['sparkle', n(streak()), L('أيام متتالية', 'day streak'), 'k-gold'], ['video', n(totalDone), L('دروس مكتملة', 'lessons done'), 'k-indigo'], ['quiz', S.qb.ans ? n(accuracy()) + '%' : '—', L('دقة الإجابات (' + n(S.qb.ans) + ')', 'accuracy (' + S.qb.ans + ')'), 'k-sky']].map(function (s) { return '<div class="stat glass ' + s[3] + '"><span class="si">' + ic(s[0]) + '</span><span><span class="sv">' + s[1] + '</span><span class="sl d-block">' + s[2] + '</span></span></div>'; }).join('') + '</div>';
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
    return weeklyReport() + kpis + goal + lectureStats() +
      '<div class="cols fixed"><section class="card glass stack" data-key="week"><div class="sec-h"><h2>' + ic('chart') + L('آخر ٧ أيام', 'Last 7 days') + '</h2><span class="xs muted">' + L('دقائق الدراسة', 'study minutes') + '</span></div>' + bars + '</section>' + examsBlock() + '</div>' +
      '<section class="card glass stack" data-key="heat"><div class="sec-h"><h2>' + ic('cal') + L('خريطة نشاطك', 'Your activity map') + '</h2><span class="xs muted">' + L('كل مربع يوم', 'each square is a day') + '</span></div>' + heatmap() + '</section>' +
      '<div class="cols fixed"><section class="stack" data-key="pcs"><h2>' + L('تقدّم الكورسات', 'Course progress') + '</h2>' + courses + '</section>' +
      '<aside class="stack">' + readinessBlock() +
      '<section class="card glass stack" data-key="ach"><h2>' + ic('badge') + L('الإنجازات', 'Achievements') + '</h2><div class="ach fixed">' + ach.map(function (a) { return '<span class="ach-i' + (a[0] ? ' on' : '') + '"><span class="ach-ic">' + ic(a[0] ? a[1] : 'lock') + '</span><span class="xs">' + tx(a[2]) + '</span></span>'; }).join('') + '</div></section></aside></div>' +
      '<p class="xs muted center">' + L('تُحسب التحليلات من نشاطك في هذا الجهاز (معاينة). في النسخة الحية تتزامن على كل أجهزتك.', 'Analytics are computed from your activity on this device (preview). In the live app they sync across devices.') + '</p>';
  }

  /* readiness, heatmap, exam countdowns, weekly report */
  function readiness() {
    var out = {}, mine = Object.keys(S.enroll).filter(isEnrolled);
    Object.keys(S.qb.topics).forEach(function (t) { var o = S.qb.topics[t]; out[t] = { acc: Math.round(o.c / o.a * 100), n: o.a, comp: null }; });
    mine.forEach(function (id) { var c = course(id), t = tx(disc(c.disc).name); out[t] = out[t] || { acc: null, n: 0 }; out[t].comp = progOf(id); });
    return Object.keys(out).map(function (t) { var o = out[t], sc = o.acc != null && o.comp != null ? Math.round(o.acc * 0.6 + o.comp * 0.4) : o.acc != null ? Math.round(o.acc * 0.7) : Math.round(o.comp * 0.5); return { t: t, sc: sc, acc: o.acc, comp: o.comp }; }).sort(function (a, b) { return b.sc - a.sc; });
  }
  function heatmap() {
    var weeks = 20, cells = '', start = new Date(); start.setDate(start.getDate() - (weeks * 7 - 1) - start.getDay());
    for (var w = 0; w < weeks; w++) { cells += '<span class="hm-col">'; for (var dd2 = 0; dd2 < 7; dd2++) { var dt = new Date(start); dt.setDate(start.getDate() + w * 7 + dd2); var k = dt.toISOString().slice(0, 10), e = S.log[k], m = e ? e.min + e.q * 2 : 0, lv = m === 0 ? 0 : m < 15 ? 1 : m < 40 ? 2 : m < 90 ? 3 : 4; cells += '<i class="hm l' + lv + (dt > new Date() ? ' fut' : '') + '" title="' + k + ' · ' + m + '"></i>'; } cells += '</span>'; }
    return '<div class="hmap fixed" role="img" aria-label="' + L('نشاط آخر ٢٠ أسبوعاً', 'Activity, last 20 weeks') + '">' + cells + '</div><div class="hm-legend xs muted">' + L('أقل', 'Less') + '<i class="hm l0"></i><i class="hm l1"></i><i class="hm l2"></i><i class="hm l3"></i><i class="hm l4"></i>' + L('أكثر', 'More') + '</div>';
  }
  function weekRange(off) { var t = 0, q = 0; for (var i = off; i < off + 7; i++) { var e = S.log[today(i)]; if (e) { t += e.min; q += e.q; } } return { min: t, q: q }; }
  function weeklyReport() {
    var a = weekRange(0), b = weekRange(7), diff = a.min - b.min, rd = readiness();
    var best = rd[0], weak = rd.filter(function (x) { return x.sc < 60; }).slice(-1)[0];
    return '<section class="report glass fixed" data-key="report">' + orb(diff >= 0 ? 'happy' : 'idle', '', 'rep-orb') + '<div class="grow"><b>' + L('تقريرك الأسبوعي', 'Your weekly report') + '</b><p class="small">' +
      (a.min || a.q ? L('درست ' + hm(a.min) + ' وحللت ' + n(a.q) + ' سؤالاً هذا الأسبوع', 'You studied ' + hm(a.min) + ' and answered ' + a.q + ' questions this week') + (b.min ? (diff >= 0 ? L('، بزيادة ' + hm(diff) + ' عن الأسبوع الماضي 👏', ', ' + hm(diff) + ' more than last week 👏') : L('، أقل بـ ' + hm(-diff) + ' من الأسبوع الماضي', ', ' + hm(-diff) + ' less than last week')) : '') + '.' : L('لم تبدأ هذا الأسبوع بعد. ابدأ بدرس واحد أو ١٠ أسئلة اليوم.', 'You haven’t started this week yet. Try one lesson or 10 questions today.')) +
      (best ? ' ' + L('أقوى مادة: ', 'Strongest: ') + '<b>' + esc(best.t) + '</b>.' : '') + (weak ? ' ' + L('تحتاج تركيزاً: ', 'Needs focus: ') + '<b>' + esc(weak.t) + '</b>.' : '') + '</p></div></section>';
  }
  function examsBlock() {
    var list = S.exams.map(function (x, i) { return { s: x.s, d: x.d, i: i }; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    return '<section class="card glass stack" data-key="exams"><h2>' + ic('cal') + L('مواعيد امتحاناتي', 'My exam dates') + '</h2>' +
      (list.length ? '<div class="list">' + list.map(function (x, i) { var days = Math.ceil((new Date(x.d) - new Date(today())) / 864e5), per = days > 0 ? Math.max(20, Math.round((S.goal / 7) * (days < 14 ? 1.6 : 1))) : 0; return '<div class="li"><span class="cd' + (days <= 7 ? ' soon' : '') + '"><b class="num">' + (days >= 0 ? n(days) : '—') + '</b><span class="xs">' + L('يوم', 'days') + '</span></span><span class="t"><b>' + esc(x.s) + '</b><span>' + new Date(x.d).toLocaleDateString(S.lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + (days > 0 ? ' · ' + L('خطة: ' + hm(per) + ' يومياً', 'Plan: ' + hm(per) + ' a day') : '') + '</span></span><button type="button" class="ibtn sm" data-act="exam-del" data-v="' + x.i + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button></div>'; }).join('') + '</div>' : '<p class="small muted">' + L('أضف امتحاناتك لنعرض عدّاً تنازلياً ووقت دراسة يومي مقترح.', 'Add your exams to see a countdown and a suggested daily study time.') + '</p>') +
      '<div class="form g2 exam-add"><div class="fld">' + ic('book') + '<input id="ex-s" placeholder="' + L('المادة', 'Subject') + '" maxlength="60"></div><div class="fld">' + ic('cal') + '<input id="ex-d" type="date" min="' + today() + '" dir="ltr"></div></div><button type="button" class="btn" data-act="exam-add">' + ic('plus', 's') + L('إضافة امتحان', 'Add exam') + '</button></section>';
  }
  function readinessBlock() {
    var rd = readiness();
    return '<section class="card glass stack" data-key="ready"><h2>' + ic('trend') + L('الجاهزية للامتحان', 'Exam readiness') + '</h2>' + (rd.length ? rd.map(function (x) {
      return '<div class="sk"><span class="grow"><b class="small">' + esc(x.t) + '</b><span class="bar ' + (x.sc < 60 ? 'weak' : '') + '"><i class="' + w5(x.sc) + '"></i></span><span class="xs muted">' + (x.acc != null ? L('دقة ' + n(x.acc) + '٪', 'accuracy ' + x.acc + '%') : '') + (x.acc != null && x.comp != null ? ' · ' : '') + (x.comp != null ? L('إكمال ' + n(x.comp) + '٪', 'completion ' + x.comp + '%') : '') + '</span></span><span class="num b">' + n(x.sc) + '%</span>' + (x.sc < 60 ? '<span class="pill k-rose plain">' + L('ركّز هنا', 'Focus') + '</span>' : x.sc >= 85 ? '<span class="pill k-green plain">' + L('جاهز', 'Ready') + '</span>' : '') + '</div>';
    }).join('') + '<p class="xs muted">' + L('الجاهزية = ٦٠٪ دقة الأسئلة + ٤٠٪ إكمال الدروس للمادة.', 'Readiness = 60% question accuracy + 40% lesson completion for the subject.') + '</p>' : '<p class="muted small">' + L('أكمل دروساً وحلّ أسئلة لنحسب جاهزيتك لكل مادة.', 'Complete lessons and answer questions to see readiness per subject.') + '</p><a class="btn sm" href="#qbank">' + ic('quiz', 's') + L('ابدأ التدريب', 'Start practising') + '</a>') + '</section>';
  }

  /* ---------- question bank ---------- */
  function qById(id) { if (QB) return QB.q(id); return LEARN.questions.find(function (x) { return x.id === id; }); }
  function dueList() { var now = Date.now(), w = S.qb.wrong || {}; return Object.keys(w).filter(function (k) { return w[k].due <= now; }); }
  function getSet(id) {
    if (id === 'mistakes') return { id: id, type: 'review', subj: ['مراجعة', 'Review'], t: ['مراجعة الأخطاء', 'Mistakes review'], qs: dueList(), lvl: 2 };
    if (id === 'saved') return { id: id, type: 'review', subj: ['محفوظة', 'Saved'], t: ['أسئلتي المحفوظة', 'My saved questions'], qs: (S.qb.marks || []).slice(), lvl: 2 };
    if (QB) return QB.set(id);
    return LEARN.sets.find(function (x) { return x.id === id; });
  }
  function saveQb() { if (!QB) lset('qb', S.qb); }
  function recordAnswer(q, ok, picks) {
    if (QB && picks) QB.record(q, picks);
    var tp = tx(q.subj); S.qb.ans++; if (ok) S.qb.cor++;
    S.qb.topics[tp] = S.qb.topics[tp] || { a: 0, c: 0 }; S.qb.topics[tp].a++; if (ok) S.qb.topics[tp].c++;
    var w = S.qb.wrong = S.qb.wrong || {};
    if (!ok) w[q.id] = { box: 0, due: Date.now() };
    else if (w[q.id]) { w[q.id].box++; if (w[q.id].box >= 4) delete w[q.id]; else w[q.id].due = Date.now() + [1, 3, 7][w[q.id].box - 1] * 864e5; }
    saveQb(); logAdd(2, 0, 1);
  }
  /* ---------- live question bank helpers ---------- */
  function qn(x) { return x.qs ? x.qs.length : x.count || 0; }
  function exMin(x) { return x.minutes || Math.max(1, qn(x)); }
  function noExam(x) { return !!(x && (x.type === 'cases' || (x.type === 'ministerial' && x.outdated))); }   // staged cases and previous-curriculum papers: practice only
  function qbMatch(x) { var v = S.qdisc; if (!v || v === 'all') return true; if (QB.subjects && QB.subjects[v]) return x.sub === v; if (/^st\d$/.test(v)) return x.stage === +v.slice(2); return x.disc === v; }   // a field (the student's own) shows all of its subjects
  function qbSubjectDd() {
    var subs = QB.cat ? QB.cat.subjects : [], cur = S.qdisc, sub = QB.subjects && QB.subjects[cur], stages = {};
    subs.forEach(function (s) { (stages[s.stage] = stages[s.stage] || []).push(s); });
    var whole = !sub && !/^st\d$/.test(cur || ''), label = whole ? L('كل المواد', 'All subjects') : /^st\d$/.test(cur) ? L('المرحلة ' + n(+cur.slice(2)), 'Stage ' + cur.slice(2)) : sub ? sub.name : L('كل المواد', 'All subjects');
    return dd({ id: 'qdisc', icon: 'book', label: L('المادة', 'Subject'), value: esc(label), panel: function () {
      return '<div class="dd-list chips-list"><button type="button" class="chip" data-act="qdisc" data-v="all" aria-pressed="' + whole + '">' + L('الكل', 'All') + '</button>' + Object.keys(stages).sort().map(function (st) {
        return '<b class="xs muted d-block qb-stage">' + L('المرحلة ' + n(+st), 'Stage ' + st) + '</b><button type="button" class="chip" data-act="qdisc" data-v="st' + st + '" aria-pressed="' + (cur === 'st' + st) + '">' + L('كل مواد المرحلة', 'Whole stage') + '</button>' + stages[st].map(function (s) { return '<button type="button" class="chip" data-act="qdisc" data-v="' + esc(s.id) + '" aria-pressed="' + (cur === s.id) + '" dir="auto">' + esc(s.name) + '</button>'; }).join('');
      }).join('') + '</div>';
    } });
  }
  function qbLoading(msg) { return '<div class="empty glass card" data-key="qb-wait"><span class="ti">' + ic('quiz', 'xl') + '</span><h3>' + (msg || L('نحمّل الأسئلة…', 'Loading the questions…')) + '</h3></div>'; }
  function qbError() { return '<div class="empty glass card" data-key="qb-err"><span class="ti">' + ic('warn', 'xl') + '</span><h3>' + L('تعذّر تحميل بنك الأسئلة', 'Couldn’t load the question bank') + '</h3><p class="muted small">' + L('تحقق من الاتصال ثم أعد المحاولة.', 'Check your connection and retry.') + '</p><button type="button" class="gbtn" data-act="qb-retry">' + ic('refresh', 's') + L('إعادة المحاولة', 'Retry') + '</button></div>'; }
  function qbSync() { S.qb = QB.me || QB.blank(); }
  /* Returns a placeholder while live data loads (and starts the load), or '' when the set can be shown. */
  function qbWait(set) {
    if (!QB) return '';
    if (QB.state !== 'ok') { if (QB.state === 'error') return qbError(); QB.load().then(function () { qbSync(); render(); }); return qbLoading(); }
    if (!set) return '';
    if (set.locked) return '<div class="empty glass card"><span class="ti">' + ic('lock', 'xl') + '</span><h3>' + L('هذه المجموعة للمشتركين', 'This set is for subscribers') + '</h3><p class="muted small">' + L('فعّل اشتراك بنك الأسئلة بكود لتفتح كل المجموعات.', 'Activate the question-bank subscription with a code to open every set.') + '</p><a class="gbtn" href="#qbank">' + ic('key', 's') + L('صفحة الاشتراك', 'Subscription') + '</a></div>';
    if (set.live && !set.qs) { if (set.err) return qbError(); QB.loadSet(set.id).then(function () { render(); }); return qbLoading(); }
    if (set.type === 'review') {
      var miss = set.qs.filter(function (id) { return !QB.q(id) && !QB.gone[id]; });
      if (miss.length) { QB.ensure(miss).then(function () { render(); }); return qbLoading(); }
      set.qs = set.qs.filter(function (id) { return !!QB.q(id); });
    }
    return '';
  }
  /* question-bank subscription: one code (paid outside the platform) opens every locked set, with no time limit */
  function qbSubCard() {
    var c = QB.cat || {}, locked = QB.list().filter(function (x) { return x.locked; }).length;
    if (c.unlocked) return '<div class="alert k-green" data-key="qb-acc"><span class="ic">' + ic('checkc') + '</span><span class="t small">' + L('اشتراكك في بنك الأسئلة مفعّل: كل المجموعات والحالات مفتوحة لك.', 'Your question-bank subscription is active: every set and case is open to you.') + '</span></div>';
    if (!locked) return '';
    return '<section class="card glass stack qsub" id="qb-sub" data-key="qb-sub"><div class="row between wrap"><h2>' + ic('lock') + L('اشتراك بنك الأسئلة', 'Question-bank subscription') + '</h2>' + (c.price_text ? '<span class="pill k-gold plain" dir="auto">' + esc(c.price_text) + '</span>' : '') + '</div>' +
      '<p class="small muted">' + L(n(locked) + ' مجموعة مقفلة. اشتراك واحد يفتح كل البنك بلا مدة.', locked + ' locked sets. One subscription opens the whole bank, with no time limit.') + '</p>' +
      (c.pay_note ? '<p class="small qpay" dir="auto">' + ic('info', 's') + ' ' + esc(c.pay_note) + '</p>' : '') +
      '<div class="row fixed qcode"><div class="fld grow"><input id="qb-code" value="' + esc(S.qbCode || '') + '" placeholder="PQB-XXXX-XXXX-XXXX-XXXX" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40"></div><button type="button" class="gbtn" data-act="qb-redeem"' + (S.qbBusy ? ' disabled' : '') + '>' + ic('key', 's') + L('تفعيل', 'Activate') + '</button></div>' +
      (S.qbErr ? '<p class="err small" role="alert">' + ic('warn', 's') + esc(S.qbErr) + '</p>' : '') + '</section>';
  }
  function qbLive() {
    if (QB.state !== 'ok') return qbWait(null);
    var a = qbSubCard();
    return a + (QB.list().length ? qbankPage0() : '<section class="card glass lg soon-page center stack" data-key="qb-empty"><span class="soon-orb">' + ic('quiz', 'xl') + '</span><h1>' + L('بنك الأسئلة', 'Question bank') + '</h1><p class="muted">' + L('نضيف الآن أسئلة الصيدلة: أسئلة عامة، وأسئلة بنمط الوزاري، وحالات سريرية. ستظهر هنا فور نشرها.', 'Pharmacy questions are being added now: general questions, ministerial-style papers and clinical cases. They appear here as soon as they are published.') + '</p><a class="gbtn" href="#my">' + ic('book', 's') + L('كورساتي', 'My courses') + '</a></section>');
  }
  var QTYPES = [['general', ['عامة', 'General'], 'quiz'], ['ministerial', ['بأسلوب الوزاري', 'Ministerial-style'], 'review'], ['cases', ['حالات سريرية', 'Clinical cases'], 'stethoscope']];
  var LVL = [null, ['سهل', 'Easy', 'k-green'], ['متوسط', 'Medium', 'k-gold'], ['متقدم', 'Hard', 'k-rose']];
  function qbankPage() {
    if (QB) return qbLive();
    return '<section class="card glass lg soon-page center stack" data-key="soon"><span class="soon-orb">' + ic('quiz', 'xl') + '</span><span class="pill k-gold plain">' + ic('clock', 's') + L('قريباً', 'Coming soon') + '</span><h1>' + L('بنوك الأسئلة', 'Question banks') + '</h1><p class="muted">' + L('نجهّز بنك أسئلة عامة، وكيسات سريرية، وأسئلة وزارية مصنّفة حسب التخصص والمرحلة. سنبلغك عند الإطلاق.', 'We’re preparing a general bank, clinical cases and ministerial questions sorted by field and year. We’ll tell you at launch.') + '</p>' +
      '<div class="soon-list">' + SOON.map(function (x) { return '<div class="soon-i"><span class="tile-ic k-indigo">' + ic(x[0], 'l') + '</span><b>' + tx(x[1]) + '</b><span class="soon-pill">' + L('قريباً', 'Soon') + '</span></div>'; }).join('') + '</div>' +
      '<p class="small">' + ic('quiz', 's') + ' ' + L('حتى ذلك الحين، حلّ أسئلة كل محاضرة من تبويب «الأسئلة» تحت الفيديو.', 'Meanwhile, answer each lecture’s questions in the Questions tab under the video.') + '</p><a class="gbtn" href="#my">' + ic('book', 's') + L('كورساتي', 'My courses') + '</a></section>';
  }
  function qbankPage0() {
    var sets = QB ? QB.list().filter(function (x) { return x.type === S.qtype && qbMatch(x) && (!S.qlvl || x.lvl === +S.qlvl); }) : LEARN.sets.filter(function (x) { return x.type === S.qtype && (S.qdisc === 'all' || x.disc === S.qdisc || REF.groupOf[x.disc] === REF.groupOf[S.qdisc]) && (!S.qlvl || x.lvl === +S.qlvl); });
    var d = disc(S.qdisc), due = dueList().length, wrongAll = Object.keys(S.qb.wrong || {}).length, marks = (S.qb.marks || []).length;
    var nextDue = !due && wrongAll ? Math.max(1, Math.ceil((Math.min.apply(null, Object.keys(S.qb.wrong).map(function (k) { return S.qb.wrong[k].due; })) - Date.now()) / 864e5)) : 0;
    return '<div class="grid g3 qstats" data-key="qs">' + [['quiz', n(S.qb.ans), L('سؤال محلول', 'answered'), 'k-indigo'], ['checkc', S.qb.ans ? n(accuracy()) + '%' : '—', L('الدقة', 'accuracy'), 'k-green'], ['layers', n(Object.keys(S.qb.sets).length), L('مجموعات جرّبتها', 'sets tried'), 'k-gold']].map(function (s) { return '<div class="stat glass ' + s[3] + '"><span class="si">' + ic(s[0]) + '</span><span><span class="sv">' + s[1] + '</span><span class="sl d-block">' + s[2] + '</span></span></div>'; }).join('') + '</div>' +
      '<div class="grid g2 review-cards" data-key="rv">' +
      '<a class="rv glass fixed k-rose' + (due ? '' : ' off') + '" href="' + (due ? '#practice-mistakes' : '#qbank') + '"><span class="tile-ic">' + ic('refresh', 'l') + '</span><span class="grow"><b>' + L('مراجعة الأخطاء', 'Mistakes review') + '</b><span class="xs muted d-block">' + (due ? L(n(due) + ' سؤال مستحق اليوم', due + ' due today') : wrongAll ? L('القادم بعد ' + n(nextDue) + ' يوم', 'Next in ' + nextDue + ' days') : L('لا أخطاء بعد — ممتاز', 'No mistakes yet — great')) + '</span></span>' + (due ? '<span class="cnt hot num">' + n(due) + '</span>' : '') + '</a>' +
      '<a class="rv glass fixed k-gold' + (marks ? '' : ' off') + '" href="' + (marks ? '#practice-saved' : '#qbank') + '"><span class="tile-ic">' + ic('bookmark', 'l') + '</span><span class="grow"><b>' + L('أسئلتي المحفوظة', 'Saved questions') + '</b><span class="xs muted d-block">' + (marks ? L(n(marks) + ' سؤال', marks + ' questions') : L('احفظ أي سؤال بالنجمة', 'Star any question to save it')) + '</span></span></a></div>' +
      '<p class="xs muted">' + ic('info', 's') + ' ' + L('التكرار المتباعد: السؤال الذي تخطئ فيه يعود لك بعد يوم، ثم ٣ أيام، ثم أسبوع حتى يثبت.', 'Spaced repetition: a missed question comes back after 1 day, then 3, then 7, until it sticks.') + '</p>' +
      seg('qtype', S.qtype, QTYPES.map(function (q) { return [q[0], ic(q[2], 's') + tx(q[1])]; }), 'full tabs-seg') +
      '<div class="grid g2 qfilters">' + (QB ? qbSubjectDd() : dd({ id: 'qdisc', icon: d ? d.icon : 'cap', label: L('التخصص', 'Field'), value: d ? tx(d.name) : L('كل التخصصات', 'All fields'), panel: function () { return '<div class="dd-list chips-list"><button type="button" class="chip" data-act="qdisc" data-v="all" aria-pressed="' + (S.qdisc === 'all') + '">' + L('الكل', 'All') + '</button>' + REF.disciplines.filter(function (x) { return x.id !== 'other'; }).map(function (x) { return '<button type="button" class="chip" data-act="qdisc" data-v="' + x.id + '" aria-pressed="' + (S.qdisc === x.id) + '">' + tx(x.name) + '</button>'; }).join('') + '</div>'; } })) +
      '<div class="chips lvl fixed">' + [['', ['كل المستويات', 'All levels']], ['1', LVL[1]], ['2', LVL[2]], ['3', LVL[3]]].map(function (l2) { return '<button type="button" class="chip" data-act="qlvl" data-v="' + l2[0] + '" aria-pressed="' + ((S.qlvl || '') === l2[0]) + '">' + tx(l2[1]) + '</button>'; }).join('') + '</div></div>' +
      (S.qtype === 'ministerial' ? '<div class="alert k-gold"><span class="ic">' + ic('info') + '</span><div class="small">' + (QB ? L('أسئلة وزارية سابقة (2022 و2024) كما جمعتها مصادر طلابية، مع مفاتيح إجابات أُعيد التحقق منها بالحساب والمرجع. قد تختلف الصياغة قليلاً عن الورقة الأصلية، وليست أوراقاً رسمية صادرة عن الوزارة.', 'Past ministerial questions (2022 and 2024) as compiled by student sources, with answer keys re-checked by calculation and the textbook. Wording may differ slightly from the original paper; these are not official ministry documents.') : L('نماذج تحاكي أسلوب الأسئلة الوزارية وتوقيتها. ليست أوراقاً رسمية صادرة عن الوزارة.', 'Papers that imitate ministerial exam style and timing. They are not official ministry papers.')) + '</div></div>' : '') +
      '<div class="grid g2 qsets view-in" data-key="qt-' + S.qtype + S.qdisc + (S.qlvl || '') + '">' + (sets.length ? sets.map(function (x) {
        var r = S.qb.sets[x.id], lv = LVL[x.lvl];
        return '<article class="qset glass card" data-key="qs-' + x.id + '"><span class="qset-ic ' + (x.type === 'cases' ? 'k-rose' : x.type === 'ministerial' ? 'k-gold' : 'k-indigo') + '">' + ic(QTYPES.find(function (q) { return q[0] === x.type; })[2], 'l') + '</span><div class="grow stack"><div class="row wrap"><span class="tag">' + tx(x.subj) + '</span><span class="pill ' + lv[2] + ' plain">' + tx(lv) + '</span>' + (x.live && x.stage ? '<span class="tag">' + L('المرحلة ' + n(x.stage), 'Stage ' + x.stage) + '</span>' : '') + (x.outdated ? '<span class="pill k-slate plain" title="' + esc(x.curriculum || '') + '">' + ic('clock', 's') + L('منهج سابق', 'Previous curriculum') + '</span>' : '') + (x.year ? '<span class="tag num">' + n(x.year).replace(/[٬,]/g, '') + '</span>' : '') + '</div><h3 dir="auto">' + tx(x.t) + '</h3>' + (x.desc ? '<span class="xs muted d-block" dir="auto">' + esc(x.desc) + '</span>' : '') +
          '<span class="xs muted">' + L(n(qn(x)) + ' أسئلة · ' + n(exMin(x)) + ' دقيقة للامتحان', qn(x) + ' questions · ' + exMin(x) + ' min exam') + (x.cases ? ' · ' + L(n(x.cases) + ' حالة', x.cases + ' case' + (x.cases > 1 ? 's' : '')) : '') + (r ? ' · ' + L('أفضل نتيجة ', 'best ') + '<b class="num">' + n(r.best) + '%</b>' : '') + '</span>' + (r ? '<span class="bar"><i class="' + w5(r.best) + '"></i></span>' : '') +
          (x.locked ? '<div class="row fixed"><span class="pill k-gold plain">' + ic('lock', 's') + L('للمشتركين', 'Subscribers') + '</span><button type="button" class="btn sm" data-act="qb-sub">' + ic('key', 's') + L('فعّل الاشتراك', 'Subscribe') + '</button></div>' :
          '<div class="row fixed"><a class="gbtn sm" href="#practice-' + x.id + '">' + ic('play', 's') + L('تدريب', 'Practice') + '</a>' + (noExam(x) ? '' : '<a class="btn sm" href="#exam-' + x.id + '">' + ic('clock', 's') + L('امتحان', 'Exam') + '</a>') + '</div>') + '</div></article>';
      }).join('') : '<div class="empty glass card"><span class="ti">' + ic('quiz', 'xl') + '</span><h3>' + L('لا توجد مجموعات بهذه الفلاتر', 'No sets match these filters') + '</h3><p class="muted small">' + (QB ? L('نضيف أسئلة جديدة باستمرار. جرّب نوعاً أو مادة أخرى.', 'New questions are added all the time. Try another type or subject.') : L('سيضيف الأساتذة أسئلة جديدة باستمرار.', 'Instructors add new questions all the time.')) + '</p></div>') + '</div>' +
      (QB ? '' : '<p class="xs muted center">' + L('أسئلة نموذجية للمعاينة. بنك الأسئلة الكامل يُبنى مع الأساتذة.', 'Sample questions for the preview. The full bank is built with instructors.') + '</p>');
  }
  /* ---------- question card (single, true/false and select-all), staged clinical cases ---------- */
  var LET = function (k) { return (S.lang === 'ar' ? 'أبجدهوز' : 'ABCDEFG').charAt(k); };
  function ansOf(q) { return q.answer || [q.a]; }
  function isMulti(q) { return q.kind === 'multi'; }
  function samePicks(a, b) { if (!a || !b || a.length !== b.length) return false; var x = a.slice().sort(), y = b.slice().sort(); return x.every(function (v, i) { return v === y[i]; }); }
  function qmd(t) { return md(String(t || '')); }
  function figHtml(f) { return f && f.src ? '<figure class="qfig"><button type="button" class="qfig-b" data-act="qfig" aria-label="' + L('تكبير الصورة', 'Enlarge figure') + '"><img src="/api/qbank/figure?id=' + encodeURIComponent(f.src) + '" alt="' + esc(f.caption || '') + '" loading="lazy" decoding="async"></button>' + (f.caption ? '<figcaption class="xs muted" dir="auto">' + esc(f.caption) + '</figcaption>' : '') + '</figure>' : ''; }
  /* the case as the student sees it at this step: presentation, then everything revealed by earlier steps */
  function caseBlock(q, setQs, upto) {
    var c = q.case, d = c.data || {}, out = '<section class="card glass qcase stack" data-key="qc-' + esc(c.id || q.id) + '"><div class="row between wrap"><span class="pill k-rose plain">' + ic('stethoscope', 's') + L('الحالة', 'Case') + '</span>' + (d.system ? '<span class="tag">' + esc(d.system) + '</span>' : '') + '</div>' +
      '<div class="small qtext" dir="auto">' + qmd(c.body) + '</div>';
    if (d.vitals && d.vitals.length) out += '<div class="qvit fixed">' + d.vitals.map(function (v) { return '<span class="qv' + (v[2] ? ' hot' : '') + '"><b>' + esc(v[0]) + '</b><bdi>' + esc(v[1]) + '</bdi></span>'; }).join('') + '</div>';
    if (d.labs && d.labs.length) out += '<div class="qlabs" role="table" aria-label="' + L('التحاليل', 'Labs') + '"><div class="ql h" role="row"><span>' + L('التحليل', 'Test') + '</span><span>' + L('النتيجة', 'Result') + '</span><span>' + L('الطبيعي', 'Normal') + '</span></div>' + d.labs.map(function (r) { var fl = r[3] === 'H' ? ' hi' : r[3] === 'L' ? ' lo' : ''; return '<div class="ql' + fl + '" role="row"><span>' + esc(r[0]) + '</span><span><bdi>' + esc(r[1]) + '</bdi>' + (fl ? ' <b class="flag">' + (r[3] === 'H' ? '↑' : '↓') + '</b>' : '') + '</span><span class="muted"><bdi>' + esc(r[2] || '') + '</bdi></span></div>'; }).join('') + '</div>';
    if (d.meds && d.meds.length) out += '<div class="qmeds"><b class="small">' + ic('pill', 's') + L('أدوية المريض', 'Current medicines') + '</b><ul>' + d.meds.map(function (m) { return '<li dir="auto">' + esc(m) + '</li>'; }).join('') + '</ul></div>';
    (d.figures || []).forEach(function (f) { out += figHtml(f); });
    for (var k = 0; k < upto; k++) { var p = qById(setQs[k]), rv = p && p.step && p.step.reveal; if (rv && (rv.text || (rv.figures || []).length)) out += '<div class="qreveal stack"><span class="pill k-sky plain">' + ic('info', 's') + L('معلومات جديدة', 'New information') + '</span>' + (rv.text ? '<div class="small qtext" dir="auto">' + qmd(rv.text) + '</div>' : '') + (rv.figures || []).map(figHtml).join('') + '</div>'; }
    return out + '</section>';
  }
  function qCard(q, answered, picked, mode, sel) {
    var marked = (S.qb.marks || []).indexOf(q.id) >= 0, ans = ansOf(q), multi = isMulti(q), cur = mode === 'exam' ? (picked || []) : (sel || []);
    var tags = (q.step && q.step.title ? '<span class="tag k-rose"><bdi>' + esc(q.step.title) + '</bdi>' + (q.step.points ? ' · <bdi>' + L(n(q.step.points) + ' نقاط', q.step.points + ' pts') + '</bdi>' : '') + '</span>' : q.topic ? '<span class="tag" dir="auto">' + esc(q.topic) + '</span>' : '') + (q.lvl && LVL[q.lvl] ? '<span class="pill ' + LVL[q.lvl][2] + ' plain">' + tx(LVL[q.lvl]) + '</span>' : '');
    return '<div class="card glass lg stack">' + (tags ? '<div class="row wrap qtags">' + tags + '</div>' : '') + '<div class="row fixed top-al"><h2 class="q grow" dir="auto">' + tx(q.q) + '</h2><button type="button" class="ibtn sm star' + (marked ? ' on' : '') + '" data-act="qmark" data-v="' + q.id + '" aria-pressed="' + marked + '" aria-label="' + L('حفظ السؤال', 'Save question') + '">' + ic('star') + '</button></div>' +
      (multi && !answered ? '<p class="xs muted">' + ic('checkc', 's') + L('اختر كل الإجابات الصحيحة ثم اضغط «تحقّق».', 'Select every correct answer, then tap “Check”.') + '</p>' : '') + (q.step && q.step.figure ? figHtml(q.step.figure) : '') +
      '<div class="answers' + (multi ? ' multi' : '') + '">' + q.o.map(function (o, k) {
        var on = cur.indexOf(k) >= 0, right = ans.indexOf(k) >= 0, mine = answered && picked && picked.indexOf(k) >= 0;
        var cls = mode === 'exam' ? (on ? ' sel' : '') : answered ? (right ? ' right' : mine ? ' wrong' : ' dim') : on ? ' sel' : '';
        return '<button type="button" class="ans' + cls + '" data-act="' + (mode === 'exam' ? 'ex-pick' : 'answer') + '" data-v="' + k + '"' + (answered && mode !== 'exam' ? ' disabled' : '') + (multi ? ' aria-pressed="' + (answered ? !!mine : on) + '"' : '') + '><span class="ans-k">' + (multi && on && !answered ? ic('check', 's') : LET(k)) + '</span><span class="grow" dir="auto">' + tx(o) + '</span>' + (mode !== 'exam' && answered && right ? ic('checkc') : mode !== 'exam' && mine ? ic('xc') : '') + '</button>';
      }).join('') + '</div>' + (multi && !answered && mode !== 'exam' ? '<button type="button" class="gbtn full" data-act="answer-check"' + (cur.length ? '' : ' disabled') + '>' + ic('checkc', 's') + L('تحقّق', 'Check') + '</button>' : '') + '</div>';
  }
  /* after answering: why the pick was wrong, why the answer is right, the key point, every option, the source */
  function explainBlock(q, picked) {
    var ans = ansOf(q), ok = samePicks(picked, ans), rat = q.rat, out = '';
    var head = ok ? L('إجابة صحيحة', 'Correct') : L('الإجابة الصحيحة: ', 'Correct answer: ') + ans.map(function (k) { return '<bdi>' + LET(k) + ') ' + esc(tx(q.o[k])) + '</bdi>'; }).join(' · ');
    if (!ok && rat) picked.filter(function (k) { return ans.indexOf(k) < 0 && rat[k]; }).forEach(function (k) { out += '<div class="qx bad"><b class="small">' + L('لماذا «' + LET(k) + '» خطأ', 'Why “' + LET(k) + '” is wrong') + '</b><div class="small" dir="auto">' + qmd(rat[k]) + '</div></div>'; });
    var why = rat ? ans.map(function (k) { return rat[k]; }).filter(Boolean).join('\n') : (q.why ? tx(q.why) : '');
    if (why) out += '<div class="qx good"><b class="small">' + L('شرح الإجابة الصحيحة', 'Why the answer is right') + '</b><div class="small" dir="auto">' + qmd(why) + '</div></div>';
    if (q.pearl) out += '<div class="qx pearl"><b class="small">' + ic('sparkle', 's') + L('معلومة مهمة', 'Key point') + '</b><div class="small" dir="auto">' + qmd(q.pearl) + '</div></div>';
    if (rat && rat.length) out += dd({ id: 'qall-' + q.id, icon: 'list', k: 'k-slate', value: L('شرح كل الخيارات', 'Every option explained'), panel: function () { return '<div class="stack qall">' + q.o.map(function (o, k) { return '<div class="qall-i' + (ans.indexOf(k) >= 0 ? ' ok' : '') + '"><b class="small" dir="auto">' + LET(k) + ') ' + tx(o) + '</b>' + (rat[k] ? '<div class="xs" dir="auto">' + qmd(rat[k]) + '</div>' : '') + '</div>'; }).join('') + '</div>'; } });
    if (q.ref) out += '<p class="xs muted" dir="auto">' + ic('book', 's') + ' ' + esc(q.ref) + '</p>';
    if (!ok) out += '<p class="xs muted">' + L('سيعود هذا السؤال لك غداً في «مراجعة الأخطاء».', 'This question will come back tomorrow in Mistakes review.') + '</p>';
    return '<div class="alert ' + (ok ? 'k-green' : 'k-rose') + ' explain"><span class="ic">' + ic(ok ? 'checkc' : 'info') + '</span><div class="grow stack"><b>' + head + '</b>' + out + '</div></div>';
  }
  function grade(pc) { return pc >= 90 ? L('ممتاز', 'Excellent') : pc >= 80 ? L('جيد جداً', 'Very good') : pc >= 70 ? L('جيد', 'Good') : pc >= 50 ? L('مقبول', 'Pass') : L('يحتاج مراجعة', 'Needs review'); }
  function reportDd(q) {
    return dd({ id: 'rep-' + q.id, icon: 'warn', k: 'k-slate', value: L('أبلغ عن خطأ في السؤال', 'Report a problem with this question'), panel: function () { return '<div class="dd-list chips-list">' + [['الإجابة خاطئة', 'Wrong answer', 'wrong'], ['السؤال غير واضح', 'Unclear question', 'unclear'], ['خطأ إملائي', 'Typo', 'typo'], ['خارج المنهج', 'Out of syllabus', 'other']].map(function (r) { return '<button type="button" class="chip" data-act="qreport" data-v="' + q.id + '|' + r[2] + '">' + tx(r) + '</button>'; }).join('') + '</div>'; } });
  }
  function practicePage(id) {
    var set = getSet(id), wait = qbWait(set); if (wait) return wait; if (!set) return notFound();
    if (!S.prac || S.prac.set !== id) S.prac = { set: id, qs: set.qs.slice(), i: 0, picked: null, sel: [], right: 0, pts: 0, max: 0, picks: {}, t0: Date.now() };
    var P = S.prac, total = P.qs.length, isCase = set.type === 'cases';
    if (!total) return '<div class="empty glass card"><span class="ti">' + ic('checkc', 'xl') + '</span><h3>' + L('لا أسئلة هنا الآن', 'Nothing here right now') + '</h3><a class="gbtn" href="#qbank">' + L('بنك الأسئلة', 'Question bank') + '</a></div>';
    if (P.i >= total) {
      var pc = isCase && P.max ? Math.round(P.pts / P.max * 100) : Math.round(P.right / total * 100), first = qById(P.qs[0]), summ = isCase && first && first.case && first.case.data && first.case.data.summary || [];
      return '<section class="card glass lg result center stack" data-key="res-' + id + '">' + orb(pc >= 80 ? 'happy' : pc >= 50 ? 'idle' : 'surprised', 'res-orb', 'res-orb') + ring(pc, 120) + '<h1>' + grade(pc) + '</h1><p class="muted">' + (isCase && P.max ? L('النقاط ', 'Points ') + '<bdi class="num">' + n(P.pts) + ' / ' + n(P.max) + '</bdi> · ' : '') + L(n(P.right) + ' من ' + n(total) + ' إجابة صحيحة', P.right + ' of ' + total + ' correct') + '</p>' +
        '<div class="row fixed center-row"><button type="button" class="btn" data-act="prac-again">' + ic('refresh', 's') + L('أعد من البداية', 'Start again') + '</button><a class="gbtn" href="#qbank">' + ic('quiz', 's') + L('بنك الأسئلة', 'Question bank') + '</a></div></section>' +
        (summ.length ? '<section class="card glass stack" data-key="res-sum"><h2>' + ic('book') + L('خلاصة الحالة', 'Case summary') + '</h2><ul class="qsum">' + summ.map(function (x) { return '<li dir="auto">' + qmd(x) + '</li>'; }).join('') + '</ul></section>' : '');
    }
    var q = qById(P.qs[P.i]), answered = P.picked !== null;
    var steps = ''; if (total <= 20) { for (var j = 0; j < total; j++) steps += '<i class="' + (j < P.i ? 'on' : j === P.i ? 'now' : '') + '"></i>'; }
    return '<section class="prac stack" data-key="pq-' + id + '-' + P.i + '"><div class="row between"><span class="tag" dir="auto">' + tx(set.t) + '</span><span class="small muted num">' + (isCase ? L('الدفعة ', 'Step ') : '') + n(P.i + 1) + ' / ' + n(total) + (isCase && P.max ? ' · ' + n(P.pts) + '/' + n(P.max) + L(' نقطة', ' pts') : '') + '</span></div>' + (steps ? '<div class="hsteps fixed">' + steps + '</div>' : '<span class="bar" role="progressbar" aria-valuenow="' + (P.i + 1) + '" aria-valuemax="' + total + '"><i class="' + w5(Math.round(P.i / total * 100)) + '"></i></span>') +
      (q.case ? caseBlock(q, P.qs, P.i) : '') + qCard(q, answered, P.picked, 'practice', P.sel) +
      (answered ? explainBlock(q, P.picked) +
        '<div class="row fixed"><a class="btn sm" href="#assistant" data-act="ask-ai" data-v="' + q.id + '">' + ic('sparkle', 's') + L('اشرحه لي أكثر', 'Explain more') + '</a><span class="grow"></span><button type="button" class="gbtn" data-act="next-q">' + (P.i + 1 < total ? (isCase ? L('الدفعة التالية', 'Next step') : L('السؤال التالي', 'Next question')) : L('النتيجة', 'See result')) + ic('arrow', 'dir') + '</button></div>' + reportDd(q) : '') + '</section>';
  }
  /* timed exam: no feedback until submit, question grid, flags */
  var EX = null, exTimer = null;
  function examPage(id) {
    var set = getSet(id), wait = qbWait(set); if (wait) return wait; if (!set || !set.qs.length || noExam(set)) return notFound();
    if (!EX || EX.set !== id) { EX = { set: id, qs: set.qs.slice(), ans: {}, flags: {}, i: 0, start: Date.now(), dur: exMin(set) * 60000, done: false, confirm: false }; startExTimer(); }
    var total = EX.qs.length;
    if (EX.done) {
      var right = EX.qs.filter(function (qid) { return samePicks(EX.ans[qid], ansOf(qById(qid))); }).length, pc = Math.round(right / total * 100), used = Math.min(EX.dur, EX.end - EX.start);
      return '<section class="card glass lg result center stack" data-key="exr-' + id + '">' + ring(pc, 120) + '<h1>' + L('نتيجة الامتحان', 'Exam result') + '</h1><p class="muted">' + L(n(right) + ' من ' + n(total) + ' · الوقت ' + clock(used / 1000), right + ' of ' + total + ' · time ' + clock(used / 1000)) + '</p><div class="row fixed center-row"><a class="btn" href="#qbank">' + L('بنك الأسئلة', 'Question bank') + '</a><button type="button" class="gbtn" data-act="ex-again">' + ic('refresh', 's') + L('امتحان جديد', 'New attempt') + '</button></div></section>' +
        '<section class="stack" data-key="exrev"><h2>' + L('مراجعة الإجابات', 'Review answers') + '</h2>' + EX.qs.map(function (qid, k) { var q = qById(qid), a = EX.ans[qid], ok = samePicks(a, ansOf(q)); return dd({ id: 'exr-' + k, icon: ok ? 'checkc' : 'xc', k: ok ? 'k-green' : 'k-rose', label: L('السؤال ', 'Question ') + n(k + 1), value: tx(q.q), panel: function () { return '<p class="small" dir="auto"><b>' + L('إجابتك: ', 'Your answer: ') + '</b>' + (!a || !a.length ? L('لم تُجب', 'Not answered') : a.map(function (x) { return LET(x) + ') ' + tx(q.o[x]); }).join(' · ')) + '</p>' + explainBlock(q, a || []); } }); }).join('') + '</section>';
    }
    var q = qById(EX.qs[EX.i]), left = Math.max(0, EX.dur - (Date.now() - EX.start)), answeredN = Object.keys(EX.ans).filter(function (k) { return EX.ans[k] && EX.ans[k].length; }).length;
    return '<section class="exam stack" data-key="ex-' + id + '"><div class="exbar glass fixed"><span class="grow"><b class="small d-block">' + tx(set.t) + '</b><span class="xs muted">' + L('أجبت ' + n(answeredN) + ' من ' + n(total), answeredN + ' of ' + total + ' answered') + '</span></span><span class="extime num' + (left < 60000 ? ' low' : '') + '" id="ex-time">' + clock(left / 1000) + '</span></div>' +
      '<div class="exgrid fixed">' + EX.qs.map(function (qid, k) { return '<button type="button" class="exn num' + (k === EX.i ? ' now' : '') + (EX.ans[qid] && EX.ans[qid].length ? ' ans' : '') + (EX.flags[qid] ? ' flag' : '') + '" data-act="ex-go" data-v="' + k + '" aria-label="' + L('السؤال ', 'Question ') + (k + 1) + '">' + n(k + 1) + '</button>'; }).join('') + '</div>' +
      '<div data-key="exq-' + EX.i + '" class="view-in">' + qCard(q, false, EX.ans[q.id], 'exam') + '</div>' +
      '<div class="row fixed"><button type="button" class="btn sm' + (EX.flags[q.id] ? ' on-flag' : '') + '" data-act="ex-flag" aria-pressed="' + !!EX.flags[q.id] + '">' + ic('pin', 's') + L('للمراجعة', 'Flag') + '</button><span class="grow"></span>' +
      (EX.i > 0 ? '<button type="button" class="btn sm" data-act="ex-go" data-v="' + (EX.i - 1) + '">' + ic('back', 'dir s') + L('السابق', 'Prev') + '</button>' : '') +
      (EX.i < total - 1 ? '<button type="button" class="gbtn sm" data-act="ex-go" data-v="' + (EX.i + 1) + '">' + L('التالي', 'Next') + ic('arrow', 'dir s') + '</button>' : '') + '</div>' +
      (EX.confirm ? '<div class="alert k-gold"><span class="ic">' + ic('warn') + '</span><div class="grow small"><b>' + L('تسليم الامتحان؟', 'Submit the exam?') + '</b> ' + (answeredN < total ? L('لم تُجب على ' + n(total - answeredN) + ' أسئلة.', (total - answeredN) + ' unanswered.') : L('أجبت على كل الأسئلة.', 'All questions answered.')) + '<div class="row fixed mt"><button type="button" class="btn sm" data-act="ex-cancel">' + L('رجوع', 'Back') + '</button><button type="button" class="gbtn sm" data-act="ex-submit">' + L('نعم، سلّم', 'Yes, submit') + '</button></div></div></div>'
        : '<button type="button" class="obtn full" data-act="ex-confirm">' + ic('send', 's') + L('تسليم الامتحان', 'Submit exam') + '</button>') + '</section>';
  }
  function startExTimer() { clearInterval(exTimer); exTimer = setInterval(function () { if (!EX || EX.done) { clearInterval(exTimer); return; } var left = EX.dur - (Date.now() - EX.start), t = $('#ex-time'); if (t) { t.textContent = clock(Math.max(0, left) / 1000); t.classList.toggle('low', left < 60000); } if (left <= 0) { submitExam(); render(); } }, 500); }
  function submitExam() {
    EX.done = true; EX.end = Date.now(); clearInterval(exTimer);
    var right = 0, picks = {}; EX.qs.forEach(function (qid) { var q = qById(qid), a = EX.ans[qid], ok = samePicks(a, ansOf(q)); if (ok) right++; if (a && a.length) { recordAnswer(q, ok); picks[qid] = a.slice(); } });
    if (QB && QB.set(EX.set)) { var exSet = EX.set; QB.attempt(exSet, 'exam', picks, Math.min(86400, Math.round((EX.end - EX.start) / 1000))).then(function (r) { if (!r || !r.ok) say('k-gold', 'info', L('لم تُحفظ نتيجة الامتحان على الخادم (الاتصال). نتيجتك ظاهرة هنا.', 'The exam result wasn’t saved to the server (connection). It is shown here.')); }); }
    var pc = Math.round(right / EX.qs.length * 100), prev = S.qb.sets[EX.set]; S.qb.sets[EX.set] = { best: Math.max(pc, prev ? prev.best : 0), last: pc }; saveQb(); haptic('ok');
  }

  /* ---------- AI assistant (interface preview) with animated orb ---------- */
  /* Pharmosia orb: a 3D glass character (tilts toward the pointer, floats, blinks, reacts) */
  function orb(state, cls, key) {
    var big = / (big|xl)/.test(' ' + (cls || '')), small = / av/.test(' ' + (cls || ''));
    return '<span class="aio ' + (cls || '') + '" data-state="' + (state || 'idle') + '"' + (key ? ' data-key="' + key + '"' : '') + ' data-orb role="img" aria-label="' + L('المساعد الذكي', 'AI assistant') + '">' +
      (big ? '<span class="shade"></span><span class="rings"><i></i><i></i></span><span class="motes">' + '<i></i>'.repeat(6) + '</span>' : '') +
      '<span class="glow"></span><span class="body"><span class="ball">' + (small ? '' : '<span class="swirl"></span>') + '<span class="tint"></span></span><span class="frost"></span><span class="eyes"><span class="eye"><i></i></span><span class="eye"><i></i></span></span><span class="mouth"></span>' + (small ? '' : '<span class="tdots"><i></i><i></i><i></i></span>') + '</span>' +
      '<span class="ripple"></span><span class="ping"></span>' + (small ? '' : '<span class="fx">' + '<i></i>'.repeat(10) + '</span>') + '</span>';
  }
  var REACTS = ['laugh', 'wink', 'cheer', 'excited', 'confused', 'bigwin'];
  function react(o, name) { if (!o) return; name = name || REACTS[Math.floor(Math.random() * REACTS.length)]; o.dataset.react = ''; void o.offsetWidth; o.dataset.react = name; clearTimeout(o._rt); o._rt = setTimeout(function () { o.dataset.react = ''; }, name === 'tap' ? 520 : 1400); }

  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }
  var AI_LIMIT = 20;
  var AIMODES = [['explain', 'book', ['اشرح', 'Explain']], ['summary', 'text', ['لخّص', 'Summarise']], ['quiz', 'quiz', ['اختبرني', 'Quiz me']], ['plan', 'cal', ['خطة دراسة', 'Study plan']]];
  function aiUsed() { var d = S.aiUse || {}; return d.day === today() ? d.n : 0; }
  function assistantPage() {
    var empty = !S.chat.length, used = aiUsed(), last = S.chat[S.chat.length - 1], st = S.aiState || (last && last.typing ? 'thinking' : 'idle');
    var sparks = ''; for (var i = 0; i < 7; i++) sparks += '<i class="spark sp' + i + '"></i>';
    return '<section class="ai glass fixed" data-key="ai"><div class="ai-head">' + orb(st, 'sm', 'ai-head-orb') + '<div class="grow"><h2>' + L('المساعد الذكي', 'AI assistant') + '</h2><span class="xs muted">' + (st === 'thinking' ? L('يفكّر…', 'Thinking…') : st === 'listening' ? L('يستمع إليك…', 'Listening…') : L('جاهز لمساعدتك', 'Ready to help')) + '</span></div><span class="pill k-violet plain">' + L('معاينة', 'Preview') + '</span>' + (empty ? '' : '<button type="button" class="ibtn sm" data-act="ai-clear" aria-label="' + L('محادثة جديدة', 'New chat') + '">' + ic('refresh', 's') + '</button>') + '</div>' +
      '<div class="ai-log" id="ai-log" aria-live="polite">' + (empty ? '<div class="ai-hero"><div class="ai-stage">' + sparks + orb(st, '', 'ai-hero-orb') + '</div><h3>' + L('أهلاً ' + esc(firstName()) + '، أنا مساعدك الدراسي', 'Hi ' + esc(firstName()) + ', I’m your study assistant') + '</h3><p class="small muted">' + L('اختر ما تريد، أو اكتب سؤالك، أو اضغط الميكروفون وتكلّم.', 'Pick a mode, type a question, or tap the mic and talk.') + '</p>' +
        '<div class="ai-modes">' + AIMODES.map(function (m) { return '<button type="button" class="chip" data-act="ai-mode" data-v="' + m[0] + '" aria-pressed="' + (S.aimode === m[0]) + '">' + ic(m[1], 's') + tx(m[2]) + '</button>'; }).join('') + '</div>' +
        '<div class="ai-sug">' + LEARN.prompts.map(function (p, k) { return '<button type="button" class="ai-chip glass" data-act="ai-prompt" data-v="' + k + '">' + ic(['book', 'text', 'quiz', 'cal'][k], 's') + tx(p.t) + '</button>'; }).join('') + '</div></div>'
        : S.chat.map(function (m, k) { var lastAi = m.who === 'ai' && k === S.chat.length - 1; return '<div class="msg ' + m.who + '" data-key="m' + k + '">' + (m.who === 'ai' ? orb(m.typing ? 'thinking' : lastAi && S.aiState === 'speaking' ? 'speaking' : 'idle', '', 'mo' + k) : '') + '<div class="bubble">' + (m.typing ? '<span class="typing"><i></i><i></i><i></i></span>' : md(m.t)) + (m.link ? '<a class="btn sm ai-link" href="' + m.link[0] + '">' + ic('arrow', 'dir s') + tx(m.link[1]) + '</a>' : '') + '</div></div>'; }).join('')) + '</div>' +
      (empty ? '' : '<div class="ai-modes in-chat">' + AIMODES.map(function (m) { return '<button type="button" class="chip sm" data-act="ai-mode" data-v="' + m[0] + '" aria-pressed="' + (S.aimode === m[0]) + '">' + ic(m[1], 's') + tx(m[2]) + '</button>'; }).join('') + '</div>') +
      '<form class="ai-input fixed" data-form="ai"><button type="button" class="ibtn mic' + (S.aiState === 'listening' ? ' on' : '') + '" data-act="mic" aria-label="' + L('تكلّم', 'Speak') + '" aria-pressed="' + (S.aiState === 'listening') + '">' + ic('live') + '</button><div class="fld grow"><input id="ai-q" placeholder="' + tx({ explain: ['اطلب شرح أي مفهوم…', 'Ask me to explain anything…'], summary: ['الصق نصاً أو اذكر محاضرة لألخّصها…', 'Paste text or name a lecture to summarise…'], quiz: ['اذكر المادة لأختبرك…', 'Name a subject to be quizzed on…'], plan: ['متى امتحانك وما المواد؟', 'When is your exam and which subjects?'] }[S.aimode]) + '" autocomplete="off" enterkeyhint="send" maxlength="500"' + (used >= AI_LIMIT ? ' disabled' : '') + '></div><button type="submit" class="gbtn ai-send" aria-label="' + L('إرسال', 'Send') + '"' + (used >= AI_LIMIT ? ' disabled' : '') + '>' + ic('send') + '</button></form>' +
      '<div class="ai-meta"><span>' + ic('info', 's') + ' ' + L('للتعلّم فقط، وليس استشارة طبية. قد يخطئ — راجع أستاذك.', 'For learning only, not medical advice. It can be wrong — check with your instructor.') + '</span><span class="num nowrap">' + n(used) + ' / ' + n(AI_LIMIT) + ' ' + L('اليوم', 'today') + '</span></div></section>';
  }
  function aiReply(text, preset, opt) {
    opt = opt || {};
    if (opt.qid) { var q = qById(opt.qid); if (!q) return { t: '' }; return { t: '**' + tx(q.q) + '**\n\n' + L('الإجابة الصحيحة: ', 'Correct answer: ') + '**' + tx(q.o[q.a]) + '**\n\n' + tx(q.why) + '\n\n' + L('نصيحة: أعد حل السؤال بعد يوم واحد ليثبت في ذاكرتك — سيظهر لك تلقائياً في «مراجعة الأخطاء».', 'Tip: retry it tomorrow so it sticks — it will appear in Mistakes review.'), link: ['#qbank', ['افتح بنك الأسئلة', 'Open question bank']] }; }
    if (opt.lesson) { var c = course(opt.lesson.c); return { t: L('**اختبار سريع من الدرس: ' + tx(opt.lesson.t) + '**\n\nسأختار لك أسئلة من مادة ' + tx(disc(c.disc).name) + ' تناسب هذا الدرس. ابدأ التدريب وستُحفظ نتيجتك في «تقدّمي».', '**Quick quiz from: ' + tx(opt.lesson.t) + '**\n\nI picked questions from ' + tx(disc(c.disc).name) + ' that match this lesson. Start practising — your score goes to My progress.'), link: ['#practice-' + (LEARN.sets.find(function (x) { return x.disc === c.disc; }) || LEARN.sets[0]).id, ['ابدأ الاختبار', 'Start the quiz']] }; }
    if (preset != null) return { t: tx(LEARN.prompts[preset].r), link: preset === 2 ? ['#qbank', ['تدرّب في بنك الأسئلة', 'Practise in the question bank']] : preset === 3 ? ['#progress', ['أضف مواعيد امتحاناتك', 'Add your exam dates']] : null };
    var low = text.toLowerCase();
    var hit = /وارفارين|warfarin/.test(low) ? 0 : /حرائك|pharmacokin|adme/.test(low) ? 1 : /اختبر|quiz|سؤال/.test(low) ? 2 : /خطة|plan|جدول/.test(low) ? 3 : null;
    if (hit != null) return aiReply('', hit);
    var mode = { explain: ['شرح', 'an explanation'], summary: ['ملخصاً', 'a summary'], quiz: ['أسئلة تدريبية', 'practice questions'], plan: ['خطة دراسة', 'a study plan'] }[S.aimode];
    return { t: L('هذه معاينة لواجهة المساعد. في النسخة الحية سأعطيك ' + mode[0] + ' عن «' + text.trim().slice(0, 60) + '» اعتماداً على محاضرات أستاذك وملفات كورساتك، مع ذكر المصدر والدقيقة.', 'This is a preview of the assistant. In the live app I’ll give you ' + mode[1] + ' on “' + text.trim().slice(0, 60) + '” from your instructor’s lectures and course files, citing the source and timestamp.') };
  }
  function aiSend(text, preset, opt) {
    if (!text || !text.trim()) return;
    if (aiUsed() >= AI_LIMIT) { say('k-gold', 'info', L('وصلت للحد اليومي للمعاينة. يتجدد غداً.', 'You’ve reached today’s preview limit. It resets tomorrow.')); return; }
    S.aiUse = { day: today(), n: aiUsed() + 1 }; lset('aiUse', S.aiUse);
    S.chat.push({ who: 'mine', t: text.trim() }); S.chat.push({ who: 'ai', typing: true }); S.aiState = 'thinking';
    if (S.route.name === 'assistant') { render(); scrollChat(); } haptic();
    setTimeout(function () {
      var r = aiReply(text, preset, opt);
      S.chat[S.chat.length - 1] = { who: 'ai', t: r.t, link: r.link || null }; lset('chat', S.chat.slice(-30)); S.aiState = 'speaking';
      render(); scrollChat(); haptic('ok');
      setTimeout(function () { if (S.aiState === 'speaking') { S.aiState = null; render(); } }, 1600);
    }, 1100);
  }
  function scrollChat() { var l = $('#ai-log'); if (l) l.scrollTo({ top: l.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }); }
  /* voice input (where the browser supports it) */
  var rec = null;
  function mic() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { say('k-sky', 'info', L('الإدخال الصوتي غير مدعوم في هذا المتصفح. جرّب Chrome على أندرويد.', 'Voice input isn’t supported in this browser. Try Chrome on Android.')); return; }
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = S.lang === 'ar' ? 'ar-IQ' : 'en-US'; rec.interimResults = true;
    S.aiState = 'listening'; render(); haptic();
    rec.onresult = function (e) { var t = ''; for (var i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; var inp = $('#ai-q'); if (inp) inp.value = t; };
    rec.onend = function () { rec = null; S.aiState = null; render(); var inp = $('#ai-q'); if (inp && inp.value.trim()) { var v = inp.value; inp.value = ''; aiSend(v); } };
    rec.onerror = function () { rec = null; S.aiState = null; render(); };
    try { rec.start(); } catch (x) { rec = null; S.aiState = null; render(); }
  }
  /* orbs look around, follow the pointer, and react to taps */
  var lookT, px = null;
  function lookAll(x, y) { document.querySelectorAll('[data-orb]').forEach(function (o) { var r = o.getBoundingClientRect(), dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2), d = Math.max(1, Math.hypot(dx, dy)); o.style.setProperty('--ex', (dx / d * Math.min(1, d / 220)).toFixed(2)); o.style.setProperty('--ey', (dy / d * Math.min(1, d / 220)).toFixed(2)); }); }
  document.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; px = [e.clientX, e.clientY]; clearTimeout(lookT); lookAll(e.clientX, e.clientY); lookT = setTimeout(function () { px = null; }, 2500); }, { passive: true });
  setInterval(function () { if (px || document.hidden) return; document.querySelectorAll('[data-orb]').forEach(function (o) { o.style.setProperty('--ex', (Math.random() * 1.6 - 0.8).toFixed(2)); o.style.setProperty('--ey', (Math.random() * 1.2 - 0.5).toFixed(2)); }); }, 2600);
  // tap: squash + ripple from the touch point; every few taps a playful surprise; holding sends ripple after ripple
  var taps = 0;
  function poke(o, e) {
    if (e && e.clientX != null) { var r = o.getBoundingClientRect(); o.style.setProperty('--rx', Math.round((e.clientX - r.left) / r.width * 100) + '%'); o.style.setProperty('--ry', Math.round((e.clientY - r.top) / r.height * 100) + '%'); }
    taps++; react(o, taps % 5 === 0 ? null : 'tap'); haptic('ok');
  }
  document.addEventListener('pointerdown', function (e) {
    var o = e.target.closest && e.target.closest('[data-orb]'); if (!o) return;
    clearTimeout(o._hold); o._hold = setTimeout(function () { o.classList.add('hold'); }, 450);
    var up = function () { clearTimeout(o._hold); o.classList.remove('hold'); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); };
    document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  }, { passive: true });
  // late at night the orb is calmer (40 % softer glow, slower motion)
  (function night() { var h = new Date().getHours(); document.documentElement.classList.toggle('night', h >= 23 || h < 5); setTimeout(night, 10 * 60 * 1000); })();

  /* ---------- in-app subscription request (tracks the external Telegram/WhatsApp flow) ---------- */
  var RSTEPS = [['sent', ['أُرسل الطلب', 'Request sent'], ['بانتظار قبول الأستاذ', 'Waiting for the instructor']], ['awaiting', ['بانتظار الدفع', 'Awaiting payment'], ['ادفع حسب تعليمات الأستاذ وارفع الوصل', 'Pay as instructed and upload the receipt']], ['paid', ['تم الدفع', 'Paid'], ['الأستاذ يتحقق من الوصل', 'The instructor is checking the receipt']], ['issued', ['صدر الكود', 'Code issued'], ['فعّله بضغطة', 'Activate it in one tap']]];
  function rIdx(st) { return RSTEPS.findIndex(function (x) { return x[0] === st; }); }
  /* studio courses: requests and codes are shared with the instructor (PH_INBOX) */
  var SNOTE = { accepted: ['k-gold', 'card', ['قُبل طلب اشتراكك', 'Your request was accepted'], ['ادفع حسب التعليمات وارفع الوصل', 'Pay as instructed and upload the receipt']], declined: ['k-rose', 'xc', ['لم يُقبل طلب اشتراكك', 'Your request wasn’t accepted'], ['افتح الكورس لقراءة السبب', 'Open the course to read why']], issued: ['k-green', 'key', ['صدر كود التفعيل', 'Your activation code is ready'], ['فعّله بضغطة من صفحة الكورس', 'Activate it from the course page']] };
  function meId() { return String(user.contact || user.name || 'me').toLowerCase(); }
  function ago(t) { var m = Math.max(0, Math.round((Date.now() - t) / 60000)); if (m < 1) return L('الآن', 'now'); if (m < 60) return L('قبل ' + n(m) + ' د', m + 'm ago'); var h = Math.round(m / 60); if (h < 24) return L('قبل ' + n(h) + ' س', h + 'h ago'); return L('قبل ' + n(Math.round(h / 24)) + ' يوم', Math.round(h / 24) + 'd ago'); }
  /* instructor replies to my lecture questions become notifications (and a one-time toast) */
  function syncDisc() {
    if (!window.PH_DISC || user.role !== 'student') return;
    var seen = lget('dseen', {}), told = lget('dtold', {}), fresh = [];
    var items = PH_DISC.byUser(meId()).filter(function (t) { return t.replies.length; }).map(function (t) {
      var c = course(t.cid), r = t.replies[t.replies.length - 1], unread = (seen[t.id] || 0) < t.replies.length;
      if (unread && !told[t.id + ':' + t.replies.length]) { fresh.push(t); told[t.id + ':' + t.replies.length] = 1; }
      return { disc: true, at: r.at, k: 'k-mint', icon: 'msg', t: ['ردّ الأستاذ على سؤالك', 'The instructor replied'], s: [(c ? tx(c.t) + ' · ' : '') + String(r.x).slice(0, 60), (c ? tx(c.t) + ' · ' : '') + String(r.x).slice(0, 60)], when: [new Date(r.at).toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }), new Date(r.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })], unread: unread, link: '#lesson-' + t.cid + '-' + t.key };
    });
    PH_DISC.nudges().filter(function (z) { return z.to === meId(); }).forEach(function (z) {
      var c = course(z.cid), unread = !seen['n' + z.id];
      if (unread && !told['n' + z.id]) { told['n' + z.id] = 1; fresh.push({ nudge: z }); }
      items.push({ disc: true, at: z.at, k: 'k-gold', icon: 'bell', t: ['تذكير من أستاذك', 'A reminder from your instructor'], s: [(c ? tx(c.t) + ' · ' : '') + z.x, (c ? tx(c.t) + ' · ' : '') + z.x], when: [new Date(z.at).toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }), new Date(z.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })], unread: unread, link: z.link || '#course-' + z.cid });
    });
    DB.notifications = DB.notifications.filter(function (x) { return !x.disc; }).concat(items);
    if (fresh.length) { lset('dtold', told); setTimeout(function () { var f0 = fresh[0]; if (f0.nudge) say('k-gold', 'bell', '<b>' + L('تذكير من أستاذك', 'A reminder from your instructor') + '</b> ' + esc(f0.nudge.x), 7000, L('تذكير', 'Reminder')); else say('k-mint', 'msg', '<b>' + L('ردّ الأستاذ على سؤالك', 'The instructor replied to your question') + '</b> ' + esc(String(f0.replies[f0.replies.length - 1].x).slice(0, 80)), 7000, L('النقاش', 'Discussion')); }, 900); }
  }
  /* owner announcements (Stage 10): appended as notifications, read state per broadcast id */
  var bcToast = false;
  function syncBcast() {
    if (!window.PH_PLATFORM) return;
    var seen = PH_PLATFORM.seen(), list = PH_PLATFORM.forUser(user);
    DB.notifications = DB.notifications.filter(function (x) { return !x.bc; }).concat(list.map(function (b) { var imp = b.k === 'important'; return { bc: b.id, top: true, at: b.at, k: imp ? 'k-gold' : 'k-sky', icon: 'megaphone', t: [b.t, b.t], s: [b.x, b.x], when: [ago(b.at), ago(b.at)], unread: seen.indexOf(b.id) < 0, link: '#notifications' }; }));
    if (!bcToast) { bcToast = true; var imp = list.filter(function (b) { return b.k === 'important' && seen.indexOf(b.id) < 0; }).pop(); if (imp) setTimeout(function () { say('k-gold', 'megaphone', '<b>' + esc(imp.t) + '</b> ' + esc(imp.x.slice(0, 90)), 6000); }, 900); }
  }
  function syncReqs() {
    if (user.live) return;   /* live mode: requests and their notifications come from /api/engage */
    if (!window.PH_INBOX || user.role !== 'student') return;
    var rids = {}; Object.keys(S.req).forEach(function (cid) { var r = S.req[cid]; if (!r.rid) return; rids[r.rid] = cid; var x = PH_INBOX.sub(r.rid); if (x) { r.status = x.status; r.code = x.code; r.note = x.note; r.pay = x.pay; } });
    Object.keys(S.enroll).forEach(function (cid) { var e = S.enroll[cid], cd = e.code && PH_INBOX.findCode(e.code); if (cd && cd.revoked) { delete S.enroll[cid]; lset('enroll', S.enroll); } });
    var base = DB.notifications.filter(function (x) { return !x.top; });
    DB.notifications = base.concat(PH_INBOX.slog().filter(function (e) { return rids[e.rid] && SNOTE[e.k]; }).map(function (e) { var m = SNOTE[e.k], c = course(rids[e.rid]), t = c ? tx(c.t) : ''; return { top: true, at: e.at, k: m[0], icon: m[1], t: m[2], s: [m[3][0] + ' · ' + t, m[3][1] + ' · ' + t], when: [new Date(e.at).toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }), new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })], unread: true, link: '#course-' + rids[e.rid] }; }));
  }
  function reqBox(c, d) {
    var r = S.req[c.id];
    if (r && r.rid && (r.status === 'declined' || r.status === 'cancelled')) return '<div class="reqbox glass stack" data-key="rq-' + c.id + '"><div class="alert k-rose"><span class="ic">' + ic('xc') + '</span><div class="small"><b>' + L('لم يُقبل طلبك', 'Your request wasn’t accepted') + '</b><br>' + esc(r.note || '') + '</div></div><button type="button" class="btn full" data-act="req-cancel" data-v="' + c.id + '">' + ic('refresh', 's') + L('إرسال طلب جديد', 'Send a new request') + '</button></div>';
    var live = r && r.rid, pvh = live ? '<div class="pvhint"><span class="ic k-gold">' + ic('eye', 's') + '</span><span class="grow xs">' + L('في المعاينة: افتح حساب الأستاذ لقبول الطلب أو إصدار الكود.', 'In the preview: open the instructor account to accept or issue the code.') + '</span><button type="button" class="btn sm" data-act="pv-go" data-v="doctor" data-h="subs">' + ic('teacher', 's') + L('الأستاذ', 'Instructor') + '</button></div>' : '';
    if (!r) return '<div class="reqbox glass stack"><b>' + ic('send', 's') + ' ' + L('اشترك بخطوات منظمة', 'Subscribe step by step') + '</b><p class="small muted">' + L('أرسل طلبك من هنا ليصل للأستاذ ويتابع حالته حتى يصدر الكود — أوضح وأكثر أماناً من الرسائل فقط.', 'Send your request here so the instructor gets it and you can track it until your code is issued — clearer and safer than messages alone.') + '</p><button type="button" class="gbtn full" data-act="req-send" data-v="' + c.id + '">' + ic('send', 's') + L('أرسل طلب اشتراك', 'Send subscription request') + '</button></div>';
    var k = rIdx(r.status);
    var steps = '<div class="rsteps">' + RSTEPS.map(function (s2, i) { return '<div class="rstep' + (i < k ? ' done' : i === k ? ' now' : '') + '"><span class="rd">' + (i < k ? ic('check', 's') : '<span class="num">' + n(i + 1) + '</span>') + '</span><span><b class="small d-block">' + tx(s2[1]) + '</b>' + (i === k ? '<span class="xs muted">' + tx(s2[2]) + '</span>' : '') + '</span></div>'; }).join('') + '</div>';
    var act = '';
    if (r.live) {
      if (r.status === 'sent') act = '<p class="xs muted">' + ic('clock', 's') + ' ' + L('وصل طلبك للأستاذ. سيصلك إشعار عند الرد.', 'Your request reached the instructor. You’ll be notified when they reply.') + '</p>';
      else if (r.status === 'awaiting') act = '<div class="alert k-gold"><span class="ic">' + ic('card') + '</span><div class="small"><b>' + L('المبلغ: ', 'Amount: ') + iqd(c.price) + '</b><br>' + L('ادفع فقط حسب تعليمات الأستاذ أدناه، ثم انتظر إصدار الكود.', 'Pay only as the instructor instructs below, then wait for your code.') + (r.note ? '<span class="d-block paynote" dir="auto">' + ic('msg', 's') + ' ' + esc(r.note) + '</span>' : '') + '</div></div>';
      else if (r.status === 'issued') act = '<div class="alert k-green"><span class="ic">' + ic('key') + '</span><div class="small"><b>' + L('أصدر الأستاذ اشتراكك', 'Your instructor issued your subscription') + '</b><br>' + L('الكود مرتبط بحسابك، فعّله بضغطة واحدة.', 'The code is tied to your account — activate it with one tap.') + '</div></div><button type="button" class="gbtn full" data-act="req-activate" data-v="' + c.id + '"' + (S.busyReq ? ' disabled' : '') + '>' + ic('key', 's') + L('فعّل الكورس الآن', 'Activate the course now') + '</button>';
    }
    else if (r.status === 'sent' && live) act = pvh;
    else if (r.status === 'sent') act = '<button type="button" class="btn sm sim" data-act="req-sim" data-v="' + c.id + '">' + ic('sparkle', 's') + L('معاينة: الأستاذ يقبل الطلب', 'Preview: instructor accepts') + '</button>';
    else if (r.status === 'awaiting') act = '<div class="alert k-gold"><span class="ic">' + ic('card') + '</span><div class="small"><b>' + L('المبلغ: ', 'Amount: ') + iqd(c.price) + '</b><br>' + L('ادفع فقط حسب تعليمات ' + esc(tx(d.name)) + ' في محادثته الموثّقة، ثم ارفع صورة الوصل.', 'Pay only as ' + esc(tx(d.name)) + ' instructs in their verified chat, then upload the receipt.') + (r.pay ? '<span class="d-block paynote">' + ic('msg', 's') + ' ' + esc(r.pay) + '</span>' : '') + '</div></div><label class="drop sm"><input type="file" accept="image/*" data-receipt="' + c.id + '"><span class="ti">' + ic('upload') + '</span><b>' + L('ارفع صورة الوصل', 'Upload the receipt') + '</b><span class="xs muted">JPG / PNG</span></label>';
    else if (r.status === 'paid' && live) act = (r.receipt ? '<img class="receipt" src="' + esc(r.receipt) + '" alt="' + L('الوصل', 'Receipt') + '">' : '') + pvh;
    else if (r.status === 'paid') act = (r.receipt ? '<img class="receipt" src="' + esc(r.receipt) + '" alt="' + L('الوصل', 'Receipt') + '">' : '') + '<button type="button" class="btn sm sim" data-act="req-sim" data-v="' + c.id + '">' + ic('sparkle', 's') + L('معاينة: الأستاذ يصدر الكود', 'Preview: instructor issues the code') + '</button>';
    else if (r.status === 'issued') act = '<div class="ticket"><span class="xs muted">' + L('كودك الخاص', 'Your code') + '</span><div class="code">' + esc(r.code) + '</div></div><button type="button" class="gbtn full" data-act="req-redeem" data-v="' + c.id + '">' + ic('key', 's') + L('فعّل الكورس الآن', 'Activate the course now') + '</button>';
    return '<div class="reqbox glass stack" data-key="rq-' + c.id + '"><div class="row between"><b>' + L('طلب الاشتراك', 'Subscription request') + '</b><span class="xs muted num">' + new Date(r.at).toLocaleDateString(S.lang === 'ar' && S.nums !== 'en' ? 'ar-IQ' : 'en-GB') + '</span></div>' + steps + act +
      (r.status !== 'issued' ? '<button type="button" class="linkbtn xs" data-act="req-cancel" data-v="' + c.id + '">' + L('إلغاء الطلب', 'Cancel request') + '</button>' : '') + '</div>';
  }
  function genCode() { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', o = 'PHC-'; for (var i = 0; i < 8; i++) { o += a[Math.floor(Math.random() * a.length)]; if (i === 3) o += '-'; } return o; }
  function requestsList() {
    var ids = Object.keys(S.req);
    if (!ids.length) return '<div class="empty glass card"><span class="ti">' + ic('send', 'xl') + '</span><h3>' + L('لا توجد طلبات', 'No requests yet') + '</h3><p class="muted small">' + L('أرسل طلب اشتراك من صفحة أي كورس وتابعه هنا.', 'Send a subscription request from any course page and track it here.') + '</p></div>';
    return '<div class="stack">' + ids.map(function (id) { var c = course(id), r = S.req[id], k = rIdx(r.status); return '<a class="mrow glass card fixed" href="#course-' + id + '" data-key="rq-' + id + '"><span class="mcover cover ' + c.cover + '">' + ic('send') + '</span><span class="grow"><b>' + esc(tx(c.t)) + '</b><span class="xs muted d-block">' + esc(tx(doctor(c.doc).name)) + '</span><span class="pill ' + ['k-sky', 'k-gold', 'k-indigo', 'k-green'][k] + '"><i>' + ic(['send', 'card', 'clock', 'key'][k]) + '</i>' + tx(RSTEPS[k][1]) + '</span></span>' + ic('chev', 'dir-chev') + '</a>'; }).join('') + '</div>';
  }
  var VERIFY = [['user', ['الهوية الشخصية', 'Personal identity']], ['cert', ['الشهادة الأكاديمية', 'Academic degree']], ['building', ['جهة العمل أو التدريس', 'Workplace or teaching post']], ['video', ['نموذج من المحتوى', 'A content sample']], ['tg', ['حساب التواصل المعلن', 'The listed contact account']]];

  /* ---------- lesson player (simulated playback in preview) ---------- */
  function secs(d) { var m = String(d).match(/(\d+):(\d+)(?::(\d+))?/); if (!m) return 0; return m[3] ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]); }
  function clock(t) { t = Math.max(0, Math.floor(t)); var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s2 = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s2).padStart(2, '0'); }
  var PL = { playing: false, t: 0, dur: 0, key: null, speed: +S.prefs.playSpeed || 1, timer: null, acc: 0, vol: 1, muted: false, q: S.prefs.playQual ? String(S.prefs.playQual) : 'auto', cc: 'off', mini: false, ended: false };
  function lessonPage(cid, key) {
    var c = course(cid), html = lessonPage0(cid, key), ij = String(key).split('-'), l0 = c && c.curr[+ij[0]] && c.curr[+ij[0]].l[+ij[1]];
    var ls0 = l0 && l0.lid && window.PH_LLEC ? PH_LLEC.state[l0.lid] : null;
    var hasMedia = !l0 || !ls0 || typeof ls0 !== 'object' || ytOf(l0) || (l0.files && l0.files.length) || l0.k !== 'video';
    return c && c.srv && c.detail && !hasMedia ? '<div class="alert k-gold" data-key="srvnote"><span class="ic">' + ic('video') + '</span><div class="small">' + L('عرض الفيديو والملفات يُفعَّل مع خدمة البث الآمن في مرحلة لاحقة. تقدّمك وعلامة «مكتمل» تُحفظ على الخادم الآن.', 'Video and file delivery switch on with secure streaming in a later stage. Your progress and “done” marks are saved on the server now.') + '</div></div>' + html : html;
  }
  /* ---------- lesson page (Stage 5) ---------- */
  var TOOL_DEF = { files: true, notes: true, qa: true, quiz: true, download: true, qtypes: ['mcq', 'multi', 'sa'] };
  function toolsOf(c) {
    var t = Object.assign({}, TOOL_DEF, (c && c.tools) || {});
    /* earlier settings used tf / short / case: map them to the current types */
    var mp = { tf: 'mcq', 'case': 'mcq', 'short': 'sa' };
    t.qtypes = (t.qtypes || []).map(function (k) { return mp[k] || k; }).filter(function (k, i, a) { return ['mcq', 'multi', 'sa'].indexOf(k) >= 0 && a.indexOf(k) === i; });
    if (!t.qtypes.length) t.qtypes = TOOL_DEF.qtypes.slice();
    return t;
  }
  function T(x) { return Array.isArray(x) ? tx(x) : String(x == null ? '' : x); }
  var YT_HOST = 'https://www.youtube.com';
  var YT_ID = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/;
  function ytOf(l) { if (l && l.videos && l.videos.length) { var pv = l.videos[Math.min(l.part || 0, l.videos.length - 1)]; if (pv && pv.youtube) return pv.youtube; } var u = l && l.src && l.src.kind === 'yt' ? String(l.src.url || '') : ''; var m = u.match(YT_ID); return m ? m[1] : (l && l.yt) || ''; }
  /* files and short quizzes belong to the lecture before them: the list shows lectures only, files sit under the video */
  function normCurr(c) {
    if (!c || c._n) return c; c._n = true;
    c.curr = c.curr.map(function (u) {
      var out = [];
      u.l.forEach(function (x) {
        var host = out.length ? out[out.length - 1] : null;
        if (host && host.k === 'video' && (x.k === 'file' || x.k === 'text')) (host.files = host.files || []).push({ t: x.t, d: x.d, src: x.src });
        else if (host && host.k === 'video' && x.k === 'quiz') host.quiz = true;
        else out.push(x);
      });
      return { t: u.t, l: out };
    });
    return c;
  }
  function mins(l) { return Math.max(1, Math.round(secs(l.d) / 60)); }
  function lecNo(c, key) { var n0 = 0, out = 0; c.curr.forEach(function (u, i) { u.l.forEach(function (x, j) { n0++; if (i + '-' + j === key) out = n0; }); }); return out; }
  /* course content: every topic is a drop-down of numbered lectures (number · title · minutes) */
  function contentList(c, cid, curKey, opts) {
    opts = opts || {};
    var en = isEnrolled(cid), doneList = en ? (S.enroll[cid].done || []) : [], cu = curKey ? +curKey.split('-')[0] : (opts.openFirst ? 0 : -1), no = 0;
    if (!S.plu || S.pluFor !== cid) { S.plu = {}; S.pluFor = cid; }
    if (cu >= 0 && S.plu[cu] === undefined) S.plu[cu] = true;
    return c.curr.map(function (sct, i) {
      var cnt = sct.l.filter(function (x, j) { return doneList.indexOf(i + '-' + j) >= 0; }).length, open = !!S.plu[i], tm = sct.l.reduce(function (t, x) { return t + (x.k === 'video' ? mins(x) : 0); }, 0), all = cnt === sct.l.length && sct.l.length;
      var items = sct.l.map(function (x, j) {
        no++;
        var k2 = i + '-' + j, cur = k2 === curKey, ok = doneList.indexOf(k2) >= 0, can = en || x.p, yt = x.k === 'video' && ytOf(x);
        var tag = (yt ? '<span class="pi-tag yt">YouTube</span>' : '') + (x.p && !en ? '<span class="pi-tag free">' + L('مجاني', 'Free') + '</span>' : '');
        var extra = (x.files && x.files.length ? '<span class="pi-x" title="' + L('ملف المحاضرة', 'Lecture file') + '">' + ic('file', 's') + (x.files.length > 1 ? n(x.files.length) : '') + '</span>' : '') + (x.quiz || (x.qs && x.qs.length) ? '<span class="pi-x" title="' + L('أسئلة', 'Questions') + '">' + ic('quiz', 's') + '</span>' : '') + (S.dl[cid + ':' + k2] ? '<span class="pi-x dl" title="' + L('متاح دون إنترنت', 'Offline') + '">' + ic('download', 's') + '</span>' : '');
        var inner = '<span class="pi-no' + (ok ? ' ok' : '') + '">' + (ok ? ic('check', 's') : !can ? ic('lock', 's') : '<b class="num">' + n(no) + '</b>') + '</span><span class="grow pi-b"><span class="pi-k xs">' + L('المحاضرة ' + n(no), 'Lecture ' + no) + (x.k !== 'video' ? ' · ' + ({ quiz: L('اختبار', 'Quiz'), file: L('ملف', 'File'), text: L('قراءة', 'Reading') })[x.k] : '') + '</span><span class="pi-t">' + esc(T(x.t)) + '</span><span class="pi-m">' + tag + extra + '</span></span><span class="pi-d num">' + (x.k === 'video' ? L(n(mins(x)) + ' د', mins(x) + ' min') : esc(x.d)) + '</span>' + (cur ? '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>' : '');
        return can ? '<a class="pi' + (cur ? ' now' : '') + (ok ? ' ok' : '') + '" href="#lesson-' + cid + '-' + k2 + '"' + (cur ? ' aria-current="true"' : '') + '>' + inner + '</a>' : '<span class="pi locked" aria-disabled="true">' + inner + '</span>';
      }).join('');
      return '<div class="pu' + (open ? ' open' : '') + (i === cu ? ' cur' : '') + '"><button type="button" class="pu-h" data-act="plu" data-v="' + i + '" aria-expanded="' + open + '"><span class="pu-n num">' + n(i + 1) + '</span><span class="grow"><span class="xs muted">' + L('الموضوع ' + n(i + 1), 'Topic ' + (i + 1)) + '</span><b>' + esc(T(sct.t)) + '</b><span class="xs muted">' + L(n(sct.l.length) + ' محاضرات' + (tm ? ' · ' + n(tm) + ' دقيقة' : ''), sct.l.length + ' lectures' + (tm ? ' · ' + tm + ' min' : '')) + '</span></span>' + (en ? '<span class="pu-c num' + (all ? ' all' : '') + '">' + (all ? ic('check', 's') : n(cnt) + '/' + n(sct.l.length)) + '</span>' : '') + ic('chev', 'pu-chev s') + '</button>' +
        '<div class="pu-b"' + (open ? '' : ' inert') + '><div class="pu-in">' + items + '</div></div></div>';
    }).join('');
  }

  /* ----- player ----- */
  var SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2], QUALS = [['auto', ['تلقائي', 'Auto']], ['1080', ['1080p', '1080p']], ['720', ['720p', '720p']], ['480', ['480p', '480p']], ['360', ['360p', '360p']]];
  function qualLabel() { return !PL.q || PL.q === 'auto' ? L('تلقائي', 'Auto') : PL.q + 'p'; }
  function spdLabel(x) { return x === 1 ? L('عادية', 'Normal') : '<bdi dir="ltr">' + x + '×</bdi>'; }
  function plSettings(yt, l) {
    var m = S.plMenu; if (!m) return '<div class="pl-set" data-key="pset"></div>';
    var back = function (t) { return '<button type="button" class="ps-back" data-act="pl-menu" data-v="main">' + ic(S.lang === 'ar' ? 'chevr' : 'chevl', 's') + '<b>' + t + '</b></button>'; };
    var body;
    if (m === 'speed') body = back(L('سرعة التشغيل', 'Playback speed')) + SPEEDS.map(function (x) { return '<button type="button" class="ps-o' + (PL.speed === x ? ' on' : '') + '" data-act="pl-sp" data-v="' + x + '">' + spdLabel(x) + (PL.speed === x ? ic('check', 's') : '') + '</button>'; }).join('');
    else if (m === 'qual') body = back(L('الجودة', 'Quality')) + (yt ? '<p class="ps-note">' + L('يوتيوب يختار الجودة تلقائياً حسب سرعة الإنترنت.', 'YouTube picks the quality for your connection.') + '</p>' : QUALS.map(function (x) { var on = (PL.q || 'auto') === x[0]; return '<button type="button" class="ps-o' + (on ? ' on' : '') + '" data-act="pl-q" data-v="' + x[0] + '">' + tx(x[1]) + (x[0] === '1080' ? '<span class="hd">HD</span>' : x[0] === 'auto' ? '<span class="xs muted">' + L('حسب الإنترنت', 'by connection') + '</span>' : '') + (on ? ic('check', 's') : '') + '</button>'; }).join(''));
    else if (m === 'cc') body = back(L('الترجمة', 'Subtitles')) + (l.cc ? [['off', L('إيقاف', 'Off')], ['ar', 'العربية'], ['en', 'English']].map(function (x) { var on = (PL.cc || 'off') === x[0]; return '<button type="button" class="ps-o' + (on ? ' on' : '') + '" data-act="pl-cc" data-v="' + x[0] + '">' + x[1] + (on ? ic('check', 's') : '') + '</button>'; }).join('') : '<p class="ps-note">' + L('لم يضف الأستاذ ترجمة لهذه المحاضرة.', 'The instructor hasn’t added subtitles for this lecture.') + '</p>');
    else if (m === 'keys') body = back(L('اختصارات لوحة المفاتيح', 'Keyboard shortcuts')) + [['Space / K', L('تشغيل / إيقاف', 'Play / pause')], ['← / J', L('رجوع 10 ثوانٍ', 'Back 10 s')], ['→ / L', L('تقديم 10 ثوانٍ', 'Forward 10 s')], ['M', L('كتم الصوت', 'Mute')], ['F', L('ملء الشاشة', 'Full screen')], ['I', L('المشغّل العائم', 'Mini player')], ['< / >', L('السرعة', 'Speed')]].map(function (k) { return '<div class="ps-k"><kbd dir="ltr">' + k[0] + '</kbd><span>' + k[1] + '</span></div>'; }).join('');
    else body = '<div class="ps-h">' + ic('settings', 's') + L('الإعدادات', 'Settings') + '</div>' +
      [['speed', 'bolt', L('السرعة', 'Speed'), spdLabel(PL.speed)], ['qual', 'sliders', L('الجودة', 'Quality'), yt ? L('تلقائي', 'Auto') : qualLabel()], ['cc', 'text', L('الترجمة', 'Subtitles'), l.cc ? ((PL.cc || 'off') === 'off' ? L('إيقاف', 'Off') : PL.cc === 'ar' ? 'العربية' : 'English') : L('غير متوفرة', 'None')]].map(function (r) { return '<button type="button" class="ps-r" data-act="pl-menu" data-v="' + r[0] + '">' + ic(r[1], 's') + '<span class="grow">' + r[2] + '</span><span class="ps-v">' + r[3] + '</span>' + ic(S.lang === 'ar' ? 'chevl' : 'chevr', 's') + '</button>'; }).join('') +
      '<label class="ps-r sw-in">' + ic('play', 's') + '<span class="grow">' + L('تشغيل المحاضرة التالية تلقائياً', 'Autoplay next lecture') + '</span><span class="sw"><input type="checkbox" id="pl-auto"' + (S.autoNext ? ' checked' : '') + '><span class="tr"></span></span></label>' +
      '<button type="button" class="ps-r" data-act="pl-menu" data-v="keys">' + ic('grid', 's') + '<span class="grow">' + L('اختصارات لوحة المفاتيح', 'Keyboard shortcuts') + '</span>' + ic(S.lang === 'ar' ? 'chevl' : 'chevr', 's') + '</button>';
    return '<div class="pl-set open" data-key="pset" role="dialog" aria-label="' + L('إعدادات المشغّل', 'Player settings') + '"><button type="button" class="ps-x" data-act="pl-menu-x" aria-label="' + L('إغلاق', 'Close') + '">' + ic('x', 's') + '</button><div class="ps-in">' + body + '</div></div>';
  }
  function plControls(yt) {
    var vol = PL.muted ? 0 : PL.vol;
    var chs = PL.chs || [];
    return '<div class="pl-ctrl" dir="ltr">' + (chs.length ? '<span class="pl-chap" id="pl-chap"></span>' : '') + '<div class="pl-seekrow"><span class="pl-time num" id="pl-time">' + clock(PL.t) + '</span><span class="pl-track"><input type="range" id="pl-seek" min="0" max="' + Math.max(1, Math.floor(PL.dur)) + '" step="1" value="' + Math.floor(PL.t) + '" aria-label="' + L('موضع التشغيل', 'Position') + '">' + (chs.length ? '<span class="pl-chm" aria-hidden="true">' + chs.map(function (x) { return x.s > 0 ? '<i data-x="' + (PL.dur ? (x.s / PL.dur * 100).toFixed(2) : 0) + '"></i>' : ''; }).join('') + '</span>' : '') + '</span><span class="pl-time num" id="pl-dur">' + clock(PL.dur) + '</span></div>' +
      '<div class="pl-row"><button type="button" class="pl-b pmain" data-act="pl-toggle" aria-label="' + (PL.playing ? L('إيقاف مؤقت', 'Pause') : L('تشغيل', 'Play')) + '">' + ic(PL.playing ? 'hold' : 'play') + '</button>' +
      '<button type="button" class="pl-b" data-act="pl-skip" data-v="-10" aria-label="' + L('رجوع 10 ثوانٍ', 'Back 10 seconds') + '"><span class="skp">' + ic('refresh', 's flipx') + '<small>10</small></span></button>' +
      '<button type="button" class="pl-b" data-act="pl-skip" data-v="10" aria-label="' + L('تقديم 10 ثوانٍ', 'Forward 10 seconds') + '"><span class="skp">' + ic('refresh', 's') + '<small>10</small></span></button>' +
      '<span class="pl-vol"><button type="button" class="pl-b" data-act="pl-mute" aria-label="' + (PL.muted ? L('إلغاء الكتم', 'Unmute') : L('كتم', 'Mute')) + '" aria-pressed="' + !!PL.muted + '">' + ic(vol === 0 ? 'mute' : 'volume') + '</button><input type="range" id="pl-vol" min="0" max="100" step="5" value="' + Math.round(vol * 100) + '" aria-label="' + L('مستوى الصوت', 'Volume') + '"></span>' +
      '<span class="grow"></span>' +
      '<button type="button" class="pl-b chip' + (PL.speed !== 1 ? ' on' : '') + '" data-act="pl-menu" data-v="speed" aria-label="' + L('السرعة', 'Speed') + '"><bdi>' + PL.speed + '×</bdi></button>' +
      (yt ? '' : '<button type="button" class="pl-b chip hide-s" data-act="pl-menu" data-v="qual" aria-label="' + L('الجودة', 'Quality') + '">' + (PL.q && PL.q !== 'auto' ? PL.q + 'p' : 'HD') + '</button>') +
      '<button type="button" class="pl-b' + (S.plMenu ? ' on' : '') + '" data-act="pl-menu" data-v="main" aria-expanded="' + !!S.plMenu + '" aria-label="' + L('الإعدادات', 'Settings') + '">' + ic('settings') + '</button>' +
      '<button type="button" class="pl-b' + (PL.mini ? ' on' : '') + '" data-act="pl-mini" aria-pressed="' + !!PL.mini + '" aria-label="' + L('المشغّل العائم', 'Mini player') + '">' + ic('pip') + '</button>' +
      '<button type="button" class="pl-b" data-act="pl-full" aria-label="' + L('ملء الشاشة', 'Full screen') + '">' + ic('expand') + '</button></div></div>';
  }
  /* chapters: markers on the timeline, current title, and a list under the video */
  function chOf(l) { return (l && l.ch || []).filter(function (x) { return x && x.s >= 0; }).sort(function (a, b) { return a.s - b.s; }); }
  function chAt(chs, t) { var cur = -1; chs.forEach(function (x, i) { if (t >= x.s) cur = i; }); return cur; }
  function chaptersBlock(l, lk) {
    var chs = chOf(l); if (!chs.length) return '';
    var cur = chAt(chs, PL.t);
    return '<section class="lec-ch" data-key="lch-' + lk + '"><div class="lc-h">' + ic('list', 's') + '<b>' + L('فصول المحاضرة', 'Chapters') + '</b><span class="xs muted">' + n(chs.length) + '</span></div><div class="lc-list fixed">' + chs.map(function (x, i) { return '<button type="button" class="lc' + (i === cur ? ' on' : '') + '" data-act="pl-seekto" data-v="' + x.s + '" data-ch="' + i + '"><span class="lc-t num" dir="ltr">' + clock(x.s) + '</span><span class="lc-n">' + esc(T(x.t)) + '</span></button>'; }).join('') + '</div></section>';
  }
  function curLessonObj() { if (!PL.key) return null; var p = PL.key.split(':'), c = course(p[0]); if (!c) return null; var x = lessonsOf(c).find(function (y) { return y.key === p[1]; }); return x ? x.l : null; }
  /* a topic with several videos: its parts, one tap to switch */
  function partsBar(l, lk) {
    var vs = l.videos; if (!vs || vs.length < 2) return '';
    var cur = Math.min(l.part || 0, vs.length - 1);
    return '<section class="parts" data-key="parts-' + lk + '"><div class="lc-h">' + ic('video', 's') + '<b>' + L('فيديوهات الموضوع', 'Videos in this topic') + '</b><span class="xs muted">' + n(cur + 1) + ' / ' + n(vs.length) + '</span></div><div class="parts-l hscroll">' + vs.map(function (v, i) {
      return '<button type="button" class="part' + (i === cur ? ' on' : '') + '" data-act="pl-part" data-v="' + i + '" aria-pressed="' + (i === cur) + '"><span class="pt-th"><img src="https://i.ytimg.com/vi/' + esc(v.youtube) + '/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer">' + (i === cur ? '<i>' + ic('play', 's') + '</i>' : '') + '</span><span class="pt-t"><span class="xs muted">' + L('الجزء ', 'Part ') + n(i + 1) + '</span><b dir="auto">' + esc(v.title || (L('الجزء ', 'Part ') + n(i + 1))) + '</b></span></button>';
    }).join('') + '</div></section>';
  }
  function tapZones() { return '<div class="pl-zone z-l" data-zone="-1" aria-hidden="true"><span class="pl-ripple"></span></div><div class="pl-zone z-r" data-zone="1" aria-hidden="true"><span class="pl-ripple"></span></div>'; }
  function endCard(cid, key) {
    if (!PL.ended) return '';
    var c = course(cid), all = lessonsOf(c), idx = all.findIndex(function (x) { return x.key === key; }), nx = all[idx + 1], ok = nx && (isEnrolled(cid) || nx.l.p);
    return '<div class="pl-end" data-key="pend"><span class="xs">' + L('انتهت المحاضرة', 'Lecture finished') + '</span>' + (ok ? '<span class="pe-k xs">' + L('المحاضرة التالية', 'Up next') + '</span><b class="pe-t">' + esc(T(nx.l.t)) + '</b>' +
      '<div class="pe-acts"><a class="gbtn" href="#lesson-' + cid + '-' + nx.key + '">' + ic('play', 's') + L('شاهد الآن', 'Watch now') + (S.autoNext ? ' <span class="num" id="pl-cd">' + n(PL.cd == null ? 6 : PL.cd) + '</span>' : '') + '</a><button type="button" class="btn ghost-w" data-act="pl-replay">' + ic('refresh', 's') + L('إعادة', 'Replay') + '</button>' + (S.autoNext ? '<button type="button" class="btn ghost-w" data-act="pl-cancelnext">' + L('إلغاء', 'Cancel') + '</button>' : '') + '</div>'
      : '<b class="pe-t">' + (nx ? L('المحاضرة التالية للمشتركين', 'The next lecture is for subscribers') : L('أنهيت آخر محاضرة 🎉', 'That was the last lecture 🎉')) + '</b><div class="pe-acts"><button type="button" class="btn ghost-w" data-act="pl-replay">' + ic('refresh', 's') + L('إعادة', 'Replay') + '</button></div>') + '</div>';
  }
  /* YouTube didn't start (blocked embed, a sign-in check, no network): retry here, or open it in the YouTube app */
  function ytStuck(yt) {
    var code = PL.ytStuck, embedOff = code === 101 || code === 150 || code === 153;
    return '<div class="pl-stuck" data-key="pstuck"><span class="ic">' + ic('warn') + '</span><b>' + (embedOff ? L('صاحب الفيديو لا يسمح بتشغيله خارج يوتيوب', 'The owner doesn’t allow this video outside YouTube') : L('لم يبدأ الفيديو', 'The video didn’t start')) + '</b><span class="xs">' + (embedOff ? L('افتحه في تطبيق يوتيوب، أو اطلب من الأستاذ تفعيل «السماح بالتضمين».', 'Open it in the YouTube app, or ask the instructor to allow embedding.') : L('تحقّق من الإنترنت ثم أعد المحاولة، أو افتحه في تطبيق يوتيوب.', 'Check your connection and retry, or open it in the YouTube app.')) + '</span><div class="pe-acts">' + (embedOff ? '' : '<button type="button" class="gbtn" data-act="yt-retry">' + ic('refresh', 's') + L('إعادة المحاولة', 'Retry') + '</button>') + '<a class="btn ghost-w" href="https://www.youtube.com/watch?v=' + encodeURIComponent(yt) + '&t=' + Math.floor(PL.t || 0) + 's" target="_blank" rel="noopener noreferrer">' + ic('yt', 's') + L('افتح في يوتيوب', 'Open in YouTube') + '</a></div></div>';
  }
  /* In the Android app and in Telegram, YouTube's embedded player asks "sign in to confirm you're not a bot" (app web
     views have no YouTube sign-in). One tap opens the lesson in the phone's Chrome engine inside the app instead
     (/learn/watch.html with a 4-hour ticket), where it plays; the X returns here and the position comes back. */
  function outPlayer() { return !!((window.PH_NATIVE && PH_NATIVE.app && PH_NATIVE.has && PH_NATIVE.has('Browser')) || window.PH_TGAPP); }
  function openWatch(lid) {
    if (!lid || !window.PH_API || PL.opening) return;
    PL.opening = true; haptic(); render();
    PH_API.call('/api/watch/link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lesson_id: lid }) }).then(function (r) {
      PL.opening = false; render();
      if (!r.ok || !r.data || !r.data.url) { haptic('err'); say('k-red', 'warn', r.status === 404 ? L('هذه المحاضرة متاحة للمشتركين، أو لم يُضف لها فيديو بعد.', 'This lecture is for subscribers, or has no video yet.') : L('تعذّر فتح المشغّل. تحقّق من الإنترنت وأعد المحاولة.', 'Couldn’t open the player. Check your connection and retry.')); return; }
      PL.outLid = lid;
      // the player page brings the student back to this very lesson (app, Telegram or website)
      var from = window.PH_NATIVE && PH_NATIVE.app ? 'app' : window.PH_TGAPP ? 'tg' : 'web', cl0 = curLessonObj(), url = r.data.url + '&f=' + from + '&p=' + ((cl0 && cl0.part) || 0) + '&b=' + encodeURIComponent(location.hash.replace(/^#/, ''));
      r.data.url = url;
      if (window.PH_NATIVE && PH_NATIVE.app) PH_NATIVE.call('Browser', 'open', { url: r.data.url, toolbarColor: '#081522', presentationStyle: 'popover' }).catch(function () { location.assign(r.data.url); });
      else if (window.PH_TGAPP) PH_TGAPP.post('web_app_open_link', { url: r.data.url, try_instant_view: false });
      else window.open(r.data.url, '_blank', 'noopener');
    }, function () { PL.opening = false; render(); haptic('err'); say('k-red', 'warn', L('تعذّر الاتصال.', 'Connection failed.')); });
  }
  /* back from the player: reload this lesson so the saved position and the "completed" mark show */
  function watchBack() { var lid = PL.outLid; if (!lid) return; PL.outLid = null; if (window.PH_LLEC && PH_LLEC.state[lid]) delete PH_LLEC.state[lid]; setTimeout(render, 400); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') watchBack(); });
  if (window.PH_NATIVE && PH_NATIVE.on) PH_NATIVE.on('Browser', 'browserFinished', watchBack);
  function ytWatch() { clearTimeout(PL.ytW); PL.ytOk = false; PL.ytStuck = 0; PL.ytW = setTimeout(function () { if (PL.yt && !PL.ytOk && !PL.ended) { PL.ytStuck = -1; PL.playing = false; render(); } }, 9000); }
  function videoMedia(c, l, lk, yt, cid, key) {
    var wm = '<span class="wm" id="wm">' + esc(user.name) + ' · ' + esc(user.contact || '') + '</span>';
    var cls = 'player cover ' + c.cover + (PL.playing ? ' playing' : '') + (PL.ui ? ' ui' : '') + (PL.mini ? ' mini' : '') + (S.plMenu ? ' menu' : '') + (yt ? ' yt' : '') + (PL.ask && !PL.playing && !PL.ended ? ' asking' : '');
    var cc = PL.cc && PL.cc !== 'off' && l.cc ? '<span class="pl-cc">' + esc(T(l.cc[PL.cc] || '')) + '</span>' : '';
    if (yt && PL.yt !== lk) return '<div class="' + cls + '" id="player" data-key="pl-' + lk + '">' + wm + (PL.ask ? '<span class="yt-resume xs">' + ic('clock', 's') + L('ستتابع من ', 'Resumes at ') + '<bdi dir="ltr">' + clock(PL.t) + '</bdi></span>' : '') + '<img class="yt-thumb" src="https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><button type="button" class="pl-big' + (PL.opening ? ' busy' : '') + '" data-act="yt-start" data-v="' + esc(l.lid || '') + '" aria-label="' + L('تشغيل', 'Play') + '">' + ic(PL.opening ? 'refresh' : 'play', 'xl') + '</button><span class="yt-chip">' + ic('play', 's') + (outPlayer() ? L('اضغط للتشغيل · مشغّل فارموسيا', 'Tap to play · Pharmosia player') : L('من يوتيوب · يُشغَّل داخل فارموسيا', 'YouTube · plays inside Pharmosia')) + '</span></div>';
    return '<div class="' + cls + '" id="player" data-key="pl-' + lk + (yt ? '-on' : '') + '">' + wm +
      (yt ? '<iframe id="yt-frame" class="yt-frame" title="' + esc(T(l.t)) + '" src="' + YT_HOST + '/embed/' + yt + '?enablejsapi=1&rel=0&modestbranding=1&playsinline=1&controls=0&disablekb=1&iv_load_policy=3&fs=0&autoplay=1&start=' + (PL.ytStart || 0) + '&origin=' + encodeURIComponent(location.origin) + '&widget_referrer=' + encodeURIComponent(location.origin) + '" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>' : '') +
      tapZones() + cc + (yt && PL.ytStuck ? ytStuck(yt) : '') + (PL.ended ? '' : PL.ask && !PL.playing ? '<div class="pl-resume" data-key="pres"><span class="xs">' + L('توقفت عند', 'You stopped at') + '</span><b class="num" dir="ltr">' + clock(PL.t) + '</b>' + (PL.chs && PL.chs.length && chAt(PL.chs, PL.t) >= 0 ? '<span class="xs pr-ch">' + esc(T(PL.chs[chAt(PL.chs, PL.t)].t)) + '</span>' : '') + '<div class="pe-acts"><button type="button" class="gbtn" data-act="pl-resume">' + ic('play', 's') + L('تابع المشاهدة', 'Resume') + '</button><button type="button" class="btn ghost-w" data-act="pl-restart">' + ic('refresh', 's') + L('من البداية', 'Start over') + '</button></div></div>' : '<button type="button" class="pl-big" data-act="pl-toggle" aria-label="' + L('تشغيل', 'Play') + '">' + ic(PL.playing ? 'hold' : 'play', 'xl') + '</button>') +
      (PL.q && PL.q !== 'auto' && !yt ? '<span class="q-chip">' + PL.q + 'p</span>' : '') + (PL.mini ? '<button type="button" class="pl-minix" data-act="pl-mini" aria-label="' + L('إغلاق المشغّل العائم', 'Close mini player') + '">' + ic('x', 's') + '</button>' : '') +
      endCard(cid, key) + plSettings(yt, l) + plControls(yt) + '</div>';
  }
  /* lecture file(s) sit right under the video and open in an in-app viewer (no download, no sharing) */
  function filesBlock(l, lk) {
    var fs = l.files || []; if (!fs.length) return '';
    var op = S.fopen && S.fopen.k === lk ? S.fopen.i : -1;
    return '<section class="lec-files" data-key="lf-' + lk + '"><div class="lf-h"><span class="lf-ic">' + ic('file') + '</span><span class="grow"><b>' + (fs.length > 1 ? L('ملفات المحاضرة', 'Lecture files') : L('ملف المحاضرة', 'Lecture file')) + '</b><span class="xs muted">' + L('عرض داخل فارموسيا فقط · بدون تنزيل أو مشاركة', 'View inside Pharmosia only · no download or sharing') + '</span></span></div>' +
      '<div class="lf-list">' + fs.map(function (f, i) { var on = i === op; if (f.srv) return '<div class="lf-w"><button type="button" class="lf" data-act="f-view" data-v="' + i + '" data-k="' + lk + '"><span class="ft ' + (/^image/.test(f.srv.mime) ? 'img">' + L('صورة', 'IMG') : 'pdf">PDF') + '</span><span class="grow"><b dir="auto">' + esc(T(f.t)) + '</b><span class="xs muted">' + esc(f.d) + '</span></span><span class="lf-go">' + ic('eye', 's') + L('عرض', 'View') + '</span></button>' + (window.PH_OFFLINE ? PH_OFFLINE.button(HAPI, f.srv, { course: (course(String(lk).split(':')[0]) ? T(course(String(lk).split(':')[0]).t) : ''), lesson: T(l.t), lk: lk, f: { name: f.srv.name, mime: f.srv.mime, size: f.srv.size } }) : '') + '</div>'; return '<button type="button" class="lf' + (on ? ' on' : '') + '" data-act="f-open" data-v="' + i + '" aria-expanded="' + on + '"><span class="ft pdf">PDF</span><span class="grow"><b>' + esc(T(f.t)) + '</b><span class="xs muted">' + esc(f.d) + '</span></span><span class="lf-go">' + (on ? ic('x', 's') + L('إغلاق', 'Close') : ic('eye', 's') + L('عرض', 'View')) + '</span></button>'; }).join('') + '</div>' +
      (op >= 0 ? docView(fs[op], lk + '#' + op) : '') + '</section>';
  }
  function docView(f, dk) {
    var pages = Math.max(1, +(String(f.d).match(/\d+/) || [1])[0]), pg = Math.min(pages, Math.max(1, S.dpage[dk] || 1)), z = S.dzoom || 100;
    return '<div class="doc-view" data-key="dv-' + dk + '"><div class="dv-bar fixed"><span class="dv-pg small num">' + L('صفحة ' + n(pg) + ' من ' + n(pages), 'Page ' + pg + ' of ' + pages) + '</span><span class="grow"></span>' +
      '<button type="button" class="ibtn sm" data-act="dv-z" data-v="-10" aria-label="' + L('تصغير', 'Zoom out') + '"' + (z <= 80 ? ' disabled' : '') + '>' + ic('minusc', 's') + '</button><span class="xs num dv-z" dir="ltr">' + z + '%</span><button type="button" class="ibtn sm" data-act="dv-z" data-v="10" aria-label="' + L('تكبير', 'Zoom in') + '"' + (z >= 150 ? ' disabled' : '') + '>' + ic('plus', 's') + '</button></div>' +
      '<div class="dv-stage z' + z + '" data-nocopy><div class="doc-page"><span class="dv-wm" aria-hidden="true">' + esc(user.name) + '</span><b>' + esc(T(f.t)) + '</b><span class="xs muted">' + L('صفحة ' + n(pg), 'Page ' + pg) + '</span><i></i><i></i><i class="s"></i><i></i><i class="s"></i><i></i><i></i><i class="s"></i><i></i><i class="s"></i></div></div>' +
      (pages > 1 ? '<div class="dv-nav fixed"><button type="button" class="btn sm" data-act="dv-p" data-v="-1" data-k="' + dk + '"' + (pg <= 1 ? ' disabled' : '') + '>' + ic(S.lang === 'ar' ? 'chevr' : 'chevl', 's') + L('السابقة', 'Previous') + '</button><span class="pgdots">' + Array.apply(null, Array(Math.min(pages, 7))).map(function (_, i) { return '<i class="' + (i + 1 === pg ? 'on' : '') + '"></i>'; }).join('') + '</span><button type="button" class="btn sm" data-act="dv-p" data-v="1" data-k="' + dk + '"' + (pg >= pages ? ' disabled' : '') + '>' + L('التالية', 'Next') + ic(S.lang === 'ar' ? 'chevl' : 'chevr', 's') + '</button></div>' : '') + '</div>';
  }

  /* ----- lecture questions (student) ----- */
  function lqState(lk) { return S.lq[lk] || (S.lq[lk] = { i: 0, sel: {}, ans: {}, ok: {}, done: false }); }
  function lectureQuiz(c, key, lk, types, l) {
    var qs = window.PH_LECTURE ? PH_LECTURE.forLesson(c, key, types, l) : [];
    if (!qs.length) return '<div class="lq-empty">' + ic('quiz', 'l') + '<b>' + L('لا توجد أسئلة لهذه المحاضرة بعد', 'No questions for this lecture yet') + '</b><span class="xs muted">' + L('سيضيفها الأستاذ قريباً.', 'The instructor will add them soon.') + '</span></div>';
    var st = lqState(lk), answered = Object.keys(st.ans).length;
    var right = Object.keys(st.ok).filter(function (k) { return st.ok[k] === true; }).length, wrong = Object.keys(st.ok).filter(function (k) { return st.ok[k] === false; }).length;
    var counters = answered ? '<div class="lq-stats fixed" data-key="lqs"><span class="ls ok">' + ic('checkc', 's') + '<b class="num">' + n(right) + '</b>' + L('صحيحة', 'right') + '</span><span class="ls bad">' + ic('xc', 's') + '<b class="num">' + n(wrong) + '</b>' + L('خاطئة', 'wrong') + '</span><span class="ls">' + ic('trend', 's') + '<b class="num">' + (right + wrong ? n(Math.round(right / (right + wrong) * 100)) + '%' : '—') + '</b>' + L('الدقة', 'accuracy') + '</span></div>' : '';
    if (st.done) {
      var tot = right + wrong;
      return '<div class="lq-done" data-key="lqd-' + lk + '">' + ring(tot ? Math.round(right / tot * 100) : 0, 96) + '<b>' + L('أنهيت أسئلة المحاضرة', 'Lecture questions done') + '</b><span class="small muted">' + L(n(right) + ' صحيحة من ' + n(tot) + (qs.length > tot ? ' · ' + n(qs.length - tot) + ' إجابة قصيرة' : ''), right + ' right of ' + tot + (qs.length > tot ? ' · ' + (qs.length - tot) + ' short answers' : '')) + '</span>' + counters +
        '<div class="row wrap center-row"><button type="button" class="btn sm" data-act="lq-review">' + ic('eye', 's') + L('راجع الإجابات', 'Review answers') + '</button><button type="button" class="gbtn sm" data-act="lq-reset">' + ic('refresh', 's') + L('أعد المحاولة', 'Try again') + '</button></div></div>';
    }
    var i = Math.min(st.i, qs.length - 1), q = qs[i], ty = PH_LECTURE.type(q.k), A = st.ans[i], has = A !== undefined, sel = st.sel[i] || [];
    /* the question type arrives like one of the modern alerts: edge glow, icon, tag */
    var head = '<div class="lq-type tst-like ' + ty[4] + '"><span class="tl-ic">' + ic(ty[2], 's') + '</span><span class="grow"><span class="tl-k">' + ty[3] + '</span><b>' + tx(ty[1]) + '</b></span><span class="tl-n num">' + n(i + 1) + ' / ' + n(qs.length) + '</span></div>' +
      '<div class="lq-dots fixed">' + qs.map(function (x, j) { var cls = j === i ? 'on' : st.ok[j] === true ? 'ok' : st.ok[j] === false ? 'bad' : st.ans[j] !== undefined ? 'done' : ''; return '<button type="button" class="' + cls + '" data-act="lq-jump" data-v="' + j + '" aria-label="' + L('السؤال ', 'Question ') + (j + 1) + '"></button>'; }).join('') + '</div>';
    var desc = q.desc ? '<div class="lq-desc"><span class="ld-k">' + ic('info', 's') + L('وصف', 'Description') + '</span><p>' + esc(T(q.desc)) + '</p></div>' : '';
    var body = '<p class="lq-q">' + esc(T(q.q)) + '</p>';
    if (q.k === 'sa') {
      body += has ? '<div class="lq-mine"><span class="xs muted d-block">' + L('إجابتك', 'Your answer') + '</span>' + esc(A || '—') + '</div><div class="lq-model"><span class="xs d-block">' + ic('checkc', 's') + L('الإجابة النموذجية', 'Model answer') + '</span>' + esc(T(q.model)) + '</div>' +
        (st.ok[i] === undefined ? '<div class="lq-self"><span class="small">' + L('هل كانت إجابتك صحيحة؟', 'Was your answer right?') + '</span><div class="row fixed"><button type="button" class="btn sm good" data-act="lq-self" data-v="1">' + ic('checkc', 's') + L('صحيحة', 'Right') + '</button><button type="button" class="btn sm bad" data-act="lq-self" data-v="0">' + ic('xc', 's') + L('خاطئة', 'Wrong') + '</button></div></div>' : '')
        : '<div class="fld area">' + ic('edit') + '<textarea id="lq-sa" rows="3" maxlength="400" placeholder="' + L('اكتب إجابتك هنا…', 'Write your answer here…') + '">' + esc(st.draft && st.draft[i] || '') + '</textarea></div>';
    } else {
      var multi = q.k === 'multi', stats = window.PH_DISC ? PH_DISC.stats(q, c.id, key) : (q.stats || []), tot2 = stats.reduce(function (t, x) { return t + x; }, 0);
      if (multi && !has) body += '<p class="xs muted lq-hint">' + ic('info', 's') + L('اختر كل الإجابات الصحيحة ثم اضغط «تأكيد».', 'Select every correct answer, then Confirm.') + '</p>';
      body += '<div class="lq-opts' + (multi ? ' multi' : '') + '" role="' + (multi ? 'group' : 'radiogroup') + '">' + q.o.map(function (o, j) {
        var picked = has ? A.indexOf(j) >= 0 : sel.indexOf(j) >= 0, isA = (q.a || []).indexOf(j) >= 0;
        var cls = has ? (isA ? ' right' : picked ? ' wrong' : ' dim') : picked ? ' sel' : '';
        var pct = has && tot2 ? Math.round((stats[j] || 0) / tot2 * 100) : null;
        return '<button type="button" class="lq-o' + cls + '" data-act="lq-sel" data-v="' + j + '" role="' + (multi ? 'checkbox' : 'radio') + '" aria-checked="' + picked + '"' + (has ? ' disabled' : '') + '><span class="lq-l">' + (multi ? (picked ? ic('check', 's') : '') : 'أبجدهوز'.charAt(j)) + '</span><span class="grow">' + esc(T(o)) + '</span>' +
          (has ? (isA ? ic('checkc', 's') : picked ? ic('xc', 's') : '') : '') + (pct !== null ? '<span class="lq-pct num">' + pct + '%</span><span class="lq-bar" aria-hidden="true"><i class="' + w5(pct) + '"></i></span>' : '') + '</button>';
      }).join('') + '</div>';
      if (has) body += '<div class="lq-res ' + (st.ok[i] ? 'ok' : 'bad') + '">' + ic(st.ok[i] ? 'checkc' : 'xc', 's') + '<b>' + (st.ok[i] ? L('إجابة صحيحة', 'Correct') : multi ? L('إجابة غير مكتملة أو خاطئة', 'Incomplete or wrong') : L('إجابة خاطئة', 'Wrong answer')) + '</b>' + (tot2 ? '<span class="xs muted">' + (multi ? L(n(tot2) + ' اختياراً من الطلاب', tot2 + ' student picks') : L('أجاب ' + n(tot2) + ' طالباً على هذا السؤال', tot2 + ' students answered this')) + '</span>' : '') + '</div>';
    }
    var why = has && q.why ? '<div class="lq-why"><span class="ld-k">' + ic('sparkle', 's') + L('توضيح', 'Explanation') + '</span><p>' + esc(T(q.why)) + '</p></div>' : '';
    var canSubmit = q.k === 'sa' ? true : sel.length > 0;
    var foot = '<div class="lq-nav fixed">' + (i > 0 ? '<button type="button" class="btn sm" data-act="lq-go" data-v="-1">' + ic(S.lang === 'ar' ? 'chevr' : 'chevl', 's') + L('السابق', 'Previous') + '</button>' : '<span></span>') +
      (!has ? '<button type="button" class="gbtn" data-act="lq-submit"' + (canSubmit ? '' : ' disabled') + '>' + ic('check', 's') + (q.k === 'sa' ? L('إرسال الإجابة', 'Submit answer') : L('تأكيد الإجابة', 'Confirm answer')) + '</button>'
        : (q.k === 'sa' && st.ok[i] === undefined) ? '<span></span>' : '<button type="button" class="gbtn" data-act="lq-go" data-v="1">' + (i < qs.length - 1 ? L('السؤال التالي', 'Next question') : L('عرض النتيجة', 'See result')) + ic(S.lang === 'ar' ? 'chevl' : 'chevr', 's') + '</button>') + '</div>';
    return '<div class="lq" data-key="lq-' + lk + '">' + head + counters + desc + body + why + foot + '</div>';
  }
  function lqFail() { haptic('err'); say('k-red', 'warn', L('تعذّر إرسال الإجابة. تحقّق من الاتصال وأعد المحاولة.', 'Couldn’t send your answer. Check your connection and retry.'), 3500); }
  function lqSaid(q, ok) { say(ok ? 'k-green' : 'k-red', ok ? 'checkc' : 'xc', ok ? '<b>' + L('إجابة صحيحة!', 'Correct!') + '</b> ' + L('اقرأ التوضيح لتثبيت الفكرة.', 'Read the explanation to lock it in.') : '<b>' + L('ليست صحيحة.', 'Not quite.') + '</b> ' + L('الإجابة الصحيحة محددة بالأخضر.', 'The right answer is marked in green.'), 3200, tx(PH_LECTURE.type(q.k)[1])); }
  function lqAct(a, v, b) {
    var lk = PL.key, parts = lk.split(':'), c = course(parts[0]), Tl = toolsOf(c), it = lessonsOf(c).find(function (x) { return x.key === parts[1]; }), qs = PH_LECTURE.forLesson(c, parts[1], Tl.qtypes, it && it.l), st = lqState(lk), i = st.i, q = qs[i];
    if (a === 'lq-reset') { S.lq[lk] = { i: 0, sel: {}, ans: {}, ok: {}, done: false }; haptic(); render(); return; }
    if (a === 'lq-review') { st.done = false; st.i = 0; haptic(); render(); return; }
    if (a === 'lq-jump') { st.i = +v; haptic(); render(); return; }
    if (a === 'lq-sel') {
      var sel = st.sel[i] || []; if (q.k === 'multi') { var at = sel.indexOf(+v); if (at >= 0) sel.splice(at, 1); else sel.push(+v); } else sel = [+v];
      st.sel[i] = sel; haptic(); render(); return;
    }
    if (a === 'lq-submit') {
      if (q.k === 'sa') { var ta = $('#lq-sa'), val = ta ? ta.value.trim() : ''; if (!val) { haptic('err'); say('k-gold', 'edit', L('اكتب إجابتك أولاً.', 'Write your answer first.'), 2500); return; }
        if (q.srv) { if (st.busy) return; st.busy = true; PH_LLEC.answer(q, { text: val }).then(function () { st.busy = false; st.ans[i] = val; haptic(); render(); }, function () { st.busy = false; lqFail(); }); return; }
        st.ans[i] = val; haptic(); render(); return; }
      if (q.srv) {
        if (st.busy) return; st.busy = true; var pk = (st.sel[i] || []).slice();
        PH_LLEC.answer(q, { picks: pk }).then(function (res) { st.busy = false; st.ans[i] = pk; st.ok[i] = !!res.correct; haptic(res.correct ? 'ok' : 'err'); lqSaid(q, !!res.correct); render(); }, function () { st.busy = false; lqFail(); });
        return;
      }
      st.ans[i] = (st.sel[i] || []).slice(); var ok = PH_LECTURE.check(q, st.ans[i]); st.ok[i] = ok; haptic(ok ? 'ok' : 'err');
      if (window.PH_DISC && q.id) PH_DISC.answer({ cid: parts[0], key: parts[1], qid: q.id, by: meId(), pick: st.ans[i], ok: ok });
      say(ok ? 'k-green' : 'k-red', ok ? 'checkc' : 'xc', ok ? '<b>' + L('إجابة صحيحة!', 'Correct!') + '</b> ' + L('اقرأ التوضيح لتثبيت الفكرة.', 'Read the explanation to lock it in.') : '<b>' + L('ليست صحيحة.', 'Not quite.') + '</b> ' + L('الإجابة الصحيحة محددة بالأخضر.', 'The right answer is marked in green.'), 3200, tx(PH_LECTURE.type(q.k)[1]));
      render(); return;
    }
    if (a === 'lq-self' && q.srv) { var sv = v === '1'; PH_LLEC.answer(q, { self: sv }).then(function () { st.ok[i] = sv; haptic(sv ? 'ok' : ''); render(); }, lqFail); return; }
    if (a === 'lq-self') { st.ok[i] = v === '1'; if (window.PH_DISC && q.id) PH_DISC.answer({ cid: parts[0], key: parts[1], qid: q.id, by: meId(), pick: null, ok: st.ok[i] }); haptic(v === '1' ? 'ok' : ''); render(); return; }
    if (a === 'lq-go') {
      if (+v < 0) { st.i = Math.max(0, i - 1); haptic(); render(); return; }
      if (i < qs.length - 1) { st.i = i + 1; haptic(); render(); return; }
      st.done = true; var r = Object.keys(st.ok).filter(function (k) { return st.ok[k] === true; }).length, tt = Object.keys(st.ok).length;
      haptic('ok'); say(r === tt ? 'k-green' : 'k-sky', 'quiz', '<b>' + L('نتيجتك: ', 'Your score: ') + '<bdi dir="ltr">' + n(r) + '/' + n(tt) + '</bdi></b> ' + (r === tt ? L('ممتاز! 🎯', 'Excellent! 🎯') : L('راجع التوضيحات وأعد المحاولة متى شئت.', 'Review the explanations and retry any time.')), 5000, L('أسئلة المحاضرة', 'Lecture questions'));
      if (it && it.l.k === 'quiz') markDone(parts[0], parts[1], L('تم حل الاختبار.', 'Quiz solved.'));
      render();
    }
  }
  function ytCmd(func, args) { var f = $('#yt-frame'); if (f && f.contentWindow) try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), YT_HOST); } catch (e) { /* frame gone */ } }
  function seekBy(d) { PL.t = Math.max(0, Math.min(PL.dur || 0, PL.t + d)); if (PL.ended && PL.t < PL.dur) { PL.ended = false; render(); } if (PL.yt) ytCmd('seekTo', [PL.t, true]); if (PL.key) S.pos[PL.key] = PL.t; plUpdate(); }
  function markDone(cid, key, msg) {
    var e = S.enroll[cid]; if (!e || !isEnrolled(cid)) return; e.done = e.done || []; if (e.done.indexOf(key) >= 0) return;
    e.done.push(key); e.last = Date.now(); logAdd(0, 1, 0); lset('enroll', S.enroll);
    if (user.live && LV && LV.ready) { var p = key.split('-').map(Number), c0 = course(cid), lx = c0 && c0.curr[p[0]] && c0.curr[p[0]].l[p[1]]; if (lx && lx.lid) LV.progress(lx.lid, true); }
    var c1 = course(cid), u1 = +key.split('-')[0], unitDone = c1.curr[u1].l.every(function (x, j) { return e.done.indexOf(u1 + '-' + j) >= 0; }), nx1 = nextLesson(cid);
    haptic('ok');
    if (!nx1) say('k-green', 'cert', '<b>' + L('مبروك! أنهيت الكورس كاملاً 🎉', 'Congrats — course complete! 🎉') + '</b>', 7000, L('إنجاز', 'Milestone'));
    else if (unitDone) say('k-green', 'layers', '<b>' + L('أنهيت الوحدة ' + n(u1 + 1) + '!', 'Unit ' + (u1 + 1) + ' complete!') + '</b> ' + L('التالي: ', 'Next: ') + esc(tx(nx1.l.t)), 6000, L('إنجاز', 'Milestone'));
    else say('k-green', 'checkc', msg + ' ' + L('التالي: ', 'Next: ') + '<b>' + esc(tx(nx1.l.t)) + '</b>', 4000);
  }
  var DLP = null;
  function lessonPage0(cid, key) {
    var c = normCurr(course(cid)); if (!c) return notFound();
    if (liveDetail(c)) return PH_SKEL(3, L('جارٍ تحميل المحاضرة…', 'Loading the lecture…'));
    var all = lessonsOf(c), idx = all.findIndex(function (x) { return x.key === key; }); if (idx < 0) return notFound();
    var it = all[idx], l = it.l, en = isEnrolled(cid), lk = cid + ':' + key;
    if (user.live && window.PH_LLEC && l.lid) PH_LLEC.ensure(c, l, lk, S, lqState, render);
    var TL = toolsOf(c);
    if (!en && !l.p) return '<div class="empty glass card"><span class="ti">' + ic('lock', 'xl') + '</span><h3>' + L('هذه المحاضرة للمشتركين', 'This lecture is for subscribers') + '</h3><p class="muted small">' + L('فعّل الكورس بالكود أو أرسل طلب اشتراك.', 'Activate the course with a code or send a subscription request.') + '</p><a class="gbtn" href="#course-' + cid + '">' + L('صفحة الكورس', 'Course page') + '</a></div>';
    var doneList = en ? (S.enroll[cid].done || []) : [], done = doneList.indexOf(key) >= 0, ui = +key.split('-')[0], cp = en ? progOf(cid) : 0, no = lecNo(c, key);
    var video = l.k === 'video', yt = video ? ytOf(l) : '';
    if (PL.key !== lk) { pause(); PL.key = lk; PL.lid = l.lid || null; PL.dur = video ? secs(l.d) || 600 : 0; PL.t = S.prefs.resume === false ? 0 : (S.pos[lk] || 0); PL.yt = null; PL.ended = false; PL.cd = null; clearInterval(PL.cdT); S.plMenu = null; S.open = null; S.fopen = null; S.ltab = null; PL.chs = chOf(l); PL.ask = video && PL.t > 15 && PL.t < PL.dur - 20; }
    clearTimeout(S.readT); if (en && !done && (l.k === 'file' || l.k === 'text')) S.readT = setTimeout(function () { if (PL.key === lk && S.route.name === 'lesson') { markDone(cid, key, L('تمت القراءة.', 'Read.')); render(); } }, 5000);
    var media = video ? videoMedia(c, l, lk, yt, cid, key) : l.k === 'quiz' ? '<section class="card glass quiz-media" data-key="qm-' + lk + '">' + lectureQuiz(c, key, lk, TL.qtypes, l) + '</section>' : '<section class="card glass">' + docView({ t: l.t, d: l.d }, lk) + '</section>';
    var stat = done ? '<span class="pill k-green plain xs">' + ic('checkc', 's') + (video ? L('تمت المشاهدة', 'Watched') : l.k === 'quiz' ? L('تم الحل', 'Solved') : L('تمت القراءة', 'Read')) + '</span>'
      : en ? '<span class="xs muted lh-auto">' + ic('info', 's') + (video ? L('تُحتسب عند مشاهدة 90%', 'Counts at 90% watched') : L('تُحتسب تلقائياً', 'Counts automatically')) + '</span>' : '<span class="pill k-sky plain xs">' + L('معاينة مجانية', 'Free preview') + '</span>';
    /* offline download sits with the title as a compact action */
    var dlOn = S.dl[lk], dlBusy = DLP && DLP.key === lk, canDl = video && !yt && TL.download && en;
    var dlBtn = canDl ? (dlBusy ? '<button type="button" class="act-chip busy" data-act="dl-cancel" aria-label="' + L('إلغاء التنزيل', 'Cancel download') + '"><span class="mring" aria-hidden="true"><i class="' + w5(DLP.p) + '"></i></span><span class="num">' + n(DLP.p) + '%</span></button>'
      : dlOn ? '<button type="button" class="act-chip ok" data-act="dl-menu" aria-expanded="' + (S.dlm === lk) + '">' + ic('checkc', 's') + L('دون إنترنت', 'Offline') + '</button>' : '<button type="button" class="act-chip" data-act="dl-go">' + ic('download', 's') + L('تنزيل', 'Download') + '</button>') : '';
    var dlInfo = canDl && dlOn && S.dlm === lk ? '<div class="dl-info reveal"><span class="grow small">' + L('محفوظة مشفّرة داخل فارموسيا فقط · لا يمكن نقلها أو مشاركتها.', 'Saved encrypted inside Pharmosia only · can’t be moved or shared.') + '</span><button type="button" class="btn sm" data-act="dl-del">' + ic('trash', 's') + L('إزالة', 'Remove') + '</button></div>' : '';
    var head = '<section class="lesson-head" data-key="lh-' + lk + '"><nav class="crumbs xs" aria-label="' + L('المسار', 'Breadcrumb') + '"><a href="#course-' + cid + '">' + esc(T(c.t)) + '</a>' + ic(S.lang === 'ar' ? 'chevl' : 'chevr', 's') + '<span>' + L('الموضوع ', 'Topic ') + n(ui + 1) + ' · ' + esc(T(it.s.t)) + '</span></nav>' +
      '<div class="lh-row fixed"><div class="grow"><span class="lh-no">' + L('المحاضرة ' + n(no), 'Lecture ' + no) + '</span><h1>' + esc(T(l.t)) + '</h1></div>' + dlBtn + '</div>' +
      '<div class="row wrap lh-meta"><span class="pill k-slate plain xs">' + ic(yt ? 'play' : ({ video: 'clock', file: 'file', quiz: 'quiz', text: 'text' }[l.k] || 'clock'), 's') + (video ? L(n(mins(l)) + ' دقيقة', mins(l) + ' min') : esc(l.d)) + (yt ? ' · YouTube' : '') + '</span>' + (l.files && l.files.length ? '<span class="pill k-sky plain xs">' + ic('file', 's') + L(n(l.files.length) + ' ملف', l.files.length + ' file' + (l.files.length > 1 ? 's' : '')) + '</span>' : '') + stat + '</div>' + dlInfo + '</section>';
    /* tools: one tidy tab bar and a single panel (the instructor decides which tabs exist) */
    var notes = S.notes[lk] || [], qa = user.live && l.lid ? ((S.qaLive && S.qaLive[lk]) || []) : (S.qa[lk] || []).map(function (x) { return typeof x === 'string' ? { k: 'q', x: x, replies: [] } : Object.assign({ replies: [] }, x); }).concat(window.PH_DISC ? PH_DISC.forLesson(cid, key).filter(function (t) { return t.by === meId(); }) : []);
    var qN = TL.quiz && video ? PH_LECTURE.forLesson(c, key, TL.qtypes, l).length : 0;
    var tabs = [];
    if (TL.quiz && video) tabs.push(['quiz', 'quiz', L('الأسئلة', 'Questions'), qN]);
    if (TL.notes) tabs.push(['notes', 'edit', L('ملاحظاتي', 'Notes'), notes.length]);
    if (TL.qa) tabs.push(['qa', 'msg', L('النقاش', 'Discussion'), user.live && l.lid && window.PH_LLEC && PH_LLEC.state[l.lid] && PH_LLEC.state[l.lid].threads ? PH_LLEC.state[l.lid].threads.length : qa.length]);
    tabs.push(['ai', 'sparkle', L('المساعد', 'Assistant'), 0]);
    if (!S.ltab || !tabs.some(function (t) { return t[0] === S.ltab; })) S.ltab = tabs[0][0];
    var pane;
    if (S.ltab === 'quiz') pane = lectureQuiz(c, key, lk, TL.qtypes, l);
    else if (S.ltab === 'notes') pane = '<div class="stack"><div class="note-new fixed"><span class="nn-t num" dir="ltr">' + (video ? clock(PL.t) : '•') + '</span><div class="fld grow">' + '<input id="note-in" placeholder="' + (video ? L('اكتب ملاحظة عند هذه اللحظة…', 'Note at this moment…') : L('اكتب ملاحظة…', 'Write a note…')) + '" maxlength="300" enterkeyhint="done"></div><button type="button" class="gbtn" data-act="note-add" aria-label="' + L('حفظ الملاحظة', 'Save note') + '">' + ic('plus', 's') + '<span class="hide-xs">' + L('حفظ', 'Save') + '</span></button></div>' +
      (notes.length ? '<div class="notes2">' + notes.map(function (nt, i) { return '<div class="nt"><button type="button" class="tstamp num" dir="ltr" data-act="pl-seekto" data-v="' + nt.t + '"' + (video ? '' : ' disabled') + '>' + ic('play', 's') + (video ? clock(nt.t) : '') + '</button><span class="grow small">' + esc(nt.x) + '</span><button type="button" class="ibtn sm" data-act="note-del" data-v="' + i + '" aria-label="' + L('حذف', 'Delete') + '">' + ic('trash', 's') + '</button></div>'; }).join('') + '</div>' : '<p class="xs muted center">' + L('ملاحظاتك خاصة بك. اضغط الوقت للرجوع إلى اللحظة نفسها في الفيديو.', 'Notes are private. Tap a time to jump back to that moment.') + '</p>') + '</div>';
    else if (S.ltab === 'qa' && HAPI.FEED && l.lid && window.PH_LLEC && PH_LLEC.state[l.lid] && typeof PH_LLEC.state[l.lid] === 'object') {
      pane = HAPI.FEED.render(PH_LLEC.state[l.lid], { me: user.name });
    }
    else if (S.ltab === 'qa') {
      var d0 = doctor(c.doc), seen = lget('dseen', {}), changed = false;
      qa.forEach(function (t) { if (t.id && (seen[t.id] || 0) < t.replies.length) { seen[t.id] = t.replies.length; changed = true; } });
      if (changed) { lset('dseen', seen); setTimeout(syncDisc, 0); }
      pane = '<div class="stack disc"><div class="qa-i"><span class="av s32 ' + (d0.g || '') + '">' + esc(d0.initials || '') + '</span><div><b class="small">' + esc(tx(d0.name)) + ' <span class="pill k-mint plain xs">' + L('الأستاذ', 'Instructor') + '</span></b><p class="small">' + L('اكتبوا أسئلتكم وتعليقاتكم عن هذه المحاضرة وسأرد خلال ' + tx(d0.response) + '.', 'Post questions and comments about this lecture — I reply ' + tx(d0.response) + '.') + '</p></div></div>' +
        qa.map(function (q) {
          var rs = q.replies || [];
          return '<div class="th' + (rs.length ? ' answered' : '') + '"><div class="qa-i mine">' + avatarImg('s32') + '<div class="grow"><b class="small">' + esc(user.name) + ' <span class="pill ' + (q.k === 'q' ? 'k-gold' : 'k-slate') + ' plain xs">' + (q.k === 'q' ? L('سؤال', 'Question') : L('تعليق', 'Comment')) + '</span>' + (q.at ? ' <span class="xs muted">' + ago(q.at) + '</span>' : '') + '</b><p class="small">' + esc(q.x) + '</p>' +
            (q.k === 'q' && !rs.length ? '<span class="th-wait xs">' + ic('clock', 's') + L('بانتظار رد الأستاذ', 'Waiting for the instructor') + '</span>' : '') + '</div></div>' +
            rs.map(function (r) { return '<div class="qa-i reply"><span class="av s32 ' + (d0.g || '') + '">' + esc(d0.initials || '') + '</span><div class="grow"><b class="small">' + esc(r.name || tx(d0.name)) + ' <span class="pill k-mint plain xs">' + ic('checkc', 's') + L('ردّ الأستاذ', 'Instructor reply') + '</span> <span class="xs muted">' + ago(r.at) + '</span></b><p class="small">' + esc(r.x) + '</p></div></div>'; }).join('') + '</div>';
        }).join('') +
        '<div class="qa-new">' + seg('qak', S.qak || 'q', [['q', ic('help', 's') + L('سؤال للأستاذ', 'Question')], ['c', ic('msg', 's') + L('تعليق', 'Comment')]], 'full') + '<div class="row fixed"><div class="fld grow">' + ic('msg') + '<input id="qa-in" placeholder="' + ((S.qak || 'q') === 'q' ? L('اكتب سؤالك عن المحاضرة…', 'Ask about this lecture…') : L('اكتب تعليقك…', 'Write a comment…')) + '" maxlength="400" enterkeyhint="send"></div><button type="button" class="gbtn" data-act="qa-send" aria-label="' + L('إرسال', 'Send') + '">' + ic('send', 's') + '</button></div></div></div>';
    }
    else pane = '<div class="ai-mini fixed">' + orb('idle', '', 'pl-orb') + '<div class="grow stack"><b>' + L('اسأل المساعد عن هذه المحاضرة', 'Ask the assistant about this lecture') + '</b><div class="ai-acts">' + [['explain', 'book', L('اشرح المحاضرة', 'Explain it')], ['quiz', 'quiz', L('اختبرني فيها', 'Quiz me')], ['sum', 'text', L('لخّصها', 'Summarise')]].map(function (x) { return '<button type="button" class="ai-a" data-act="ai-lesson" data-v="' + x[0] + '">' + ic(x[1], 's') + x[2] + '</button>'; }).join('') + '</div></div></div>';
    var toolsHtml = '<section class="lt-box glass" data-key="lt-' + lk + '"><div class="lt-tabs fixed" role="tablist">' + tabs.map(function (t) { var on = S.ltab === t[0]; return '<button type="button" role="tab" class="lt-t' + (on ? ' on' : '') + '" data-act="ltab" data-v="' + t[0] + '" aria-selected="' + on + '">' + ic(t[1], 's') + '<span>' + t[2] + '</span>' + (t[3] ? '<i class="num">' + n(t[3]) + '</i>' : '') + '</button>'; }).join('') + '</div><div class="lt-pane" data-key="ltp-' + S.ltab + '">' + pane + '</div></section>';
    var content = '<section class="pl-list glass" data-key="pll-' + cid + '"><div class="pl-lh"><b>' + L('محتوى الكورس', 'Course content') + '</b>' + (en ? '<span class="xs muted num">' + L(n(doneList.length) + ' من ' + n(all.length) + ' · ' + n(cp) + '%', doneList.length + ' of ' + all.length + ' · ' + cp + '%') + '</span>' : '') + '</div>' + (en ? '<span class="bar"><i class="' + w5(cp) + '"></i></span>' : '') + '<div class="pl-scroll">' + contentList(c, cid, key) + '</div></section>';
    return '<div class="lesson-wrap fixed" data-key="lw-' + cid + '"><div class="lesson-main stack">' + head + media + (video ? partsBar(l, lk) + chaptersBlock(l, lk) : '') + (video && TL.files ? filesBlock(l, lk) : '') + toolsHtml + '<div class="pl-mobwrap">' + content + '</div></div><aside class="lesson-side">' + content + '</aside></div>';
  }
  function plUpdate() {
    var t = $('#pl-time'), sk = $('#pl-seek');
    if (t) t.textContent = clock(PL.t); var du = $('#pl-dur'); if (du) du.textContent = clock(PL.dur);
    if (sk && document.activeElement !== sk) sk.value = Math.floor(PL.t);
    if (sk) sk.style.setProperty('--p', (PL.dur ? PL.t / PL.dur * 100 : 0).toFixed(2) + '%');
    var vl = $('#pl-vol'); if (vl) vl.style.setProperty('--p', Math.round((PL.muted ? 0 : PL.vol) * 100) + '%');
    Array.prototype.forEach.call(document.querySelectorAll('.pl-chm i[data-x]'), function (m) { m.style.setProperty('--x', m.dataset.x + '%'); });
    var chs = PL.chs || []; if (chs.length) { var ci = chAt(chs, PL.t), cl = $('#pl-chap'); if (cl) cl.textContent = ci >= 0 ? L('الفصل ', 'Chapter ') + n(ci + 1) + ' · ' + T(chs[ci].t) : ''; Array.prototype.forEach.call(document.querySelectorAll('.lc[data-ch]'), function (b2) { var was = b2.classList.contains('on'), on = +b2.dataset.ch === ci; b2.classList.toggle('on', on); if (on && !was) { var lst = b2.parentElement, r1 = b2.getBoundingClientRect(), r2 = lst.getBoundingClientRect(); if (r1.left < r2.left || r1.right > r2.right) lst.scrollBy({ left: (r1.left + r1.width / 2) - (r2.left + r2.width / 2), behavior: 'smooth' }); } }); }
  }
  function play() {
    PL.ask = false; if (PL.playing || !PL.dur) return; if (PL.ended || PL.t >= PL.dur) { PL.t = 0; PL.ended = false; clearInterval(PL.cdT); PL.cd = null; } PL.playing = true; render();
    PL.timer = setInterval(function () {
      PL.t = Math.min(PL.dur, PL.t + 0.25 * PL.speed); PL.acc += 0.25 * PL.speed;
      if (PL.acc >= 60) { PL.acc -= 60; logAdd(1, 0, 0); }
      var parts = PL.key.split(':'), cid = parts[0], key = parts[1];
      if (Math.floor(PL.t * 4) % 20 === 0) { S.pos[PL.key] = PL.t; lset('pos', S.pos); if (user.live && window.PH_LLEC && PL.lid) PH_LLEC.watch(PL.lid, PL.t, PL.dur); else if (window.PH_DISC && isEnrolled(cid)) PH_DISC.watch(cid, key, meId(), PL.t, PL.dur); }
      if (isEnrolled(cid) && PL.t / PL.dur >= 0.9 && (S.enroll[cid].done || []).indexOf(key) < 0) { markDone(cid, key, L('أحسنت! اكتمل الدرس تلقائياً.', 'Nice! Lesson completed automatically.')); render(); }
      if (PL.t >= PL.dur) { pause(); plEnded(); }
      plUpdate();
    }, 250);
    var wmT = 0; PL.wm = setInterval(function () { var w = $('#wm'); if (!w) return; wmT++; w.style.top = (10 + (wmT * 37) % 70) + '%'; w.style.left = (8 + (wmT * 53) % 60) + '%'; }, 6000);
  }
  function plEnded() {
    PL.ended = true; S.plMenu = null; clearInterval(PL.cdT); PL.cd = null;
    var parts = PL.key.split(':'), c = course(parts[0]), all = lessonsOf(c), idx = all.findIndex(function (x) { return x.key === parts[1]; }), nx = all[idx + 1];
    if (S.autoNext && nx && (isEnrolled(parts[0]) || nx.l.p)) {
      PL.cd = 6; var lk = PL.key;
      PL.cdT = setInterval(function () { if (PL.key !== lk || !PL.ended || S.route.name !== 'lesson') { clearInterval(PL.cdT); return; } PL.cd--; var el = $('#pl-cd'); if (el) el.textContent = n(PL.cd); if (PL.cd <= 0) { clearInterval(PL.cdT); PL.mini = PL.mini; location.hash = '#lesson-' + parts[0] + '-' + nx.key; } }, 1000);
    }
    render();
  }
  function pause() { if (PL.timer) clearInterval(PL.timer); if (PL.wm) clearInterval(PL.wm); PL.timer = PL.wm = null; if (PL.playing && PL.key) { S.pos[PL.key] = PL.t; lset('pos', S.pos); if (user.live && window.PH_LLEC && PL.lid) PH_LLEC.watch(PL.lid, PL.t, PL.dur, true); } PL.playing = false; }

  var SORTS = [['الأعلى تقييماً', 'Top rated'], ['الأكثر طلاباً', 'Most students'], ['الأحدث', 'Newest'], ['السعر: الأقل أولاً', 'Price: low to high']];
  var PRICES = [['مجاني', 'Free'], ['أقل من ٢٥ ألف', 'Under 25k'], ['٢٥–٤٠ ألف', '25k–40k'], ['أكثر من ٤٠ ألف', 'Over 40k']];
  function filtered() {
    var q = S.q.trim().toLowerCase();
    var list = DB.courses.filter(function (c) {
      var d = doctor(c.doc);
      if (c.blocked) return false;
      if (S.disc !== 'all' && c.disc !== S.disc) return false;
      if (S.stage !== null && String(c.stage) !== S.stage) return false;
      if (S.price !== null) { var p = c.price; if ((S.price === '0' && p !== 0) || (S.price === '1' && !(p > 0 && p < 25000)) || (S.price === '2' && !(p >= 25000 && p <= 40000)) || (S.price === '3' && !(p > 40000))) return false; }
      return !q || (c.t[0] + c.t[1] + d.name[0] + d.name[1] + disc(c.disc).name[0] + disc(c.disc).name[1]).toLowerCase().indexOf(q) >= 0;
    });
    var s = +S.sort;
    return list.sort(function (a, b) { return s === 0 ? b.rating - a.rating : s === 1 ? b.students - a.students : s === 2 ? (b.updated > a.updated ? 1 : -1) : a.price - b.price; });
  }
  /* compact row used by the list view (phones): cover thumb, title, instructor, rating, price */
  function courseRow(c) {
    var d = doctor(c.doc), saved = S.saved.indexOf(c.id) >= 0, en = isEnrolled(c.id);
    return '<article class="crow glass" data-key="cr-' + c.id + '"><a class="crow-cover cover ' + c.cover + (c.img ? ' has-img' : '') + '" href="#course-' + c.id + '" aria-label="' + esc(tx(c.t)) + '">' + (c.img ? '<img class="c-img" src="' + esc(c.img) + '" alt="" loading="lazy">' : '') + ic('play') + '</a>' +
      '<div class="crow-b"><div class="row wrap crow-tags">' + badge(c) + (en ? pill('k-green', 'check', L('مشترك', 'Enrolled')) : '') + '</div><a class="crow-t" href="#course-' + c.id + '"><h3>' + esc(tx(c.t)) + '</h3></a>' +
      '<span class="xs muted crow-d">' + esc(tx(d.name)) + ' · ' + (c.noStage ? esc(tx(c.discName)) : tx(REF.stages[c.stage])) + '</span>' +
      '<div class="crow-f">' + stars(c.rating, c.rc) + '<span class="price">' + iqd(c.price) + '</span></div></div>' +
      '<button type="button" class="ibtn sm crow-bm' + (saved ? ' on' : '') + '" data-act="save" data-v="' + c.id + '" aria-pressed="' + saved + '" aria-label="' + L('حفظ', 'Save') + '">' + ic('bookmark') + '</button></article>';
  }
  function stageItems() { return S.disc !== 'all' ? REF.stagesFor(S.disc) : [0, 1, 2, 3, 4, 5]; }
  function explore() {
    var list = filtered(), q = S.q.trim().toLowerCase(), mineD = disc(user.disc);
    var docs = DB.doctors.filter(function (d) { return (S.disc === 'all' || d.disc === S.disc) && (!q || (d.name[0] + d.name[1] + d.title[0] + d.title[1]).toLowerCase().indexOf(q) >= 0); });
    var qq = q, sugs = '';
    if (S.sug && !qq && S.recent.length) sugs = '<div class="sug"><div class="sug-h xs muted"><span class="grow">' + L('عمليات بحث أخيرة', 'Recent searches') + '</span><button type="button" class="linkbtn xs" data-act="clear-recent">' + L('مسح', 'Clear') + '</button></div><div class="chips">' + S.recent.map(function (r) { return '<button type="button" class="chip sm" data-act="use-q" data-v="' + esc(r) + '">' + ic('clock', 's') + esc(r) + '</button>'; }).join('') + '</div></div>';
    else if (S.sug && qq) { var hits = DB.courses.filter(function (c) { return !c.blocked && (c.t[0] + ' ' + c.t[1]).toLowerCase().indexOf(qq) >= 0; }).slice(0, 4).map(function (c) { return '<a class="sug-i" href="#course-' + c.id + '">' + ic('book', 's') + '<span class="grow">' + esc(tx(c.t)) + '</span><span class="xs muted">' + tx(disc(c.disc).name) + '</span></a>'; })
      .concat(DB.doctors.filter(function (d) { return (d.name[0] + ' ' + d.name[1]).toLowerCase().indexOf(qq) >= 0; }).slice(0, 3).map(function (d) { return '<a class="sug-i" href="#doctor-' + d.id + '">' + ic('teacher', 's') + '<span class="grow">' + esc(tx(d.name)) + '</span><span class="xs muted">' + esc(tx(d.title)) + '</span></a>'; }));
      if (hits.length) sugs = '<div class="sug">' + hits.join('') + '</div>'; }
    /* field chips: the student's own field first, with icons */
    var fl = REF.disciplines.filter(function (x) { return x.id !== 'other'; }).sort(function (a, b) { return (b.id === user.disc) - (a.id === user.disc); });
    var chips = '<div class="chips scroll fixed fchips" role="group" aria-label="' + L('التخصص', 'Field') + '">' + '<button type="button" class="chip" data-act="disc" data-v="all" aria-pressed="' + (S.disc === 'all') + '">' + ic('grid', 's') + L('الكل', 'All') + '</button>' +
      fl.map(function (x) { return '<button type="button" class="chip ' + x.k + (x.id === user.disc ? ' mine' : '') + '" data-act="disc" data-v="' + x.id + '" aria-pressed="' + (S.disc === x.id) + '">' + ic(x.icon, 's') + tx(x.name) + (x.id === user.disc ? '<span class="mine-dot" aria-label="' + L('تخصصك', 'Your field') + '"></span>' : '') + '</button>'; }).join('') + '</div>';
    var dsel = disc(S.disc);
    var filters = '<div class="grid g3 filters">' +
      dd({ id: 'f-stage', icon: 'cap', label: L('المرحلة', 'Year') + (dsel ? '<span class="dd-sub"> · ' + tx(dsel.name) + '</span>' : ''), value: S.stage !== null ? tx(REF.stages[+S.stage]) : '', ph: L('كل المراحل', 'All years'), panel: function () {
        return '<div class="dd-list" role="listbox"><button type="button" class="opt" role="option" data-act="pick" data-dd="f-stage" data-v="" aria-selected="' + (S.stage === null) + '"><span class="grow"><b>' + L('كل المراحل', 'All years') + '</b></span>' + (S.stage === null ? ic('check') : '') + '</button>' +
          (user.stage != null && stageItems().indexOf(+user.stage) >= 0 ? '<button type="button" class="opt" role="option" data-act="pick" data-dd="f-stage" data-v="' + user.stage + '" aria-selected="false"><span class="grow"><b>' + L('مرحلتي', 'My year') + '</b><small class="d-block muted">' + tx(REF.stages[+user.stage]) + '</small></span>' + ic('user', 's') + '</button>' : '') +
          stageItems().map(function (i) { var on = S.stage === String(i); return '<button type="button" class="opt" role="option" data-act="pick" data-dd="f-stage" data-v="' + i + '" aria-selected="' + on + '"><span class="grow"><b>' + tx(REF.stages[i]) + '</b></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>';
      } }) +
      dd({ id: 'f-price', icon: 'card', label: L('السعر', 'Price'), value: S.price !== null ? tx(PRICES[+S.price]) : '', ph: L('كل الأسعار', 'Any price'), panel: function () { return opts('f-price', PRICES, S.price, L('كل الأسعار', 'Any price')); } }) +
      dd({ id: 'f-sort', icon: 'sliders', label: L('الترتيب', 'Sort'), value: tx(SORTS[+S.sort]), panel: function () { return opts('f-sort', SORTS, S.sort); } }) + '</div>';
    /* active filters as removable chips */
    var act = [];
    if (S.q.trim()) act.push(['q', ic('search', 's') + '«' + esc(S.q.trim()) + '»']);
    if (S.disc !== 'all') act.push(['disc', ic(dsel.icon, 's') + tx(dsel.name)]);
    if (S.stage !== null) act.push(['stage', ic('cap', 's') + tx(REF.stages[+S.stage])]);
    if (S.price !== null) act.push(['price', ic('card', 's') + tx(PRICES[+S.price])]);
    var actRow = act.length ? '<div class="chips active-f fixed">' + act.map(function (x) { return '<button type="button" class="chip sm on" data-act="unf" data-v="' + x[0] + '" aria-label="' + L('إزالة', 'Remove') + '">' + x[1] + ic('x', 's') + '</button>'; }).join('') + (act.length > 1 ? '<button type="button" class="linkbtn xs" data-act="clear">' + L('مسح الكل', 'Clear all') + '</button>' : '') + '</div>' : '';
    var search = '<div class="card glass stack search-card" data-key="search"><div class="fld big">' + ic('search') + '<input id="q" type="search" value="' + esc(S.q) + '" placeholder="' + L('ابحث عن كورس، مادة، أو أستاذ…', 'Search courses, subjects or instructors…') + '" enterkeyhint="search" autocomplete="off"></div><div class="sug-slot">' + sugs + '</div>' + chips + filters + actRow + '</div>';
    /* results bar: tabs + count + view toggle */
    var bar = '<div class="res-bar fixed" data-key="resbar">' + seg('etab', S.etab, [['courses', L('الكورسات', 'Courses') + ' <span class="cnt num">' + n(list.length) + '</span>'], ['docs', L('الأساتذة', 'Instructors') + ' <span class="cnt num">' + n(docs.length) + '</span>']], 'etabs') +
      (S.etab === 'courses' ? '<div class="seg fixed vtog" role="group" aria-label="' + L('طريقة العرض', 'View') + '"><span class="seg-ind" aria-hidden="true"></span><button type="button" data-act="eview" data-v="list" aria-pressed="' + (S.eview === 'list') + '" aria-label="' + L('قائمة', 'List') + '">' + ic('list', 's') + '</button><button type="button" data-act="eview" data-v="grid" aria-pressed="' + (S.eview === 'grid') + '" aria-label="' + L('شبكة', 'Grid') + '">' + ic('grid', 's') + '</button></div>' : '') + '</div>';
    var empty;
    if (S.etab === 'courses' && !list.length) {
      var fixes = [];
      if (S.stage !== null) fixes.push(['stage', L('إزالة فلتر المرحلة', 'Remove year filter')]);
      if (S.price !== null) fixes.push(['price', L('إزالة فلتر السعر', 'Remove price filter')]);
      if (S.disc !== 'all') fixes.push(['disc', L('كل التخصصات', 'All fields')]);
      if (S.q.trim()) fixes.push(['q', L('مسح البحث', 'Clear search')]);
      if (!DB.courses.filter(function (c) { return c.srv || !user.live; }).length) empty = '<div class="empty glass card soon-cat"><span class="ti">' + ic('book', 'xl') + '</span><h3>' + L('الكورسات الأولى قيد الإعداد', 'The first courses are being prepared') + '</h3><p class="muted small">' + L('الأساتذة يجهّزون كورساتهم الآن بعد مراجعتها. سنرسل لك تنبيهاً فور نشر أول كورس في تخصصك.', 'Instructors are preparing their courses now, after review. We’ll alert you as soon as the first course in your field is published.') + '</p><div class="row wrap center-row"><a class="btn sm" href="https://t.me/Pharmosia" target="_blank" rel="noopener">' + ic('btg', 's') + L('تابع القناة الرسمية', 'Follow the official channel') + '</a>' + (EXT ? '' : '<button type="button" class="btn sm" data-act="apply-teach">' + ic('teacher', 's') + L('أنت أستاذ؟ انشر كورسك', 'Teaching? Publish your course') + '</button>') + '</div></div>';
      else empty = '<div class="empty glass card"><span class="ti">' + ic('search', 'xl') + '</span><h3>' + L('لا توجد كورسات بهذه الفلاتر', 'No courses match these filters') + '</h3><p class="muted small">' + L('جرّب توسيع البحث:', 'Try widening your search:') + '</p><div class="row wrap center-row">' + fixes.map(function (f) { return '<button type="button" class="btn sm" data-act="unf" data-v="' + f[0] + '">' + ic('x', 's') + f[1] + '</button>'; }).join('') + '</div></div>';
    }
    var body = S.etab === 'docs'
      ? (docs.length ? '<div class="grid g3 dgrid" data-key="dres">' + docs.map(doctorCard).join('') + '</div>' : '<div class="empty glass card"><span class="ti">' + ic('teacher', 'xl') + '</span><h3>' + L('لا أساتذة بهذا البحث', 'No instructors found') + '</h3><p class="muted small">' + L('جرّب تخصصاً آخر أو امسح البحث.', 'Try another field or clear the search.') + '</p><button type="button" class="btn sm" data-act="clear">' + L('مسح الفلاتر', 'Clear filters') + '</button></div>')
      : (list.length ? (S.eview === 'list' ? '<div class="clist" data-key="res-l">' + list.map(courseRow).join('') + '</div>' : '<div class="grid g3 cgrid" data-key="res">' + list.map(courseCard).join('') + '</div>') : empty);
    return search + bar + '<section class="stack" data-key="results">' + body + '</section>';
  }

  function howTo(d, c) {
    var ch = d.channel, tg = ch.type === 'telegram';
    return '<div class="steps">' +
      '<div class="step done"><div class="sn"><span class="num">1</span></div><div class="sc"><b>' + L('اختر الكورس وراجع الشروط', 'Choose the course and read the terms') + '</b><span>' + L('السعر ومدة الوصول وشروط الأستاذ ظاهرة في هذه الصفحة.', 'Price, access period and the instructor’s terms are on this page.') + '</span></div></div>' +
      '<div class="step now"><div class="sn"><span class="num">2</span></div><div class="sc"><b>' + L('تواصل مع الأستاذ عبر ' + (tg ? 'تيليجرام' : 'واتساب'), 'Message the instructor on ' + (tg ? 'Telegram' : 'WhatsApp')) + '</b><span>' + L('أرسل اسم الكورس واسم المستخدم في فارموسيا. الأستاذ يحدد طريقة الدفع.', 'Send the course name and your Pharmosia username. The instructor sets the payment method.') + '</span></div></div>' +
      '<div class="step"><div class="sn"><span class="num">3</span></div><div class="sc"><b>' + L('استلم كود التفعيل', 'Receive your activation code') + '</b><span>' + L('كود خاص بحسابك، يصلك بعد تأكيد الدفع — ' + tx(d.response) + ' عادةً.', 'A code for your account only, sent after payment is confirmed — usually ' + tx(d.response) + '.') + '</span></div></div>' +
      '<div class="step"><div class="sn"><span class="num">4</span></div><div class="sc"><b>' + L('أدخل الكود وابدأ', 'Enter the code and start') + '</b><span>' + L('يُفتح الكورس فوراً لمدة ' + n(c ? c.access : 365) + ' يوماً.', 'The course opens instantly' + (c ? ' for ' + c.access + ' days' : '') + '.') + '</span></div></div></div>';
  }
  /* live: access is granted by an account-bound code the instructor issues to your account ID */
  /* live: suggest a university that isn't listed; the owner adds or declines it (I4) */
  function uniSuggest() {
    var my = LENG.state.plat && LENG.state.plat.my_university_request, f = S.uniSug;
    if (my && my.status === 'open') return '<div class="alert k-sky uni-sug"><span class="ic">' + ic('clock') + '</span><div class="small">' + L('اقتراحك «', 'Your suggestion “') + '<b dir="auto">' + esc(my.name) + '</b>' + L('» قيد المراجعة. سيصلك إشعار بالقرار.', '” is under review. You’ll be notified.') + '</div></div>';
    var last = my && my.status === 'declined' ? '<p class="xs muted">' + L('لم يُضف اقتراحك السابق «', 'Your earlier suggestion “') + esc(my.name) + L('». يمكنك اقتراح جامعة أخرى.', '” wasn’t added. You can suggest another.') + '</p>' : '';
    if (!f) return '<div class="uni-sug">' + last + '<button type="button" class="linkbtn small" data-act="us-open">' + ic('plus', 's') + L('جامعتي غير موجودة؟ اقترحها', 'University not listed? Suggest it') + '</button></div>';
    return '<div class="uni-sug stack">' + last + '<b class="small">' + L('اقتراح جامعة', 'Suggest a university') + '</b>' +
      '<div class="fld">' + ic('building') + '<input id="us-name" dir="auto" value="' + esc(f.name) + '" maxlength="120" placeholder="' + L('اسم الجامعة أو الكلية', 'University or college name') + '"></div>' +
      '<div class="fld">' + ic('pin') + '<input id="us-gov" dir="auto" value="' + esc(f.gov) + '" maxlength="60" placeholder="' + L('المحافظة', 'Governorate') + '"></div>' +
      '<div class="row wrap"><button type="button" class="chip sm" data-act="us-kind" data-v="gov" aria-pressed="' + (f.kind === 'gov') + '">' + L('حكومية', 'Public') + '</button><button type="button" class="chip sm" data-act="us-kind" data-v="priv" aria-pressed="' + (f.kind === 'priv') + '">' + L('أهلية', 'Private') + '</button></div>' +
      '<div class="fld">' + ic('globe') + '<input id="us-site" class="ltr" dir="ltr" value="' + esc(f.site) + '" maxlength="200" placeholder="' + L('الموقع الرسمي (اختياري)', 'Official site (optional)') + '"></div>' +
      '<div class="row"><button type="button" class="btn sm" data-act="us-close">' + L('إلغاء', 'Cancel') + '</button><span class="grow"></span><button type="button" class="gbtn sm" data-act="us-send"' + (S.busyUni ? ' disabled' : '') + '>' + ic('send', 's') + L('أرسل الاقتراح', 'Send suggestion') + '</button></div></div>';
  }
  function liveBuy(c) {
    /* live mode: a tracked subscription request first (one-tap activation); pasting a code stays as the alternative */
    return (LENG ? reqBox(c, {}) + '<div class="or-sep"><span class="xs muted">' + L('أو لديك كود من الأستاذ؟', 'Or have a code from the instructor?') + '</span></div>' : '') +
      '<div class="acct-id"><span class="xs muted">' + L('معرّف حسابك (يطلبه الأستاذ لإصدار كود يدوي)', 'Your account ID (for a code issued by hand)') + '</span><div class="row"><code class="ltr grow">' + esc(user.id) + '</code><button type="button" class="btn sm" data-act="copy-id">' + ic('copy', 's') + L('نسخ', 'Copy') + '</button></div></div>' + codeBox(c.id);
  }
  function liveParts(c) {
    return { req: LENG ? reqBox(c, {}) : '', code: codeBox(c.id), id: '<div class="acct-id"><span class="xs muted">' + L('معرّف حسابك (يطلبه الأستاذ لإصدار الكود)', 'Your account ID (the instructor needs it for your code)') + '</span><div class="row"><code class="ltr grow">' + esc(user.id) + '</code><button type="button" class="btn sm" data-act="copy-id">' + ic('copy', 's') + L('نسخ', 'Copy') + '</button></div></div>' };
  }
  function contactCard(d) {
    if (d.srv) return '<div class="contact glass"><div class="ch fixed"><span class="ic k-mint">' + ic('msg', 'l') + '</span><div class="grow"><b>' + L('التواصل مع الأستاذ', 'Contacting the instructor') + '</b><span class="d-block small muted">' + L('قناة التواصل تظهر هنا عند إضافتها من الاستوديو.', 'The contact channel appears here once added in the studio.') + '</span></div></div><p class="xs muted row top-al">' + ic('shield', 's') + L('ادفع فقط عبر الحساب الرسمي للأستاذ. فارموسيا لا تطلب منك الدفع لأي حساب آخر.', 'Only pay through the instructor’s official account. Pharmosia never asks you to pay any other account.') + '</p></div>';
    var tg = d.channel.type === 'telegram';
    return '<div class="contact glass"><div class="ch fixed"><span class="ic ' + (tg ? 'tg' : 'wa') + '">' + ic(tg ? 'tg' : 'wa', 'l') + '</span><div class="grow"><b>' + (tg ? L('تيليجرام', 'Telegram') : L('واتساب', 'WhatsApp')) + '</b><span class="ltr d-block small">' + esc(d.channel.handle) + '</span></div>' + pill('k-green', 'check', L('موثّق', 'Verified')) + '</div>' +
      '<dl class="kv"><dt>' + L('وقت الرد', 'Replies') + '</dt><dd>' + tx(d.response) + '</dd><dt>' + L('ساعات التواصل', 'Hours') + '</dt><dd>' + tx(d.hours) + '</dd><dt>' + L('اللغات', 'Languages') + '</dt><dd>' + tx(d.langs) + '</dd></dl>' +
      '<button type="button" class="' + (tg ? 'tgbtn' : 'wabtn') + ' full" data-act="contact" data-v="' + d.id + '">' + ic(tg ? 'tg' : 'wa') + L('راسل الأستاذ للاشتراك', 'Message to subscribe') + '</button>' +
      '<p class="xs muted row top-al">' + ic('shield', 's') + L('ادفع فقط عبر الحساب الظاهر هنا. فارموسيا لا تطلب منك الدفع لأي حساب آخر.', 'Only pay through the account shown here. Pharmosia never asks you to pay any other account.') + '</p></div>';
  }
  function reviewsBlock(list, total, rating) {
    if (!total) return '<div class="empty glass card"><span class="ti">' + ic('star', 'xl') + '</span><h3>' + L('لا توجد تقييمات بعد', 'No reviews yet') + '</h3><p class="muted small">' + L('يقيّم الطلاب الكورس بعد الاشتراك.', 'Students review after subscribing.') + '</p></div>';
    var dist = [0.78, 0.15, 0.04, 0.02, 0.01];
    return '<div class="card glass"><div class="row fixed top-al rv-head"><div class="center"><span class="bigscore">' + rating.toFixed(1) + '</span><div>' + stars(rating) + '</div><span class="xs muted">' + n(total) + ' ' + L('تقييم', 'ratings') + '</span></div><div class="rbars">' +
      dist.map(function (p, i) { return '<div class="rbar"><span>' + (5 - i) + '</span><span class="bar"><i class="' + w5(p * 100) + '"></i></span><span class="muted">' + Math.round(p * 100) + '%</span></div>'; }).join('') + '</div></div>' +
      '<div class="list">' + list.map(function (r) {
        return '<div class="review"><div class="row"><span class="av ' + r.g + ' s32">' + esc(r.av) + '</span><b class="grow">' + tx(r.by) + '</b>' + stars(r.stars) + '<span class="xs muted">' + tx(r.when) + '</span></div><p class="small">' + tx(r.txt) + '</p>' + (r.reply ? '<div class="reply"><b>' + L('رد الأستاذ: ', 'Instructor reply: ') + '</b>' + tx(r.reply) + '</div>' : '') + '</div>';
      }).join('') + '</div><p class="xs muted">' + L('يستطيع تقييم الكورس فقط من فعّله بكود صحيح.', 'Only students who activated the course with a valid code can rate it.') + '</p></div>';
  }
  function liveDetail(c) { if (c.srv && !c.detail && !c.loading && LV) { c.loading = true; LV.detail(c).then(function () { c.loading = false; render(); }, function () { c.loading = false; c.detailError = 'network'; render(); }); } return c.srv && !c.detail; }
  /* instructor channels & accounts for this course */
  var CH = { tg: ['tg', 'تيليجرام', 'Telegram', 'https://t.me/'], wa: ['wa', 'واتساب', 'WhatsApp', 'https://wa.me/'], ig: ['ig', 'إنستغرام', 'Instagram', 'https://instagram.com/'], yt: ['yt', 'يوتيوب', 'YouTube', 'https://youtube.com/@'] };
  function chUrl(k, h) { h = String(h || '').trim(); if (/^https:\/\//.test(h)) return h; h = h.replace(/^@/, ''); if (k === 'wa') h = h.replace(/\D/g, ''); return CH[k][3] + encodeURIComponent(h); }
  function channelsBlock(c, d) {
    var links = Object.assign({}, c.links || {});
    if (d && d.channel && d.channel.type && !links[d.channel.type === 'telegram' ? 'tg' : 'wa']) links[d.channel.type === 'telegram' ? 'tg' : 'wa'] = d.channel.handle || d.channel.h || '';
    var ks = Object.keys(CH).filter(function (k) { return links[k]; });
    if (!ks.length) return '';
    return '<section class="card glass stack"><h2>' + L('القنوات والحسابات', 'Channels & accounts') + '</h2><div class="ch-list">' + ks.map(function (k) { return '<a class="ch-i ch-' + k + '" href="' + esc(chUrl(k, links[k])) + '" target="_blank" rel="noopener noreferrer"><span class="ch-ic">' + ic(CH[k][0]) + '</span><span class="grow"><b>' + L(CH[k][1], CH[k][2]) + '</b><span class="xs muted ltr" dir="ltr">' + esc(String(links[k]).replace(/^https:\/\/(www\.)?/, '')) + '</span></span>' + ic('link', 's') + '</a>'; }).join('') + '</div><p class="xs muted">' + L('تفتح في تطبيقاتها خارج فارموسيا.', 'These open in their own apps, outside Pharmosia.') + '</p></section>';
  }
  function coursePage(id) {
    var c = course(id); if (!c) return notFound();
    liveDetail(c);
    if (S.ctabFor !== id) { S.ctabFor = id; S.ctab = 'about'; S.rvAll = false; }
    var d = doctor(c.doc), en = isEnrolled(id), saved = S.saved.indexOf(id) >= 0;
    var revs = DB.reviews.filter(function (r) { return r.c === id; }); if (!revs.length && !c.studio) revs = DB.reviews.slice(0, 2);
    var all = lessonsOf(c), prev = all.find(function (x) { return x.l.p; }), freeN = all.filter(function (x) { return x.l.p; }).length;
    /* compact hero: tags, title, instructor, rating, and quick actions */
    var head = '<section class="c-hero cover ' + c.cover + (c.img ? ' has-img' : '') + '" data-key="ch-' + id + '">' + (c.img ? '<img class="c-img" src="' + esc(c.img) + '" alt="">' : '') + '<div class="c-hero-in"><div class="row wrap">' + badge(c) + '<span class="tag on-dark">' + (c.noStage ? esc(tx(c.discName)) + ' · ' + esc(c.academy || '') : tx(disc(c.disc).name) + ' · ' + tx(REF.stages[c.stage])) + '</span>' + (en ? pill('k-green', 'check', L('مشترك', 'Enrolled')) : '') + '</div><h1>' + esc(tx(c.t)) + '</h1>' +
      '<a class="doc on-dark" href="#doctor-' + d.id + '">' + docAv(d, 's40') + '<span><b>' + esc(tx(d.name)) + '</b><span class="xs d-block">' + esc(tx(d.title)) + '</span></span><span class="verified">' + ic('check') + '</span></a>' +
      '<div class="row wrap c-meta">' + stars(c.rating, c.rc) + '<span>' + ic('users', 's') + n(c.students) + ' ' + L('طالب', 'students') + '</span><span>' + ic('clock', 's') + L('آخر تحديث ', 'Updated ') + '<span class="num">' + c.updated + '</span></span></div>' +
      '<div class="row wrap c-acts fixed">' + (prev && !en ? '<a class="hbtn" href="#lesson-' + id + '-' + prev.key + '">' + ic('play', 's') + L('شاهد المعاينة', 'Watch preview') + '</a>' : '') +
      '<button type="button" class="hbtn icon' + (saved ? ' on' : '') + '" data-act="save" data-v="' + id + '" aria-pressed="' + saved + '" aria-label="' + L('حفظ', 'Save') + '">' + ic('bookmark', 's') + '</button><button type="button" class="hbtn icon" data-act="share" aria-label="' + L('مشاركة', 'Share') + '">' + ic('share', 's') + '</button></div></div></section>';
    /* one compact strip instead of four big cards */
    var facts = '<div class="fact-strip glass fixed" data-key="facts">' + [['video', c.lessons, L('درس', 'lessons')], ['clock', c.hours, L('ساعة', 'hours')], ['file', c.files, L('ملف', 'files')], ['quiz', c.quizzes, L('اختبار', 'quizzes')]].map(function (f) { return '<span class="fs-i">' + ic(f[0], 's') + '<b class="num">' + n(f[1]) + '</b><span class="xs muted">' + f[2] + '</span></span>'; }).join('') + '</div>';
    var curr = '<div class="pl-list course-content">' + contentList(c, id, null, { openFirst: true }) + '</div>';
    var buyInner = (en ? '<div class="ticket"><span class="xs muted">' + L('اشتراكك فعّال', 'Your subscription is active') + '</span><div class="code">' + esc(S.enroll[id].code) + '</div><div class="cut"></div><div class="row between"><span>' + L('متبقٍ', 'Remaining') + '</span><b class="num">' + n(daysLeft(id)) + ' ' + L('يوماً', 'days') + '</b></div></div><div class="row fixed">' + ring(progOf(id), 64) + '<span class="grow small"><b class="d-block">' + L('تقدّمك', 'Your progress') + '</b>' + (nextLesson(id) ? L('التالي: ', 'Next: ') + esc(tx(nextLesson(id).l.t)) : L('أنهيت الكورس!', 'Course complete!')) + '</span></div>' + (nextLesson(id) ? '<a class="gbtn lg full" href="#lesson-' + id + '-' + nextLesson(id).key + '">' + ic('play') + L('أكمل الدرس التالي', 'Continue next lesson') + '</a>' : '') + '<a class="btn full" href="#progress">' + ic('chart', 's') + L('تحليلات تقدّمي', 'My progress analytics') + '</a>'
        : '<div class="row between"><span class="price big">' + iqd(c.price) + '</span><span class="pill k-mint plain">' + ic('clock', 's') + L(n(c.access) + ' يوماً', c.access + ' days') + '</span></div>' +
          '<ul class="feats-l"><li>' + ic('clock', 's') + L('وصول لمدة ' + n(c.access) + ' يوماً من التفعيل', c.access + ' days of access from activation') + '</li><li>' + ic('video', 's') + L(n(c.lessons) + ' درساً و' + n(c.files) + ' ملفاً', c.lessons + ' lessons and ' + c.files + ' files') + '</li><li>' + ic('quiz', 's') + L(n(c.quizzes) + ' اختبارات تفاعلية', c.quizzes + ' interactive quizzes') + '</li>' + (c.live ? '<li>' + ic('live', 's') + L('جلسات مباشرة أسبوعية', 'Weekly live sessions') + '</li>' : '') + (c.srv ? '' : '<li>' + ic('tg', 's') + L('قناة نقاش خاصة بالمشتركين', 'Private subscriber channel') + '</li>') + '</ul>' +
          (c.srv && SOC ? SOC.joinSteps(c, d, liveParts(c)) : c.srv ? liveBuy(c) : c.price === 0 ? '<button type="button" class="gbtn lg full" data-act="free" data-v="' + id + '">' + ic('gift') + L('سجّل مجاناً', 'Enrol for free') + '</button>' : (c.price ? '<div class="hsteps fixed">' + [[L('راسل الأستاذ', 'Message'), 'msg'], [L('ادفع له', 'Pay them'), 'card'], [L('استلم الكود', 'Get code'), 'key'], [L('فعّل', 'Activate'), 'unlock']].map(function (x, i) { return '<span class="hs"><i class="num">' + n(i + 1) + '</i>' + ic(x[1], 's') + '<b>' + x[0] + '</b></span>'; }).join('') + '</div>' : '') + reqBox(c, d) + contactCard(d) + '<details class="havecode"' + (S.ctab === 'join' ? ' open' : '') + '><summary>' + ic('key', 's') + L('عندي كود تفعيل', 'I already have a code') + '</summary>' + codeBox(id) + '</details>'));
    var buy = S.ctab === 'join' ? '' : '<aside class="stack sticky c-side" data-key="buy-' + id + '"><div class="card glass stack buy">' + buyInner + '</div></aside>';
    /* tabs replace the long scroll; the subscribe tab exists on phones/tablets where the side card is hidden */
    var shown = S.rvAll ? revs : revs.slice(0, 3);
    var tabs = '<div class="tabs-seg c-tabs" data-key="ctabs">' + seg('ctab', S.ctab, [['about', ic('info', 's') + L('نبذة', 'About')], ['content', ic('layers', 's') + L('المحتوى', 'Content')], ['reviews', ic('star', 's') + L('التقييمات', 'Reviews') + ' <span class="cnt num">' + n(c.rc || 0) + '</span>']].concat(c.srv && SOC ? [['discuss', ic('msg', 's') + L('النقاش', 'Q&A')]] : []).concat([['join', ic(en ? 'checkc' : 'key', 's') + (en ? L('اشتراكي', 'My access') : L('الاشتراك', 'Subscribe'))]]), 'ctabs') + '</div>';
    var pane;
    if (S.ctab === 'content') pane = '<section class="stack"><div class="sec-h"><h2>' + L('محتوى الكورس', 'Course content') + '</h2><span class="xs muted">' + L(n(c.curr.length) + ' مواضيع · ' + n(all.length) + ' محاضرة' + (freeN && !en ? ' · ' + n(freeN) + ' مجانية' : ''), c.curr.length + ' topics · ' + all.length + ' lectures' + (freeN && !en ? ' · ' + freeN + ' free' : '')) + '</span></div>' + curr + '</section>';
    else if (S.ctab === 'reviews' && c.srv && SOC) pane = SOC.reviewsPane(c);
    else if (S.ctab === 'discuss' && SOC) pane = SOC.discussPane(c);
    else if (S.ctab === 'reviews') pane = '<section class="stack">' + reviewsBlock(shown, c.rc, c.rating) + (revs.length > 3 ? '<button type="button" class="btn" data-act="rv-all">' + (S.rvAll ? L('عرض أقل', 'Show less') : L('عرض كل التقييمات', 'Show all reviews')) + '</button>' : '') + '</section>';
    else if (S.ctab === 'join') pane = '<section class="card glass stack buy join-pane">' + buyInner + '</section>' + (c.price && !c.srv && !en ? '<section class="card glass stack"><h2>' + L('طريقة الاشتراك بالتفصيل', 'How subscribing works') + '</h2>' + howTo(d, c) + '</section>' : '');
    else pane = (c.desc && tx(c.desc) ? '<section class="card glass stack"><h2>' + L('عن الكورس', 'About this course') + '</h2><p class="prose-p">' + esc(tx(c.desc)) + '</p></section>' : '') + (c.srv && SOC ? SOC.channels(c, d) : channelsBlock(c, d)) +
      (c.outcomes.length ? '<section class="card glass stack"><h2>' + L('ماذا ستتعلّم', 'What you’ll learn') + '</h2><div class="grid g2">' + c.outcomes.map(function (o) { return '<p class="feat">' + ic('checkc') + esc(tx(o)) + '</p>'; }).join('') + '</div></section>' : '') +
      '<section class="stack info-list">' + dd({ id: 'c-req', icon: 'info', k: 'k-sky', value: L('المتطلبات', 'Requirements'), panel: function () { return '<ul class="plain-l">' + c.reqs.map(function (r) { return '<li>' + ic('check', 's') + esc(tx(r)) + '</li>'; }).join('') + '</ul>'; } }) +
      dd({ id: 'c-terms', icon: 'review', k: 'k-gold', value: L('شروط الأستاذ لهذا الكورس', 'Instructor’s terms for this course'), panel: function () { return '<ul class="plain-l">' + d.terms.map(function (t) { return '<li>' + ic('check', 's') + esc(tx(t)) + '</li>'; }).join('') + '</ul><a class="linkbtn small" href="#terms">' + L('شروط فارموسيا العامة', 'Pharmosia general terms') + '</a>'; } }) +
      dd({ id: 'c-faq', icon: 'help', k: 'k-mint', value: L('أسئلة شائعة', 'FAQ'), panel: function () { return faqList(FAQ_COURSE); } }) + (user.role === 'student' && (LENG || (window.PH_INBOX && !user.live)) ? dd({ id: 'c-report', icon: 'warn', k: 'k-rose', value: L('إبلاغ عن مشكلة في الكورس', 'Report a problem with this course'), panel: function () { return reportPanel(id); } }) : '') + '</section>';
    var more = d.courses.filter(function (x) { return x !== id && course(x); });
    var main = '<div class="stack">' + facts + tabs + '<div class="c-pane stack" data-key="cp-' + S.ctab + '">' + pane + '</div>' +
      (more.length ? '<section class="stack"><div class="sec-h"><h2>' + L('كورسات أخرى للأستاذ', 'More from this instructor') + '</h2><a class="linkbtn" href="#doctor-' + d.id + '">' + L('ملف الأستاذ', 'Profile') + '</a></div><div class="hscroll fixed">' + more.map(function (x) { return courseCard(course(x)); }).join('') + '</div></section>' : '') + '</div>';
    var cta = '<div class="cta-bar glass fixed">' + (en ? '<span class="grow small"><b class="d-block">' + L('تقدّمك ' + progOf(id) + '%', 'Progress ' + progOf(id) + '%') + '</b><span class="bar"><i class="' + w5(progOf(id)) + '"></i></span></span>' + (nextLesson(id) ? '<a class="gbtn" href="#lesson-' + id + '-' + nextLesson(id).key + '">' + ic('play', 's') + L('أكمل', 'Continue') + '</a>' : '')
      : '<span class="grow"><span class="price">' + iqd(c.price) + '</span><span class="xs muted d-block">' + L(n(c.access) + ' يوماً وصول', c.access + ' days access') + '</span></span>' + (c.price === 0 ? '<button type="button" class="gbtn" data-act="free" data-v="' + id + '">' + L('سجّل مجاناً', 'Enrol free') + '</button>' : '<button type="button" class="ibtn" data-act="to-code" aria-label="' + L('عندي كود', 'I have a code') + '">' + ic('key') + '</button>' + (c.srv ? '<button type="button" class="gbtn" data-act="to-code">' + ic('key', 's') + L('فعّل بكود', 'Activate with a code') + '</button>' : '<button type="button" class="' + (d.channel.type === 'telegram' ? 'tgbtn' : 'wabtn') + '" data-act="contact" data-v="' + d.id + '">' + ic(d.channel.type === 'telegram' ? 'tg' : 'wa', 's') + L('اشترك', 'Subscribe') + '</button>'))) + '</div>';
    CTA = cta;
    return head + '<div class="cols wide-side fixed">' + main + buy + '</div>';
  }
  var RPR = [['محتوى منسوخ أو بدون حقوق', 'Copied or unlicensed content'], ['أسئلة امتحان مسرّبة', 'Leaked exam questions'], ['ادعاء اعتماد أو شراكة غير صحيح', 'False accreditation or partnership claim'], ['طلب دفع خارج قناة الأستاذ المعلنة', 'Payment requested outside the listed channel'], ['محتوى مسيء أو غير لائق', 'Offensive or inappropriate content'], ['الكورس لا يطابق الوصف', 'Course doesn’t match its description']];
  function reportPanel(cid) {
    var done = lget('reported', {})[cid];
    if (done) return '<div class="dd-panel-pad"><div class="alert k-green"><span class="ic">' + ic('checkc') + '</span><div class="small">' + L('وصل بلاغك لإدارة فارموسيا وستتم مراجعته. شكراً لمساعدتك.', 'Your report reached the Pharmosia team and will be reviewed. Thank you.') + '</div></div></div>';
    var rp = S.rp || (S.rp = { reason: null, note: '' });
    return '<div class="dd-panel-pad stack"><p class="xs muted">' + L('البلاغ يصل للإدارة فقط ولا يظهر اسمك للأستاذ.', 'Reports go to the team only; the instructor doesn’t see your name.') + '</p><div class="chips fixed rp-chips">' + RPR.map(function (r, i) { return '<button type="button" class="chip" data-act="rp-reason" data-v="' + i + '" aria-pressed="' + (rp.reason === i) + '">' + tx(r) + '</button>'; }).join('') + '</div>' +
      '<div class="fld">' + ic('text') + '<textarea data-rp="1" rows="2" maxlength="400" placeholder="' + L('تفاصيل تساعدنا (اختياري)', 'Details that help us (optional)') + '">' + esc(rp.note) + '</textarea></div><button type="button" class="' + (rp.reason !== null ? 'gbtn' : 'btn') + '" data-act="rp-send" data-v="' + cid + '"' + (rp.reason !== null ? '' : ' aria-disabled="true"') + '>' + ic('send', 's') + L('إرسال البلاغ', 'Send report') + '</button></div>';
  }
  var FAQ_COURSE = [
    [['هل يمكنني مشاهدة الكورس على أكثر من جهاز؟', 'Can I watch on more than one device?'], ['نعم على أجهزتك الشخصية: يبقى حسابك مفتوحاً على ٣ أجهزة كحد أقصى، والدخول من جهاز جديد يُخرج أقدمها. لا يجوز مشاركة الحساب.', 'Yes, on your own devices: your account stays signed in on up to 3 devices, and a new sign-in signs the oldest out. Accounts can’t be shared.']],
    [['متى يبدأ احتساب مدة الوصول؟', 'When does the access period start?'], ['من لحظة إدخال الكود وتفعيل الكورس، وليس من تاريخ الدفع.', 'From the moment you enter the code, not from the payment date.']],
    [['ماذا لو لم يصلني الكود؟', 'What if I don’t get my code?'], ['راسل الأستاذ على قناته الظاهرة. إن تأخر أكثر من ٤٨ ساعة بعد الدفع، أبلغ الدعم من «المساعدة».', 'Message the instructor on their listed channel. If it takes more than 48 h after payment, report it from Help.']],
    [['هل يمكن استرداد المبلغ؟', 'Can I get a refund?'], ['الاسترداد يخضع لشروط الأستاذ المعروضة أعلاه، ويُتفق عليه معه مباشرة.', 'Refunds follow the instructor’s terms above and are agreed with them directly.']]
  ];
  function faqList(list) { return '<div class="faq">' + list.map(function (q) { return '<div class="faq-i"><b>' + tx(q[0]) + '</b><p class="small muted">' + tx(q[1]) + '</p></div>'; }).join('') + '</div>'; }

  function doctorPage(id) {
    var d = doctor(id); if (!d) return notFound();
    if (d.srv && SOC) return SOC.doctorPage(d);
    var cs = d.courses.map(course), revs = DB.reviews.filter(function (r) { return d.courses.indexOf(r.c) >= 0; }); if (!revs.length && !d.studio) revs = DB.reviews.slice(0, 2);
    var tg = d.channel.type === 'telegram';
    var head = '<section class="dhead" data-key="dh-' + id + '"><div class="pbanner cover ' + d.cover + '"><span class="wave"></span></div><div class="pbody fixed"><span class="av-wrap">' + docAv(d, 's128 ring') + '<button type="button" class="verified big" data-act="dd" data-v="verify" aria-expanded="' + (S.open === 'verify') + '" aria-label="' + L('ما الذي تم التحقق منه؟', 'What was verified?') + '">' + ic('check') + '</button></span>' +
      '<div class="grow"><h1>' + esc(tx(d.name)) + '</h1><p class="muted">' + esc(tx(d.title)) + ' · ' + esc(tx(d.deg)) + '</p><div class="row wrap"><span class="tag">' + ic('building', 's') + esc(uniName(d.uni)) + '</span><span class="tag">' + ic(disc(d.disc).icon, 's') + tx(disc(d.disc).name) + '</span>' + (d.years ? '<span class="tag">' + ic('briefcase', 's') + L(n(d.years) + ' سنوات خبرة', d.years + ' years’ experience') + '</span>' : '') + '<span class="tag">' + ic(tg ? 'tg' : 'wa', 's') + (tg ? L('يتواصل عبر تيليجرام', 'Contact via Telegram') : L('يتواصل عبر واتساب', 'Contact via WhatsApp')) + '</span></div></div>' +
      '<div class="row hd-act"><button type="button" class="' + (tg ? 'tgbtn' : 'wabtn') + '" data-act="contact" data-v="' + d.id + '">' + ic(tg ? 'tg' : 'wa') + L('راسل للاشتراك', 'Message to subscribe') + '</button><button type="button" class="ibtn" data-act="share" aria-label="' + L('مشاركة', 'Share') + '">' + ic('share') + '</button></div></div></section>';
    var verify = '<div class="dd verify-dd' + (S.open === 'verify' ? ' open' : '') + '"><div class="dd-body"' + (S.open === 'verify' ? '' : ' inert') + '><div class="dd-in"><div class="dd-panel"><b class="row">' + ic('shield', 's') + L('تحقق فريق فارموسيا من:', 'The Pharmosia team verified:') + '</b><div class="vlist">' + VERIFY.map(function (v2) { return '<span class="vi">' + ic(v2[0], 's') + tx(v2[1]) + ic('checkc', 's') + '</span>'; }).join('') + '</div><p class="xs muted">' + L('التوثيق لا يعني اعتماداً أكاديمياً رسمياً للكورس، بل التأكد من هوية الأستاذ ومؤهلاته.', 'Verification confirms the instructor’s identity and qualifications; it is not official accreditation of the course.') + '</p></div></div></div></div>';
    var stats = verify + '<div class="grid g4 keep">' + [['users', n(d.students), L('طالب', 'students'), 'k-mint'], ['book', n(d.courses.length), L('كورسات', 'courses'), 'k-indigo'], ['star', d.rating ? d.rating.toFixed(1) : '—', L('التقييم', 'rating'), 'k-gold'], ['msg', n(d.reviews), L('مراجعة', 'reviews'), 'k-sky']].map(function (s) { return '<div class="stat glass ' + s[3] + '"><span class="si">' + ic(s[0]) + '</span><span><span class="sv">' + s[1] + '</span><span class="sl d-block">' + s[2] + '</span></span></div>'; }).join('') + '</div>';
    var tabs = seg('dtab', S.dtab, [['about', L('نبذة', 'About')], ['courses', L('الكورسات', 'Courses')], ['reviews', L('التقييمات', 'Reviews')], ['join', L('الاشتراك والشروط', 'Subscribe & terms')]], 'full tabs-seg');
    var body;
    if (S.dtab === 'courses') body = '<div class="grid g3 cgrid">' + cs.map(courseCard).join('') + '</div>';
    else if (S.dtab === 'reviews') body = reviewsBlock(revs, d.reviews, d.rating);
    else if (S.dtab === 'join') {
      body = '<div class="cols fixed"><div class="stack"><section class="card glass stack"><h2>' + L('طريقة الاشتراك', 'How to subscribe') + '</h2>' + howTo(d, null) + '</section>' +
        '<section class="card glass stack"><h2>' + L('الأسعار ومدة الوصول', 'Prices & access') + '</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + L('الكورس', 'Course') + '</th><th>' + L('المرحلة', 'Year') + '</th><th>' + L('السعر', 'Price') + '</th><th>' + L('مدة الوصول', 'Access') + '</th></tr></thead><tbody>' +
        cs.map(function (c) { return '<tr><td><a href="#course-' + c.id + '">' + esc(tx(c.t)) + '</a></td><td>' + tx(REF.stages[c.stage]) + '</td><td class="price nowrap">' + iqd(c.price) + '</td><td class="nowrap">' + L(n(c.access) + ' يوماً', c.access + ' days') + '</td></tr>'; }).join('') + '</tbody></table></div></section>' +
        '<section class="card glass stack"><h2>' + L('شروط وتعليمات الأستاذ', 'Instructor’s terms & instructions') + '</h2><ul class="plain-l">' + d.terms.map(function (t) { return '<li>' + ic('check', 's') + esc(tx(t)) + '</li>'; }).join('') + '</ul>' +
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

  function expPill(id) {
    var dl = daysLeft(id);
    if (!isEnrolled(id)) return '<span class="pill k-red plain xs">' + ic('warn', 's') + L('منتهي', 'Expired') + '</span>';
    if (dl <= 3) return '<span class="pill k-red plain xs">' + ic('clock', 's') + L('ينتهي خلال ' + n(dl) + ' أيام', 'Ends in ' + dl + ' days') + '</span>';
    if (dl <= 14) return '<span class="pill k-gold plain xs">' + ic('clock', 's') + L('متبقٍ ' + n(dl) + ' يوماً', dl + ' days left') + '</span>';
    return '<span class="xs muted">' + L('متبقٍ ' + n(dl) + ' يوماً', dl + ' days left') + '</span>';
  }
  function myCourses() {
    var ids = Object.keys(S.enroll).filter(function (i) { return course(i); }), act = ids.filter(isEnrolled), exp = ids.filter(function (i) { return !isEnrolled(i); });
    act.sort(function (x, y) { return (S.enroll[y].last || 0) - (S.enroll[x].last || 0); });
    var tabs = seg('mytab', S.mytab, [['active', L('النشطة', 'Active') + ' <span class="num">' + n(act.length) + '</span>'], ['expired', L('المنتهية', 'Expired') + ' <span class="num">' + n(exp.length) + '</span>'], ['saved', L('المحفوظة', 'Saved') + ' <span class="num">' + n(S.saved.length) + '</span>'], ['requests', L('الطلبات', 'Requests') + ' <span class="num">' + n(Object.keys(S.req).length) + '</span>']], 'full tabs-seg');
    /* code card: full for newcomers, a compact inline drop-down once you have courses */
    var code = ids.length ? dd({ id: 'my-code', icon: 'key', k: 'k-mint', label: L('تفعيل كورس جديد', 'Activate another course'), value: L('عندي كود تفعيل', 'I have an activation code'), cls: 'code-dd', panel: function () { return '<div class="dd-panel-pad">' + codeBox('') + '</div>'; } })
      : '<section class="card glass activate fixed" data-key="act"><div class="grow stack"><h2>' + ic('key') + L('تفعيل كورس بالكود', 'Activate a course with a code') + '</h2>' + codeBox('') + '</div></section>';
    /* summary strip */
    var doneAll = act.reduce(function (t, i) { return t + ((S.enroll[i].done || []).length); }, 0), avg = act.length ? Math.round(act.reduce(function (t, i) { return t + progOf(i); }, 0) / act.length) : 0, soon = act.filter(function (i) { return daysLeft(i) <= 14; }).length;
    var sum = ids.length ? '<div class="fact-strip glass fixed my-sum" data-key="mysum"><span class="fs-i">' + ic('book', 's') + '<b class="num">' + n(act.length) + '</b><span class="xs muted">' + L('نشط', 'active') + '</span></span><span class="fs-i">' + ic('trend', 's') + '<b class="num">' + n(avg) + '%</b><span class="xs muted">' + L('متوسط التقدّم', 'avg progress') + '</span></span><span class="fs-i">' + ic('checkc', 's') + '<b class="num">' + n(doneAll) + '</b><span class="xs muted">' + L('درس مكتمل', 'lessons done') + '</span></span><span class="fs-i' + (soon ? ' warn' : '') + '">' + ic('clock', 's') + '<b class="num">' + n(soon) + '</b><span class="xs muted">' + L('ينتهي قريباً', 'ending soon') + '</span></span></div>' : '';
    if (S.mytab === 'requests') return code + sum + tabs + '<div class="view-in" data-key="my-requests">' + requestsList() + '</div>';
    var list = S.mytab === 'active' ? act : S.mytab === 'expired' ? exp : S.saved.filter(function (i) { return course(i); });
    var body = list.length ? '<div class="stack">' + list.map(function (id) {
      var c = course(id), e = S.enroll[id], p = e ? progOf(id) : 0, d = doctor(c.doc), nx = e && isEnrolled(id) ? nextLesson(id) : null;
      if (S.mytab === 'saved') return '<a class="mrow glass card fixed" href="#course-' + id + '" data-key="m-' + id + '"><span class="mcover cover ' + c.cover + '">' + ic('play') + '</span><span class="grow"><b>' + esc(tx(c.t)) + '</b><span class="xs muted d-block">' + esc(tx(d.name)) + '</span><span class="price small">' + iqd(c.price) + '</span></span>' + ic('chev', 'dir-chev') + '</a>';
      var expired = !isEnrolled(id), tg = d.channel && d.channel.type === 'telegram';
      return '<article class="mcard glass card' + (expired ? ' expired' : '') + '" data-key="m-' + id + '"><a class="mc-top fixed" href="#course-' + id + '"><span class="mcover cover ' + c.cover + '">' + ic('play') + '</span><span class="grow"><b>' + esc(tx(c.t)) + '</b><span class="xs muted d-block">' + esc(tx(d.name)) + '</span>' + expPill(id) + '</span>' + ring(p, 54) + '</a>' +
        (expired ? '<div class="mc-foot fixed"><span class="grow xs muted">' + L('تقدّمك وملاحظاتك محفوظة. جدّد الاشتراك مع الأستاذ لتكمل.', 'Your progress and notes are kept. Renew with the instructor to continue.') + '</span>' + (d.channel && !d.srv ? '<button type="button" class="' + (tg ? 'tgbtn' : 'wabtn') + ' sm" data-act="contact" data-v="' + d.id + '">' + ic(tg ? 'tg' : 'wa', 's') + L('جدّد', 'Renew') + '</button>' : '') + '</div>'
          : '<div class="mc-foot fixed"><span class="grow small mc-next">' + (nx ? '<span class="xs muted d-block">' + L('التالي', 'Up next') + '</span><b>' + esc(tx(nx.l.t)) + '</b>' : '<b>' + L('أنهيت كل الدروس 🎉', 'All lessons done 🎉') + '</b>') + '</span>' + (nx ? '<a class="gbtn sm" href="#lesson-' + id + '-' + nx.key + '">' + ic('play', 's') + (p ? L('أكمل', 'Continue') : L('ابدأ', 'Start')) + '</a>' : '<a class="btn sm" href="#progress">' + ic('chart', 's') + L('تحليلاتي', 'Analytics') + '</a>') + '</div>') + '</article>';
    }).join('') + '</div>' : '<div class="empty glass card"><span class="ti">' + ic(S.mytab === 'saved' ? 'bookmark' : S.mytab === 'expired' ? 'clock' : 'book', 'xl') + '</span><h3>' + (S.mytab === 'saved' ? L('لا توجد كورسات محفوظة', 'Nothing saved yet') : S.mytab === 'expired' ? L('لا اشتراكات منتهية', 'No expired subscriptions') : L('لا توجد كورسات نشطة بعد', 'No active courses yet')) + '</h3><p class="muted small">' + (S.mytab === 'expired' ? L('عندما ينتهي اشتراك يظهر هنا مع زر التجديد.', 'Ended subscriptions show up here with a renew button.') : L('تصفّح الكورسات أو فعّل كورساً بالكود.', 'Browse courses or activate one with a code.')) + '</p>' + (S.mytab === 'expired' ? '' : '<a class="gbtn" href="#explore">' + ic('compass') + L('استكشف الكورسات', 'Explore courses') + '</a>') + '</div>';
    return sum + code + tabs + '<div class="view-in" data-key="my-' + S.mytab + '">' + body + '</div>';
  }
  function savedPage() { S.mytab = 'saved'; return myCourses(); }

  function notificationsPage() {
    var items = DB.notifications.map(function (x, i) { return { x: x, i: i, unread: x.unread && S.read.indexOf(i) < 0 }; });
    if (EXT && EXT.newestFirst) items.reverse();
    else items.sort(function (a, b) { return (b.x.top ? b.x.at : 0) - (a.x.top ? a.x.at : 0); });
    var un = unread(), list = S.ntab === 'unread' ? items.filter(function (o) { return o.unread; }) : items;
    /* grouped by day: today · yesterday · this week · earlier; undated (pinned) notes first */
    var d0 = new Date(); d0.setHours(0, 0, 0, 0); var t0 = d0.getTime(), DAY = 864e5;
    function grpOf(at) { if (!at) return 0; return at >= t0 ? 1 : at >= t0 - DAY ? 2 : at >= t0 - 6 * DAY ? 3 : 4; }
    var NAMES = [L('مثبّتة', 'Pinned'), L('اليوم', 'Today'), L('أمس', 'Yesterday'), L('هذا الأسبوع', 'This week'), L('أقدم', 'Earlier')];
    var groups = [[], [], [], [], []]; list.forEach(function (o) { groups[grpOf(o.x.at)].push(o); });
    function row(o) {
      return '<a class="li nrow' + (o.unread ? ' unread' : '') + '" href="' + esc(o.x.link || '#notifications') + '" data-act="readone" data-v="' + o.i + '" data-key="n' + o.i + '"><span class="ic ' + o.x.k + '">' + ic(o.x.icon) + '</span><span class="t"><b>' + tx(o.x.t) + '</b><span>' + tx(o.x.s) + '</span></span><span class="n-side"><span class="xs muted nowrap">' + tx(o.x.when) + '</span>' + (o.unread ? '<span class="udot" aria-label="' + L('غير مقروء', 'unread') + '"></span>' : '') + '</span>' + ic('chev', 'dir-chev s') + '</a>';
    }
    var head = '<section class="n-head card glass fixed" data-key="nhead"><span class="ic k-mint">' + ic('bell') + '</span><span class="grow"><b>' + (un ? L('لديك ' + n(un) + ' غير مقروءة', un + ' unread') : L('كل شيء مقروء', 'You’re all caught up')) + '</b><span class="xs muted d-block">' + L('اضغط أي إشعار لفتح مكانه، ويُعلَّم كمقروء.', 'Tap a notification to open it; it’s marked read.') + (TG && user.live ? ' ' + L('تصلك أيضاً على بوت تيليجرام بعد الربط.', 'They also reach you on the Telegram bot once linked.') : '') + '</span></span>' + (un ? '<button type="button" class="btn sm" data-act="readall">' + ic('checkc', 's') + L('تعليم الكل كمقروء', 'Mark all read') + '</button>' : '') + '</section>';
    var body = list.length ? groups.map(function (g, gi) { return g.length ? '<div class="n-grp" data-key="ng-' + gi + '-' + S.ntab + '"><span class="n-gt">' + NAMES[gi] + ' <i class="num">' + n(g.length) + '</i></span><div class="card glass list">' + g.map(row).join('') + '</div></div>' : ''; }).join('')
      : '<div class="empty glass card" data-key="nl-empty"><span class="ti">' + ic(S.ntab === 'unread' ? 'checkc' : 'bell', 'xl') + '</span><h3>' + (S.ntab === 'unread' ? L('لا إشعارات غير مقروءة', 'Nothing unread') : L('لا جديد', 'All caught up')) + '</h3><p class="muted small">' + L('عندما يردّ أستاذ أو يُقبل طلبك أو يُضاف جديد في كورساتك يظهر هنا.', 'Replies, accepted requests and course updates show up here.') + '</p></div>';
    return head + '<div class="row between wrap n-bar">' + seg('ntab', S.ntab, [['all', L('الكل', 'All') + ' <span class="num">' + n(items.length) + '</span>'], ['unread', L('غير مقروءة', 'Unread') + (un ? ' <span class="num">' + n(un) + '</span>' : '')]], 'w-auto') + '</div>' + '<div class="stack n-list">' + body + '</div>';
  }

  function accountPage() {
    var E = S.edit, val = function (k, d) { return E[k] !== undefined ? E[k] : d; };
    var uniDd = dd({ id: 'a-uni', icon: 'building', label: L('الجامعة', 'University'), value: esc(uniName(val('uni', user.uni))), panel: function () {
      var g = REF.groupOf[val('disc', user.disc)] || 'any';
      var uq = String(S.uniQ || '').trim().toLowerCase(), list = REF.universities.filter(function (u) { return (g === 'any' || u.groups.indexOf(g) >= 0) && (!uq || (u.name.join(' ') + ' ' + u.city.join(' ')).toLowerCase().indexOf(uq) >= 0); });
      return '<div class="fld sm dd-search">' + ic('search') + '<input id="uni-q" type="search" dir="auto" value="' + esc(S.uniQ || '') + '" placeholder="' + L('ابحث باسم الجامعة أو المدينة…', 'Search by university or city…') + '" autocomplete="off"></div>' + (list.length ? '' : '<p class="small muted dd-none">' + L('لا نتائج.', 'No matches.') + '</p>') + '<div class="dd-list scroll">' + list.map(function (u) { var on = val('uni', user.uni) === u.id; return '<button type="button" class="opt" data-act="pick" data-dd="a-uni" data-v="' + u.id + '" aria-selected="' + on + '"><span class="uic">' + ic('building', 's') + '</span><span class="grow"><b>' + tx(u.name) + '</b><span>' + tx(u.city) + '</span></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>' + (LENG ? uniSuggest() : '');
    } });
    var discDd = dd({ id: 'a-disc', icon: 'cap', label: L('التخصص', 'Field'), value: tx(disc(val('disc', user.disc)) && disc(val('disc', user.disc)).name), panel: function () { return '<div class="dd-list">' + REF.disciplines.map(function (x) { var on = val('disc', user.disc) === x.id; return '<button type="button" class="opt" data-act="pick" data-dd="a-disc" data-v="' + x.id + '" aria-selected="' + on + '"><span class="uic ' + x.k + '">' + ic(x.icon, 's') + '</span><span class="grow"><b>' + tx(x.name) + '</b></span>' + (on ? ic('check') : '') + '</button>'; }).join('') + '</div>'; } });
    var stageDd = dd({ id: 'a-stage', icon: 'book', label: L('المرحلة', 'Year'), value: val('stage', user.stage) != null ? tx(REF.stages[+val('stage', user.stage)]) : '', ph: L('اختر…', 'Choose…'), panel: function () { return opts('a-stage', REF.stages, val('stage', user.stage)); } });
    var dirty = Object.keys(E).length > 0;
    return '<section class="card glass lg prof fixed" data-key="prof"><div class="av-edit-wrap">' + avatarImg('s96') + '<label class="av-edit" aria-label="' + L('تغيير الصورة', 'Change photo') + '">' + ic('edit', 's') + '<input type="file" accept="image/*" id="photo-in" class="sr"></label></div>' +
      '<div class="grow"><h2>' + esc(user.name) + '</h2><p class="muted small ltr-auto">' + esc(user.contact || '') + '</p><div class="row wrap"><span class="tag">' + ic(EXT ? 'teacher' : 'user', 's') + (EXT ? EXT.roleLabel() : L('طالب', 'Student')) + '</span>' + (user.verified ? '<span class="tag">' + ic('checkc', 's') + L('موثّق', 'Verified') + '</span>' : '') + (user.via === 'google' || /gmail/.test(user.contact || '') ? '<span class="tag">' + ic('checkc', 's') + L('مرتبط بـ Google', 'Linked to Google') + '</span>' : '') + '</div>' +
      '<div class="row wrap"><label class="btn sm">' + ic('upload', 's') + L('رفع صورة', 'Upload photo') + '<input type="file" accept="image/*" class="sr" data-photo></label>' + (user.photo ? '<button type="button" class="btn sm" data-act="photo-reset">' + ic('refresh', 's') + L('الصورة الافتراضية', 'Use default') + '</button>' : '') + '</div><p class="xs muted">' + (S.photoBusy ? '<span class="spin"></span> ' + L('جارٍ تجهيز الصورة…', 'Preparing your photo…') : L('اختيارية. JPG أو PNG أو WebP، وتُقص تلقائياً بشكل مربع.', 'Optional. JPG, PNG or WebP, cropped to a square automatically.')) + '</p></div></section>' + (ACC ? ACC.hero() : '') +
      '<section class="card glass stack" data-key="pinfo"><h2>' + L('المعلومات الشخصية', 'Personal details') + '</h2><div class="form g2">' +
      '<div class="field"><label class="lab" for="a-name">' + L('الاسم الكامل', 'Full name') + '</label><div class="fld">' + ic('user') + '<input id="a-name" data-edit="name" value="' + esc(val('name', user.name)) + '" maxlength="60" autocomplete="name"></div></div>' +
      '<div class="field"><label class="lab" for="a-ph">' + L('رقم الهاتف', 'Phone') + ' <span class="optl">' + L('(اختياري — لا يظهر للأساتذة)', '(optional — hidden from instructors)') + '</span></label><div class="fld"><span class="pre">+964</span><input id="a-ph" data-edit="phone" value="' + esc(val('phone', user.phone || '')) + '" class="ltr" dir="ltr" inputmode="tel" placeholder="770 123 4567" maxlength="14"></div></div></div></section>' +
      (EXT && EXT.noStudy ? '' : '<section class="card glass stack" data-key="sinfo"><h2>' + (EXT ? L('العمل الأكاديمي', 'Academic work') : L('الدراسة', 'Study')) + '</h2>' + discDd + uniDd + (EXT ? '<a class="li link-row" href="#join"><span class="ic k-gold">' + ic('teacher') + '</span><span class="t"><b>' + L('الملف المهني والوثائق', 'Professional profile & documents') + '</b><span>' + L('اللقب والنبذة والمواد وقناة التواصل', 'Title, bio, subjects and contact channel') + '</span></span>' + ic('chev', 'dir-chev') + '</a>' : stageDd) +
      '<div class="field"><label class="lab" for="a-col">' + L('الكلية', 'College') + ' <span class="optl">' + L('(اختياري)', '(optional)') + '</span></label><div class="fld">' + ic('book') + '<input id="a-col" data-edit="college" value="' + esc(val('college', user.college || '')) + '" maxlength="80"></div></div></section>') +
      '<div class="savebar glass fixed' + (dirty ? ' on' : '') + '"' + (dirty ? '' : ' inert') + '><span class="grow small">' + L('لديك تغييرات غير محفوظة', 'You have unsaved changes') + '</span><button type="button" class="btn sm" data-act="edit-cancel">' + L('تجاهل', 'Discard') + '</button><button type="button" class="gbtn sm" data-act="edit-save">' + ic('check', 's') + L('حفظ', 'Save') + '</button></div>' +
      '<section class="card glass stack" data-key="links"><h2>' + L('الحسابات المرتبطة', 'Linked accounts') + '</h2>' + googleRow() + '' + (TG ? TG.row() : '<div class="li"><span class="ic tg">' + ic('tg') + '</span><span class="t"><b>' + L('تيليجرام', 'Telegram') + '</b><span>' + L('لاستلام التنبيهات وروابط القنوات', 'For alerts and channel links') + '</span></span><button type="button" class="btn sm" data-act="soon">' + L('ربط', 'Connect') + '</button></div>') + '</section>' + applyCard();
  }

  function googleRow() {
    var on = !(user.live && user.signIn) || user.signIn.google;
    return '<div class="li"><span class="ic k-sky">' + ic('globe') + '</span><span class="t"><b>Google</b><span>' + (on ? esc(user.contact || L('تسجيل الدخول بحساب Google', 'Sign in with your Google account')) : L('لم تُنشئ حسابك عبر Google', 'You didn’t sign up with Google')) + '</span></span>' + (on ? pill('k-green', 'check', L('مرتبط', 'Linked')) : '<span class="pill k-slate plain">' + L('غير مستخدم', 'Not used') + '</span>') + '</div>';
  }
  /* a student account that may still apply to teach (Batch 1): one tap switches to the join application */
  function applyCard() {
    if (!user.live || EXT || (user.roles || []).some(function (r) { return r === 'instructor' || r === 'owner' || r === 'admin'; })) return '';
    return '<section class="card glass stack apply-card" data-key="apply"><div class="row top-al"><span class="ic k-gold">' + ic('teacher') + '</span><div class="grow"><b>' + L('هل أنت أستاذ؟', 'Are you an instructor?') + '</b><span class="small muted d-block">' + L('قدّم طلب الانضمام وانشر كورساتك على فارموسيا. يبقى حسابك طالباً حتى قبول الطلب.', 'Apply to join and publish your courses on Pharmosia. Your account stays a student account until approval.') + '</span></div></div><button type="button" class="btn" data-act="apply-teach">' + ic('send', 's') + L('ابدأ طلب الانضمام', 'Start the join application') + '</button></section>';
  }
  /* Batch 1 · Appearance: language, theme (4 looks + device), fonts, text size, numbers — every choice previews itself. */
  function lookCard() {
    function tile(act, v, on, inner, label) { return '<button type="button" class="look-tile" data-act="' + act + '" data-v="' + v + '" aria-pressed="' + on + '"' + (label ? ' aria-label="' + label + '"' : '') + '>' + inner + '</button>'; }
    function prev(k) { return '<span class="lkp lkp-' + k + '" aria-hidden="true"><i class="a"></i><i class="c"></i><span class="d"><i></i><i></i><i></i></span></span>'; }
    var look = S.themeAuto ? 'auto' : (S.palette || S.theme);
    var looks = [['light', 'فاتح', 'Light', 'هادئ ومشرق للنهار', 'Calm and bright for daytime'], ['dark', 'داكن', 'Dark', 'مريح للعين ليلاً', 'Easy on the eyes at night'], ['black', 'أسود', 'Black', 'أسود حقيقي يوفّر البطارية', 'True black, saves battery'], ['indigo', 'نيلي', 'Indigo', 'داكن بلمسة بنفسجية', 'Dark with a violet glow'], ['sand', 'رملي', 'Sand', 'ورقي دافئ للقراءة الطويلة', 'Warm paper for long reading'], ['auto', 'تلقائي', 'Automatic', 'يتبع وضع جهازك', 'Follows your device']];
    var fas = [['tajawal', 'تجوّل', 'Tajawal'], ['cairo', 'القاهرة', 'Cairo'], ['plex', 'بلكس', 'IBM Plex'], ['almarai', 'المراعي', 'Almarai'], ['kufi', 'كوفي', 'Noto Kufi']];
    var fes = [['inter', 'Inter'], ['manrope', 'Manrope'], ['plexen', 'IBM Plex Sans']];
    var sizes = [['s', 14], ['m', 16], ['l', 18], ['xl', 20], ['xxl', 22]];
    var sizeName = { s: L('صغير', 'Small'), m: L('عادي', 'Default'), l: L('كبير', 'Large'), xl: L('أكبر', 'Larger'), xxl: L('الأكبر', 'Largest') };
    var sumTheme = { light: L('فاتح', 'Light'), dark: L('داكن', 'Dark'), black: L('أسود', 'Black'), indigo: L('نيلي', 'Indigo'), sand: L('رملي', 'Sand'), auto: L('تلقائي', 'Automatic') }[look];
    var sumFont = (fas.find(function (o) { return o[0] === (S.fa || 'tajawal'); }) || fas[0]);
    var summary = '<span class="fold-sum">' + (S.lang === 'ar' ? 'العربية' : 'English') + ' · ' + sumTheme + ' · ' + L(sumFont[1], sumFont[2]) + ' · ' + sizeName[S.fs] + '</span>';
    return '<section class="card glass stack" data-key="look"><h2>' + ic('sun') + '<span class="fold-tt">' + L('المظهر واللغة', 'Appearance & language') + summary + '</span></h2>' +
      '<div class="look-sec"><div class="look-h"><b>' + L('اللغة', 'Language') + '</b><span class="xs muted">' + (S.langAuto ? L('تتبع لغة جهازك', 'Following your device') : L('اخترتها يدوياً', 'Chosen manually')) + '</span></div><div class="look-lang">' +
        tile('lang', 'ar', !S.langAuto && S.lang === 'ar', '<span class="big" lang="ar">ع</span><span class="t" lang="ar">العربية</span>') +
        tile('lang', 'en', !S.langAuto && S.lang === 'en', '<span class="big" lang="en">Aa</span><span class="t" lang="en">English</span>') +
        tile('lang-auto', '1', !!S.langAuto, '<span class="big">' + ic('phone', 's') + '</span><span class="t">' + L('لغة الجهاز', 'Device') + '</span>') + '</div></div>' +
      '<div class="look-sec"><div class="look-h"><b>' + L('نمط التصميم', 'Design style') + '</b><span class="xs muted">' + L('يعمل مع كل الثيمات', 'Works with every theme') + '</span></div><div class="look-grid">' +
        tile('style', '', S.style !== 'simple', '<span class="big">' + ic('sparkle', 's') + '</span><span class="t">' + L('متقدم', 'Advanced') + '</span><span class="s">' + L('زجاجي بخلفية حيّة وتأثيرات', 'Glass, living background and effects') + '</span>') +
        tile('style', 'simple', S.style === 'simple', '<span class="big">' + ic('grid', 's') + '</span><span class="t">' + L('عادي', 'Simple') + '</span><span class="s">' + L('ألوان ثابتة بلا شفافية — أخف وأسرع', 'Solid colours, no transparency — lighter and faster') + '</span>') + '</div></div>' +
      '<div class="look-sec"><div class="look-h"><b>' + L('الثيم', 'Theme') + '</b><span class="xs muted">' + L('يُطبَّق على كل الصفحات فوراً', 'Applies to every screen at once') + '</span></div><div class="look-grid">' +
        looks.map(function (o) { return tile('look', o[0], look === o[0], prev(o[0]) + '<span class="t">' + L(o[1], o[2]) + '</span><span class="s">' + L(o[3], o[4]) + '</span>'); }).join('') + '</div></div>' +
      '<div class="look-sec"><div class="look-h"><b>' + L('الخط العربي', 'Arabic font') + '</b><span class="xs muted">' + L('للنصوص العربية', 'For Arabic text') + '</span></div><div class="look-grid">' +
        fas.map(function (o) { return tile('fa', o[0], (S.fa || 'tajawal') === o[0], '<span class="ff ff-' + o[0] + '" lang="ar">فارموسيا</span><span class="s">' + L(o[1], o[2]) + '</span>'); }).join('') + '</div></div>' +
      '<div class="look-sec"><div class="look-h"><b>' + L('الخط الإنجليزي', 'English font') + '</b><span class="xs muted">' + L('للإنجليزية والأرقام', 'For English and numbers') + '</span></div><div class="look-grid">' +
        fes.map(function (o) { return tile('fe', o[0], (S.fe || 'inter') === o[0], '<span class="ff ff-' + o[0] + '" lang="en" dir="ltr">Aa 123</span><span class="s" lang="en">' + o[1] + '</span>'); }).join('') + '</div></div>' +
      '<div class="look-sec"><div class="look-h"><b>' + L('حجم النص', 'Text size') + '</b><span class="xs muted">' + sizeName[S.fs] + '</span></div>' +
        (function () { var ix = Math.max(0, sizes.map(function (z) { return z[0]; }).indexOf(S.fs)); return '<div class="fs-range"><div class="ends"><b class="a1">' + L('أ', 'A') + '</b><span class="xs">' + L('اسحب لتغيير حجم النص', 'Slide to change the text size') + '</span><b class="a2">' + L('أ', 'A') + '</b></div>' +
          '<input type="range" id="fs-range" min="0" max="4" step="1" value="' + ix + '" data-fsrange aria-label="' + L('حجم النص', 'Text size') + '" aria-valuetext="' + sizeName[S.fs] + '">' +
          '<div class="fs-ticks" aria-hidden="true">' + sizes.map(function (z) { return '<span' + (z[0] === S.fs ? ' class="on"' : '') + '>' + sizeName[z[0]] + '</span>'; }).join('') + '</div></div>'; })() +
        '<div class="fs-sample"><b>' + L('هكذا ستبدو النصوص', 'This is how text will look') + '</b><span class="small">' + L('محاضرة الصيدلانيات — الجزء الثاني: الأشكال الصيدلانية الصلبة.', 'Pharmaceutics lecture — part two: solid dosage forms.') + '</span></div></div>' +
      (S.lang === 'ar' ? '<div class="look-sec"><div class="look-h"><b>الأرقام</b><span class="xs muted">في الأسعار والإحصائيات</span></div>' + prefSw('nums', S.nums, [['ar', '۱۲۳'], ['en', '123']], false) + '</div>' : '') +
      '</section>';
  }
  /* Batch 2 · collapsible sections: long pages (settings, account) show each card as a titled row that opens in place.
     The first card starts open, the rest closed; what you open or close is remembered on this device. */
  var FOLD_OPEN = { look: 1, pinfo: 1, sinfo: 1 };
  function folded(k) { return S.fold[k] === undefined ? (S.fold['*'] === undefined ? !FOLD_OPEN[k] : !!S.fold['*']) : !!S.fold[k]; }
  function foldify(html) {
    return html.replace(/<section class="(card glass[^"]*)" data-key="([a-z0-9-]+)"><h2>([\s\S]*?)<\/h2>/g, function (m, cls, k, h) {
      if (/\bfixed\b|\binstall\b/.test(cls)) return m;
      var f = folded(k);
      return '<section class="' + cls + ' fold-card' + (f ? ' folded' : '') + '" data-key="' + k + '"><h2 class="fold-hh"><button type="button" class="fold-h" data-act="fold" data-v="' + k + '" aria-expanded="' + !f + '"><span class="fold-t">' + h + '</span><span class="fold-ch" aria-hidden="true">' + ic('chev') + '</span></button></h2>';
    });
  }
  function settingsPage() {
    function tg(k, t, s) { return '<label class="sw-row"><span class="grow"><b>' + t + '</b>' + (s ? '<span class="xs muted d-block">' + s + '</span>' : '') + '</span><span class="sw"><input type="checkbox" data-pref="' + k + '"' + (S.prefs[k] ? ' checked' : '') + '><span class="tr"></span></span></label>'; }
    return (ACC ? ACC.nav() : '') + lookCard() +
      '<section class="card glass install fixed" data-key="inst"><img src="assets/app-icon-192.png" alt="" width="64" height="64"><div class="grow"><b>' + L('ثبّت فارموسيا كتطبيق', 'Install Pharmosia as an app') + '</b><span class="xs muted d-block">' + (standalone() ? L('التطبيق مثبّت على هذا الجهاز ✓', 'Installed on this device ✓') : /iPhone|iPad/.test(navigator.userAgent) ? L('في Safari: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».', 'In Safari: Share, then “Add to Home Screen”.') : L('يفتح بملء الشاشة ومن الشاشة الرئيسية مباشرة.', 'Opens full screen, straight from your home screen.')) + '</span></div>' + (standalone() || /iPhone|iPad/.test(navigator.userAgent) ? '' : '<button type="button" class="gbtn sm" data-act="install">' + ic('download', 's') + L('تثبيت', 'Install') + '</button>') + '</section>' +
      (ACC ? ACC.learn() + ACC.ai() + ACC.a11y() : '') +
      '<section class="card glass stack" data-key="notif"><h2>' + ic('bell') + L('الإشعارات', 'Notifications') + '</h2>' + tg('newCourses', L('كورسات جديدة في تخصصي', 'New courses in my field')) + tg('live', L('تذكير الدروس المباشرة', 'Live lesson reminders')) + tg('expiry', L('قرب انتهاء الاشتراك', 'Subscription ending soon'), L('قبل ١٤ يوماً و٣ أيام', '14 and 3 days before')) + tg('offers', L('العروض والأخبار', 'Offers & news')) +
      '<label class="sw-row"><span class="grow"><b>' + L('ساعات الهدوء', 'Quiet hours') + '</b><span class="xs muted d-block">' + L('لا إشعارات من ' + n(S.quiet.from) + ':٠٠ إلى ' + n(S.quiet.to) + ':٠٠', 'No notifications from ' + S.quiet.from + ':00 to ' + S.quiet.to + ':00') + '</span></span><span class="sw"><input type="checkbox" data-quiet' + (S.quiet.on ? ' checked' : '') + '><span class="tr"></span></span></label>' +
      (S.quiet.on ? '<div class="row wrap quiet-h"><span class="xs muted">' + L('من', 'From') + '</span>' + [20, 21, 22, 23].map(function (h) { return '<button type="button" class="chip sm" data-act="q-from" data-v="' + h + '" aria-pressed="' + (S.quiet.from === h) + '">' + n(h) + ':٠٠</button>'; }).join('') + '<span class="xs muted">' + L('إلى', 'to') + '</span>' + [6, 7, 8].map(function (h) { return '<button type="button" class="chip sm" data-act="q-to" data-v="' + h + '" aria-pressed="' + (S.quiet.to === h) + '">' + n(h) + ':٠٠</button>'; }).join('') + '</div>' : '') +
      (user.live ? '<p class="xs muted row top-al">' + ic('info', 's') + L('تصلك التنبيهات داخل التطبيق الآن، وإشعارات الهاتف تأتي مع تطبيق أندرويد.', 'Alerts arrive inside the app for now; phone notifications come with the Android app.') + '</p></section>' : '<button type="button" class="btn" data-act="push">' + ic('bell', 's') + L('تفعيل إشعارات الجهاز', 'Turn on device notifications') + '</button></section>') +
      '<section class="card glass stack" data-key="priv"><h2>' + ic('shield') + L('الخصوصية', 'Privacy') + '</h2>' + tg('showName', L('إظهار اسمي في التقييمات', 'Show my name on reviews'), L('عند الإيقاف يظهر «طالب فارموسيا»', 'Otherwise shown as “Pharmosia student”')) + tg('visible', L('السماح للأساتذة برؤية تقدّمي', 'Let instructors see my progress'), L('للكورسات المشترك بها فقط', 'Only for courses you’re enrolled in')) + '</section>' +
      ((DEV && user.live && DEV.section()) || ('<section class="card glass stack" data-key="sec"><h2>' + ic('lock') + L('الأمان والأجهزة', 'Security & devices') + '</h2>' +
      '<div class="li"><span class="ic k-mint">' + ic('devices') + '</span><span class="t"><b>' + L('هذا الجهاز', 'This device') + '</b><span>' + esc(deviceName()) + ' · ' + L('نشط الآن', 'Active now') + '</span></span>' + pill('k-green', 'check', L('الحالي', 'Current')) + '</div>' +
      S.devices.map(function (dv) { return '<div class="li" data-key="dev-' + dv.id + '"><span class="ic k-slate">' + ic('phone') + '</span><span class="t"><b>' + esc(dv.name) + '</b><span>' + tx(dv.place) + ' · ' + L('آخر نشاط ', 'Last active ') + tx(dv.when) + '</span></span><button type="button" class="btn sm" data-act="dev-out" data-v="' + dv.id + '">' + L('تسجيل خروج', 'Sign out') + '</button></div>'; }).join('') +
      '<p class="xs muted">' + L('يبقى حسابك مفتوحاً على ٣ أجهزة كحد أقصى. إن رأيت جهازاً لا تعرفه، سجّل خروجه.', 'Your account stays signed in on up to 3 devices. If you see a device you don’t recognise, sign it out.') + '</p>' +
      (S.devices.length ? '<button type="button" class="btn" data-act="dev-out" data-v="all">' + ic('logout', 's') + L('تسجيل الخروج من كل الأجهزة الأخرى', 'Sign out of all other devices') + '</button>' : '') + '</section>')) +
      (ACC ? ACC.data() : '') +
      '<section class="stack" data-key="more">' +
      '<a class="li glass card link-row fixed" href="#terms"><span class="ic k-gold">' + ic('review') + '</span><span class="t"><b>' + L('الشروط والتعليمات', 'Terms & instructions') + '</b></span>' + ic('chev', 'dir-chev') + '</a>' +
      '<a class="li glass card link-row fixed" href="#help"><span class="ic k-sky">' + ic('help') + '</span><span class="t"><b>' + L('المساعدة والأسئلة', 'Help & FAQ') + '</b></span>' + ic('chev', 'dir-chev') + '</a>' +
      '<button type="button" class="li glass card link-row fixed" data-act="logout"><span class="ic k-slate">' + ic('logout') + '</span><span class="t"><b>' + L('تسجيل الخروج', 'Sign out') + '</b></span></button>' +
      dd({ id: 'del', icon: 'trash', k: 'k-red', value: L('حذف الحساب', 'Delete account'), cls: 'danger-dd', panel: function () { return ACC ? ACC.deletePanel() : '<div class="alert k-red"><span class="ic">' + ic('warn') + '</span><div class="small"><b>' + L('هذا الإجراء لا يمكن التراجع عنه.', 'This can’t be undone.') + '</b> ' + L('ستفقد اشتراكاتك الفعّالة وتقدّمك وتقييماتك.', 'You’ll lose active subscriptions, progress and reviews.') + '</div></div><button type="button" class="dbtn full" data-act="delete">' + ic('trash', 's') + L('نعم، احذف حسابي', 'Yes, delete my account') + '</button>'; } }) +
      '</section>' +
      (user.live && !isAdmin() ? '' : '<section class="card glass stack demo-role" data-key="demo-role"><h2>' + ic('eye') + L('وضع المعاينة', 'Preview mode') + '</h2><p class="small muted">' + L('افتح المنصة كطالب أو أستاذ أو مالك لترى كل شيء كما يظهر لهم.', 'Open the platform as a student, instructor or owner to see exactly what they see.') + '</p><div class="pv-opts">' + ROLES.filter(function (r) { return !user.live || window.PH_API.canView(user, r[0]); }).map(function (r) { var on = user.role === r[0]; return '<button type="button" class="pv-opt' + (on ? ' on' : '') + '" data-act="pv-go" data-v="' + r[0] + '" aria-pressed="' + on + '"><span class="ic ' + (on ? 'k-mint' : 'k-slate') + '">' + ic(r[1]) + '</span><span class="t"><b>' + tx(r[2]) + '</b><span>' + tx(r[3]) + '</span></span>' + (on ? ic('checkc', 's') : '') + '</button>'; }).join('') + '</div></section>') +
      '<p class="xs muted center">Pharmosia · ' + (user.live ? L('الإصدار', 'Version') + ' 0.7' : L('نسخة معاينة', 'Preview build') + ' 0.3') + '</p>';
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

  /* ---------- role extension (instructor side lives in doctor.js) ---------- */
  var EXTF = user.role === 'doctor' ? window.PH_DOCTOR : user.role === 'owner' ? window.PH_OWNER : null;
  var HAPI = {
    S: S, user: user, DB: DB, REF: REF, L: L, tx: tx, esc: esc, ic: ic, n: n, dd: dd, opts: opts, seg: seg, pill: pill, sec: sec, haptic: haptic, say: say,
    render: function (f) { render(f); }, lget: lget, lset: lset, orb: orb, ring: ring, w5: w5, course: course, lessonsOf: lessonsOf, ago: ago, T: T, firstName: firstName, today: today, secs: secs, clock: clock, lecNo: lecNo, isEnrolled: isEnrolled, nextLesson: nextLesson, avatarImg: avatarImg, uniName: uniName, navItem: navItem, grp: grp, prefSw: prefSw, greeting: greeting, sideTop: sideTop, menuTail: menuTail, seg: seg
  };
  HAPI.streak = streak; HAPI.meId = meId; HAPI.PL = PL; HAPI.docAv = docAv; HAPI.courseCard = courseCard; HAPI.stars = stars; HAPI.lessonsOf = lessonsOf;
  try { S.maintX = sessionStorage.getItem('ph.maintX'); } catch (x) { /* */ }
  var LENG = user.live && window.PH_LENG ? window.PH_LENG(HAPI) : null; HAPI.LENG = LENG; if (LENG) { window.PH_LENG_NOTES = LENG.notes; S.req = {}; }
  var SOC = user.live && window.PH_SOCIAL ? window.PH_SOCIAL(HAPI) : null; HAPI.SOC = SOC;
  HAPI.FEED = user.live && window.PH_FEED ? window.PH_FEED(HAPI) : null;
  var EXT = EXTF ? EXTF(HAPI) : null; HAPI.EXT = EXT;
  var ACC = window.PH_ACCOUNT ? window.PH_ACCOUNT(HAPI) : null;
  var TG = window.PH_TG ? window.PH_TG(HAPI) : null;
  var ONB = window.PH_ONB ? window.PH_ONB(HAPI) : null;
  var QS = window.PH_QS ? window.PH_QS(HAPI) : null;
  var DEV = window.PH_DEV ? window.PH_DEV(HAPI) : null;
  var ASSIST = window.PH_ASSIST ? window.PH_ASSIST(HAPI) : null; window.PH_REACT = react;
  if (QB && !(EXT && EXT.noStudy)) QB.load().then(function () { qbSync(); if (['qbank', 'progress', 'home', 'practice', 'exam'].indexOf(S.route.name) >= 0) render(); });
  function extSync() { if (!EXT) return; EXT.refresh(); NAV = EXT.nav; Object.assign(TITLES, EXT.titles); Object.assign(SUBS, EXT.subs); Object.assign(ORDER, EXT.order); }

  /* ---------- render ---------- */
  function lessonRoute() { var m = /^([\w-]+?)-(\d+-\d+)$/.exec(S.route.id || ''); return m ? lessonPage(m[1], m[2]) : notFound(); }
  var CTA = '';
  function page() {
    CTA = '';
    var PF = window.PH_PLATFORM, blocked = !user.live && PF && user.role !== 'owner' && PF.status(user.contact) === 'suspended';   /* live: the server refuses suspended accounts at sign-in */
    if (blocked && ['help', 'terms', 'settings'].indexOf(S.route.name) < 0) return suspendedPage();
    var noticeText = user.role === 'owner' ? null : user.live ? (LENG && LENG.state.plat && LENG.state.plat.notice) || null : PF && PF.get().maint.on ? (PF.get().maint.msg || L('نجري صيانة قصيرة؛ قد تتأخر بعض الخدمات.', 'Short maintenance underway; some services may be slow.')) : null;
    if (noticeText && S.maintX === noticeText) noticeText = null;   /* closed by the user until the text changes */
    var maint = noticeText ? '<div class="alert k-gold maint fixed" data-key="maint" role="status"><span class="ic">' + ic('megaphone') + '</span><div class="small grow"><b>' + L('تنبيه من إدارة فارموسيا', 'Notice from the Pharmosia team') + '</b><br><span dir="auto">' + esc(noticeText) + '</span></div><button type="button" class="ibtn xs" data-act="maint-x" data-v="' + esc(noticeText) + '" aria-label="' + L('إغلاق التنبيه', 'Close notice') + '">' + ic('x', 's') + '</button></div>' : '';
    return maint + (ACC ? ACC.deletionBanner() : '') + pageInner();
  }
  function suspendedPage() {
    var u = PH_PLATFORM.users()[String(user.contact || '').trim().toLowerCase()] || {};
    return '<section class="card glass lg stack center susp" data-key="susp"><span class="ti k-rose">' + ic('ban', 'xl') + '</span><h1>' + L('الحساب موقوف مؤقتاً', 'Account temporarily suspended') + '</h1>' +
      '<p class="muted">' + L('أوقفت إدارة فارموسيا هذا الحساب. لا يمكنك فتح الكورسات أو المحاضرات حالياً.', 'The Pharmosia team suspended this account. Courses and lectures are unavailable for now.') + '</p>' +
      (u.note ? '<div class="alert k-rose"><span class="ic">' + ic('info') + '</span><div class="small"><b>' + L('السبب', 'Reason') + ':</b> ' + esc(u.note) + '</div></div>' : '') +
      '<div class="row wrap center"><a class="btn" href="#help">' + ic('help', 's') + L('المساعدة والتواصل', 'Help & contact') + '</a><a class="btn" href="#terms">' + ic('review', 's') + L('الشروط', 'Terms') + '</a><button type="button" class="btn" data-act="logout">' + ic('logout', 's') + L('تسجيل الخروج', 'Sign out') + '</button></div></section>';
  }
  function pageInner() {
    if (EXT && EXT.pages[S.route.name]) return (EXT.noHead.indexOf(S.route.name) >= 0 ? '' : pageHead(S.route.name)) + EXT.pages[S.route.name](S.route.id);
    var r = S.route.name, body = r === 'home' ? home() : r === 'explore' ? explore() : r === 'course' ? coursePage(S.route.id) : r === 'doctor' ? doctorPage(S.route.id) :
      r === 'my' ? myCourses() : r === 'saved' ? savedPage() : r === 'downloads' && window.PH_OFFLINE ? PH_OFFLINE.page(HAPI) : r === 'notifications' ? notificationsPage() : r === 'account' ? foldify(accountPage()) :
      r === 'settings' ? foldify(settingsPage()) : r === 'terms' ? termsPage() : r === 'help' ? helpPage() : r === 'progress' ? progressPage() :
      r === 'qbank' ? qbankPage() : r === 'practice' ? practicePage(S.route.id) : r === 'exam' ? examPage(S.route.id) : r === 'lesson' ? lessonRoute() : r === 'assistant' ? (ASSIST ? ASSIST.page() : assistantPage()) : notFound();
    var head = ['home', 'course', 'doctor', 'practice', 'exam', 'lesson', 'assistant'].indexOf(r) >= 0 || r === 'terms' ? '' : pageHead(r);
    var aiState = window.PH_ALIVE && PH_ALIVE.cached(), aiNote = r === 'assistant' && aiState && !aiState.available;   // live: only when no model is connected
    if (user.live && ((!QB && ['qbank', 'practice', 'exam'].indexOf(r) >= 0) || aiNote)) body = '<div class="alert k-gold" data-key="demo-note"><span class="ic">' + ic('info') + '</span><span class="t small">' + (r === 'assistant' ? L('لا يوجد نموذج ذكاء اصطناعي متصل الآن، فالمساعد يعمل بالوضع المحلي من محاضراتك فقط؛ تحقّق من إجاباته.', 'No AI model is connected right now, so the assistant works in local mode from your lectures only; double-check its answers.') : L('بنك الأسئلة نموذج تجريبي ولم يُربط بالخادم بعد؛ نتائجك تُحفظ على هذا الجهاز فقط.', 'The question bank is a demo and isn’t connected yet; results stay on this device.')) + '</span></div>' + body;
    return head + body;
  }
  /* one digit style everywhere: Latin by default (setting “Arabic digits” keeps ١٢٣ from n()) */
  function digits(html) { return S.nums === 'ar' ? html : html.replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x660); }); }
  function render(focusSel) {
    extSync(); syncReqs(); syncDisc(); syncBcast();
    if (user.live && window.PH_LNOTES) PH_LNOTES.apply(DB, S, user);   // live: notifications derived from server state
    var h = document.documentElement;
    h.lang = S.lang; h.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; h.dataset.theme = S.theme; h.dataset.fs = S.fs; ['palette', 'fa', 'fe', 'style'].forEach(function (k) { if (S[k]) h.dataset[k] = S[k]; else delete h.dataset[k]; }); if (ACC) ACC.apply();
    requestAnimationFrame(function () { fsPaint(document.getElementById('fs-range')); });
    var meta = $('meta[name=theme-color]'); if (meta) meta.content = S.palette === 'indigo' ? '#0E1130' : S.palette === 'black' ? '#000000' : S.palette === 'sand' ? '#F5EFE3' : S.theme === 'dark' ? '#0C1928' : '#F4F7FA';
    document.title = tx(TITLES[S.route.name] || ['فارموسيا', 'Pharmosia']) + ' · Pharmosia';
    $('.skip').textContent = L('انتقل إلى المحتوى', 'Skip to content');
    var key = S.route.name + (S.route.id ? '-' + S.route.id : '');
    morph($('#app'), digits('<div class="shell fixed r-' + S.route.name + (S.drawer ? ' drawer-open' : '') + '"><aside class="side glass' + (S.mini ? ' mini' : '') + '" id="side" aria-label="' + L('القائمة', 'Menu') + '">' + menuBody() + '</aside>' +
      '<button type="button" class="scrim" data-act="drawer" aria-label="' + L('إغلاق القائمة', 'Close menu') + '" tabindex="-1"></button>' +
      '<div class="main">' + topBar() + '<main id="view" class="view ' + S.dir + '" data-key="' + key + '" tabindex="-1">' + page() + '</main></div>' + dock() + (CTA ? CTA.replace('class="cta-bar', 'data-key="cta-' + key + '" class="cta-bar') : '') + '</div>'));
    placeIndicators(); placeLater(); if (S.route.name === 'lesson') plUpdate();
    if (focusSel) { var el = $(focusSel); if (el) el.focus({ preventScroll: true }); }
  }
  function parse() {
    var h = (location.hash || '#home').slice(1), m = h.match(/^(course|doctor|practice|exam|lesson|scourse)-([\w-]+)$/);
    return m ? { name: m[1], id: m[2] } : { name: h || 'home', id: null };
  }
  var ORDER = { home: 0, explore: 1, assistant: 2, my: 3, saved: 3, progress: 4, qbank: 5, notifications: 6, account: 7, settings: 8, terms: 9, help: 10 };
  var DETAIL = ['course', 'doctor', 'practice', 'exam', 'lesson', 'scourse'];
  var SCROLLS = {}, POPPED = false;
  window.addEventListener('popstate', function () { POPPED = true; });
  function go() {
    var r = parse(), p = S.prevRoute, changed = !p || r.name !== p.name || r.id !== p.id;
    if (changed && p && p.name === 'assistant' && ASSIST) ASSIST.leave();
    if (changed && p && (p.name === 'settings' || p.name === 'account') && ACC) ACC.leave();
    if (r.name === 'doctor' && changed) S.dtab = 'about';
    if (r.name === 'my' && changed && p && p.name !== 'saved') S.mytab = 'active';
    if ((r.name === 'practice' || r.name === 'exam') && changed) { S.prac = null; if (!EX || EX.done || EX.set !== r.id) EX = null; }
    if (changed && PL.playing) { pause(); }
    if (r.name === 'lesson' && changed) S.ptab = 'notes';
    if (!p) S.dir = '';
    else if (DETAIL.indexOf(r.name) >= 0 && DETAIL.indexOf(p.name) < 0) S.dir = 'slide-f';
    else if (DETAIL.indexOf(p.name) >= 0 && DETAIL.indexOf(r.name) < 0) S.dir = 'slide-b';
    else S.dir = (ORDER[r.name] || 0) >= (ORDER[p.name] || 0) ? 'slide-f' : 'slide-b';
    // Batch 2: going back returns to where you were on that page; going forward starts at the top
    var rk = function (x) { return x.name + '/' + (x.id || ''); };
    if (changed && p) SCROLLS[rk(p)] = window.scrollY || 0;
    var backTo = changed && POPPED && SCROLLS[rk(r)] ? SCROLLS[rk(r)] : 0; POPPED = false;
    S.route = r; S.open = null; S.drawer = false; S.codeErr = ''; S.sug = false; S.dockAway = false;
    render();
    if (changed && backTo) { window.scrollTo({ top: backTo, behavior: 'instant' }); requestAnimationFrame(function () { window.scrollTo({ top: backTo, behavior: 'instant' }); }); }
    if (changed && !backTo) { window.scrollTo({ top: 0, behavior: 'instant' }); var v = $('#view'); if (v && p) v.focus({ preventScroll: true }); if (r.name === 'assistant') scrollChat(); }
    S.prevRoute = r;
  }
  function markLesson(cid, key) {
    var e = S.enroll[cid]; if (!e) return;
    e.done = e.done || []; var i = e.done.indexOf(key);
    if (i >= 0) { e.done.splice(i, 1); haptic(); }
    else {
      e.done.push(key); e.last = Date.now(); logAdd(18, 1, 0); haptic('ok');
      var c1 = course(cid), u1 = +key.split('-')[0], unitDone = c1 && c1.curr[u1] && c1.curr[u1].l.every(function (x, j) { return e.done.indexOf(u1 + '-' + j) >= 0; }), nx1 = nextLesson(cid);
      if (!nx1) say('k-green', 'cert', '<b>' + L('مبروك! أنهيت الكورس كاملاً 🎉', 'Congrats — course complete! 🎉') + '</b> ' + L('شاهد تحليلاتك في «تقدّمي».', 'See your analytics in My progress.'), 7000, L('إنجاز', 'Milestone'));
      else if (unitDone) say('k-green', 'layers', '<b>' + L('أنهيت الوحدة ' + n(u1 + 1) + '!', 'Unit ' + (u1 + 1) + ' complete!') + '</b> ' + L('التالي: ', 'Next: ') + esc(tx(nx1.l.t)), 6000, L('إنجاز', 'Milestone'));
      else say('k-green', 'checkc', L('أُضيف الدرس إلى تقدّمك.', 'Lesson added to your progress.') + ' ' + L('التالي: ', 'Next: ') + '<b>' + esc(tx(nx1.l.t)) + '</b>', 4000);
    }
    if (user.live && LV && LV.ready) { var p = key.split('-').map(Number), c0 = course(cid), lx = c0 && c0.curr[p[0]] && c0.curr[p[0]].l[p[1]]; if (lx && lx.lid) LV.progress(lx.lid, i < 0).then(function (r) { if (!r.ok) { say('k-red', 'warn', L('لم يُحفظ التقدّم على الخادم. أعد المحاولة.', 'Progress wasn’t saved on the server. Try again.')); var k = e.done.indexOf(key); if (i < 0 && k >= 0) e.done.splice(k, 1); else if (i >= 0 && k < 0) e.done.push(key); render(); } }); }
    else lset('enroll', S.enroll);
    render();
  }

  /* ---------- player gestures & YouTube bridge (Stage 4.1) ---------- */
  /* the player's controls show on a touch or mouse move and fade 2.6 s later while playing (focus no longer pins them) */
  function plPoke() {
    var p = $('#player'); if (!p) return; PL.ui = true; p.classList.add('ui'); clearTimeout(PL.uiT);
    PL.uiT = setTimeout(function () { var q = $('#player'); if (!q || !PL.playing || S.plMenu) return; PL.ui = false; q.classList.remove('ui'); var a = document.activeElement; if (a && q.contains(a) && a.blur && !(a.matches && a.matches(':focus-visible'))) a.blur(); }, 2600);
  }
  var lastPtr = 'mouse';
  document.addEventListener('pointerdown', function (e) { lastPtr = e.pointerType || 'mouse'; PL.uiPrev = !!PL.ui; if (e.target.closest && e.target.closest('#player')) plPoke(); }, true);
  document.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && e.target.closest && e.target.closest('#player')) { var p = $('#player'); if (!p.classList.contains('ui') || Date.now() - (PL.mvT || 0) > 400) { PL.mvT = Date.now(); plPoke(); } } }, { passive: true });
  function plToggle() { S.plMenu = null; if (PL.ended && !PL.yt) { PL.t = 0; PL.ended = false; } if (PL.yt) { ytCmd(PL.playing ? 'pauseVideo' : 'playVideo'); PL.playing = !PL.playing; render(); } else if (PL.playing) { pause(); render(); } else play(); }
  var tapLast = { side: 0, t: 0, n: 0 }, tapTimer;
  document.addEventListener('click', function (e) {
    if (S.plMenu && e.target.closest && !e.target.closest('.pl-set') && !e.target.closest('[data-act=pl-menu]')) { e.stopPropagation(); e.preventDefault(); S.plMenu = null; haptic(); render(); plPoke(); return; }
    var z = e.target.closest && e.target.closest('[data-zone]'); if (!z) return;
    PL.uiWas = PL.uiPrev;
    e.stopPropagation();
    var side = +z.dataset.zone, now = Date.now();
    if (tapLast.side === side && now - tapLast.t < 330) {
      clearTimeout(tapTimer); tapLast.t = now; tapLast.n++; seekBy(10 * side); haptic();
      var r = z.querySelector('.pl-ripple'); if (r) { r.textContent = (side > 0 ? '+' : '−') + (tapLast.n * 10) + 's'; r.classList.remove('show'); void r.offsetWidth; r.classList.add('show'); }
      tapTimer = setTimeout(function () { tapLast = { side: 0, t: 0, n: 0 }; }, 700);
    } else {
      tapLast = { side: side, t: now, n: 0 }; clearTimeout(tapTimer);
      var wasUi = !!PL.uiWas;
      tapTimer = setTimeout(function () { if (tapLast.n === 0 && (lastPtr === 'mouse' || wasUi || !PL.playing)) { plToggle(); plPoke(); } tapLast = { side: 0, t: 0, n: 0 }; }, 330);
    }
  }, true);
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-nocopy], .player')) e.preventDefault(); });
  document.addEventListener('load', function (e) {
    if (e.target && e.target.id === 'yt-frame') { try { e.target.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'yt-frame', channel: 'widget' }), YT_HOST); } catch (x) { /* frame gone */ } if (PL.speed !== 1) ytCmd('setPlaybackRate', [PL.speed]); }
  }, true);
  window.addEventListener('message', function (e) {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin) || !PL.yt) return;
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (d && d.event === 'onError') { clearTimeout(PL.ytW); PL.ytStuck = +d.info || -1; PL.playing = false; render(); return; }
    if (!d || d.event !== 'infoDelivery' || !d.info) return;
    var inf = d.info;
    if (inf.playerState === 1 || (typeof inf.currentTime === 'number' && inf.currentTime > (PL.ytStart || 0) + 0.5)) { if (!PL.ytOk) { PL.ytOk = true; clearTimeout(PL.ytW); if (PL.ytStuck) { PL.ytStuck = 0; render(); } } }
    if (inf.duration) PL.dur = inf.duration;
    if (typeof inf.currentTime === 'number') { PL.t = inf.currentTime; var pk2 = PL.key.split(':'); if (window.PH_DISC && PL.dur && isEnrolled(pk2[0]) && Math.floor(PL.t) % 5 === 0 && PL.lastW !== Math.floor(PL.t)) { PL.lastW = Math.floor(PL.t); S.pos[PL.key] = PL.t; lset('pos', S.pos); PH_DISC.watch(pk2[0], pk2[1], meId(), PL.t, PL.dur); } if (user.live && window.PH_LLEC && PL.lid && PL.dur) PH_LLEC.watch(PL.lid, PL.t, PL.dur); }
    if (inf.playerState === 0 && !PL.ended) { PL.playing = false; plEnded(); } else if (inf.playerState !== undefined && (inf.playerState === 1) !== PL.playing) { PL.playing = inf.playerState === 1; if (PL.playing) PL.ended = false; render(); }
    plUpdate();
    var parts = PL.key.split(':');
    if (PL.dur && PL.t / PL.dur >= 0.9 && isEnrolled(parts[0]) && (S.enroll[parts[0]].done || []).indexOf(parts[1]) < 0) { markDone(parts[0], parts[1], L('أحسنت! اكتمل الدرس تلقائياً.', 'Nice! Lesson completed automatically.')); render(); }
  });

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var ob = e.target.closest('[data-orb]'); if (ob && !e.target.closest('a')) { poke(ob, e); return; }
    var b = e.target.closest('[data-act]');
    var a0 = e.target.closest('a[href^="#"]');
    if (a0 && !b) { haptic(); if (S.drawer) S.drawer = false; if (a0.closest('.sug') && S.q.trim()) saveRecent(S.q.trim()); return; }
    if (!b) return;
    var a = b.dataset.act, v = b.dataset.v;
    if (/^fd-/.test(a) && HAPI.FEED && HAPI.FEED.click(a, v, b)) return;
    if (SOC && /^sc-/.test(a) && SOC.click(a, v, b)) return;
    if (EXT && EXT.click(a, v, b, e)) return;
    if (ASSIST && /^as-/.test(a) && ASSIST.click(a, v, b)) return;
    if (ACC && /^ac-/.test(a) && ACC.click(a, v, b)) return;
    if (TG && /^tg-/.test(a) && TG.click(a, v, b)) return;
    if (DEV && /^dv-/.test(a) && DEV.click(a, v, b)) return;
    switch (a) {
      case 'drawer': S.drawer = !S.drawer; haptic(); render(S.drawer ? '#side .me' : '.menu-btn'); break;
      case 'mini': S.mini = !S.mini; rawSet('mini', S.mini ? '1' : '0'); haptic(); render(); break;
      case 'lang': if (v !== S.lang || S.langAuto) { haptic(); S.langAuto = false; rawSet('lang', v); vt('lang', 0, 0, function () { S.lang = v; render(); }); } break;
      case 'theme': if (v !== S.theme || S.themeAuto || S.palette) { haptic(); S.themeAuto = false; rawSet('theme', v); S.palette = ''; lookSet('palette', ''); var r = b.getBoundingClientRect(); vt('theme', r.left + r.width / 2, r.top + r.height / 2, function () { S.theme = v; render(); }); } break;
      case 'qs': if (QS) { haptic(); QS.open(); } break;
      case 'fold': S.fold[v] = !folded(v); lset('fold', S.fold); haptic(); render('[data-act=fold][data-v="' + v + '"]'); break;
      case 'style': var sv = v === 'simple' ? 'simple' : ''; if (sv !== S.style) { haptic(); lookSet('style', sv); vt('theme', 0, 0, function () { S.style = sv; render(); }); } break;
      case 'look':
        if (v === 'auto') { try { localStorage.removeItem('ph.theme'); } catch (x) { /* */ } if (user.live && window.PH_API && PH_API.queuePref) PH_API.queuePref('theme', null); lookSet('palette', ''); S.themeAuto = true; S.palette = ''; haptic('ok'); vt('theme', 0, 0, function () { S.theme = deviceTheme(); render(); }); break; }
        (function () { var base = v === 'indigo' || v === 'black' ? 'dark' : v === 'sand' ? 'light' : v, pal = v === 'indigo' || v === 'sand' || v === 'black' ? v : ''; if (['light', 'dark'].indexOf(base) < 0) return; S.themeAuto = false; rawSet('theme', base); lookSet('palette', pal); haptic(); var r = b.getBoundingClientRect(); vt('theme', r.left + r.width / 2, r.top + r.height / 2, function () { S.theme = base; S.palette = pal; render(); }); })();
        break;
      case 'lang-auto': try { localStorage.removeItem('ph.lang'); } catch (x) { /* */ } if (user.live && window.PH_API && PH_API.queuePref) PH_API.queuePref('lang', null); S.langAuto = true; haptic('ok'); vt('lang', 0, 0, function () { S.lang = deviceLang(); render(); }); break;
      case 'fa': if (['tajawal', 'cairo', 'plex', 'almarai', 'kufi'].indexOf(v) >= 0) { S.fa = v === 'tajawal' ? '' : v; lookSet('fa', S.fa); haptic(); render(); } break;
      case 'fe': if (['inter', 'manrope', 'plexen'].indexOf(v) >= 0) { S.fe = v === 'inter' ? '' : v; lookSet('fe', S.fe); haptic(); render(); } break;
      case 'fs': if (['s', 'm', 'l', 'xl', 'xxl'].indexOf(v) >= 0 && v !== S.fs) { rawSet('fs', v); haptic(); vt('fs', 0, 0, function () { S.fs = v; render(); }); } break;
      case 'auto': try { localStorage.removeItem('ph.lang'); localStorage.removeItem('ph.theme'); } catch (x) { /* */ } if (user.live && window.PH_API && PH_API.queuePref) { PH_API.queuePref('lang', null); PH_API.queuePref('theme', null); } S.langAuto = S.themeAuto = true; S.lang = deviceLang(); S.theme = deviceTheme(); haptic('ok'); render(); break;
      case 'dd': S.open = S.open === v ? null : v; haptic(); render(); break;
      case 'pick':
        var id = b.dataset.dd, val = v === '' ? null : v;
        if (id === 'f-stage') S.stage = val; else if (id === 'f-price') S.price = val; else if (id === 'f-sort') S.sort = val || '0';
        else if (id === 'r-type') S.rtype = val;
        else if (id === 'a-uni') S.edit.uni = val; else if (id === 'a-disc') { S.edit.disc = val; var u = REF.universities.find(function (x) { return x.id === (S.edit.uni || user.uni); }), g = REF.groupOf[val]; if (u && g !== 'any' && u.groups.indexOf(g) < 0) S.edit.uni = null; } else if (id === 'a-stage') S.edit.stage = val;
        S.open = null; haptic(); render(); break;
      case 'disc':
        S.disc = v; haptic();
        if (S.stage !== null && stageItems().indexOf(+S.stage) < 0) { var dn = disc(v); S.stage = null; say('k-gold', 'cap', L('أزلنا فلتر المرحلة لأن ' + tx(dn.name) + ' ' + n(dn.years) + ' مراحل فقط.', 'Year filter removed — ' + tx(dn.name) + ' has ' + dn.years + ' years.')); }
        render(); break;
      case 'unf': if (v === 'q') S.q = ''; else if (v === 'disc') S.disc = 'all'; else S[v] = null; haptic(); render(); break;
      case 'eview': S.eview = v; rawSet('eview', v); haptic(); render(); break;
      case 'setup-hide': S.setupHide = true; lset('setupHide', true); haptic(); say('k-sky', 'info', L('أخفينا البطاقة. تجد هذه الخطوات دائماً في «حسابي».', 'Hidden. You’ll always find these steps in My account.')); render(); break;
      case 'setup-goal': S.open = 'hgoal'; haptic(); render('[data-dd=hgoal] .opt'); var gpk = $('[data-key=snap]'); if (gpk) gpk.scrollIntoView({ behavior: 'smooth', block: 'center' }); break;
      case 'hgoal': S.goal = +v; lset('goal', S.goal); S.goalSet = true; lset('goalSet', true); S.open = null; haptic('ok'); var gg = DAILY.find(function (x) { return x[0] === +v; }); say('k-green', 'trend', '<b>' + L('تم تحديد هدفك:', 'Goal set:') + '</b> ' + tx(gg[1]) + ' · ' + tx(gg[2]) + '.'); render(); break;
      case 'fields-all': S.allFields = !S.allFields; haptic(); render('[data-act=fields-all]'); break;
      case 'paste':
        haptic();
        navigator.clipboard.readText().then(function (txt) {
          var t2 = String(txt || '').trim(); if (!t2) { say('k-gold', 'copy', L('الحافظة فارغة. انسخ الكود من رسالة الأستاذ أولاً.', 'Clipboard is empty. Copy the code from the instructor’s message first.')); return; }
          S.code = user.live ? t2 : normCode(t2); S.codeFor = v || ''; S.codeErr = ''; render('#code-in');
          say(codeOk(v) ? 'k-green' : 'k-gold', codeOk(v) ? 'checkc' : 'warn', codeOk(v) ? L('لُصق الكود. اضغط «تفعيل».', 'Code pasted. Tap Activate.') : L('لُصق نص لا يشبه كود التفعيل. تحقق منه.', 'Pasted text doesn’t look like an activation code. Check it.'));
        }, function () { say('k-gold', 'lock', L('لم يُسمح بالوصول للحافظة. الصق الكود يدوياً في الحقل.', 'Clipboard access was blocked. Paste the code into the field manually.')); });
        break;
      case 'go-disc': S.disc = v; haptic(); location.hash = '#explore'; break;
      case 'clear': S.disc = 'all'; S.stage = S.price = null; S.q = ''; haptic(); say('k-sky', 'filter', L('مُسحت كل الفلاتر.', 'All filters cleared.'), 3000); render(); break;
      case 'use-q': S.q = v; S.sug = false; haptic(); render(); break;
      case 'clear-recent': S.recent = []; lset('recent', []); render('#q'); break;
      case 'save': var i = S.saved.indexOf(v); if (i >= 0) S.saved.splice(i, 1); else S.saved.push(v); haptic(i >= 0 ? null : 'ok'); say(i >= 0 ? 'k-sky' : 'k-green', 'bookmark', i >= 0 ? L('أُزيل من المحفوظات.', 'Removed from Saved.') : '<b>' + L('حُفظ الكورس.', 'Course saved.') + '</b> ' + L('تجده في «المحفوظات».', 'Find it in Saved.'), 3500); render();
        if (user.live && LV && LV.ready) LV.favorite(v, i < 0).then(function (r) { if (!r.ok) { var k = S.saved.indexOf(v); if (i < 0 && k >= 0) S.saved.splice(k, 1); else if (i >= 0 && k < 0) S.saved.push(v); say('k-red', 'warn', L('تعذّر حفظ التغيير على الخادم.', 'Couldn’t save that on the server.')); render(); } }); else lset('saved', S.saved); break;
      case 'dtab': S.dtab = v; haptic(); render(); var t = $('.tabs-seg'); if (t && t.getBoundingClientRect().top < 0) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'mytab': S.mytab = v; haptic(); render(); break;
      case 'ctab': S.ctab = v; S.open = null; haptic(); render(); var ct = $('.c-tabs'); if (ct && ct.getBoundingClientRect().top < 60) ct.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'rv-all': S.rvAll = !S.rvAll; haptic(); render(); break;
      case 'etab': S.etab = v; haptic(); render(); break;
      case 'ntab': S.ntab = v; haptic(); render(); break;
      case 'qtype': S.qtype = v; haptic(); render(); break;
      case 'qbtype': e.preventDefault(); S.qtype = v; S.drawer = false; haptic(); if (location.hash === '#qbank') render(); else location.hash = '#qbank'; break;
      case 'qdisc': S.qdisc = v; S.open = null; haptic(); render(); break;
      case 'goal': S.goal = +v; lset('goal', S.goal); S.open = null; haptic('ok'); render(); break;
      case 'answer':
        var P = S.prac, q = qById(P.qs[P.i]);
        if (!q || P.picked !== null) break;   // one answer per question (double taps)
        if (isMulti(q)) { var si = P.sel.indexOf(+v); if (si >= 0) P.sel.splice(si, 1); else P.sel.push(+v); haptic(); render(); break; }
        P.sel = [+v]; /* falls through to grading */
      case 'answer-check':
        var P1 = S.prac, q1 = qById(P1.qs[P1.i]); if (!q1 || P1.picked !== null || !P1.sel.length) break;
        var pk = P1.sel.slice(), ok1 = samePicks(pk, ansOf(q1)), pts = q1.step && q1.step.points || 0;
        P1.picked = pk; P1.sel = []; if (ok1) { P1.right++; P1.pts += pts; } P1.max += pts; P1.picks = P1.picks || {}; P1.picks[q1.id] = pk; recordAnswer(q1, ok1, pk); haptic(ok1 ? 'ok' : 'err'); render(); break;
      case 'next-q':
        var P2 = S.prac, set2 = { qs: P2.qs };
        P2.i++; P2.picked = null; P2.sel = [];
        if (P2.i >= set2.qs.length) { var pc = Math.round(P2.right / set2.qs.length * 100), prev = S.qb.sets[P2.set]; S.qb.sets[P2.set] = { best: Math.max(pc, prev ? prev.best : 0), last: pc }; saveQb(); haptic('ok'); if (QB && QB.set(P2.set)) QB.attempt(P2.set, 'practice', P2.picks || {}, Math.min(86400, Math.round((Date.now() - (P2.t0 || Date.now())) / 1000))); }
        else haptic();
        render(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
      case 'prac-again': S.prac = null; haptic(); render(); break;
      case 'qlvl': S.qlvl = v || null; haptic(); render(); break;
      case 'qmark': var mk = S.qb.marks = S.qb.marks || [], mi = mk.indexOf(v); if (mi >= 0) mk.splice(mi, 1); else mk.push(v); saveQb(); if (QB) QB.mark(v, mi < 0).then(function (r) { if (!r || !r.ok) { var m2 = S.qb.marks, j = m2.indexOf(v); if (mi < 0 && j >= 0) m2.splice(j, 1); else if (mi >= 0 && j < 0) m2.push(v); say('k-rose', 'warn', L('تعذّر حفظ التغيير. أعد المحاولة.', 'Couldn’t save that. Please retry.')); render(); } }); haptic(mi >= 0 ? null : 'ok'); render(); break;
      case 'qreport': S.open = null; haptic('ok');
        if (QB) { var rp = v.split('|'); QB.report(rp[0], rp[1] || 'other').then(function (r) { if (r && r.ok) say('k-green', 'send', L('شكراً! وصل البلاغ وسيُراجع السؤال.', 'Thanks! The question will be reviewed.')); else say('k-rose', 'warn', L('تعذّر إرسال البلاغ. أعد المحاولة.', 'Couldn’t send the report. Please retry.')); render(); }); render(); break; }
        say('k-green', 'send', L('شكراً! وصل البلاغ لفريق المراجعة وصاحب السؤال.', 'Thanks! Sent to the review team and the question’s author.')); render(); break;
      case 'qb-sub': var sc = document.getElementById('qb-sub'); if (sc) { sc.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { var ci = document.getElementById('qb-code'); if (ci) ci.focus({ preventScroll: true }); }, 350); } haptic(); break;
      case 'qb-redeem':
        if (!QB || S.qbBusy) break; var code = String(S.qbCode || '').toUpperCase().replace(/[\s-]/g, '');
        if (!/^PQB[A-Z2-9]{16}$/.test(code)) { S.qbErr = L('اكتب الكود كما وصلك: يبدأ بـ PQB ويتكوّن من 19 حرفاً ورقماً.', 'Type the code as you received it: it starts with PQB and has 19 letters and digits.'); haptic('err'); render('#qb-code'); break; }
        S.qbBusy = true; S.qbErr = ''; render();
        QB.redeem(code).then(function (r) {
          S.qbBusy = false;
          if (r && r.ok) { S.qbCode = ''; qbSync(); haptic('ok'); say('k-green', 'checkc', L('فُعّل اشتراكك. كل بنك الأسئلة مفتوح لك الآن.', 'Subscription active. The whole bank is open to you now.')); }
          else { var er = r && r.data && r.data.error; S.qbErr = er === 'code_used' ? L('هذا الكود مستخدم من قبل.', 'This code was already used.') : er === 'too_many_attempts' ? L('محاولات كثيرة اليوم. حاول غداً أو راسل الدعم.', 'Too many attempts today. Try tomorrow or contact support.') : r && r.status === 0 ? L('تعذّر الاتصال. أعد المحاولة.', 'Connection failed. Please retry.') : L('الكود غير صحيح.', 'That code isn’t valid.'); haptic('err'); }
          render();
        }); break;
      case 'qb-retry': if (QB) { QB.state = 'idle'; Object.keys(QB.sets).forEach(function (k) { QB.sets[k].err = null; }); QB.load(true).then(function () { qbSync(); render(); }); } render(); break;
      case 'ex-pick': var eq = qById(EX.qs[EX.i]), ea = EX.ans[eq.id] || []; if (isMulti(eq)) { var ei = ea.indexOf(+v); if (ei >= 0) ea.splice(ei, 1); else ea.push(+v); EX.ans[eq.id] = ea; } else EX.ans[eq.id] = [+v]; haptic(); render(); break;
      case 'qfig': var fb = b.closest('.qfig'); if (fb) { fb.classList.toggle('zoom'); haptic(); } break;
      case 'ex-go': EX.i = +v; EX.confirm = false; haptic(); render(); break;
      case 'ex-flag': var fq = EX.qs[EX.i]; EX.flags[fq] = !EX.flags[fq]; haptic(); render(); break;
      case 'ex-confirm': EX.confirm = true; haptic(); render(); break;
      case 'ex-cancel': EX.confirm = false; render(); break;
      case 'ex-submit': submitExam(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
      case 'ex-again': EX = null; haptic(); render(); break;
      case 'ask-ai': e.preventDefault(); var qq = qById(v); if (!qq) break; if (ASSIST && ASSIST.ask) { location.hash = '#assistant'; var mine = S.prac && S.prac.picks && S.prac.picks[v]; ASSIST.ask(L('اشرح لي هذا السؤال خطوة بخطوة ولماذا الإجابة الصحيحة صحيحة', 'Explain this question step by step and why the right answer is right') + (mine && !samePicks(mine, ansOf(qq)) ? L(' ولماذا إجابتي (' + mine.map(LET).join('، ') + ') خطأ', ', and why my answer (' + mine.map(LET).join(', ') + ') is wrong') : '') + ':\n' + tx(qq.q) + '\n' + qq.o.map(function (o, k) { return LET(k) + ') ' + tx(o); }).join('\n'), qq.live ? qq.id : null); break; } location.hash = '#assistant'; setTimeout(function () { aiSend(L('اشرح لي: ', 'Explain: ') + tx(qq.q), null, { qid: v }); }, 60); break;
      case 'ai-prompt': aiSend(tx(LEARN.prompts[+v].t), +v); break;
      case 'ai-mode': S.aimode = v; haptic(); render('#ai-q'); break;
      case 'mic': mic(); break;
      case 'ai-clear': S.chat = []; lset('chat', []); haptic(); render(); break;
      case 'lesson': markLesson(b.dataset.c, v); break;
      case 'rp-reason': S.rp = S.rp || { reason: null, note: '' }; S.rp.reason = +v; haptic(); render(); break;
      case 'rp-send': if (!S.rp || S.rp.reason === null) { haptic('err'); say('k-gold', 'warn', L('اختر سبب البلاغ أولاً.', 'Choose a reason first.')); break; }
        if (LENG) { var rpn = S.rp.note.trim(); LENG.report(v, +S.rp.reason, rpn || null).then(function () { var rpd2 = lget('reported', {}); rpd2[v] = Date.now(); lset('reported', rpd2); S.rp = null; haptic('ok'); say('k-green', 'checkc', L('وصل بلاغك للإدارة. شكراً لك.', 'Report sent to the team. Thank you.')); render(); }, function (e) { haptic('err'); say('k-red', 'warn', esc(LENG.errMsg(e)), 3500); }); break; } PH_INBOX.addReport({ id: 'RP' + Date.now().toString(36), cid: v, at: Date.now(), by: { name: user.name, contact: user.contact }, reason: S.rp.reason, note: S.rp.note.trim(), status: 'open' }); var rpd = lget('reported', {}); rpd[v] = Date.now(); lset('reported', rpd); S.rp = null; haptic('ok'); say('k-green', 'checkc', L('وصل بلاغك للإدارة. شكراً لك.', 'Report sent to the team. Thank you.')); render(); break;
      case 'req-send': if (LENG) { if (S.busyReq) break; S.busyReq = true; render(); LENG.send(v).then(function () { S.busyReq = false; haptic('ok'); say('k-green', 'send', L('أُرسل طلبك. ستصلك إشعارات بكل خطوة.', 'Request sent. You’ll be notified at each step.')); render(); }, function (e) { S.busyReq = false; haptic('err'); say('k-red', 'warn', esc(LENG.errMsg(e)), 3500); render(); }); break; }
        S.req[v] = { status: 'sent', at: Date.now() }; if (course(v).studio && window.PH_INBOX) { var nr = PH_INBOX.addSub({ id: 'SR' + Date.now().toString(36), cid: v, at: Date.now(), student: { name: user.name, contact: user.contact, uni: user.uni, stage: user.stage != null ? +user.stage : null }, status: 'sent', note: '', pay: '', receipt: '', code: '' }); S.req[v].rid = nr.id; } lset('req', S.req); haptic('ok'); say('k-green', 'send', L('أُرسل طلبك. ستصلك إشعارات بكل خطوة.', 'Request sent. You’ll be notified at each step.')); render(); break;
      case 'req-sim': var rq = S.req[v]; rq.status = rq.status === 'sent' ? 'awaiting' : 'issued'; if (rq.status === 'issued') rq.code = genCode(); lset('req', S.req); haptic('ok'); render(); break;
      case 'req-cancel': if (LENG && S.req[v] && S.req[v].live) { if (S.req[v].status === 'declined' || S.req[v].status === 'cancelled') { delete S.req[v]; render(); break; } LENG.cancel(S.req[v].rid).then(function () { haptic(); render(); }, function (e) { haptic('err'); say('k-red', 'warn', esc(LENG.errMsg(e)), 3500); }); break; }
        if (S.req[v] && S.req[v].rid && window.PH_INBOX && ['sent', 'awaiting', 'paid'].indexOf(S.req[v].status) >= 0) PH_INBOX.updSub(S.req[v].rid, { status: 'cancelled', note: L('ألغى الطالب الطلب.', 'The student cancelled.') }, 'cancelled'); delete S.req[v]; lset('req', S.req); haptic(); render(); break;
      case 'req-activate': if (!LENG || !S.req[v] || S.busyReq) break; S.busyReq = true; render();
        LENG.activate(S.req[v].rid).then(function () { return LV.load(DB).then(function () { S.busyReq = false; S.enroll = LV.state.enroll; S.saved = LV.state.saved; delete S.req[v]; haptic('ok'); say('k-green', 'checkc', '<b>' + L('تم التفعيل!', 'Activated!') + '</b> ' + L('الكورس الآن في «كورساتي».', 'The course is now in My courses.'), 6000); LENG.refresh(); location.hash = '#my'; render(); }); }, function (e) { S.busyReq = false; haptic('err'); say('k-red', 'key', '<b>' + L('تعذّر التفعيل.', 'Couldn’t activate.') + '</b> ' + esc(LENG.errMsg(e)), 4000); render(); });
        break;
      case 'maint-x': S.maintX = v; try { sessionStorage.setItem('ph.maintX', S.maintX); } catch (x) { /* */ } haptic(); render(); break;
      case 'us-open': S.uniSug = { name: '', gov: '', kind: 'gov', site: '' }; haptic(); render('#us-name'); break;
      case 'us-close': S.uniSug = null; render(); break;
      case 'us-kind': if (S.uniSug) { S.uniSug.kind = v; haptic(); render(); } break;
      case 'us-send':
        var us = S.uniSug; if (!us || us.name.trim().length < 3) { haptic('err'); say('k-gold', 'warn', L('اكتب اسم الجامعة.', 'Write the university name.'), 2500); break; }
        var ub = { name: us.name.trim(), kind: us.kind }; if (us.gov.trim().length >= 2) ub.governorate = us.gov.trim(); if (us.site.trim()) ub.site = us.site.trim();
        S.busyUni = true; render();
        LENG.suggestUni(ub).then(function () { S.busyUni = false; S.uniSug = null; haptic('ok'); say('k-green', 'send', L('وصل اقتراحك للإدارة. سيصلك إشعار بالقرار.', 'Suggestion sent. You’ll be notified of the decision.'), 3500); render(); }, function (e) { S.busyUni = false; haptic('err'); say('k-red', 'warn', esc(LENG.errMsg(e)), 3500); render(); });
        break;
      case 'req-redeem': S.code = S.req[v].code; S.codeFor = v; redeem(v); break;
      case 'dev-out': S.devices = v === 'all' ? [] : S.devices.filter(function (d2) { return d2.id !== v; }); lset('devices', S.devices); haptic('ok'); say('k-green', 'logout', L('تم تسجيل الخروج من الجهاز.', 'Device signed out.')); render(); break;
      case 'pl-toggle': haptic(); plToggle(); break;
      case 'pl-skip': seekBy(+v); haptic(); break;
      case 'pl-menu': S.plMenu = S.plMenu === v ? null : v; haptic(); render(); break;
      case 'pl-mute': PL.muted = !PL.muted; if (!PL.muted && !PL.vol) PL.vol = 0.6; if (PL.yt) ytCmd(PL.muted ? 'mute' : 'unMute'); haptic(); render(); break;
      case 'pl-mini': PL.mini = !PL.mini; haptic(); render(); break;
      case 'pl-cc': PL.cc = v; S.plMenu = null; haptic(); render(); break;
      case 'pl-replay': PL.t = 0; PL.ended = false; clearInterval(PL.cdT); PL.cd = null; if (PL.yt) { ytCmd('seekTo', [0, true]); ytCmd('playVideo'); PL.playing = true; render(); } else play(); haptic(); break;
      case 'pl-cancelnext': clearInterval(PL.cdT); PL.cd = null; S.autoNext = false; lset('autoNext', false); haptic(); say('k-sky', 'play', L('أوقفنا التشغيل التلقائي. يمكنك تفعيله من الإعدادات.', 'Autoplay is off. Turn it on again in Settings.'), 3000); render(); break;
      case 'ltab': S.ltab = v; haptic(); render(); break;
      case 'f-open': S.fopen = S.fopen && S.fopen.k === PL.key && S.fopen.i === +v ? null : { k: PL.key, i: +v }; haptic(); render(); if (S.fopen) { var lfv = $('.lec-files .doc-view'); if (lfv) lfv.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); var pk = PL.key.split(':'); if (isEnrolled(pk[0])) setTimeout(function () { if (S.fopen && S.fopen.k === PL.key) { var e0 = S.enroll[pk[0]]; e0.files = e0.files || {}; if (!e0.files[pk[1]]) { e0.files[pk[1]] = Date.now(); lset('enroll', S.enroll); } } }, 4000); } break;
      case 'dl-menu': S.dlm = S.dlm === PL.key ? null : PL.key; haptic(); render(); break;
      case 'pl-sp': PL.speed = +v; S.plMenu = null; if (PL.yt) ytCmd('setPlaybackRate', [PL.speed]); haptic(); say('k-sky', 'bolt', L('سرعة التشغيل: ', 'Speed: ') + '<b dir="ltr">' + PL.speed + '×</b>', 2200); render(); break;
      case 'pl-q': PL.q = v; S.plMenu = null; haptic(); say('k-sky', 'settings', L('جودة الفيديو: ', 'Quality: ') + '<b>' + qualLabel() + '</b>' + (v === 'auto' ? ' — ' + L('حسب سرعة الإنترنت', 'based on your connection') : ''), 2600); render(); break;
      case 'pl-menu-x': S.plMenu = null; haptic(); render(); plPoke(); break;
      case 'pl-part': (function () { var cl = curLessonObj(); if (!cl || !cl.videos) return; var np = Math.max(0, Math.min(+v, cl.videos.length - 1)); if (np === (cl.part || 0)) return; cl.part = np; PL.part = np; PL.yt = null; PL.t = 0; PL.playing = false; PL.ended = false; PL.ask = false; clearTimeout(PL.ytW); haptic(); render(); })(); break;
      case 'yt-start': if (outPlayer()) { openWatch(v || PL.lid); break; } PL.yt = PL.key; PL.ytStart = Math.floor(PL.t); PL.playing = true; PL.ask = false; haptic(); ytWatch(); render(); plPoke(); break;
      case 'yt-retry': PL.ytStart = Math.floor(PL.t); PL.ytStuck = 0; PL.playing = true; var yf = $('#yt-frame'); if (yf) { var src0 = yf.src.replace(/([?&]start=)\d+/, '$1' + PL.ytStart); yf.src = 'about:blank'; setTimeout(function () { var y2 = $('#yt-frame'); if (y2) y2.src = src0; }, 60); } haptic(); ytWatch(); render(); break;
      case 'pl-resume': PL.ask = false; haptic(); play(); break;
      case 'pl-restart': PL.ask = false; PL.t = 0; S.pos[PL.key] = 0; lset('pos', S.pos); haptic(); play(); break;
      case 'dv-z': S.dzoom = Math.max(80, Math.min(150, (S.dzoom || 100) + (+v))); haptic(); render(); break;
      case 'dv-p': var dk = b.dataset.k || PL.key; S.dpage[dk] = Math.max(1, (S.dpage[dk] || 1) + (+v)); haptic(); render(); var dvs = $('.doc-view'); if (dvs) dvs.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'plu': S.plu[v] = !S.plu[v]; haptic(); render(); break;
      case 'qak': S.qak = v; haptic(); render('#qa-in'); break;
      case 'dl-go':
        if (DLP) break; haptic(); DLP = { key: PL.key, p: 0 }; render();
        DLP.timer = setInterval(function () { if (!DLP) return; DLP.p = Math.min(100, DLP.p + 4 + Math.round(Math.random() * 6)); if (DLP.p >= 100) { clearInterval(DLP.timer); S.dl[DLP.key] = { at: Date.now(), q: PL.q || 'auto' }; lset('dl', S.dl); DLP = null; haptic('ok'); say('k-green', 'download', '<b>' + L('جاهز للمشاهدة دون إنترنت.', 'Ready to watch offline.') + '</b> ' + L('محفوظ ومشفّر داخل فارموسيا فقط.', 'Saved encrypted inside Pharmosia only.'), 5000); } render(); }, 160);
        break;
      case 'dl-cancel': if (DLP) { clearInterval(DLP.timer); DLP = null; } haptic(); say('k-sky', 'download', L('أُلغي التنزيل.', 'Download cancelled.'), 2500); render(); break;
      case 'dl-del': delete S.dl[PL.key]; lset('dl', S.dl); haptic(); say('k-sky', 'trash', L('أُزيل الفيديو من التنزيلات.', 'Removed from downloads.'), 2500); render(); break;
      case 'lq-sel': case 'lq-submit': case 'lq-self': case 'lq-jump': case 'lq-review': case 'lq-go': case 'lq-reset': lqAct(a, v, b); break;
      case 'pl-seekto': PL.t = +v; PL.ended = false; if (PL.yt) ytCmd('seekTo', [PL.t, true]); haptic(); plUpdate(); var pl = $('#player'); if (pl) pl.scrollIntoView({ behavior: 'smooth', block: 'center' }); break;
      case 'pl-speed': var sp = [0.75, 1, 1.25, 1.5, 2]; PL.speed = sp[(sp.indexOf(PL.speed) + 1) % sp.length]; haptic(); render(); break;
      case 'pl-full': var box = $('#player'); try { if (document.fullscreenElement) document.exitFullscreen(); else if (box && box.requestFullscreen) box.requestFullscreen().catch(function () { /* blocked */ }); } catch (x) { /* blocked */ } break;
      case 'ptab': S.ptab = v; haptic(); render(); break;
      case 'note-add': var ni = $('#note-in'), lk2 = PL.key;
        if (ni && ni.value.trim() && lk2 && user.live && PL.lid && window.PH_LLEC) { var nb = ni.value.trim(), nt0 = Math.floor(PL.t); ni.disabled = true; PH_LLEC.addNote(PL.lid, nt0, nb).then(function (d) { (S.notes[lk2] = S.notes[lk2] || []).push({ id: d.id, t: d.at, x: d.body }); S.notes[lk2].sort(function (a2, b2) { return a2.t - b2.t; }); var n2 = $('#note-in'); if (n2) { n2.value = ''; n2.disabled = false; } haptic('ok'); render('#note-in'); }, function () { var n2 = $('#note-in'); if (n2) n2.disabled = false; haptic('err'); say('k-red', 'warn', L('تعذّر حفظ الملاحظة.', 'Couldn’t save the note.'), 3000); }); break; }
        if (ni && ni.value.trim() && lk2) { (S.notes[lk2] = S.notes[lk2] || []).push({ t: Math.floor(PL.t), x: ni.value.trim() }); S.notes[lk2].sort(function (a2, b2) { return a2.t - b2.t; }); lset('notes', S.notes); ni.value = ''; haptic('ok'); render('#note-in'); } break;
      case 'note-del': var nd = (S.notes[PL.key] || [])[+v]; if (nd && nd.id && user.live && window.PH_LLEC) { PH_LLEC.delNote(nd.id).then(function () { var arr = S.notes[PL.key] || [], k3 = arr.indexOf(nd); if (k3 >= 0) arr.splice(k3, 1); haptic(); render(); }, function () { haptic('err'); say('k-red', 'warn', L('تعذّر حذف الملاحظة.', 'Couldn’t delete the note.'), 3000); }); break; }
        S.notes[PL.key].splice(+v, 1); lset('notes', S.notes); haptic(); render(); break;
      case 'qa-send': var qi = $('#qa-in');
        if (qi && qi.value.trim() && user.live && PL.lid && window.PH_LLEC) { var kq2 = S.qak || 'q', qb2 = qi.value.trim(), lkq = PL.key; qi.disabled = true; PH_LLEC.thread(PL.lid, kq2, qb2).then(function (d) { S.qaLive = S.qaLive || {}; (S.qaLive[lkq] = S.qaLive[lkq] || []).unshift({ id: d.id, k: kq2, x: qb2, at: Date.now(), replies: [] }); var q3 = $('#qa-in'); if (q3) { q3.value = ''; q3.disabled = false; } haptic('ok'); say('k-green', 'send', kq2 === 'q' ? L('أُرسل سؤالك للأستاذ وسيصلك إشعار بالرد.', 'Sent to the instructor — you’ll be notified of the reply.') : L('نُشر تعليقك.', 'Comment posted.')); render(); }, function (e) { var q3 = $('#qa-in'); if (q3) q3.disabled = false; haptic('err'); say('k-red', 'warn', e && e.message === 'daily_limit' ? L('وصلت للحد اليومي للأسئلة والتعليقات.', 'You’ve reached today’s limit.') : L('تعذّر الإرسال. هل أنت مشترك في الكورس؟', 'Couldn’t send. Are you subscribed to the course?'), 3500); }); break; }
        if (qi && qi.value.trim()) { var pq = PL.key.split(':'), kq = S.qak || 'q'; PH_DISC.add({ cid: pq[0], key: pq[1], by: meId(), name: user.name, k: kq, x: qi.value.trim() }); qi.value = ''; haptic('ok'); say('k-green', 'send', kq === 'q' ? L('أُرسل سؤالك للأستاذ وسيصلك إشعار بالرد.', 'Sent to the instructor — you’ll be notified of the reply.') : L('نُشر تعليقك.', 'Comment posted.')); render(); } break;
      case 'ai-lesson': var pp = PL.key.split(':'); pause(); location.hash = '#assistant'; if (ASSIST) setTimeout(function () { ASSIST.fromLesson(pp[0], pp[1], v); }, 60); break;
      case 'to-code': haptic(); var side = $('.c-side'); if (S.route.name === 'course' && (!side || !side.offsetParent)) { S.ctab = 'join'; render(); var hc = $('.join-pane details.havecode'); if (hc) hc.open = true; } var cb = $('.buy #code-in'); if (cb) { cb.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(function () { cb.focus({ preventScroll: true }); }, 350); } break;
      case 'readall': if (window.PH_PLATFORM) PH_PLATFORM.markSeen(DB.notifications.filter(function (x) { return x.bc; }).map(function (x) { return x.bc; })); S.read = DB.notifications.map(function (x, k) { return k; }); lset(RK, S.read); if (user.live && window.PH_LNOTES) PH_LNOTES.mark(DB, user, S.read); haptic('ok'); render(); break;
      case 'readone': if (window.PH_PLATFORM && DB.notifications[+v] && DB.notifications[+v].bc) PH_PLATFORM.markSeen([DB.notifications[+v].bc]); if (S.read.indexOf(+v) < 0) { S.read.push(+v); lset(RK, S.read); if (user.live && window.PH_LNOTES) PH_LNOTES.mark(DB, user, [+v]); } haptic(); break;
      case 'redeem': redeem(v); break;
      case 'copy-id': try { navigator.clipboard.writeText(user.id); } catch (x) { /* unavailable */ } haptic('ok'); say('k-green', 'copy', L('نُسخ معرّف حسابك.', 'Account ID copied.')); break;
      case 'free': S.enroll[v] = { code: 'FREE', since: Date.now(), ends: Date.now() + course(v).access * 864e5, done: [] }; lset('enroll', S.enroll); haptic('ok'); say('k-green', 'gift', L('تم التسجيل في الكورس المجاني.', 'You’re enrolled in this free course.')); render(); break;
      case 'contact': var d = doctor(v); haptic(); say('k-sky', d.channel.type === 'telegram' ? 'tg' : 'wa', L('معاينة: في النسخة الحية يفتح هذا الزر محادثة ', 'Preview: in the live app this opens a chat with ') + '<b class="ltr">' + esc(d.channel.handle) + '</b>' + L(' مع رسالة جاهزة تتضمن اسم الكورس واسم المستخدم.', ' with a ready message including the course and your username.'), 8000); break;
      case 'play': e.preventDefault(); haptic(); say('k-gold', 'play', L('المعاينة المجانية ومشغّل الدروس يأتيان في مرحلة قادمة.', 'Free previews and the lesson player come in a later stage.')); break;
      case 'remind': var ri = S.remind.indexOf(v); if (ri >= 0) { S.remind.splice(ri, 1); say('k-sky', 'bell', L('ألغينا التذكير لهذا الدرس.', 'Reminder removed for this lesson.')); } else { S.remind.push(v); say('k-green', 'bell', L('سنذكّرك قبل بدء الدرس بـ ' + n(15) + ' دقيقة.', 'We’ll remind you 15 minutes before it starts.')); } lset('remind', S.remind); haptic(ri >= 0 ? null : 'ok'); render(); break;
      case 'grp': S.groups[v] = !S.groups[v]; lset('groups', S.groups); haptic(); render(); break;
      case 'nums': S.nums = v; rawSet('nums', v); haptic(); render(); break;
      case 'q-from': S.quiet.from = +v; lset('quiet', S.quiet); haptic(); render(); break;
      case 'q-to': S.quiet.to = +v; lset('quiet', S.quiet); haptic(); render(); break;
      case 'push': haptic(); if (!('Notification' in window)) say('k-sky', 'info', L('هذا المتصفح لا يدعم الإشعارات. ثبّت التطبيق أولاً.', 'This browser doesn’t support notifications. Install the app first.')); else Notification.requestPermission().then(function (p) { say(p === 'granted' ? 'k-green' : 'k-gold', 'bell', p === 'granted' ? L('تم تفعيل الإشعارات على هذا الجهاز.', 'Notifications are on for this device.') : L('لم يُسمح بالإشعارات. يمكنك تفعيلها من إعدادات المتصفح.', 'Notifications weren’t allowed. You can enable them in browser settings.')); }).catch(function () { say('k-gold', 'bell', L('تعذّر طلب الإذن هنا.', 'Couldn’t request permission here.')); }); break;
      case 'exam-add': var es = $('#ex-s'), ed = $('#ex-d'); if (!es.value.trim() || !ed.value) { haptic('err'); say('k-gold', 'info', L('اكتب المادة واختر التاريخ.', 'Enter the subject and pick a date.')); break; } S.exams.push({ s: es.value.trim(), d: ed.value }); lset('exams', S.exams); haptic('ok'); render(); break;
      case 'exam-del': S.exams.splice(+v, 1); lset('exams', S.exams); haptic(); render(); break;
      case 'share': haptic(); if (navigator.share) navigator.share({ title: document.title, url: location.href }).catch(function () { /* cancelled */ }); else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href).then(function () { say('k-green', 'link', L('نُسخ رابط الصفحة.', 'Link copied.'), 3500); }, function () { say('k-sky', 'link', L('انسخ الرابط من شريط العنوان لمشاركته.', 'Copy the link from the address bar to share.')); }); else say('k-sky', 'link', L('انسخ الرابط من شريط العنوان لمشاركته.', 'Copy the link from the address bar to share.')); break;
      case 'install': haptic(); if (installEvt) { installEvt.prompt(); installEvt.userChoice.then(function () { installEvt = null; render(); }); } else say('k-sky', 'info', L('افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».', 'Open the browser menu and choose “Install app” or “Add to Home screen”.')); break;
      case 'edit-save': Object.keys(S.edit).forEach(function (k) { if (S.edit[k] !== null) user[k] = S.edit[k]; }); S.edit = {}; lset('user', user); haptic('ok'); say('k-green', 'checkc', L('تم حفظ التغييرات.', 'Changes saved.')); render(); break;
      case 'edit-cancel': S.edit = {}; haptic(); render(); break;
      case 'photo-reset': user.photo = null; lset('user', user); haptic(); render(); break;
      case 'notify': case 'soon': haptic(); say('k-sky', 'info', L('هذه الميزة تُفعَّل مع النسخة الحية.', 'This turns on with the live app.')); break;
      case 'report': haptic('ok'); say('k-green', 'send', L('وصل بلاغك (معاينة). سيرد الدعم عبر الإشعارات.', 'Report received (preview). Support will reply via notifications.')); break;
      case 'logout': haptic(); if (user.live && window.PH_API) { window.PH_API.logout(); break; } try { localStorage.removeItem('ph.user'); } catch (x) { /* */ } location.href = 'auth.html'; break;
      case 'delete': haptic('err'); ['user', 'enroll', 'saved', 'read', 'prefs', 'log', 'qb', 'chat', 'recent', 'goal', 'dj'].forEach(function (k) { try { localStorage.removeItem('ph.' + k); } catch (x) { /* */ } }); location.href = 'auth.html#signup'; break;
      case 'pv': S.pv = !S.pv; haptic(); render(); break;
      case 'pv-go': switchRole(v, b.dataset.h); break;
      case 'dl-save': case 'dl-open': case 'dl-del': case 'dl-clear': if (window.PH_OFFLINE) PH_OFFLINE.click(HAPI, a, v, b); break;
      case 'f-view': (function () { var lkk = b.dataset.k, p2 = String(lkk).split(':'), c2 = course(p2[0]), cur2 = null; if (c2) c2.curr.forEach(function (u, i) { u.l.forEach(function (x, j) { if (p2[0] + ':' + i + '-' + j === lkk || i + '-' + j === p2[1]) cur2 = x; }); }); var fl = cur2 && cur2.files && cur2.files[+v]; if (fl && fl.srv && window.PH_FILEVIEW) { haptic(); PH_FILEVIEW.open(fl.srv, user.name + ' · ' + String(user.id || '').slice(0, 8)); } })(); break;
      case 'apply-teach': haptic('ok'); try { localStorage.setItem('ph.intent.' + user.id, JSON.stringify('instructor')); } catch (x) { /* */ } if (window.PH_API && PH_API.queuePref) { PH_API.queuePref('intent', 'instructor'); PH_API.flushPrefs(); } user.view = 'doctor'; user.role = 'doctor'; lset('user', user); location.hash = '#home'; setTimeout(function () { location.reload(); }, 450); break;
      case 'unnotice': S.notice = null; break;
      case 'back': haptic(); if (history.length > 1 && S.prevRoute) history.back(); else location.hash = '#home'; break;
    }
  });
  function saveRecent(q) { S.recent = [q].concat(S.recent.filter(function (x) { return x !== q; })).slice(0, 6); lset('recent', S.recent); }
  document.addEventListener('focusin', function (e) { if (e.target.id === 'q' && !S.sug) { S.sug = true; render(); } });
  document.addEventListener('focusout', function (e) { if (e.target.id === 'q') setTimeout(function () { if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.search-card')) return; if (S.sug) { S.sug = false; if (S.q.trim()) saveRecent(S.q.trim()); render(); } }, 180); });
  // text-size slider: the % fill follows the thumb; the size applies when the value changes
  function fsPaint(r) { if (r) r.style.setProperty('--fs-p', (+r.value / 4 * 100) + '%'); }
  document.addEventListener('input', function (e) {
    var fr = e.target && e.target.closest && e.target.closest('[data-fsrange]');
    if (fr) { fsPaint(fr); var nv = ['s', 'm', 'l', 'xl', 'xxl'][+fr.value] || 'm'; if (nv !== S.fs) { S.fs = nv; rawSet('fs', nv); haptic(); render('#fs-range'); fsPaint(document.getElementById('fs-range')); } return; }
  }, true);
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (HAPI.FEED && HAPI.FEED.input(t)) return;
    if (SOC && SOC.input(t)) return;
    if (EXT && EXT.input(t)) return;
    if (t.id === 'qb-code') { S.qbCode = t.value; if (S.qbErr) { S.qbErr = ''; } return; }
    if (ASSIST && (t.id === 'as-q' || t.id === 'as-search') && ASSIST.input(t)) return;
    if (ACC && ACC.input(t)) return;
    if (TG && TG.input(t)) return;
    if (t.id === 'uni-q') { S.uniQ = t.value; clearTimeout(t._q); t._q = setTimeout(function () { render('#uni-q'); }, 150); return; }
    if (S.uniSug && /^us-(name|gov|site)$/.test(t.id)) { S.uniSug[t.id.slice(3)] = t.value; return; }
    if (t.dataset.rp) { S.rp = S.rp || { reason: null, note: '' }; S.rp.note = t.value; return; }
    if (t.id === 'pl-seek') { PL.t = +t.value; if (PL.yt) ytCmd('seekTo', [PL.t, true]); if (PL.ended && PL.t < PL.dur) { PL.ended = false; render(); } plUpdate(); return; }
    if (t.id === 'pl-vol') { PL.vol = +t.value / 100; PL.muted = PL.vol === 0; if (PL.yt) ytCmd('setVolume', [+t.value]); var vb = $('[data-act=pl-mute]'); if (vb) vb.innerHTML = ic(PL.vol === 0 ? 'mute' : 'volume'); t.style.setProperty('--p', t.value + '%'); return; }
    if (t.id === 'pl-auto') { S.autoNext = t.checked; lset('autoNext', S.autoNext); haptic(); return; }
    if (t.id === 'lq-sa') { var stq = lqState(PL.key); stq.draft = stq.draft || {}; stq.draft[stq.i] = t.value; return; }
    if (t.id === 'q') { S.q = t.value; clearTimeout(t._q); t._q = setTimeout(function () { render(); }, 160); }
    else if (t.id === 'code-in' && user.live) { S.code = t.value.trim(); S.codeFor = t.dataset.for; if (S.codeErr) { S.codeErr = ''; render(); } }
    else if (t.id === 'code-in') { var c = normCode(t.value); if (t.value.length && c !== t.value) { t.value = c; } S.code = c === 'PHC-' && !t.value ? '' : c; S.codeFor = t.dataset.for; if (S.codeErr) { S.codeErr = ''; render(); } }
    if (t.id === 'code-in') { var okEl = $('#code-ok-' + (t.dataset.for || 'any')); if (okEl) okEl.hidden = !codeOk(t.dataset.for); var fl = t.closest('.fld'); if (fl) fl.classList.toggle('good', codeOk(t.dataset.for)); }
    else if (t.dataset.edit) { S.edit[t.dataset.edit] = t.value; var sb = $('.savebar'); if (sb && !sb.classList.contains('on')) render(); }
  });
  document.addEventListener('submit', function (e) { if (e.target.dataset.form === 'ai') { e.preventDefault(); var i = $('#ai-q'); var v = i.value; i.value = ''; aiSend(v); setTimeout(function () { var j = $('#ai-q'); if (j) j.focus(); }, 50); } });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (SOC && SOC.change(t)) return;
    if (EXT && EXT.change(t)) return;
    if (ACC && ACC.change(t)) return;
    if (t.dataset.receipt && t.files && t.files[0]) { var rid = t.dataset.receipt, fr = new FileReader(); fr.onload = function () { var im = new Image(); im.onload = function () { var cv = document.createElement('canvas'), sc = Math.min(1, 480 / im.width); cv.width = im.width * sc; cv.height = im.height * sc; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); S.req[rid].receipt = cv.toDataURL('image/jpeg', 0.7); S.req[rid].status = 'paid'; lset('req', S.req); if (S.req[rid].rid && window.PH_INBOX) PH_INBOX.updSub(S.req[rid].rid, { status: 'paid', receipt: S.req[rid].receipt }, 'paid'); haptic('ok'); say('k-green', 'checkc', L('رُفع الوصل وأُرسل للأستاذ.', 'Receipt uploaded and sent to the instructor.')); render(); }; im.src = fr.result; }; fr.readAsDataURL(t.files[0]); return; }
    if (t.hasAttribute('data-quiet')) { S.quiet.on = t.checked; lset('quiet', S.quiet); haptic(); render(); return; }
    if (t.dataset.pref) { S.prefs[t.dataset.pref] = t.checked; lset('prefs', S.prefs); haptic(); }
    if ((t.id === 'photo-in' || t.hasAttribute('data-photo')) && t.files && t.files[0]) {
      var f = t.files[0]; t.value = '';
      var bad = function (heic) { haptic('err'); say('k-red', 'warn', heic ? L('صور HEIC من الآيفون غير مدعومة في المتصفح. من الكاميرا: الإعدادات ← الكاميرا ← التنسيقات ← «الأكثر توافقاً»، أو اختر لقطة شاشة.', 'iPhone HEIC photos can’t be read by the browser. Use Settings → Camera → Formats → “Most Compatible”, or pick a screenshot.') : L('تعذّرت قراءة الصورة. اختر صورة JPG أو PNG أو WebP.', 'Couldn’t read that image. Choose a JPG, PNG or WebP.')); };
      if (f.size > 25 * 1024 * 1024) { haptic('err'); say('k-red', 'warn', L('الصورة كبيرة جداً (أكثر من ٢٥ ميغابايت).', 'That image is too large (over 25 MB).')); return; }
      var heic = /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '');
      if (f.type && !/^image\//.test(f.type)) { bad(false); return; }
      S.photoBusy = true; render();
      var draw = function (src, w, h) {   // centre square crop → 256×256 JPEG (about 15–30 KB), saved to the account
        var cv = document.createElement('canvas'), sz = 256, m = Math.min(w, h); cv.width = cv.height = sz;
        var cx = cv.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, sz, sz); cx.imageSmoothingQuality = 'high';
        cx.drawImage(src, (w - m) / 2, (h - m) / 2, m, m, 0, 0, sz, sz);
        var q = 0.86, out = cv.toDataURL('image/jpeg', q); while (out.length > 55000 && q > 0.5) { q -= 0.08; out = cv.toDataURL('image/jpeg', q); }
        S.photoBusy = false; user.photo = out; lset('user', user); haptic('ok'); say('k-green', 'checkc', L('تم تحديث صورتك على حسابك.', 'Your photo was updated on your account.')); render();
      };
      var viaReader = function () {   // data: URLs are allowed by the page's security policy (blob: is not)
        var fr = new FileReader();
        fr.onerror = function () { S.photoBusy = false; render(); bad(heic); };
        fr.onload = function () { var im = new Image(); im.onload = function () { draw(im, im.naturalWidth, im.naturalHeight); }; im.onerror = function () { S.photoBusy = false; render(); bad(heic); }; im.src = fr.result; };
        fr.readAsDataURL(f);
      };
      if (window.createImageBitmap) createImageBitmap(f, { imageOrientation: 'from-image' }).then(function (bm) { draw(bm, bm.width, bm.height); if (bm.close) bm.close(); }, viaReader); else viaReader();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (EXT && EXT.keydown(e)) return;
    if (ASSIST && ASSIST.keydown(e)) return;
    if (e.key === 'Escape') { if (S.drawer) { S.drawer = false; render('.menu-btn'); } else if (S.open) { S.open = null; render(); } }
    if (e.key === 'Enter' && e.target.id === 'note-in') { e.preventDefault(); $('[data-act=note-add]').click(); }
    if (e.key === 'Enter' && e.target.id === 'qa-in') { e.preventDefault(); $('[data-act=qa-send]').click(); }
    if (S.route.name === 'lesson' && PL.dur && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var kk = e.key.toLowerCase(), done1 = true;
      if (kk === ' ' || kk === 'k') { if (e.target.tagName === 'BUTTON' && kk === ' ') done1 = false; else plToggle(); }
      else if (kk === 'arrowleft' || kk === 'j') seekBy(-10);
      else if (kk === 'arrowright' || kk === 'l') seekBy(10);
      else if (kk === 'm') { PL.muted = !PL.muted; if (PL.yt) ytCmd(PL.muted ? 'mute' : 'unMute'); render(); }
      else if (kk === 'f') { var bx = $('#player'); try { if (document.fullscreenElement) document.exitFullscreen(); else if (bx && bx.requestFullscreen) bx.requestFullscreen().catch(function () { /* blocked */ }); } catch (x) { /* blocked */ } }
      else if (kk === 'i') { PL.mini = !PL.mini; render(); }
      else if (e.key === '>' || e.key === '<') { var si = SPEEDS.indexOf(PL.speed) + (e.key === '>' ? 1 : -1); if (si >= 0 && si < SPEEDS.length) { PL.speed = SPEEDS[si]; if (PL.yt) ytCmd('setPlaybackRate', [PL.speed]); say('k-sky', 'bolt', L('السرعة: ', 'Speed: ') + '<bdi dir="ltr">' + PL.speed + '×</bdi>', 1500); render(); } }
      else done1 = false;
      if (done1) e.preventDefault();
    }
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
      if (away !== S.dockAway) { S.dockAway = away; if (dk && ['course', 'doctor', 'practice', 'exam', 'lesson', 'scourse', 'assistant'].indexOf(S.route.name) < 0) dk.classList.toggle('away', away); }
      lastY = y;
    });
  }, { passive: true });

  /* touch gestures: edge swipe opens the menu, swipe closes it, pull down to refresh */
  var tg0 = null, ptr = $('#ptr');
  document.addEventListener('touchstart', function (e) {
    var x = e.touches[0].clientX, y = e.touches[0].clientY, nr = e.target.closest('.nrow');
    if (nr) { tg0 = { x: x, y: y, nrow: nr }; return; }
    tg0 = { x: x, y: y, edge: innerWidth < 980 && (S.drawer || x > innerWidth - 24), pull: window.scrollY <= 0 && !S.drawer && ['home', 'notifications', 'progress', 'explore', 'my'].indexOf(S.route.name) >= 0 && !e.target.closest('.hscroll, input, textarea'), dy: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (tg0 && tg0.nrow) { var mdx = e.touches[0].clientX - tg0.x; if (Math.abs(mdx) > 10) tg0.nrow.style.transform = 'translateX(' + Math.max(-120, Math.min(120, mdx)) + 'px)'; return; }
    if (!tg0 || !tg0.pull) return;
    var dy = e.touches[0].clientY - tg0.y, dx = Math.abs(e.touches[0].clientX - tg0.x);
    if (dy <= 0 || dx > dy) { tg0.dy = 0; ptr.className = 'ptr'; return; }
    tg0.dy = dy; var p = Math.min(1, dy / 110);
    ptr.className = 'ptr show' + (p >= 1 ? ' ready' : ''); ptr.style.transform = 'translate(-50%,' + Math.min(90, dy * 0.6) + 'px) rotate(' + Math.round(p * 270) + 'deg)';
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!tg0) return; var s0 = tg0; tg0 = null;
    if (s0.nrow) { var ndx = e.changedTouches[0].clientX - s0.x; if (Math.abs(ndx) > 70 && Math.abs(ndx) > Math.abs(e.changedTouches[0].clientY - s0.y) * 1.5) { var ix = +s0.nrow.dataset.v; s0.nrow.classList.add('swiped'); if (S.read.indexOf(ix) < 0) { S.read.push(ix); lset(RK, S.read); } haptic('ok'); setTimeout(render, 260); } else s0.nrow.style.transform = ''; return; }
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
  /* Batch 2 — Android back button: an open menu, list or player panel closes first, then the page goes back.
     Opening one adds a history step; closing it from the screen removes that step again. */
  var ovPushed = false, ovBusy = false;
  function ovOpen() { return !!(S.drawer || S.open || S.pv || S.plMenu); }
  function ovSync() {
    if (ovBusy) return;
    var st = history.state, mine = !!(st && st.phOv);
    if (ovOpen() && !mine) { try { history.pushState({ phOv: 1 }, ''); ovPushed = true; } catch (x) { /* */ } }
    else if (!ovOpen() && mine) {
      if (ovPushed) { ovPushed = false; ovBusy = true; history.back(); setTimeout(function () { ovBusy = false; }, 350); }
      else try { history.replaceState(null, ''); } catch (x) { /* */ }
    }
  }
  var render0 = render; render = function (f) { render0(f); ovSync(); };
  window.addEventListener('popstate', function (e) {
    if (ovBusy) return;
    if (ovOpen() && !(e.state && e.state.phOv)) { ovPushed = false; S.drawer = false; S.open = null; S.pv = false; S.plMenu = null; ovBusy = true; render(); ovBusy = false; }
  });
  window.addEventListener('hashchange', function () { ovPushed = false; }, true);
  window.addEventListener('hashchange', go);
  if (LENG) LENG.start();
  /* skip link: move focus to the content instead of changing the route */
  var skipA = $('.skip'); if (skipA) skipA.addEventListener('click', function (e) { e.preventDefault(); var v = $('#view'); if (v) { if (!v.hasAttribute('tabindex')) v.setAttribute('tabindex', '-1'); v.focus(); } });
  if (!location.hash) history.replaceState(null, '', '#home');
  go();
  /* keep live badges and countdowns fresh without disturbing typing or open menus */
  setInterval(function () { var ae = document.activeElement; if (S.route.name === 'home' && !document.hidden && !S.open && !(ae && /INPUT|TEXTAREA/.test(ae.tagName))) render(); }, 60000);
  /* once a day: warn about subscriptions ending within a week */
  (function () { var soon = Object.keys(S.enroll).filter(function (i) { return course(i) && isEnrolled(i) && daysLeft(i) <= 7; }); if (!soon.length || user.role !== 'student' || lget('expWarn', '') === today()) return; lset('expWarn', today()); setTimeout(function () { var c0 = course(soon[0]); say('k-gold', 'clock', '<b>' + L('اشتراك ينتهي قريباً', 'Subscription ending soon') + '</b> ' + esc(tx(c0.t)) + ' — ' + L('متبقٍ ' + n(daysLeft(soon[0])) + ' أيام. جدّده مع الأستاذ.', daysLeft(soon[0]) + ' days left. Renew with the instructor.'), 8000); }, welcome ? 1500 : 600); })();
  var onbShown = ONB ? ONB.mount() : false;   // new account: choose student or instructor first
  if (welcome && !onbShown) setTimeout(function () { if (window.PH_TOAST) PH_TOAST.say('k-green', 'sparkle', '<b>' + L('حسابك جاهز يا ' + esc(firstName()) + ' 🎉', 'You’re all set, ' + esc(firstName()) + ' 🎉') + '</b> ' + L('أكمل ملفك بثلاث خطوات سريعة.', 'Finish your profile in three quick steps.'), 6500, L('مرحباً بك', 'Welcome')); }, 350);
};
/* Live mode (Stage 4.1) checks the server session before starting; the preview starts at once. */
(function () {   // the splash screen waits for the first real render
  function go() { window.PH_BOOT(); try { document.dispatchEvent(new CustomEvent('ph:ready')); } catch (e) { /* old browsers */ } }
  if (window.PH_API) window.PH_API.ready(go); else go();
})();

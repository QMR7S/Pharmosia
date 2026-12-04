/* Pharmosia — quick search (Phase 4 · Batch 2).
   One search box from the top bar (or "/" and Ctrl/⌘+K on a keyboard) that finds pages, courses, instructors and
   settings at once. Results open with a tap or Enter; ↑/↓ move between them; Escape or the back button closes it.
   Pages come from the side menu the person actually has, so a student never sees owner tools here. */
'use strict';
window.PH_QS = function (H) {
  var L = H.L, tx = H.tx, esc = H.esc, ic = window.ic, el = null, q = '', sel = 0, items = [], pushed = false;
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')            // harakat and tatweel
      .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }
  var SETTINGS = [
    ['look', 'sun', ['اللغة والثيم والخط', 'Language, theme & font'], 'لغة ثيم مظهر داكن فاتح نيلي رملي خط حجم language theme dark light font size'],
    ['notif', 'bell', ['الإشعارات', 'Notifications'], 'اشعارات تنبيهات هدوء notifications quiet'],
    ['priv', 'shield', ['الخصوصية', 'Privacy'], 'خصوصيه اسمي تقدمي privacy'],
    ['sec', 'lock', ['الأمان والأجهزة', 'Security & devices'], 'امان اجهزه تسجيل خروج security devices sign out'],
    ['learn', 'play', ['التعلّم والتشغيل', 'Learning & playback'], 'سرعه جوده هدف يومي فيديو speed quality goal'],
    ['ai', 'sparkle', ['إعدادات المساعد', 'Assistant settings'], 'مساعد صوت ذكاء assistant voice ai'],
    ['a11y', 'eye', ['سهولة الاستخدام', 'Accessibility'], 'سهوله حركه تباين اهتزاز accessibility motion contrast'],
    ['data', 'download', ['بياناتي وحذف الحساب', 'My data & account deletion'], 'بيانات نسخه حذف حساب data export delete']
  ];
  function collect() {
    var out = [], seen = {};
    Array.prototype.forEach.call(document.querySelectorAll('#side a[href^="#"]'), function (a) {
      var h = a.getAttribute('href'), t = (a.textContent || '').trim();
      if (!t || seen[h]) return; seen[h] = 1;
      out.push({ g: 'p', href: h, t: t, s: '', icon: 'arrow', k: norm(t) });
    });
    (H.DB.courses || []).forEach(function (c) {
      var t = tx(c.t), d = H.DB.doctors && H.DB.doctors.find(function (x) { return x.id === c.doc; });
      out.push({ g: 'c', href: '#course-' + c.id, t: t, s: (d ? tx(d.name) : '') + (c.academy ? ' · ' + c.academy : ''), icon: 'book', k: norm(t + ' ' + tx(c.desc) + ' ' + (d ? tx(d.name) : '') + ' ' + (c.academy || '') + ' ' + tx(c.discName || '')) });
    });
    (H.DB.doctors || []).forEach(function (d) {
      out.push({ g: 'd', href: '#doctor-' + d.id, t: tx(d.name), s: tx(d.title) || '', icon: 'teacher', k: norm(tx(d.name) + ' ' + tx(d.title) + ' ' + tx(d.deg || '')) });
    });
    SETTINGS.forEach(function (x) { out.push({ g: 's', href: '#settings', key: x[0], t: tx(x[2]), s: L('الإعدادات', 'Settings'), icon: x[1], k: norm(tx(x[2]) + ' ' + x[3]) }); });
    return out;
  }
  var GROUPS = { p: ['الصفحات', 'Pages'], c: ['الكورسات', 'Courses'], d: ['الأساتذة', 'Instructors'], s: ['الإعدادات', 'Settings'] };
  function find() {
    var all = collect(), w = norm(q).trim().split(/\s+/).filter(Boolean);
    if (!w.length) return all.filter(function (x) { return x.g === 'p'; }).slice(0, 8);
    return all.filter(function (x) { return w.every(function (p) { return x.k.indexOf(p) >= 0; }); })
      .sort(function (a, b) { var ia = a.k.indexOf(w[0]), ib = b.k.indexOf(w[0]); return (ia === 0 ? 0 : 1) - (ib === 0 ? 0 : 1) || 'pcds'.indexOf(a.g) - 'pcds'.indexOf(b.g); })
      .slice(0, 30);
  }
  function mark(t) {
    var w = q.trim(); if (!w) return esc(t);
    var i = norm(t).indexOf(norm(w).split(/\s+/)[0]); if (i < 0) return esc(t);
    var n = norm(w).split(/\s+/)[0].length;
    return esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + n)) + '</mark>' + esc(t.slice(i + n));
  }
  function list() {
    items = find(); if (sel >= items.length) sel = Math.max(0, items.length - 1);
    if (!items.length) return '<div class="qs-empty">' + ic('search', 'l') + '<b>' + L('لا نتائج لـ «' + esc(q) + '»', 'Nothing for “' + esc(q) + '”') + '</b><span class="small muted">' + L('جرّب اسم الكورس أو الأستاذ أو كلمة مثل «الخط».', 'Try a course or instructor name, or a word like “font”.') + '</span></div>';
    var last = '', html = '';
    items.forEach(function (x, i) {
      if (x.g !== last) { html += '<div class="qs-g">' + tx(GROUPS[x.g]) + (q ? '' : ' · ' + L('اقتراحات', 'suggestions')) + '</div>'; last = x.g; }
      html += '<button type="button" class="qs-i' + (i === sel ? ' on' : '') + '" data-qs="go" data-i="' + i + '" role="option" aria-selected="' + (i === sel) + '" id="qs-o' + i + '"><span class="qs-ic">' + ic(x.icon) + '</span><span class="t"><b>' + mark(x.t) + '</b>' + (x.s ? '<span>' + esc(x.s) + '</span>' : '') + '</span>' + ic('arrow', 'dir s') + '</button>';
    });
    return html;
  }
  function paint() {
    if (!el) return;
    var r = el.querySelector('.qs-r'); if (r) r.innerHTML = list();
    var i = el.querySelector('#qs-in'); if (i) i.setAttribute('aria-activedescendant', items.length ? 'qs-o' + sel : '');
  }
  function go(x) {
    if (!x) return;
    var back = pushed; pushed = false; close(true);
    if (back && history.state && history.state.qs) { history.back(); setTimeout(function () { nav(x); }, 90); } else nav(x);
  }
  function nav(x) {
    if (x.g === 's' && x.key && H.S.fold) { H.S.fold[x.key] = false; H.lset('fold', H.S.fold); }
    if (location.hash === x.href) H.render(); else location.hash = x.href;
    if (x.key) setTimeout(function () { var t = document.querySelector('[data-key="' + x.key + '"]'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 260);
  }
  function open() {
    if (el) return;
    q = ''; sel = 0;
    el = document.createElement('div'); el.className = 'qs'; el.dir = H.S.lang === 'ar' ? 'rtl' : 'ltr';
    el.innerHTML = '<div class="qs-scrim" data-qs="close"></div><div class="qs-box glass" role="dialog" aria-modal="true" aria-label="' + L('بحث سريع', 'Quick search') + '">' +
      '<div class="qs-top"><div class="fld qs-f">' + ic('search') + '<input id="qs-in" type="search" dir="auto" autocomplete="off" enterkeyhint="go" role="combobox" aria-expanded="true" aria-controls="qs-r" placeholder="' + L('ابحث عن كورس، أستاذ، صفحة أو إعداد…', 'Search courses, instructors, pages, settings…') + '"></div>' +
      '<button type="button" class="ibtn" data-qs="close" aria-label="' + L('إغلاق', 'Close') + '">' + ic('x') + '</button></div>' +
      '<div class="qs-r scroll" id="qs-r" role="listbox"></div><div class="qs-foot xs muted hide-s">↑ ↓ ' + L('للتنقل', 'to move') + ' · Enter ' + L('للفتح', 'to open') + ' · Esc ' + L('للإغلاق', 'to close') + '</div></div>';
    document.body.appendChild(el);
    document.documentElement.classList.add('qs-open');
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-qs]'); if (!b) return;
      if (b.dataset.qs === 'close') close();
      if (b.dataset.qs === 'go') { H.haptic(); go(items[+b.dataset.i]); }
    });
    var inp = el.querySelector('#qs-in');
    inp.addEventListener('input', function () { q = inp.value; sel = 0; paint(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); paint(); scrollSel(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); paint(); scrollSel(); }
      else if (e.key === 'Enter') { e.preventDefault(); go(items[sel]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    paint();
    // the phone's back button closes the search first
    try { history.pushState({ qs: 1 }, ''); pushed = true; } catch (x) { pushed = false; }
    setTimeout(function () { inp.focus(); }, 30);
  }
  function scrollSel() { var o = el && el.querySelector('#qs-o' + sel); if (o) o.scrollIntoView({ block: 'nearest' }); }
  function close(navigating) {
    if (!el) return;
    el.remove(); el = null; document.documentElement.classList.remove('qs-open');
    if (pushed) { pushed = false; if (!navigating && history.state && history.state.qs) history.back(); }
  }
  window.addEventListener('popstate', function () { if (el) { pushed = false; close(true); } });
  document.addEventListener('keydown', function (e) {
    if (el) return;
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); open(); }
    else if (e.key === '/' && !typing && !document.querySelector('.onb')) { e.preventDefault(); open(); }
  });
  return { open: open, close: close, isOpen: function () { return !!el; } };
};

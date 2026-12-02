/* Pharmosia — shared toasts (sign-up and the app).
   Glass card with a glowing edge bar in the alert colour, a small kind tag,
   a timer line that pauses on hover, close button and swipe-to-dismiss.
   Toasts stack at the top (max 3) and never block the page. CSP-safe: no
   inline styles; only CSSOM custom properties are set. */
'use strict';
window.PH_TOAST = (function () {
  var KIND = {
    'k-red': ['err', ['خطأ', 'Error']], 'k-rose': ['err', ['تنبيه مهم', 'Important']], 'k-green': ['ok', ['تم', 'Done']],
    'k-gold': ['warn', ['تنبيه', 'Heads up']], 'k-sky': ['info', ['معلومة', 'Info']], 'k-indigo': ['info', ['معلومة', 'Info']],
    'k-mint': ['ok', ['تم', 'Done']], 'k-violet': ['info', ['جديد', 'New']]
  };
  function lang() { return document.documentElement.lang === 'en' ? 1 : 0; }
  function box() {
    var t = document.getElementById('toasts');
    if (!t) { t = document.createElement('div'); t.id = 'toasts'; t.className = 'toasts fixed'; t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    return t;
  }
  function dismiss(el) {
    if (!el || el.classList.contains('out')) return;
    clearTimeout(el._t); el.classList.add('out');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
  }
  function key(html) { return String(html).replace(/<[^>]+>/g, '').slice(0, 60); }
  function say(k, icon, html, ms, tag) {
    var b = box(), m = KIND[k] || KIND['k-sky'], life = ms === 0 ? 0 : (ms || (m[0] === 'err' ? 7000 : 5200)), kk = key(html);
    Array.prototype.forEach.call(b.children, function (c) { if (c._key === kk) dismiss(c); });
    var el = document.createElement('div');
    el._key = kk;
    el.className = 'tst ' + k + ' t-' + m[0];
    el.setAttribute('role', m[0] === 'err' ? 'alert' : 'status');
    var ic = window.ic || function () { return ''; };
    el.innerHTML = '<span class="tst-ic">' + ic(icon || 'info') + '</span><div class="tst-t"><span class="tst-k">' + (tag || m[1][lang()]) + '</span><div class="tst-m">' + html + '</div></div>' +
      '<button type="button" class="tst-x" aria-label="' + (lang() ? 'Dismiss' : 'إخفاء') + '">' + ic('x', 's') + '</button>' + (life ? '<span class="tst-line" aria-hidden="true"></span>' : '');
    el.querySelector('.tst-x').addEventListener('click', function (e) { e.stopPropagation(); dismiss(el); });
    if (life) el.style.setProperty('--life', life + 'ms');
    b.appendChild(el);
    var live = Array.prototype.filter.call(b.children, function (c) { return !c.classList.contains('out'); });
    for (var k = 0; k < live.length - 3; k++) dismiss(live[k]);
    function arm(left) { el._end = Date.now() + left; el._t = setTimeout(function () { dismiss(el); }, left); }
    if (life) {
      arm(life);
      el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && el._t) { clearTimeout(el._t); el._left = Math.max(800, el._end - Date.now()); el.classList.add('hold'); } });
      el.addEventListener('pointerleave', function () { if (el.classList.contains('hold')) { el.classList.remove('hold'); arm(el._left); } });
    }
    var x0 = null;
    el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; el.classList.add('drag'); }, { passive: true });
    el.addEventListener('touchmove', function (e) { if (x0 !== null) el.style.setProperty('--dx', (e.touches[0].clientX - x0) + 'px'); }, { passive: true });
    el.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; el.classList.remove('drag'); if (Math.abs(dx) > 70) { el.classList.add(dx > 0 ? 'fly-r' : 'fly-l'); dismiss(el); } else el.style.setProperty('--dx', '0px'); });
    return el;
  }
  return { say: say, dismiss: dismiss, clear: function () { var b = document.getElementById('toasts'); if (b) Array.prototype.forEach.call(b.children, dismiss); } };
})();

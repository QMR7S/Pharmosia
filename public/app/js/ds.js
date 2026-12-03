/* Pharmosia Design System v2 — small runtime (step 1).
   The strict CSP forbids style="" attributes, so numeric values are written as data attributes
   and applied here through the CSSOM (allowed): data-p (ring %), data-w (bar %).
   Also: inline menus (open under their trigger, close on outside tap / Escape), pressed toggles,
   and an icon helper that outputs the .ds-ic class. */
'use strict';
(function () {
  function clamp(v) { v = +v; return isFinite(v) ? Math.max(0, Math.min(100, v)) : 0; }
  var DS = {
    ic: function (name, cls) {
      var p = (window.ICONS && (window.ICONS[name] || window.ICONS.info)) || '';
      return '<svg class="ds-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + p + '</svg>';
    },
    apply: function (root) {
      root = root || document;
      root.querySelectorAll('[data-p]').forEach(function (el) { el.style.setProperty('--p', clamp(el.getAttribute('data-p'))); });
      root.querySelectorAll('[data-w]').forEach(function (el) { el.style.width = clamp(el.getAttribute('data-w')) + '%'; });
    },
    openMenu: null,
    toggleMenu: function (btn) {
      var menu = document.getElementById(btn.getAttribute('aria-controls'));
      if (!menu) return;
      var open = btn.getAttribute('aria-expanded') !== 'true';
      DS.closeMenus();
      if (open) { btn.setAttribute('aria-expanded', 'true'); menu.hidden = false; DS.openMenu = btn; var f = menu.querySelector('button,a'); if (f) f.focus({ preventScroll: true }); }
    },
    closeMenus: function () {
      document.querySelectorAll('[aria-haspopup=menu][aria-expanded=true]').forEach(function (b) {
        b.setAttribute('aria-expanded', 'false'); var m = document.getElementById(b.getAttribute('aria-controls')); if (m) m.hidden = true;
      });
      DS.openMenu = null;
    },
    haptic: function (kind) { try { if (navigator.vibrate) navigator.vibrate(kind === 'err' ? [30, 40, 30] : kind === 'ok' ? 18 : 8); } catch (e) { /* unsupported */ } }
  };
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[aria-haspopup=menu]') : null;
    if (t) { DS.toggleMenu(t); return; }
    if (DS.openMenu && !e.target.closest('.ds-menu')) DS.closeMenus();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && DS.openMenu) { var b = DS.openMenu; DS.closeMenus(); b.focus(); }
  });
  window.PH_DS = DS;
})();

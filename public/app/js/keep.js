/* Pharmosia — keep what people type. Any text field in the app that has an id is remembered on this device while it is
   being filled (per page), and put back if the person leaves and comes back — closing the app, opening another page,
   signing in with Google, a lost connection. A field is forgotten once the app itself empties it (sent / saved) or the
   person clears it, and anything older than 7 days is dropped.
   Never kept: passwords, keys and codes, files, hidden fields, or anything inside [data-nokeep]. */
'use strict';
(function () {
  var K = 'ph.keep', DAY = 86400000, MAX = 60;
  var SKIP = /(^|-)(key|pass|pw|otp|code|secret|token|totp)(-|$)/i;
  function load() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function save(m) {
    var ks = Object.keys(m); if (ks.length > MAX) ks.sort(function (a, b) { return m[a].t - m[b].t; }).slice(0, ks.length - MAX).forEach(function (k) { delete m[k]; });
    try { localStorage.setItem(K, JSON.stringify(m)); } catch (e) { /* storage full or private mode */ }
  }
  function page() { return (location.pathname.split('/').pop() || 'index') + (location.hash || '#home'); }
  function ok(el) {
    if (!el || !el.id || el.disabled || el.readOnly || el.closest('[data-nokeep]')) return false;
    if (el.tagName === 'TEXTAREA') return !SKIP.test(el.id);
    if (el.tagName !== 'INPUT') return false;
    var t = (el.type || 'text').toLowerCase();
    if (['text', 'email', 'tel', 'url', 'number'].indexOf(t) < 0) return false;
    if (el.autocomplete === 'one-time-code' || SKIP.test(el.id) || SKIP.test(el.name || '')) return false;
    return true;
  }
  function key(el) { return page() + '|' + el.id; }
  var m = load(), now = Date.now(), dirty = false;
  Object.keys(m).forEach(function (k) { if (!m[k] || now - m[k].t > 7 * DAY) { delete m[k]; dirty = true; } });
  if (dirty) save(m);

  document.addEventListener('input', function (e) {
    var el = e.target; if (!ok(el) || el._keepSet) return;
    var k = key(el), v = el.value;
    if (v && v.length <= 8000) m[k] = { v: v, t: Date.now() }; else delete m[k];
    el._seen = true; save(m);
  }, true);

  // a send / save / submit just happened: a field that reappears empty right after is not refilled with the old text
  var acted = 0, ACT = /(send|save|submit|post|publish|reply|apply|ask|create|add|issue|confirm|done|next|finish)/i;
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-act],button[type=submit]'); if (b && (b.type === 'submit' || ACT.test(b.dataset.act || ''))) acted = Date.now(); }, true);
  document.addEventListener('submit', function () { acted = Date.now(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && e.target && (e.target.tagName === 'INPUT' || e.target.getAttribute('enterkeyhint') === 'send')) acted = Date.now(); }, true);
  // after each change of the screen: put saved text back into new, empty fields; forget fields the app emptied itself
  var queued = false;
  function pass() {
    queued = false; var changed = false;
    document.querySelectorAll('input[id],textarea[id]').forEach(function (el) {
      if (!ok(el)) return;
      var k = key(el), s = m[k];
      if (el._seen) { if (!el.value && s) { delete m[k]; changed = true; } return; }   // sent or saved → forget
      el._seen = true;
      if (s && !el.value && Date.now() - acted < 2000) { delete m[k]; changed = true; return; }
      if (s && !el.value) {
        el._keepSet = true; el.value = s.v; el._keepSet = false;
        try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (x) { /* old browsers */ }
        el.classList.add('kept');
      }
    });
    if (changed) save(m);
  }
  function soon() { if (!queued) { queued = true; requestAnimationFrame(pass); } }
  function start() { new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); soon(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('hashchange', soon);
  window.PH_KEEP = { forget: function (id) { delete m[page() + '|' + id]; save(m); } };
})();

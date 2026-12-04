/* Runs before the first paint (tiny, not deferred): picks the opening length before any animation starts,
   so the choreography never changes speed mid-way. Full opening at most once every 20 hours, a short one otherwise. */
(function () {
  try {
    var K = 'ph.splashAt', now = Date.now(), last = +localStorage.getItem(K) || 0;
    if (now - last < 20 * 3600 * 1000) document.documentElement.classList.add('sp-quick');
    else localStorage.setItem(K, String(now));
  } catch (e) { /* private mode: full opening */ }
})();
/* design style (advanced glass / simple solid) before the first paint, so nothing flashes */
(function () { try { if (localStorage.getItem('ph.style') === 'simple') document.documentElement.dataset.style = 'simple'; } catch (e) { /* */ } })();

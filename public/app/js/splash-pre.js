/* Runs before the first paint (tiny, not deferred): picks the opening length before any animation starts,
   so the choreography never changes speed mid-way. Full opening at most once every 20 hours, a short one otherwise. */
(function () {
  try {
    var K = 'ph.splashAt', now = Date.now(), last = +localStorage.getItem(K) || 0;
    if (now - last < 20 * 3600 * 1000) document.documentElement.classList.add('sp-quick');
    else localStorage.setItem(K, String(now));
  } catch (e) { /* private mode: full opening */ }
})();

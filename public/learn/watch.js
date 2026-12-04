/* Pharmosia — lesson player page opened with a short-lived ticket (#t=…) from the Android app or the Telegram
   Mini App. It runs in the phone's own browser engine, where YouTube plays without the "confirm you're not a bot"
   check that app web views get. Position is saved back to Pharmosia every 10 s and when leaving. */
'use strict';
(function () {
  var Y = 'https://www.youtube.com', T = (/(?:^|[#&])t=([A-Za-z0-9_-]{43})/.exec(location.hash) || [])[1] || '';
  try { if (T) sessionStorage.setItem('ph.wt', T); else T = sessionStorage.getItem('ph.wt') || ''; } catch (e) { /* */ }
  try { history.replaceState(null, '', location.pathname); } catch (e) { /* */ }
  var $ = function (id) { return document.getElementById(id); };
  var st = { t: 0, d: 0, saved: -1, playing: false, data: null };
  function msg(html) { $('w-player').innerHTML = '<div class="w-msg">' + html + '</div>'; }
  function api(path, body, keep) {
    return fetch(path, { method: 'POST', credentials: 'omit', keepalive: !!keep, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ t: T }, body || {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clock(s) { s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
  function cmd(f, a) { var fr = $('w-yt'); if (fr && fr.contentWindow) try { fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func: f, args: a || [] }), Y); } catch (e) { /* */ } }
  function save(keep) {
    if (!st.d || Math.abs(st.t - st.saved) < 3) return;
    st.saved = st.t; api('/api/watch/progress', { position: Math.floor(st.t), duration: Math.floor(st.d) }, keep).catch(function () { st.saved = -1; });
  }
  if (!T) { msg('<b>انتهت صلاحية رابط المشاهدة</b><span>ارجع إلى فارموسيا واضغط تشغيل مرة أخرى.</span><a href="/app/index.html#home">العودة إلى فارموسيا</a>'); return; }
  api('/api/watch/open').then(function (r) {
    if (!r.ok) {
      var e = r.data && r.data.error;
      msg(e === 'ticket_expired' ? '<b>انتهت صلاحية رابط المشاهدة</b><span>ارجع إلى فارموسيا واضغط تشغيل مرة أخرى.</span><a href="/app/index.html#home">العودة إلى فارموسيا</a>' : e === 'no_access' ? '<b>هذه المحاضرة للمشتركين</b><span>فعّل اشتراكك في الكورس من فارموسيا.</span><a href="/app/index.html#home">العودة إلى فارموسيا</a>' : '<b>تعذّر فتح المحاضرة</b><span>تحقّق من الإنترنت ثم أعد المحاولة.</span><a href="#" id="w-retry">إعادة المحاولة</a>');
      var rt = $('w-retry'); if (rt) rt.addEventListener('click', function (ev) { ev.preventDefault(); location.reload(); });
      return;
    }
    var d = st.data = r.data;
    document.title = d.lesson + ' — فارموسيا';
    $('w-course').textContent = d.course; $('w-lesson').textContent = d.lesson + ' · ' + d.instructor;
    $('w-back').href = d.app;
    var start = d.position > 5 ? Math.floor(d.position) : 0;
    var src = Y + '/embed/' + encodeURIComponent(d.youtube) + '?enablejsapi=1&playsinline=1&rel=0&modestbranding=1&autoplay=1&fs=1&iv_load_policy=3&start=' + start + '&origin=' + encodeURIComponent(location.origin) + '&widget_referrer=' + encodeURIComponent(location.origin);
    $('w-player').innerHTML = '<iframe id="w-yt" title="' + esc(d.lesson) + '" src="' + src + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><span class="w-wm" id="w-wm">' + esc(d.viewer) + '</span>';
    $('w-yt').addEventListener('load', function () { try { this.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'w-yt', channel: 'widget' }), Y); } catch (e) { /* */ } });
    $('w-yta').href = Y + '/watch?v=' + encodeURIComponent(d.youtube) + (start ? '&t=' + start + 's' : '');
    setTimeout(function () { if (!st.started) $('w-help').hidden = false; }, 12000);
    if (d.chapters && d.chapters.length) {
      $('w-ch').hidden = false;
      $('w-chl').innerHTML = d.chapters.map(function (c, i) { return '<button type="button" class="w-c" data-at="' + (+c.at || 0) + '" data-i="' + i + '"><i>' + clock(c.at) + '</i>' + esc(c.title) + '</button>'; }).join('');
      $('w-chl').addEventListener('click', function (e) { var b = e.target.closest('[data-at]'); if (!b) return; cmd('seekTo', [+b.dataset.at, true]); cmd('playVideo'); });
    }
    // the viewer's name drifts slowly over the video (screen recordings stay traceable)
    var pos = [[10, 6], [70, 8], [40, 60], [12, 78], [62, 44]], k = 0;
    setInterval(function () { var w = $('w-wm'); if (!w) return; k = (k + 1) % pos.length; w.style.setProperty('top', pos[k][0] + '%'); w.style.setProperty('inset-inline-start', pos[k][1] + '%'); }, 20000);
  }, function () { msg('<b>تعذّر الاتصال</b><span>تحقّق من الإنترنت ثم أعد المحاولة.</span>'); });
  window.addEventListener('message', function (e) {
    if (e.origin !== Y) return;
    var m; try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    if (!m || m.event !== 'infoDelivery' || !m.info) return;
    if (m.info.duration) st.d = m.info.duration;
    if (typeof m.info.currentTime === 'number') st.t = m.info.currentTime;
    if (m.info.playerState !== undefined) { st.playing = m.info.playerState === 1; if (st.playing) { st.started = true; $('w-help').hidden = true; } if (m.info.playerState === 2 || m.info.playerState === 0) save(); }
    var cs = document.querySelectorAll('.w-c'), cur = -1; cs.forEach(function (b, i) { if (st.t >= +b.dataset.at) cur = i; }); cs.forEach(function (b, i) { b.classList.toggle('on', i === cur); });
  });
  setInterval(function () { if (st.playing) save(); }, 10000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') save(true); });
  window.addEventListener('pagehide', function () { save(true); });
})();

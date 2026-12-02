/* Pharmosia — the assistant's connection to the server (I6b).
   state(): is a model connected, today's usage and limit (cached a minute).
   stream(): POST /api/assistant/chat and read the server-sent events as they arrive.
   intake(): turn a picked/pasted/dropped file into an attachment — images are resized in the browser
   (max 1600px, JPEG) before upload; text files are read as text; PDFs go as they are (up to 4 MB).
   Nothing here keeps a copy of a file: the chat stores only the name and a small thumbnail. */
'use strict';
(function () {
  var cache = null, at = 0;
  var TEXT = /\.(txt|md|markdown|csv|tsv|json|xml|html?|css|js|py|java|c|cpp|sql|tex|srt|vtt)$/i;
  var LIVE = {
    MAX_FILES: 4,
    state: function (force) {
      if (!force && cache && Date.now() - at < 60000) return Promise.resolve(cache);
      if (!window.PH_API) return Promise.resolve(null);
      return PH_API.call('/api/assistant/state').then(function (r) { if (r.ok && r.data) { cache = r.data; at = Date.now(); } return cache; });
    },
    cached: function () { return cache; },
    bump: function (used, limit) { if (cache) { if (used != null) cache.used = used; if (limit !== undefined) cache.limit = limit; } },
    /* on: { meta(obj), delta(text), done(obj), error(code) } → returns { abort() } */
    stream: function (payload, on) {
      var ctl = window.AbortController ? new AbortController() : null, ended = false;
      function end(kind, x) { if (ended) return; ended = true; if (on[kind]) on[kind](x); }
      fetch('/api/assistant/chat', { method: 'POST', mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined })
        .then(function (r) {
          var ct = r.headers.get('Content-Type') || '';
          if (ct.indexOf('text/event-stream') !== 0) return r.json().catch(function () { return {}; }).then(function (d) { end('error', { code: (d && d.error) || (r.status === 0 ? 'network' : 'http_' + r.status), status: r.status, data: d }); });
          if (!r.body || !r.body.getReader) return r.text().then(function (t) { parse(t, true); });
          var rd = r.body.getReader(), dec = new TextDecoder(), buf = '';
          function parse(chunk, last) {
            buf += chunk; var i;
            while ((i = buf.indexOf('\n\n')) >= 0 || (last && buf.trim())) {
              var block = i >= 0 ? buf.slice(0, i) : buf; buf = i >= 0 ? buf.slice(i + 2) : '';
              var ev = null, data = '';
              block.split('\n').forEach(function (ln) { if (ln.indexOf('event: ') === 0) ev = ln.slice(7); else if (ln.indexOf('data: ') === 0) data += ln.slice(6); });
              if (!data) continue; var j; try { j = JSON.parse(data); } catch (e) { continue; }
              if (ev === 'meta') { if (on.meta) on.meta(j); } else if (ev === 'done') end('done', j); else if (ev === 'error') end('error', { code: j.error || 'interrupted' }); else if (j.t && on.delta) on.delta(j.t);
              if (i < 0) break;
            }
            if (last) end('error', { code: 'interrupted' });
          }
          function pump() { return rd.read().then(function (x) { if (x.done) { parse(dec.decode(), true); return; } parse(dec.decode(x.value, { stream: true }), false); return pump(); }); }
          return pump();
        })
        .catch(function (e) { end('error', { code: e && e.name === 'AbortError' ? 'aborted' : (navigator.onLine === false ? 'offline' : 'network') }); });
      return { abort: function () { if (ctl) ctl.abort(); end('error', { code: 'aborted' }); } };
    },
    /* file → Promise<{ kind, name, mime, data|text, thumb, size }> or rejects with a reason code */
    intake: function (f) {
      var name = (f.name || 'file').slice(0, 120);
      if (/^image\/(jpeg|png|webp|gif|heic|heif)$/.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(name)) return image(f, name);
      if (f.type === 'application/pdf' || /\.pdf$/i.test(name)) {
        if (f.size > 4 * 1024 * 1024) return Promise.reject('too_big');
        return read(f, 'url').then(function (u) { return { kind: 'pdf', name: name, mime: 'application/pdf', data: String(u).split(',')[1] || '', size: f.size }; });
      }
      if (/^text\//.test(f.type) || f.type === 'application/json' || TEXT.test(name)) {
        if (f.size > 400 * 1024) return Promise.reject('too_big');
        return read(f, 'text').then(function (t) { t = String(t); if (t.length > 60000) t = t.slice(0, 60000); return { kind: 'text', name: name, text: t, size: f.size }; });
      }
      return Promise.reject('type');
    },
    payload: function (a) { return a.kind === 'text' ? { kind: 'text', name: a.name, text: a.text } : { kind: a.kind, name: a.name, mime: a.mime, data: a.data }; }
  };
  function read(f, how) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej('read'); }; if (how === 'text') fr.readAsText(f); else fr.readAsDataURL(f); }); }
  function image(f, name) {
    if (f.size > 15 * 1024 * 1024) return Promise.reject('too_big');
    return read(f, 'url').then(function (src) { return new Promise(function (res, rej) {
      var im = new Image();   // a data: URL — the app's CSP allows data: images, not blob:
      im.onload = function () {
        function draw(max, q) { var sc = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * sc)); cv.height = Math.max(1, Math.round(im.height * sc)); var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', q); }
        var big = draw(1600, 0.85); if (big.length > 2600000) big = draw(1200, 0.75);
        res({ kind: 'image', name: name.replace(/\.\w+$/, '') + '.jpg', mime: 'image/jpeg', data: big.split(',')[1], thumb: draw(160, 0.7), size: Math.round(big.length * 0.75) });
      };
      im.onerror = function () { rej('type'); };
      im.src = src;
    }); });
  }
  window.PH_ALIVE = LIVE;
})();

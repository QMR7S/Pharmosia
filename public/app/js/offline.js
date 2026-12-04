/* Pharmosia — «My downloads»: lecture files kept on this device for reading without a connection (Phase 4, batch 4).
   A saved file stays inside the app (browser storage of this account, no file in the phone's Downloads), opens in the
   same watermarked viewer, and is removed by itself when the account may no longer open it (checked whenever the app
   is online: an ended subscription, a removed file). Each account on a shared device has its own store. */
'use strict';
(function () {
  var MAX = 400 * 1048576;   // 400 MB per account on this device
  function uid() { var u = window.PH_API && PH_API.user; if (!u) try { u = JSON.parse(localStorage.getItem('ph.user') || 'null'); } catch (e) { u = null; } return u && u.id ? String(u.id) : ''; }
  function metaKey() { return 'ph.dl.' + uid(); }
  function cacheName() { return 'phx-dl-' + uid(); }
  function key(id) { return location.origin + '/__dl/' + encodeURIComponent(id); }
  function list() { try { var v = JSON.parse(localStorage.getItem(metaKey()) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function put(v) { try { localStorage.setItem(metaKey(), JSON.stringify(v)); } catch (e) { /* */ } }
  function has(id) { return list().some(function (x) { return x.id === id; }); }
  function total() { return list().reduce(function (s, x) { return s + (x.size || 0); }, 0); }
  var busy = {}, checked = 0;
  var O = window.PH_OFFLINE = {
    has: has, list: list, total: total, MAX: MAX, busy: function (id) { return !!busy[id]; },
    /* f = {id,name,mime,size}; where = {course, lesson, cid, lk} for the list */
    save: function (f, where) {
      if (!window.caches || !uid()) return Promise.reject(new Error('unsupported'));
      if (has(f.id)) return Promise.resolve(true);
      if (total() + (f.size || 0) > MAX) return Promise.reject(new Error('full'));
      busy[f.id] = true;
      return fetch('/api/lecture/file?id=' + encodeURIComponent(f.id), { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) throw new Error('http_' + r.status);
        return r.blob();
      }).then(function (b) {
        return caches.open(cacheName()).then(function (c) { return c.put(key(f.id), new Response(b, { headers: { 'Content-Type': f.mime || b.type } })); }).then(function () {
          var l = list().filter(function (x) { return x.id !== f.id; });
          l.unshift({ id: f.id, name: f.name, mime: f.mime, size: b.size, course: where && where.course || '', lesson: where && where.lesson || '', cid: where && where.cid || '', lk: where && where.lk || '', at: Date.now() });
          put(l);
          if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
          // the PDF reader itself must be on the device too
          if (!/^image\//.test(f.mime || '')) ['/app/vendor/pdfjs/pdf.min.mjs', '/app/vendor/pdfjs/pdf.worker.min.mjs'].forEach(function (u) { fetch(u).catch(function () {}); });
          return true;
        });
      }).then(function (v) { delete busy[f.id]; return v; }, function (e) { delete busy[f.id]; throw e; });
    },
    remove: function (id) {
      put(list().filter(function (x) { return x.id !== id; }));
      return window.caches ? caches.open(cacheName()).then(function (c) { return c.delete(key(id)); }) : Promise.resolve();
    },
    clear: function () { put([]); return window.caches ? caches.delete(cacheName()) : Promise.resolve(); },
    blob: function (id) {
      if (!window.caches || !has(id)) return Promise.resolve(null);
      return caches.open(cacheName()).then(function (c) { return c.match(key(id)); }).then(function (r) { return r ? r.blob() : null; }).catch(function () { return null; });
    },
    /* online: drop what this account may no longer open (at most every 10 minutes) */
    sync: function (force) {
      var l = list(); if (!l.length || navigator.onLine === false || !window.PH_API || (!force && Date.now() - checked < 600000)) return Promise.resolve(0);
      checked = Date.now();
      return PH_API.call('/api/lecture/files/check?ids=' + l.slice(0, 100).map(function (x) { return encodeURIComponent(x.id); }).join(',')).then(function (r) {
        if (!r.ok || !r.data || !Array.isArray(r.data.ok)) return 0;
        var gone = l.slice(0, 100).filter(function (x) { return r.data.ok.indexOf(x.id) < 0; });
        return Promise.all(gone.map(function (x) { return O.remove(x.id); })).then(function () { return gone.length; });
      }).catch(function () { return 0; });
    },
    size: function (b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
  };

  /* the page (#downloads) and its buttons, drawn by the student app */
  O.page = function (H) {
    var L = H.L, esc = H.esc, ic = H.ic, n = H.n, l = list(), used = total(), pct = Math.min(100, Math.round(used / MAX * 100));
    if (!O._synced) { O._synced = true; O.sync(true).then(function (k) { if (k) { H.say('k-gold', 'info', L('أُزيل ' + n(k) + ' ملف لم يعد متاحاً لحسابك.', k + ' file(s) no longer available to your account were removed.'), 4000); H.render(); } }); }
    var bar = '<section class="card glass dl-use fixed" data-key="dl-use"><div class="row"><span class="tile-ic k-mint">' + ic('download', 'l') + '</span><div class="grow"><b>' + L('محفوظ على هذا الجهاز', 'Kept on this device') + '</b><span class="xs muted d-block">' + O.size(used) + ' ' + L('من', 'of') + ' ' + O.size(MAX) + ' · ' + n(l.length) + ' ' + L('ملف', 'files') + '</span></div></div><div class="meter"><span class="dl-fill" data-w="' + pct + '"></span></div>' +
      '<p class="xs muted">' + ic('lock', 's') + ' ' + L('الملفات تبقى داخل فارموسيا وتُفتح بالعارض المحمي دون إنترنت. تُحذف تلقائياً إذا انتهى اشتراكك.', 'Files stay inside Pharmosia and open in the protected viewer without internet. They’re removed automatically if your subscription ends.') + '</p></section>';
    var rows = l.length ? '<div class="list card glass" data-key="dl-list">' + l.map(function (x) {
      return '<div class="li dl-row"><button type="button" class="dl-open grow" data-act="dl-open" data-v="' + esc(x.id) + '"><span class="ft ' + (/^image/.test(x.mime) ? 'img">' + L('صورة', 'IMG') : 'pdf">PDF') + '</span><span class="t grow"><b class="small" dir="auto">' + esc(x.name) + '</b><span class="xs muted" dir="auto">' + esc(x.course) + (x.lesson ? ' · ' + esc(x.lesson) : '') + ' · ' + O.size(x.size || 0) + '</span></span></button>' +
        '<button type="button" class="ibtn sm k-rose" data-act="dl-del" data-v="' + esc(x.id) + '" aria-label="' + L('حذف من الجهاز', 'Remove from device') + '">' + ic('trash', 's') + '</button></div>';
    }).join('') + '</div>' + '<button type="button" class="btn sm" data-act="dl-clear">' + ic('trash', 's') + L('حذف الكل من هذا الجهاز', 'Remove all from this device') + '</button>'
      : '<div class="empty glass card"><span class="ti">' + ic('download', 'xl') + '</span><h3>' + L('لا ملفات محفوظة بعد', 'Nothing saved yet') + '</h3><p class="muted small">' + L('افتح محاضرة فيها ملف PDF أو صورة، واضغط زر الحفظ بجانب الملف لتقرأه لاحقاً دون إنترنت.', 'Open a lecture with a PDF or image and tap the save button next to the file to read it later without internet.') + '</p><a class="gbtn" href="#my">' + ic('book') + L('كورساتي', 'My courses') + '</a></div>';
    setTimeout(function () { var f = document.querySelector('.dl-fill'); if (f) f.style.setProperty('width', f.dataset.w + '%'); }, 0);
    return '<div class="stack dl-page">' + bar + rows + '</div>';
  };
  /* the save button next to a lecture file */
  O.button = function (H, f, where) {
    var L = H.L, ic = H.ic, esc = H.esc;
    if (!window.caches) return '';
    var on = has(f.id), b = busy[f.id];
    return '<button type="button" class="ibtn sm lf-dl' + (on ? ' k-green' : '') + '" data-act="dl-save" data-v="' + esc(f.id) + '" data-where="' + esc(JSON.stringify(where || {})) + '" aria-pressed="' + on + '" aria-label="' + (on ? L('محفوظ للقراءة دون إنترنت — اضغط للإزالة', 'Saved for offline — tap to remove') : L('احفظه للقراءة دون إنترنت', 'Save for offline reading')) + '" title="' + (on ? L('محفوظ على الجهاز', 'Saved on device') : L('احفظ للقراءة دون إنترنت', 'Save for offline')) + '">' + ic(b ? 'refresh' : on ? 'checkc' : 'download', 's') + '</button>';
  };
  O.click = function (H, a, v, b) {
    var L = H.L, n = H.n;
    if (a === 'dl-open') { var x = list().find(function (y) { return y.id === v; }); if (x && window.PH_FILEVIEW) { H.haptic(); PH_FILEVIEW.open(x, (H.user.name || '') + ' · ' + String(H.user.id || '').slice(0, 8)); } return true; }
    if (a === 'dl-del') { O.remove(v).then(function () { H.haptic(); H.say('k-slate', 'trash', L('حُذف من الجهاز.', 'Removed from this device.'), 1800); H.render(); }); return true; }
    if (a === 'dl-clear') { O.clear().then(function () { H.haptic(); H.render(); }); return true; }
    if (a === 'dl-save') {
      if (busy[v]) return true;
      if (has(v)) { O.remove(v).then(function () { H.haptic(); H.say('k-slate', 'trash', L('أُزيل من الجهاز.', 'Removed from this device.'), 1800); H.render(); }); return true; }
      var w = {}; try { w = JSON.parse(b.dataset.where || '{}'); } catch (e) { /* */ }
      var f = w.f || {}; delete w.f;
      O.save({ id: v, name: f.name, mime: f.mime, size: f.size }, w).then(function () { H.haptic('ok'); H.say('k-green', 'download', '<b>' + L('حُفظ للقراءة دون إنترنت', 'Saved for offline reading') + '</b> ' + L('تجده في «تنزيلاتي».', 'Find it in “My downloads”.'), 2600); H.render(); },
        function (e) { H.haptic('err'); H.say('k-red', 'warn', String(e && e.message) === 'full' ? L('المساحة المخصصة امتلأت (' + O.size(MAX) + '). احذف ملفات من «تنزيلاتي».', 'Your space is full (' + O.size(MAX) + '). Remove files in “My downloads”.') : L('تعذّر الحفظ. تحقّق من الاتصال.', 'Couldn’t save. Check your connection.'), 3500); H.render(); });
      H.render(); return true;
    }
    return false;
  };
  window.addEventListener('online', function () { O.sync(); });
})();

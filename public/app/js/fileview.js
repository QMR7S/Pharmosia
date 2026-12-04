/* Pharmosia — in-app viewer for lecture files (Phase 2, batch 4).
   PDF pages are drawn with pdf.js (loaded only when a PDF is opened, from /app/vendor/pdfjs) and images are shown
   as they are; both sit under a repeating watermark with the student's name and part of the account id.
   There is no download or share button here. Back (or ✕, or Escape) closes the viewer. */
'use strict';
(function () {
  var el = null, doc = null, task = null, pushed = false;
  function L(a, e) { return document.documentElement.lang === 'en' ? e : a; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function mark(text) {
    var w = document.createElement('div'); w.className = 'fv-wm'; w.setAttribute('aria-hidden', 'true');
    var s = ''; for (var i = 0; i < 24; i++) s += '<span>' + esc(text) + '</span>'; w.innerHTML = s; return w;
  }
  function close(fromBack) {
    if (!el) return;
    if (task && task.destroy) try { task.destroy(); } catch (e) { /* */ }
    task = null; doc = null;
    el.remove(); el = null; document.documentElement.classList.remove('fv-open');
    if (pushed && !fromBack) { pushed = false; history.back(); } else pushed = false;
  }
  window.addEventListener('popstate', function () { if (el && pushed) { pushed = false; close(true); } });
  document.addEventListener('keydown', function (e) { if (el && e.key === 'Escape') close(); });
  function shell(f) {
    el = document.createElement('div'); el.className = 'fv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', f.name);
    el.innerHTML = '<div class="fv-bar"><button type="button" class="fv-x" aria-label="' + L('إغلاق', 'Close') + '"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><b class="fv-t" dir="auto">' + esc(f.name) + '</b><span class="fv-p" aria-live="polite"></span></div><div class="fv-body"><div class="fv-pages"></div><p class="fv-load"><span class="spin"></span> ' + L('جارٍ فتح الملف…', 'Opening the file…') + '</p></div>';
    el.querySelector('.fv-x').addEventListener('click', function () { close(); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.body.appendChild(el); document.documentElement.classList.add('fv-open');
    try { history.pushState({ phFv: 1 }, ''); pushed = true; } catch (e) { /* */ }
    return el;
  }
  function failed(msg) { if (!el) return; var p = el.querySelector('.fv-load'); if (p) p.innerHTML = msg || L('تعذّر فتح الملف. تحقق من الاتصال وحاول مرة أخرى.', 'Couldn’t open the file. Check your connection and try again.'); }
  function openImage(f, wm) {
    var pages = el.querySelector('.fv-pages'), box = document.createElement('div'); box.className = 'fv-page';
    var img = new Image(); img.alt = f.name; img.draggable = false;
    img.onload = function () { var p = el && el.querySelector('.fv-load'); if (p) p.remove(); };
    img.onerror = function () { failed(); };
    box.appendChild(mark(wm)); pages.appendChild(box);
    if (f.blob && window.createImageBitmap) {   // the copy on this device: drawn on a canvas (the page allows no blob: URLs)
      createImageBitmap(f.blob).then(function (bm) {
        var cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height; cv.className = 'fv-img'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', f.name);
        cv.style.setProperty('aspect-ratio', bm.width + ' / ' + bm.height); cv.getContext('2d').drawImage(bm, 0, 0); box.insertBefore(cv, box.firstChild);
        var p = el && el.querySelector('.fv-load'); if (p) p.remove();
      }).catch(function () { failed(); });
      return;
    }
    img.src = f.url; box.insertBefore(img, box.firstChild);
  }
  function openPdf(f, wm) {
    import('/app/vendor/pdfjs/pdf.min.mjs').then(function (lib) {
      if (!el) return;
      lib.GlobalWorkerOptions.workerSrc = '/app/vendor/pdfjs/pdf.worker.min.mjs';
      return (f.blob ? f.blob.arrayBuffer() : Promise.resolve(null)).then(function (data) {
      if (!el) return;
      task = lib.getDocument(data ? { data: new Uint8Array(data), isEvalSupported: false } : { url: f.url, withCredentials: true, isEvalSupported: false, disableAutoFetch: false });
      return task.promise.then(function (pdf) {
        if (!el) return; doc = pdf;
        var pages = el.querySelector('.fv-pages'), label = el.querySelector('.fv-p'), total = pdf.numPages, made = 0, shown = 0;
        var load = el.querySelector('.fv-load'); if (load) load.remove();
        label.textContent = L('عدد الصفحات: ', 'Pages: ') + total;
        var width = Math.min(pages.clientWidth || innerWidth, 900), ratio = Math.min(window.devicePixelRatio || 1, 2);
        var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
          es.forEach(function (en) { if (en.isIntersecting) { draw(+en.target.dataset.n); io.unobserve(en.target); } });
        }, { rootMargin: '600px 0px' }) : null;
        function draw(n) {
          var box = pages.querySelector('[data-n="' + n + '"]'); if (!box || box.dataset.done) return; box.dataset.done = '1';
          pdf.getPage(n).then(function (pg) {
            if (!el) return;
            var vp1 = pg.getViewport({ scale: 1 }), scale = width / vp1.width, vp = pg.getViewport({ scale: scale * ratio });
            var cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
            cv.style.setProperty('aspect-ratio', vp.width + ' / ' + vp.height);
            box.insertBefore(cv, box.firstChild);
            return pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise.then(function () { shown++; box.classList.add('ready'); });
          }).catch(function () { box.classList.add('bad'); });
        }
        for (var i = 1; i <= total; i++) {
          var box = document.createElement('div'); box.className = 'fv-page pdf'; box.dataset.n = i;
          box.appendChild(mark(wm));
          var num = document.createElement('span'); num.className = 'fv-n'; num.textContent = i + ' / ' + total; box.appendChild(num);
          pages.appendChild(box); made++;
          if (io) io.observe(box); else if (i <= 3) draw(i);
        }
        if (!io) { var more = 3; pages.addEventListener('scroll', function () { while (more < total && pages.scrollTop + pages.clientHeight * 2 > pages.scrollHeight * more / total) draw(++more); }); }
      });
      });
    }).catch(function () { failed(); });
  }
  /* f = { id, name, mime } ; who = text for the watermark */
  window.PH_FILEVIEW = {
    open: function (f, who) {
      if (el) close();
      var file = { name: f.name, mime: f.mime, url: '/api/lecture/file?id=' + encodeURIComponent(f.id) };
      shell(file);
      var go = function () { if (!el) return; if (/^image\//.test(f.mime)) openImage(file, who); else openPdf(file, who); };
      // saved in «My downloads»: open the copy on this device (works without internet)
      if (window.PH_OFFLINE && PH_OFFLINE.has(f.id)) PH_OFFLINE.blob(f.id).then(function (b) { if (b) file.blob = b; go(); });
      else if (navigator.onLine === false) failed(L('أنت دون اتصال، وهذا الملف غير محفوظ على الجهاز. احفظه من زر ⬇ بجانبه حين يعود الاتصال.', 'You’re offline and this file isn’t saved on the device. Save it with the ⬇ button next to it when you’re back online.'));
      else go();
    },
    close: close
  };
})();

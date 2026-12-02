/* Pharmosia installer — real, measured installation (v4.0)
 * 1. prepare  : reads /install-manifest.json (file list + exact byte sizes + version)
 * 2. download : streams every file, counting real bytes → %, speed, ETA
 * 3. install  : writes each response into Cache Storage + registers the service worker
 * 4. verify   : reads every cached file back and checks its byte size against the manifest
 * Then hands off to the browser's native install prompt (Android/desktop) or the iOS guide.
 */
(() => {
  'use strict';
  const P = window.Pharmosia; if (!P) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const tr = (a, e) => P.tr(a, e);
  const W = { prepare: 4, download: 70, install: 14, verify: 12 }; // weight of each stage in the overall %
  const ORDER = ['prepare', 'download', 'install', 'verify'];

  const el = {
    sheet: $('#isSheet'), back: $('#isBackdrop'), grab: $('#isGrab'), close: $('#isClose'),
    ring: $('#isRing'), pct: $('#isPct'), stage: $('#isStage'), bar: $('#isBar'), role: $('#isBarRole'),
    bytes: $('#isBytes'), speed: $('#isSpeed'), eta: $('#isEta'), file: $('#isFile'), sub: $('#isSub'),
    main: $('#isMain'), mainLabel: $('#isMainLabel'), alt: $('#isAlt'), altLabel: $('#isAltLabel'), ios: $('#isIos'),
    mini: $('#isMini'), miniRing: $('#isMiniRing'), miniPct: $('#isMiniPct'), miniTxt: $('#isMiniTxt'),
    status: $('#installStatus')
  };
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  let manifest = null, deferredPrompt = null, ctrl = null;
  const bodies = new Map(); // downloaded files survive a pause, so “resume” continues instead of restarting
  const S = {
    state: 'idle',          // idle | running | ready | installed | error | cancelled
    stage: null, stageP: {}, // per-stage 0..1
    received: 0, total: 0, doneFiles: 0, speed: 0, eta: null,
    shown: 0, target: 0      // displayed % eases toward real %, never ahead of it
  };

  const sha256 = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
  /* ---------- formatting ---------- */
  const fmtBytes = b => '\u2066' + (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} KB` : `${(b / 1048576).toFixed(2)} MB`) + '\u2069'; // LTR-isolated inside Arabic text
  const fmtTime = s => s == null || !isFinite(s) ? '—' : s < 1 ? tr('أقل من ثانية', '< 1 s') : s < 60 ? tr(`${Math.ceil(s)} ث`, `${Math.ceil(s)} s`) : tr(`${Math.ceil(s / 60)} د`, `${Math.ceil(s / 60)} min`);
  const LABEL = {
    prepare: ['تحضير الحزمة', 'Preparing'], download: ['جارٍ التنزيل', 'Downloading'], install: ['جارٍ التثبيت', 'Installing'],
    verify: ['جارٍ التحقق', 'Verifying'], ready: ['اكتمل التنزيل', 'Download complete'], installed: ['مثبّت', 'Installed'],
    error: ['تعذّر الإكمال', 'Could not finish'], cancelled: ['متوقف', 'Paused'], idle: ['جاهز', 'Ready']
  };

  /* ---------- manifest ---------- */
  async function loadManifest(fresh) {
    if (manifest && !fresh) return manifest;
    let r = null;
    try { r = await fetch(abs('/install-manifest.json'), { cache: 'no-store' }); if (!r.ok) r = null; } catch {}
    if (!r && 'caches' in window) r = await caches.match(abs('/install-manifest.json')); // offline: use the installed copy
    if (!r) throw new Error('manifest unavailable');
    const m = await r.json();
    if (manifest && manifest.hash !== m.hash) bodies.clear(); // a new release invalidates partial downloads
    manifest = m;
    $('#metaSize').textContent = fmtBytes(manifest.total);
    $('#metaVersion').textContent = manifest.version;
    $('#metaFiles').textContent = manifest.files.length;
    $('#footVersion').textContent = `v${manifest.version}`;
    return manifest;
  }
  const abs = u => new URL(u === '/' ? './' : u.replace(/^\//, ''), document.baseURI).href; // works at the site root and under any sub-path
  // Cache Storage when available; otherwise an in-memory store (sandboxed frames, some private modes) so
  // the download and integrity check still run for real and the user is told nothing was kept.
  async function openStore() {
    try { const c = await caches.open(cacheName()); c.persistent = true; return c; }
    catch { const m = new Map(); return { persistent: false, put: async (u, r) => { m.set(u, await r.arrayBuffer()); }, match: async u => m.has(u) ? new Response(m.get(u)) : undefined }; }
  }
  const cacheName = () => `pharmosia-app-${manifest.version}-${manifest.hash}`;

  /* ---------- overall progress ---------- */
  function realPercent() {
    let p = 0; for (const k of ORDER) p += W[k] * (S.stageP[k] || 0);
    return Math.min(100, p);
  }
  let raf = 0;
  let lastFrame = 0;
  function tick(now = performance.now()) {
    S.target = realPercent();
    const diff = S.target - S.shown, dt = Math.min(100, now - (lastFrame || now)); lastFrame = now;
    const tau = S.state === 'running' ? 140 : 70; // ms; frame-rate independent easing, never ahead of real progress
    S.shown = Math.abs(diff) < .05 ? S.target : S.shown + diff * (1 - Math.exp(-dt / tau));
    paint();
    if (S.shown !== S.target || S.state === 'running') raf = requestAnimationFrame(tick); else { raf = 0; lastFrame = 0; }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  function paint() {
    const v = S.shown, n = Math.floor(v);
    el.pct.textContent = `${n}%`;
    if (n !== paint.n) { paint.n = n; if (S.state === 'running') updateStatus(); } // keep page buttons/status in sync
    el.ring.style.strokeDasharray = `${(v * 10).toFixed(1)} 1000`;
    el.bar.style.transform = `scaleX(${(v / 100).toFixed(4)})`;
    el.role.setAttribute('aria-valuenow', String(n));
    el.miniRing.style.strokeDasharray = `${v.toFixed(1)} 100`;
    el.miniPct.textContent = `${n}%`;
    if (manifest) el.bytes.textContent = `${fmtBytes(S.received)} / ${fmtBytes(manifest.total)}`;
    el.speed.textContent = S.speed ? `${fmtBytes(S.speed)}/s` : '—';
    el.eta.textContent = S.state === 'running' && S.stage === 'download' ? fmtTime(S.eta) : S.state === 'running' ? '…' : '—';
    for (const k of ORDER) {
      const li = $(`#isStages [data-st="${k}"]`), p = S.stageP[k] || 0;
      $('.val', li).style.strokeDasharray = `${(p * 100).toFixed(1)} 100`;
    }
  }

  function setStage(k, s, note) {
    const li = $(`#isStages [data-st="${k}"]`);
    li.dataset.s = s;
    const pill = $('.st-pill', li);
    const txt = { active: tr('جارٍ', 'Active'), done: tr('تم', 'Done'), error: tr('خطأ', 'Error'), paused: tr('متوقف', 'Paused') }[s] || '';
    pill.textContent = txt;
    pill.className = 'pill sm st-pill ' + ({ active: 'pill-cyan', done: 'pill-mint', error: 'pill-rose', paused: 'pill-amber' }[s] || '');
    if (note !== undefined) $('.st-note', li).textContent = note;
  }

  function setState(state) {
    S.state = state;
    el.sheet.dataset.state = state === 'running' ? 'running' : state === 'ready' || state === 'installed' ? 'done' : state === 'error' ? 'error' : 'idle';
    const lbl = state === 'running' ? LABEL[S.stage] : LABEL[state];
    el.stage.textContent = tr(...lbl);
    el.miniTxt.textContent = tr(...lbl);
    updateButtons(); updateStatus(); kick();
  }

  function updateStatus() {
    const st = el.status, b = st.querySelector('b');
    let s = 'idle', t = ['جاهز للتثبيت', 'Ready to install'];
    if (standalone()) { s = 'installed'; t = ['يعمل كتطبيق مثبّت', 'Running as installed app']; }
    else if (S.state === 'running') { s = 'running'; t = [`جارٍ التثبيت ${Math.floor(S.shown)}%`, `Installing ${Math.floor(S.shown)}%`]; }
    else if (S.state === 'installed') { s = 'installed'; t = ['مثبّت على جهازك', 'Installed on your device']; }
    else if (S.state === 'ready' || S.cached) { s = 'cached'; t = ['الملفات جاهزة — أضِفه للشاشة', 'Files ready — add to home screen']; }
    else if (S.state === 'error') { s = 'error'; t = ['تعذّر التثبيت — حاول مجدداً', 'Install failed — try again']; }
    st.dataset.state = s; b.textContent = tr(...t);
    $$('[data-install-label]').forEach(x => x.textContent = S.state === 'running' ? tr(`جارٍ التثبيت ${Math.floor(S.shown)}%`, `Installing ${Math.floor(S.shown)}%`) : (S.state === 'installed' || standalone()) ? tr('مثبّت ✓', 'Installed ✓') : tr('تثبيت التطبيق', 'Install app'));
  }

  function updateButtons() {
    const st = S.state;
    el.ios.hidden = !(st === 'ready' && P.device === 'ios');
    el.main.disabled = false;
    if (st === 'running') { el.main.className = 'btn btn-amber btn-lg block'; label(el.main, 'pause', tr('إيقاف مؤقت', 'Pause')); el.altLabel.textContent = tr('تصغير والمتابعة في الخلفية', 'Minimise & keep going'); }
    else if (st === 'ready') {
      if (deferredPrompt) { el.main.className = 'btn btn-violet btn-lg block'; label(el.main, 'plussq', P.device === 'desktop' ? tr('تثبيت على الجهاز', 'Install on device') : tr('إضافة إلى الشاشة الرئيسية', 'Add to Home Screen')); }
      else if (P.device === 'ios') { el.main.className = 'btn btn-violet btn-lg block'; label(el.main, 'iosshare', tr('شارك ثم «إضافة إلى الشاشة الرئيسية»', 'Share → “Add to Home Screen”')); }
      else { el.main.className = 'btn btn-violet btn-lg block'; label(el.main, 'external', tr('فتح المنصة', 'Open the platform')); }
      el.altLabel.textContent = tr('إغلاق', 'Close');
    } else if (st === 'installed') { el.main.className = 'btn btn-mint btn-lg block'; label(el.main, 'external', tr('فتح المنصة', 'Open the platform')); el.altLabel.textContent = tr('إغلاق', 'Close'); }
    else if (st === 'error' || st === 'cancelled') { el.main.className = 'btn btn-cyan btn-lg block'; label(el.main, 'refresh', st === 'cancelled' ? tr('متابعة التثبيت', 'Resume') : tr('إعادة المحاولة', 'Try again')); el.altLabel.textContent = tr('إغلاق', 'Close'); }
    else { el.main.className = 'btn btn-cyan btn-lg block'; label(el.main, 'download', S.cached ? tr('إعادة التحقق والتثبيت', 'Re-verify & install') : tr('بدء التثبيت', 'Start install')); el.altLabel.textContent = tr('ليس الآن', 'Not now'); }
  }
  function label(btn, ico, text) { btn.innerHTML = `${P.icon(ico)}<span>${P.esc(text)}</span>`; }

  /* ---------- the installation itself ---------- */
  async function run() {
    if (S.state === 'running') return;
    ctrl = new AbortController();
    const signal = ctrl.signal;
    const resuming = S.state === 'cancelled' && bodies.size > 0;
    if (!resuming) bodies.clear();
    Object.assign(S, { stageP: {}, speed: 0, eta: null, received: 0, doneFiles: 0 });
    if (!resuming) S.shown = 0;
    ORDER.forEach(k => setStage(k, '', ''));
    S.stage = 'prepare'; setState('running'); setStage('prepare', 'active', tr('قراءة قائمة الملفات…', 'Reading file list…'));
    P.haptic(12);
    try {
      /* 1 — prepare */
      await loadManifest(true);
      S.total = manifest.total;
      for (const b of bodies.values()) { S.received += b.size; S.doneFiles++; }
      S.stageP.prepare = 1;
      setStage('prepare', 'done', tr(`${manifest.files.length} ملف · ${fmtBytes(manifest.total)}`, `${manifest.files.length} files · ${fmtBytes(manifest.total)}`));

      /* 2 — download (real bytes, 3 parallel streams) */
      S.stage = 'download'; setState('running'); setStage('download', 'active', '');
      const t0 = performance.now(), startB = S.received; let lastT = t0, lastB = S.received;
      const queue = manifest.files.filter(f => !bodies.has(f.url));
      S.stageP.download = Math.min(1, S.received / S.total);
      const worker = async () => {
        while (queue.length) {
          if (signal.aborted) throw new DOMException('aborted', 'AbortError');
          const f = queue.shift();
          el.file.textContent = f.url;
          const res = await fetch(abs(f.url), { cache: 'no-cache', signal });
          if (!res.ok) throw new Error(`${f.url} ${res.status}`);
          const reader = res.body.getReader(); const chunks = []; let got = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value); got += value.length; S.received += value.length;
            const now = performance.now();
            if (now - lastT > 180) { // EMA speed sampled from real byte deltas
              const inst = (S.received - lastB) / ((now - lastT) / 1000);
              S.speed = S.speed ? S.speed * .6 + inst * .4 : inst; lastT = now; lastB = S.received;
              S.eta = S.speed > 0 ? (S.total - S.received) / S.speed : null;
            }
            S.stageP.download = Math.min(1, S.received / S.total);
          }
          bodies.set(f.url, { blob: new Blob(chunks, { type: res.headers.get('content-type') || '' }), headers: res.headers, size: got, f });
          S.doneFiles++;
          setStage('download', 'active', tr(`${S.doneFiles} / ${manifest.files.length} ملف`, `${S.doneFiles} / ${manifest.files.length} files`));
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      const secs = (performance.now() - t0) / 1000;
      S.speed = secs > 0 ? (S.received - startB) / secs : S.speed; S.eta = 0; S.stageP.download = 1;
      setStage('download', 'done', tr(`${fmtBytes(S.received)} في ${secs.toFixed(1)} ث`, `${fmtBytes(S.received)} in ${secs.toFixed(1)} s`));

      /* 3 — install into Cache Storage + service worker */
      S.stage = 'install'; setState('running'); setStage('install', 'active', '');
      const cache = await openStore();
      let n = 0;
      for (const [url, b] of bodies) {
        if (signal.aborted) throw new DOMException('aborted', 'AbortError');
        el.file.textContent = url;
        const h = new Headers({ 'content-type': b.headers.get('content-type') || '', 'x-pharmosia-size': String(b.size) });
        await cache.put(abs(url), new Response(b.blob, { status: 200, headers: h }));
        if (url === '/') await cache.put(abs('/index.html'), new Response(b.blob, { status: 200, headers: h }));
        n++; S.stageP.install = (n / bodies.size) * .85;
        setStage('install', 'active', tr(`${n} / ${bodies.size}`, `${n} / ${bodies.size}`));
      }
      let offline = false;
      if (cache.persistent && 'serviceWorker' in navigator) {
        setStage('install', 'active', tr('تفعيل العمل دون اتصال…', 'Enabling offline mode…'));
        try {
          await navigator.serviceWorker.register('sw.js');
          await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 8000))]);
          offline = true;
        } catch {} // some embedded/private browsers refuse service workers; files are still stored
      }
      await cache.put(abs('/install-manifest.json'), new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/json' } }));
      S.stageP.install = 1;
      setStage('install', 'done', !cache.persistent ? tr('هذا المتصفح لا يسمح بالتخزين — تم التنزيل فقط', 'This browser blocks storage — downloaded only')
        : offline ? tr('محفوظ على الجهاز · يعمل دون اتصال', 'Stored on device · works offline') : tr('محفوظ على الجهاز', 'Stored on device'));

      /* 4 — verify every file byte-for-byte size */
      S.stage = 'verify'; setState('running'); setStage('verify', 'active', '');
      let ok = 0; const bad = [];
      for (const f of manifest.files) {
        if (signal.aborted) throw new DOMException('aborted', 'AbortError');
        const r = await cache.match(abs(f.url));
        const buf = r ? await r.arrayBuffer() : null;
        const good = buf && buf.byteLength === f.size && (!f.sha256 || !crypto.subtle || await sha256(buf) === f.sha256);
        if (good) ok++; else bad.push(f.url);
        S.stageP.verify = (ok + bad.length) / manifest.files.length;
        setStage('verify', 'active', tr(`${ok} / ${manifest.files.length} سليم`, `${ok} / ${manifest.files.length} OK`));
      }
      if (bad.length) { setStage('verify', 'error', tr(`${bad.length} ملف غير مطابق`, `${bad.length} file(s) mismatched`)); throw new Error('verify ' + bad.join(',')); }
      setStage('verify', 'done', tr(`${ok} ملف سليم`, `${ok} files verified`));
      // drop older versions
      try { const keys = await caches.keys(); await Promise.all(keys.filter(k => k.startsWith('pharmosia-app-') && k !== cacheName()).map(k => caches.delete(k))); } catch {}

      S.cached = cache.persistent; bodies.clear(); el.file.textContent = ' ';
      setState(standalone() ? 'installed' : 'ready');
      P.haptic([14, 40, 14]);
      if (el.sheet.hidden) P.toast(tr('اكتمل التنزيل — اضغط لإضافة التطبيق.', 'Download complete — tap to add the app.'), 'ok', 'check', { label: tr('إكمال', 'Finish'), run: open });
    } catch (err) {
      const aborted = err?.name === 'AbortError';
      if (aborted) { // keep only fully downloaded files; partial ones are discarded and re-fetched on resume
        S.received = [...bodies.values()].reduce((n, x) => n + x.size, 0);
        if (S.stage === 'download') S.stageP.download = S.received / (S.total || 1);
        S.speed = 0;
      }
      if (S.stage) setStage(S.stage, aborted ? 'paused' : 'error');
      el.file.textContent = aborted ? ' ' : String(err?.message || err).slice(0, 80);
      setState(aborted ? 'cancelled' : 'error');
      if (!aborted) { P.haptic([30, 60, 30]); P.toast(navigator.onLine ? tr('تعذّر إكمال التثبيت. حاول مجدداً.', 'Installation could not finish. Please try again.') : tr('لا يوجد اتصال بالإنترنت.', 'No internet connection.'), 'err', 'alert'); }
    }
  }

  async function mainAction() {
    const st = S.state;
    if (st === 'running') { ctrl?.abort(); return; }
    if (st === 'ready' && deferredPrompt) {
      const p = deferredPrompt; deferredPrompt = null;
      try { await p.prompt(); const c = await p.userChoice; if (c.outcome === 'accepted') onInstalled(); else updateButtons(); } catch { updateButtons(); }
      return;
    }
    if (st === 'ready' && P.device === 'ios') { el.ios.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 400 }); P.haptic(10); return; }
    if (st === 'ready' || st === 'installed') { window.open(`${P.PLATFORM}/app/`, '_blank', 'noopener'); return; }
    run();
  }

  function onInstalled() {
    S.cached = true; setState('installed');
    P.toast(tr('تم تثبيت فارموسيا على جهازك 🎉', 'Pharmosia is installed on your device 🎉'), 'ok', 'check');
    P.haptic([10, 30, 10, 30, 20]);
  }

  /* ---------- sheet open/close + drag-to-minimise ---------- */
  let lastFocus = null;
  function open() {
    lastFocus = document.activeElement;
    el.back.hidden = false; el.sheet.hidden = false; el.mini.hidden = true;
    el.sheet.classList.remove('leaving'); el.sheet.style.setProperty('--drag', '0px');
    document.body.style.overflow = 'hidden';
    el.sub.textContent = deviceLine();
    loadManifest().then(() => paint()).catch(() => {});
    updateButtons(); kick();
    requestAnimationFrame(() => el.main.focus({ preventScroll: true }));
    P.haptic(10);
  }
  function hide() {
    if (el.sheet.hidden) return;
    el.sheet.classList.add('leaving'); el.back.hidden = true;
    document.body.style.overflow = '';
    setTimeout(() => { el.sheet.hidden = true; el.sheet.classList.remove('leaving'); el.sheet.style.setProperty('--drag', '0px'); }, 280);
    el.mini.hidden = S.state !== 'running';
    lastFocus?.focus?.({ preventScroll: true });
  }
  const deviceLine = () => {
    const d = { android: 'Android', ios: 'iPhone / iPad', desktop: tr('الكمبيوتر', 'Computer') }[P.device];
    const b = /Edg\//.test(navigator.userAgent) ? 'Edge' : /CriOS|Chrome\//.test(navigator.userAgent) ? 'Chrome' : /Firefox|FxiOS/.test(navigator.userAgent) ? 'Firefox' : /Safari/.test(navigator.userAgent) ? 'Safari' : tr('متصفح', 'Browser');
    return `${d} · ${b}${manifest ? ` · v${manifest.version}` : ''}`;
  };

  // drag the grab handle / header down: release past threshold → minimise (keeps installing) or close
  let dragY = null, dy = 0, dt = 0;
  const startDrag = e => { if (e.target.closest('button')) return; dragY = e.clientY; dy = 0; dt = performance.now(); el.sheet.classList.add('dragging'); e.currentTarget.setPointerCapture?.(e.pointerId); };
  const moveDrag = e => { if (dragY == null) return; dy = Math.max(0, e.clientY - dragY); el.sheet.style.setProperty('--drag', `${dy}px`); };
  const endDrag = () => {
    if (dragY == null) return;
    const v = dy / Math.max(1, performance.now() - dt);
    el.sheet.classList.remove('dragging'); dragY = null;
    if (dy > 110 || v > .6) { P.haptic(8); hide(); }
    else { el.sheet.classList.add('settle'); el.sheet.style.setProperty('--drag', '0px'); setTimeout(() => el.sheet.classList.remove('settle'), 360); }
  };
  [el.grab, $('.sheet-head')].forEach(h => { h.addEventListener('pointerdown', startDrag); h.addEventListener('pointermove', moveDrag); h.addEventListener('pointerup', endDrag); h.addEventListener('pointercancel', endDrag); });

  el.main.addEventListener('click', mainAction);
  el.alt.addEventListener('click', hide);
  el.close.addEventListener('click', hide);
  el.back.addEventListener('click', hide);
  el.mini.addEventListener('click', open);
  document.addEventListener('keydown', e => {
    if (el.sheet.hidden) return;
    if (e.key === 'Escape') hide();
    if (e.key === 'Tab') { // focus trap
      const f = [...el.sheet.querySelectorAll('button:not([disabled]),a[href]')].filter(x => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-install]'); if (!b) return;
    e.preventDefault(); open();
    if (S.state === 'idle' || S.state === 'cancelled') run(); // start immediately: the user asked to install
  });

  /* ---------- browser install events ---------- */
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; updateButtons(); });
  addEventListener('appinstalled', () => { deferredPrompt = null; onInstalled(); });

  /* ---------- service worker updates ---------- */
  if ('serviceWorker' in navigator) {
    addEventListener('load', async () => {
      try {
        // the worker is registered only by an actual installation; afterwards keep it updated
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) return;
        reg.update().catch(() => {});
        const prompt = w => P.toast(tr('يتوفر تحديث جديد للموقع.', 'A new version is available.'), 'info', 'refresh', { label: tr('تحديث', 'Update'), run: () => { wantReload = true; w.postMessage({ type: 'skip-waiting' }); } });
        if (reg.waiting && navigator.serviceWorker.controller) prompt(reg.waiting);
        reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) prompt(w); }); });
        let reloaded = false, wantReload = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantReload && !reloaded) { reloaded = true; location.reload(); } });
      } catch {}
    });
  }

  /* ---------- initial state: is it already installed / cached? ---------- */
  P.onLang.push(() => { setState(S.state); ORDER.forEach(k => { const li = $(`#isStages [data-st="${k}"]`); if (li.dataset.s) setStage(k, li.dataset.s); }); el.sub.textContent = deviceLine(); });
  P.onCleared = () => { S.cached = false; if (S.state !== 'running') { Object.assign(S, { stageP: {}, received: 0, shown: 0 }); ORDER.forEach(k => setStage(k, '', '')); setState('idle'); } };
  (async () => {
    try {
      await loadManifest();
      if ('caches' in window && await caches.has(cacheName())) {
        const c = await caches.open(cacheName());
        const all = await Promise.all(manifest.files.map(f => c.match(abs(f.url))));
        S.cached = all.every(Boolean);
      }
    } catch {}
    if (S.state !== 'idle') return; // the user already started an installation meanwhile
    if (S.cached || standalone()) {
      Object.assign(S, { stageP: { prepare: 1, download: 1, install: 1, verify: 1 }, received: manifest?.total || 0, shown: 100 });
      ORDER.forEach(k => setStage(k, 'done', ''));
    }
    setState(standalone() ? 'installed' : S.cached ? 'ready' : 'idle');
  })();
  if (location.hash === '#install') addEventListener('load', () => setTimeout(open, 400));
})();

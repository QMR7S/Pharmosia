/* Pharmosia installer v1.0 — a real, measured installation
 * 0. device check : secure context, browser support, free storage, network, home-screen support, notification permission
 * 1. prepare      : reads install-manifest.json (every file with exact byte size + SHA-256, version, release hash)
 * 2. download     : streams every file and counts real bytes → %, speed, ETA (pause/resume keeps finished files)
 * 3. install      : stores each response in Cache Storage, requests persistent storage, activates the service worker
 * 4. verify       : reads every stored file back and checks byte size and SHA-256 against the manifest
 * 5. home screen  : native install prompt (Android/desktop Chromium) or exact browser steps (iOS, Samsung, Firefox…)
 * A system notification confirms installation (appinstalled event, or first launch from the home screen on iOS).
 */
(() => {
  'use strict';
  const P = window.Pharmosia; if (!P) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const tr = (a, e) => P.tr(a, e);
  const W = { prepare: 4, download: 70, install: 14, verify: 12 };
  const ORDER = ['prepare', 'download', 'install', 'verify'];
  const el = {
    sheet: $('#isSheet'), back: $('#isBackdrop'), grab: $('#isGrab'), head: $('#isHead'), close: $('#isClose'),
    ring: $('#isRing'), pct: $('#isPct'), stage: $('#isStage'), bar: $('#isBar'), role: $('#isBarRole'),
    bytes: $('#isBytes'), speed: $('#isSpeed'), eta: $('#isEta'), file: $('#isFile'), sub: $('#isSub'),
    main: $('#isMain'), alt: $('#isAlt'), altLabel: $('#isAltLabel'), finish: $('#isFinish'), finishTitle: $('#isFinishTitle'), finishSteps: $('#isFinishSteps'),
    notify: $('#isNotify'), mini: $('#isMini'), miniRing: $('#isMiniRing'), miniPct: $('#isMiniPct'), miniTxt: $('#isMiniTxt'), status: $('#installStatus')
  };
  if (!el.sheet) return;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches || navigator.standalone === true;
  const abs = u => new URL(u === '/' ? './' : u.replace(/^\//, ''), document.baseURI).href;
  const sha256 = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
  const fmtBytes = b => '⁦' + (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(2)} MB` : `${(b / 1073741824).toFixed(1)} GB`) + '⁩';
  const fmtTime = s => s == null || !isFinite(s) ? '—' : s < 1 ? tr('أقل من ثانية', '< 1 s') : s < 60 ? tr(`${Math.ceil(s)} ث`, `${Math.ceil(s)} s`) : tr(`${Math.ceil(s / 60)} د`, `${Math.ceil(s / 60)} min`);

  let manifest = null, deferredPrompt = null, ctrl = null, swReg = null;
  const bodies = new Map();
  const S = { state: 'idle', stage: null, stageP: {}, received: 0, total: 0, doneFiles: 0, speed: 0, eta: null, shown: 0, target: 0, cached: false, installed: false, waitingPrompt: false };
  P.installState = () => (standalone() || S.installed) ? 'installed' : S.state === 'idle' && S.cached ? 'ready' : S.state;

  /* ---------- manifest ---------- */
  async function loadManifest(fresh) {
    if (manifest && !fresh) return manifest;
    let r = null;
    try { r = await fetch(abs('/install-manifest.json'), { cache: 'no-store' }); if (!r.ok) r = null; } catch {}
    if (!r && 'caches' in window) try { r = await caches.match(abs('/install-manifest.json')); } catch {}
    if (!r) throw new Error('manifest unavailable');
    const m = await r.json();
    if (manifest && manifest.hash !== m.hash) bodies.clear();
    manifest = m; P.version = m.version;
    $('#metaSize') && ($('#metaSize').textContent = fmtBytes(m.total));
    $('#metaVersion') && ($('#metaVersion').textContent = m.version.replace(/\.0$/, ''));
    $('#metaFiles') && ($('#metaFiles').textContent = m.files.length);
    $('#footVersion') && ($('#footVersion').textContent = `v${m.version}`);
    return m;
  }
  const cacheName = () => `pharmosia-app-${manifest.version}-${manifest.hash}`;
  async function openStore() { // Cache Storage, or memory when a browser/frame blocks storage (the download and check still run)
    try { const c = await caches.open(cacheName()); c.persistent = true; return c; }
    catch { const m = new Map(); return { persistent: false, put: async (u, r) => { m.set(u, await r.arrayBuffer()); }, match: async u => m.has(u) ? new Response(m.get(u)) : undefined }; }
  }

  /* ---------- device check ("sensors") ---------- */
  const browserName = () => ({ samsung: 'Samsung Internet', edge: 'Edge', opera: 'Opera', firefox: 'Firefox', 'chrome-ios': 'Chrome', chrome: 'Chrome', safari: 'Safari' }[P.browser] || tr('متصفح', 'Browser'));
  const browserVer = () => (navigator.userAgent.match(/(?:Chrome|CriOS|Firefox|FxiOS|Version|Edg|SamsungBrowser)\/(\d+)/) || [])[1] || '';
  function sensor(k, v, text) { const s = $(`.sensor[data-s="${k}"]`, el.sheet); if (!s) return; s.dataset.v = v; $('small', s).textContent = text; }
  function homeSupport() {
    if (standalone() || S.installed) return ['ok', tr('مثبّت', 'Installed')];
    if (deferredPrompt) return ['ok', tr('جاهز للإضافة', 'Ready to add')];
    if (P.device === 'ios') return ['info', tr('عبر زر المشاركة', 'Via Share button')];
    if (P.browser === 'firefox' && P.device === 'desktop') return ['warn', tr('استخدم Chrome أو Edge', 'Use Chrome or Edge')];
    return ['info', tr('من قائمة المتصفح', 'From browser menu')];
  }
  async function runSensors() {
    $$('.sensor', el.sheet).forEach(s => { s.dataset.v = 'pending'; });
    sensor('secure', isSecureContext ? 'ok' : 'bad', isSecureContext ? 'HTTPS' : tr('غير آمن', 'Not secure'));
    const full = 'serviceWorker' in navigator && 'caches' in window && !!crypto.subtle;
    sensor('support', full ? 'ok' : 'warn', `${browserName()} ${browserVer()}`.trim() + (full ? '' : tr(' · محدود', ' · limited')));
    const n = navigator.connection;
    sensor('network', navigator.onLine ? 'ok' : 'bad', !navigator.onLine ? tr('غير متصل', 'Offline') : n?.downlink ? `${(n.effectiveType || '').toUpperCase()} · ${n.downlink} Mbps`.replace(/^ · /, '') : tr('متصل', 'Online'));
    sensor('installable', ...homeSupport());
    const np = 'Notification' in window ? Notification.permission : 'unsupported';
    sensor('notify', { granted: 'ok', denied: 'bad', default: 'info', unsupported: 'warn' }[np],
      { granted: tr('مسموح', 'Allowed'), denied: tr('مرفوض من الإعدادات', 'Blocked in settings'), default: tr('سيُطلب الإذن', 'Will ask'), unsupported: tr('غير مدعوم هنا', 'Not supported here') }[np]);
    try {
      const e = await navigator.storage.estimate(); const free = (e.quota || 0) - (e.usage || 0), need = manifest?.total || 800000;
      const persisted = await navigator.storage.persisted?.();
      sensor('storage', free > need * 4 ? 'ok' : free > need ? 'warn' : 'bad', tr(`${fmtBytes(free)} متاح`, `${fmtBytes(free)} free`) + (persisted ? tr(' · دائم', ' · persistent') : ''));
    } catch { sensor('storage', 'warn', tr('غير معروف', 'Unknown')); }
  }

  /* ---------- progress ---------- */
  const realPercent = () => ORDER.reduce((p, k) => p + W[k] * (S.stageP[k] || 0), 0);
  let raf = 0, lastFrame = 0;
  function tick(now = performance.now()) {
    S.target = Math.min(100, realPercent());
    const diff = S.target - S.shown, dt = Math.min(100, now - (lastFrame || now)); lastFrame = now;
    S.shown = Math.abs(diff) < .05 ? S.target : S.shown + diff * (1 - Math.exp(-dt / (S.state === 'running' ? 140 : 70)));
    paint();
    if (S.shown !== S.target || S.state === 'running') raf = requestAnimationFrame(tick); else { raf = 0; lastFrame = 0; }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function paint() {
    const v = S.shown, n = Math.floor(v);
    el.pct.textContent = `${n}%`;
    if (n !== paint.n) { paint.n = n; if (S.state === 'running') updateStatus(); }
    el.ring.style.strokeDasharray = `${(v * 10).toFixed(1)} 1000`;
    el.bar.style.transform = `scaleX(${(v / 100).toFixed(4)})`;
    el.role.setAttribute('aria-valuenow', String(n));
    el.miniRing.style.strokeDasharray = `${v.toFixed(1)} 100`;
    el.miniPct.textContent = `${n}%`;
    if (manifest) el.bytes.textContent = `${fmtBytes(S.received)} / ${fmtBytes(manifest.total)}`;
    el.speed.textContent = S.speed ? `${fmtBytes(S.speed)}/s` : '—';
    el.eta.textContent = S.state === 'running' && S.stage === 'download' ? fmtTime(S.eta) : S.state === 'running' ? '…' : '—';
    for (const k of ORDER) $('.val', $(`#isStages [data-st="${k}"]`)).style.strokeDasharray = `${((S.stageP[k] || 0) * 100).toFixed(1)} 100`;
  }
  function setStage(k, s, note) {
    const li = $(`#isStages [data-st="${k}"]`); li.dataset.s = s;
    $('.st-pill', li).textContent = { active: tr('جارٍ', 'Active'), done: tr('تم ✓', 'Done ✓'), error: tr('خطأ', 'Error'), paused: tr('متوقف', 'Paused') }[s] || '';
    if (note !== undefined) $('.st-note', li).textContent = note;
  }
  const LABEL = { prepare: ['تحضير الحزمة', 'Preparing'], download: ['جارٍ التنزيل', 'Downloading'], install: ['جارٍ التثبيت', 'Installing'], verify: ['جارٍ التحقق', 'Verifying'],
    ready: ['جاهز للإضافة', 'Ready to add'], installed: ['مثبّت', 'Installed'], error: ['تعذّر الإكمال', 'Could not finish'], cancelled: ['متوقف مؤقتاً', 'Paused'], idle: ['جاهز', 'Ready'] };
  function setState(state) {
    S.state = state;
    el.sheet.dataset.state = state === 'running' ? 'running' : state === 'ready' || state === 'installed' ? 'done' : state === 'error' ? 'error' : 'idle';
    const lbl = state === 'running' ? LABEL[S.stage] : LABEL[state];
    el.stage.textContent = tr(...lbl); el.miniTxt.textContent = tr(...lbl);
    renderFinish(); updateButtons(); updateStatus(); kick();
    P.measure?.();
  }
  function updateStatus() {
    const st = el.status; if (!st) return;
    const inst = P.installState();
    const pct = Math.floor(S.shown);
    const [s, t] = inst === 'installed' ? ['installed', standalone() ? tr('يعمل كتطبيق مثبّت', 'Running as installed app') : tr('مثبّت على هذا الجهاز', 'Installed on this device')]
      : inst === 'running' ? ['running', tr(`جارٍ التثبيت ${pct}%`, `Installing ${pct}%`)]
      : inst === 'ready' ? ['cached', tr('الملفات جاهزة — أضِفه للشاشة', 'Files ready — add to home screen')]
      : inst === 'error' ? ['error', tr('تعذّر التثبيت — حاول مجدداً', 'Install failed — try again')]
      : inst === 'cancelled' ? ['running', tr(`متوقف عند ${pct}%`, `Paused at ${pct}%`)]
      : ['idle', tr('جاهز للتثبيت', 'Ready to install')];
    st.dataset.state = s; $('b', st).textContent = t;
    const long = inst === 'running' ? tr(`جارٍ التثبيت ${pct}%`, `Installing ${pct}%`) : inst === 'installed' ? tr('مثبّت ✓', 'Installed ✓') : inst === 'ready' ? tr('إكمال التثبيت', 'Finish install') : inst === 'cancelled' ? tr('متابعة التثبيت', 'Resume install') : tr('تثبيت التطبيق', 'Install app');
    $$('[data-install-label]').forEach(x => x.textContent = long);
    $$('[data-install-short]').forEach(x => x.textContent = inst === 'running' ? `${pct}%` : inst === 'installed' ? tr('مثبّت', 'Installed') : inst === 'ready' ? tr('إكمال', 'Finish') : tr('تثبيت', 'Install'));
  }
  const label = (ico, text, cls) => { el.main.className = `btn ${cls} btn-lg block`; el.main.innerHTML = `${P.icon(ico)}<span>${P.esc(text)}</span>`; };
  function updateButtons() {
    const st = S.state, inst = P.installState();
    el.main.disabled = false;
    if (st === 'running') { label('pause', tr('إيقاف مؤقت', 'Pause'), 'btn-gold'); el.altLabel.textContent = tr('تصغير والمتابعة في الخلفية', 'Minimise & keep going'); return; }
    el.altLabel.textContent = tr('إغلاق', 'Close');
    if (inst === 'installed') return label('external', tr('فتح المنصة', 'Open the platform'), 'btn-primary');
    if (st === 'ready') {
      if (deferredPrompt) return label(P.device === 'desktop' ? 'monitordown' : 'plussq', P.device === 'desktop' ? tr('تثبيت على الجهاز', 'Install on device') : tr('إضافة إلى الشاشة الرئيسية', 'Add to Home Screen'), 'btn-primary');
      if (S.waitingPrompt) { label('clock', tr('جارٍ تجهيز زر الإضافة…', 'Preparing the add button…'), 'btn-ghost'); el.main.disabled = true; return; }
      return label('check', tr('فهمت — سأضيفه الآن', 'Got it — adding now'), 'btn-primary');
    }
    if (st === 'error' || st === 'cancelled') return label('refresh', st === 'cancelled' ? tr('متابعة التثبيت', 'Resume') : tr('إعادة المحاولة', 'Try again'), 'btn-cyan');
    label('download', tr('بدء التثبيت', 'Start install'), 'btn-cyan'); el.altLabel.textContent = tr('ليس الآن', 'Not now');
  }

  /* ---------- final step: exact instructions for this browser ---------- */
  const K = (ic, ar, en) => `<span class="kbd">${ic ? P.icon(ic) : ''}${P.esc(tr(ar, en))}</span>`;
  function renderFinish() {
    const show = S.state === 'ready' && !deferredPrompt && !S.waitingPrompt && P.installState() !== 'installed';
    el.finish.hidden = !show; if (!show) return;
    const b = P.browser, d = P.device; let title, steps;
    if (d === 'ios') {
      title = tr('أكمل الإضافة من Safari', 'Finish adding from Safari');
      steps = [tr('اضغط زر المشاركة ', 'Tap the Share button ') + K('iosshare', 'مشاركة', 'Share') + (b === 'chrome-ios' ? tr(' في شريط العنوان', ' in the address bar') : tr(' أسفل الشاشة', ' at the bottom')),
        tr('مرّر واختر ', 'Scroll and choose ') + K('plussq', 'إضافة إلى الشاشة الرئيسية', 'Add to Home Screen'),
        tr('اضغط «إضافة» ثم افتح فارموسيا من أيقونته', 'Tap “Add”, then open Pharmosia from its icon')];
    } else if (b === 'samsung') {
      title = tr('أكمل الإضافة من Samsung Internet', 'Finish in Samsung Internet');
      steps = [tr('اضغط القائمة ', 'Tap the menu ') + K('menu', '≡', '≡'), tr('اختر ', 'Choose ') + K('plussq', 'إضافة صفحة إلى ← الشاشة الرئيسية', 'Add page to → Home screen'), tr('اضغط «إضافة»', 'Tap “Add”')];
    } else if (b === 'firefox' && d === 'android') {
      title = tr('أكمل الإضافة من Firefox', 'Finish in Firefox');
      steps = [tr('اضغط ', 'Tap ') + K('dots', '⋮', '⋮'), tr('اختر ', 'Choose ') + K('plussq', 'تثبيت', 'Install'), tr('أكّد الإضافة', 'Confirm')];
    } else if (d === 'desktop' && b === 'safari') {
      title = tr('أكمل الإضافة من Safari على Mac', 'Finish in Safari on Mac');
      steps = [tr('من قائمة «ملف» اختر ', 'From the File menu choose ') + K('plussq', 'إضافة إلى Dock', 'Add to Dock'), tr('اضغط «إضافة»', 'Click “Add”')];
    } else if (d === 'desktop' && b === 'firefox') {
      title = tr('Firefox على الكمبيوتر لا يدعم تثبيت التطبيقات', 'Firefox desktop can’t install web apps');
      steps = [tr('افتح هذا الموقع في Chrome أو Edge', 'Open this site in Chrome or Edge'), tr('اضغط «تثبيت التطبيق» من جديد', 'Click “Install app” again')];
    } else if (d === 'desktop') {
      title = tr('أكمل التثبيت من المتصفح', 'Finish from the browser');
      steps = [tr('اضغط أيقونة التثبيت ', 'Click the install icon ') + K('monitordown', 'تثبيت', 'Install') + tr(' في شريط العنوان', ' in the address bar'), tr('أو من القائمة ', 'or from the menu ') + K('dots', '⋮', '⋮') + tr(' اختر «تثبيت Pharmosia»', ' choose “Install Pharmosia”')];
    } else {
      title = tr('أكمل الإضافة من قائمة المتصفح', 'Finish from the browser menu');
      steps = [tr('اضغط ', 'Tap ') + K('dots', '⋮', '⋮') + tr(' أعلى المتصفح', ' at the top of the browser'), tr('اختر ', 'Choose ') + K('plussq', 'تثبيت التطبيق', 'Install app') + tr(' أو «إضافة إلى الشاشة الرئيسية»', ' or “Add to Home screen”'), tr('اضغط «تثبيت» — سيصلك إشعار عند الإضافة', 'Tap “Install” — you’ll be notified when it’s added')];
    }
    el.finishTitle.textContent = title;
    el.finishSteps.innerHTML = steps.map(s => `<li><span>${s}</span></li>`).join('');
  }

  /* ---------- notifications ---------- */
  const wantNotify = () => P.store.get('pharmosia-notify') !== '0';
  el.notify.checked = wantNotify();
  el.notify.addEventListener('change', () => {
    P.store.set('pharmosia-notify', el.notify.checked ? '1' : '0');
    if (el.notify.checked) askPermission();
  });
  function askPermission() { // must run inside a user gesture
    if (!('Notification' in window) || Notification.permission !== 'default' || !wantNotify()) return;
    try { Notification.requestPermission().then(() => runSensors()); } catch {}
  }
  async function notify(kind) {
    if (!wantNotify() || !('Notification' in window) || Notification.permission !== 'granted') return false;
    const v = manifest?.version || P.version || '1.0.0';
    const text = {
      installed: [tr('تم تثبيت فارموسيا ✓', 'Pharmosia installed ✓'), tr('التطبيق الآن على شاشتك الرئيسية. اضغط للفتح.', 'The app is now on your home screen. Tap to open.')],
      ready: [tr('اكتمل تنزيل فارموسيا', 'Pharmosia download complete'), tr('بقيت خطوة واحدة: أضِفه إلى الشاشة الرئيسية.', 'One step left: add it to your home screen.')],
      welcome: [tr('مرحباً بك في تطبيق فارموسيا', 'Welcome to the Pharmosia app'), tr(`تم التثبيت بنجاح · الإصدار ${v}`, `Installed successfully · version ${v}`)]
    }[kind];
    const opts = { body: text[1], icon: abs('/icons/icon-192.png'), badge: abs('/icons/badge-96.png'), tag: 'pharmosia-' + kind, lang: P.lang, dir: P.lang === 'ar' ? 'rtl' : 'ltr', data: { url: abs('/') } };
    try {
      const reg = swReg || await Promise.race([navigator.serviceWorker?.ready, new Promise(r => setTimeout(r, 3000))]);
      if (reg?.showNotification) { await reg.showNotification(text[0], opts); return true; }
      new Notification(text[0], opts); return true;
    } catch { return false; }
  }

  /* ---------- the installation ---------- */
  async function run() {
    if (S.state === 'running') return;
    ctrl = new AbortController(); const signal = ctrl.signal;
    const resuming = S.state === 'cancelled' && bodies.size > 0;
    if (!resuming) bodies.clear();
    Object.assign(S, { stageP: {}, speed: 0, eta: null, received: 0, doneFiles: 0, waitingPrompt: false });
    if (!resuming) S.shown = 0;
    ORDER.forEach(k => setStage(k, '', ''));
    S.stage = 'prepare'; setState('running'); setStage('prepare', 'active', tr('قراءة قائمة الملفات…', 'Reading file list…'));
    P.haptic(12);
    try {
      await loadManifest(true);
      S.total = manifest.total;
      for (const b of bodies.values()) { S.received += b.size; S.doneFiles++; }
      S.stageP.prepare = 1;
      setStage('prepare', 'done', tr(`${manifest.files.length} ملف · ${fmtBytes(manifest.total)} · v${manifest.version}`, `${manifest.files.length} files · ${fmtBytes(manifest.total)} · v${manifest.version}`));

      S.stage = 'download'; setState('running'); setStage('download', 'active', '');
      const t0 = performance.now(), startB = S.received; let lastT = t0, lastB = S.received;
      const queue = manifest.files.filter(f => !bodies.has(f.url));
      S.stageP.download = Math.min(1, S.received / S.total);
      const worker = async () => {
        while (queue.length) {
          if (signal.aborted) throw new DOMException('aborted', 'AbortError');
          const f = queue.shift(); el.file.textContent = f.url;
          const res = await fetch(abs(f.url), { cache: 'no-cache', signal });
          if (!res.ok) throw new Error(`${f.url} ${res.status}`);
          const reader = res.body.getReader(); const chunks = []; let got = 0;
          for (;;) {
            const { done, value } = await reader.read(); if (done) break;
            chunks.push(value); got += value.length; S.received += value.length;
            const now = performance.now();
            if (now - lastT > 180) { const inst = (S.received - lastB) / ((now - lastT) / 1000); S.speed = S.speed ? S.speed * .6 + inst * .4 : inst; lastT = now; lastB = S.received; S.eta = S.speed > 0 ? (S.total - S.received) / S.speed : null; }
            S.stageP.download = Math.min(1, S.received / S.total);
          }
          bodies.set(f.url, { blob: new Blob(chunks, { type: res.headers.get('content-type') || '' }), type: res.headers.get('content-type') || '', size: got });
          S.doneFiles++;
          setStage('download', 'active', tr(`${S.doneFiles} / ${manifest.files.length} ملف`, `${S.doneFiles} / ${manifest.files.length} files`));
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      const secs = (performance.now() - t0) / 1000;
      S.speed = secs > 0 ? (S.received - startB) / secs : S.speed; S.eta = 0; S.stageP.download = 1;
      setStage('download', 'done', tr(`${fmtBytes(S.received)} في ${secs.toFixed(1)} ث`, `${fmtBytes(S.received)} in ${secs.toFixed(1)} s`));
      P.haptic(10);

      S.stage = 'install'; setState('running'); setStage('install', 'active', '');
      const cache = await openStore(); let n = 0;
      for (const [url, b] of bodies) {
        if (signal.aborted) throw new DOMException('aborted', 'AbortError');
        el.file.textContent = url;
        const h = { 'content-type': b.type, 'x-pharmosia-version': manifest.version };
        await cache.put(abs(url), new Response(b.blob, { status: 200, headers: h }));
        if (url === '/') await cache.put(abs('/index.html'), new Response(b.blob, { status: 200, headers: h }));
        n++; S.stageP.install = (n / bodies.size) * .8;
        setStage('install', 'active', `${n} / ${bodies.size}`);
      }
      await cache.put(abs('/install-manifest.json'), new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/json' } }));
      let persisted = false;
      try { persisted = await navigator.storage.persist?.(); } catch {}
      let offline = false;
      if (cache.persistent && 'serviceWorker' in navigator) {
        setStage('install', 'active', tr('تفعيل العمل دون اتصال…', 'Enabling offline mode…'));
        try { swReg = await navigator.serviceWorker.register('sw.js'); await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 8000))]); offline = true; } catch {}
      }
      S.stageP.install = 1;
      setStage('install', 'done', !cache.persistent ? tr('المتصفح يمنع التخزين — تم التنزيل فقط', 'Browser blocks storage — downloaded only')
        : [tr('محفوظ على الجهاز', 'Stored on device'), offline && tr('يعمل دون اتصال', 'works offline'), persisted && tr('تخزين دائم', 'persistent')].filter(Boolean).join(' · '));
      P.haptic(10);

      S.stage = 'verify'; setState('running'); setStage('verify', 'active', '');
      let ok = 0; const bad = [];
      for (const f of manifest.files) {
        if (signal.aborted) throw new DOMException('aborted', 'AbortError');
        el.file.textContent = f.url;
        const r = await cache.match(abs(f.url)); const buf = r ? await r.arrayBuffer() : null;
        const good = buf && buf.byteLength === f.size && (!f.sha256 || !crypto.subtle || await sha256(buf) === f.sha256);
        good ? ok++ : bad.push(f.url);
        S.stageP.verify = (ok + bad.length) / manifest.files.length;
        setStage('verify', 'active', tr(`${ok} / ${manifest.files.length} سليم`, `${ok} / ${manifest.files.length} OK`));
      }
      if (bad.length) { setStage('verify', 'error', tr(`${bad.length} ملف غير مطابق`, `${bad.length} file(s) mismatched`)); throw new Error('verify ' + bad.join(',')); }
      setStage('verify', 'done', tr(`${ok} ملف سليم · SHA-256`, `${ok} files verified · SHA-256`));
      try { const keys = await caches.keys(); await Promise.all(keys.filter(k => k.startsWith('pharmosia-app-') && k !== cacheName()).map(k => caches.delete(k))); } catch {}

      S.cached = cache.persistent; bodies.clear(); el.file.textContent = ' ';
      // Chromium may need a moment after the service worker activates before offering the native prompt
      if (!deferredPrompt && P.device !== 'ios' && /chrome|edge|samsung|opera/.test(P.browser) && !standalone()) {
        S.waitingPrompt = true; setTimeout(() => { if (S.waitingPrompt) { S.waitingPrompt = false; setState(S.state); } }, 3500);
      }
      setState(standalone() ? 'installed' : 'ready');
      runSensors();
      P.haptic([14, 40, 14]);
      if (el.sheet.hidden) { notify('ready'); P.toast(tr('اكتمل التنزيل — بقيت خطوة الإضافة للشاشة.', 'Download complete — one step left.'), 'ok', 'check', { label: tr('إكمال', 'Finish'), run: open }); }
    } catch (err) {
      const aborted = err?.name === 'AbortError';
      if (aborted) { S.received = [...bodies.values()].reduce((a, x) => a + x.size, 0); if (S.stage === 'download') S.stageP.download = S.received / (S.total || 1); S.speed = 0; }
      if (S.stage) setStage(S.stage, aborted ? 'paused' : 'error');
      el.file.textContent = aborted ? ' ' : String(err?.message || err).slice(0, 90);
      setState(aborted ? 'cancelled' : 'error');
      if (!aborted) { P.haptic([30, 60, 30]); P.toast(navigator.onLine ? tr('تعذّر إكمال التثبيت. حاول مجدداً.', 'Installation could not finish. Please try again.') : tr('لا يوجد اتصال بالإنترنت.', 'No internet connection.'), 'err', 'alert'); }
    }
  }

  async function mainAction() {
    const st = S.state;
    if (st === 'running') { ctrl?.abort(); return; }
    if (P.installState() === 'installed') { window.open(`${P.PLATFORM}/app/`, '_blank', 'noopener'); return; }
    if (st === 'ready' && deferredPrompt) {
      const p = deferredPrompt; deferredPrompt = null;
      try { await p.prompt(); const c = await p.userChoice; if (c.outcome === 'accepted') onInstalled(); else { P.toast(tr('أُلغيت الإضافة. يمكنك المحاولة من قائمة المتصفح.', 'Adding was cancelled. You can retry from the browser menu.'), 'warn', 'info'); setState('ready'); } }
      catch { setState('ready'); }
      return;
    }
    if (st === 'ready') { P.store.set('pharmosia-pending-add', String(Date.now())); hide(); P.toast(tr('بعد الإضافة افتح فارموسيا من الشاشة الرئيسية — سيصلك إشعار الترحيب.', 'After adding, open Pharmosia from your home screen — you’ll get a welcome notification.'), 'info', 'plussq'); return; }
    askPermission(); run();
  }
  function onInstalled() {
    if (S.installed) return;
    S.installed = true; S.waitingPrompt = false; setState('installed'); runSensors();
    notify('installed').then(sent => P.toast(sent ? tr('تم تثبيت فارموسيا — راجع إشعار جهازك ✓', 'Pharmosia installed — check your device notification ✓') : tr('تم تثبيت فارموسيا على جهازك ✓', 'Pharmosia is installed on your device ✓'), 'ok', 'check'));
    P.haptic([10, 30, 10, 30, 20]);
  }

  /* ---------- sheet: open / close / drag to minimise ---------- */
  let lastFocus = null;
  function open() {
    lastFocus = document.activeElement;
    el.back.hidden = false; el.sheet.hidden = false; el.mini.hidden = true;
    el.sheet.classList.remove('leaving'); el.sheet.style.setProperty('--drag', '0px');
    document.body.style.overflow = 'hidden';
    el.sub.textContent = `${{ android: 'Android', ios: 'iPhone / iPad', desktop: tr('الكمبيوتر', 'Computer') }[P.device]} · ${browserName()}${manifest ? ` · v${manifest.version}` : ''}`;
    loadManifest().then(() => { paint(); runSensors(); }).catch(() => runSensors());
    updateButtons(); renderFinish(); kick();
    requestAnimationFrame(() => el.main.focus({ preventScroll: true }));
    P.haptic(10);
  }
  function hide() {
    if (el.sheet.hidden) return;
    el.sheet.classList.add('leaving'); el.back.hidden = true; document.body.style.overflow = '';
    setTimeout(() => { el.sheet.hidden = true; el.sheet.classList.remove('leaving'); el.sheet.style.setProperty('--drag', '0px'); }, 260);
    el.mini.hidden = S.state !== 'running';
    lastFocus?.focus?.({ preventScroll: true });
  }
  let dragY = null, dy = 0, dt = 0;
  const startDrag = e => { if (e.target.closest('button')) return; dragY = e.clientY; dy = 0; dt = performance.now(); el.sheet.classList.add('dragging'); e.currentTarget.setPointerCapture?.(e.pointerId); };
  const moveDrag = e => { if (dragY == null) return; dy = Math.max(0, e.clientY - dragY); el.sheet.style.setProperty('--drag', `${dy}px`); };
  const endDrag = () => {
    if (dragY == null) return;
    const v = dy / Math.max(1, performance.now() - dt); el.sheet.classList.remove('dragging'); dragY = null;
    if (dy > 100 || v > .6) { P.haptic(8); hide(); }
    else { el.sheet.classList.add('settle'); el.sheet.style.setProperty('--drag', '0px'); setTimeout(() => el.sheet.classList.remove('settle'), 340); }
  };
  [el.grab, el.head].forEach(h => { h.addEventListener('pointerdown', startDrag); h.addEventListener('pointermove', moveDrag); h.addEventListener('pointerup', endDrag); h.addEventListener('pointercancel', endDrag); });
  el.main.addEventListener('click', mainAction);
  el.alt.addEventListener('click', hide); el.close.addEventListener('click', hide); el.back.addEventListener('click', hide); el.mini.addEventListener('click', open);
  document.addEventListener('keydown', e => {
    if (el.sheet.hidden) return;
    if (e.key === 'Escape') hide();
    if (e.key === 'Tab') {
      const f = [...el.sheet.querySelectorAll('button:not([disabled]),a[href],input')].filter(x => x.offsetParent || x.type === 'checkbox');
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-install]'); if (!b) return;
    e.preventDefault(); askPermission(); open();
    if ((S.state === 'idle' && !S.cached) || S.state === 'cancelled' || S.state === 'error') run();
  });

  /* ---------- browser install events ---------- */
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; S.waitingPrompt = false; if (S.state === 'ready') setState('ready'); else updateButtons(); runSensors(); });
  addEventListener('appinstalled', () => { deferredPrompt = null; onInstalled(); });

  /* ---------- service worker: registered for everyone (stores nothing until installed) ---------- */
  if ('serviceWorker' in navigator && isSecureContext) {
    addEventListener('load', async () => {
      try {
        swReg = await navigator.serviceWorker.register('sw.js');
        let wantReload = false, reloaded = false;
        const offer = w => P.toast(tr('يتوفر إصدار جديد من فارموسيا.', 'A new version of Pharmosia is available.'), 'info', 'refresh', { label: tr('تحديث', 'Update'), run: () => { wantReload = true; w.postMessage({ type: 'skip-waiting' }); } });
        const mine = () => S.cached || standalone() || S.installed; // only installed copies need an update prompt
        if (swReg.waiting && navigator.serviceWorker.controller && mine()) offer(swReg.waiting);
        swReg.addEventListener('updatefound', () => { const w = swReg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller && mine()) offer(w); }); });
        navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantReload && !reloaded) { reloaded = true; location.reload(); } });
        setInterval(() => document.visibilityState === 'visible' && swReg.update().catch(() => {}), 30 * 60 * 1000);
      } catch {}
    });
  }

  /* ---------- start-up: already installed? ---------- */
  P.onLang.push(() => { setState(S.state); ORDER.forEach(k => { const li = $(`#isStages [data-st="${k}"]`); if (li.dataset.s) setStage(k, li.dataset.s); }); if (!el.sheet.hidden) runSensors(); });
  P.onCleared = () => { S.cached = false; if (S.state !== 'running') { Object.assign(S, { stageP: {}, received: 0, shown: 0 }); ORDER.forEach(k => setStage(k, '', '')); setState('idle'); } };
  (async () => {
    try {
      await loadManifest();
      if ('caches' in window && await caches.has(cacheName())) {
        const c = await caches.open(cacheName());
        S.cached = (await Promise.all(manifest.files.map(f => c.match(abs(f.url))))).every(Boolean);
      }
    } catch {}
    try { const rel = await navigator.getInstalledRelatedApps?.(); if (rel?.length) S.installed = true; } catch {}
    if (S.state !== 'idle') return;
    if (S.cached || standalone() || S.installed) { Object.assign(S, { stageP: { prepare: 1, download: 1, install: 1, verify: 1 }, received: manifest?.total || 0, shown: 100 }); ORDER.forEach(k => setStage(k, 'done', '')); }
    setState(standalone() || S.installed ? 'installed' : S.cached ? 'ready' : 'idle');
    if (standalone() && !P.store.get('pharmosia-welcomed')) { // first launch from the home screen = confirmed installation (incl. iOS)
      P.store.set('pharmosia-welcomed', String(Date.now()));
      P.toast(tr('مرحباً بك في تطبيق فارموسيا — تم التثبيت بنجاح ✓', 'Welcome to the Pharmosia app — installed successfully ✓'), 'ok', 'check');
      notify('welcome');
    }
  })();
  if (location.hash === '#install') addEventListener('load', () => setTimeout(open, 400));
})();

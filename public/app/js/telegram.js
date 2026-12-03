/* Pharmosia — Telegram link card (Stage T1), shown in My account → Linked accounts.
   Live accounts only: /api/telegram/status|link|unlink|code|verify on the platform Worker (bot @Pharmoapp).
   Linking: the app asks for a one-use 10-minute link, the person opens the bot and taps Start; the app
   watches the status until the bot confirms. Nothing about Telegram is stored in the browser. */
'use strict';
window.PH_TG = function (H) {
  var S = H.S, L = H.L, ic = H.ic, esc = H.esc, pill = H.pill;
  var st = { loaded: false, loading: false, s: null, link: null, until: 0, timer: 0, busy: '', sure: false, code: '', sent: false, err: '', ok: false };
  function live() { return H.user && H.user.live && window.PH_API; }
  function post(p, b) { return window.PH_API.call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }); }
  function msg(e) {
    return ({ rate_limited: L('محاولات كثيرة. انتظر بضع دقائق ثم أعد المحاولة.', 'Too many tries. Wait a few minutes and try again.'),
      bot_unavailable: L('بوت فارموسيا لا يستجيب الآن. حاول بعد قليل.', 'The Pharmosia bot isn’t responding. Try again shortly.'),
      telegram_disabled: L('الربط مع تيليجرام غير مفعّل حالياً.', 'Telegram linking is turned off for now.'),
      not_linked: L('اربط حسابك أولاً.', 'Link your account first.'),
      bot_blocked: L('أوقفت البوت في تيليجرام. افتحه واضغط «Start» أو «إلغاء الحظر».', 'You stopped the bot in Telegram. Open it and tap Start or Unblock.'),
      send_failed: L('تعذّر إرسال الرمز. حاول مرة أخرى.', 'Couldn’t send the code. Try again.'),
      wrong_code: L('الرمز غير صحيح.', 'That code is wrong.'),
      code_expired: L('انتهت صلاحية الرمز. اطلب رمزاً جديداً.', 'The code expired. Ask for a new one.'),
      too_many_attempts: L('محاولات خاطئة كثيرة. اطلب رمزاً جديداً.', 'Too many wrong tries. Ask for a new one.'),
      invalid_code: L('الرمز ٦ أرقام.', 'The code is 6 digits.') })[e] || L('تعذّر الاتصال. تحقق من الإنترنت.', 'Couldn’t connect. Check your connection.');
  }
  function load(quiet) {
    if (!live() || st.loading) return;
    st.loading = true;
    window.PH_API.call('/api/telegram/status').then(function (r) {
      st.loading = false; st.loaded = true;
      var was = st.s && st.s.linked;
      if (r.ok && r.data) {
        st.s = r.data;
        if (r.data.linked && st.link) { stop(); st.link = null; H.haptic('ok'); H.say('k-green', 'checkc', '<b>' + L('تم ربط تيليجرام', 'Telegram linked') + '</b> ' + L('ستصلك رموز التحقق وتنبيهات الحساب في البوت.', 'Codes and account alerts now arrive in the bot.'), 5000); }
        if (!quiet || was !== r.data.linked) H.render();
      } else if (!quiet) { st.s = { error: (r.data && r.data.error) || 'network' }; H.render(); }
    });
  }
  function stop() { if (st.timer) clearInterval(st.timer); st.timer = 0; }
  function watch() {
    stop();
    st.timer = setInterval(function () {
      if (Date.now() > st.until || location.hash.indexOf('account') < 0) { stop(); if (Date.now() > st.until) { st.link = null; H.render(); } return; }
      if (!document.hidden) load(true);
    }, 3000);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && st.link) load(true); });

  function row() {
    var head = '<span class="soc-tile t-tg" aria-hidden="true">' + ic('btg') + '</span>';
    if (!live()) return '<div class="li">' + head + '<span class="t"><b>' + L('تيليجرام', 'Telegram') + '</b><span>' + L('للرموز وتنبيهات الحساب', 'For codes and account alerts') + '</span></span><button type="button" class="btn sm" data-act="soon">' + L('ربط', 'Connect') + '</button></div>';
    if (!st.loaded) { load(); return '<div class="li">' + head + '<span class="t"><b>' + L('تيليجرام', 'Telegram') + '</b><span>' + L('جارٍ التحقق…', 'Checking…') + '</span></span></div>'; }
    var s = st.s || {}, err = st.err ? '<p class="err" role="alert">' + ic('warn') + esc(st.err) + '</p>' : '';
    if (s.error) return '<div class="li">' + head + '<span class="t"><b>' + L('تيليجرام', 'Telegram') + '</b><span>' + esc(msg(s.error)) + '</span></span><button type="button" class="btn sm" data-act="tg-retry">' + ic('refresh', 's') + L('إعادة', 'Retry') + '</button></div>';
    if (s.linked) {
      var who = s.username ? '@' + s.username : (s.name || L('حسابك', 'your account'));
      return '<div class="tg-card stack" data-key="tg-card"><div class="li">' + head + '<span class="t"><b>' + L('تيليجرام', 'Telegram') + '</b><span class="ltr-auto">' + esc(who) + '</span></span>' +
        (s.blocked ? pill('k-gold', 'warn', L('البوت موقوف', 'Bot stopped')) : pill('k-green', 'check', L('مرتبط', 'Linked'))) + '</div>' +
        (s.blocked ? '<div class="alert k-gold"><span class="ic">' + ic('warn') + '</span><div class="small">' + msg('bot_blocked') + '</div></div>' : '') +
        '<div class="row wrap"><button type="button" class="btn sm" data-act="tg-code"' + (st.busy ? ' disabled' : '') + '>' + ic('key', 's') + L('أرسل رمز اختبار', 'Send a test code') + '</button>' +
        (st.sure ? '<button type="button" class="btn sm danger" data-act="tg-unlink"' + (st.busy ? ' disabled' : '') + '>' + ic('check', 's') + L('تأكيد الفصل', 'Confirm unlink') + '</button><button type="button" class="linkbtn small" data-act="tg-keep">' + L('إلغاء', 'Cancel') + '</button>'
          : '<button type="button" class="linkbtn small" data-act="tg-sure">' + L('فصل الربط', 'Unlink') + '</button>') + '</div>' +
        (st.sent ? '<div class="tg-otp"><label class="lab" for="tg-code">' + L('أدخل الرمز الذي وصلك في البوت', 'Enter the code the bot sent you') + '</label><div class="row"><div class="fld grow">' + ic('lock') + '<input id="tg-code" class="ltr num" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" value="' + esc(st.code) + '" placeholder="••••••"></div><button type="button" class="gbtn sm" data-act="tg-verify"' + (st.busy || st.code.length !== 6 ? ' disabled' : '') + '>' + L('تحقق', 'Verify') + '</button></div></div>' : '') +
        (st.ok ? '<div class="alert k-green"><span class="ic">' + ic('checkc') + '</span><div class="small"><b>' + L('الرمز صحيح.', 'Code accepted.') + '</b> ' + L('التحقق عبر تيليجرام يعمل على حسابك.', 'Telegram verification works on your account.') + '</div></div>' : '') + err +
        '<p class="xs muted">' + ic('shield', 's') + ' ' + L('لن نطلب منك الرمز أبداً في رسالة أو مكالمة. البوت ' + (s.bot ? '@' + esc(s.bot) : '') + ' هو الوحيد الرسمي.', 'We never ask for a code by message or call. ' + (s.bot ? '@' + esc(s.bot) : 'Our bot') + ' is the only official bot.') + '</p></div>';
    }
    if (st.link) {
      var left = Math.max(0, Math.round((st.until - Date.now()) / 60000));
      return '<div class="tg-card stack" data-key="tg-card"><div class="li">' + head + '<span class="t"><b>' + L('أكمل الربط في تيليجرام', 'Finish in Telegram') + '</b><span>' + L('صالح ' + H.n(left || 1) + ' دقائق', 'Valid for ' + (left || 1) + ' min') + '</span></span>' + pill('k-sky', 'clock', L('بانتظار البوت', 'Waiting for the bot')) + '</div>' +
        '<ol class="doc-steps tg-steps"><li><span class="ds-n">1</span>' + L('افتح البوت من الزر أدناه', 'Open the bot with the button below') + '</li><li><span class="ds-n">2</span>' + L('اضغط «Start» أو «ابدأ»', 'Tap Start') + '</li><li><span class="ds-n">3</span>' + L('ارجع هنا، سيتحدث الربط تلقائياً', 'Come back here; it updates on its own') + '</li></ol>' +
        '<div class="row wrap"><a class="tgbtn" href="' + esc(st.link) + '" target="_blank" rel="noopener">' + ic('tg', 's') + L('افتح بوت فارموسيا', 'Open the Pharmosia bot') + '</a><button type="button" class="linkbtn small" data-act="tg-cancel">' + L('إلغاء', 'Cancel') + '</button></div>' + err + '</div>';
    }
    return '<div class="tg-card stack" data-key="tg-card"><div class="li">' + head + '<span class="t"><b>' + L('تيليجرام', 'Telegram') + '</b><span>' + L('رموز التحقق وتنبيهات الحساب عبر بوت فارموسيا الرسمي', 'Codes and account alerts from the official Pharmosia bot') + '</span></span><button type="button" class="tgbtn sm" data-act="tg-link"' + (st.busy ? ' disabled' : '') + '>' + ic('tg', 's') + L('ربط', 'Connect') + '</button></div>' + err + '</div>';
  }
  function click(a) {
    if (!/^tg-/.test(a) || !live()) return false;
    if (a === 'tg-retry') { st.loaded = false; st.s = null; H.render(); return true; }
    if (a === 'tg-sure') { st.sure = true; H.haptic(); H.render(); return true; }
    if (a === 'tg-keep') { st.sure = false; H.render(); return true; }
    if (a === 'tg-cancel') { stop(); st.link = null; st.err = ''; H.render(); return true; }
    if (st.busy) return true;
    st.err = '';
    if (a === 'tg-link') {
      st.busy = 'link'; H.haptic(); H.render();
      post('/api/telegram/link').then(function (r) {
        st.busy = '';
        if (!r.ok || !r.data || !r.data.url) { st.err = msg(r.data && r.data.error); H.haptic('err'); H.render(); return; }
        st.link = r.data.url; st.until = Date.now() + (r.data.expires_in || 600) * 1000; watch(); H.render();
      });
      return true;
    }
    if (a === 'tg-unlink') {
      st.busy = 'unlink'; H.render();
      post('/api/telegram/unlink').then(function (r) {
        st.busy = ''; st.sure = false; st.sent = false; st.ok = false;
        if (!r.ok) { st.err = msg(r.data && r.data.error); H.haptic('err'); H.render(); return; }
        st.s = { linked: false, bot: st.s && st.s.bot }; H.haptic('ok'); H.say('k-green', 'checkc', L('تم فصل تيليجرام عن حسابك.', 'Telegram was unlinked.'), 3500); H.render();
      });
      return true;
    }
    if (a === 'tg-code') {
      st.busy = 'code'; st.ok = false; H.render();
      post('/api/telegram/code').then(function (r) {
        st.busy = '';
        if (!r.ok) { st.err = msg(r.data && r.data.error); if (r.data && r.data.error === 'bot_blocked') load(true); H.haptic('err'); H.render(); return; }
        st.sent = true; st.code = ''; H.haptic('ok'); H.say('k-sky', 'tg', L('أرسلنا الرمز إلى بوت فارموسيا.', 'We sent the code to the Pharmosia bot.'), 3000); H.render('#tg-code');
      });
      return true;
    }
    if (a === 'tg-verify') {
      st.busy = 'verify'; H.render();
      post('/api/telegram/verify', { code: st.code }).then(function (r) {
        st.busy = '';
        if (!r.ok) { st.err = msg(r.data && r.data.error) + (r.data && r.data.left ? ' ' + L('متبقٍّ ' + H.n(r.data.left) + ' محاولات.', r.data.left + ' tries left.') : ''); H.haptic('err'); H.render('#tg-code'); return; }
        st.ok = true; st.sent = false; st.code = ''; H.haptic('ok'); H.render();
      });
      return true;
    }
    return false;
  }
  function input(t) {
    if (t.id !== 'tg-code') return false;
    var v = t.value.replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); }).replace(/\D/g, '').slice(0, 6);
    if (v !== t.value) t.value = v;
    var was = st.code.length === 6; st.code = v;
    if ((v.length === 6) !== was) { var b = document.querySelector('[data-act="tg-verify"]'); if (b) b.disabled = v.length !== 6 || !!st.busy; }
    return true;
  }
  return { row: row, click: click, input: input, refresh: function () { st.loaded = false; } };
};

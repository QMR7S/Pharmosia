/* Pharmosia — Security & devices with the account's real sessions (Batch 1).
   Live accounts read /api/account/sessions and sign devices out with /api/account/sessions/revoke.
   At most 3 devices stay signed in; a new sign-in signs the oldest one out. Nothing here is sample data. */
'use strict';
window.PH_DEV = function (H) {
  var L = H.L, ic = H.ic, esc = H.esc, n = H.n, S = H.S;
  var st = { list: null, max: 3, loading: false, err: false, busy: '', sure: '' };
  function live() { return H.user && H.user.live && window.PH_API; }
  function ago(t) {
    var s = Math.max(0, Date.now() / 1000 - t);
    if (s < 3600) return L('نشط الآن', 'Active now');
    if (s < 86400) { var h = Math.round(s / 3600); return L('قبل ' + n(h) + ' ساعة', h + ' h ago'); }
    var d = Math.round(s / 86400); return d === 1 ? L('أمس', 'Yesterday') : L('قبل ' + n(d) + ' أيام', d + ' days ago');
  }
  function icon(dev) { return /Windows|Mac|Linux|ChromeOS/.test(dev || '') ? 'devices' : 'phone'; }
  function load() {
    if (st.loading) return; st.loading = true;
    window.PH_API.call('/api/account/sessions').then(function (r) {
      st.loading = false;
      if (r.ok && r.data) { st.list = r.data.sessions || []; st.max = r.data.max || 3; st.err = false; } else st.err = true;
      H.render();
    });
  }
  function section() {
    var head = '<section class="card glass stack" data-key="sec"><h2>' + ic('lock') + L('الأمان والأجهزة', 'Security & devices') + '</h2>';
    if (!live()) return null;
    if (!st.list && !st.err) { load(); return head + '<p class="small muted"><span class="spin"></span> ' + L('جارٍ تحميل أجهزتك…', 'Loading your devices…') + '</p></section>'; }
    if (st.err) return head + '<p class="small muted">' + L('تعذّر تحميل الأجهزة.', 'Couldn’t load your devices.') + '</p><button type="button" class="btn sm" data-act="dv-retry">' + ic('refresh', 's') + L('إعادة المحاولة', 'Retry') + '</button></section>';
    var others = st.list.filter(function (x) { return !x.current; });
    return head + st.list.map(function (x) {
      var right = x.current ? H.pill('k-green', 'check', L('هذا الجهاز', 'This device'))
        : st.sure === x.id ? '<button type="button" class="btn sm danger" data-act="dv-out" data-v="' + esc(x.id) + '"' + (st.busy ? ' disabled' : '') + '>' + L('تأكيد', 'Confirm') + '</button>'
        : '<button type="button" class="btn sm" data-act="dv-sure" data-v="' + esc(x.id) + '">' + L('تسجيل خروج', 'Sign out') + '</button>';
      return '<div class="li" data-key="dv-' + esc(x.id) + '"><span class="ic ' + (x.current ? 'k-mint' : 'k-slate') + '">' + ic(icon(x.device)) + '</span><span class="t"><b class="ltr-auto">' + esc(x.device || L('جهاز', 'Device')) + '</b><span>' + (x.current ? L('تستخدمه الآن', 'In use now') : ago(x.last_seen)) + '</span></span>' + right + '</div>';
    }).join('') +
      '<p class="xs muted">' + L('يبقى حسابك مفتوحاً على ' + n(st.max) + ' أجهزة كحد أقصى، والدخول من جهاز جديد يُخرج أقدمها تلقائياً. إن رأيت جهازاً لا تعرفه فسجّل خروجه.', 'Your account stays signed in on up to ' + st.max + ' devices; signing in on a new one signs the oldest out. If you see a device you don’t recognise, sign it out.') + '</p>' +
      (others.length ? (st.sure === 'others' ? '<button type="button" class="btn danger" data-act="dv-out" data-v="others"' + (st.busy ? ' disabled' : '') + '>' + ic('logout', 's') + L('تأكيد الخروج من كل الأجهزة الأخرى', 'Confirm: sign out all other devices') + '</button>' : '<button type="button" class="btn" data-act="dv-sure" data-v="others">' + ic('logout', 's') + L('تسجيل الخروج من كل الأجهزة الأخرى', 'Sign out of all other devices') + '</button>') : '') + '</section>';
  }
  function click(a, v) {
    if (!/^dv-/.test(a) || !live()) return false;
    if (a === 'dv-retry') { st.err = false; st.list = null; H.render(); return true; }
    if (a === 'dv-sure') { st.sure = v; H.haptic(); H.render(); return true; }
    if (a === 'dv-out' && !st.busy) {
      st.busy = v; H.render();
      window.PH_API.call('/api/account/sessions/revoke', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: v }) }).then(function (r) {
        st.busy = ''; st.sure = '';
        if (!r.ok) { H.haptic('err'); H.say('k-red', 'warn', L('تعذّر تسجيل الخروج. حاول مرة أخرى.', 'Couldn’t sign it out. Try again.')); H.render(); return; }
        H.haptic('ok'); H.say('k-green', 'logout', v === 'others' ? L('تم تسجيل الخروج من كل الأجهزة الأخرى.', 'Signed out of all other devices.') : L('تم تسجيل خروج الجهاز.', 'That device was signed out.'), 3000);
        st.list = null; load();
      });
      return true;
    }
    return true;
  }
  return { section: section, click: click };
};

/* Pharmosia — owner's AI models page in live mode (I6b), served by Control (/api/control/ai*).
   Add a model from a ready preset (free ones first) or any OpenAI-compatible API, test it, order the fallback
   chain, switch models off and on, and remove them. Keys are a Cloudflare secret name or pasted once and sealed
   on the server; the page never receives a key back. Everything here sits behind the admin MFA session. */
'use strict';
(function () {
  window.PH_LAI = function (H, LO) {
    var S = H.S, L = H.L, esc = H.esc, ic = H.ic, n = H.n, pill = H.pill;
    function post(p, b) { return window.PH_API.call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), timeout: 30000 }).then(function (r) { LO.guard(r); return r; }); }
    var st = { form: null, busy: false, err: '', del: null, testing: {}, res: {} };
    var KIND = { openai: 'OpenAI-compatible', anthropic: 'Anthropic', gemini: 'Gemini', workers_ai: 'Workers AI' };
    function d() { return LO.ai || null; }
    function presets() { return (d() && d().presets) || []; }
    function presetOf(p) { var host = ''; try { host = p.base_url ? new URL(p.base_url).host : ''; } catch (e) { /* */ } return presets().find(function (x) { return x.kind === p.kind && (p.kind === 'workers_ai' || (x.base_url && host && x.base_url.indexOf(host) >= 0)); }) || null; }
    function ago(t) { return t ? H.ago(t * 1000) : ''; }
    function err(r) {
      var e = r && r.data && r.data.error;
      return ({ invalid_input: L('تحقق من الحقول: الاسم، رقم النموذج، الرابط (https) واسم السر بأحرف كبيرة مثل GEMINI_API_KEY.', 'Check the fields: name, model id, URL (https) and a secret name in capitals like GEMINI_API_KEY.'), key_secret_missing: L('لحفظ مفتاح ملصوق يجب أولاً إضافة السر AI_KEY_SECRET (32 حرفاً أو أكثر) في إعدادات Cloudflare. أو اختر «سر في Cloudflare».', 'To store a pasted key, first add the AI_KEY_SECRET secret (32+ characters) in Cloudflare — or choose “Cloudflare secret”.'), key_required: L('الصق المفتاح.', 'Paste the key.'), too_many: L('الحد ٢٠ نموذجاً.', 'Up to 20 models.'), mfa_required: L('انتهت الجلسة الإدارية. أدخل رمز المصادقة من جديد.', 'The admin session ended. Enter your code again.'), rate_limited: L('طلبات كثيرة. انتظر دقيقة.', 'Too many requests. Wait a minute.') })[e] || L('تعذّر الحفظ. حاول مرة أخرى.', 'Couldn’t save. Try again.');
    }
    var TERR = { auth: ['المفتاح غير صحيح أو بلا صلاحية', 'Key rejected'], rate_limited: ['تجاوز حد المزوّد المجاني الآن', 'Provider limit reached'], model_not_found: ['اسم النموذج غير موجود', 'Model not found'], bad_request: ['المزوّد رفض الطلب', 'Request rejected'], payment_required: ['يحتاج رصيداً لدى المزوّد', 'Needs provider credit'], key_missing: ['المفتاح غير موجود في الخادم', 'Key not found on the server'], binding_missing: ['ربط Workers AI غير مفعّل', 'Workers AI binding missing'], timeout: ['انتهت المهلة', 'Timed out'], network: ['تعذّر الوصول للمزوّد', 'Provider unreachable'], empty_reply: ['رد فارغ', 'Empty reply'] };
    function terr(code) { var k = String(code || '').split(':')[0]; return TERR[k] ? H.tx(TERR[k]) : String(code || ''); }

    function blank(p) {
      p = p || {};
      return { id: null, preset: p.id || 'custom', label: p.label || '', kind: p.kind || 'openai', base_url: p.base_url || '', model: p.model || '', key_mode: p.kind === 'workers_ai' ? 'none' : 'secret', key_ref: p.key_ref || '', key: '', vision: !!p.vision, files: !!p.files, temperature: 0.3, max_tokens: 2048, site: p.site || '', free: !!p.free, step: p.id ? 2 : 1, scope: st.scope0 || 'app' };
    }
    function fromRow(x) { var p = presetOf(x) || {}; return { id: x.id, preset: p.id || 'custom', label: x.label, kind: x.kind, base_url: x.base_url || '', model: x.model, key_mode: x.key_mode, key_ref: x.key_ref || '', key: '', hint: x.key_hint, vision: x.vision, files: x.files, temperature: x.temperature, max_tokens: x.max_tokens, site: p.site || '', free: !!p.free, step: 2, enabled: x.enabled, priority: x.priority, scope: x.scope || 'app' }; }

    /* ---------- page ---------- */
    function page() {
      var D = d(); if (!D) return loading();
      if (D.error) return '<div class="alert k-red"><span class="ic">' + ic('warn') + '</span><div class="small">' + L('تعذّر تحميل النماذج.', 'Couldn’t load the models.') + '</div></div>';
      var list = D.providers || [], live = list.filter(function (x) { return x.enabled && x.key_ready; }), t = D.today || {};
      var head = '<section class="card glass stack la-sum" data-key="la-sum"><div class="row between wrap"><span class="row"><span class="ic ' + (live.length ? 'k-green' : 'k-gold') + '">' + ic('sparkle') + '</span><span><b>' + (live.length ? L('المساعد يعمل بـ ' + n(live.length) + ' نموذج', 'The assistant runs on ' + live.length + ' model' + (live.length > 1 ? 's' : '')) : L('لا يوجد نموذج يعمل بعد', 'No model running yet')) + '</b><span class="xs muted d-block">' + (live.length ? L('إذا فشل الأول ينتقل تلقائياً للتالي حسب الترتيب.', 'If the first fails it moves to the next, in order.') : L('أضف نموذجاً مجانياً (Gemini أو Groq مثلاً) ليعمل المساعد على الخادم. حتى ذلك الحين يعمل بالوضع المحلي.', 'Add a free model (Gemini or Groq, say) to run the assistant on the server. Until then it works in local mode.')) + '</span></span></span>' +
        '<a class="btn sm" href="#assistant">' + ic('msg', 's') + L('جرّب المساعد', 'Try the assistant') + '</a></div>' +
        '<div class="la-kpis"><span><b class="num">' + n(t.calls || 0) + '</b><span class="xs muted">' + L('رد آخر ٢٤ ساعة', 'replies, 24 h') + '</span></span><span><b class="num">' + n(t.users || 0) + '</b><span class="xs muted">' + L('مستخدم', 'users') + '</span></span><span><b class="num">' + (t.calls ? n(Math.round((t.ok || 0) / t.calls * 100)) + '%' : '—') + '</b><span class="xs muted">' + L('نجاح', 'success') + '</span></span><a href="#platform"><b class="num">' + n(D.daily_limit || 0) + '</b><span class="xs muted">' + L('حد يومي للمستخدم', 'daily limit / user') + '</span></a></div></section>';
      var cards = list.length ? '<section class="stack" data-key="la-list"><h2 class="eyebrow">' + L('ترتيب التشغيل', 'Run order') + '</h2>' + list.map(card).join('') + '</section>' : '';
      var add = st.form ? form() : '<button type="button" class="gbtn la-add" data-act="la-new">' + ic('plus', 's') + L('إضافة نموذج ذكاء اصطناعي', 'Add an AI model') + '</button>';
      return '<div class="stack lp la">' + (st.err ? '<p class="err" role="alert">' + ic('warn') + esc(st.err) + '</p>' : '') + head + (st.form && !st.form.id ? add + cards : cards + add) +
        '<p class="xs muted">' + ic('shield', 's') + ' ' + L('المفاتيح لا تظهر هنا أبداً بعد حفظها. لا نخزّن نص المحادثات؛ نسجّل فقط الوقت ونجاح الطلب. كل تعديل يُسجَّل في سجل التدقيق.', 'Keys never come back to this page. Chat text is not stored; only timing and outcome. Every change is audited.') + '</p></div>';
    }
    function card(x, i) {
      var D = d(), sx = (D.stats || []).find(function (s) { return s.provider_id === x.id; }) || {}, p = presetOf(x), testing = st.testing[x.id], res = st.res[x.id];
      var state = !x.enabled ? pill('k-slate', 'pause', L('متوقف', 'Off')) : !x.key_ready ? pill('k-gold', 'key', L('المفتاح غير متاح', 'Key unavailable')) : (res ? !res.ok : x.last_test_ok === 0) ? pill('k-rose', 'warn', L('فشل آخر اختبار', 'Last test failed')) : pill('k-green', 'checkc', L('جاهز', 'Ready'));
      var test = testing ? '<p class="small la-tst">' + ic('clock', 's') + L('يختبر الاتصال…', 'Testing the connection…') + '</p>'
        : res ? '<p class="small la-tst ' + (res.ok ? 'ok' : 'bad') + '">' + ic(res.ok ? 'checkc' : 'xc', 's') + (res.ok ? L('يعمل', 'Works') + ' · <span class="num">' + n(res.ms) + 'ms</span> · <bdi class="la-rep">“' + esc(res.reply || '') + '”</bdi>' : terr(res.error) + (res.note ? ' — <span class="ltr xs">' + esc(res.note) + '</span>' : '')) + '</p>'
        : x.last_test_at ? '<p class="xs muted la-tst">' + ic(x.last_test_ok ? 'checkc' : 'xc', 's') + L('آخر اختبار ', 'Last test ') + ago(x.last_test_at) + (x.last_test_ok ? ' · ' + n(x.last_test_ms) + 'ms' : ' · ' + esc(terr(x.last_test_note))) + '</p>' : '<p class="xs muted la-tst">' + L('لم يُختبر بعد.', 'Not tested yet.') + '</p>';
      var del = st.del === x.id ? '<div class="alert k-red ac-confirm"><span class="ic">' + ic('trash') + '</span><div class="grow small">' + L('حذف «' + esc(x.label) + '»؟ لن يُستخدم بعد الآن.', 'Remove “' + esc(x.label) + '”? It won’t be used any more.') + '</div><div class="row"><button type="button" class="btn sm" data-act="la-delno">' + L('إلغاء', 'Cancel') + '</button><button type="button" class="dbtn sm" data-act="la-delyes" data-v="' + x.id + '">' + L('حذف', 'Remove') + '</button></div></div>' : '';
      var editing = st.form && st.form.id === x.id;
      return '<article class="card glass stack la-card' + (x.enabled ? '' : ' off') + '" data-key="la-' + x.id + '"><div class="row between wrap"><span class="row"><span class="la-rank num">' + n(i + 1) + '</span><span><b dir="auto">' + esc(x.label) + '</b><span class="xs muted d-block"><span class="ltr">' + esc(x.model) + '</span> · ' + KIND[x.kind] + '</span></span></span>' + state + '</div>' +
        '<div class="row wrap la-tags">' + (x.scope === 'bot' ? pill('k-sky', 'tg', L('بوت تيليجرام', 'Telegram bot')) : pill('k-indigo', 'globe', L('التطبيق والموقع', 'App & website'))) + (p && p.free ? pill('k-green', 'gift', L('مجاني', 'Free tier')) : pill('k-slate', 'card', L('مدفوع حسب الاستخدام', 'Pay as you go'))) + (x.vision ? pill('k-sky', 'image', L('يقرأ الصور', 'Images')) : '') + (x.files ? pill('k-indigo', 'file', 'PDF') : '') + pill('k-slate', 'key', x.key_mode === 'secret' ? L('سر: ', 'Secret: ') + '<span class="ltr">' + esc(x.key_ref) + '</span>' : x.key_mode === 'stored' ? L('مفتاح محفوظ ', 'Stored key ') + '<span class="ltr">' + esc(x.key_hint || '') + '</span>' : L('بدون مفتاح', 'No key')) +
        (sx.calls ? '<span class="xs muted">' + L('آخر ٧ أيام: ', 'Last 7 days: ') + n(sx.calls) + L(' طلب · نجاح ', ' calls · ') + n(Math.round((sx.ok || 0) / sx.calls * 100)) + '%' + (sx.avg_ms ? ' · ' + n(sx.avg_ms) + 'ms' : '') + '</span>' : '') + '</div>' + test +
        (editing ? form() : del || '<div class="row wrap la-acts"><button type="button" class="gbtn sm" data-act="la-test" data-v="' + x.id + '"' + (testing ? ' disabled' : '') + '>' + ic('bolt', 's') + L('اختبار', 'Test') + '</button><button type="button" class="btn sm" data-act="la-edit" data-v="' + x.id + '">' + ic('edit', 's') + L('تعديل', 'Edit') + '</button>' +
          '<label class="sw-row la-sw"><span class="sw"><input type="checkbox" data-la-on="' + x.id + '"' + (x.enabled ? ' checked' : '') + '><span class="tr"></span></span><span class="small">' + L('مفعّل', 'On') + '</span></label><span class="grow"></span>' +
          '<button type="button" class="ibtn sm" data-act="la-up" data-v="' + x.id + '" aria-label="' + L('للأعلى', 'Move up') + '"' + (i === 0 ? ' disabled' : '') + '>' + ic('chevu', 's') + '</button><button type="button" class="ibtn sm" data-act="la-down" data-v="' + x.id + '" aria-label="' + L('للأسفل', 'Move down') + '"' + (i === d().providers.length - 1 ? ' disabled' : '') + '>' + ic('chev', 's') + '</button><button type="button" class="ibtn sm" data-act="la-del" data-v="' + x.id + '" aria-label="' + L('حذف', 'Remove') + '">' + ic('trash', 's') + '</button></div>') + '</article>';
    }
    function form() {
      var f = st.form, D = d();
      if (f.step === 1) {
        var ps = presets().slice().sort(function (a, b) { return (b.free - a.free); });
        return '<section class="card glass stack la-form reveal" data-key="la-form"><div class="row between"><h2>' + ic('plus') + L('اختر المزوّد', 'Pick a provider') + '</h2><button type="button" class="ibtn sm" data-act="la-cancel" aria-label="' + L('إغلاق', 'Close') + '">' + ic('x', 's') + '</button></div>' +
          '<div class="la-presets">' + ps.map(function (p) { return '<button type="button" class="la-p" data-act="la-pick" data-v="' + p.id + '"><b>' + esc(p.id === 'custom' ? L('أي API متوافق مع OpenAI', 'Any OpenAI-compatible API') : p.label) + '</b><span class="xs muted ltr">' + esc(p.model || '—') + '</span><span class="row wrap">' + (p.free ? pill('k-green', 'gift', L('مجاني', 'Free')) : p.id === 'custom' ? '' : pill('k-slate', 'card', L('مدفوع', 'Paid'))) + (p.vision ? pill('k-sky', 'image', L('صور', 'Images')) : '') + (p.files ? pill('k-indigo', 'file', 'PDF') : '') + '</span></button>'; }).join('') + '</div>' +
          '<p class="xs muted">' + L('المجانية لها حدود يومية لدى المزوّد؛ أضف أكثر من واحد ليكمل بعضها بعضاً. يمكنك تغيير اسم النموذج لأي إصدار أحدث يقدمه المزوّد.', 'Free tiers have daily limits; add more than one so they back each other up. You can change the model id to any newer version the provider offers.') + '</p></section>';
      }
      var wa = f.kind === 'workers_ai', canStore = D.key_secret_ready;
      function fld(k, lab, ph, dir, type) { return '<div class="field"><label class="lab" for="la-' + k + '">' + lab + '</label><div class="fld"><input id="la-' + k + '" data-la-f="' + k + '" value="' + esc(f[k] == null ? '' : f[k]) + '" placeholder="' + esc(ph || '') + '"' + (dir ? ' dir="' + dir + '"' : '') + (type ? ' type="' + type + '" autocomplete="off"' : '') + ' spellcheck="false"></div></div>'; }
      function chip(k, v, lab) { return '<button type="button" class="chip sm" data-act="la-set" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (String(f[k]) === String(v)) + '">' + lab + '</button>'; }
      return '<section class="card glass stack la-form reveal" data-key="la-form"><div class="row between"><h2>' + ic(f.id ? 'edit' : 'plus') + (f.id ? L('تعديل النموذج', 'Edit model') : L('إعداد ', 'Set up ') + esc(f.label || KIND[f.kind])) + '</h2><button type="button" class="ibtn sm" data-act="la-cancel" aria-label="' + L('إغلاق', 'Close') + '">' + ic('x', 's') + '</button></div>' +
        (f.site ? '<a class="alert k-sky la-site" href="' + esc(f.site) + '" target="_blank" rel="noopener noreferrer"><span class="ic">' + ic('key') + '</span><span class="grow small">' + L('احصل على مفتاح من موقع المزوّد', 'Get a key on the provider’s site') + ' <span class="ltr xs">' + esc(f.site.replace(/^https:\/\//, '')) + '</span></span>' + ic('share', 's') + '</a>' : '') +
        '<div class="set-row ac-row"><span class="grow"><b>' + L('يُستخدم في', 'Used in') + '</b><span class="xs muted d-block">' + L('لكل مكان نماذجه ومفاتيحه المنفصلة.', 'Each place has its own models and keys.') + '</span></span><span class="chips fixed">' + chip('scope', 'app', ic('globe', 's') + L('التطبيق والموقع', 'App & website')) + chip('scope', 'bot', ic('tg', 's') + L('بوت تيليجرام', 'Telegram bot')) + '</span></div>' +
        '<div class="grid g2">' + fld('label', L('الاسم الظاهر', 'Display name'), 'Google Gemini') + fld('model', L('رقم النموذج', 'Model id'), 'gemini-3.5-flash', 'ltr') + '</div>' + modelsBox(f) +
        (wa ? '<p class="xs muted">' + ic('info', 's') + ' ' + (D.workers_ai_ready ? L('ربط Workers AI مفعّل في الخادم.', 'The Workers AI binding is on.') : L('يحتاج إضافة ربط AI في إعدادات العامل عند النشر.', 'Needs the AI binding in the Worker settings at deployment.')) + '</p>' : (f.preset === 'custom' || f.editUrl || !/^https:\/\//.test(f.base_url || '') ? fld('base_url', L('رابط الـ API', 'API base URL'), 'https://…/v1', 'ltr') + '<p class="xs muted">' + ic('info', 's') + ' ' + L('رابط يبدأ بـ https:// — وليس المفتاح. المفتاح لا يُكتب هنا.', 'A link starting with https:// — not the key. The key never goes here.') + '</p>' : '<div class="set-row ac-row"><span class="grow"><b>' + L('رابط الـ API', 'API base URL') + '</b><span class="xs muted d-block ltr">' + esc(f.base_url) + '</span></span><button type="button" class="btn sm" data-act="la-url">' + ic('edit', 's') + L('تغيير', 'Change') + '</button></div>') +
          '<div class="set-row ac-row"><span class="grow"><b>' + L('المفتاح', 'Key') + '</b><span class="xs muted d-block">' + L('«سر Cloudflare» هو الأكثر أماناً: تضيفه بنفسك في إعدادات العامل.', '“Cloudflare secret” is safest: you add it yourself in the Worker settings.') + '</span></span><div class="row wrap">' + chip('key_mode', 'secret', L('سر في Cloudflare', 'Cloudflare secret')) + chip('key_mode', 'stored', L('لصق المفتاح هنا', 'Paste the key here')) + '</div></div>' +
          (f.key_mode === 'secret' ? fld('key_ref', L('اسم السر', 'Secret name'), 'GEMINI_API_KEY', 'ltr') + '<p class="xs muted">' + L('أضفه بالاسم نفسه: Cloudflare ← Workers ← pharmosia ← Settings ← Variables and Secrets.', 'Add it under the same name: Cloudflare → Workers → pharmosia → Settings → Variables and Secrets.') + '</p>'
            : canStore ? fld('key', L('المفتاح', 'API key') + (f.hint ? ' <span class="optl ltr">' + L('محفوظ ', 'saved ') + esc(f.hint) + L(' — اتركه فارغاً للإبقاء عليه', ' — leave empty to keep it') + '</span>' : ''), f.hint ? '••••••••' : 'sk-…', 'ltr', 'password') + '<p class="xs muted">' + ic('lock', 's') + ' ' + L('يُشفَّر في الخادم ولا يُعرض مرة أخرى.', 'Encrypted on the server and never shown again.') + '</p>'
            : '<div class="alert k-gold"><span class="ic">' + ic('lock') + '</span><div class="small">' + L('لصق المفاتيح يحتاج سرّ التشفير AI_KEY_SECRET (٣٢ حرفاً أو أكثر) في إعدادات العامل. حتى ذلك الحين استخدم «سر في Cloudflare».', 'Pasting keys needs the AI_KEY_SECRET encryption secret (32+ characters) in the Worker settings. Until then use “Cloudflare secret”.') + '</div></div>')) +
        '<div class="set-row ac-row"><span class="grow"><b>' + L('القدرات', 'Capabilities') + '</b><span class="xs muted d-block">' + L('فعّلها فقط إذا كان النموذج يدعمها، وإلا ستفشل الطلبات.', 'Only if the model supports them, or requests will fail.') + '</span></span><div class="row wrap"><button type="button" class="chip sm" data-act="la-flip" data-v="vision" aria-pressed="' + !!f.vision + '">' + ic('image', 's') + L('يقرأ الصور', 'Images') + '</button><button type="button" class="chip sm" data-act="la-flip" data-v="files" aria-pressed="' + !!f.files + '">' + ic('file', 's') + 'PDF</button></div></div>' +
        '<div class="set-row ac-row"><span class="grow"><b>' + L('الأسلوب', 'Style') + '</b><span class="xs muted d-block">' + L('الأقل = أدق وأكثر ثباتاً (مناسب للدراسة).', 'Lower = more precise and consistent (good for study).') + '</span></span><div class="row wrap">' + chip('temperature', 0.2, L('دقيق', 'Precise')) + chip('temperature', 0.3, L('متوازن', 'Balanced')) + chip('temperature', 0.6, L('إبداعي', 'Creative')) + '</div></div>' +
        '<div class="set-row ac-row"><span class="grow"><b>' + L('أقصى طول للرد', 'Max reply length') + '</b></span><div class="row wrap">' + chip('max_tokens', 1024, L('قصير', 'Short')) + chip('max_tokens', 2048, L('متوسط', 'Medium')) + chip('max_tokens', 4096, L('طويل', 'Long')) + '</div></div>' +
        '<div class="row wrap"><button type="button" class="btn sm" data-act="la-cancel">' + L('إلغاء', 'Cancel') + '</button><span class="grow"></span><button type="button" class="btn sm" data-act="la-save"' + (st.busy ? ' disabled' : '') + '>' + ic('check', 's') + L('حفظ', 'Save') + '</button><button type="button" class="gbtn sm" data-act="la-save" data-v="test"' + (st.busy ? ' disabled' : '') + '>' + ic('bolt', 's') + L('حفظ واختبار', 'Save & test') + '</button></div></section>';
    }
    // models the provider offers right now (saved connections only), shown inline; tap one to use it
    function modelsBox(f) {
      if (!f.id || f.kind === 'workers_ai') return '';
      var m = st.models && st.models.id === f.id ? st.models : null;
      var head = '<div class="row wrap la-disc"><button type="button" class="btn sm" data-act="la-models"' + (m && m.busy ? ' disabled aria-busy="true"' : '') + '>' + ic('search', 's') + L('اكتشف النماذج المتاحة الآن', 'Discover available models') + '</button><span class="xs muted">' + L('يتحدّث المساعد تلقائياً إلى أقرب نموذج إذا أُوقف النموذج الحالي.', 'If the current model is retired, the assistant switches to the closest one automatically.') + '</span></div>';
      if (!m || m.busy) return head;
      if (!m.ok) return head + '<div class="alert k-gold"><span class="ic">' + ic('warn') + '</span><span class="small">' + L('تعذّر جلب القائمة: ', 'Couldn’t fetch the list: ') + '<span class="ltr">' + esc(m.error || '') + '</span></span></div>';
      return head + (m.suggest ? '<div class="alert k-sky"><span class="ic">' + ic('sparkle') + '</span><span class="small">' + L('النموذج الحالي غير موجود لدى المزوّد. المقترح: ', 'The current model isn’t offered any more. Suggested: ') + '<b class="ltr">' + esc(m.suggest) + '</b></span></div>' : '') +
        '<div class="la-models" role="listbox" aria-label="' + L('النماذج المتاحة', 'Available models') + '">' + m.models.map(function (x) { var on = x === f.model; return '<button type="button" class="chip sm ltr' + (x === m.suggest ? ' sug' : '') + '" role="option" aria-selected="' + on + '" aria-pressed="' + on + '" data-act="la-usemodel" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div>';
    }
    function loading() { return PH_SKEL(3, L('جارٍ التحميل…', 'Loading…')); }

    function reload() { LO.drop(['ai']); if (window.PH_ALIVE) PH_ALIVE.state(true); H.render(); }
    function test(id) {
      st.testing[id] = true; delete st.res[id]; H.render();
      return post('/api/control/ai/test', { id: id }).then(function (r) {
        delete st.testing[id]; st.res[id] = r.ok ? r.data : { ok: false, error: (r.data && r.data.error) || 'network' };
        H.haptic(st.res[id].ok ? 'ok' : 'err'); if (st.res[id].ok) H.say('k-green', 'checkc', L('النموذج يعمل.', 'The model works.'), 2400);
        LO.drop(['ai']); H.render();
      });
    }
    function save(andTest) {
      var f = st.form; if (!f || st.busy) return;
      var b = { scope: f.scope === 'bot' ? 'bot' : 'app', label: (f.label || '').trim(), kind: f.kind, model: (f.model || '').trim(), vision: !!f.vision, files: !!f.files, temperature: +f.temperature, max_tokens: +f.max_tokens };
      if (f.id) { b.id = f.id; b.enabled = f.enabled !== false; b.priority = f.priority; }
      else b.priority = Math.min(99, ((d().providers || []).reduce(function (m, x) { return Math.max(m, x.priority); }, 0)) + 1);
      if (f.kind !== 'workers_ai') { b.base_url = (f.base_url || '').trim(); b.key_mode = f.key_mode; if (f.key_mode === 'secret') b.key_ref = (f.key_ref || '').trim().toUpperCase(); else if ((f.key || '').trim()) b.key = f.key.trim(); }
      else b.key_mode = 'none';
      if (b.base_url != null && !/^https?:\/\/[^\s]+$/.test(b.base_url)) { st.err = L('حقل «رابط الـ API» يجب أن يكون رابطاً يبدأ بـ https:// — لا تضع المفتاح فيه. المفتاح يبقى في Cloudflare فقط.', 'The “API base URL” must be a link starting with https:// — never the key. The key stays in Cloudflare only.'); st.form.editUrl = true; H.haptic('err'); H.render(); return; }
      if (b.key_ref && !/^[A-Z][A-Z0-9_]{2,63}$/.test(b.key_ref)) { st.err = L('«اسم السر» هو الاسم فقط مثل GEMINI_API_KEY، وليس المفتاح نفسه.', 'The “secret name” is just the name, like GEMINI_API_KEY — not the key itself.'); H.haptic('err'); H.render(); return; }
      if (b.label.length < 2 || !b.model) { st.err = L('اكتب الاسم ورقم النموذج.', 'Enter a name and model id.'); H.haptic('err'); H.render(); return; }
      st.busy = true; st.err = ''; H.render();
      post('/api/control/ai/save', b).then(function (r) {
        st.busy = false;
        if (!r.ok) { st.err = err(r); H.haptic('err'); H.render(); return; }
        var id = r.data.provider.id; st.form = null; H.haptic('ok'); H.say('k-green', 'checkc', f.id ? L('حُفظ التعديل.', 'Saved.') : L('أُضيف النموذج.', 'Model added.'), 2400);
        reload(); if (andTest) test(id);
      });
    }
    function click(a, v, b) {
      switch (a) {
        case 'la-new': st.form = blank(); st.err = ''; H.haptic(); H.render(); return true;
        case 'la-pick': var p = presets().find(function (x) { return x.id === v; }); st.form = blank(p); if (v === 'custom') st.form.step = 2; H.haptic(); H.render('#la-' + (p && p.id !== 'custom' && p.key_ref ? 'key_ref' : 'label')); return true;
        case 'la-cancel': st.form = null; st.err = ''; H.render(); return true;
        case 'la-edit': var x = (d().providers || []).find(function (y) { return y.id === v; }); if (x) { st.form = fromRow(x); st.err = ''; H.haptic(); H.render(); } return true;
        case 'la-set': if (st.form) { var k = b.dataset.k; st.form[k] = k === 'key_mode' || k === 'scope' ? v : +v; H.haptic(); H.render(); } return true;
        case 'la-url': if (st.form) { st.form.editUrl = true; H.render('#la-base_url'); } return true;
        case 'la-flip': if (st.form) { st.form[v] = !st.form[v]; H.haptic(); H.render(); } return true;
        case 'la-save': save(v === 'test'); return true;
        case 'la-test': test(v); return true;
        case 'la-models': if (st.form && st.form.id) { var fid = st.form.id; st.models = { id: fid, busy: true }; H.render(); post('/api/control/ai/models', { id: fid }).then(function (r) { st.models = r.ok && r.data && r.data.ok ? { id: fid, ok: true, models: r.data.models, suggest: r.data.suggest } : { id: fid, ok: false, error: (r.data && r.data.error) || 'network' }; H.haptic(st.models.ok ? 'ok' : 'err'); H.render(); }); } return true;
        case 'la-usemodel': if (st.form) { st.form.model = v; H.haptic('ok'); H.render(); } return true;
        case 'la-up': case 'la-down': post('/api/control/ai/move', { id: v, dir: a === 'la-up' ? 'up' : 'down' }).then(function (r) { if (!r.ok) { st.err = err(r); H.render(); return; } H.haptic(); reload(); }); return true;
        case 'la-del': st.del = v; H.haptic(); H.render(); return true;
        case 'la-delno': st.del = null; H.render(); return true;
        case 'la-delyes': st.del = null; post('/api/control/ai/delete', { id: v }).then(function (r) { if (!r.ok) { st.err = err(r); H.render(); return; } H.say('k-sky', 'trash', L('حُذف النموذج.', 'Model removed.'), 2400); reload(); }); return true;
      }
      return false;
    }
    function input(t) { if (t.dataset && t.dataset.laF && st.form) { st.form[t.dataset.laF] = t.value; return true; } return false; }
    function change(t) {
      if (!t.dataset || !t.dataset.laOn) return false;
      var id = t.dataset.laOn, on = t.checked;
      post('/api/control/ai/toggle', { id: id, enabled: on }).then(function (r) { if (!r.ok) { t.checked = !on; st.err = err(r); H.render(); return; } H.haptic(); H.say(on ? 'k-green' : 'k-sky', on ? 'checkc' : 'pause', on ? L('شُغّل النموذج.', 'Model on.') : L('أُوقف النموذج.', 'Model off.'), 2000); reload(); });
      return true;
    }
    function count() { var D = d(); return D && D.providers ? D.providers.filter(function (x) { return x.enabled && x.key_ready; }).length : null; }
    return { page: page, click: click, input: input, change: change, count: count };
  };
})();

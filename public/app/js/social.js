/* Pharmosia — course reviews, comments & questions (Facebook-style replies), the instructor's public page,
   the subscribe steps, and the instructor's own showcase editor (photo, cover, contacts, course cover / channel).
   Server: /api/social/* and /api/img/*. Every rule (access, ownership, moderation) is enforced there. */
'use strict';
(function () {
  window.PH_SOCIAL = function (H) {
    var S = H.S, L = H.L, esc = H.esc, ic = H.ic, n = H.n;
    function A() { return window.PH_API; }
    function get(p) { return A().call(p); }
    function post(p, b) { return A().call(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); }
    var st = { data: {}, busy: false, sort: 'new', kind: 'question', draft: {}, stars: {}, rvOpen: {}, reply: null, more: {}, edit: null, confirm: null, hideFor: null, agree: {}, inst: {}, sc: null, cs: {}, upl: null };
    var RT = { hour: ['خلال ساعة', 'Within an hour'], hours: ['خلال ساعات', 'Within hours'], day: ['خلال يوم', 'Within a day'], days: ['خلال أيام', 'Within days'] };
    var STAR_T = [['سيئ', 'Poor'], ['مقبول', 'Fair'], ['جيد', 'Good'], ['جيد جداً', 'Very good'], ['ممتاز', 'Excellent']];
    var HIDE_R = [['محتوى مسيء', 'Offensive'], ['إعلان أو رابط مشبوه', 'Spam or a suspicious link'], ['معلومات شخصية', 'Personal information'], ['خارج الموضوع', 'Off topic']];
    function T(p) { return S.lang === 'ar' ? p[0] : p[1]; }
    function when(sec) { return sec ? H.ago(sec * 1000) : ''; }
    function ini(s) { return String(s || '؟').replace(/^(د\.|م\.|أ\.|Dr\.?)\s*/i, '').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join(''); }
    function hue(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return ['', 'g2', 'g3', 'g4', 'g5'][Math.abs(h) % 5]; }
    function av(name, size, photo) { return '<span class="av ' + hue(name) + ' ' + (size || 's32') + '" aria-hidden="true">' + (photo ? '<img src="' + esc(photo) + '" alt="" loading="lazy">' : esc(ini(name))) + '</span>'; }
    function starRow(v, cls) { var out = ''; for (var i = 1; i <= 5; i++) out += '<i class="' + (v >= i - 0.25 ? 'on' : v >= i - 0.75 ? 'half' : '') + '">' + ic('star') + '</i>'; return '<span class="sc-stars ' + (cls || '') + '" role="img" aria-label="' + L(v + ' من 5', v + ' of 5') + '">' + out + '</span>'; }
    function fail(r) { H.haptic('err'); var e = r && r.data && r.data.error; H.say('k-red', 'warn', e === 'not_enrolled' ? L('هذا متاح للمشتركين بعد تفعيل الكورس.', 'This is for subscribers once the course is activated.') : e === 'mfa_required' ? L('للإخفاء يلزم التحقق الثنائي من لوحة الإدارة أولاً.', 'Hiding needs a verified admin session first (Control).') : r && r.status === 429 ? L('محاولات كثيرة، انتظر قليلاً.', 'Too many tries, wait a moment.') : e === 'too_long' ? L('النص طويل جداً.', 'That text is too long.') : e === 'invalid_image' ? L('الصورة غير صالحة.', 'That picture isn’t valid.') : e === 'invalid_input' ? L('تحقّق من الحقول المعلَّمة.', 'Check the highlighted fields.') : L('تعذّر الحفظ. تحقّق من الاتصال وأعد المحاولة.', 'Couldn’t save. Check your connection and retry.')); }

    /* ---------- data ---------- */
    function load(cid, force) {
      var d = st.data[cid];
      if (d && !force && (d.loading || d.sort === st.sort)) return d;
      st.data[cid] = Object.assign(d || {}, { loading: true });
      get('/api/social/course?id=' + encodeURIComponent(cid) + '&sort=' + st.sort).then(function (r) {
        st.data[cid] = r.ok ? Object.assign(r.data, { sort: st.sort }) : { error: (r.data && r.data.error) || 'http', sort: st.sort };
        var c = H.course(cid); if (c && r.ok) { c.rc = r.data.summary.count; c.rating = r.data.summary.average || 0; }
        H.render();
      }, function () { st.data[cid] = { error: 'network', sort: st.sort }; H.render(); });
      return st.data[cid];
    }
    function refresh(cid) { var d = st.data[cid]; if (d) d.sort = null; load(cid, true); }

    /* ---------- pieces ---------- */
    function summary(d, compact) {
      var s = d.summary || { count: 0, dist: [0, 0, 0, 0, 0] }, tot = s.count || 0, avg = s.average || 0;
      if (!tot) return '<div class="sc-sum glass card sc-none"><span class="ti">' + ic('star', 'l') + '</span><div class="grow"><b>' + L('لا توجد تقييمات بعد', 'No reviews yet') + '</b><span class="xs muted d-block">' + L('يقيّم الكورس من فعّله فقط، فكل تقييم هنا من طالب حقيقي.', 'Only students who activated the course can rate it, so every review is real.') + '</span></div></div>';
      return '<div class="sc-sum glass card' + (compact ? ' compact' : '') + '"><div class="sc-score"><b class="num">' + avg.toFixed(1) + '</b>' + starRow(avg) + '<span class="xs muted">' + n(tot) + ' ' + L('تقييم', tot === 1 ? 'rating' : 'ratings') + '</span></div><div class="sc-bars">' +
        s.dist.map(function (c, i) { var p = tot ? c / tot * 100 : 0; return '<div class="sc-bar"><span class="num">' + n(5 - i) + '</span>' + ic('star', 's') + '<span class="bar"><i class="' + H.w5(p) + '"></i></span><span class="xs muted num">' + n(c) + '</span></div>'; }).join('') + '</div></div>';
    }
    function composer(key, ph, small) {
      return '<div class="sc-comp' + (small ? ' sm' : '') + '">' + av(H.user.name, small ? 's28' : 's32', H.user.photo) + '<div class="sc-cbox"><textarea data-sc="' + esc(key) + '" rows="' + (small ? 1 : 2) + '" maxlength="1000" dir="auto" placeholder="' + esc(ph) + '">' + esc(st.draft[key] || '') + '</textarea><button type="button" class="sc-send" data-act="sc-post" data-v="' + esc(key) + '" aria-label="' + L('إرسال', 'Send') + '"' + (st.busy ? ' disabled' : '') + '>' + ic('send', 's') + '</button></div></div>';
    }
    function actions(target, x, d, replyKey) {
      var k = target + ':' + x.id, out = '<button type="button" class="sc-a' + (x.liked ? ' on' : '') + '" data-act="sc-like" data-v="' + k + '" aria-pressed="' + !!x.liked + '">' + ic('heart', 's') + (x.likes ? '<span class="num">' + n(x.likes) + '</span>' : L('أعجبني', 'Like')) + '</button>';
      if (replyKey && d.can && d.can.comment) out += '<button type="button" class="sc-a" data-act="sc-reply" data-v="' + replyKey + '">' + ic('msg', 's') + L('ردّ', 'Reply') + '</button>';
      if (target === 'comment' && x.mine) out += '<button type="button" class="sc-a" data-act="sc-edit" data-v="' + x.id + '">' + ic('edit', 's') + L('تعديل', 'Edit') + '</button><button type="button" class="sc-a' + (st.confirm === x.id ? ' warn' : '') + '" data-act="sc-del" data-v="' + x.id + '">' + ic('trash', 's') + (st.confirm === x.id ? L('اضغط للتأكيد', 'Tap to confirm') : L('حذف', 'Delete')) + '</button>';
      if (d.can && d.can.moderate) out += '<button type="button" class="sc-a" data-act="sc-hide" data-v="' + k + '" aria-expanded="' + (st.hideFor === k) + '">' + ic(x.hidden_at ? 'eye' : 'eyeoff', 's') + (x.hidden_at ? L('إظهار', 'Restore') : L('إخفاء', 'Hide')) + '</button>';
      out = '<div class="sc-acts"><span class="xs muted">' + when(x.edited_at || x.updated_at || x.created_at) + (x.edited_at ? ' · ' + L('معدّل', 'edited') : '') + '</span>' + out + '</div>';
      if (st.hideFor === k && !x.hidden_at) out += '<div class="sc-hide chips">' + HIDE_R.map(function (r, i) { return '<button type="button" class="chip sm" data-act="sc-hide-go" data-v="' + k + ':' + i + '">' + T(r) + '</button>'; }).join('') + '</div>';
      return out;
    }
    function bubble(x, d, extra) {
      var badge = (x.by_instructor ? '<span class="sc-badge ins">' + ic('check', 's') + L('الأستاذ', 'Instructor') + '</span>' : '') + (x.kind === 'question' ? '<span class="sc-badge q">' + L('سؤال', 'Question') + '</span>' : '') + (x.hidden_at ? '<span class="sc-badge hid">' + L('مخفي', 'Hidden') + '</span>' : '');
      var body = st.edit === x.id ? '<div class="sc-cbox edit"><textarea data-sc="e:' + x.id + '" rows="2" maxlength="1000" dir="auto">' + esc(st.draft['e:' + x.id] != null ? st.draft['e:' + x.id] : x.body) + '</textarea></div><div class="row sc-erow"><button type="button" class="btn sm" data-act="sc-edit-x">' + L('إلغاء', 'Cancel') + '</button><button type="button" class="gbtn sm" data-act="sc-edit-save" data-v="' + x.id + '">' + L('حفظ', 'Save') + '</button></div>'
        : '<p class="sc-text" dir="auto">' + esc(x.body) + '</p>';
      return '<div class="sc-bub' + (x.by_instructor ? ' ins' : '') + (x.hidden_at ? ' hid' : '') + '"><div class="sc-who"><b>' + esc(x.name) + '</b>' + badge + '</div>' + body + '</div>' + (extra || '');
    }
    function replies(list, d, key, rootName) {
      var open = st.more[key], shown = open || list.length <= 2 ? list : list.slice(-2);
      return '<div class="sc-replies">' + (list.length > shown.length ? '<button type="button" class="sc-more" data-act="sc-more" data-v="' + key + '">' + ic('chev', 's') + L('عرض الردود السابقة (' + n(list.length - shown.length) + ')', 'View earlier replies (' + (list.length - shown.length) + ')') + '</button>' : '') +
        shown.map(function (x) { return '<div class="sc-item reply" data-key="sci-' + x.id + '">' + av(x.name, 's28') + '<div class="grow">' + bubble(x, d) + actions('comment', x, d, key) + '</div></div>'; }).join('') +
        (st.reply === key ? composer('re:' + key, L('اكتب ردّاً على ' + rootName + '…', 'Reply to ' + rootName + '…'), true) : '') + '</div>';
    }

    /* ---------- reviews tab ---------- */
    function reviewForm(cid, d) {
      var mine = d.mine, editing = st.rvOpen[cid] || !mine, sel = st.stars[cid] || (mine && mine.stars) || 0;
      if (!d.can.review) return '<p class="xs muted sc-note">' + ic('lock', 's') + ' ' + (d.can.instructor ? L('هذا كورسك، والتقييم للطلاب المشتركين فقط.', 'This is your course; reviews are for subscribed students.') : L('يمكنك التقييم بعد تفعيل الكورس بكود صحيح.', 'You can review once you activate the course with a valid code.')) + '</p>';
      if (!editing) return '<div class="sc-mine glass card"><div class="row"><b class="grow">' + L('تقييمك', 'Your review') + '</b>' + starRow(mine.stars) + '</div>' + (mine.body ? '<p class="small" dir="auto">' + esc(mine.body) + '</p>' : '') + (mine.hidden ? '<p class="xs muted">' + L('أخفته الإدارة لمخالفته الشروط.', 'Hidden by the team for breaking the rules.') + '</p>' : '') + '<div class="row"><button type="button" class="btn sm" data-act="sc-rv-edit" data-v="' + cid + '">' + ic('edit', 's') + L('تعديل', 'Edit') + '</button><button type="button" class="btn sm' + (st.confirm === 'rv' ? ' warn' : '') + '" data-act="sc-rv-del" data-v="' + cid + '">' + ic('trash', 's') + (st.confirm === 'rv' ? L('اضغط للتأكيد', 'Tap to confirm') : L('حذف', 'Delete')) + '</button></div></div>';
      var key = 'rv:' + cid;
      if (st.draft[key] == null && mine && mine.body) st.draft[key] = mine.body;
      return '<div class="sc-write glass card stack"><b>' + (mine ? L('عدّل تقييمك', 'Edit your review') : L('قيّم الكورس', 'Rate this course')) + '</b><div class="sc-pick" role="radiogroup" aria-label="' + L('عدد النجوم', 'Stars') + '">' +
        [1, 2, 3, 4, 5].map(function (i) { return '<button type="button" role="radio" class="' + (sel >= i ? 'on' : '') + '" data-act="sc-star" data-v="' + cid + ':' + i + '" aria-checked="' + (sel === i) + '" aria-label="' + T(STAR_T[i - 1]) + '">' + ic('star') + '</button>'; }).join('') + '<span class="small muted">' + (sel ? T(STAR_T[sel - 1]) : L('اختر التقييم', 'Pick a rating')) + '</span></div>' +
        '<div class="sc-cbox"><textarea data-sc="' + key + '" rows="3" maxlength="1000" dir="auto" placeholder="' + L('ما الذي أعجبك؟ وما الذي يمكن تحسينه؟ (اختياري)', 'What did you like? What could be better? (optional)') + '">' + esc(st.draft[key] || '') + '</textarea></div>' +
        '<div class="row">' + (mine ? '<button type="button" class="btn sm" data-act="sc-rv-x" data-v="' + cid + '">' + L('إلغاء', 'Cancel') + '</button>' : '') + '<span class="grow"></span><button type="button" class="gbtn sm" data-act="sc-rv-send" data-v="' + cid + '"' + (sel && !st.busy ? '' : ' aria-disabled="true"') + '>' + ic('send', 's') + L('نشر التقييم', 'Post review') + '</button></div></div>';
    }
    function reviewsPane(c) {
      var d = load(c.id);
      if (!d || d.loading && !d.summary) return PH_SKEL(3, L('جارٍ تحميل التقييمات…', 'Loading reviews…'));
      if (d.error) return '<div class="alert k-rose"><span class="ic">' + ic('warn') + '</span><div class="small">' + L('تعذّر تحميل التقييمات.', 'Couldn’t load reviews.') + ' <button type="button" class="linkbtn" data-act="sc-retry" data-v="' + c.id + '">' + L('إعادة المحاولة', 'Retry') + '</button></div></div>';
      var sorts = [['new', L('الأحدث', 'Newest')], ['top', L('الأعلى', 'Highest')], ['low', L('الأقل', 'Lowest')]];
      var list = (d.reviews || []).map(function (r) {
        var key = 'r:' + r.id;
        return '<article class="sc-item rv" data-key="scr-' + r.id + '">' + av(r.name, 's40') + '<div class="grow"><div class="sc-bub rv' + (r.hidden_at ? ' hid' : '') + '"><div class="sc-who"><b>' + esc(r.name) + '</b>' + starRow(r.stars, 'sm') + (r.mine ? '<span class="sc-badge me">' + L('أنت', 'You') + '</span>' : '') + (r.hidden_at ? '<span class="sc-badge hid">' + L('مخفي', 'Hidden') + '</span>' : '') + '</div>' + (r.body ? '<p class="sc-text" dir="auto">' + esc(r.body) + '</p>' : '') + '</div>' +
          actions('review', r, d, key) + (r.replies.length || st.reply === key ? replies(r.replies, d, key, r.name) : '') + '</div></article>';
      }).join('');
      return '<section class="stack sc-pane" data-key="scp-rv">' + summary(d) + reviewForm(c.id, d) +
        (d.reviews && d.reviews.length ? '<div class="row sc-head"><h2 class="grow">' + L('آراء الطلاب', 'What students say') + '</h2><div class="chips fixed">' + sorts.map(function (x) { return '<button type="button" class="chip sm" data-act="sc-sort" data-v="' + c.id + ':' + x[0] + '" aria-pressed="' + (st.sort === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div><div class="sc-list">' + list + '</div>' : '') + '</section>';
    }

    /* ---------- discussion tab ---------- */
    function discussPane(c) {
      var d = load(c.id);
      if (!d || d.loading && !d.threads) return PH_SKEL(3, L('جارٍ تحميل النقاش…', 'Loading the discussion…'));
      if (d.error) return '<div class="alert k-rose"><span class="ic">' + ic('warn') + '</span><div class="small">' + L('تعذّر تحميل النقاش.', 'Couldn’t load the discussion.') + ' <button type="button" class="linkbtn" data-act="sc-retry" data-v="' + c.id + '">' + L('إعادة المحاولة', 'Retry') + '</button></div></div>';
      var top = !d.can.comment ? '<div class="sc-new glass card sc-lock"><span class="ti">' + ic('lock', 'l') + '</span><div class="grow"><b>' + L('النقاش للمشتركين', 'The discussion is for subscribers') + '</b><span class="xs muted d-block">' + L('بعد تفعيل الكورس تستطيع السؤال والتعليق والرد. يمكنك قراءة النقاش الآن.', 'Once you activate the course you can ask, comment and reply. You can read it now.') + '</span></div><button type="button" class="gbtn sm" data-act="ctab" data-v="join">' + ic('key', 's') + L('اشترك', 'Subscribe') + '</button></div>' : d.can.comment ? '<div class="sc-new glass card stack"><div class="chips fixed">' + [['question', ic('help', 's') + L('سؤال للأستاذ', 'Ask the instructor')], ['comment', ic('msg', 's') + L('تعليق', 'Comment')]].map(function (k) { return '<button type="button" class="chip sm" data-act="sc-kind" data-v="' + k[0] + '" aria-pressed="' + (st.kind === k[0]) + '">' + k[1] + '</button>'; }).join('') + '</div>' +
        composer('new:' + c.id, st.kind === 'question' ? L('اكتب سؤالك عن الكورس… (يظهر للجميع)', 'Ask about the course… (public)') : L('شارك رأيك أو ملاحظتك…', 'Share a thought…')) + '<p class="xs muted">' + ic('shield', 's') + ' ' + L('لا تكتب رقم هاتفك أو معلومات الدفع في التعليقات العامة.', 'Don’t post your phone number or payment details in public comments.') + '</p></div>' : '';
      var th = d.threads || [];
      var list = th.length ? th.map(function (t) {
        var key = t.id, answered = t.kind === 'question' && t.replies.some(function (x) { return x.by_instructor; });
        return '<article class="sc-item" data-key="sct-' + t.id + '">' + av(t.name, 's40') + '<div class="grow">' + bubble(t, d, answered ? '<span class="sc-ans">' + ic('checkc', 's') + L('أجاب الأستاذ', 'Answered') + '</span>' : '') + actions('comment', t, d, key) + (t.replies.length || st.reply === key ? replies(t.replies, d, key, t.name) : '') + '</div></article>';
      }).join('') : '<div class="empty glass card mini-empty"><span class="ti">' + ic('msg', 'l') + '</span><h3>' + L('لا أسئلة بعد', 'No questions yet') + '</h3><p class="muted small">' + L('اسأل الأستاذ عن محتوى الكورس أو طريقة الاشتراك، والجواب يظهر للجميع.', 'Ask the instructor about the content or subscribing — answers are public.') + '</p></div>';
      return '<section class="stack sc-pane" data-key="scp-dc">' + top + '<div class="sc-list">' + list + '</div></section>';
    }

    /* ---------- links & contact ---------- */
    var CH = { tgc: ['tg', ['قناة تيليجرام', 'Telegram channel'], 'https://t.me/'], tg: ['tg', ['تيليجرام', 'Telegram'], 'https://t.me/'], wa: ['wa', ['واتساب', 'WhatsApp'], 'https://wa.me/'], ig: ['ig', ['إنستغرام', 'Instagram'], 'https://instagram.com/'], yt: ['yt', ['يوتيوب', 'YouTube'], 'https://youtube.com/@'] };
    function url(k, h) { return CH[k][2] + (k === 'wa' ? String(h).replace(/\D/g, '') : String(h).replace(/^@/, '')); }
    function linkRow(k, h, label, sub) { return '<a class="ch-i ch-' + CH[k][0] + '" href="' + esc(url(k, h)) + '" target="_blank" rel="noopener noreferrer"><span class="ch-ic">' + ic(CH[k][0]) + '</span><span class="grow"><b>' + label + '</b><span class="xs muted ltr d-block" dir="ltr">' + esc(sub || ((k === 'wa' ? '+' : k === 'yt' ? '@' : /^\+/.test(h) ? '' : '@') + h)) + '</span></span>' + ic('link', 's') + '</a>'; }
    function channels(c, d) {
      var lk = (d && d.links) || {}, rows = '';
      if (c && c.tgChannel) rows += linkRow('tgc', c.tgChannel, L('قناة الكورس على تيليجرام', 'Course Telegram channel'), /^\+/.test(c.tgChannel) ? L('رابط دعوة خاص', 'Private invite link') : '');
      if (lk.tgc) rows += linkRow('tgc', lk.tgc, L('قناة الأستاذ العامة', 'Instructor’s public channel'));
      if (lk.tg) rows += linkRow('tg', lk.tg, L('تواصل عبر تيليجرام', 'Message on Telegram'));
      if (lk.wa) rows += linkRow('wa', lk.wa, L('تواصل عبر واتساب', 'Message on WhatsApp'));
      if (lk.ig) rows += linkRow('ig', lk.ig, L('إنستغرام', 'Instagram'));
      if (lk.yt) rows += linkRow('yt', lk.yt, L('يوتيوب', 'YouTube'));
      if (!rows) return '';
      return '<section class="card glass stack" data-key="sc-ch"><h2>' + L('القنوات وحسابات التواصل', 'Channels & contact') + '</h2><div class="ch-list">' + rows + '</div><p class="xs muted">' + L('تفتح في تطبيقاتها خارج فارموسيا. ادفع فقط عبر حساب الأستاذ الظاهر هنا.', 'These open in their own apps. Only pay through the instructor’s account shown here.') + '</p></section>';
    }
    function contactButtons(d, c) {
      var lk = (d && d.links) || {}, msg = L('مرحباً، أرغب بالاشتراك في كورس «' + H.tx(c.t) + '» على فارموسيا. معرّف حسابي: ' + H.user.id, 'Hello, I’d like to subscribe to “' + H.tx(c.t) + '” on Pharmosia. My account ID: ' + H.user.id);
      var out = '';
      if (lk.tg) out += '<a class="tgbtn" href="' + esc(url('tg', lk.tg)) + '" target="_blank" rel="noopener noreferrer">' + ic('tg', 's') + L('تيليجرام', 'Telegram') + '</a>';
      if (lk.wa) out += '<a class="wabtn" href="' + esc(url('wa', lk.wa) + '?text=' + encodeURIComponent(msg)) + '" target="_blank" rel="noopener noreferrer">' + ic('wa', 's') + L('واتساب', 'WhatsApp') + '</a>';
      return out ? '<div class="row wrap sc-cbtns">' + out + '</div>' + (lk.tg ? '<button type="button" class="linkbtn small" data-act="sc-copymsg" data-v="' + esc(msg) + '">' + ic('copy', 's') + L('انسخ رسالة جاهزة للأستاذ', 'Copy a ready message') + '</button>' : '') : '<p class="xs muted">' + L('لم يضف الأستاذ حساب تواصل بعد — استخدم «طلب اشتراك» داخل التطبيق.', 'The instructor hasn’t added a contact account yet — use the in-app request.') + '</p>';
    }

    /* ---------- subscribe steps (live courses) ---------- */
    function joinSteps(c, d, parts) {
      var all = H.lessonsOf(c), prev = all.filter(function (x) { return x.l.p; }), ok = !!st.agree[c.id];
      var rt = d.replyTime && RT[d.replyTime] ? T(RT[d.replyTime]) : '';
      var terms = (d.terms && d.terms.length ? '<ul class="plain-l">' + d.terms.map(function (t) { return '<li>' + ic('check', 's') + esc(H.tx(t)) + '</li>'; }).join('') + '</ul>' : '<p class="xs muted">' + L('لم يكتب الأستاذ شروطاً خاصة؛ تُطبّق شروط فارموسيا العامة.', 'No extra terms from the instructor; Pharmosia’s general terms apply.') + '</p>') +
        '<ul class="plain-l sc-rules"><li>' + ic('key', 's') + L('الكود خاص بحسابك فقط ولا يعمل على حساب آخر.', 'The code works only on your account.') + '</li><li>' + ic('clock', 's') + L('مدة الاشتراك تبدأ من لحظة التفعيل، لا من يوم الدفع.', 'Access starts when you activate, not when you pay.') + '</li><li>' + ic('shield', 's') + L('فارموسيا لا تستلم أي مبلغ؛ ادفع للأستاذ عبر حسابه الظاهر فقط.', 'Pharmosia never takes payment; pay the instructor only via the account shown.') + '</li></ul>';
      function step(i, icon, t, sub, body, cls) { return '<li class="sc-step ' + (cls || '') + '"><span class="sn num">' + n(i) + '</span><div class="grow stack"><div><b>' + ic(icon, 's') + t + '</b>' + (sub ? '<span class="xs muted d-block">' + sub + '</span>' : '') + '</div>' + (body || '') + '</div></li>'; }
      return '<ol class="sc-steps" data-key="scj-' + c.id + '">' +
        step(1, 'play', L('شاهد العيّنات', 'Watch the samples'), prev.length ? L(n(prev.length) + ' محاضرة مجانية قبل الاشتراك', prev.length + ' free lecture' + (prev.length > 1 ? 's' : '') + ' before subscribing') : L('لا توجد عيّنات مجانية لهذا الكورس', 'No free samples for this course'), prev.length ? '<a class="btn sm" href="#lesson-' + c.id + '-' + prev[0].key + '">' + ic('play', 's') + L('شاهد العيّنة', 'Watch the sample') + '</a>' : '', 'done') +
        step(2, 'review', L('اقرأ الشروط', 'Read the terms'), L('شروط الأستاذ لهذا الكورس وقواعد فارموسيا', 'The instructor’s terms and Pharmosia’s rules'), terms + '<label class="chk"><input type="checkbox" data-sc-agree="' + c.id + '"' + (ok ? ' checked' : '') + '><span class="box">' + ic('check', 's') + '</span><span class="t small">' + L('قرأت الشروط وأوافق عليها', 'I’ve read and accept the terms') + '</span></label>', ok ? 'done' : 'now') +
        step(3, 'msg', L('تواصل مع الأستاذ', 'Contact the instructor'), (rt ? L('يردّ عادةً ', 'Usually replies ') + rt : '') + (d.hoursText ? (rt ? ' · ' : '') + esc(d.hoursText) : ''), ok ? contactButtons(d, c) + (parts.req ? '<div class="sc-or"><span class="xs muted">' + L('أو أرسل طلب اشتراك داخل التطبيق', 'Or send an in-app request') + '</span></div>' + parts.req : '') : '<p class="xs muted">' + ic('lock', 's') + ' ' + L('وافق على الشروط أولاً لتظهر طرق التواصل.', 'Accept the terms first to see the contact options.') + '</p>', ok ? 'now' : 'locked') +
        step(4, 'card', L('ادفع للأستاذ', 'Pay the instructor'), L('خارج المنصة بالطريقة التي يحددها (زين كاش، ماستر كارد، أو غيرها)', 'Outside the platform, by the method they choose'), '', ok ? '' : 'locked') +
        step(5, 'unlock', L('فعّل الاشتراك بالكود', 'Activate with your code'), L('يرسل لك الأستاذ كوداً لمدة محددة أو سنوياً أو بلا حدود حسب الاتفاق', 'The instructor sends a code for a set period, a year, or unlimited — as agreed'), parts.code + parts.id, 'sc-code') + '</ol>';
    }

    /* ---------- instructor public page ---------- */
    function loadInst(d) {
      if (!d.uid || st.inst[d.uid]) return st.inst[d.uid];
      st.inst[d.uid] = { loading: true };
      get('/api/social/instructor?id=' + encodeURIComponent(d.uid)).then(function (r) {
        if (!r.ok) { st.inst[d.uid] = { error: true }; H.render(); return; }
        var t = r.data.instructor, img = function (x) { return x ? '/api/img/' + encodeURIComponent(x) : ''; };
        d.photo = img(t.photo_id) || d.photo; d.coverImg = img(t.cover_id); d.bioText = t.bio || ''; d.headline = t.headline || '';
        d.links = { tg: t.telegram || '', tgc: t.telegram_channel || '', wa: t.whatsapp || '', ig: t.instagram || '', yt: t.youtube || '' };
        d.termsText = t.terms || ''; d.terms = String(t.terms || '').split(/\n+/).map(function (x) { return x.replace(/^[-•*\s]+/, '').trim(); }).filter(Boolean).map(function (x) { return [x, x]; });
        d.replyTime = t.reply_time || ''; d.hoursText = t.hours || ''; d.since = t.since || '';
        d.stats = r.data.stats; d.rating = r.data.stats.rating || 0; d.reviews = r.data.stats.reviews || 0; d.students = r.data.stats.students || 0;
        if (window.PH_LIVE) { var docs = {}; docs[d.id] = d; r.data.courses.forEach(function (c) { c.instructor_id = d.uid; c.instructor = H.tx(d.name); var ex = H.course(c.id); if (!ex) H.DB.courses.push(PH_LIVE.mapCourse(c, docs)); else { ex.rating = +c.rating_count ? +c.rating : 0; ex.rc = +c.rating_count || 0; ex.students = +c.students || 0; if (c.cover_id) ex.img = img(c.cover_id); } }); }
        st.inst[d.uid] = { ok: true }; H.render();
      }, function () { st.inst[d.uid] = { error: true }; H.render(); });
      return st.inst[d.uid];
    }
    function doctorPage(d) {
      var s = loadInst(d) || {}, cs = d.courses.map(H.course).filter(Boolean);
      var tab = S.dtab || 'about';
      var head = '<section class="sc-prof glass" data-key="scp-' + d.id + '"><div class="sc-pcover cover ' + d.cover + (d.coverImg ? ' has-img' : '') + '">' + (d.coverImg ? '<img src="' + esc(d.coverImg) + '" alt="">' : '<span class="wave"></span>') + '</div>' +
        '<div class="sc-pbody"><span class="av-wrap">' + H.docAv(d, 's96 ring') + '<span class="verified">' + ic('check') + '</span></span><div class="grow"><h1>' + esc(H.tx(d.name)) + '</h1><p class="muted small">' + esc(d.headline || H.tx(d.title)) + '</p><div class="row wrap"><span class="tag">' + ic('shield', 's') + L('أستاذ معتمد من فارموسيا', 'Pharmosia-approved instructor') + '</span>' + (d.academy ? '<span class="tag">' + ic('building', 's') + esc(d.academy) + '</span>' : '') + '</div></div>' +
        '<div class="row sc-pact">' + contactButtons(d, { t: [L('أحد كورساتك', 'one of your courses'), 'one of your courses'] }).replace(/<button[\s\S]*$/, '') + '<button type="button" class="ibtn" data-act="share" aria-label="' + L('مشاركة', 'Share') + '">' + ic('share') + '</button></div></div></section>';
      var stats = '<div class="fact-strip glass fixed" data-key="sc-pst">' + [['book', n(cs.length), L('كورس', 'courses')], ['users', n(d.students || 0), L('مشترك', 'students')], ['star', d.rating ? d.rating.toFixed(1) : '—', L('التقييم', 'rating')], ['msg', n(d.reviews || 0), L('مراجعة', 'reviews')]].map(function (f) { return '<span class="fs-i">' + ic(f[0], 's') + '<b class="num">' + f[1] + '</b><span class="xs muted">' + f[2] + '</span></span>'; }).join('') + '</div>';
      var tabs = '<div class="tabs-seg c-tabs" data-key="dtabs">' + H.seg('dtab', tab, [['about', ic('info', 's') + L('نبذة', 'About')], ['courses', ic('layers', 's') + L('الكورسات', 'Courses')], ['terms', ic('key', 's') + L('الاشتراك', 'Subscribe')]], 'ctabs') + '</div>';
      var body;
      if (tab === 'courses') body = cs.length ? '<div class="grid g3 cgrid">' + cs.map(H.courseCard).join('') + '</div>' : '<p class="small muted">' + L('لا كورسات منشورة بعد.', 'No published courses yet.') + '</p>';
      else if (tab === 'terms') body = '<section class="card glass stack"><h2>' + L('كيف تشترك مع هذا الأستاذ', 'How to subscribe with this instructor') + '</h2><ol class="sc-steps"><li class="sc-step done"><span class="sn num">' + n(1) + '</span><div class="grow"><b>' + L('اختر الكورس وشاهد عيّناته', 'Pick a course and watch its samples') + '</b></div></li><li class="sc-step now"><span class="sn num">' + n(2) + '</span><div class="grow stack"><b>' + L('اقرأ الشروط ثم تواصل مع الأستاذ', 'Read the terms, then contact the instructor') + '</b>' + contactButtons(d, { t: ['', ''] }).replace(/<button[\s\S]*$/, '') + '</div></li><li class="sc-step"><span class="sn num">' + n(3) + '</span><div class="grow"><b>' + L('ادفع له خارج المنصة واستلم كوداً خاصاً بحسابك', 'Pay them outside the platform and get a code for your account') + '</b></div></li><li class="sc-step"><span class="sn num">' + n(4) + '</span><div class="grow"><b>' + L('فعّل الكود من صفحة الكورس', 'Activate the code on the course page') + '</b></div></li></ol></section>' +
        '<section class="card glass stack"><h2>' + L('شروط الأستاذ', 'Instructor’s terms') + '</h2>' + (d.terms && d.terms.length ? '<ul class="plain-l">' + d.terms.map(function (t) { return '<li>' + ic('check', 's') + esc(H.tx(t)) + '</li>'; }).join('') + '</ul>' : '<p class="xs muted">' + L('تُطبّق شروط فارموسيا العامة.', 'Pharmosia’s general terms apply.') + '</p>') + '<a class="linkbtn small" href="#terms">' + L('شروط فارموسيا العامة', 'Pharmosia general terms') + '</a></section>';
      else body = (s.loading ? PH_SKEL(2, L('جارٍ التحميل…', 'Loading…')) : '') + (d.bioText ? '<section class="card glass stack"><h2>' + L('عن الأستاذ', 'About') + '</h2><p class="prose-p" dir="auto">' + esc(d.bioText) + '</p></section>' : '') + channels(null, d) +
        (cs.length ? '<section class="stack"><div class="sec-h"><h2>' + L('أحدث الكورسات', 'Latest courses') + '</h2></div><div class="hscroll fixed">' + cs.slice(0, 6).map(H.courseCard).join('') + '</div></section>' : '');
      return head + stats + tabs + '<div class="stack" data-key="dp-' + tab + '">' + body + '</div>';
    }

    /* ---------- instructor: own showcase editor ---------- */
    function loadSc() {
      if (st.sc) return st.sc;
      st.sc = { loading: true };
      get('/api/social/showcase').then(function (r) { st.sc = r.ok ? { f: Object.assign({}, r.data.showcase || {}), uid: r.data.user_id } : { error: (r.data && r.data.error) || 'http' }; H.render(); }, function () { st.sc = { error: 'network' }; H.render(); });
      return st.sc;
    }
    function fld(id, icon, label, val, ph, opt) {
      opt = opt || {};
      var bad = st.scErr && st.scErr.indexOf(id) >= 0;
      return '<div class="field' + (bad ? ' bad' : '') + '"><label class="lab" for="sc-f-' + id + '">' + label + '</label><div class="fld">' + ic(icon) + (opt.area ? '<textarea id="sc-f-' + id + '" data-scf="' + id + '" rows="' + (opt.rows || 3) + '" maxlength="' + (opt.max || 500) + '" dir="auto" placeholder="' + esc(ph || '') + '">' + esc(val || '') + '</textarea>' : '<input id="sc-f-' + id + '" data-scf="' + id + '" value="' + esc(val || '') + '" maxlength="' + (opt.max || 80) + '"' + (opt.ltr ? ' class="ltr" dir="ltr"' : ' dir="auto"') + ' placeholder="' + esc(ph || '') + '">') + '</div>' + (opt.hint ? '<span class="xs muted">' + opt.hint + '</span>' : '') + '</div>';
    }
    function picker(kind, label, cur, cls, hint, cid) {
      var src = cur ? '/api/img/' + encodeURIComponent(cur) : '', busy = st.upl === kind + (cid || '');
      return '<div class="sc-pic ' + cls + '"><div class="sc-pic-prev' + (src ? ' has' : '') + '">' + (src ? '<img src="' + esc(src) + '" alt="">' : ic(kind === 'avatar' ? 'user' : 'image', 'l')) + (busy ? '<span class="sc-pic-busy">' + ic('refresh') + '</span>' : '') + '</div><div class="stack grow"><b class="small">' + label + '</b><span class="xs muted">' + hint + '</span><div class="row"><label class="btn sm sc-file">' + ic('upload', 's') + (src ? L('تغيير', 'Change') : L('اختيار صورة', 'Choose a picture')) + '<input type="file" accept="image/jpeg,image/png,image/webp" data-sc-img="' + kind + '"' + (cid ? ' data-cid="' + esc(cid) + '"' : '') + ' hidden></label>' + (src ? '<button type="button" class="btn sm" data-act="sc-img-x" data-v="' + kind + (cid ? ':' + cid : '') + '">' + ic('trash', 's') + L('إزالة', 'Remove') + '</button>' : '') + '</div></div></div>';
    }
    function profileEditor() {
      var s = loadSc();
      if (s.loading) return PH_SKEL(3, L('جارٍ التحميل…', 'Loading…'));
      if (s.error) return '<div class="alert k-rose"><span class="ic">' + ic('warn') + '</span><div class="small">' + (s.error === 'forbidden' ? L('ملفك العام يتاح بعد قبول طلب انضمامك.', 'Your public page opens after your application is approved.') : L('تعذّر التحميل.', 'Couldn’t load.')) + '</div></div>';
      var f = s.f;
      return '<div class="cols wide-side fixed" data-key="sc-ed"><div class="stack">' +
        '<section class="card glass lg stack"><h2>' + ic('image') + L('الصور', 'Pictures') + '</h2>' + picker('avatar', L('الصورة الشخصية', 'Profile photo'), f.photo_id, 'round', L('مربعة، تظهر بجانب اسمك في كل كورس.', 'Square; shown next to your name everywhere.')) + picker('cover', L('صورة الغلاف', 'Cover picture'), f.cover_id, 'wide', L('عريضة (٣:١) أعلى صفحتك العامة.', 'Wide (3:1), at the top of your page.')) + '</section>' +
        '<section class="card glass lg stack"><h2>' + ic('user') + L('التعريف', 'About you') + '</h2>' + fld('headline', 'cap', L('سطر تعريفي', 'Headline'), f.headline, L('مثال: مدرّس الصيدلة السريرية — جامعة بغداد', 'e.g. Clinical pharmacy lecturer'), { max: 120 }) + fld('bio', 'text', L('نبذة عنك', 'Bio'), f.bio, L('خبرتك، طريقة تدريسك، وما يميّز كورساتك.', 'Your experience, teaching style and what makes your courses different.'), { area: true, rows: 5, max: 2000 }) + '</section>' +
        '<section class="card glass lg stack"><h2>' + ic('msg') + L('حسابات التواصل والقنوات', 'Contact & channels') + '</h2>' +
        fld('telegram', 'tg', L('حساب تيليجرام للتواصل', 'Telegram account'), f.telegram, 'dr_name', { ltr: true, max: 64, hint: L('يراسلك عليه الطلاب للاشتراك.', 'Students message you here to subscribe.') }) +
        fld('telegram_channel', 'tg', L('قناة تيليجرام العامة', 'Public Telegram channel'), f.telegram_channel, 't.me/my_channel', { ltr: true, max: 96 }) +
        fld('whatsapp', 'wa', L('رقم واتساب', 'WhatsApp number'), f.whatsapp ? '+' + f.whatsapp : '', '07xx xxx xxxx', { ltr: true, max: 20 }) +
        fld('instagram', 'ig', L('إنستغرام', 'Instagram'), f.instagram, 'username', { ltr: true, max: 64 }) + fld('youtube', 'yt', L('يوتيوب', 'YouTube'), f.youtube, '@channel', { ltr: true, max: 80 }) +
        '<div class="field"><span class="lab">' + L('وقت الرد المعتاد', 'Usual reply time') + '</span><div class="chips fixed">' + Object.keys(RT).map(function (k) { return '<button type="button" class="chip sm" data-act="sc-rt" data-v="' + k + '" aria-pressed="' + (f.reply_time === k) + '">' + T(RT[k]) + '</button>'; }).join('') + '</div></div>' +
        fld('hours', 'clock', L('ساعات التواصل', 'Contact hours'), f.hours, L('مثال: ٤ عصراً – ١٠ مساءً', 'e.g. 4 pm – 10 pm'), { max: 60 }) + '</section>' +
        '<section class="card glass lg stack"><h2>' + ic('review') + L('شروط الاشتراك عندك', 'Your subscription terms') + '</h2>' + fld('terms', 'review', L('سطر لكل شرط', 'One line per term'), f.terms, L('مثال: الاشتراك سنوي من يوم التفعيل\nلا استرداد بعد ٤٨ ساعة', 'e.g. Access is yearly from activation\nNo refunds after 48 hours'), { area: true, rows: 4, max: 1500 }) + '</section>' +
        '</div><aside class="stack sticky"><section class="card glass stack"><b>' + L('معاينة', 'Preview') + '</b><div class="sc-mini"><div class="sc-mini-c cover cv-indigo' + (f.cover_id ? ' has-img' : '') + '">' + (f.cover_id ? '<img src="/api/img/' + esc(f.cover_id) + '" alt="">' : '') + '</div><span class="av s56 ring">' + (f.photo_id ? '<img src="/api/img/' + esc(f.photo_id) + '" alt="">' : esc(ini(H.user.name))) + '</span><b>' + esc(H.user.name) + '</b><span class="xs muted">' + esc(f.headline || '') + '</span></div>' +
        '<button type="button" class="gbtn full" data-act="sc-save"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ التغييرات', 'Save changes') + '</button>' + (s.uid ? '<a class="btn full" href="#doctor-li-' + esc(s.uid) + '">' + ic('eye', 's') + L('صفحتي كما يراها الطلاب', 'My page as students see it') + '</a>' : '') + '</section></aside></div>';
    }
    /* course showcase card inside the studio course editor (any status but archived) */
    function courseShowcase(cid) {
      var c = st.cs[cid];
      if (!c) { st.cs[cid] = { loading: true }; get('/api/social/course-showcase?course_id=' + encodeURIComponent(cid)).then(function (r) { st.cs[cid] = r.ok ? { f: r.data.showcase } : { error: true }; H.render(); }); return ''; }
      if (c.loading || c.error) return '';
      var f = c.f;
      return '<section class="card glass lg stack" data-key="sc-cs"><h2>' + ic('image') + L('واجهة الكورس', 'Course showcase') + '</h2><p class="xs muted">' + L('تظهر للطلاب في صفحة الكورس وبطاقته، ويمكن تعديلها في أي وقت.', 'Shown on the course page and card; you can edit it any time.') + '</p>' +
        picker('course', L('صورة الغلاف', 'Cover picture'), f.cover_id, 'wide169', L('عريضة ١٦:٩ — عنوان واضح وألوان هادئة.', 'Wide 16:9 — a clear title and calm colours.'), cid) +
        fld('cs-tg', 'tg', L('قناة تيليجرام للكورس (اختياري)', 'Course Telegram channel (optional)'), f.tgRaw != null ? f.tgRaw : f.telegram_channel ? (/^\+/.test(f.telegram_channel) ? 't.me/' + f.telegram_channel : '@' + f.telegram_channel) : '', 't.me/+invite  /  @channel', { ltr: true, max: 96, hint: L('تظهر مع معاينة الكورس. رابط دعوة خاص أو قناة عامة.', 'Shown with the course preview. A private invite link or a public channel.') }) +
        fld('cs-out', 'checkc', L('ماذا سيتعلّم الطالب؟ (سطر لكل نقطة)', 'What students will learn (one per line)'), f.outcomes, L('مثال: حساب الجرعات للأطفال', 'e.g. Paediatric dose calculations'), { area: true, rows: 4, max: 1500 }) +
        fld('cs-req', 'info', L('المتطلبات (اختياري)', 'Requirements (optional)'), f.requirements, L('مثال: إكمال مادة الفارماكولوجي ١', 'e.g. Pharmacology 1'), { area: true, rows: 2, max: 800 }) +
        '<button type="button" class="gbtn" data-act="sc-cs-save" data-v="' + esc(cid) + '"' + (st.busy ? ' disabled' : '') + '>' + ic('checkc', 's') + L('حفظ الواجهة', 'Save showcase') + '</button></section>';
    }

    /* ---------- pictures: crop and compress on the device ---------- */
    var SIZES = { avatar: [480, 480], cover: [1500, 500], course: [1280, 720] };
    function compress(file, kind) {
      return new Promise(function (res, rej) {
        var fr = new FileReader();
        fr.onload = function () {
          var im = new Image();
          im.onload = function () {
            var W = SIZES[kind][0], Hh = SIZES[kind][1], r = W / Hh, sw = im.width, sh = im.height, sx = 0, sy = 0;
            if (sw / sh > r) { sx = (sw - sh * r) / 2; sw = sh * r; } else { sy = (sh - sw / r) / 2; sh = sw / r; }
            var sc = Math.min(1, W / sw), cv = document.createElement('canvas'); cv.width = Math.round(sw * sc); cv.height = Math.round(sh * sc);
            var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
            var qv = 0.84, out = cv.toDataURL('image/jpeg', qv);
            while (out.length > 340000 && qv > 0.4) { qv -= 0.08; out = cv.toDataURL('image/jpeg', qv); }
            if (out.length > 340000) { rej(new Error('big')); return; }
            res(out);
          };
          im.onerror = function () { rej(new Error('decode')); };
          im.src = fr.result;
        };
        fr.onerror = function () { rej(new Error('read')); };
        fr.readAsDataURL(file);
      });
    }
    function upload(kind, data, cid) {
      st.upl = kind + (cid || ''); H.render();
      return post('/api/social/image', cid ? { kind: kind, course_id: cid, data: data } : { kind: kind, data: data }).then(function (r) {
        st.upl = null;
        if (!r.ok) { fail(r); H.render(); return; }
        if (cid) { if (st.cs[cid] && st.cs[cid].f) st.cs[cid].f.cover_id = r.data.id; var c = H.course(cid); if (c) c.img = r.data.id ? '/api/img/' + r.data.id : ''; }
        else if (st.sc && st.sc.f) st.sc.f[kind === 'avatar' ? 'photo_id' : 'cover_id'] = r.data.id;
        H.haptic('ok'); H.say('k-green', 'checkc', data ? L('حُفظت الصورة.', 'Picture saved.') : L('أُزيلت الصورة.', 'Picture removed.')); H.render();
      }, function () { st.upl = null; fail(); H.render(); });
    }

    /* ---------- events ---------- */
    function send(key) {
      var text = String(st.draft[key] || '').trim(); if (!text) { H.haptic('err'); var t0 = document.querySelector('[data-sc="' + key + '"]'); if (t0) t0.focus(); return; }
      var m = /^(new|re):(.+)$/.exec(key); if (!m) return;
      var cid, body;
      if (m[1] === 'new') { cid = m[2]; body = { course_id: cid, body: text, kind: st.kind }; }
      else { cid = S.route.id; var rk = m[2]; body = /^r:/.test(rk) ? { course_id: cid, body: text, review_id: rk.slice(2) } : { course_id: cid, body: text, parent_id: rk }; }
      st.busy = true; H.render();
      post('/api/social/comment', body).then(function (r) { st.busy = false; if (!r.ok) { fail(r); H.render(); return; } delete st.draft[key]; if (m[1] === 're') st.reply = null; H.haptic('ok'); refresh(cid); }, function () { st.busy = false; fail(); H.render(); });
    }
    function click(a, v, b) {
      var cid = S.route.id;
      switch (a) {
        case 'sc-retry': refresh(v); return true;
        case 'sc-sort': var sp = v.split(':'); st.sort = sp[1]; H.haptic(); load(sp[0], true); return true;
        case 'sc-kind': st.kind = v; H.haptic(); H.render(); return true;
        case 'sc-star': var p = v.split(':'); st.stars[p[0]] = +p[1]; H.haptic(); H.render(); return true;
        case 'sc-rv-edit': st.rvOpen[v] = true; st.stars[v] = (st.data[v].mine || {}).stars; H.render(); return true;
        case 'sc-rv-x': st.rvOpen[v] = false; H.render(); return true;
        case 'sc-rv-send':
          var stars = st.stars[v] || (st.data[v] && st.data[v].mine && st.data[v].mine.stars); if (!stars) { H.haptic('err'); H.say('k-gold', 'star', L('اختر عدد النجوم أولاً.', 'Pick the number of stars first.')); return true; }
          st.busy = true; H.render();
          post('/api/social/review', { course_id: v, stars: stars, body: String(st.draft['rv:' + v] || '').trim() || null }).then(function (r) { st.busy = false; if (!r.ok) { fail(r); H.render(); return; } st.rvOpen[v] = false; delete st.draft['rv:' + v]; H.haptic('ok'); H.say('k-green', 'star', L('شكراً! نُشر تقييمك.', 'Thanks! Your review is posted.')); refresh(v); }, function () { st.busy = false; fail(); H.render(); });
          return true;
        case 'sc-rv-del':
          if (st.confirm !== 'rv') { st.confirm = 'rv'; H.haptic(); H.render(); setTimeout(function () { if (st.confirm === 'rv') { st.confirm = null; H.render(); } }, 4000); return true; }
          st.confirm = null; post('/api/social/review/delete', { course_id: v }).then(function (r) { if (!r.ok) { fail(r); return; } st.stars[v] = 0; H.haptic('ok'); refresh(v); });
          return true;
        case 'sc-post': send(v); return true;
        case 'sc-reply': st.reply = st.reply === v ? null : v; H.haptic(); H.render(); setTimeout(function () { var t = document.querySelector('[data-sc="re:' + v + '"]'); if (t) t.focus(); }, 30); return true;
        case 'sc-more': st.more[v] = true; H.render(); return true;
        case 'sc-like':
          var lk = v.split(':'), d = st.data[cid], item = null;
          if (d) (d.reviews || []).concat(d.threads || []).forEach(function (x) { if (x.id === lk[1]) item = x; (x.replies || []).forEach(function (y) { if (y.id === lk[1]) item = y; }); });
          var on = !(item && item.liked);
          if (item) { item.liked = on; item.likes = Math.max(0, (item.likes || 0) + (on ? 1 : -1)); H.render(); }
          H.haptic(on ? 'ok' : undefined);
          post('/api/social/like', { target: lk[0], id: lk[1], on: on }).then(function (r) { if (r.ok && item) { item.likes = r.data.likes; H.render(); } else if (!r.ok) { if (item) { item.liked = !on; item.likes += on ? -1 : 1; } fail(r); H.render(); } });
          return true;
        case 'sc-edit': st.edit = v; H.render(); return true;
        case 'sc-edit-x': st.edit = null; H.render(); return true;
        case 'sc-edit-save':
          var tx2 = String(st.draft['e:' + v] || '').trim(); if (!tx2) { st.edit = null; H.render(); return true; }
          post('/api/social/comment/edit', { id: v, body: tx2 }).then(function (r) { if (!r.ok) { fail(r); return; } st.edit = null; delete st.draft['e:' + v]; refresh(cid); });
          return true;
        case 'sc-del':
          if (st.confirm !== v) { st.confirm = v; H.haptic(); H.render(); setTimeout(function () { if (st.confirm === v) { st.confirm = null; H.render(); } }, 4000); return true; }
          st.confirm = null; post('/api/social/comment/delete', { id: v }).then(function (r) { if (!r.ok) { fail(r); return; } H.haptic('ok'); refresh(cid); });
          return true;
        case 'sc-hide':
          var hk = v.split(':'), dd0 = st.data[cid], it = null;
          if (dd0) (dd0.reviews || []).concat(dd0.threads || []).forEach(function (x) { if (x.id === hk[1]) it = x; (x.replies || []).forEach(function (y) { if (y.id === hk[1]) it = y; }); });
          if (it && it.hidden_at) { post('/api/social/hide', { target: hk[0], id: hk[1], hidden: false }).then(function (r) { if (!r.ok) { fail(r); return; } refresh(cid); }); return true; }
          st.hideFor = st.hideFor === v ? null : v; H.render(); return true;
        case 'sc-hide-go':
          var hp = v.split(':');
          post('/api/social/hide', { target: hp[0], id: hp[1], hidden: true, reason: HIDE_R[+hp[2]][0] }).then(function (r) { st.hideFor = null; if (!r.ok) { fail(r); H.render(); return; } H.say('k-slate', 'eyeoff', L('أُخفي من الصفحة.', 'Hidden from the page.')); refresh(cid); });
          return true;
        case 'sc-copymsg': try { navigator.clipboard.writeText(v); } catch (e) { /* */ } H.haptic('ok'); H.say('k-green', 'copy', L('نُسخت الرسالة. الصقها في محادثة الأستاذ.', 'Message copied. Paste it in the chat.')); return true;
        case 'sc-rt': if (st.sc && st.sc.f) { st.sc.f.reply_time = st.sc.f.reply_time === v ? null : v; H.haptic(); H.render(); } return true;
        case 'sc-save':
          var f = st.sc && st.sc.f; if (!f) return true;
          var out = {}; ['headline', 'bio', 'telegram', 'telegram_channel', 'whatsapp', 'instagram', 'youtube', 'hours', 'terms', 'reply_time'].forEach(function (k) { out[k] = f[k] == null ? null : String(f[k]).trim() || null; });
          st.busy = true; st.scErr = null; H.render();
          post('/api/social/showcase', out).then(function (r) { st.busy = false; if (!r.ok) { st.scErr = (r.data && r.data.fields) || []; fail(r); H.render(); return; } H.haptic('ok'); H.say('k-green', 'checkc', L('حُفظ ملفك العام.', 'Your public page is saved.')); st.sc = null; H.render(); }, function () { st.busy = false; fail(); H.render(); });
          return true;
        case 'sc-cs-save':
          var cf = st.cs[v] && st.cs[v].f; if (!cf) return true;
          st.busy = true; st.scErr = null; H.render();
          post('/api/social/course-showcase', { course_id: v, telegram_channel: (cf.tgRaw != null ? cf.tgRaw : cf.telegram_channel || '').trim() || null, outcomes: (cf.outcomes || '').trim() || null, requirements: (cf.requirements || '').trim() || null }).then(function (r) { st.busy = false; if (!r.ok) { st.scErr = ((r.data && r.data.fields) || []).map(function (k) { return { telegram_channel: 'cs-tg', outcomes: 'cs-out', requirements: 'cs-req' }[k]; }); fail(r); H.render(); return; } H.haptic('ok'); H.say('k-green', 'checkc', L('حُفظت واجهة الكورس.', 'Course showcase saved.')); delete st.cs[v]; H.render(); }, function () { st.busy = false; fail(); H.render(); });
          return true;
        case 'sc-img-x': var ix = v.split(':'); upload(ix[0], null, ix[1]); return true;
      }
      return false;
    }
    function input(t) {
      if (t.dataset.sc) { st.draft[t.dataset.sc] = t.value; return true; }
      if (t.dataset.scf) {
        var k = t.dataset.scf;
        if (/^cs-/.test(k)) { var cid = (st.cs && Object.keys(st.cs).find(function (x) { return st.cs[x].f && document.querySelector('[data-act="sc-cs-save"][data-v="' + x + '"]'); })); if (cid) st.cs[cid].f[{ 'cs-tg': 'tgRaw', 'cs-out': 'outcomes', 'cs-req': 'requirements' }[k]] = t.value; return true; }
        if (st.sc && st.sc.f) st.sc.f[k] = t.value;
        return true;
      }
      return false;
    }
    function change(t) {
      if (t.dataset.scAgree) { st.agree[t.dataset.scAgree] = t.checked; H.haptic(); H.render(); return true; }
      if (t.dataset.scImg && t.files && t.files[0]) {
        var file = t.files[0], kind = t.dataset.scImg, cid = t.dataset.cid || null; t.value = '';
        if (file.size > 25 * 1024 * 1024 || (file.type && !/^image\/(jpeg|png|webp)$/.test(file.type))) { H.haptic('err'); H.say('k-red', 'warn', L('اختر صورة JPG أو PNG أو WebP أصغر من ٢٥ ميغابايت.', 'Pick a JPG, PNG or WebP under 25 MB.')); return true; }
        compress(file, kind).then(function (data) { upload(kind, data, cid); }, function () { H.haptic('err'); H.say('k-red', 'warn', L('تعذّرت قراءة الصورة. جرّب صورة أخرى.', 'Couldn’t read that picture. Try another.')); });
        return true;
      }
      return false;
    }
    return { reviewsPane: reviewsPane, discussPane: discussPane, channels: channels, joinSteps: joinSteps, doctorPage: doctorPage, profileEditor: profileEditor, courseShowcase: courseShowcase, summary: function (cid) { var d = st.data[cid]; return d && d.summary ? d.summary : null; }, load: load, click: click, input: input, change: change, starRow: starRow };
  };
})();

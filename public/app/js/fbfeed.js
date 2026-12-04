/* Pharmosia — a lesson's discussion as a social feed (Phase 4, batch 5).
   Everyone subscribed sees the lesson's questions and comments; anyone may reply — the instructor or classmates —
   reply to a reply (named at the top of the reply), like a post or a reply, and hide their own words. The instructor
   sees the same feed in the Studio, with «hide» on every post. Drawn by the student lesson page and the Studio; the
   server checks every rule (/api/lecture/thread|reply|like|hide). */
'use strict';
(function () {
  window.PH_FEED = function (H) {
    var L = H.L, esc = H.esc, ic = H.ic, n = H.n;
    var st = { kind: 'q', draft: '', open: {}, rep: null, filter: 'all', busy: false, data: {} };
    function call(path, body) { return window.PH_API.call(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    function ago(t) {
      var ms = Date.parse(String(t).replace(' ', 'T') + (/Z|[+-]\d\d:?\d\d$/.test(String(t)) ? '' : 'Z')); if (!isFinite(ms)) return '';
      var m = Math.max(1, Math.round((Date.now() - ms) / 60000));
      return m < 60 ? L('قبل ' + n(m) + ' د', m + 'm') : m < 1440 ? L('قبل ' + n(Math.round(m / 60)) + ' س', Math.round(m / 60) + 'h') : m < 43200 ? L('قبل ' + n(Math.round(m / 1440)) + ' يوم', Math.round(m / 1440) + 'd') : new Date(ms).toLocaleDateString(L('ar-IQ', 'en-GB'));
    }
    function av(name, cls) { return '<span class="fd-av' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + esc(String(name || '؟').trim().charAt(0).toUpperCase()) + '</span>'; }
    function reload(lid) {
      return window.PH_API.call('/api/lecture/lesson?id=' + encodeURIComponent(lid)).then(function (r) {
        if (r.ok && r.data) { var d = st.data[lid]; if (d) { d.threads = r.data.threads; d.can_post = r.data.can_post; } else st.data[lid] = r.data; if (window.PH_LLEC && PH_LLEC.state[lid] && typeof PH_LLEC.state[lid] === 'object') PH_LLEC.state[lid].threads = r.data.threads; }
        H.render();
      });
    }
    function fail(r) { st.busy = false; H.haptic('err'); var e = r && r.data && r.data.error; H.say('k-red', 'warn', e === 'daily_limit' ? L('وصلت حدّ اليوم، حاول غداً.', 'Daily limit reached — try tomorrow.') : e === 'rate_limited' ? L('محاولات كثيرة، انتظر دقيقة.', 'Too many attempts — wait a minute.') : L('تعذّر الإرسال. حاول مرة أخرى.', 'Couldn’t send. Try again.'), 3000); H.render(); }

    /* d: the lesson data (/api/lecture/lesson); o: { owner: bool (Studio view), me: name } */
    function render(d, o) {
      o = o || {}; st.data[d.lesson_id] = d;
      var lid = d.lesson_id, th = d.threads || [], owner = !!(o.owner || d.owner), me = o.me || '';
      var unans = function (t) { return t.kind === 'q' && !(t.replies || []).some(function (r) { return r.instructor; }); };
      var counts = { all: th.length, q: th.filter(function (t) { return t.kind === 'q'; }).length, open: th.filter(unans).length, mine: th.filter(function (t) { return t.mine; }).length };
      var list = th.filter(function (t) { return st.filter === 'q' ? t.kind === 'q' : st.filter === 'open' ? unans(t) : st.filter === 'mine' ? t.mine : true; });
      var comp = !owner && d.can_post ? '<div class="fd-comp" data-key="fdc-' + lid + '">' + av(me, 'me') + '<div class="grow stack">' +
        '<div class="fd-kinds" role="radiogroup">' + [['q', 'help', L('سؤال للأستاذ', 'Question')], ['c', 'msg', L('تعليق', 'Comment')]].map(function (k) { return '<button type="button" class="chip" role="radio" data-act="fd-kind" data-v="' + k[0] + '" aria-checked="' + (st.kind === k[0]) + '">' + ic(k[1], 's') + k[2] + '</button>'; }).join('') + '</div>' +
        '<textarea class="fd-in" id="fd-new" data-fd="new" rows="2" maxlength="1000" dir="auto" placeholder="' + (st.kind === 'q' ? L('اكتب سؤالك عن هذه المحاضرة…', 'Ask about this lecture…') : L('شارك تعليقك مع زملائك…', 'Share a comment with classmates…')) + '">' + esc(st.draft) + '</textarea>' +
        '<div class="row"><span class="xs muted grow">' + (st.kind === 'q' ? L('يصل للأستاذ ويراه زملاؤك، ويصلك إشعار بالرد.', 'The instructor and classmates see it; you’re notified of replies.') : L('يراه الأستاذ وزملاؤك في هذه المحاضرة.', 'The instructor and classmates on this lecture see it.')) + '</span><button type="button" class="gbtn sm" data-act="fd-post" data-v="' + esc(lid) + '"' + (st.busy ? ' disabled' : '') + '>' + ic('send', 's') + L('نشر', 'Post') + '</button></div></div></div>'
        : !owner ? '<p class="xs muted">' + ic('lock', 's') + ' ' + L('المشاركة في النقاش للمشتركين في الكورس.', 'Joining the discussion is for course subscribers.') + '</p>' : '';
      var chips = th.length ? '<div class="fd-filters chips fixed">' + [['all', L('الكل', 'All')], ['q', L('الأسئلة', 'Questions')], ['open', owner ? L('بانتظار ردّك', 'Awaiting you') : L('بلا ردّ', 'Unanswered')], ['mine', L('مشاركاتي', 'Mine')]].filter(function (x) { return x[0] !== 'mine' || (!owner && counts.mine); }).map(function (x) { return '<button type="button" class="chip" data-act="fd-filter" data-v="' + x[0] + '" aria-pressed="' + (st.filter === x[0]) + '">' + x[1] + ' <span class="num">' + n(counts[x[0]]) + '</span></button>'; }).join('') + '</div>' : '';
      var feed = list.length ? list.map(function (t) { return post(t, lid, owner); }).join('') : '<div class="fd-empty">' + ic('msg', 'l') + '<b>' + (th.length ? L('لا شيء في هذا التصنيف', 'Nothing in this filter') : owner ? L('لا أسئلة أو تعليقات بعد', 'No questions or comments yet') : L('كن أول من يكتب هنا', 'Be the first to post')) + '</b></div>';
      return '<div class="fd" data-key="fd-' + lid + '">' + comp + chips + '<div class="fd-list">' + feed + '</div></div>';
    }
    function post(t, lid, owner) {
      var rs = t.replies || [], answered = rs.some(function (r) { return r.instructor; }), many = rs.length > 2 && !st.open[t.id], shown = many ? rs.slice(-1) : rs;
      var badge = t.instructor ? '<span class="fd-b t">' + ic('teacher', 's') + L('الأستاذ', 'Instructor') + '</span>' : t.kind === 'q' ? '<span class="fd-b ' + (answered ? 'ok' : 'q') + '">' + (answered ? ic('checkc', 's') + L('أجاب الأستاذ', 'Answered') : ic('help', 's') + L('سؤال', 'Question')) + '</span>' : '';
      var r = st.rep && st.rep.tid === t.id ? st.rep : null;
      return '<article class="fd-post' + (t.hidden ? ' hid' : '') + '" data-key="fdp-' + t.id + '"><div class="fd-row">' + av(t.author, t.instructor ? 't' : '') + '<div class="fd-main"><div class="fd-bub"><div class="fd-who"><b>' + esc(t.author) + '</b>' + (t.mine ? '<em>' + L('أنت', 'You') + '</em>' : '') + badge + '</div><p dir="auto">' + esc(t.body) + '</p></div>' +
        acts('t', t, t.id, owner) + (t.hidden ? '<span class="xs muted">' + ic('eyeoff', 's') + L('مخفي عن الطلاب', 'Hidden from students') + '</span>' : '') + '</div></div>' +
        (rs.length ? '<div class="fd-reps">' + (many ? '<button type="button" class="fd-more" data-act="fd-more" data-v="' + t.id + '">' + ic('msg', 's') + L('عرض كل الردود (' + n(rs.length) + ')', 'View all ' + rs.length + ' replies') + '</button>' : '') + shown.map(function (x) {
          return '<div class="fd-row rep" data-key="fdr-' + x.id + '">' + av(x.author, x.instructor ? 't sm' : 'sm') + '<div class="fd-main"><div class="fd-bub' + (x.instructor ? ' t' : '') + '"><div class="fd-who"><b>' + esc(x.author) + '</b>' + (x.instructor ? '<span class="fd-b t">' + ic('teacher', 's') + L('الأستاذ', 'Instructor') + '</span>' : '') + (x.mine ? '<em>' + L('أنت', 'You') + '</em>' : '') + '</div><p dir="auto">' + (x.to ? '<span class="fd-to">@' + esc(x.to) + '</span> ' : '') + esc(x.body) + '</p></div>' + acts('r', x, t.id, owner) + '</div></div>';
        }).join('') + '</div>' : '') +
        (r ? '<div class="fd-rbox" data-key="fdrb-' + t.id + '">' + av('', 'me sm') + '<div class="grow stack">' + (r.toName ? '<span class="xs muted">' + L('ردّ على ', 'Replying to ') + '<b>@' + esc(r.toName) + '</b> <button type="button" class="fd-link" data-act="fd-rx">' + L('إلغاء', 'Cancel') + '</button></span>' : '') + '<div class="row fixed"><textarea class="fd-in" id="fd-r-' + t.id + '" data-fd="rep" rows="1" maxlength="1000" dir="auto" placeholder="' + (owner ? L('اكتب ردّك كأستاذ…', 'Reply as the instructor…') : L('اكتب ردّاً…', 'Write a reply…')) + '">' + esc(r.text || '') + '</textarea><button type="button" class="gbtn sm fd-send" data-act="fd-send" data-v="' + t.id + '"' + (st.busy ? ' disabled' : '') + ' aria-label="' + L('إرسال', 'Send') + '">' + ic('send', 's') + '</button></div></div></div>' : '') + '</article>';
    }
    function acts(kind, x, tid, owner) {
      return '<div class="fd-acts"><span class="xs muted">' + ago(x.created_at) + '</span>' +
        (x.hidden ? '' : '<button type="button" class="fd-link' + (x.liked ? ' on' : '') + '" data-act="fd-like" data-k="' + kind + '" data-v="' + x.id + '" aria-pressed="' + !!x.liked + '">' + ic('thumbup', 's') + (x.liked ? L('أعجبني', 'Liked') : L('إعجاب', 'Like')) + (x.likes ? ' <span class="num">' + n(x.likes) + '</span>' : '') + '</button>' +
        '<button type="button" class="fd-link" data-act="fd-reply" data-v="' + tid + '"' + (kind === 'r' ? ' data-to="' + x.id + '" data-name="' + esc(x.author) + '"' : '') + '>' + ic('msg', 's') + L('ردّ', 'Reply') + '</button>') +
        (!x.hidden && (owner || x.mine) ? '<button type="button" class="fd-link mute" data-act="fd-hide" data-k="' + kind + '" data-v="' + x.id + '">' + ic('eyeoff', 's') + (owner && !x.mine ? L('إخفاء', 'Hide') : L('حذف', 'Delete')) + '</button>' : '') + '</div>';
    }
    function lidOf(b) { var f = b.closest('.fd'); return f ? f.dataset.key.replace(/^fd-/, '') : ''; }
    function click(a, v, b) {
      if (!/^fd-/.test(a)) return false;
      var lid = lidOf(b);
      switch (a) {
        case 'fd-kind': st.kind = v; H.haptic(); H.render('#fd-new'); return true;
        case 'fd-filter': st.filter = v; H.haptic(); H.render(); return true;
        case 'fd-more': st.open[v] = true; H.render(); return true;
        case 'fd-reply': st.rep = { tid: v, to: b.dataset.to || null, toName: b.dataset.name || null, text: st.rep && st.rep.tid === v ? st.rep.text : '' }; H.haptic(); H.render('#fd-r-' + v); return true;
        case 'fd-rx': if (st.rep) { st.rep.to = null; st.rep.toName = null; } H.render(); return true;
        case 'fd-post':
          var body = st.draft.trim(); if (body.length < 2) { H.haptic('err'); H.say('k-gold', 'warn', L('اكتب سؤالك أو تعليقك أولاً.', 'Write your question or comment first.'), 2000); return true; }
          if (st.busy) return true; st.busy = true; H.render();
          call('/api/lecture/thread', { lesson_id: v, kind: st.kind, body: body }).then(function (r) { if (!r.ok) return fail(r); st.busy = false; st.draft = ''; H.haptic('ok'); H.say('k-green', 'send', st.kind === 'q' ? L('وصل سؤالك للأستاذ، وسيصلك إشعار بالرد.', 'Sent — you’ll be notified of replies.') : L('نُشر تعليقك.', 'Comment posted.'), 2400); reload(v); }, fail);
          return true;
        case 'fd-send':
          var rp = st.rep; if (!rp || rp.tid !== v) return true; var txt = (rp.text || '').trim(); if (!txt) { H.haptic('err'); return true; }
          if (st.busy) return true; st.busy = true; H.render();
          call('/api/lecture/reply', { thread_id: v, body: txt, reply_to: rp.to || null }).then(function (r) { if (!r.ok) return fail(r); st.busy = false; st.rep = null; st.open[v] = true; H.haptic('ok'); reload(lid); }, fail);
          return true;
        case 'fd-like':
          call('/api/lecture/like', { kind: b.dataset.k, id: v }).then(function (r) { if (!r.ok) return fail(r); var d = st.data[lid]; (d && d.threads || []).forEach(function (t) { if (b.dataset.k === 't' && t.id === v) { t.liked = r.data.liked; t.likes = r.data.likes; } (t.replies || []).forEach(function (x) { if (b.dataset.k === 'r' && x.id === v) { x.liked = r.data.liked; x.likes = r.data.likes; } }); }); H.haptic(); H.render(); }, fail);
          return true;
        case 'fd-hide':
          var o = {}; o[b.dataset.k === 't' ? 'thread_id' : 'reply_id'] = v;
          call('/api/lecture/hide', o).then(function (r) { if (!r.ok) return fail(r); H.haptic(); H.say('k-slate', 'eyeoff', L('أُخفي.', 'Hidden.'), 1600); reload(lid); }, fail);
          return true;
      }
      return true;
    }
    function input(t) {
      if (!t.dataset || !t.dataset.fd) return false;
      if (t.dataset.fd === 'new') st.draft = t.value; else if (st.rep) st.rep.text = t.value;
      return true;
    }
    return { render: render, click: click, input: input, state: st };
  };
})();

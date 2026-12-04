/* Pharmosia — organise a course's units and lessons in the Studio (Phase 4, batch 4).
   Drag a unit or a lesson by its handle (finger or mouse), or use ↑ ↓; rename in place; switch the free preview;
   delete. Nothing changes on the server until «Save»: one request (/api/studio/structure) applies it all at once,
   and the server refuses to delete a lesson students have already used. Works for draft and published courses. */
'use strict';
(function () {
  window.PH_LORG = function (H, LS) {
    var S = H.S, L = H.L, esc = H.esc, ic = H.ic, n = H.n;
    var O = null, drag = null;   // O: the working copy for one course
    function start(c) {
      O = { cid: c.course.id, status: c.course.status, del: { s: [], l: [] }, busy: false, err: '',
        order: c.sections.map(function (s) { return { id: s.id, title: s.title, t0: s.title, lessons: c.lessons.filter(function (l) { return l.section_id === s.id; }).sort(function (a, b) { return a.position - b.position; }).map(function (l) { return { id: l.id, title: l.title, t0: l.title, kind: l.kind, p: !!l.preview, p0: !!l.preview, from: s.id }; }) }; }) };
    }
    function active(cid) { return !!(O && O.cid === cid); }
    function findL(id) { for (var i = 0; i < O.order.length; i++) { var j = O.order[i].lessons.findIndex(function (l) { return l.id === id; }); if (j >= 0) return [i, j]; } return null; }
    function findS(id) { return O.order.findIndex(function (s) { return s.id === id; }); }
    function dirty() {
      if (!O) return false;
      if (O.del.s.length || O.del.l.length) return true;
      var c = LS.course[O.cid]; if (!c) return false;
      var was = c.sections.map(function (s) { return s.id + ':' + c.lessons.filter(function (l) { return l.section_id === s.id; }).sort(function (a, b) { return a.position - b.position; }).map(function (l) { return l.id; }).join(','); }).join('|');
      var now = O.order.map(function (s) { return s.id + ':' + s.lessons.map(function (l) { return l.id; }).join(','); }).join('|');
      return was !== now || O.order.some(function (s) { return s.title.trim() !== s.t0 || s.lessons.some(function (l) { return l.title.trim() !== l.t0 || l.p !== l.p0; }); });
    }
    function moveL(id, d) {
      var p = findL(id); if (!p) return;
      var s = O.order[p[0]], l = s.lessons[p[1]];
      if (d < 0 && p[1] === 0) { if (p[0] === 0) return; s.lessons.splice(0, 1); O.order[p[0] - 1].lessons.push(l); return; }
      if (d > 0 && p[1] === s.lessons.length - 1) { if (p[0] === O.order.length - 1) return; s.lessons.pop(); O.order[p[0] + 1].lessons.unshift(l); return; }
      s.lessons.splice(p[1], 1); s.lessons.splice(p[1] + d, 0, l);
    }
    function moveS(id, d) { var i = findS(id), j = i + d; if (i < 0 || j < 0 || j >= O.order.length) return; var x = O.order.splice(i, 1)[0]; O.order.splice(j, 0, x); }
    function kindIc(k) { return { video: 'video', file: 'file', quiz: 'quiz', text: 'text' }[k] || 'video'; }

    function block(c) {
      var co = c.course;
      if (!active(co.id)) {
        if (co.status !== 'draft' && co.status !== 'published') return '';
        return '<button type="button" class="btn sm org-open" data-act="org-start" data-v="' + esc(co.id) + '">' + ic('drag', 's') + L('تنظيم: ترتيب · إعادة تسمية · حذف', 'Organise: order · rename · delete') + '</button>';
      }
      var units = O.order.map(function (s, i) {
        return '<div class="unit glass org-u" data-org-s="' + esc(s.id) + '" data-key="og-' + esc(s.id) + '"><div class="unit-h">' +
          '<button type="button" class="org-h" data-drag="s" data-v="' + esc(s.id) + '" aria-label="' + L('اسحب لترتيب الوحدة', 'Drag to reorder the unit') + '">' + ic('drag', 's') + '</button>' +
          '<span class="unum num">' + n(i + 1) + '</span><input class="org-in grow" data-org-t="' + esc(s.id) + '" value="' + esc(s.title) + '" maxlength="200" aria-label="' + L('عنوان الوحدة', 'Unit title') + '">' +
          '<span class="org-btns"><button type="button" class="ibtn sm" data-act="org-su" data-v="' + esc(s.id) + '" aria-label="' + L('للأعلى', 'Up') + '"' + (i ? '' : ' disabled') + '>' + ic('chevu', 's') + '</button><button type="button" class="ibtn sm" data-act="org-sd" data-v="' + esc(s.id) + '" aria-label="' + L('للأسفل', 'Down') + '"' + (i < O.order.length - 1 ? '' : ' disabled') + '>' + ic('chev', 's') + '</button>' +
          '<button type="button" class="ibtn sm k-rose" data-act="org-sx" data-v="' + esc(s.id) + '" aria-label="' + L('حذف الوحدة', 'Delete unit') + '">' + ic('trash', 's') + '</button></span></div>' +
          '<div class="lrows org-ls" data-org-drop="' + esc(s.id) + '">' + (s.lessons.length ? s.lessons.map(function (l) {
            return '<div class="lrow org-l" data-org-l="' + esc(l.id) + '"><button type="button" class="org-h" data-drag="l" data-v="' + esc(l.id) + '" aria-label="' + L('اسحب لترتيب الدرس', 'Drag to reorder the lesson') + '">' + ic('drag', 's') + '</button>' +
              '<span class="ic k-indigo">' + ic(kindIc(l.kind), 's') + '</span><input class="org-in grow" data-org-t="' + esc(l.id) + '" value="' + esc(l.title) + '" maxlength="200" aria-label="' + L('عنوان الدرس', 'Lesson title') + '">' +
              '<span class="org-btns"><button type="button" class="ibtn sm" data-act="org-lu" data-v="' + esc(l.id) + '" aria-label="' + L('للأعلى', 'Up') + '">' + ic('chevu', 's') + '</button><button type="button" class="ibtn sm" data-act="org-ld" data-v="' + esc(l.id) + '" aria-label="' + L('للأسفل', 'Down') + '">' + ic('chev', 's') + '</button>' +
              '<button type="button" class="ibtn sm' + (l.p ? ' k-green' : '') + '" data-act="org-pv" data-v="' + esc(l.id) + '" aria-pressed="' + l.p + '" title="' + L('معاينة مجانية', 'Free preview') + '" aria-label="' + L('معاينة مجانية', 'Free preview') + '">' + ic(l.p ? 'eye' : 'eyeoff', 's') + '</button>' +
              '<button type="button" class="ibtn sm k-rose" data-act="org-lx" data-v="' + esc(l.id) + '" aria-label="' + L('حذف الدرس', 'Delete lesson') + '">' + ic('trash', 's') + '</button></span></div>';
          }).join('') : '<p class="xs muted org-empty">' + L('وحدة فارغة — اسحب درساً إليها أو احذفها.', 'Empty unit — drag a lesson here or delete it.') + '</p>') + '</div></div>';
      }).join('');
      var gone = O.del.l.length || O.del.s.length ? '<div class="org-gone alert k-rose"><span class="ic">' + ic('trash') + '</span><div class="small grow"><b>' + L('سيُحذف عند الحفظ:', 'Deleted when you save:') + '</b> ' +
        O.del.l.map(function (l) { return '<button type="button" class="chip" data-act="org-undo" data-v="l:' + esc(l.id) + '">' + esc(l.title) + ' ' + ic('refresh', 's') + '</button>'; }).join('') +
        O.del.s.map(function (s) { return '<button type="button" class="chip" data-act="org-undo" data-v="s:' + esc(s.id) + '">' + ic('layers', 's') + esc(s.title) + ' ' + ic('refresh', 's') + '</button>'; }).join('') + '</div></div>' : '';
      var d = dirty();
      return '<div class="org stack" data-key="org"><div class="alert k-indigo"><span class="ic">' + ic('drag') + '</span><div class="small">' + L('اسحب من المقبض أو استخدم الأسهم، وعدّل العناوين مباشرة. لا يتغيّر شيء حتى تضغط «حفظ».', 'Drag by the handle or use the arrows, and edit titles in place. Nothing changes until you press “Save”.') + (O.status === 'published' ? ' ' + L('الكورس منشور: التغييرات تظهر للطلاب فوراً بعد الحفظ، ولا يُحذف درس استخدمه الطلاب.', 'The course is live: changes reach students right after saving, and lessons students used can’t be deleted.') : '') + '</div></div>' +
        units + gone + (O.err ? '<p class="err" role="alert">' + ic('warn') + esc(O.err) + '</p>' : '') +
        '<div class="row org-bar"><button type="button" class="btn" data-act="org-cancel">' + L('إلغاء', 'Cancel') + '</button><span class="grow"></span><button type="button" class="' + (d ? 'gbtn' : 'btn') + '" data-act="org-save"' + (O.busy || !d ? ' disabled' : '') + '>' + ic(O.busy ? 'refresh' : 'checkc', 's') + L('حفظ التنظيم', 'Save') + '</button></div></div>';
    }
    function save() {
      if (!O || O.busy) return;
      var bad = O.order.find(function (s) { return !s.title.trim() || s.lessons.some(function (l) { return !l.title.trim(); }); });
      if (bad) { O.err = L('لا يمكن ترك عنوان فارغ.', 'Titles can’t be empty.'); H.haptic('err'); H.render(); return; }
      if (O.status === 'published' && !O.order.some(function (s) { return s.lessons.length; })) { O.err = L('الكورس المنشور يحتاج درساً واحداً على الأقل.', 'A live course needs at least one lesson.'); H.haptic('err'); H.render(); return; }
      var titles = {}, preview = {};
      O.order.forEach(function (s) { if (s.title.trim() !== s.t0) titles[s.id] = s.title.trim(); s.lessons.forEach(function (l) { if (l.title.trim() !== l.t0) titles[l.id] = l.title.trim(); if (l.p !== l.p0) preview[l.id] = l.p; }); });
      var body = { course_id: O.cid, order: O.order.map(function (s) { return { id: s.id, lessons: s.lessons.map(function (l) { return l.id; }) }; }), titles: titles, preview: preview, delete_sections: O.del.s.map(function (s) { return s.id; }), delete_lessons: O.del.l.map(function (l) { return l.id; }) };
      O.busy = true; O.err = ''; H.render();
      PH_API.call('/api/studio/structure', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) {
        O.busy = false;
        if (!r.ok) {
          var e = r.data && r.data.error;
          O.err = e === 'lesson_has_activity' ? L('لا يمكن حذف «' + (r.data.lesson || '') + '»: استخدمه طلاب (مشاهدة أو تقدّم أو ملاحظات). يمكنك إعادة تسميته أو نقله.', '“' + (r.data.lesson || '') + '” can’t be deleted: students have used it. You can rename or move it.') : e === 'structure_changed' ? L('تغيّر الكورس من جهاز آخر. ألغِ وأعد المحاولة.', 'The course changed on another device. Cancel and try again.') : e === 'published_needs_a_lesson' ? L('الكورس المنشور يحتاج درساً واحداً على الأقل.', 'A live course needs at least one lesson.') : LS.error(r, S.lang);
          H.haptic('err'); H.render(); return;
        }
        var cid = O.cid; O = null; H.haptic('ok');
        LS.loadCourse(cid).then(function () { H.say('k-green', 'checkc', L('حُفظ تنظيم الكورس.', 'Course organisation saved.')); H.render(); if (window.PH_LAUTH_RESET) PH_LAUTH_RESET(); });
      }, function () { O.busy = false; O.err = L('تعذّر الاتصال.', 'Connection failed.'); H.render(); });
    }
    function click(a, v) {
      if (!/^org-/.test(a)) return false;
      if (a === 'org-start') { var c = LS.course[v]; if (c && c.course) { start(c); H.haptic(); H.render(); } return true; }
      if (!O) return true;
      var p;
      switch (a) {
        case 'org-cancel': O = null; H.render(); return true;
        case 'org-save': save(); return true;
        case 'org-su': moveS(v, -1); break;
        case 'org-sd': moveS(v, 1); break;
        case 'org-lu': moveL(v, -1); break;
        case 'org-ld': moveL(v, 1); break;
        case 'org-pv': p = findL(v); if (p) { var l = O.order[p[0]].lessons[p[1]]; l.p = !l.p; } break;
        case 'org-lx': p = findL(v); if (p) { var x = O.order[p[0]].lessons.splice(p[1], 1)[0]; x.home = O.order[p[0]].id; O.del.l.push(x); } break;
        case 'org-sx':
          var i = findS(v); if (i < 0) return true;
          if (O.order[i].lessons.length) { H.haptic('err'); H.say('k-gold', 'warn', L('انقل دروس هذه الوحدة أو احذفها أولاً.', 'Move or delete this unit’s lessons first.'), 3500); return true; }
          O.del.s.push(O.order.splice(i, 1)[0]); break;
        case 'org-undo':
          var k = v.slice(0, 1), id = v.slice(2);
          if (k === 's') { var si = O.del.s.findIndex(function (s) { return s.id === id; }); if (si >= 0) O.order.push(O.del.s.splice(si, 1)[0]); }
          else { var li = O.del.l.findIndex(function (l) { return l.id === id; }); if (li >= 0) { var l2 = O.del.l.splice(li, 1)[0], hs = O.order.find(function (s) { return s.id === l2.home; }) || O.order[0]; if (hs) hs.lessons.push(l2); else O.del.l.splice(li, 0, l2); } }
          break;
        default: return true;
      }
      O.err = ''; H.haptic(); H.render(); return true;
    }
    function input(t) {
      if (!O || !t.dataset || !t.dataset.orgT) return false;
      var id = t.dataset.orgT, i = findS(id), p;
      if (i >= 0) O.order[i].title = t.value; else if ((p = findL(id))) O.order[p[0]].lessons[p[1]].title = t.value;
      var sb = document.querySelector('[data-act="org-save"]'); if (sb) { var d = dirty(); sb.disabled = !d || O.busy; sb.className = d ? 'gbtn' : 'btn'; }
      return true;
    }
    /* drag by the handle: pointer events, so it works with a finger, a pen or a mouse */
    document.addEventListener('pointerdown', function (e) {
      var h = e.target.closest && e.target.closest('[data-drag]'); if (!h || !O) return;
      e.preventDefault();
      drag = { type: h.dataset.drag, id: h.dataset.v, pid: e.pointerId };
      try { h.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      document.documentElement.classList.add('org-dragging');
      mark();
    });
    function mark() { document.querySelectorAll('.org-drag').forEach(function (x) { x.classList.remove('org-drag'); }); if (!drag) return; var el = document.querySelector(drag.type === 's' ? '[data-org-s="' + drag.id + '"]' : '[data-org-l="' + drag.id + '"]'); if (el) el.classList.add('org-drag'); }
    document.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.pid || !O) return;
      var el = document.elementFromPoint(e.clientX, e.clientY); if (!el) return;
      var moved = false;
      if (drag.type === 'l') {
        var row = el.closest('[data-org-l]'), box = el.closest('[data-org-drop]') || (el.closest('[data-org-s]') && el.closest('[data-org-s]').querySelector('[data-org-drop]'));
        var from = findL(drag.id); if (!from) return;
        if (row && row.dataset.orgL !== drag.id) {
          var to = findL(row.dataset.orgL), r = row.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
          var item = O.order[from[0]].lessons.splice(from[1], 1)[0]; to = findL(row.dataset.orgL);
          O.order[to[0]].lessons.splice(to[1] + (after ? 1 : 0), 0, item); moved = true;
        } else if (!row && box) {
          var si = findS(box.dataset.orgDrop);
          if (si >= 0 && si !== from[0]) { var it = O.order[from[0]].lessons.splice(from[1], 1)[0]; var rb = box.getBoundingClientRect(); if (e.clientY > rb.top + rb.height / 2) O.order[si].lessons.push(it); else O.order[si].lessons.unshift(it); moved = true; }
        }
      } else {
        var u = el.closest('[data-org-s]');
        if (u && u.dataset.orgS !== drag.id) { var a = findS(drag.id), b = findS(u.dataset.orgS), ru = u.getBoundingClientRect(); if ((b > a && e.clientY > ru.top + ru.height / 2) || (b < a && e.clientY < ru.top + ru.height / 2)) { var x = O.order.splice(a, 1)[0]; O.order.splice(b, 0, x); moved = true; } }
      }
      if (moved) { H.render(); mark(); if (navigator.vibrate) try { navigator.vibrate(8); } catch (x2) { /* */ } }
    });
    function end() { if (!drag) return; drag = null; document.documentElement.classList.remove('org-dragging'); mark(); H.render(); }
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
    return { block: block, active: active, click: click, input: input };
  };
})();

/* Pharmosia Question Bank — single-file client. No dependencies.
   Data: <script id="qbank-data"> (built from qbank/data by qbank/build.py).
   Progress is kept in localStorage only (key below) and can be reset per chapter, per case or entirely. */
(() => {
"use strict";
const DATA = JSON.parse(document.getElementById("qbank-data").textContent);
const KEY = "pharmosia.qbank.v1";
const $ = (s, r = document) => r.querySelector(s);
const view = $("#view");
const LETTERS = "ABCDEFGH";
const LEVEL = { 1: "أساسي", 2: "متوسط", 3: "متقدم" };
const LEVEL_CHIP = { 1: "mint", 2: "gold", 3: "rose" };

/* ---------- indexes ---------- */
const chapters = [], chapterById = {}, qById = {}, caseById = {};
for (const s of DATA.subjects) for (const c of s.chapters) {
  c.subject = s; chapters.push(c); chapterById[c.id] = c;
  const topicTitle = Object.fromEntries(c.topics.map(t => [t.id, t.title]));
  for (const q of c.questions) { q.chapter = c; q.topicTitle = topicTitle[q.topic] || q.topic; q.ans = [].concat(q.answer); qById[q.id] = q; }
}
for (const k of DATA.cases) caseById[k.id] = k;

/* ---------- persistence ---------- */
function load() { try { return Object.assign({ answers: {}, flags: {}, cases: {}, prefs: {} }, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { return { answers: {}, flags: {}, cases: {}, prefs: {} }; } }
let store = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };

/* ---------- helpers ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// light markup: **bold**, ^{sup}, _{sub}, blank line = paragraph, newline = <br>
function fmt(s) {
  let h = esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\^\{(.+?)\}/g, "<sup>$1</sup>").replace(/_\{(.+?)\}/g, "<sub>$1</sub>");
  return h.split(/\n{2,}/).map(p => "<p>" + p.replace(/\n/g, "<br>") + "</p>").join("");
}
const inl = s => fmt(s).replace(/^<p>|<\/p>$/g, "");
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2200); }
function confirmBox(text, okLabel = "تأكيد") {
  return new Promise(res => {
    const d = $("#dlg"); $("#dlgText").textContent = text; $("#dlgOk").textContent = okLabel;
    d.returnValue = ""; d.showModal(); d.addEventListener("close", () => res(d.returnValue === "ok"), { once: true });
  });
}
function gradeOf(p) {
  if (p >= 90) return ["ممتاز", "var(--ok)"]; if (p >= 80) return ["جيد جداً", "var(--mint)"];
  if (p >= 70) return ["جيد", "var(--cyan)"]; if (p >= 60) return ["متوسط", "var(--gold)"];
  if (p >= 50) return ["مقبول", "var(--warn)"]; return ["يحتاج مراجعة", "var(--bad)"];
}
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const plural = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10) ? few : many;
function chapterStats(c) {
  let done = 0, ok = 0;
  for (const q of c.questions) { const a = store.answers[q.id]; if (a) { done++; if (a.ok) ok++; } }
  return { total: c.questions.length, done, ok };
}
function caseScore(k) {
  const st = store.cases[k.id]?.steps || {}; let got = 0, max = 0, done = 0;
  for (const s of k.steps) { max += s.points; if (st[s.id]) { got += st[s.id].score; done++; } }
  return { got, max, done, n: k.steps.length };
}
function crumbs(items) {
  return `<nav class="crumbs" aria-label="المسار">${items.map((x, i) => (i ? '<span class="sep">‹</span>' : "") + (x[1] ? `<a href="${x[1]}">${esc(x[0])}</a>` : `<span>${esc(x[0])}</span>`)).join("")}</nav>`;
}
function figure(f) {
  if (!f) return "";
  const svg = DATA.figures[f.src];
  if (!svg) return "";
  return `<figure class="fig zoom" data-fig="${esc(f.src)}" title="اضغط للتكبير">${svg}${f.caption ? `<figcaption>${inl(f.caption)}</figcaption>` : ""}</figure>`;
}
const refText = r => esc(DATA.refs[r.split("|")[0]] ? DATA.refs[r.split("|")[0]] + (r.includes("|") ? " — " + r.split("|")[1] : "") : r);

/* ---------- router ---------- */
const routes = [
  [/^#?\/?$/, home],
  [/^#\/s\/([\w-]+)$/, subjectView],
  [/^#\/c\/([\w.-]+)$/, chapterView],
  [/^#\/quiz$/, quizView],
  [/^#\/result$/, resultView],
  [/^#\/cases$/, casesView],
  [/^#\/case\/([\w.-]+)$/, caseView],
  [/^#\/progress$/, progressView],
  [/^#\/search$/, searchView],
];
function route() {
  const h = location.hash || "#/";
  for (const [re, fn] of routes) { const m = h.match(re); if (m) { fn(...m.slice(1)); break; } }
  const nav = h.startsWith("#/case") ? "cases" : h.startsWith("#/progress") ? "progress" : "home";
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === nav));
  view.focus({ preventScroll: true });
}
const go = h => { if (location.hash === h) route(); else location.hash = h; };
window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });

/* ---------- home ---------- */
function home() {
  const totalQ = Object.keys(qById).length, answered = Object.keys(store.answers).filter(id => qById[id]).length;
  const correct = Object.entries(store.answers).filter(([id, a]) => qById[id] && a.ok).length;
  let html = `<section class="hero"><h1>بنك الأسئلة والحالات السريرية — الصيدلة</h1>
    <p>أسئلة اختيار من متعدد مقسّمة إلى مواد وفصول ومواضيع، مع شرح لكل خيار خاطئ وصحيح، وحالات سريرية تُحلّ على دفعات بدرجات. كل سؤال موثّق بمرجعه المعتمد.</p>
    <div class="stats"><div class="stat"><b>${totalQ}</b><span>سؤال</span></div><div class="stat"><b>${chapters.length}</b><span>فصل</span></div>
    <div class="stat"><b>${DATA.cases.length}</b><span>حالة سريرية</span></div><div class="stat"><b>${pct(correct, answered)}%</b><span>دقّتك (${answered} مُجاب)</span></div></div></section>`;
  for (const s of DATA.subjects) {
    const n = s.chapters.reduce((a, c) => a + c.questions.length, 0);
    html += `<div class="sec-h"><h2>${esc(s.title_ar)} <span class="ltr" style="color:var(--muted);font-size:15px;font-weight:600">${esc(s.title)}</span></h2><small>${s.chapters.length} فصول · ${n} سؤال</small></div>
      <p style="color:var(--muted);margin:-4px 0 12px;font-size:14.5px">${esc(s.desc_ar || "")}</p><div class="grid">${s.chapters.map(chapterCard).join("")}</div>`;
  }
  html += `<div class="sec-h"><h2>الحالات السريرية</h2><a class="btn ghost sm" href="#/cases">عرض الكل</a></div><div class="grid">${DATA.cases.slice(0, 3).map(caseCard).join("")}</div>`;
  view.innerHTML = html;
}
function chapterCard(c) {
  const st = chapterStats(c);
  return `<a class="card" href="#/c/${c.id}"><span class="num">CHAPTER ${c.number}</span><h3>${esc(c.title_ar)}</h3><span class="en">${esc(c.title)}</span>
    <div class="prog-row"><div class="bar"><i style="width:${pct(st.done, st.total)}%"></i></div><span class="ltr">${st.done}/${st.total}</span></div>
    <div class="meta"><span class="chip">${c.topics.length} مواضيع</span><span class="chip violet">المرحلة ${esc(c.stage)}</span>${st.done ? `<span class="chip mint">دقة ${pct(st.ok, st.done)}%</span>` : ""}</div></a>`;
}

function subjectView(id) {
  const s = DATA.subjects.find(x => x.id === id); if (!s) return go("#/");
  view.innerHTML = crumbs([["الرئيسية", "#/"], [s.title_ar]]) + `<div class="grid">${s.chapters.map(chapterCard).join("")}</div>`;
}

/* ---------- chapter: choose topics / mode ---------- */
let session = null;
function chapterView(id) {
  const c = chapterById[id]; if (!c) return go("#/");
  const st = chapterStats(c);
  const cnt = t => c.questions.filter(q => q.topic === t).length;
  const prefs = store.prefs;
  view.innerHTML = crumbs([["الرئيسية", "#/"], [c.subject.title_ar, "#/s/" + c.subject.id], ["الفصل " + c.number]]) +
  `<section class="hero"><span class="chip violet">المرحلة ${esc(c.stage)}</span><h1 style="margin-top:8px">${esc(c.title_ar)}</h1><p class="ltr">${esc(c.title)}</p>
    <div class="prog-row" style="margin-top:12px"><div class="bar"><i style="width:${pct(st.done, st.total)}%"></i></div><span>أُجيب ${st.done} من ${st.total} · صحيح ${st.ok}</span></div>
    <p class="ref" style="margin-top:10px">${c.refs.map(refText).join(" · ")}</p></section>
  <div class="panel"><h3>المواضيع</h3><div class="topic-list">${c.topics.map(t => `<label class="tog"><input type="checkbox" name="topic" value="${t.id}" checked><span>${esc(t.title)}</span><span class="c">${cnt(t.id)}</span></label>`).join("")}</div>
    <div class="btns" style="margin-top:10px"><button class="btn ghost sm" data-all="1" type="button">تحديد الكل</button><button class="btn ghost sm" data-all="0" type="button">إلغاء الكل</button></div></div>
  <div class="panel"><h3>المستوى</h3><div class="opts-row">${[1, 2, 3].map(l => `<label class="tog"><input type="checkbox" name="level" value="${l}" checked>${LEVEL[l]}</label>`).join("")}</div></div>
  <div class="panel"><h3>الأسئلة</h3><div class="opts-row">
    <label class="tog"><input type="radio" name="pool" value="all" checked>الكل</label>
    <label class="tog"><input type="radio" name="pool" value="new">غير المُجابة</label>
    <label class="tog"><input type="radio" name="pool" value="wrong">أخطائي فقط</label>
    <label class="tog"><input type="radio" name="pool" value="flag">المُعلَّمة</label></div></div>
  <div class="panel"><h3>طريقة الحل</h3><div class="opts-row" style="align-items:center;gap:14px">
    <div class="seg" role="radiogroup"><button type="button" data-mode="practice" class="${prefs.mode !== "exam" ? "on" : ""}">تدريب — شرح فوري</button><button type="button" data-mode="exam" class="${prefs.mode === "exam" ? "on" : ""}">امتحان — النتيجة بالنهاية</button></div>
    <label class="tog"><input type="checkbox" name="shuffle" ${prefs.shuffle !== false ? "checked" : ""}>خلط الأسئلة والخيارات</label>
    <label class="field">العدد <select name="limit"><option value="0">الكل</option><option>10</option><option>20</option><option>30</option><option>50</option></select></label></div></div>
  <div class="start-bar"><span class="count">سيتم عرض <b id="cnt">0</b> سؤال</span><div class="btns"><button class="btn ghost danger sm" id="resetCh" type="button">تصفير الفصل</button><button class="btn" id="startBtn" type="button">ابدأ</button></div></div>`;
  let mode = prefs.mode === "exam" ? "exam" : "practice";
  const pick = () => {
    const topics = [...view.querySelectorAll("input[name=topic]:checked")].map(i => i.value);
    const levels = [...view.querySelectorAll("input[name=level]:checked")].map(i => +i.value);
    const pool = view.querySelector("input[name=pool]:checked").value;
    return c.questions.filter(q => topics.includes(q.topic) && levels.includes(q.level) &&
      (pool === "all" || (pool === "new" && !store.answers[q.id]) || (pool === "wrong" && store.answers[q.id] && !store.answers[q.id].ok) || (pool === "flag" && store.flags[q.id])));
  };
  const upd = () => { const n = pick().length, lim = +view.querySelector("select[name=limit]").value; $("#cnt").textContent = lim ? Math.min(lim, n) : n; $("#startBtn").disabled = !n; };
  view.addEventListener("change", upd);
  view.querySelectorAll("[data-all]").forEach(b => b.onclick = () => { view.querySelectorAll("input[name=topic]").forEach(i => i.checked = b.dataset.all === "1"); upd(); });
  view.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { mode = b.dataset.mode; view.querySelectorAll("[data-mode]").forEach(x => x.classList.toggle("on", x === b)); });
  $("#startBtn").onclick = () => {
    const shuf = view.querySelector("input[name=shuffle]").checked, lim = +view.querySelector("select[name=limit]").value;
    store.prefs.mode = mode; store.prefs.shuffle = shuf; save();
    let qs = pick(); if (shuf) qs = shuffle(qs); if (lim) qs = qs.slice(0, lim);
    startSession(qs, mode, shuf, { label: c.title_ar, back: "#/c/" + c.id, chapter: c.id });
  };
  $("#resetCh").onclick = async () => {
    if (!await confirmBox(`تصفير كل إجاباتك وعلاماتك في فصل «${c.title_ar}»؟`, "تصفير")) return;
    for (const q of c.questions) { delete store.answers[q.id]; delete store.flags[q.id]; }
    save(); toast("تم تصفير الفصل"); chapterView(id);
  };
  upd();
}

/* ---------- quiz session ---------- */
function startSession(qs, mode, shuf, ctx) {
  session = { ids: qs.map(q => q.id), i: 0, mode, ctx, sel: {}, locked: {}, order: {}, submitted: false };
  for (const q of qs) session.order[q.id] = shuf ? shuffle(q.options.map((_, k) => k)) : q.options.map((_, k) => k);
  go("#/quiz");
}
function quizView() {
  if (!session) return go("#/");
  const s = session, q = qById[s.ids[s.i]], order = s.order[q.id];
  const sel = s.sel[q.id] || [], locked = s.locked[q.id] || (s.mode === "exam" && s.submitted);
  const multi = q.ans.length > 1;
  const nOk = s.ids.filter(id => s.locked[id] && isRight(id)).length, nDone = s.ids.filter(id => s.locked[id]).length;
  const flagged = !!store.flags[q.id];
  let opts = order.map((k, pos) => {
    let cls = "opt", ico = "";
    if (locked) {
      const isAns = q.ans.includes(k), picked = sel.includes(k);
      if (isAns && picked) { cls += " right"; ico = icon("ok"); }
      else if (picked) { cls += " wrong"; ico = icon("bad"); }
      else if (isAns) { cls += multi ? " missed" : " right"; ico = icon("ok"); }
      else cls += " dim";
    } else if (sel.includes(k)) cls += " sel";
    return `<button class="${cls}" type="button" data-k="${k}" ${locked ? "disabled" : ""} aria-pressed="${sel.includes(k)}"><span class="k">${LETTERS[pos]}</span><span class="t">${inl(q.options[k])}</span>${ico}</button>`;
  }).join("");
  view.innerHTML = crumbs([["الرئيسية", "#/"], [s.ctx.label, s.ctx.back], [s.mode === "exam" ? "امتحان" : "تدريب"]]) +
  `<div class="quiz-head"><span class="pos">Q ${s.i + 1} / ${s.ids.length}</span>
    ${s.mode === "practice" ? `<span class="score">صحيح <b>${nOk}</b> من <b>${nDone}</b></span>` : `<span class="score">مُجاب <b>${Object.keys(s.sel).filter(id => s.sel[id].length).length}</b> / <b>${s.ids.length}</b></span>`}</div>
  <div class="bar" style="margin-bottom:14px"><i style="width:${pct(s.i + 1, s.ids.length)}%"></i></div>
  <article class="qcard">
    <div class="qtags"><span class="chip ltr">${esc(q.id)}</span><span class="chip ltr">${esc(q.topicTitle)}</span><span class="chip ${LEVEL_CHIP[q.level]}">${LEVEL[q.level]}</span>${multi ? '<span class="chip violet">اختر كل ما ينطبق</span>' : ""}
      <button class="chip flag-btn ${flagged ? "on" : ""}" id="flagBtn" type="button" title="علّم للمراجعة">${flagged ? "★ مُعلَّم" : "☆ علّم"}</button></div>
    <div class="stem">${fmt(q.q)}</div>${q.figure ? figure(q.figure) : ""}
    ${multi && !locked ? '<p class="multi-hint">اختر كل الإجابات الصحيحة ثم اضغط «تحقق».</p>' : ""}
    <div class="options">${opts}</div>
    ${!locked && (multi || s.mode === "exam") ? "" : ""}
    ${locked ? explainBox(q, sel, order) : ""}
  </article>
  <div class="quiz-nav">
    <button class="btn ghost" id="prevBtn" type="button" ${s.i === 0 ? "disabled" : ""}>→ السابق</button>
    ${!locked && multi && s.mode === "practice" ? `<button class="btn" id="checkBtn" type="button" ${sel.length ? "" : "disabled"}>تحقق</button>` : ""}
    ${s.i < s.ids.length - 1 ? `<button class="btn ${locked || s.mode === "exam" ? "" : "ghost"}" id="nextBtn" type="button">التالي ←</button>`
      : s.mode === "exam" && !s.submitted ? `<button class="btn" id="finishBtn" type="button">تسليم الامتحان</button>` : `<button class="btn" id="finishBtn" type="button">النتيجة</button>`}
  </div>
  <div class="navgrid" aria-label="الأسئلة">${s.ids.map((id, n) => {
    let c = n === s.i ? "cur" : ""; if (s.locked[id]) c += isRight(id) ? " ok" : " bad"; else if (s.sel[id]?.length) c += " ans";
    if (store.flags[id]) c += " flag"; return `<button type="button" class="${c}" data-go="${n}">${n + 1}</button>`; }).join("")}</div>`;

  view.querySelectorAll(".opt:not(:disabled)").forEach(b => b.onclick = () => {
    const k = +b.dataset.k; let cur = s.sel[q.id] || [];
    if (multi) cur = cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]; else cur = [k];
    s.sel[q.id] = cur;
    if (s.mode === "practice" && !multi) lock(q.id);
    quizView();
  });
  $("#checkBtn") && ($("#checkBtn").onclick = () => { lock(q.id); quizView(); });
  $("#prevBtn").onclick = () => { s.i--; quizView(); window.scrollTo(0, 0); };
  $("#nextBtn") && ($("#nextBtn").onclick = () => { s.i++; quizView(); window.scrollTo(0, 0); });
  $("#finishBtn") && ($("#finishBtn").onclick = async () => {
    if (s.mode === "exam" && !s.submitted) {
      const un = s.ids.filter(id => !(s.sel[id] || []).length).length;
      if (un && !await confirmBox(`بقي ${un} ${plural(un, "سؤال", "سؤالان", "أسئلة", "سؤالاً")} بدون إجابة. تسليم الامتحان؟`, "تسليم")) return;
      s.submitted = true; s.ids.forEach(id => lock(id));
    }
    go("#/result");
  });
  $("#flagBtn").onclick = () => { if (store.flags[q.id]) delete store.flags[q.id]; else store.flags[q.id] = 1; save(); quizView(); };
  view.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { s.i = +b.dataset.go; quizView(); });
  bindFigures();
}
function isRight(id) { return sameSet(session.sel[id] || [], qById[id].ans); }
function lock(id) {
  const s = session; if (s.locked[id]) return; s.locked[id] = true;
  const sel = s.sel[id] || []; if (!sel.length) return; // unanswered in exam: not recorded
  store.answers[id] = { sel, ok: sameSet(sel, qById[id].ans), t: Date.now() }; save();
}
function icon(t) { return t === "ok" ? '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="var(--ok)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="var(--bad)" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'; }
function explainBox(q, sel, order) {
  const right = sameSet(sel, q.ans), none = !sel.length, letter = k => LETTERS[order.indexOf(k)];
  const wrongPicked = sel.filter(k => !q.ans.includes(k));
  let head = none ? `<div class="ex-head bad">لم تتم الإجابة</div>` : right ? `<div class="ex-head ok">${icon("ok")} إجابة صحيحة</div>` : `<div class="ex-head bad">${icon("bad")} إجابة خاطئة</div>`;
  let body = "";
  if (wrongPicked.length) body += wrongPicked.map(k => `<div class="ex-block"><h4 class="bad">لماذا (${letter(k)}) خطأ؟</h4><div class="txt">${fmt(q.rationale[k])}</div></div>`).join("");
  body += q.ans.map(k => `<div class="ex-block"><h4 class="ok">الإجابة الصحيحة (${letter(k)}): <span class="ltr">${inl(q.options[k])}</span></h4><div class="txt">${fmt(q.rationale[k])}</div></div>`).join("");
  if (q.pearl) body += `<div class="ex-block pearl"><h4>نقطة مهمة للحفظ</h4><div class="txt">${fmt(q.pearl)}</div></div>`;
  body += `<details class="all-ex"><summary>شرح جميع الخيارات</summary><ol type="A">${order.map(k => `<li class="${q.ans.includes(k) ? "c" : ""}"><b>${inl(q.options[k])}</b> — ${inl(q.rationale[k])}</li>`).join("")}</ol></details>`;
  body += `<p class="ref">${refText(q.ref)}</p>`;
  return `<div class="explain">${head}<div class="ex-body">${body}</div></div>`;
}

/* ---------- results ---------- */
function resultView() {
  if (!session) return go("#/");
  const s = session, rows = {}; let ok = 0;
  for (const id of s.ids) { const q = qById[id], r = isRight(id); if (r) ok++; const t = rows[q.topicTitle] ||= [0, 0]; t[1]++; if (r) t[0]++; }
  const p = pct(ok, s.ids.length), [g, col] = gradeOf(p);
  const wrong = s.ids.filter(id => !isRight(id));
  view.innerHTML = crumbs([["الرئيسية", "#/"], [s.ctx.label, s.ctx.back], ["النتيجة"]]) +
  `<section class="hero"><div class="result-top"><div class="ring" style="--p:${p}"><div><div><b>${p}%</b><small>${ok} / ${s.ids.length}</small></div></div></div>
    <div><p style="color:var(--muted)">التقدير</p><p class="grade" style="color:${col}">${g}</p><p style="color:var(--muted);margin-top:4px">${esc(s.ctx.label)} · ${s.mode === "exam" ? "امتحان" : "تدريب"}</p>
    <div class="btns" style="margin-top:12px">${wrong.length ? '<button class="btn" id="retryWrong" type="button">أعد حل الأخطاء</button>' : ""}<button class="btn ghost" id="retryAll" type="button">أعد الاختبار</button><button class="btn ghost danger" id="resetSession" type="button">تصفير الإجابات</button><a class="btn ghost" href="${s.ctx.back}">رجوع للفصل</a></div></div></div></section>
  <div class="panel"><h3>الأداء حسب الموضوع</h3><table class="topic-table">${Object.entries(rows).map(([t, [a, b]]) => `<tr><td>${esc(t)}</td><td class="b"><div class="bar ${pct(a, b) < 60 ? "gold" : ""}"><i style="width:${pct(a, b)}%"></i></div></td><td class="n">${a}/${b}</td></tr>`).join("")}</table></div>
  <div class="sec-h"><h2>مراجعة الأسئلة</h2><small>${wrong.length} خطأ</small></div>
  ${s.ids.map((id, n) => { const q = qById[id], sel = s.sel[id] || [], r = isRight(id);
    return `<div class="review-item"><div class="stem">${n + 1}. ${inl(q.q)}</div><div class="ans">${r ? `<span class="c">✓ ${q.ans.map(k => inl(q.options[k])).join("; ")}</span>` :
      `<span class="y">✗ ${sel.length ? sel.map(k => inl(q.options[k])).join("; ") : "—"}</span><br><span class="c">✓ ${q.ans.map(k => inl(q.options[k])).join("; ")}</span>`}</div>
      <button class="btn ghost sm" style="margin-top:8px" data-review="${n}" type="button">عرض الشرح</button></div>`; }).join("")}`;
  const restart = ids => startSession(ids.map(id => qById[id]), s.mode, true, s.ctx);
  $("#retryWrong") && ($("#retryWrong").onclick = () => restart(wrong));
  $("#retryAll").onclick = () => restart(s.ids);
  $("#resetSession").onclick = async () => {
    if (!await confirmBox("حذف إجابات هذا الاختبار من سجل تقدّمك والبدء من جديد؟", "تصفير")) return;
    s.ids.forEach(id => delete store.answers[id]); save(); toast("تم تصفير الإجابات"); restart(s.ids);
  };
  view.querySelectorAll("[data-review]").forEach(b => b.onclick = () => { s.i = +b.dataset.review; if (s.mode === "exam") s.submitted = true; go("#/quiz"); });
}

/* ---------- cases ---------- */
function caseCard(k) {
  const sc = caseScore(k);
  return `<a class="card" href="#/case/${k.id}"><span class="num">${esc(k.system.toUpperCase())}</span><h3>${esc(k.title_ar)}</h3><span class="en">${esc(k.title)}</span>
    <div class="prog-row"><div class="bar gold"><i style="width:${pct(sc.done, sc.n)}%"></i></div><span class="ltr">${sc.done}/${sc.n}</span></div>
    <div class="meta"><span class="chip">${k.steps.length} دفعات</span><span class="chip gold">${sc.max} درجة</span><span class="chip ${LEVEL_CHIP[k.level]}">${LEVEL[k.level]}</span>${sc.done === sc.n ? `<span class="chip mint">نتيجتك ${sc.got}/${sc.max}</span>` : ""}</div></a>`;
}
function casesView() {
  const groups = {};
  for (const k of DATA.cases) (groups[k.system_ar] ||= []).push(k);
  view.innerHTML = crumbs([["الرئيسية", "#/"], ["الحالات السريرية"]]) +
  `<section class="hero"><h1>الحالات السريرية</h1><p>كل حالة تُعرض على دفعات: تقرأ المعطيات، تجيب عن الدفعة الأولى، ثم تنكشف الإجابة مع الدرجة والشرح ومعلومات جديدة قبل الدفعة التالية. في النهاية تحصل على درجتك الكلية ويمكنك تصفير الحالة وإعادتها.</p>
   <div class="btns" style="margin-top:12px"><button class="btn ghost danger sm" id="resetCases" type="button">تصفير كل الحالات</button></div></section>` +
  Object.entries(groups).map(([g, ks]) => `<div class="sec-h"><h2>${esc(g)}</h2><small>${ks.length}</small></div><div class="grid">${ks.map(caseCard).join("")}</div>`).join("");
  $("#resetCases").onclick = async () => { if (!await confirmBox("تصفير إجاباتك في جميع الحالات السريرية؟", "تصفير")) return; store.cases = {}; save(); toast("تم تصفير الحالات"); casesView(); };
}
function scoreStep(st, sel) {
  const correct = st.ans, hits = sel.filter(k => correct.includes(k)).length, falses = sel.length - hits;
  if (correct.length === 1) return sameSet(sel, correct) ? st.points : 0;
  const raw = st.points * Math.max(0, (hits - falses) / correct.length);
  return Math.round(raw * 2) / 2;
}
function caseView(id) {
  const k = caseById[id]; if (!k) return go("#/cases");
  const rec = store.cases[k.id] ||= { steps: {} };
  const sc = caseScore(k);
  const firstOpen = k.steps.findIndex(s => !rec.steps[s.id]);
  const pending = caseView.pending && caseView.pending.id === k.id ? caseView.pending.sel : {};
  let html = crumbs([["الرئيسية", "#/"], ["الحالات", "#/cases"], [k.title_ar]]) +
  `<div class="case-head"><div><h1>${esc(k.title_ar)}</h1><p class="en">${esc(k.title)}</p>
    <div class="meta" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><span class="chip">${esc(k.system_ar)}</span><span class="chip violet">المرحلة ${esc(k.stage)}</span><span class="chip ${LEVEL_CHIP[k.level]}">${LEVEL[k.level]}</span></div></div>
    <div class="scorebox"><div><div class="v">${fmtNum(sc.got)}<small> / ${sc.max}</small></div><div class="bar gold"><i style="width:${pct(sc.got, sc.max)}%"></i></div></div><button class="btn ghost danger sm" id="resetCase" type="button">تصفير</button></div></div>
  <section class="pres"><h2>المعطيات — Presentation</h2><div class="narr">${fmt(k.presentation.text)}</div>
    ${k.presentation.vitals ? `<div class="vitals">${k.presentation.vitals.map(v => `<span class="vital ${v[2] ? "hi" : ""}"><span>${esc(v[0])}</span>${esc(v[1])}</span>`).join("")}</div>` : ""}
    ${labTable(k.presentation.labs)}${medList(k.presentation.meds, "Current medications")}${(k.presentation.figures || []).map(figure).join("")}</section>`;
  k.steps.forEach((st, n) => {
    if (firstOpen !== -1 && n > firstOpen) return;
    const done = rec.steps[st.id], sel = done ? done.sel : (pending[st.id] || []), multi = st.ans.length > 1;
    html += `<section class="step" id="step-${n}"><div class="step-h"><span class="n">${n + 1}</span><h3>${esc(st.title_ar || "الدفعة " + (n + 1))}</h3><span class="pts">${done ? fmtNum(done.score) + " / " : ""}${st.points} pts</span></div>
      <div class="stem">${fmt(st.q)}</div>${st.figure ? figure(st.figure) : ""}
      ${multi && !done ? `<p class="multi-hint">اختر كل ما ينطبق (${st.ans.length === 2 ? "إجابتان" : "عدة إجابات"} صحيحة) — الإجابة الخاطئة تخصم من درجة الدفعة.</p>` : ""}
      <div class="options">${st.options.map((o, j) => {
        let cls = "opt", ico = "";
        if (done) { const a = st.ans.includes(j), p = sel.includes(j); if (a && p) { cls += " right"; ico = icon("ok"); } else if (p) { cls += " wrong"; ico = icon("bad"); } else if (a) { cls += " missed"; ico = icon("ok"); } else cls += " dim"; }
        else if (sel.includes(j)) cls += " sel";
        return `<button class="${cls}" type="button" data-step="${st.id}" data-k="${j}" ${done ? "disabled" : ""}><span class="k">${LETTERS[j]}</span><span class="t">${inl(o)}</span>${ico}</button>`; }).join("")}</div>
      ${done ? stepFeedback(st, done) : `<div class="quiz-nav"><span></span><button class="btn" type="button" data-submit="${st.id}" ${sel.length ? "" : "disabled"}>اعتمد الإجابة</button></div>`}</section>`;
  });
  if (firstOpen === -1) {
    const p = pct(sc.got, sc.max), [g, col] = gradeOf(p);
    html += `<section class="summary"><div class="result-top"><div class="ring" style="--p:${p}"><div><div><b>${p}%</b><small>${fmtNum(sc.got)} / ${sc.max}</small></div></div></div>
      <div><p style="color:var(--muted)">النتيجة النهائية للحالة</p><p class="grade" style="color:${col}">${g}</p><div class="btns" style="margin-top:10px"><button class="btn" id="redoCase" type="button">أعد الحالة من البداية</button><a class="btn ghost" href="#/cases">حالة أخرى</a></div></div></div>
      <div class="step-scores">${k.steps.map((st, n) => `<div><span>${n + 1}. ${esc(st.title_ar)}</span><b>${fmtNum(rec.steps[st.id].score)} / ${st.points}</b></div>`).join("")}</div>
      <h2 style="font-size:16px;margin-top:18px;color:var(--gold)">الخلاصة — Take-home points</h2><ul>${k.summary.map(x => `<li>${inl(x)}</li>`).join("")}</ul>
      <p class="ref" style="margin-top:12px">${k.refs.map(refText).join(" · ")}</p></section>`;
  }
  view.innerHTML = html;
  view.querySelectorAll(".opt:not(:disabled)").forEach(b => b.onclick = () => {
    const st = k.steps.find(x => x.id === b.dataset.step), j = +b.dataset.k;
    caseView.pending = caseView.pending?.id === k.id ? caseView.pending : { id: k.id, sel: {} };
    let cur = caseView.pending.sel[st.id] || [];
    cur = st.ans.length > 1 ? (cur.includes(j) ? cur.filter(x => x !== j) : [...cur, j]) : [j];
    caseView.pending.sel[st.id] = cur; keepScroll(() => caseView(id));
  });
  view.querySelectorAll("[data-submit]").forEach(b => b.onclick = () => {
    const st = k.steps.find(x => x.id === b.dataset.submit), sel = caseView.pending?.sel[st.id] || [];
    rec.steps[st.id] = { sel, score: scoreStep(st, sel), t: Date.now() }; save();
    const n = k.steps.indexOf(st);
    keepScroll(() => caseView(id));
    const el = $("#step-" + n + " .explain"); el && el.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  const reset = async () => { if (!await confirmBox(`تصفير إجاباتك في حالة «${k.title_ar}» والبدء من جديد؟`, "تصفير")) return; delete store.cases[k.id]; caseView.pending = null; save(); toast("تم تصفير الحالة"); caseView(id); window.scrollTo(0, 0); };
  $("#resetCase").onclick = reset; $("#redoCase") && ($("#redoCase").onclick = reset);
  bindFigures();
}
const fmtNum = n => Number.isInteger(n) ? String(n) : n.toFixed(1);
function keepScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }
function labTable(labs) {
  if (!labs || !labs.length) return "";
  return `<div class="lab-wrap"><table class="labs"><thead><tr><th>Test</th><th>Result</th><th>Reference range</th><th></th></tr></thead><tbody>${labs.map(l => `<tr><td>${inl(l[0])}</td><td class="v">${inl(l[1])}</td><td>${inl(l[2] || "")}</td><td class="f ${esc(l[3] || "")}">${l[3] === "H" ? "▲ H" : l[3] === "L" ? "▼ L" : ""}</td></tr>`).join("")}</tbody></table></div>`;
}
function medList(meds, title) { return meds && meds.length ? `<div class="meds"><h3>${title}</h3><ul>${meds.map(m => `<li>${inl(m)}</li>`).join("")}</ul></div>` : ""; }
function stepFeedback(st, done) {
  const full = done.score === st.points, zero = done.score === 0;
  const wrongPicked = done.sel.filter(j => !st.ans.includes(j));
  let body = wrongPicked.map(j => `<div class="ex-block"><h4 class="bad">لماذا (${LETTERS[j]}) خطأ؟</h4><div class="txt">${fmt(st.rationale[j])}</div></div>`).join("");
  body += st.ans.map(j => `<div class="ex-block"><h4 class="ok">(${LETTERS[j]}) صحيح: <span class="ltr">${inl(st.options[j])}</span></h4><div class="txt">${fmt(st.rationale[j])}</div></div>`).join("");
  if (st.teach) body += `<div class="ex-block pearl"><h4>الشرح السريري</h4><div class="txt">${fmt(st.teach)}</div></div>`;
  body += `<details class="all-ex"><summary>شرح جميع الخيارات</summary><ol type="A">${st.options.map((o, j) => `<li class="${st.ans.includes(j) ? "c" : ""}"><b>${inl(o)}</b> — ${inl(st.rationale[j])}</li>`).join("")}</ol></details>`;
  if (st.ref) body += `<p class="ref">${refText(st.ref)}</p>`;
  let rev = "";
  if (st.reveal) rev = `<div class="reveal"><h4>معلومات جديدة — Update</h4><div class="narr">${fmt(st.reveal.text || "")}</div>${labTable(st.reveal.labs)}${medList(st.reveal.meds, "Medications")}${(st.reveal.figures || []).map(figure).join("")}</div>`;
  return `<div class="explain"><div class="ex-head ${full ? "ok" : zero ? "bad" : "part"}">${full ? icon("ok") + " صحيح" : zero ? icon("bad") + " غير صحيح" : "إجابة جزئية"}<span class="pts">+${fmtNum(done.score)} / ${st.points}</span></div><div class="ex-body">${body}</div></div>${rev}`;
}

/* ---------- progress ---------- */
function progressView() {
  let html = crumbs([["الرئيسية", "#/"], ["تقدّمي"]]) + `<section class="hero"><h1>تقدّمي</h1><p>يُحفظ تقدّمك على هذا الجهاز فقط. يمكنك تصفير فصل أو حالة أو كل شيء.</p>
    <div class="btns" style="margin-top:12px"><button class="btn ghost danger" id="resetAll" type="button">تصفير كل شيء</button></div></section>`;
  for (const s of DATA.subjects) {
    html += `<div class="sec-h"><h2>${esc(s.title_ar)}</h2></div><div class="panel"><table class="topic-table">${s.chapters.map(c => { const st = chapterStats(c);
      return `<tr><td><a href="#/c/${c.id}" style="color:var(--mint)">${c.number}. ${esc(c.title)}</a></td><td class="b"><div class="bar ${st.done && pct(st.ok, st.done) < 60 ? "gold" : ""}"><i style="width:${pct(st.ok, st.total)}%"></i></div></td><td class="n">${st.ok}/${st.done}/${st.total}</td></tr>`; }).join("")}</table>
      <p style="color:var(--faint);font-size:12.5px;margin-top:8px">الأرقام: صحيح / مُجاب / المجموع</p></div>`;
  }
  html += `<div class="sec-h"><h2>الحالات السريرية</h2></div><div class="panel"><table class="topic-table">${DATA.cases.map(k => { const sc = caseScore(k);
    return `<tr><td><a href="#/case/${k.id}" style="color:var(--mint)">${esc(k.title)}</a></td><td class="b"><div class="bar gold"><i style="width:${pct(sc.got, sc.max)}%"></i></div></td><td class="n">${fmtNum(sc.got)}/${sc.max}</td></tr>`; }).join("")}</table></div>`;
  const fl = Object.keys(store.flags).filter(id => qById[id]);
  html += `<div class="sec-h"><h2>الأسئلة المُعلَّمة</h2><small>${fl.length}</small></div>` + (fl.length ? `<div class="btns"><button class="btn" id="flagQuiz" type="button">حل الأسئلة المُعلَّمة</button></div>` : `<div class="empty">لا توجد أسئلة مُعلَّمة بعد. استخدم ☆ أثناء الحل.</div>`);
  view.innerHTML = html;
  $("#resetAll").onclick = async () => { if (!await confirmBox("حذف كل تقدّمك (الإجابات، العلامات، الحالات)؟ لا يمكن التراجع.", "حذف الكل")) return; store = { answers: {}, flags: {}, cases: {}, prefs: store.prefs }; save(); toast("تم تصفير كل التقدّم"); progressView(); };
  $("#flagQuiz") && ($("#flagQuiz").onclick = () => startSession(shuffle(fl.map(id => qById[id])), "practice", true, { label: "الأسئلة المُعلَّمة", back: "#/progress" }));
}

/* ---------- search ---------- */
function searchView() {
  const q0 = searchView.q || "";
  view.innerHTML = crumbs([["الرئيسية", "#/"], ["بحث"]]) + `<div class="search-box"><input id="sq" type="search" placeholder="Search: e.g. warfarin, QT, CYP3A4, digoxin…" value="${esc(q0)}" autocomplete="off"></div><div id="hits"></div>`;
  const inp = $("#sq"), out = $("#hits");
  const run = () => {
    const term = inp.value.trim(); searchView.q = term;
    if (term.length < 2) { out.innerHTML = `<div class="empty">اكتب كلمتين على الأقل (بالإنجليزية غالباً) للبحث في ${Object.keys(qById).length} سؤال و${DATA.cases.length} حالات.</div>`; return; }
    const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const hl = s => esc(s).replace(new RegExp("(" + esc(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
    const qs = Object.values(qById).filter(q => re.test(q.q) || q.options.some(o => re.test(o)) || re.test(q.pearl || "") || re.test(q.topicTitle)).slice(0, 60);
    const ks = DATA.cases.filter(k => re.test(k.title) || re.test(k.presentation.text) || k.steps.some(s => re.test(s.q)));
    out.innerHTML = (ks.length ? ks.map(k => `<a class="hit" href="#/case/${k.id}"><span class="chip gold">حالة</span> <b class="ltr">${hl(k.title)}</b></a>`).join("") : "") +
      (qs.length ? qs.map(q => `<button class="hit" style="width:100%;text-align:inherit" type="button" data-q="${q.id}"><span class="chip ltr">${esc(q.chapter.title)}</span> <span class="chip ltr">${esc(q.topicTitle)}</span><div class="stem">${hl(q.q.replace(/\*\*/g, ""))}</div></button>`).join("") : ks.length ? "" : `<div class="empty">لا نتائج.</div>`);
    out.querySelectorAll("[data-q]").forEach(b => b.onclick = () => { const q = qById[b.dataset.q]; startSession([q, ...qs.filter(x => x !== q)], "practice", false, { label: "نتائج البحث", back: "#/search" }); });
  };
  inp.oninput = run; run(); inp.focus();
}

/* ---------- figures zoom ---------- */
function bindFigures() {
  view.querySelectorAll("figure.zoom").forEach(f => f.onclick = () => {
    const d = document.createElement("dialog"); d.className = "fig-dlg"; d.innerHTML = DATA.figures[f.dataset.fig] + `<form method="dialog" style="text-align:center;margin-top:8px"><button class="btn">إغلاق</button></form>`;
    document.body.appendChild(d); d.showModal(); d.addEventListener("close", () => d.remove()); d.addEventListener("click", e => { if (e.target === d) d.close(); });
  });
}

/* ---------- chrome ---------- */
function setTheme(t) { document.documentElement.dataset.theme = t; store.prefs.theme = t; save(); document.querySelector("meta[name=theme-color]").content = t === "light" ? "#f4f7fa" : "#070d17"; }
setTheme(store.prefs.theme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
$("#themeBtn").onclick = () => setTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light");
$("#searchBtn").onclick = () => go("#/search");
document.addEventListener("keydown", e => {
  if (e.target.matches("input,textarea,select") || $("dialog[open]")) return;
  if (e.key === "/") { e.preventDefault(); go("#/search"); return; }
  if (location.hash !== "#/quiz" || !session) return;
  const idx = "abcdefgh".indexOf(e.key.toLowerCase()) >= 0 ? "abcdefgh".indexOf(e.key.toLowerCase()) : "12345678".indexOf(e.key);
  const btns = view.querySelectorAll(".options .opt");
  if (idx >= 0 && btns[idx] && !btns[idx].disabled) btns[idx].click();
  else if (e.key === "ArrowLeft") $("#nextBtn")?.click();
  else if (e.key === "ArrowRight") $("#prevBtn")?.click();
  else if (e.key === "Enter") ($("#checkBtn") || $("#nextBtn"))?.click();
});
$("#refsLine").textContent = "References: " + Object.values(DATA.refs).join(" · ");
route();
})();

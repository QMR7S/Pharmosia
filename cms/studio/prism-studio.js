import { prismIcon, renderBlocks } from '/site/prism-content.js';

const root = document.documentElement;
const view = document.querySelector('#studio-view');
const nav = document.querySelector('#studio-nav');
const status = document.querySelector('#studio-status');
const language = () => root.lang === 'en' ? 'en' : 'ar';
const t = (ar, en) => language() === 'ar' ? ar : en;
const api = '/api/admin';
const mediaPath = id => api + '/media/' + id;
const sections = {
  overview: ['نظرة عامة','Overview','overview'],
  feature: ['المميزات','Features','features'],
  release: ['الإصدارات','Releases','updates'],
  announcement: ['الإعلانات','Announcements','announcements'],
  guide: ['الإرشادات','Guides','guides'],
  faq: ['الأسئلة الشائعة','FAQ','help'],
  legal: ['السياسات','Legal','terms'],
  roadmap: ['خارطة الطريق','Roadmap','roadmap'],
  media: ['الوسائط','Media','media'],
  scheduler: ['الجدولة','Scheduling','scheduler'],
  settings: ['الإعدادات','Settings','settings'],
  audit: ['التدقيق والنسخ الاحتياطي','Audit and backup','audit'],
  permissions: ['الصلاحيات','Permissions','permissions'],
};
const kinds = {
  heading: ['عنوان','Heading'], text: ['نص','Text'], image: ['صورة','Image'],
  video: ['رابط فيديو','Video link'], link: ['رابط','Link'], button: ['زر','Button'],
  icon: ['أيقونة','Icon'], list: ['قائمة','List'], notice: ['تنبيه','Notice'], card: ['بطاقة','Card'],
};
const labels = {
  revision_conflict: ['سبق تعديل هذه المراجعة. مدخلاتك ما زالت هنا.','This revision changed elsewhere. Your edits are still here.'],
  access_denied: ['تعذّر إثبات صلاحياتك. أعد تسجيل الدخول.','Owner verification failed. Sign in again.'],
  step_up_required: ['أعد التحقق عبر الرابط الأمني ثم حاول من جديد.','Use the security link to verify again, then retry.'],
  rate_limited: ['انتظر دقيقة ثم أعد المحاولة.','Wait a minute and try again.'],
  service_unavailable: ['خدمة الاستوديو غير متاحة مؤقتًا.','Studio service is temporarily unavailable.'],
  invalid_input: ['أكمل الحقول المطلوبة وصحح المدخلات.','Complete the required fields and correct the input.'],
  invalid_png: ['اختر PNG صالحًا بأبعاد وحجم مناسبين.','Choose a valid PNG within the stated dimensions and size.'],
  duplicate_slug: ['المعرّف مستخدم ضمن هذا النوع.','This slug already exists for this type.'],
  bilingual_content_required: ['أكمل عنوانًا ومحتوى باللغتين قبل النشر.','Complete a title and content in both languages before publishing.'],
  legal_approval_required: ['اعتماد النص القانوني مطلوب.','The legal text needs explicit approval.'],
  confirmation_required: ['فعّل مربع التأكيد قبل تنفيذ الإجراء.','Select the confirmation checkbox before continuing.'],
  feature_verification_required: ['أضف دليل الميزة وأكّد التحقق قبل النشر.','Enter feature evidence and confirm verification before publishing.'],
  no_pending_schedule: ['لم يعد هناك نشر مجدول يمكن إلغاؤه.','There is no longer a pending publication to cancel.'],
};
const iconOptions = ['overview','features','updates','announcements','guides','help','terms','privacy','roadmap','admin',
  'editor','media','preview','settings','permissions','audit','publishing','scheduler'];
const colors = ['violet','cyan','amber','emerald','rose'];
const platforms = ['web','android','ios','ipados','windows','macos'];
let current = 'overview';
let entries = [];
let media = [];
let editor;
let owner;
let epoch = 0;

function node(tag, value = '', className = '') {
  const element = document.createElement(tag);
  if (value) element.textContent = value;
  if (className) element.className = className;
  return element;
}
function message(text, error = false) {
  status.textContent = text;
  status.toggleAttribute('data-error', error);
}
function report(error) {
  const copy = labels[error.message];
  message(copy ? t(...copy) : t('تعذّر إكمال العملية (' + error.message + ').', 'The operation could not complete (' + error.message + ').'), true);
}
async function request(path, data, method = data === undefined ? 'GET' : 'POST') {
  const binary = data instanceof File;
  const response = await fetch(api + path, {
    method,
    credentials: 'same-origin',
    headers: data === undefined ? {} : { 'Content-Type': binary ? 'image/png' : 'application/json' },
    body: data === undefined || binary ? data : JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  }).catch(() => { throw new Error(path.startsWith('/critical/') ? 'step_up_required' : 'service_unavailable'); });
  const result = await response.json().catch(() => null);
  if (!response.ok || result === null) {
    throw new Error(result?.error ?? (path.startsWith('/critical/') ? 'step_up_required' : 'access_denied'));
  }
  return result;
}
function action(value, handler, className = 'btn secondary') {
  const button = node('button', value, className);
  button.type = 'button';
  button.addEventListener('click', async () => {
    button.disabled = true;
    try { await handler(); } catch (error) { report(error); } finally { button.disabled = false; }
  });
  return button;
}
function group(className, ...children) {
  const element = node('div', '', className);
  element.append(...children);
  return element;
}
function card(title, ...children) {
  const element = node('section', '', 'studio-card glass');
  element.append(node('h2', title), ...children);
  return element;
}
let fieldNumber = 0;
function label(title, input) {
  const field = node('div', '', 'studio-field');
  const caption = node('label', title);
  input.id = 'prism-studio-field-' + ++fieldNumber;
  caption.htmlFor = input.id;
  field.append(caption, input);
  return field;
}
function input(value = '', type = 'text') {
  const element = node('input');
  element.type = type;
  element.value = value;
  return element;
}
function textarea(value, limit = 3000) {
  const element = node('textarea');
  element.value = value;
  element.rows = 3;
  element.maxLength = limit;
  return element;
}
function options(values, value) {
  const select = node('select');
  for (const pair of values) {
    const [key, copy] = typeof pair === 'string' ? [pair, pair] : pair;
    const option = node('option', copy);
    option.value = key;
    select.append(option);
  }
  select.value = value;
  return select;
}
function checkbox(value = false) {
  const element = input('', 'checkbox');
  element.checked = value;
  return element;
}
function writable(element, key, container, read = field => field.value) {
  element.addEventListener('input', () => {
    container[key] = read(element);
    dirty();
  });
  return element;
}
function number(value) {
  const control = input(String(value), 'number');
  control.min = '0';
  control.step = '1';
  return control;
}
function confirmation(title) {
  const input = checkbox();
  return { input, node: label(title, input) };
}
function entryPath(id) { return '/entries/' + id; }
function makeDraft(type) {
  const body = { locales: { ar: { title: '', summary: '', blocks: [] }, en: { title: '', summary: '', blocks: [] } }, position: 0, visible: true, featured: false };
  if (type === 'feature') Object.assign(body, { availability: 'available', evidence: '', platforms: [] });
  if (type === 'release' || type === 'legal') Object.assign(body, { version: '', effectiveDay: '' });
  if (type === 'release') body.platforms = [];
  if (type === 'announcement') Object.assign(body, { category: 'news', placement: 'content', priority: 0 });
  return body;
}
function fromEntry(packet) {
  return { entry: packet.entry, draft: structuredClone(packet.draft.body), history: packet.history, dirty: false,
    change: 0, locale: 'ar', timing: { start: '', end: '' },
    preview: { locale: 'ar', theme: 'dark', width: 'phone' } };
}
function displayUtc(value) { return value ? value.replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC') : ''; }
const pendingAt = (entry, now) => entry.scheduled_at > now ? entry.scheduled_at : null;

function isPublished(entry, now) {
  const scheduledIsEffective = entry.scheduled_at && entry.scheduled_at <= now;
  const start = scheduledIsEffective ? entry.scheduled_at : entry.live_at;
  const end = scheduledIsEffective ? entry.scheduled_expiry : entry.live_expiry;
  return Boolean(start && start <= now && (!end || end > now));
}

function applyPreferences() {
  window.pharmosiaPreferences.apply();
  for (const part of document.querySelectorAll('[data-ar][data-en]')) part.textContent = part.dataset[language()];
  const switcher = document.querySelector('#studio-language');
  switcher.textContent = t('EN', 'ع');
  switcher.setAttribute('aria-label', t('EN — Switch to English', 'ع — التبديل إلى العربية'));
  document.querySelector('#studio-theme').setAttribute('aria-pressed', String(root.dataset.color === 'dark'));
}
document.querySelector('#studio-language').addEventListener('click', () => {
  window.pharmosiaPreferences.setLanguage(t('en','ar'));
  applyPreferences();
  if (owner) void render().catch(report);
});
document.querySelector('#studio-theme').addEventListener('click', () => {
  window.pharmosiaPreferences.setTheme(root.dataset.color === 'dark' ? 'light' : 'dark');
  applyPreferences();
});
window.pharmosiaPreferences.media.addEventListener('change', applyPreferences);
window.addEventListener('beforeunload', event => {
  if (!editor?.dirty) return;
  event.preventDefault();
  event.returnValue = '';
});

function navigate(name, focus = true) {
  if (editor?.publishing) return;
  if (editor?.dirty) {
    message(t('احفظ المسودة أو تجاهل التغييرات قبل تغيير القسم.', 'Save or discard your draft before changing sections.'), true);
    return;
  }
  current = name;
  editor = undefined;
  void render().then(() => { if (focus) view.querySelector('h2')?.focus(); }).catch(report);
}
function renderNav() {
  nav.replaceChildren();
  nav.setAttribute('aria-label', t('أقسام الاستوديو', 'Studio sections'));
  for (const [key, [ar,en,icon]] of Object.entries(sections)) {
    const button = action(t(ar,en), () => navigate(key));
    button.prepend(prismIcon(icon));
    if (key === current) button.setAttribute('aria-current', 'page');
    nav.append(button);
  }
}
function recordList(items) {
  const list = node('ul', '', 'studio-list');
  const now = new Date().toISOString();
  for (const entry of items) {
    const item = node('li');
    const name = node('bdi', entry.slug);
    const pending = pendingAt(entry, now);
    const state = entry.archived ? t('مؤرشف','Archived')
      : pending ? t('جدولة','Scheduled')
      : isPublished(entry, now) ? t('له إصدار منشور','Has published revision') : t('مسودة','Draft');
    const edit = action(t('تحرير','Edit'), async () => {
      const [packet, assets] = await Promise.all([request(entryPath(entry.id)), request('/media')]);
      editor = fromEntry(packet);
      media = assets;
      current = entry.type;
      await render();
      view.querySelector('h2')?.focus();
    });
    item.append(group('studio-row', name, node('span', state), edit));
    if (pending) item.append(node('bdi', displayUtc(pending)));
    list.append(item);
  }
  return items.length ? list : node('p', t('لا توجد سجلات بعد.','There are no entries yet.'));
}
function listPanel(type) {
  const [ar,en] = sections[type];
  if (type === 'scheduler') {
    const now = new Date().toISOString();
    return card(t(ar,en), node('p', t('تعرض الأوقات بصيغة UTC.','Times are shown in UTC.')),
      recordList(entries.filter(entry => pendingAt(entry, now))));
  }
  const slug = input('');
  slug.maxLength = 63;
  slug.pattern = '[a-z0-9][a-z0-9-]*';
  slug.dir = 'ltr';
  const create = action(t('مسودة جديدة','New draft'), async () => {
    const [packet, assets] = await Promise.all([
      request('/entries', { type, slug: slug.value, body: makeDraft(type) }),
      request('/media'),
    ]);
    media = assets;
    editor = fromEntry(packet);
    await refreshEntries();
    await render();
    view.querySelector('h2')?.focus();
  }, 'btn primary');
  return card(t(ar,en), group('studio-row', label(t('المعرّف للرابط','URL slug'), slug), create),
    recordList(entries.filter(entry => entry.type === type)));
}
function initialBlock(kind) {
  if (kind === 'image') return { kind, mediaId: '', alt: '' };
  if (kind === 'icon') return { kind, name: 'guides' };
  if (kind === 'list') return { kind, items: [] };
  if (kind === 'card') return { kind, title: '', text: '' };
  if (['button','link','video'].includes(kind)) return { kind, url: '', text: '' };
  return { kind, text: '' };
}
function blockEditor(locale, block, index, blockList) {
  const box = node('fieldset', '', 'studio-block');
  const legend = node('legend', t(...kinds[block.kind]));
  box.append(legend);
  if (block.kind === 'image') {
    const choices = [['',t('اختر صورة','Choose image')], ...media.map(item => [item.id, item.id.slice(0,12) + ' · ' + item.width + '×' + item.height])];
    box.append(label(t('الصورة','Image'), writable(options(choices,block.mediaId), 'mediaId', block)),
      label(t('النص البديل','Alt text'), writable(input(block.alt), 'alt', block)));
  } else if (block.kind === 'icon') {
    box.append(label(t('الأيقونة','Icon'), writable(options(iconOptions, block.name), 'name', block)));
  } else if (block.kind === 'list') {
    box.append(label(t('ضع كل عنصر في سطر','One item per line'), writable(textarea(block.items.join('\n')), 'items', block,
      field => field.value.split('\n').filter(line => line.trim()))));
  } else {
    box.append(label(t('النص','Text'), writable(textarea(block.text), 'text', block)));
    if (block.kind === 'card') box.append(label(t('العنوان','Title'), writable(input(block.title), 'title', block)));
    if (block.kind === 'notice') box.append(label(t('اللون','Color'), writable(options(colors, block.color ?? 'violet'), 'color', block)));
    if ('url' in block) box.append(label(t('الرابط','URL'), writable(input(block.url), 'url', block)));
  }
  const up = action(t('للأعلى','Move up'), () => reorder(index - 1));
  const down = action(t('للأسفل','Move down'), () => reorder(index + 1));
  const remove = action(t('إزالة الكتلة','Remove block'), () => {
    locale.blocks.splice(index, 1);
    dirty();
    drawBlocks(blockList, locale, index);
  });
  up.disabled = index === 0;
  down.disabled = index === locale.blocks.length - 1;
  function reorder(dest) {
    [locale.blocks[index], locale.blocks[dest]] = [locale.blocks[dest], locale.blocks[index]];
    dirty();
    drawBlocks(blockList, locale, dest);
  }
  box.tabIndex = -1;
  box.append(group('actions', up, down, remove));
  return box;
}
function drawBlocks(list, locale, focus = -1) {
  list.replaceChildren(...locale.blocks.map((block, index) => blockEditor(locale, block, index, list)));
  if (focus >= 0) list.children[Math.min(focus, list.children.length - 1)]?.focus();
}
function updatePreview() {
  const preview = document.querySelector('#studio-preview');
  if (!preview || !editor) return;
  const { locale, theme, width } = editor.preview;
  const copy = editor.draft.locales[locale];
  preview.lang = locale;
  preview.dir = locale === 'ar' ? 'rtl' : 'ltr';
  preview.dataset.color = theme;
  preview.dataset.viewport = width;
  preview.replaceChildren(node('h3',copy.title), node('p',copy.summary),
    renderBlocks(copy.blocks.map(block => {
      const image = block.kind === 'image' && media.find(item => item.id === block.mediaId);
      return image ? { ...block, width: image.width, height: image.height } : block;
    }), mediaPath));
}
function dirty() {
  if (!editor) return;
  editor.dirty = true;
  editor.change++;
  updatePreview();
  clearTimeout(editor.timer);
  const target = editor;
  editor.timer = setTimeout(() => {
    if (editor === target && target.dirty) void save().catch(report);
  }, 1250);
}
async function save() {
  const target = editor;
  if (!target) return;
  clearTimeout(target.timer);
  while (editor === target && (target.saving || target.dirty)) {
    if (!target.saving) {
      const change = target.change;
      target.saving = request(entryPath(target.entry.id) + '/draft', {
        generation: target.entry.generation, body: target.draft,
      }).then(packet => {
        target.entry = packet.entry;
        target.history = packet.history;
        target.dirty = change !== target.change;
        message(t('حُفظت المسودة.','Draft saved.'));
      }).finally(() => { target.saving = undefined; });
    }
    await target.saving;
  }
}
function previewPanel() {
  const locale = options([['ar','العربية'],['en','English']], editor.preview.locale);
  const theme = options([['dark',t('داكن','Dark')],['light',t('فاتح','Light')]], editor.preview.theme);
  const width = options([['phone',t('هاتف','Phone')],['desktop',t('حاسوب','Desktop')]], editor.preview.width);
  for (const [field, key] of [[locale,'locale'],[theme,'theme'],[width,'width']]) {
    field.addEventListener('change', () => { editor.preview[key] = field.value; updatePreview(); });
  }
  const surface = node('article', '', 'studio-preview');
  surface.id = 'studio-preview';
  return card(t('معاينة خاصة','Private preview'), group('studio-grid', label(t('اللغة','Language'),locale),
    label(t('المظهر','Appearance'),theme), label(t('الحجم','Viewport'),width)), surface);
}
function metadata(body, type) {
  const controls = [
    label(t('موضع العرض','Display order'), writable(number(body.position), 'position', body, field => field.valueAsNumber)),
    label(t('إظهار للزوار','Visible to visitors'), writable(checkbox(body.visible), 'visible', body, field => field.checked)),
    label(t('مميّز','Featured'), writable(checkbox(body.featured), 'featured', body, field => field.checked)),
  ];
  if ('version' in body) controls.push(label(t('رقم الإصدار','Version'), writable(input(body.version), 'version', body)),
    label(t('تاريخ النفاذ','Effective date'), writable(input(body.effectiveDay, 'date'), 'effectiveDay', body)));
  if (type === 'feature') controls.push(label(t('الإتاحة','Availability'), writable(options([
    ['available',t('متاحة','Available')],['beta',t('تجريبية','Beta')],['retired',t('متوقفة','Retired')],
  ], body.availability), 'availability', body)), label(t('دليل التحقق','Verification evidence'), writable(input(body.evidence), 'evidence', body)));
  if (body.platforms) {
    for (const platform of platforms) {
      const field = checkbox(body.platforms.includes(platform));
      controls.push(label(platform, field));
      field.addEventListener('change', () => {
        body.platforms = field.checked ? [...body.platforms, platform] : body.platforms.filter(item => item !== platform);
        dirty();
      });
    }
  }
  if (type === 'announcement') controls.push(
    label(t('صنف الإعلان','Announcement category'), writable(options([
      ['news',t('خبر','News')],['update',t('تحديث','Update')],
      ['promotion',t('ترويج','Promotion')],['maintenance',t('صيانة','Maintenance')],
    ], body.category), 'category', body)),
    label(t('مكان الإعلان','Placement'), writable(options([
      ['content',t('مركز المحتوى','Content center')],['home',t('الرئيسية','Homepage')],
    ], body.placement), 'placement', body)),
    label(t('الأولوية','Priority'), writable(number(body.priority), 'priority', body, field => field.valueAsNumber)),
  );
  return group('studio-grid', ...controls);
}
function stepUpLink() {
  const link = node('a', t('إعادة التحقق للأعمال الحساسة','Verify again for sensitive actions'), 'btn secondary');
  link.href = owner?.authMode === 'independent' ? '/owner-login.html?step=verify' : api + '/critical/session';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}
function utcInput(value) {
  if (!value) return null;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) throw new Error('invalid_utc_date');
  return new Date(value + ':00.000Z').toISOString();
}
function publicationPanel() {
  const target = editor;
  const start = input(target.timing.start, 'datetime-local');
  const end = input(target.timing.end, 'datetime-local');
  start.addEventListener('input', () => { target.timing.start = start.value; });
  end.addEventListener('input', () => { target.timing.end = end.value; });
  const confirmationField = confirmation(t('أؤكد تنفيذ الإجراء المحدد','I confirm the selected action'));
  const verified = confirmation(t('تحققت من الميزة والدليل','I verified the feature and evidence'));
  const approved = confirmation(t('اعتمدت النص القانوني باللغتين','I approved both legal-language versions'));
  const isLegal = editor.entry.type === 'legal';
  const pending = pendingAt(target.entry, new Date().toISOString());
  const fields = [label(t('وقت النشر (UTC)','Publish time (UTC)'), start)];
  if (!isLegal) fields.push(label(t('وقت الانتهاء (UTC)','Expiry time (UTC)'), end));
  const update = async (operation, payload) => {
    if (!confirmationField.input.checked) throw new Error('confirmation_required');
    target.publishing = true;
    view.inert = true;
    try {
      await save();
      const prefix = isLegal ? '/critical' : '';
      const packet = await request(prefix + entryPath(target.entry.id) + '/' + operation, {
        generation: target.entry.generation, confirm: true, ...payload,
      });
      target.entry = packet.entry;
      target.history = packet.history;
      target.timing = { start: '', end: '' };
      await refreshEntries();
      await render();
      message(t('حُفظ التغيير.','The change was saved.'));
    } finally {
      target.publishing = false;
      view.inert = false;
      if (editor === target) view.querySelector('#studio-publishing-title')?.focus();
    }
  };
  const publish = action(t('نشر أو جدولة','Publish or schedule'), () => update('publish', {
    publishAt: utcInput(start.value), expireAt: utcInput(end.value),
    verified: verified.input.checked, legalApproved: approved.input.checked,
  }), 'btn primary');
  publish.disabled = Boolean(editor.entry.archived);
  const panel = card(t('النشر والجدولة','Publishing and scheduling'),
    ...(pending ? [group('studio-row', node('span', t('النشر القادم','Next publication')), node('bdi',displayUtc(pending)))] : []),
    group('studio-grid', ...fields),
    confirmationField.node, ...(isLegal ? [approved.node, stepUpLink()] : []),
    ...(editor.entry.type === 'feature' ? [verified.node] : []),
    group('actions', publish,
      ...(pending ? [action(t('إلغاء الجدولة','Cancel schedule'), () => update('cancel-schedule'))] : []),
      action(t('إلغاء النشر','Unpublish'), () => update('unpublish')),
      editor.entry.archived
        ? action(t('استعادة من الأرشيف','Restore from archive'), () => update('unarchive'))
        : action(t('أرشفة','Archive'), () => update('archive'))));
  panel.querySelector('h2').id = 'studio-publishing-title';
  return panel;
}
function historyPanel() {
  const list = node('ul', '', 'studio-list');
  for (const item of editor.history) {
    const li = node('li');
    const text = node('bdi',[item.id.slice(0,8),displayUtc(item.created_at),displayUtc(item.publish_at),displayUtc(item.expire_at)].filter(Boolean).join(' · '));
    li.append(group('studio-row',text,action(t('استعادة كمسودة','Restore as draft'), async () => {
      if (editor.dirty) throw new Error('confirmation_required');
      const packet = await request(entryPath(editor.entry.id) + '/restore', {
        revision: item.id, generation: editor.entry.generation,
      });
      editor = fromEntry(packet);
      await render();
      message(t('أُنشئت مسودة من الإصدار المختار.','A draft was created from the selected version.'));
    })));
    list.append(li);
  }
  return card(t('سجل الإصدارات','Version history'),list);
}
function editorPanels() {
  const body = editor.draft;
  const editorLocale = options([['ar','العربية'],['en','English']], editor.locale);
  editorLocale.addEventListener('change', () => { editor.locale = editorLocale.value; void render().catch(report); });
  const locale = body.locales[editor.locale];
  const titleField = writable(input(locale.title),'title',locale);
  titleField.maxLength = 160;
  titleField.dir = editor.locale === 'ar' ? 'rtl' : 'ltr';
  const blockList = group('studio-block-list');
  drawBlocks(blockList, locale);
  const kind = options(Object.entries(kinds).map(([id, names]) => [id, t(...names)]), 'text');
  const add = action(t('إضافة كتلة','Add block'), () => {
    if (locale.blocks.length >= 24) throw new Error('invalid_input');
    locale.blocks.push(initialBlock(kind.value));
    dirty();
    drawBlocks(blockList, locale, locale.blocks.length - 1);
  });
  const discard = confirmation(t('أتجاهل التعديلات غير المحفوظة','Discard unsaved edits'));
  const close = action(t('رجوع إلى القائمة','Back to list'), async () => {
    if (editor.saving) await editor.saving;
    if (editor.dirty && !discard.input.checked) throw new Error('confirmation_required');
    clearTimeout(editor.timer);
    editor = undefined;
    await refreshEntries();
    await render();
  });
  return [
    card(t('تحرير المحتوى','Content editor'), node('bdi',editor.entry.slug),
      label(t('لغة التحرير','Editor language'),editorLocale), label(t('العنوان','Title'),titleField),
      label(t('الملخص','Summary'),writable(textarea(locale.summary,350),'summary',locale)),
      group('studio-row',label(t('نوع الكتلة','Block type'),kind),add),blockList,metadata(body,editor.entry.type),
      group('actions',action(t('حفظ المسودة','Save draft'),save,'btn primary'),close),discard.node),
    previewPanel(), publicationPanel(), historyPanel(),
  ];
}

async function mediaPanel() {
  const assets = await request('/media');
  const chosen = input('', 'file');
  chosen.accept = 'image/png';
  const upload = action(t('رفع الصورة','Upload image'), async () => {
    const file = chosen.files[0];
    if (!file || file.type !== 'image/png' || file.size > 524288) throw new Error('invalid_png');
    await request('/media', file);
    await render();
    message(t('رُفعت الصورة.','Image uploaded.'));
  }, 'btn primary');
  const list = group('studio-media', ...assets.map(data => {
    const image = node('img');
    image.src = mediaPath(data.id);
    image.alt = '';
    image.loading = 'lazy';
    const reference = node('bdi',data.id.slice(0,12));
    const details = node('span',data.width + ' × ' + data.height);
    return group('studio-block',image,reference,details);
  }));
  return card(t('مكتبة الوسائط','Media library'),
    node('p',t('PNG ملون، حتى 512 KiB و1024 × 1024 بكسل. أضف النص البديل داخل كل لغة في المحرر.',
      'Color PNG, up to 512 KiB and 1024 × 1024 pixels. Set alt text in each editor language.')),
    group('studio-row',label(t('ملف الصورة','Image file'),chosen),upload),
    assets.length ? list : node('p',t('لا توجد صور مرفوعة.','No images have been uploaded.')));
}
async function settingsPanel() {
  const data = await request('/destinations');
  const open = options(['/app/'],data.open);
  const install = options(['/install/','/help/#install-help'],data.install);
  const confirm = confirmation(t('أؤكد تحديث روابط الموقع','I confirm the public link update'));
  return card(t('روابط الفتح والتثبيت','Open and Install links'),
    group('studio-grid',label(t('فتح التطبيق','Open app'),open),label(t('التثبيت','Install'),install)),
    stepUpLink(),confirm.node,
    action(t('حفظ الروابط','Save links'), async () => {
      if (!confirm.input.checked) throw new Error('confirmation_required');
      await request('/critical/destinations',{ generation:data.generation, open:open.value, install:install.value, confirm:true });
      await render();
      message(t('حُفظت الروابط.','Links saved.'));
    },'btn primary'));
}
async function base64Image(id) {
  const response = await fetch(mediaPath(id), { credentials:'same-origin',signal:AbortSignal.timeout(15000) });
  if (!response.ok || response.headers.get('content-type') !== 'image/png') throw new Error('media_export_failed');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let raw = '';
  for (let offset=0;offset<bytes.length;offset+=8192) raw += String.fromCharCode(...bytes.subarray(offset,offset+8192));
  return btoa(raw);
}
async function exportBackup() {
  message(t('جارٍ إنشاء نسخة CMS…','Creating a CMS backup…'));
  const begin = await request('/backup-state');
  const tables = {};
  for (const table of ['entries','revisions','publications','media','journal','legal_history','destinations']) {
    let after;
    tables[table] = [];
    do {
      const page = await request('/backup/' + table + (after ? '?after=' + encodeURIComponent(after) : ''));
      if (page.schema !== 1 || page.table !== table || !Array.isArray(page.records)) throw new Error('backup_invalid');
      tables[table].push(...page.records);
      after = page.next;
    } while (after);
  }
  for (const item of tables.media) item.base64 = await base64Image(item.id);
  const end = await request('/backup-state');
  if (begin.changes !== end.changes) throw new Error('backup_changed_during_export');
  const time = new Date().toISOString();
  const link = node('a');
  const url = URL.createObjectURL(new Blob([JSON.stringify({ schema:1, time, tables })], { type:'application/json' }));
  link.href = url;
  link.download = 'Pharmosia-Prism-CMS-' + time.slice(0,10) + '.json';
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  message(t('أُعدّ ملف الاستعادة للتنزيل.','The recovery file is ready to download.'));
}
async function auditPanel() {
  const records = await request('/audit');
  const list = node('ul','','studio-list');
  for (const record of records) {
    const item = node('li');
    item.append(node('bdi',[displayUtc(record.at),record.action,record.entry_id?.slice(0,8)].filter(Boolean).join(' · ')));
    list.append(item);
  }
  return card(t('سجل التدقيق','Audit log'),
    records.length ? list : node('p',t('سجل التدقيق فارغ.','The audit log is empty.')),
    action(t('تنزيل نسخة الاستعادة','Download recovery backup'),exportBackup,'btn primary'));
}
function overviewPanel() {
  const now = new Date().toISOString();
  const counts = [
    [t('السجلات','Entries'),entries.length],
    [t('في الأرشيف','Archived'),entries.filter(item=>item.archived).length],
    [t('في قائمة الجدولة','Scheduled'),entries.filter(item=>pendingAt(item,now)).length],
  ];
  return card(t('نظرة عامة','Overview'),group('studio-grid',...counts.map(([name,total]) =>
    group('studio-block',node('strong',name),node('p',String(total))))));
}
async function render() {
  const ticket = ++epoch;
  renderNav();
  let panels;
  if (editor) panels = editorPanels();
  else if (current === 'overview') panels = [overviewPanel()];
  else if (current === 'media') panels = [await mediaPanel()];
  else if (current === 'settings') panels = [await settingsPanel()];
  else if (current === 'audit') panels = [await auditPanel()];
  else if (current === 'permissions') panels = [card(t('الصلاحيات','Permissions'),
    node('p',t('الجلسة مخصصة لمالك الاستوديو.','The session is restricted to the Studio owner.')),
    node('bdi',owner.owner),stepUpLink())];
  else panels = [listPanel(current)];
  if (ticket !== epoch) return;
  for (const panel of panels) panel.querySelector('h2').tabIndex = -1;
  view.replaceChildren(...panels);
  updatePreview();
}
async function refreshEntries() { entries = await request('/entries'); }
async function start() {
  applyPreferences();
  owner = await request('/session');
  document.querySelector('#owner-logout').hidden = owner.authMode !== 'independent';
  document.querySelector('#studio-owner').textContent = owner.owner;
  await refreshEntries();
  await render();
}
void start().catch(report);

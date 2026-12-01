const types = Object.freeze({
  feature: ['المميزات المتاحة', 'Available features', 'features'],
  release: ['التحديثات', 'Release notes', 'updates'],
  announcement: ['الإعلانات', 'Announcements', 'announcements'],
  guide: ['الإرشادات', 'Guides', 'guides'],
  faq: ['الأسئلة الشائعة', 'FAQ', 'help'],
  legal: ['السياسات', 'Policies', 'terms'],
  roadmap: ['خارطة الطريق', 'Roadmap', 'roadmap'],
});
const iconNames = new Set([
  ...Object.values(types).map(([, , icon]) => icon),
  'privacy', 'admin', 'preview', 'overview', 'media', 'editor',
  'settings', 'permissions', 'audit', 'publishing', 'scheduler',
]);
const externalHosts = new Set(['t.me', 'www.instagram.com', 'www.youtube.com', 'youtu.be']);
const keys = /^[a-z0-9][a-z0-9-]{0,62}$/;
const mediaId = /^[a-f0-9]{64}$/;
const svgNamespace = 'http://www.w3.org/2000/svg';
const platformNames = {
  web: ['الويب', 'Web'], android: ['أندرويد', 'Android'], ios: ['آيفون', 'iOS'],
  ipados: ['آيباد', 'iPadOS'], windows: ['ويندوز', 'Windows'], macos: ['ماك', 'macOS'],
};
const announcementNames = {
  news: ['خبر', 'News'], update: ['تحديث', 'Update'],
  promotion: ['ترويج', 'Promotion'], maintenance: ['صيانة', 'Maintenance'],
};

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (typeof value === 'string') node.textContent = value;
  if (className) node.className = className;
  return node;
}

export function prismIcon(name, variant = 'line') {
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('class', 'prism-icon prism-icon-' + variant);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(svgNamespace, 'use');
  use.setAttribute('href', '/site/prism-icons.svg#' + (iconNames.has(name) ? name : 'guides') + '-' + variant);
  svg.append(use);
  return svg;
}

function safeLink(value) {
  if (typeof value !== 'string' || /[\\\u0000-\u0020]/u.test(value)) return null;
  let url;
  try { url = new URL(value, location.origin); } catch { return null; }
  if (value.startsWith('/') && !value.startsWith('//') && url.origin === location.origin) return url.href;
  if (url.protocol === 'https:' && !url.username && !url.password && !url.port && externalHosts.has(url.hostname)) return url.href;
  return null;
}

export function renderBlocks(blocks, imagePath = id => '/api/prism/media/' + id) {
  const result = document.createDocumentFragment();
  for (const block of blocks ?? []) {
    if (!block || typeof block !== 'object') continue;
    if (block.kind === 'heading') result.append(element('h4', block.text));
    if (block.kind === 'text') result.append(element('p', block.text, 'prism-copy'));
    if (block.kind === 'notice') {
      const notice = element('aside', block.text, 'prism-notice');
      if (['violet','cyan','amber','emerald','rose'].includes(block.color)) notice.dataset.tone = block.color;
      result.append(notice);
    }
    if (block.kind === 'card') {
      const card = element('section', null, 'prism-block-card');
      card.append(element('h4', block.title), element('p', block.text, 'prism-copy'));
      result.append(card);
    }
    if (block.kind === 'list' && Array.isArray(block.items)) {
      const list = element('ul');
      for (const item of block.items) list.append(element('li', item));
      result.append(list);
    }
    if (block.kind === 'icon') result.append(prismIcon(block.name, 'glass'));
    if (block.kind === 'image' && mediaId.test(block.mediaId) && block.alt) {
      const image = element('img', null, 'prism-content-image');
      image.src = imagePath(block.mediaId);
      image.alt = block.alt;
      image.width = block.width;
      image.height = block.height;
      image.loading = 'lazy';
      image.decoding = 'async';
      result.append(image);
    }
    if (['link', 'button', 'video'].includes(block.kind)) {
      const href = safeLink(block.url);
      if (!href) continue;
      const link = element('a', block.text, block.kind === 'link' ? 'text-link' : 'btn secondary');
      link.href = href;
      if (new URL(href).origin !== location.origin) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      result.append(link);
    }
  }
  return result;
}

const normalize = text => String(text ?? '').normalize('NFKD').replace(/\p{Mark}/gu, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').toLowerCase();
const fragment = entry => 'prism-' + entry.type + '-' + entry.slug;
function renderCard(entry, language) {
  const translated = entry.locales?.[language];
  if (!translated) return null;
  const [ar, en, icon] = types[entry.type];
  const localeIndex = language === 'ar' ? 0 : 1;
  const details = element('details', null, 'prism-content-card glass');
  details.id = fragment(entry);
  const title = element('summary', null, 'prism-content-summary');
  const copy = element('span', null, 'prism-card-label');
  copy.append(element('strong', translated.title), element('small', language === 'ar' ? ar : en));
  const heading = element('span', null);
  heading.append(prismIcon(icon, 'glass'), copy);
  title.append(heading);
  details.append(title);
  const status = entry.availability === 'beta' ? ['تجريبية', 'Beta']
    : Object.hasOwn(announcementNames, entry.category) ? announcementNames[entry.category] : null;
  if (status) details.append(element('p', status[localeIndex], 'prism-notice'));
  if (translated.summary) details.append(element('p', translated.summary, 'prism-copy'));
  if (entry.version || entry.effectiveDay) {
    const meta = element('bdi', [entry.version, entry.effectiveDay].filter(Boolean).join(' · '));
    meta.className = 'prism-content-meta';
    details.append(meta);
  }
  const supported = (entry.platforms ?? []).flatMap(platform =>
    Object.hasOwn(platformNames, platform) ? [platformNames[platform][localeIndex]] : []);
  if (supported.length) details.append(element('p', supported.join(language === 'ar' ? '، ' : ', '), 'prism-content-meta'));
  details.append(renderBlocks(translated.blocks));
  const link = element('a', language === 'ar' ? 'رابط مباشر' : 'Direct link', 'text-link');
  link.href = '#' + details.id;
  details.append(link);
  if (entry.type === 'legal') {
    const history = element('details', null, 'prism-legal-history');
    const summary = element('summary', language === 'ar' ? 'الإصدارات السابقة' : 'Version history');
    const list = element('div');
    history.append(summary, list);
    let loaded = false;
    history.addEventListener('toggle', async () => {
      if (!history.open || loaded) return;
      loaded = true;
      list.textContent = language === 'ar' ? 'جارٍ التحميل…' : 'Loading…';
      try {
        const response = await fetch('/api/prism/legal/' + entry.slug, { credentials: 'omit', signal: AbortSignal.timeout(6000) });
        if (!response.ok) throw new Error();
        const { versions } = await response.json();
        if (!history.isConnected) return;
        const old = versions.filter(version => version.publishedAt !== entry.publishedAt || version.version !== entry.version);
        list.replaceChildren(...old.map(version => {
          const content = version.locales[language];
          const article = element('article', null, 'prism-block-card');
          article.append(element('h4', content.title), element('bdi', [version.version, version.effectiveDay].join(' · ')),
            renderBlocks(content.blocks));
          return article;
        }));
        if (!old.length) list.textContent = language === 'ar' ? 'لا توجد إصدارات سابقة.' : 'No previous versions.';
      } catch {
        loaded = false;
        list.textContent = language === 'ar' ? 'السجل غير متاح مؤقتًا.' : 'History is temporarily unavailable.';
      }
    });
    details.append(history);
  }
  return details;
}

async function setup() {
  const root = document.querySelector('[data-prism-content]');
  const ownerLink = document.querySelector('[data-prism-admin]');
  if (!root && !ownerLink) return;
  let response;
  try {
    response = await fetch('/api/prism/content', { credentials: 'omit', signal: AbortSignal.timeout(6000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
    response = await response.json();
  } catch { return; }
  const adminOrigin = 'https://pharmosia-prism-cms-preview.mahmoudqmr7s.workers.dev';
  const { open, install } = response.links ?? {};
  if (open === '/app/') {
    for (const link of document.querySelectorAll('[data-prism-open]')) link.href = open;
  }
  if (['/install/', '/help/#install-help'].includes(install)) {
    for (const link of document.querySelectorAll('[data-prism-install-link]')) link.href = install;
  }
  if (ownerLink && response.adminUrl === adminOrigin + '/') {
    ownerLink.href = response.adminUrl;
    ownerLink.hidden = false;
  }
  if (!root || !Array.isArray(response.entries)) return;
  const entries = response.entries.filter(entry => Object.hasOwn(types, entry.type) && keys.test(entry.slug));
  if (!entries.length) return;
  const search = root.querySelector('[data-prism-search]');
  const categories = [...root.querySelectorAll('[data-prism-category]')];
  let selected = 'all';
  const announcements = document.querySelector('[data-prism-announcements]');
  const home = entries.filter(entry => entry.type === 'announcement' && entry.placement === 'home').slice(0, 3);
  if (announcements) announcements.hidden = !home.length;
  const list = root.querySelector('[data-prism-items]');
  const empty = root.querySelector('[data-prism-empty]');
  function render() {
    const language = document.documentElement.lang === 'en' ? 'en' : 'ar';
    const expanded = new Set([...list.querySelectorAll('details[open]')].map(card => card.id));
    if (announcements && home.length) {
      announcements.querySelector('[data-prism-announcement-items]').replaceChildren(...home.flatMap(entry => {
        const card = renderCard(entry, language);
        if (!card) return [];
        const direct = card.querySelector('a[href="#' + card.id + '"]');
        if (direct) direct.remove();
        card.removeAttribute('id');
        return [card];
      }));
    }
    for (const choice of categories) {
      const type = choice.dataset.prismCategory;
      choice.hidden = type !== 'all' && !entries.some(entry => entry.type === type);
      choice.setAttribute('aria-pressed', String(type === selected));
    }
    const query = normalize(search.value).trim().split(/\s+/);
    const cards = [];
    for (const entry of entries) {
      if (selected !== 'all' && selected !== entry.type) continue;
      const words = Object.values(entry.locales ?? {}).map(item =>
        [item.title, item.summary, ...item.blocks.flatMap(block => [block.text, block.title, ...(block.items ?? [])])].join(' '));
      if (!query.every(word => normalize(words.join(' ')).includes(word))) continue;
      const card = renderCard(entry, language);
      if (!card) continue;
      card.open = expanded.has(card.id);
      cards.push(card);
    }
    list.replaceChildren(...cards);
    empty.hidden = cards.length > 0;
  }
  function followLink() {
    const id = location.hash.slice(1);
    if (!entries.some(entry => fragment(entry) === id)) return;
    selected = 'all';
    search.value = '';
    render();
    const card = document.getElementById(id);
    if (!card) return;
    card.open = true;
    card.querySelector('summary').focus({ preventScroll: true });
    card.scrollIntoView({ block: 'start' });
  }
  root.hidden = false;
  search.addEventListener('input', render);
  for (const choice of categories) choice.addEventListener('click', () => {
    selected = choice.dataset.prismCategory;
    render();
  });
  document.addEventListener('prism-language', render);
  window.addEventListener('hashchange', followLink);
  render();
  followLink();
}
void setup();

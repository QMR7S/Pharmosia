import { initInstall } from './site/install.js';

const root = document.documentElement;
const preferences = window.pharmosiaPreferences;
const languageButton = document.querySelector('#language');
const themeButton = document.querySelector('#appearance');
const resetButton = document.querySelector('#device-defaults');
const themeColors = [...document.querySelectorAll('meta[name="theme-color"]')];
const originalQueries = themeColors.map(meta => meta.media);
const textNodes = [...document.querySelectorAll('[data-ar][data-en]')];
const labels = [...document.querySelectorAll('[data-ar-label][data-en-label]')];
const localizedMetadata = document.querySelectorAll('meta[data-ar-content][data-en-content]');
const menu = document.querySelector('#mobile-menu');
const menuButton = document.querySelector('#menu-toggle');
const faqSearch = document.querySelector('#faq-search');
const faqTopic = document.querySelector('#faq-category');
const faqItems = [...document.querySelectorAll('details[data-category]')];

function filterQuestions() {
  if (!faqSearch) return;
  const normalize = value => value.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase().trim();
  const words = normalize(faqSearch.value).split(/\s+/);
  let matches = 0;
  for (const item of faqItems) {
    const content = normalize([...item.querySelectorAll('.locale-' + root.lang)]
      .map(node => node.textContent).join(' '));
    const visible = (faqTopic.value === 'all' || item.dataset.category === faqTopic.value)
      && words.every(word => content.includes(word));
    item.hidden = !visible;
    if (visible) matches++;
  }
  document.querySelector('#faq-empty').hidden = matches > 0;
}

function renderPreferences() {
  preferences.apply();
  const arabic = root.lang === 'ar';
  const dark = root.dataset.color === 'dark';
  for (const node of textNodes) node.textContent = node.dataset[root.lang];
  for (const node of labels) node.setAttribute('aria-label', arabic ? node.dataset.arLabel : node.dataset.enLabel);
  for (const meta of localizedMetadata) {
    meta.content = arabic ? meta.dataset.arContent : meta.dataset.enContent;
  }
  languageButton.lang = arabic ? 'en' : 'ar';
  languageButton.setAttribute('aria-label', arabic ? 'EN — Switch to English' : 'ع — التبديل إلى العربية');
  themeButton.setAttribute('aria-label', arabic
    ? (dark ? 'تفعيل المظهر الفاتح' : 'تفعيل المظهر الداكن')
    : (dark ? 'Switch to light mode' : 'Switch to dark mode'));
  themeColors.forEach((element, index) => {
    element.media = root.dataset.theme === 'system'
      ? originalQueries[index]
      : (originalQueries[index].includes(root.dataset.theme) ? 'all' : 'not all');
  });
  resetButton.hidden = preferences.isAutomatic();
  filterQuestions();
}

languageButton.addEventListener('click', () => {
  preferences.setLanguage(root.lang === 'ar' ? 'en' : 'ar');
  renderPreferences();
});
themeButton.addEventListener('click', () => {
  preferences.setTheme(root.dataset.color === 'dark' ? 'light' : 'dark');
  renderPreferences();
});
resetButton.addEventListener('click', () => {
  preferences.setLanguage('system');
  preferences.setTheme('system');
  renderPreferences();
  languageButton.focus({ preventScroll: true });
});
preferences.media.addEventListener('change', renderPreferences);
window.addEventListener('languagechange', renderPreferences);

menuButton.addEventListener('click', () => {
  history.pushState({ ...history.state, prismMenu: true }, '');
  menu.showModal();
  menuButton.setAttribute('aria-expanded', 'true');
});
menu.addEventListener('close', () => {
  menuButton.setAttribute('aria-expanded', 'false');
  if (history.state?.prismMenu) history.back();
});
window.addEventListener('popstate', () => {
  if (menu.open && !history.state?.prismMenu) menu.close();
});
menu.addEventListener('click', event => {
  if (event.target === menu) menu.close();
});
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.pathname === location.pathname && link.hash && history.state?.prismMenu) {
    event.preventDefault();
    const destination = link.hash;
    const { prismMenu, ...rest } = history.state;
    history.replaceState(rest, '', destination);
    menu.close();
    menuButton.setAttribute('aria-expanded', 'false');
    const target = document.getElementById(destination.slice(1));
    if (target) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    }
    fragment();
  }
}));
matchMedia('(min-width: 950px)').addEventListener('change', event => {
  if (event.matches && menu.open) menu.close();
});

function setupTabs(container) {
  const tabs = [...container.querySelectorAll('[role=tab]')];
  const tablist = container.querySelector('[role=tablist]');
  const panel = tab => document.getElementById(tab.getAttribute('aria-controls'));
  let selected = 0;
  function select(index, focus = false) {
    selected = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      const active = i === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panel(tab).hidden = !active;
    });
    const activeTab = tabs[selected];
    if (focus) activeTab.focus({ preventScroll: true });
    const bounds = tablist.getBoundingClientRect();
    const tabBounds = activeTab.getBoundingClientRect();
    const offset = Math.min(tabBounds.left - bounds.left, 0) + Math.max(tabBounds.right - bounds.right, 0);
    if (offset) tablist.scrollBy({ left: offset });
  }
  const next = () => root.dir === 'rtl' ? -1 : 1;
  tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i)));
  tablist.addEventListener('keydown', event => {
    const offsets = { ArrowRight: selected + next(), ArrowLeft: selected - next(), Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    select(offsets[event.key], true);
  });
  if (!container.hasAttribute('data-swipe')) return;
  let start;
  container.addEventListener('touchstart', event => {
    const touch = event.touches[0];
    start = event.touches.length === 1 && event.target.closest('[role=tabpanel]')
      ? [touch.clientX, touch.clientY] : undefined;
  }, { passive: true });
  container.addEventListener('touchcancel', () => { start = undefined; }, { passive: true });
  container.addEventListener('touchend', event => {
    if (!start) return;
    const [x, y] = start;
    start = undefined;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - x, dy = touch.clientY - y;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) select(selected - Math.sign(dx) * next());
  }, { passive: true });
}
document.querySelectorAll('[data-tabs]').forEach(setupTabs);

const navLinks = [...document.querySelectorAll('.nav a, .menu-links a')].filter(link => link.hash);
const navigationSections = [...new Set(navLinks.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean))];
function activeNav(id) {
  for (const link of navLinks) {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
function scrollNavigation() {
  const top = window.innerHeight * .38;
  activeNav(navigationSections.filter(section => section.getBoundingClientRect().top <= top).at(-1)?.id);
}
if (navigationSections.length && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(scrollNavigation, { rootMargin: '-38% 0px -48% 0px' });
  navigationSections.forEach(section => observer.observe(section));
}
function fragment() {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) {
    if (faqSearch && target.hidden) {
      faqSearch.value = '';
      faqTopic.value = 'all';
      filterQuestions();
    }
    target.open = true;
  }
  const section = target?.closest('main section[id]');
  if (section) activeNav(section.id);
}
window.addEventListener('hashchange', fragment);
faqSearch?.addEventListener('input', filterQuestions);
faqTopic?.addEventListener('change', filterQuestions);
document.querySelector('#copyright-year').textContent = new Date().getFullYear();
renderPreferences();
fragment();
initInstall();

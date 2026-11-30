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
const menuLanguage = menu.querySelector('[data-menu-language]');
const menuTheme = menu.querySelector('[data-menu-theme]');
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
  menuLanguage.lang = languageButton.lang;
  menuLanguage.setAttribute('aria-label', languageButton.getAttribute('aria-label'));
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

function switchLanguage() {
  const sections = [...document.querySelectorAll('main > section')];
  const anchor = sections.findLast(section => section.getBoundingClientRect().top <= 100);
  const top = anchor?.getBoundingClientRect().top;
  preferences.setLanguage(root.lang === 'ar' ? 'en' : 'ar');
  renderPreferences();
  if (anchor && !menu.open) window.scrollBy({ top: anchor.getBoundingClientRect().top - top, behavior: 'instant' });
  document.dispatchEvent(new Event('prism-language'));
}
function switchTheme() {
  preferences.setTheme(root.dataset.color === 'dark' ? 'light' : 'dark');
  renderPreferences();
}
languageButton.addEventListener('click', switchLanguage);
menuLanguage.addEventListener('click', switchLanguage);
themeButton.addEventListener('click', switchTheme);
menuTheme.addEventListener('click', switchTheme);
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
menu.querySelector('[data-menu-close]').addEventListener('click', () => menu.close());
menu.addEventListener('close', () => {
  menuButton.setAttribute('aria-expanded', 'false');
  if (history.state?.prismMenu) history.back();
});
window.addEventListener('popstate', () => {
  if (menu.open && !history.state?.prismMenu) menu.close();
});
menu.addEventListener('click', event => {
  if (event.target !== menu) return;
  const bounds = menu.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) menu.close();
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
  const indicator = container.querySelector('[data-tab-index]');
  let selected = 0;
  function markTabOverflow() {
    tablist.toggleAttribute('data-more-before', tablist.scrollLeft > 1);
    tablist.toggleAttribute('data-more-after', tablist.scrollWidth - tablist.clientWidth - tablist.scrollLeft > 1);
  }
  function exposeTab() {
    const bounds = tablist.getBoundingClientRect();
    const tabBounds = tabs[selected].getBoundingClientRect();
    const offset = Math.min(tabBounds.left - bounds.left, 0) + Math.max(tabBounds.right - bounds.right, 0);
    if (offset) tablist.scrollBy({ left: offset });
    markTabOverflow();
  }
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
    exposeTab();
    if (indicator) indicator.textContent = `${selected + 1} / ${tabs.length}`;
  }
  document.addEventListener('prism-language', exposeTab);
  tablist.addEventListener('scroll', markTabOverflow, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(markTabOverflow).observe(tablist);
  markTabOverflow();
  tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i)));
  container.querySelectorAll('[data-tab-step]').forEach(button => {
    button.addEventListener('click', () => select(selected + Number(button.dataset.tabStep)));
  });
  tablist.addEventListener('keydown', event => {
    const offsets = { ArrowRight: selected + 1, ArrowLeft: selected - 1, Home: 0, End: tabs.length - 1 };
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
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) select(selected - Math.sign(dx));
  }, { passive: true });
}
document.querySelectorAll('[data-tabs]').forEach(setupTabs);

const navLinks = [...document.querySelectorAll('.nav a, .menu-links a')].filter(link => link.hash);
const navIds = new Set(navLinks.map(link => link.hash.slice(1)));
const navigationSections = [...document.querySelectorAll('main section[id]')].filter(section => navIds.has(section.id));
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
      faqTopic.dispatchEvent(new Event('change'));
      filterQuestions();
    }
    target.open = true;
  }
  const section = target?.closest('main section[id]');
  if (section) activeNav(section.id);
}
function setupPicker(picker) {
  const select = picker.querySelector('select');
  const trigger = picker.querySelector('.picker-trigger');
  const choices = picker.querySelector('.picker-options');
  const buttons = [...choices.querySelectorAll('[data-value]')];
  const value = trigger.querySelector('[id$="-value"]');
  function sync() {
    const current = buttons.find(button => button.dataset.value === select.value);
    if (!current) return;
    for (const button of buttons) button.setAttribute('aria-selected', String(button === current));
    value.replaceChildren(...[...current.querySelector('.option-label').children].map(node => node.cloneNode(true)));
    trigger.querySelector('.picker-icon').replaceChildren(current.firstElementChild.cloneNode(true));
  }
  function close(restoreFocus) {
    choices.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  function open(focusIndex) {
    const rect = trigger.getBoundingClientRect();
    const below = innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const flip = below < 240 && above > below;
    picker.dataset.placement = flip ? 'above' : 'below';
    choices.style.maxHeight = Math.max(64, Math.min(flip ? above : below, 306)) + 'px';
    choices.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    buttons[focusIndex].focus({ preventScroll: true });
    buttons[focusIndex].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }
  function toggle() {
    if (!choices.hidden) return close(true);
    const current = buttons.findIndex(button => button.dataset.value === select.value);
    open(Math.max(0, current));
  }
  trigger.addEventListener('click', toggle);
  trigger.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    toggle();
  });
  choices.addEventListener('keydown', event => {
    const index = buttons.indexOf(document.activeElement);
    const next = { ArrowDown: (index + 1) % buttons.length, ArrowUp: (index + buttons.length - 1) % buttons.length, Home: 0, End: buttons.length - 1 };
    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      close(true);
    } else if (Object.hasOwn(next, event.key)) {
      event.preventDefault();
      buttons[next[event.key]].focus();
    }
  });
  for (const button of buttons) {
    button.addEventListener('click', () => {
      select.value = button.dataset.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      close(true);
    });
  }
  document.addEventListener('pointerdown', event => {
    if (!choices.hidden && !picker.contains(event.target)) close(false);
  });
  picker.addEventListener('focusout', event => {
    if (!choices.hidden && event.relatedTarget && !picker.contains(event.relatedTarget)) close(false);
  });
  window.addEventListener('resize', () => { if (!choices.hidden) close(true); });
  select.addEventListener('change', sync);
  picker.querySelector('label').htmlFor = trigger.id;
  select.hidden = true;
  trigger.hidden = false;
  sync();
}
window.addEventListener('hashchange', fragment);
faqSearch?.addEventListener('input', filterQuestions);
faqTopic?.addEventListener('change', filterQuestions);
document.querySelector('#copyright-year').textContent = new Date().getFullYear();
renderPreferences();
document.querySelectorAll('[data-picker]').forEach(setupPicker);
fragment();
initInstall();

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
const faqItems = [...document.querySelectorAll('.info-page details[data-category]')];

const normalizeSearch = value => value.normalize('NFKD').replace(/\p{Mark}/gu, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').toLowerCase().trim();

function resetQuestions() {
  faqSearch.value = '';
  faqTopic.value = 'all';
  faqTopic.dispatchEvent(new Event('change'));
}
function filterQuestions() {
  if (!faqSearch) return;
  const words = normalizeSearch(faqSearch.value).split(/\s+/);
  let matches = 0;
  for (const item of faqItems) {
    const content = normalizeSearch(item.textContent);
    const visible = (faqTopic.value === 'all' || item.dataset.category === faqTopic.value)
      && words.every(word => content.includes(word));
    item.hidden = !visible;
    if (visible) matches++;
  }
  document.querySelector('#faq-empty').hidden = matches > 0;
  document.querySelector('#faq-reset').hidden = !faqSearch.value && faqTopic.value === 'all';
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

function switchLanguage() {
  const sections = [...document.querySelectorAll('main > section')];
  const clearance = header.getBoundingClientRect().bottom + 12;
  const anchor = sections.findLast(section => section.getBoundingClientRect().top <= clearance);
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
themeButton.addEventListener('click', switchTheme);
resetButton.addEventListener('click', () => {
  preferences.setLanguage('system');
  preferences.setTheme('system');
  renderPreferences();
  languageButton.focus({ preventScroll: true });
});
preferences.media.addEventListener('change', renderPreferences);
window.addEventListener('languagechange', renderPreferences);

const header = document.querySelector('.top');
const bar = header.querySelector('.bar');
const desktop = matchMedia('(min-width: 1152px)');
const shortWindow = matchMedia('(max-height: 360px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let navigationFrame = 0;
function measureHeader() {
  root.style.setProperty('--sticky', `${Math.ceil(header.getBoundingClientRect().height) + 12}px`);
}
function updateHeader() {
  navigationFrame = 0;
  const compact = bar.hasAttribute('data-compact');
  bar.toggleAttribute('data-compact', !shortWindow.matches && scrollY > (compact ? 40 : 112));
  measureHeader();
}
function scheduleHeader() {
  if (!navigationFrame) navigationFrame = requestAnimationFrame(updateHeader);
}
if ('ResizeObserver' in window) new ResizeObserver(measureHeader).observe(header);
window.addEventListener('scroll', scheduleHeader, { passive: true });
window.addEventListener('resize', scheduleHeader, { passive: true });
shortWindow.addEventListener('change', scheduleHeader);
updateHeader();

function focusDestination(target) {
  if (!target) return;
  const focus = target instanceof HTMLDetailsElement ? target.querySelector('summary') : target;
  if (!focus.matches('a,button,summary,[tabindex]')) focus.tabIndex = -1;
  focus.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
}

let menuExit;
function closeMenu(destination) {
  if (!menu.open || menuExit) return;
  menu.toggleAttribute('data-closing', true);
  const finish = () => {
    if (!menuExit) return;
    menuExit = undefined;
    menu.close();
    menu.removeAttribute('data-closing');
    menuButton.setAttribute('aria-expanded', 'false');
    if (destination) {
      const { prismMenu, ...rest } = history.state ?? {};
      if (!prismMenu && location.hash !== destination) history.pushState(rest, '', destination);
      else history.replaceState(rest, '', destination);
      focusDestination(fragment());
    } else {
      (desktop.matches ? bar.querySelector('.brand') : menuButton).focus({ preventScroll: true });
      if (history.state?.prismMenu) history.back();
    }
  };
  menuExit = finish;
  const animation = reducedMotion.matches ? null : menu.getAnimations().find(item => item.animationName === 'drop-out');
  if (animation) animation.finished.then(finish, finish);
  else finish();
}
menuButton.addEventListener('click', () => {
  if (menu.open || desktop.matches) return;
  if (!history.state?.prismMenu) history.pushState({ ...history.state, prismMenu: true }, '');
  menu.showModal();
  menuButton.setAttribute('aria-expanded', 'true');
});
menu.querySelector('[data-menu-close]').addEventListener('click', () => closeMenu());
menu.addEventListener('cancel', event => {
  event.preventDefault();
  closeMenu();
});
window.addEventListener('popstate', () => {
  if (menu.open && !history.state?.prismMenu) closeMenu();
});
menu.addEventListener('click', event => {
  if (event.target !== menu) return;
  const bounds = menu.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeMenu();
});
menu.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const controls = [...menu.querySelectorAll('a[href], button:not([disabled])')];
  const edge = event.shiftKey ? controls.at(0) : controls.at(-1);
  if (document.activeElement !== edge) return;
  event.preventDefault();
  (event.shiftKey ? controls.at(-1) : controls.at(0)).focus();
});
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (link.pathname === location.pathname && link.hash) {
    event.preventDefault();
    closeMenu(link.hash);
  }
}));
desktop.addEventListener('change', event => { if (event.matches) closeMenu(); });
reducedMotion.addEventListener('change', event => { if (event.matches) menuExit?.(); });

function setupTabs(container) {
  const tabs = [...container.querySelectorAll('[role=tab]')];
  const tablist = container.querySelector('[role=tablist]');
  const panel = tab => document.getElementById(tab.getAttribute('aria-controls'));
  const indicator = container.querySelector('[data-tab-index]');
  const stepButtons = [...container.querySelectorAll('[data-tab-step]')];
  const journey = container.hasAttribute('data-journey');
  let selected = 0;
  let journeyStep = 0;

  function markTabOverflow() {
    const bounds = tablist.getBoundingClientRect();
    tablist.toggleAttribute('data-more-before', tabs.some(tab => tab.getBoundingClientRect().left < bounds.left - 1));
    tablist.toggleAttribute('data-more-after', tabs.some(tab => tab.getBoundingClientRect().right > bounds.right + 1));
  }
  function exposeTab() {
    const bounds = tablist.getBoundingClientRect();
    const tabBounds = tabs[selected].getBoundingClientRect();
    const offset = Math.min(tabBounds.left - bounds.left - 5, 0) + Math.max(tabBounds.right - bounds.right + 5, 0);
    if (offset) tablist.scrollBy({ left: offset, behavior: 'instant' });
    markTabOverflow();
  }
  function showJourneyStep() {
    if (!journey) return;
    const steps = [...panel(tabs[selected]).querySelectorAll('[data-journey-step]')];
    steps.forEach((step, index) => {
      step.hidden = index !== journeyStep;
      step.setAttribute('value', index + 1);
    });
    container.querySelector('[data-journey-count]').value = `${journeyStep + 1} / ${steps.length}`;
    const previous = container.querySelector('[data-journey-prev]');
    const next = container.querySelector('[data-journey-next]');
    const focus = document.activeElement;
    previous.disabled = journeyStep === 0;
    next.disabled = journeyStep === steps.length - 1;
    if (focus === previous && previous.disabled) next.focus({ preventScroll: true });
    if (focus === next && next.disabled) previous.focus({ preventScroll: true });
  }
  function select(index, focus = false) {
    selected = Math.min(tabs.length - 1, Math.max(0, index));
    tabs.forEach((tab, i) => {
      const active = i === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panel(tab).hidden = !active;
    });
    const activeTab = tabs[selected];
    const focused = document.activeElement;
    if (focus) activeTab.focus({ preventScroll: true });
    exposeTab();
    if (indicator) indicator.textContent = `${selected + 1} / ${tabs.length}`;
    for (const button of stepButtons) {
      const destination = selected + Number(button.dataset.tabStep);
      button.disabled = destination < 0 || destination >= tabs.length;
    }
    if (stepButtons.includes(focused) && focused.disabled) {
      stepButtons.find(button => !button.disabled).focus({ preventScroll: true });
    }
    journeyStep = 0;
    showJourneyStep();
  }
  document.addEventListener('prism-language', exposeTab);
  tablist.addEventListener('scroll', markTabOverflow, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(exposeTab).observe(tablist);
  tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i)));
  stepButtons.forEach(button => {
    button.addEventListener('click', () => select(selected + Number(button.dataset.tabStep)));
  });
  tablist.addEventListener('keydown', event => {
    const direction = root.dir === 'rtl' ? -1 : 1;
    const offsets = { ArrowRight: selected + direction, ArrowLeft: selected - direction, Home: 0, End: tabs.length - 1 };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    select(offsets[event.key], true);
  });
  if (journey) {
    container.querySelector('.journey-actions').hidden = false;
    container.querySelector('[data-journey-prev]').addEventListener('click', () => { journeyStep--; showJourneyStep(); });
    container.querySelector('[data-journey-next]').addEventListener('click', () => { journeyStep++; showJourneyStep(); });
    container.querySelector('[data-journey-reset]').addEventListener('click', () => { journeyStep = 0; showJourneyStep(); });
  }
  select(0);
  if (!container.hasAttribute('data-swipe')) return;
  let start;
  container.addEventListener('touchstart', event => {
    const touch = event.touches[0];
    const interactive = event.target.closest('a,button,input,label,select,summary');
    start = !interactive && event.touches.length === 1 && event.target.closest('[role=tabpanel]')
      ? [touch.clientX, touch.clientY] : undefined;
  }, { passive: true });
  container.addEventListener('touchcancel', () => { start = undefined; }, { passive: true });
  container.addEventListener('touchend', event => {
    if (!start) return;
    const [x, y] = start;
    start = undefined;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - x, dy = touch.clientY - y;
    const direction = root.dir === 'rtl' ? -1 : 1;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) select(selected - direction * Math.sign(dx));
  }, { passive: true });
}
document.querySelectorAll('[data-tabs]').forEach(setupTabs);

const showcase = document.querySelector('.showcase');
if (showcase) {
  const expand = showcase.querySelector('#showcase-expand');
  expand.addEventListener('click', () => {
    const expanded = showcase.toggleAttribute('data-expanded');
    expand.setAttribute('aria-expanded', String(expanded));
    expand.querySelector('[data-expand-label]').hidden = expanded;
    expand.querySelector('[data-collapse-label]').hidden = !expanded;
  });
  const search = showcase.querySelector('#sample-search');
  search.addEventListener('input', () => {
    const query = normalizeSearch(search.value);
    const results = [...showcase.querySelectorAll('.canvas-courses li')];
    results.forEach(item => { item.hidden = !normalizeSearch(item.textContent).includes(query); });
    showcase.querySelector('[data-demo-empty]').hidden = results.some(item => !item.hidden);
  });
  showcase.querySelectorAll('[data-demo-filter]').forEach(filter => {
    filter.addEventListener('change', () => {
      filter.closest('.product-canvas').querySelectorAll('[data-kind]').forEach(item => {
        item.hidden = filter.value !== 'all' && item.dataset.kind !== filter.value;
      });
    });
  });
  const seek = showcase.querySelector('#sample-seek');
  seek.addEventListener('input', () => { seek.nextElementSibling.value = seek.value + '%'; });
  const sampleProgress = showcase.querySelector('.canvas-progress');
  sampleProgress.addEventListener('change', () => {
    const count = sampleProgress.querySelectorAll('input:checked').length;
    sampleProgress.querySelector('progress').value = count;
    sampleProgress.querySelector('output').value = `${count} / 3`;
  });
  const studio = showcase.querySelector('.canvas-instructor');
  const studioSteps = [...studio.querySelectorAll('li')];
  studio.querySelector('[data-studio-next]').addEventListener('click', () => {
    const active = studio.querySelector('[aria-current]');
    active.removeAttribute('aria-current');
    studioSteps[(studioSteps.indexOf(active) + 1) % studioSteps.length].setAttribute('aria-current', 'step');
  });
}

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
      resetQuestions();
    }
    const parent = target.parentElement.closest('details');
    if (parent) parent.open = true;
    target.open = true;
  }
  const section = target?.closest('main section[id]');
  if (section) activeNav(section.id);
  return target;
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
window.addEventListener('hashchange', () => {
  const target = fragment();
  if (target instanceof HTMLDetailsElement) focusDestination(target);
});
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#quick-"], .nav a[href="/#install"], .nav a[href="/#policies"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const inline = { '#install': '#quick-install', '#policies': '#quick-support' };
  const hash = inline[link.hash] ?? link.hash;
  if (!document.getElementById(hash.slice(1))) return;
  event.preventDefault();
  if (location.hash !== hash) history.pushState(history.state, '', hash);
  focusDestination(fragment());
});
const guidance = document.querySelector('#guidance');
guidance?.addEventListener('toggle', event => {
  const open = event.target;
  if (!open.matches('.quick-panel[open]')) return;
  guidance.querySelectorAll('.quick-panel[open]').forEach(panel => {
    if (panel !== open) panel.open = false;
  });
}, true);
guidance?.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const panel = event.target.closest('details[open]');
  if (!panel) return;
  event.preventDefault();
  panel.open = false;
  panel.querySelector('summary').focus();
});
document.querySelector('#faq-reset')?.addEventListener('click', () => {
  resetQuestions();
  faqSearch.focus();
});

faqSearch?.addEventListener('input', filterQuestions);
faqTopic?.addEventListener('change', filterQuestions);
document.querySelector('#copyright-year').textContent = new Date().getFullYear();
renderPreferences();
document.querySelectorAll('[data-picker]').forEach(setupPicker);
const footerBreakpoint = matchMedia('(min-width: 768px)');
function setFooterDefaults() {
  document.querySelectorAll('.foot-links details').forEach(group => { group.open = footerBreakpoint.matches; });
}
footerBreakpoint.addEventListener('change', setFooterDefaults);
setFooterDefaults();

document.querySelectorAll('[data-share-controls]').forEach(controls => {
  controls.hidden = false;
  const url = controls.querySelector('input');
  const statuses = [...controls.querySelectorAll('[data-share-status]')];
  let pending = false;
  for (const action of controls.querySelectorAll('button')) {
    action.addEventListener('click', async () => {
      if (pending) return;
      pending = true;
      controls.setAttribute('aria-busy', 'true');
      let result;
      try {
        if (action.hasAttribute('data-copy')) {
          await navigator.clipboard.writeText(url.value);
          result = 'copied';
        } else {
          await navigator.share({ title: controls.dataset.shareTitle, url: url.value });
          result = 'shared';
        }
      } catch (error) {
        result = error.name === 'AbortError' && action.hasAttribute('data-share') ? 'cancelled' : 'manual';
      } finally {
        pending = false;
        controls.removeAttribute('aria-busy');
      }
      for (const status of statuses) status.hidden = status.dataset.shareStatus !== result;
      url.hidden = result !== 'manual';
      if (!url.hidden) {
        url.focus();
        url.select();
      } else if (document.activeElement === document.body) action.focus();
    });
  }
});

const guide = document.querySelector('#site-guide');
if (guide) {
  guide.hidden = false;
  const query = guide.querySelector('#guide-query');
  const more = guide.querySelector('#guide-more');
  const entries = [...guide.querySelectorAll('li')];
  let expanded = false;
  function showGuideResults() {
    const terms = normalizeSearch(query.value).split(/\s+/).filter(Boolean);
    let matches = 0;
    for (const [index, entry] of entries.entries()) {
      const content = normalizeSearch(entry.textContent + ' ' + entry.dataset.keywords);
      entry.hidden = terms.length ? !terms.every(term => content.includes(term)) : !expanded && index >= 4;
      if (!entry.hidden) matches++;
    }
    guide.querySelector('#guide-empty').hidden = matches > 0;
    more.hidden = terms.length > 0;
    more.setAttribute('aria-expanded', String(expanded));
    more.querySelector('[data-guide-expand]').hidden = expanded;
    more.querySelector('[data-guide-collapse]').hidden = !expanded;
  }
  query.addEventListener('input', showGuideResults);
  guide.querySelector('#guide-clear').addEventListener('click', () => {
    query.value = '';
    expanded = false;
    showGuideResults();
    query.focus();
  });
  more.addEventListener('click', () => {
    expanded = !expanded;
    showGuideResults();
  });
  showGuideResults();
}

const readiness = document.querySelector('#quick-instructor');
if (readiness) {
  const checks = [...readiness.querySelectorAll('[data-ready]')];
  const progress = readiness.querySelector('progress');
  const output = readiness.querySelector('output');
  const clear = readiness.querySelector('#ready-reset');
  function showReadiness() {
    const count = checks.filter(check => check.checked).length;
    progress.value = count;
    output.value = `${count} / ${checks.length}`;
  }
  readiness.addEventListener('change', showReadiness);
  clear.hidden = false;
  clear.addEventListener('click', () => {
    checks.forEach(check => { check.checked = false; });
    showReadiness();
  });
  showReadiness();
}
fragment();
initInstall();

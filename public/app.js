import { initInstall } from './site/install.js';

const root = document.documentElement;
const preferences = window.pharmosiaPreferences;
const languageButton = document.querySelector('#language');
const themeButton = document.querySelector('#appearance');
const resetButtons = document.querySelectorAll('[data-device-defaults]');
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
const searchableText = element => {
  const values = [element.textContent, element.dataset?.ar, element.dataset?.en];
  element.querySelectorAll?.('[data-ar][data-en]').forEach(node => {
    values.push(node.dataset.ar, node.dataset.en);
  });
  return values.filter(Boolean).join(' ');
};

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
    const content = normalizeSearch(searchableText(item));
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
  resetButtons.forEach(button => { button.hidden = preferences.isAutomatic(); });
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
resetButtons.forEach(button => button.addEventListener('click', () => {
  preferences.setLanguage('system');
  preferences.setTheme('system');
  renderPreferences();
  (menu.open ? menu.querySelector('[data-menu-close]') : languageButton).focus({ preventScroll: true });
}));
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
      menuButton.focus({ preventScroll: true });
      if (history.state?.prismMenu) history.back();
    }
  };
  menuExit = finish;
  const animation = reducedMotion.matches ? null : menu.getAnimations().find(item => item.animationName === 'drop-out');
  if (animation) animation.finished.then(finish, finish);
  else finish();
}
menuButton.addEventListener('click', () => {
  if (menu.open) return;
  if (!history.state?.prismMenu) history.pushState({ ...history.state, prismMenu: true }, '');
  menu.toggleAttribute('data-rail', desktop.matches && compactRail);
  railButton.setAttribute('aria-pressed', String(compactRail));
  menu.showModal();
  menuButton.setAttribute('aria-expanded', 'true');
});
let compactRail = false;
const railButton = menu.querySelector('[data-menu-rail]');
railButton.addEventListener('click', () => {
  compactRail = !compactRail;
  menu.toggleAttribute('data-rail', compactRail);
  railButton.setAttribute('aria-pressed', String(compactRail));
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
  const controls = [...menu.querySelectorAll('a[href], button:not([disabled])')].filter(item => item.getClientRects().length);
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
desktop.addEventListener('change', event => { menu.toggleAttribute('data-rail', event.matches && compactRail); });
reducedMotion.addEventListener('change', event => { if (event.matches) menuExit?.(); });

function setupTabs(container) {
  const tabs = [...container.querySelectorAll('[role=tab]')];
  const tablist = container.querySelector('[role=tablist]');
  const panel = tab => document.getElementById(tab.getAttribute('aria-controls'));
  const indicator = container.querySelector('[data-tab-index]');
  const stepButtons = [...container.querySelectorAll('[data-tab-step]')];
  let selected = 0;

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
    results.forEach(item => { item.hidden = !normalizeSearch(searchableText(item)).includes(query); });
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

const navLinks = [...document.querySelectorAll('.nav a, .menu-links a, .foot-links a')].filter(link => link.hash);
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
function setupAnchoredPanel(trigger, panel, onClose) {
  const component = trigger.parentElement;
  const hasPopover = typeof panel.showPopover === 'function';
  const insideHeader = header.contains(component);
  let open = false;
  let frame = 0;

  if (hasPopover) panel.setAttribute('popover', 'manual');
  function place() {
    frame = 0;
    const rect = trigger.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewTop = viewport?.offsetTop ?? 0;
    const viewBottom = viewTop + (viewport?.height ?? innerHeight);
    const dialogHeader = component.closest('dialog')?.querySelector('header');
    const headerBottom = dialogHeader?.getBoundingClientRect().bottom
      ?? (shortWindow.matches ? 0 : header.getBoundingClientRect().bottom);
    const topEdge = Math.max(viewTop + 8, headerBottom + 6);
    const bottomEdge = viewBottom - 8;
    const gap = 6;
    if ((!insideHeader && rect.bottom <= topEdge) || rect.top >= bottomEdge) return close(false);
    const belowStart = Math.max(topEdge, rect.bottom + gap);
    const above = Math.max(0, rect.top - topEdge - gap);
    const below = Math.max(0, bottomEdge - belowStart);
    const required = Math.min(320, panel.scrollHeight + 2);
    const flip = below < required && above > below;
    const available = flip ? above : below;
    if (available < 44) return close(false);
    panel.style.setProperty('--anchor-space', Math.min(available, 320) + 'px');
    component.dataset.placement = flip ? 'above' : 'below';
    if (hasPopover) {
      panel.style.setProperty('--anchor-x', rect.left + 'px');
      panel.style.setProperty('--anchor-width', rect.width + 'px');
      const height = panel.getBoundingClientRect().height;
      panel.style.setProperty('--anchor-y', (flip ? rect.top - gap - height : belowStart) + 'px');
    }
  }

  function schedule() {
    if (open && !frame) frame = requestAnimationFrame(place);
  }
  function close(restoreFocus) {
    if (!open) return;
    open = false;
    if (hasPopover) panel.hidePopover();
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    onClose?.();
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  function show() {
    open = true;
    panel.hidden = false;
    if (hasPopover) panel.showPopover();
    trigger.setAttribute('aria-expanded', 'true');
    place();
    return open;
  }
  component.addEventListener('keydown', event => {
    if (!open || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close(true);
  });
  document.addEventListener('pointerdown', event => {
    if (!component.contains(event.target)) close(false);
  });
  component.addEventListener('focusout', event => {
    if (event.relatedTarget && !component.contains(event.relatedTarget)) close(false);
  });
  window.addEventListener('scroll', schedule, { capture: true, passive: true });
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('scroll', schedule);
  document.addEventListener('prism-language', schedule);
  document.addEventListener('close', () => close(false), true);
  return { show, close, isOpen: () => open };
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
    const icon = current.querySelector('svg:not(.option-check)');
    if (icon) trigger.querySelector('.picker-icon').replaceChildren(icon.cloneNode(true));
  }
  const anchored = setupAnchoredPanel(trigger, choices);
  function toggle() {
    if (anchored.isOpen()) return anchored.close(true);
    const current = buttons.find(button => button.dataset.value === select.value) ?? buttons[0];
    if (anchored.show()) {
      current.focus({ preventScroll: true });
      choices.scrollTop = current.offsetTop - choices.clientHeight / 2 + current.offsetHeight / 2;
    }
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
    if (event.key === 'Tab') {
      anchored.close(true);
    } else if (Object.hasOwn(next, event.key)) {
      event.preventDefault();
      buttons[next[event.key]].focus();
    }
  });
  for (const button of buttons) {
    button.addEventListener('click', () => {
      select.value = button.dataset.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      anchored.close(true);
    });
  }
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
document.querySelectorAll('[data-link-picker]').forEach(picker => {
  const trigger = picker.querySelector('button');
  const panel = picker.querySelector('.link-options');
  const anchored = setupAnchoredPanel(trigger, panel);
  picker.querySelector('[data-link-fallback]').hidden = true;
  panel.hidden = true;
  trigger.hidden = false;
  trigger.addEventListener('click', () => {
    if (anchored.isOpen()) anchored.close(true);
    else if (anchored.show()) panel.querySelector('a').focus({ preventScroll: true });
  });
  panel.addEventListener('click', event => {
    if (event.target.closest('a')) anchored.close(true);
  });
  panel.addEventListener('keydown', event => {
    const links = [...panel.querySelectorAll('a')];
    const index = links.indexOf(document.activeElement);
    const next = { ArrowDown: (index + 1) % links.length, ArrowUp: (index + links.length - 1) % links.length, Home: 0, End: links.length - 1 };
    if (!Object.hasOwn(next, event.key)) return;
    event.preventDefault();
    links[next[event.key]].focus();
  });
});

const journey = document.querySelector('[data-journey]');
if (journey) {
  const role = journey.querySelector('#journey-role');
  const step = journey.querySelector('#journey-step');
  const progress = new Map([...role.options].map(option => [option.value, 1]));
  const panels = journey.querySelectorAll('[data-journey-role]');
  const nodes = [...journey.querySelectorAll('[data-journey-node]')];
  const previous = journey.querySelector('[data-journey-prev]');
  const next = journey.querySelector('[data-journey-next]');
  function renderJourney() {
    const current = progress.get(role.value);
    for (const panel of panels) {
      panel.hidden = panel.dataset.journeyRole !== role.value;
      panel.querySelectorAll('[data-journey-step]').forEach(item => { item.hidden = item.value !== current; });
    }
    nodes.forEach((node, index) => {
      if (index + 1 === current) node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    });
    journey.querySelector('[data-journey-count]').value = `${current} / ${nodes.length}`;
    previous.disabled = current === 1;
    next.disabled = current === nodes.length;
    if (document.activeElement === previous && previous.disabled) next.focus({ preventScroll: true });
    if (document.activeElement === next && next.disabled) previous.focus({ preventScroll: true });
  }
  function goTo(index) {
    step.value = String(Math.max(1, Math.min(nodes.length, index)));
    step.dispatchEvent(new Event('change'));
  }
  step.addEventListener('change', () => {
    progress.set(role.value, Number(step.value));
    renderJourney();
  });
  role.addEventListener('change', () => goTo(progress.get(role.value)));
  previous.addEventListener('click', () => goTo(Number(step.value) - 1));
  next.addEventListener('click', () => goTo(Number(step.value) + 1));
  journey.querySelector('[data-journey-reset]').addEventListener('click', () => goTo(1));
  nodes.forEach(node => node.addEventListener('click', () => goTo(Number(node.dataset.journeyNode))));
  journey.querySelectorAll('.journey-selectors, .journey-track, .journey-actions').forEach(item => { item.hidden = false; });
  renderJourney();
}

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
      const content = normalizeSearch(searchableText(entry) + ' ' + entry.dataset.keywords);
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
const activationRole = document.querySelector('#activation-role');
if (activationRole) {
  const instructions = document.querySelectorAll('[data-activation-role]');
  function showActivationRole() {
    instructions.forEach(item => { item.hidden = item.dataset.activationRole !== activationRole.value; });
  }
  activationRole.addEventListener('change', showActivationRole);
  showActivationRole();
}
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

const installDialog = document.querySelector('#install-dialog');
if (installDialog && typeof installDialog.showModal === 'function') {
  const content = document.querySelector('[data-install-content]');
  const home = content.parentElement;
  const closeButton = installDialog.querySelector('[data-guide-close]');
  let opener;
  function closeInstall() {
    if (!installDialog.open) return;
    installDialog.close();
    home.append(content);
    opener?.focus({ preventScroll: true });
    if (history.state?.prismInstall) history.back();
  }
  for (const link of document.querySelectorAll('[data-install-guide]')) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      history.pushState({ ...history.state, prismInstall: true }, '');
      installDialog.querySelector('[data-install-dialog-body]').append(content);
      installDialog.showModal();
      closeButton.focus({ preventScroll: true });
    });
  }
  closeButton.addEventListener('click', closeInstall);
  installDialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeInstall();
  });
  installDialog.addEventListener('click', event => {
    if (event.target !== installDialog) return;
    const bounds = installDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeInstall();
  });
  window.addEventListener('popstate', () => {
    if (!history.state?.prismInstall) closeInstall();
  });
}

/* Prism Fluid Engine — one passive pointer layer; native click and hit boxes remain untouched. */
(() => {
  const selector = '.btn:not(.text-link), .control, .picker-trigger, [role="tab"], .nav a, .menu-links a, .foot-links a, .social-card > a, [data-journey-node]';
  let pressed = null;
  let hovered = null;
  let queued = null;
  let frame = 0;
  function targetOf(node) {
    return node instanceof Element ? node.closest(selector) : null;
  }
  function setHover(element) {
    if (hovered === element) return;
    hovered?.removeAttribute('data-prism-hover');
    hovered = element;
    hovered?.setAttribute('data-prism-hover', '');
  }
  function setPoint(element, x, y) {
    const rect = element.getBoundingClientRect();
    const px = Math.max(0, Math.min(100, ((x - rect.left) / Math.max(1, rect.width)) * 100));
    const py = Math.max(0, Math.min(100, ((y - rect.top) / Math.max(1, rect.height)) * 100));
    const dx = reducedMotion.matches ? 0 : Math.max(-2.2, Math.min(2.2, (px - 50) / 18));
    const dy = reducedMotion.matches ? 0 : Math.max(-2.2, Math.min(2.2, (py - 50) / 18));
    element.style.setProperty('--prism-x', px.toFixed(2) + '%');
    element.style.setProperty('--prism-y', py.toFixed(2) + '%');
    element.style.setProperty('--prism-dx', dx.toFixed(2) + 'px');
    element.style.setProperty('--prism-dy', dy.toFixed(2) + 'px');
  }
  function schedulePoint(element, x, y) {
    queued = { element, x, y };
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const next = queued;
      queued = null;
      if (next?.element?.isConnected) setPoint(next.element, next.x, next.y);
    });
  }
  function clearPressed(pointerId) {
    if (!pressed || (pointerId !== undefined && pressed.id !== pointerId)) return;
    pressed.element.removeAttribute('data-prism-press');
    pressed.element.style.setProperty('--prism-dx', '0px');
    pressed.element.style.setProperty('--prism-dy', '0px');
    pressed = null;
  }
  document.addEventListener('pointerdown', event => {
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const element = targetOf(event.target);
    if (!element || element.disabled || element.getAttribute('aria-disabled') === 'true') return;
    clearPressed();
    pressed = { id: event.pointerId, element };
    if (event.pointerType === 'mouse') setHover(element);
    schedulePoint(element, event.clientX, event.clientY);
    element.setAttribute('data-prism-press', '');
  }, { capture: true, passive: true });
  document.addEventListener('pointermove', event => {
    if (pressed?.id === event.pointerId) {
      schedulePoint(pressed.element, event.clientX, event.clientY);
      return;
    }
    if (event.pointerType !== 'mouse') return;
    const element = targetOf(event.target);
    setHover(element);
    if (element) schedulePoint(element, event.clientX, event.clientY);
  }, { passive: true });
  document.addEventListener('pointerup', event => clearPressed(event.pointerId), { passive: true });
  document.addEventListener('pointercancel', event => clearPressed(event.pointerId), { passive: true });
  document.addEventListener('lostpointercapture', event => clearPressed(event.pointerId), { passive: true });
  document.addEventListener('pointerout', event => {
    if (event.pointerType === 'mouse' && !event.relatedTarget) setHover(null);
  }, { passive: true });
  document.addEventListener('keydown', event => {
    if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
    const element = targetOf(document.activeElement);
    if (!element || element.disabled || element.getAttribute('aria-disabled') === 'true') return;
    if (event.key === ' ' && !(element instanceof HTMLButtonElement)) return;
    element.setAttribute('data-prism-press', '');
  }, true);
  document.addEventListener('keyup', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const element = targetOf(document.activeElement);
    element?.removeAttribute('data-prism-press');
  }, true);
  document.addEventListener('focusout', event => {
    if (event.target instanceof Element) event.target.removeAttribute('data-prism-press');
  }, true);
  window.addEventListener('blur', () => { clearPressed(); setHover(null); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearPressed(); setHover(null); }
  });
})();

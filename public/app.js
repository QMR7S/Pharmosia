const page = document.documentElement;
const languageMenu = document.getElementById('language-menu');
const appearanceMenu = document.getElementById('appearance-menu');
const languageSelect = document.getElementById('language');
const appearanceSelect = document.getElementById('appearance');
const languageValue = document.getElementById('language-value');
const languageKey = 'pharmosia-site-language';
const appearanceKey = 'pharmosia-site-appearance';
const headings = {
  ar: 'Pharmosia | فارموسيا',
  en: 'Pharmosia | University Medical Education',
};
let installPrompt;

function preference(key, options) {
  try {
    const saved = localStorage.getItem(key);
    if (options.includes(saved)) return saved;
  } catch {}
  return 'system';
}

function savePreference(key, value) {
  try {
    if (value === 'system') localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

function systemLanguage() {
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  return languages.map(value => value?.split('-')[0]?.toLowerCase())
    .find(value => value === 'ar' || value === 'en') || 'ar';
}

function setLanguage(choice) {
  const language = choice === 'system' ? systemLanguage() : choice;
  page.lang = language;
  page.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = headings[language];
  for (const element of document.querySelectorAll('[data-ar][data-en]')) {
    element.textContent = element.dataset[language];
  }
  for (const element of document.querySelectorAll('[data-ar-label][data-en-label]')) {
    element.setAttribute('aria-label', language === 'ar' ? element.dataset.arLabel : element.dataset.enLabel);
  }
  languageValue.textContent = language === 'ar' ? 'ع' : 'EN';
}

function setAppearance(choice) {
  page.dataset.theme = choice;
  const dark = choice === 'dark';
  for (const element of document.querySelectorAll('meta[name="theme-color"]')) {
    const match = element.dataset.originalMedia;
    if (choice === 'system') element.media = match;
    else element.media = match.includes(dark ? 'dark' : 'light') ? 'all' : 'not all';
  }
}

for (const element of document.querySelectorAll('meta[name="theme-color"]')) {
  element.dataset.originalMedia = element.media;
}
languageSelect.value = preference(languageKey, ['ar', 'en']);
appearanceSelect.value = preference(appearanceKey, ['light', 'dark']);
setLanguage(languageSelect.value);
setAppearance(appearanceSelect.value);

languageSelect.addEventListener('change', () => {
  savePreference(languageKey, languageSelect.value);
  setLanguage(languageSelect.value);
});
appearanceSelect.addEventListener('change', () => {
  savePreference(appearanceKey, appearanceSelect.value);
  setAppearance(appearanceSelect.value);
});
window.addEventListener('languagechange', () => {
  if (languageSelect.value === 'system') setLanguage('system');
});

for (const menu of [languageMenu, appearanceMenu]) {
  menu.addEventListener('toggle', () => {
    if (menu.open) (menu === languageMenu ? appearanceMenu : languageMenu).open = false;
  });
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
}
document.addEventListener('click', event => {
  for (const menu of [languageMenu, appearanceMenu]) {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  }
});

const previews = Array.from(document.querySelectorAll('[data-preview]'));
for (const button of previews) {
  button.addEventListener('click', () => {
    for (const option of previews) {
      const selected = option === button;
      option.setAttribute('aria-pressed', selected);
      document.getElementById(option.getAttribute('aria-controls')).hidden = !selected;
    }
  });
}

const navigation = Array.from(document.querySelectorAll('.nav a'));
function updateLocation() {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) target.open = true;
  const section = target?.closest('main section[id]');
  for (const link of navigation) {
    if (link.hash === '#' + section?.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
for (const link of document.querySelectorAll('a[href^="#"]')) {
  const target = document.getElementById(link.hash.slice(1));
  if (target instanceof HTMLDetailsElement) link.addEventListener('click', () => { target.open = true; });
}
window.addEventListener('hashchange', updateLocation);
updateLocation();

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
for (const link of document.querySelectorAll('[data-install]')) {
  link.addEventListener('click', async event => {
    if (!installPrompt || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const prompt = installPrompt;
    installPrompt = undefined;
    try { await prompt.prompt(); } catch { location.hash = 'install'; }
  });
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

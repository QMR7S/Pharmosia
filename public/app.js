const page = document.documentElement;
const languages = [...document.querySelectorAll('[data-language]')];
const themeButton = document.getElementById('appearance');
const restore = document.getElementById('device-defaults');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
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
  for (const button of languages) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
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
let languageChoice = preference(languageKey, ['ar', 'en']);
let themeChoice = preference(appearanceKey, ['light', 'dark']);

function refreshPreferences() {
  setLanguage(languageChoice);
  setAppearance(themeChoice);
  const dark = themeChoice === 'system' ? systemTheme.matches : themeChoice === 'dark';
  themeButton.classList.toggle('is-dark', dark);
  const label = page.lang === 'ar'
    ? (dark ? 'تفعيل المظهر الفاتح' : 'تفعيل المظهر الداكن')
    : (dark ? 'Switch to light mode' : 'Switch to dark mode');
  themeButton.setAttribute('aria-label', label);
  themeButton.title = label;
  restore.hidden = languageChoice === 'system' && themeChoice === 'system';
}
for (const button of languages) {
  button.addEventListener('click', () => {
    languageChoice = button.dataset.language;
    savePreference(languageKey, languageChoice);
    refreshPreferences();
  });
}
themeButton.addEventListener('click', () => {
  themeChoice = themeButton.classList.contains('is-dark') ? 'light' : 'dark';
  savePreference(appearanceKey, themeChoice);
  refreshPreferences();
});
restore.addEventListener('click', () => {
  languageChoice = themeChoice = 'system';
  savePreference(languageKey, 'system');
  savePreference(appearanceKey, 'system');
  refreshPreferences();
  languages.find(button => button.dataset.language === page.lang).focus();
});
systemTheme.addEventListener('change', refreshPreferences);
window.addEventListener('languagechange', refreshPreferences);
refreshPreferences();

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

const page = document.documentElement;
const languageButton = document.getElementById('lang');
let installPrompt;

function setLanguage(language) {
  page.lang = language;
  page.dir = language === 'ar' ? 'rtl' : 'ltr';
  for (const element of document.querySelectorAll('[data-ar][data-en]')) {
    element.textContent = element.dataset[language];
  }
  languageButton.textContent = language === 'ar' ? 'EN' : 'عربي';
  languageButton.setAttribute('aria-label', language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
  try { localStorage.setItem('pharmosia-language', language); } catch {}
}

let language = 'ar';
try { if (localStorage.getItem('pharmosia-language') === 'en') language = 'en'; } catch {}
setLanguage(language);
languageButton.addEventListener('click', () => setLanguage(page.lang === 'ar' ? 'en' : 'ar'));

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
document.getElementById('install-app').addEventListener('click', async event => {
  if (!installPrompt) return;
  event.preventDefault();
  const prompt = installPrompt;
  installPrompt = undefined;
  try { await prompt.prompt(); } catch { location.hash = 'install'; }
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

function openLinkedPolicy() {
  const element = document.getElementById(location.hash.slice(1));
  if (element instanceof HTMLDetailsElement) element.open = true;
}
window.addEventListener('hashchange', openLinkedPolicy);
openLinkedPolicy();

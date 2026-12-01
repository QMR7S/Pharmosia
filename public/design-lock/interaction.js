import { translations } from './copy.js';

const root = document.documentElement;
const settings = window.pharmosiaPreferences;
const select = selector => document.querySelector(selector);
const themeButton = select('#themeToggle');
const languageButton = select('#langToggle');
const menuButton = select('#menuToggle');
const navigation = select('#mobileNav');
const guide = select('#installGuide');
const result = select('#installResult');
const waiting = select('#review-install-wait');
let deferred;
let resultKey;

const messages = {
  ar: {
    installAwaiting:'بانتظار قرارك في المتصفح…',
    installRequested:'وافق المتصفح على طلب التثبيت. أكمل التعليمات التي يعرضها.',
    installDismissed:'أُغلق طلب التثبيت. يمكنك استخدام الدليل أدناه.',
    installFailed:'تعذّر فتح طلب التثبيت. استخدم الدليل أدناه.',
    installOffline:'أنت بلا اتصال. أعد الاتصال وحاول مجددًا.',
    installComplete:'أكّد المتصفح تثبيت التطبيق.',
    installTelegram:'افتح هذه الصفحة في متصفح الجهاز لعرض خيارات التثبيت.',
    installTechNote:'يعتمد ظهور خيار التثبيت على المتصفح والجهاز.',
  },
  en: {
    installAwaiting:'Waiting for your browser choice…',
    installRequested:'The browser accepted the install request. Complete the steps it displays.',
    installDismissed:'The installation prompt closed. You can use the guide below.',
    installFailed:'The install prompt could not open. Use the guide below.',
    installOffline:'You are offline. Reconnect and try again.',
    installComplete:'The browser confirmed installation.',
    installTelegram:'Open this page in your device browser to see installation options.',
    installTechNote:'Installation availability depends on your browser and device.',
  },
};
function copy(key) { return messages[root.lang]?.[key] ?? translations[root.lang]?.[key]; }

function device() {
  const agent = navigator.userAgent;
  if (window.TelegramWebviewProxy || /Telegram/i.test(agent)) return { name:'Telegram', disclosure:0, fallback:'installTelegram' };
  if (/iPhone|iPad|iPod/i.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return { name:'iOS / iPadOS', disclosure:1, fallback:'installIOS' };
  if (/Android/i.test(agent)) return { name:'Android', disclosure:0, fallback:'installAndroid' };
  if (/Windows/i.test(agent)) return { name:'Windows', disclosure:2, fallback:'installDesktop' };
  if (/Macintosh/i.test(agent)) return { name:'macOS', disclosure:3, fallback:'installDesktop' };
  return { name:copy('deviceOther'), disclosure:0, fallback:'installUnsupported' };
}

function applyAppearance() {
  const theme = root.dataset.color;
  root.dataset.theme = theme;
  themeButton.setAttribute('aria-pressed', String(theme === 'dark'));
  document.querySelectorAll('[data-logo-dark]').forEach(image => {
    image.src = theme === 'dark' ? image.dataset.logoDark : image.dataset.logoLight;
  });
  select('meta[name="theme-color"]').content = theme === 'dark' ? '#101218' : '#e9edf4';
  const icon = select('#themeIcon');
  icon.replaceChildren(...select('#'+theme+'-theme-icon').content.firstElementChild.cloneNode(true).children);
}

function applyLanguage() {
  const arabic = root.lang === 'ar';
  for (const element of document.querySelectorAll('[data-i18n]')) {
    const value = copy(element.dataset.i18n);
    if (value !== undefined) element.textContent = value;
  }
  for (const element of document.querySelectorAll('[data-ar][data-en]')) {
    element.textContent = arabic ? element.dataset.ar : element.dataset.en;
  }
  languageButton.textContent = arabic ? 'EN' : 'عربي';
  languageButton.setAttribute('aria-label', arabic ? 'Switch to English' : 'التبديل إلى العربية');
  themeButton.setAttribute('aria-label', arabic ? 'تبديل المظهر' : 'Toggle theme');
  menuButton.setAttribute('aria-label', arabic ? 'قائمة التنقل' : 'Navigation menu');
  select('#deviceLabel').textContent = copy('deviceFound') + device().name;
  if (deferred) select('#installStatus').textContent = copy('installReady');
  if (resultKey) result.textContent = copy(resultKey);
  document.dispatchEvent(new Event('prism-language'));
}

function setMenu(open, restoreFocus = false) {
  navigation.hidden = !open;
  navigation.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  if (restoreFocus) menuButton.focus();
}

function showResult(key, openGuide = true) {
  resultKey = key;
  result.textContent = copy(key);
  result.hidden = false;
  if (openGuide) guide.querySelectorAll('details')[device().disclosure].open = true;
}

async function install(event) {
  const fromHero = event.currentTarget.id === 'installTop';
  if (!navigator.onLine || !deferred) {
    showResult(navigator.onLine ? device().fallback : 'installOffline');
  } else {
    const prompt = deferred;
    deferred = null;
    waiting.hidden = false;
    result.hidden = true;
    try {
      await prompt.prompt();
      showResult((await prompt.userChoice).outcome === 'accepted' ? 'installRequested' : 'installDismissed', false);
    } catch { showResult('installFailed'); }
    finally { waiting.hidden = true; }
  }
  if (fromHero) select('#install').scrollIntoView();
}

languageButton.addEventListener('click', () => {
  settings.setLanguage(root.lang === 'ar' ? 'en' : 'ar');
  applyLanguage();
  applyAppearance();
});
themeButton.addEventListener('click', () => {
  settings.setTheme(root.dataset.color === 'dark' ? 'light' : 'dark');
  applyAppearance();
});
settings.media.addEventListener('change', () => { settings.apply(); applyAppearance(); });
menuButton.addEventListener('click', () => setMenu(navigation.hidden));
navigation.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !navigation.hidden) setMenu(false, true); });
select('#installTop').addEventListener('click', install);
select('#installAction').addEventListener('click', install);
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferred = event;
  applyLanguage();
});
window.addEventListener('appinstalled', () => { deferred = null; showResult('installComplete', false); });
document.querySelectorAll('.btn').forEach(button => button.addEventListener('pointermove', event => {
  const point = button.getBoundingClientRect();
  button.style.setProperty('--mx', (event.clientX - point.left) + 'px');
  button.style.setProperty('--my', (event.clientY - point.top) + 'px');
}));
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
applyAppearance();
applyLanguage();

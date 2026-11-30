const page = document.documentElement;
const byId = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
let mode = query.get('view') === 'signup' ? 'signup' : 'login';
let role = query.get('role') === 'doctor' ? 'doctor' : 'student';
let status = 'checking';
let available = false;
let busy = false;

const messages = {
  checking: ['جارٍ التحقق من الاتصال…', 'Checking connection…'],
  ready: ['', ''],
  unavailable: ['الدخول غير متاح حاليًا. أعد المحاولة لاحقًا.', 'Sign-in is currently unavailable. Please try again later.'],
  account_not_allowed: ['هذا الحساب غير مضاف إلى المعاينة.', 'This account is not on the preview allowlist.'],
  google_access_denied: ['لم يكتمل تسجيل الدخول باستخدام Google.', 'Google sign-in was cancelled.'],
  signup_required: ['هذا الحساب يحتاج إلى التسجيل أولًا.', 'Create an account before signing in.'],
  closed: ['التسجيل لهذا الحساب مغلق حاليًا.', 'Registration for this account is currently closed.'],
  failed: ['تعذر إكمال الدخول. أعد المحاولة.', 'Sign-in could not be completed. Try again.'],
  connecting: ['جارٍ الاتصال بـ Google…', 'Connecting to Google…'],
  rate_limited: ['محاولات كثيرة. أعد المحاولة بعد دقيقة.', 'Too many attempts. Try again in one minute.'],
};

function renderStatus() {
  const element = byId('auth-status');
  element.textContent = messages[status][page.lang === 'en' ? 1 : 0];
  element.dataset.error = !['checking', 'ready', 'connecting'].includes(status);
  byId('google').disabled = !available || busy;
}

function renderMode() {
  const signup = mode === 'signup';
  byId('login').setAttribute('aria-pressed', !signup);
  byId('signup').setAttribute('aria-pressed', signup);
  byId('student').setAttribute('aria-pressed', role === 'student');
  byId('doctor').setAttribute('aria-pressed', role === 'doctor');
  byId('signup-fields').hidden = !signup;
  byId('signup-steps').hidden = !signup;
  byId('doctor-note').hidden = role !== 'doctor';
  byId('terms-consent').required = signup;
  byId('auth-title').textContent = signup
    ? (page.lang === 'ar' ? 'أنشئ حسابك' : 'Create your account')
    : byId('auth-title').dataset[page.lang];
  byId('auth-subtitle').textContent = signup
    ? (page.lang === 'ar' ? 'اختر نوع الحساب وتابع التحقق عبر Google.' : 'Choose an account type and verify it with Google.')
    : byId('auth-subtitle').dataset[page.lang];
}

function setLanguage(language) {
  page.lang = language;
  page.dir = language === 'ar' ? 'rtl' : 'ltr';
  for (const element of document.querySelectorAll('[data-ar][data-en]')) {
    element.textContent = element.dataset[language];
  }
  byId('theme').setAttribute('aria-label', language === 'ar' ? byId('theme').dataset.arLabel : byId('theme').dataset.enLabel);
  byId('ar').setAttribute('aria-pressed', language === 'ar');
  byId('en').setAttribute('aria-pressed', language === 'en');
  try { localStorage.setItem('pharmosia-language', language); } catch {}
  renderMode();
  renderStatus();
}

function setTheme(dark) {
  page.dataset.theme = dark ? 'dark' : 'light';
  byId('theme').setAttribute('aria-pressed', dark);
  document.querySelector('meta[name=theme-color]').content = dark ? '#041514' : '#e6f6f3';
  try { localStorage.setItem('pharmosia-app-theme', page.dataset.theme); } catch {}
}

let language = 'ar';
let dark = false;
try {
  if (localStorage.getItem('pharmosia-language') === 'en') language = 'en';
  dark = localStorage.getItem('pharmosia-app-theme') === 'dark';
} catch {}
setLanguage(language);
setTheme(dark);
byId('ar').addEventListener('click', () => setLanguage('ar'));
byId('en').addEventListener('click', () => setLanguage('en'));
byId('theme').addEventListener('click', () => setTheme(page.dataset.theme !== 'dark'));
for (const option of ['login', 'signup']) {
  byId(option).addEventListener('click', () => { mode = option; renderMode(); });
}
for (const option of ['student', 'doctor']) {
  byId(option).addEventListener('click', () => { role = option; renderMode(); });
}

byId('auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (!available || busy) return;
  busy = true;
  status = 'connecting';
  renderStatus();
  try {
    const intent = mode === 'signup' ? role : 'login';
    const response = await fetch('/api/auth/google/start', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store', referrerPolicy: 'same-origin',
      headers: { 'X-Pharmosia-Auth': 'start', 'X-Pharmosia-Entry': intent },
    });
    if (response.status === 429) {
      status = 'rate_limited';
      return;
    }
    if (!response.ok) throw Error('Google sign-in unavailable');
    const url = new URL((await response.json()).authorizationUrl);
    if (url.origin !== 'https://accounts.google.com' || url.pathname !== '/o/oauth2/v2/auth') {
      throw Error('Unexpected authentication provider');
    }
    location.assign(url.href);
  } catch {
    status = 'failed';
  } finally {
    if (status !== 'connecting') busy = false;
    renderStatus();
  }
});

function showAccount(user) {
  byId('anonymous').hidden = true;
  byId('authenticated').hidden = false;
  byId('display-name').textContent = user.display_name;
  const admin = user.roles.some(item => ['owner', 'admin', 'support'].includes(item));
  const instructor = user.roles.includes('instructor');
  const student = user.roles.includes('student');
  byId('control').hidden = !admin;
  byId('studio').hidden = !instructor;
  byId('learn').hidden = !student;
  byId('doctor-instructions').hidden = role !== 'doctor' || admin || instructor || !student;
  byId('instructions-link').hidden = role === 'doctor' || admin || instructor || !student;
}

async function checkSession() {
  try {
    const response = await fetch('/api/me', { cache: 'no-store' });
    if (response.ok) {
      showAccount((await response.json()).user);
      return;
    }
    if (response.status !== 401) throw Error('Session check unavailable');
    available = true;
    const error = query.get('error');
    status = error ? (Object.hasOwn(messages, error) ? error : 'failed') : 'ready';
    if (error === 'signup_required') mode = 'signup';
    renderMode();
  } catch {
    status = 'unavailable';
  } finally {
    renderStatus();
  }
}

checkSession();
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

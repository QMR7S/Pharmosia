const form = document.querySelector('#owner-login');
const status = document.querySelector('#login-status');
const button = form.querySelector('button');
const link = document.querySelector('#owner-recovery-link');
const recoveryInput = document.querySelector('#recovery-input');
const setup = document.querySelector('#recovery-setup');
const codeInput = document.querySelector('#code-input');
const mode = new URLSearchParams(location.search).get('step');
let challenge;

if (mode === 'verify') {
  document.querySelector('#heading').textContent = 'Verify sensitive action';
  button.textContent = 'Verify';
  link.hidden = true;
}
if (mode === 'recovery') {
  document.querySelector('#heading').textContent = 'Recover authenticator';
  recoveryInput.hidden = false;
  form.elements.recovery.required = true;
  form.elements.code.required = false;
  codeInput.hidden = true;
  button.textContent = 'Get setup key';
  link.textContent = 'Back to sign in';
  link.href = '/owner-login.html';
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  button.disabled = true;
  form.setAttribute('aria-busy', 'true');
  status.textContent = 'Verifying…';
  const fields = Object.fromEntries(new FormData(form));
  if (challenge) fields.challenge = challenge;
  const path = mode === 'verify' ? '/reauth' : mode === 'recovery'
    ? (challenge ? '/recovery/finish' : '/recovery/start') : '/login';
  try {
    const response = await fetch('/api/owner' + path, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
    });
    if (!response.ok) {
      status.textContent = response.status === 429 ? 'Too many requests. Try again later.'
        : 'Verification failed. Check your credentials and authenticator code.';
      return;
    }
    if (path === '/recovery/start') {
      const result = await response.json();
      challenge = result.challenge;
      setup.hidden = false;
      document.querySelector('#setup-key').textContent = result.seed;
      codeInput.hidden = false;
      form.elements.code.required = true;
      button.textContent = 'Confirm new authenticator';
      status.textContent = 'Enter your password, recovery code and the code from the new authenticator.';
      form.elements.password.focus();
    } else {
      form.reset();
      location.replace(path === '/recovery/finish' ? '/owner-login.html' : '/');
    }
  } catch {
    status.textContent = 'Service unavailable. Try again later.';
  } finally {
    form.elements.password.value = '';
    form.elements.code.value = '';
    form.elements.recovery.value = '';
    button.disabled = false;
    form.removeAttribute('aria-busy');
  }
});

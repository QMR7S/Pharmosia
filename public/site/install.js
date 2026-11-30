function deviceType() {
  const agent = navigator.userAgent;
  if (window.TelegramWebviewProxy || /Telegram/i.test(agent) || /(?:^|[?#&])tgWebAppVersion=/.test(location.hash)) return 'telegram';
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(agent)) return 'android';
  return 'desktop';
}

export function initInstall() {
  const device = document.querySelector('#install-device');
  const direct = document.querySelector('[data-install-direct]');
  const hints = document.querySelectorAll('[data-device]');
  const running = document.querySelector('[data-standalone]');
  const promptError = document.querySelector('[data-install-error]');
  const standalone = matchMedia('(display-mode: standalone)');
  let available;
  const isStandalone = () => standalone.matches || navigator.standalone === true;
  function render() {
    if (!device) return;
    for (const hint of hints) hint.hidden = device.value !== hint.dataset.device;
    running.hidden = !isStandalone();
    direct.hidden = !available || isStandalone();
  }
  if (device) device.value = deviceType();
  device?.addEventListener('change', render);
  standalone.addEventListener('change', render);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    available = event;
    render();
  });
  window.addEventListener('appinstalled', () => {
    available = undefined;
    render();
  });
  async function promptInstall(event) {
    if (!available || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const prompt = available;
    available = undefined;
    promptError.hidden = true;
    try {
      await prompt.prompt();
    } catch {
      promptError.hidden = false;
      device.scrollIntoView({ block: 'center' });
      device.focus({ preventScroll: true });
    }
    if (document.activeElement === direct) device?.focus();
    render();
  }
  direct?.addEventListener('click', promptInstall);
  document.querySelectorAll('[data-install]').forEach(link => link.addEventListener('click', promptInstall));
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

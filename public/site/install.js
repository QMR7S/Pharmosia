function deviceType() {
  const agent = navigator.userAgent;
  if (window.TelegramWebviewProxy || /Telegram/i.test(agent) || /(?:^|[?#&])tgWebAppVersion=/.test(location.hash)) return 'telegram';
  if (/iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return 'ipad';
  if (/iPhone|iPod/.test(agent)) return 'ios';
  if (/Android/i.test(agent)) return 'android';
  if (/Windows/.test(agent)) return 'windows';
  if (/Macintosh/.test(agent)) return 'macos';
  return 'desktop';
}

export function initInstall() {
  const device = document.querySelector('#install-device');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (!device) return;
  const progress = document.querySelector('[data-install-progress]');
  const direct = document.querySelector('[data-install-direct]');
  const hints = document.querySelectorAll('[data-device]');
  const running = document.querySelector('[data-standalone]');
  const promptError = document.querySelector('[data-install-error]');
  const dismissed = document.querySelector('[data-install-dismissed]');
  const offline = document.querySelector('[data-install-offline]');
  const deviceTrigger = document.querySelector('#install-device-trigger');
  const standalone = matchMedia('(display-mode: standalone)');
  let available;
  const isStandalone = () => standalone.matches || navigator.standalone === true;
  function render() {
    for (const hint of hints) hint.hidden = device.value !== hint.dataset.device;
    running.hidden = !isStandalone();
    offline.hidden = navigator.onLine;
    direct.hidden = !available || isStandalone() || !navigator.onLine;
  }
  device.value = deviceType();
  device.dispatchEvent(new Event('change'));
  device.addEventListener('change', render);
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
  window.addEventListener('online', render);
  window.addEventListener('offline', render);
  async function promptInstall(event) {
    if (!available || isStandalone() || !navigator.onLine || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const prompt = available;
    available = undefined;
    promptError.hidden = true;
    dismissed.hidden = true;
    event.currentTarget.dispatchEvent(new Event('prism-install-guide'));
    progress.hidden = false;
    try {
      await prompt.prompt();
      if (prompt.userChoice && (await prompt.userChoice).outcome === 'dismissed') dismissed.hidden = false;
    } catch {
      promptError.hidden = false;
      deviceTrigger.scrollIntoView({ block: 'center' });
      deviceTrigger.focus({ preventScroll: true });
    } finally {
      progress.hidden = true;
    }
    if (document.activeElement === direct) deviceTrigger.focus({ preventScroll: true });
    render();
  }
  direct?.addEventListener('click', promptInstall);
  document.querySelectorAll('[data-install]').forEach(link => link.addEventListener('click', promptInstall));
  render();
}

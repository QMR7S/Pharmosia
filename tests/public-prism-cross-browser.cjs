'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium, firefox, webkit } = require('playwright');

const engineName = process.env.PHARMOSIA_BROWSER || 'chromium';
const engine = { chromium, firefox, webkit }[engineName];
if (!engine) throw new Error('Unsupported PHARMOSIA_BROWSER: ' + engineName);

const origin = process.env.PHARMOSIA_TEST_ORIGIN || 'http://127.0.0.1:8765';
const routes = [
  '/', '/about/', '/help/', '/install/', '/privacy/', '/terms/',
  '/subscriptions/', '/instructor-policy/', '/content-policy/', '/contact/', '/accessibility/',
];
const widths = [320, 360, 375, 390, 430, 480, 768, 820, 1024, 1200, 1440, 1920];
const locales = [
  { locale: 'ar-IQ', lang: 'ar', dir: 'rtl' },
  { locale: 'en-US', lang: 'en', dir: 'ltr' },
];
const schemes = ['dark', 'light'];
const report = {
  engine: engineName,
  expectedCases: routes.length * widths.length * locales.length * schemes.length,
  passedCases: 0,
  interactions: [],
  failures: [],
  cases: [],
};

async function choose(page, id, value) {
  await page.locator('#' + id + '-trigger').click();
  await page.locator('#' + id + '-choices [data-value="' + value + '"]').click();
  assert.equal(await page.locator('#' + id).inputValue(), value, id + ' selected value');
}

async function runInteractions(page, locale, scheme) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });

  const menuToggle = page.locator('#menu-toggle');
  const menu = page.locator('#mobile-menu');
  await menuToggle.click();
  await menu.waitFor({ state: 'visible' });
  assert.equal(await menuToggle.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  assert.equal(await menuToggle.getAttribute('aria-expanded'), 'false');

  const beforeLanguage = await page.locator('html').getAttribute('lang');
  await page.locator('#language').click();
  assert.equal(await page.locator('html').getAttribute('lang'), beforeLanguage === 'ar' ? 'en' : 'ar');
  await page.locator('#language').click();
  assert.equal(await page.locator('html').getAttribute('lang'), beforeLanguage);

  const beforeColor = await page.locator('html').getAttribute('data-color');
  await page.locator('#appearance').click();
  const afterColor = await page.locator('html').getAttribute('data-color');
  assert.notEqual(afterColor, beforeColor);
  await page.locator('#appearance').click();
  assert.equal(await page.locator('html').getAttribute('data-color'), beforeColor);

  assert.equal(await page.locator('#explore [role="tab"]').count(), 9);
  await page.locator('#preview-study').click();
  assert.equal(await page.locator('#panel-study').isVisible(), true);

  await choose(page, 'journey-role', 'teacher');
  await page.locator('[data-journey-next]').click();
  await page.locator('[data-journey-next]').click();
  assert.equal((await page.locator('[data-journey-count]').textContent()).trim(), '3 / 5');
  await choose(page, 'journey-role', 'student');
  assert.equal((await page.locator('[data-journey-count]').textContent()).trim(), '1 / 5');
  await page.locator('[data-journey-next]').click();
  assert.equal((await page.locator('[data-journey-count]').textContent()).trim(), '2 / 5');
  await choose(page, 'journey-role', 'teacher');
  assert.equal((await page.locator('[data-journey-count]').textContent()).trim(), '3 / 5');

  await page.goto(origin + '/install/', { waitUntil: 'domcontentloaded' });
  const trigger = page.locator('#install-device-trigger');
  const choices = page.locator('#install-device-choices');
  await trigger.press('ArrowDown');
  await choices.waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await choices.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'install-device-trigger');

  await trigger.scrollIntoViewIfNeeded();
  const before = await trigger.boundingBox();
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => document.querySelector('#install-device-trigger')?.hasAttribute('data-prism-press'));
  await page.waitForFunction(() => !!document.querySelector('#install-device-trigger')?.style.getPropertyValue('--prism-x'));
  const during = await trigger.boundingBox();
  assert.ok(Math.abs(during.x - before.x) < 0.1);
  assert.ok(Math.abs(during.y - before.y) < 0.1);
  assert.ok(Math.abs(during.width - before.width) < 0.1);
  assert.ok(Math.abs(during.height - before.height) < 0.1);
  assert.equal(await trigger.evaluate(node => getComputedStyle(node).transform), 'none');
  await page.mouse.up();
  await page.waitForFunction(() => !document.querySelector('#install-device-trigger')?.hasAttribute('data-prism-press'));
  await page.keyboard.press('Escape');

  // Native touch/pen cancellation and keyboard equivalence.
  const cancelled = await trigger.evaluate(element => {
    const rect = element.getBoundingClientRect();
    element.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerId: 71, pointerType: 'touch', isPrimary: true,
      clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
    }));
    return element.hasAttribute('data-prism-press');
  });
  assert.equal(cancelled, true);
  await trigger.evaluate(element => element.dispatchEvent(new PointerEvent('pointercancel', {
    bubbles: true, pointerId: 71, pointerType: 'touch', isPrimary: true,
  })));
  assert.equal(await trigger.evaluate(element => element.hasAttribute('data-prism-press')), false);
  const keyboardTarget = page.locator('#language');
  const keyboardLanguageBefore = await page.locator('html').getAttribute('lang');
  await keyboardTarget.focus();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'language');
  await page.keyboard.down('Enter');
  assert.equal(await keyboardTarget.evaluate(element => element.hasAttribute('data-prism-press')), true);
  await page.keyboard.up('Enter');
  assert.equal(await keyboardTarget.evaluate(element => element.hasAttribute('data-prism-press')), false);
  assert.equal(await page.locator('html').getAttribute('lang'), keyboardLanguageBefore === 'ar' ? 'en' : 'ar');
  await trigger.evaluate(element => {
    const rect = element.getBoundingClientRect();
    element.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, pointerId: 72, pointerType: 'pen', isPrimary: true,
      clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
    }));
  });
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.equal(await trigger.evaluate(element => element.hasAttribute('data-prism-press')), false);

  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  await page.setViewportSize({ width: 844, height: 390 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  const reducedMotion = await trigger.evaluate(element => ({
    matches: matchMedia('(prefers-reduced-motion: reduce)').matches,
    transition: getComputedStyle(element.querySelector('.picker-icon')).transitionDuration,
  }));
  assert.equal(reducedMotion.matches, true);
  assert.equal(reducedMotion.transition, '0s');
  report.interactions.push({ locale, scheme, menu: 'PASS', preferences: 'PASS', ninePreviews: 'PASS', independentJourneys: 'PASS', pickerKeyboard: 'PASS', pointerHitArea: 'PASS', pointerCancel: 'PASS', penBlurCleanup: 'PASS', keyboardPress: 'PASS', text200Percent: 'PASS', shortLandscape: 'PASS', reducedMotion: 'PASS' });
}

async function runStorageChecks(browser) {
  const invalidContext = await browser.newContext({ locale: 'ar-IQ', colorScheme: 'dark', serviceWorkers: 'block' });
  await invalidContext.addInitScript(() => {
    localStorage.setItem('pharmosia-site-language', 'fr');
    localStorage.setItem('pharmosia-site-appearance', 'neon');
  });
  const invalidPage = await invalidContext.newPage();
  const invalidErrors = [];
  invalidPage.on('pageerror', error => invalidErrors.push(error.message));
  await invalidPage.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  assert.equal(await invalidPage.locator('html').getAttribute('lang'), 'ar');
  assert.equal(await invalidPage.locator('html').getAttribute('data-theme'), 'system');
  assert.equal(await invalidPage.locator('html').getAttribute('data-color'), 'dark');
  assert.deepEqual(await invalidPage.evaluate(() => [
    localStorage.getItem('pharmosia-site-language'),
    localStorage.getItem('pharmosia-site-appearance'),
  ]), [null, null]);
  await invalidPage.evaluate(() => {
    window.pharmosiaPreferences.setLanguage('unsupported');
    window.pharmosiaPreferences.setTheme('unsupported');
  });
  assert.equal(await invalidPage.locator('html').getAttribute('lang'), 'ar');
  assert.equal(await invalidPage.locator('html').getAttribute('data-theme'), 'system');
  assert.deepEqual(invalidErrors, []);
  await invalidContext.close();

  const blockedContext = await browser.newContext({ locale: 'ar-IQ', colorScheme: 'light', serviceWorkers: 'block' });
  await blockedContext.addInitScript(() => {
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      Object.defineProperty(Storage.prototype, method, {
        configurable: true,
        value() { throw new DOMException('Storage denied', 'SecurityError'); },
      });
    }
  });
  const blockedPage = await blockedContext.newPage();
  const blockedErrors = [];
  blockedPage.on('pageerror', error => blockedErrors.push(error.message));
  await blockedPage.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  assert.equal(await blockedPage.locator('html').getAttribute('lang'), 'ar');
  assert.equal(await blockedPage.locator('html').getAttribute('data-color'), 'light');
  await blockedPage.locator('#language').click();
  assert.equal(await blockedPage.locator('html').getAttribute('lang'), 'en');
  await blockedPage.locator('#appearance').click();
  assert.ok(['light', 'dark'].includes(await blockedPage.locator('html').getAttribute('data-theme')));
  assert.deepEqual(blockedErrors, []);
  report.interactions.push({ invalidStoredPreferences: 'PASS', deniedStorage: 'PASS' });
  await blockedContext.close();
}

async function runMotionChecks(browser) {
  const context = await browser.newContext({
    locale: 'en-US', colorScheme: 'dark', reducedMotion: 'no-preference', serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(origin + '/install/', { waitUntil: 'domcontentloaded' });
    const trigger = page.locator('#install-device-trigger');
    await trigger.scrollIntoViewIfNeeded();
    const before = await trigger.boundingBox();
    const pointerPoint = { x: before.x + before.width * 0.25, y: before.y + before.height / 2 };
    const hitTest = await page.evaluate(({ x, y }) => {
      const target = document.querySelector('#install-device-trigger');
      const actual = document.elementFromPoint(x, y);
      const className = actual?.getAttribute('class')?.trim().replace(/\\s+/g, '.') || '';
      return {
        inside: Boolean(target && actual && (actual === target || target.contains(actual))),
        actual: actual ? actual.tagName.toLowerCase() + (actual.id ? '#' + actual.id : '') + (className ? '.' + className : '') : 'none',
      };
    }, pointerPoint);
    assert.equal(hitTest.inside, true, 'motion pointer must hit the install control; elementFromPoint=' + hitTest.actual);
    await page.mouse.move(pointerPoint.x, pointerPoint.y);
    await page.waitForFunction(() => {
      const element = document.querySelector('#install-device-trigger');
      return element?.hasAttribute('data-prism-hover') &&
        Math.abs(parseFloat(element.style.getPropertyValue('--prism-dx'))) > 0.5;
    });
    const motion = await trigger.evaluate(element => ({
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      transition: getComputedStyle(element.querySelector('.picker-icon')).transitionDuration,
      iconTransform: getComputedStyle(element.querySelector('.picker-icon')).transform,
      parentTransform: getComputedStyle(element).transform,
    }));
    assert.equal(motion.reduced, false);
    assert.notEqual(motion.transition, '0s');
    assert.notEqual(motion.iconTransform, 'none');
    assert.equal(motion.parentTransform, 'none');
    await page.mouse.down();
    await page.waitForFunction(() => document.querySelector('#install-device-trigger')?.hasAttribute('data-prism-press'));
    const during = await trigger.boundingBox();
    assert.ok(Math.abs(during.x - before.x) < 0.1);
    assert.ok(Math.abs(during.y - before.y) < 0.1);
    assert.ok(Math.abs(during.width - before.width) < 0.1);
    assert.ok(Math.abs(during.height - before.height) < 0.1);
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('#install-device-trigger')?.hasAttribute('data-prism-press'));
    assert.deepEqual(errors, []);
    report.interactions.push({ normalMotion: 'PASS', reactiveLight: 'PASS', iconMovement: 'PASS', fixedHitArea: 'PASS' });
  } finally {
    await context.close();
  }
}

async function main() {
  const browser = await engine.launch({
    headless: true,
    ...(engineName === 'chromium' ? { args: ['--no-sandbox', '--disable-setuid-sandbox'] } : {}),
  });
  try {
    for (const locale of locales) {
      for (const scheme of schemes) {
        const context = await browser.newContext({
          viewport: { width: 390, height: 844 },
          locale: locale.locale,
          colorScheme: scheme,
          reducedMotion: 'reduce',
          serviceWorkers: 'block',
        });
        context.setDefaultTimeout(7000);
        const page = await context.newPage();
        const errors = [];
        const failed = [];
        let fontsReady = false;
        page.on('pageerror', error => errors.push(error.message));
        page.on('response', response => {
          if (response.url().startsWith(origin) && response.status() >= 400 && !response.url().endsWith('/favicon.ico')) failed.push({ url: response.url(), status: response.status() });
        });
        try {
          for (const route of routes) {
            for (const width of widths) {
              const height = width <= 480 ? 844 : width <= 1024 ? 900 : 1000;
              await page.setViewportSize({ width, height });
              const errorsBefore = errors.length;
              const failedBefore = failed.length;
              const response = await page.goto(origin + route, { waitUntil: 'domcontentloaded', timeout: 15000 });
              assert.equal(response?.status(), 200, engineName + ' ' + route + ' ' + width + ' response');
              if (!fontsReady) {
                await page.evaluate(() => document.fonts.ready);
                fontsReady = true;
              }
              const state = await page.evaluate(() => {
                const root = document.documentElement;
                const visibleTargets = [...document.querySelectorAll('.btn:not(.text-link), .control, .picker-trigger, [role="tab"]')]
                  .filter(node => node.getClientRects().length > 0);
                const undersized = visibleTargets.filter(node => node.getBoundingClientRect().height < 43);
                const resources = performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname);
                return {
                  lang: root.lang,
                  dir: root.dir,
                  color: getComputedStyle(root).colorScheme,
                  overflow: root.scrollWidth - root.clientWidth,
                  h1: [...document.querySelectorAll('h1')].filter(node => node.getClientRects().length > 0).length,
                  undersized: undersized.map(node => ({ tag: node.tagName, id: node.id, cls: node.className, height: node.getBoundingClientRect().height })),
                  css: resources.includes('/site.css'),
                  app: resources.includes('/app.js'),
                  preferences: resources.includes('/site/preferences.js'),
                  lucide: document.querySelectorAll('svg[stroke-width="2"]').length,
                };
              });
              assert.equal(state.lang, locale.lang, engineName + ' ' + route + ' lang ' + width);
              assert.equal(state.dir, locale.dir, engineName + ' ' + route + ' dir ' + width);
              assert.equal(state.color, scheme, engineName + ' ' + route + ' color ' + width);
              assert.ok(state.overflow <= 1, engineName + ' ' + route + ' overflow ' + width + ': ' + JSON.stringify(state));
              assert.ok(state.h1 >= 1, engineName + ' ' + route + ' visible h1 ' + width);
              assert.deepEqual(state.undersized, [], engineName + ' ' + route + ' touch targets ' + width);
              assert.equal(state.css, true, engineName + ' ' + route + ' stylesheet');
              assert.equal(state.app, true, engineName + ' ' + route + ' app script');
              assert.equal(state.preferences, true, engineName + ' ' + route + ' preference script');
              assert.ok(state.lucide >= 1, engineName + ' ' + route + ' inline Lucide icons');
              assert.equal(errors.length, errorsBefore, engineName + ' ' + route + ' runtime errors: ' + errors.slice(errorsBefore).join('; '));
              assert.equal(failed.length, failedBefore, engineName + ' ' + route + ' failed resources: ' + JSON.stringify(failed.slice(failedBefore)));
              report.passedCases++;
              report.cases.push({ route, width, locale: locale.locale, scheme, overflow: state.overflow, lucide: state.lucide });
            }
          }
          await runInteractions(page, locale.locale, scheme);
          assert.deepEqual(errors, [], engineName + ' accumulated page errors');
          assert.deepEqual(failed, [], engineName + ' accumulated failed resources');
        } catch (error) {
          report.failures.push({ locale: locale.locale, scheme, error: String(error) });
          throw error;
        } finally {
          await context.close();
        }
      }
    }
    await runStorageChecks(browser);
    await runMotionChecks(browser);
  } finally {
    await browser.close();
    if (process.env.PHARMOSIA_CROSS_BROWSER_EVIDENCE) {
      await fs.mkdir(process.env.PHARMOSIA_CROSS_BROWSER_EVIDENCE, { recursive: true });
      await fs.writeFile(
        process.env.PHARMOSIA_CROSS_BROWSER_EVIDENCE + '/' + engineName + '-route-matrix.json',
        JSON.stringify(report, null, 2),
      );
    }
    console.log(JSON.stringify({ engine: engineName, expectedCases: report.expectedCases, passedCases: report.passedCases, interactions: report.interactions, failures: report.failures }, null, 2));
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

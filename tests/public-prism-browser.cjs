const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const url = process.env.PHARMOSIA_TEST_URL || 'http://127.0.0.1:8765';
const evidence = process.env.PHARMOSIA_EVIDENCE_DIR;
const widths = process.env.PHARMOSIA_FUNCTION_ONLY ? [] : [320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440, 1920];
const report = { viewports: [], functional: [], axe: [] };
const origin = new URL(url).origin;

async function screenshot(locator, name, options = {}) {
  if (evidence) await locator.screenshot({ path: path.join(evidence, name + '.png'), animations: 'disabled', ...options });
}

async function audit(page, name) {
  if (!process.env.PHARMOSIA_AXE) return;
  await page.evaluate(await fs.readFile(process.env.PHARMOSIA_AXE, 'utf8'));
  const violations = await page.evaluate(async () => {
    const result = await axe.run({ runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } });
    return result.violations.map(({ id, impact, nodes }) => ({ id, impact, nodes: nodes.map(node => node.target) }));
  });
  report.axe.push({ name, violations });
  assert.deepEqual(violations, [], name);
}

async function run() {
  if (evidence) await fs.mkdir(evidence, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.PHARMOSIA_CHROMIUM,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const functional = async (name, test) => {
    try { await test(); report.functional.push({name, pass: true}); }
    catch (error) { report.functional.push({name, pass: false, error: String(error)}); throw error; }
  };
  try {
    for (const width of widths) {
      for (const locale of ['ar-IQ','en-US']) {
        for (const colorScheme of ['dark','light']) {
          const height = width === 768 || width === 1024 ? 600 : width < 640 ? 844 : 920;
          const context = await browser.newContext({ viewport: {width,height}, locale, colorScheme, hasTouch: width < 640, isMobile: width < 640 });
          try {
            const page = await context.newPage();
            const errors = [];
            const failed = [];
            page.on('pageerror', error => errors.push(error.message));
            page.on('response', response => {
              if (response.url().startsWith(origin) && response.status() >= 400) failed.push(response.url());
            });
            const response = await page.goto(url);
            await page.evaluate(() => document.fonts.ready);
            const language = locale.split('-')[0];
            const observed = await page.evaluate(() => ({
              lang: document.documentElement.lang, dir: document.documentElement.dir,
              color: getComputedStyle(document.documentElement).colorScheme,
              overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            }));
            const result = { width, height, locale, colorScheme, observed, errors, failed };
            report.viewports.push(result);
            assert.equal(response.status(), 200);
            assert.equal(observed.lang, language);
            assert.equal(observed.dir, language === 'ar' ? 'rtl' : 'ltr');
            assert.equal(observed.color, colorScheme);
            assert.ok(observed.overflow <= 1, JSON.stringify(result));
            assert.deepEqual(errors, []);
            assert.deepEqual(failed, []);
            if ([390,1440].includes(width)) {
              await screenshot(page, `${width}-${language}-${colorScheme}`);
              await audit(page, `${width}-${language}-${colorScheme}`);
            }
          } finally { await context.close(); }
        }
      }
    }

    const context = await browser.newContext({ viewport: {width:390,height:844}, locale:'en-US', colorScheme:'dark', hasTouch:true, isMobile:true, reducedMotion:'reduce' });
    const page = await context.newPage();
    await page.goto(url);
    const root = page.locator('html');
    const menu = page.locator('#mobile-menu');
    const menuToggle = page.locator('#menu-toggle');
    await functional('Preferences, persistence, system changes, unsupported locale', async () => {
      await page.locator('#language').click();
      await page.locator('#appearance').click();
      await page.reload();
      assert.equal(await root.getAttribute('lang'), 'ar');
      assert.equal(await root.getAttribute('data-color'), 'light');
      await page.locator('#device-defaults').click();
      assert.equal(await root.getAttribute('lang'), 'en');
      assert.equal(await root.getAttribute('data-theme'), 'system');
      assert.equal(await root.getAttribute('data-color'), 'dark');
      await page.emulateMedia({colorScheme:'light'});
      await page.waitForFunction(() => document.documentElement.dataset.color === 'light');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'language');
      const other = await browser.newPage({locale:'fr-FR'});
      await other.goto(url);
      assert.equal(await other.locator('html').getAttribute('lang'), 'en');
      await other.close();
    });
    await functional('Mobile modal, focus, Escape, browser Back and section navigation', async () => {
      await menuToggle.click();
      await menu.waitFor({state:'visible'});
      await screenshot(page, 'mobile-navigation');
      assert.equal(await menuToggle.getAttribute('aria-expanded'),'true');
      for (let index = 0; index < 8; index++) {
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement === document.body || document.querySelector('dialog').contains(document.activeElement)), true);
      }
      await page.keyboard.press('Escape');
      await menu.waitFor({state:'hidden'});
      await page.waitForFunction(() => document.activeElement.id === 'menu-toggle' && !history.state?.prismMenu);
      await menuToggle.click();
      await page.goBack();
      await menu.waitFor({state:'hidden'});
      await menuToggle.click();
      await menu.locator('a[href="/#how"]').click();
      await page.waitForURL('**/#how');
      await page.locator('#menu-toggle[aria-expanded=false]').waitFor();
      assert.equal(await page.locator('.nav a[href="/#how"]').getAttribute('aria-current'),'location');
      await page.waitForFunction(() => {
        const header = document.querySelector('.bar').getBoundingClientRect();
        const heading = document.querySelector('#how-title').getBoundingClientRect();
        return heading.top >= header.bottom && heading.bottom <= innerHeight;
      },{},{timeout:4000}).catch(async error => {
        console.error(await page.evaluate(() => ({
          scrollY, viewport: innerHeight,
          headerBottom: document.querySelector('.bar').getBoundingClientRect().bottom,
          headingTop: document.querySelector('#how-title').getBoundingClientRect().top,
        })));
        throw error;
      });
    });
    await functional('Nine previews, keyboard traversal, touch swipe and alternate journey', async () => {
      assert.equal(await page.locator('#explore [role="tab"]').count(), 9);
      await page.locator('#preview-study').click();
      assert.equal(await page.locator('#panel-study').isVisible(), true);
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#panel-files').isVisible(), true);
      await page.keyboard.press('Home');
      assert.equal(await page.locator('#panel-courses').isVisible(), true);
      const panel = page.locator('#panel-courses');
      const cdp = await context.newCDPSession(page);
      await panel.scrollIntoViewIfNeeded();
      const bounds = await panel.boundingBox();
      const y = Math.round(bounds.y + 60);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:280,y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:160,y}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.locator('#panel-disciplines').waitFor();
      await screenshot(page.locator('#explore'), 'interactive-app-showcase');
      await screenshot(page.locator('#students'), 'student-experience');
      await screenshot(page.locator('#instructors'), 'instructor-experience');
      await page.locator('#journey-teacher').click();
      assert.equal(await page.locator('#journey-panel-teacher li').count(),6);
      assert.equal(await page.locator('#journey-panel-teacher').isVisible(),true);
    });
    await functional('Official routes, account links, accessibility, and FAQ states', async () => {
      const destinations = await page.locator('footer a[href^="/"]').evaluateAll(links => [...new Set(links.map(a => a.href))]);
      for (const destination of destinations) assert.equal((await page.request.get(destination)).status(),200,destination);
      for (const destination of ['/app/','/app/?view=signup','/app/?view=signup&role=doctor']) {
        const response = await page.request.get(url+destination);
        assert.equal(response.status(),200);
        assert.ok(response.headers()['cache-control'].includes('no-store'));
      }
      const social = await page.locator('footer [data-social]').evaluateAll(links => links.map(a => a.href));
      assert.deepEqual(social, ['https://t.me/Pharmosia','https://t.me/Farmosia','https://www.instagram.com/Pharmosia.iq/','https://www.youtube.com/@Pharmosia']);
      await page.goto(url+'/help/#code-help');
      assert.equal(await page.locator('#code-help').evaluate(node => node.open),true);
      await page.locator('#faq-search').fill('activation');
      assert.equal(await page.locator('details:visible').count(),1);
      await page.locator('#faq-search').fill('unmatched term');
      assert.equal(await page.locator('#faq-empty').isVisible(),true);
      await page.locator('#faq-search').clear();
      await page.locator('#faq-category').selectOption('student');
      assert.equal(await page.locator('details:visible').count(),2);
      await page.locator('#faq-category').selectOption('all');
      await screenshot(page,'help-center');
      await audit(page,'help-center');
    });
    await functional('Install guidance, prompt handling and service worker offline isolation', async () => {
      await page.goto(url+'/install/');
      for (const device of ['ios','telegram','android','desktop']) {
        await page.locator('#install-device').selectOption(device);
        assert.equal(await page.locator('[data-device]:visible').getAttribute('data-device'),device);
      }
      await page.evaluate(() => {
        const event = new Event('beforeinstallprompt', { cancelable: true });
        event.prompt = async () => { window.testPrompted = true; };
        window.dispatchEvent(event);
      });
      await page.locator('[data-install-direct]').click();
      assert.equal(await page.evaluate(() => window.testPrompted), true);
      assert.equal(await page.locator('[data-install-direct]').isVisible(),false);
      await screenshot(page,'pwa-installation-experience');
      await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((_, reject) => setTimeout(() => reject(new Error('Service worker did not activate')), 5000))]));
      const manifest = await (await page.request.get(url+'/manifest.webmanifest')).json();
      assert.deepEqual([manifest.id, manifest.start_url, manifest.scope],['/app/','/app/','/']);
      await page.reload();
      assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), true);
      const cached = await page.evaluate(async () => (await (await caches.open('pharmosia-public-prism-v2-1')).keys()).map(item => new URL(item.url).pathname));
      assert.ok(cached.includes('/'));
      assert.ok(!cached.some(route => /^\/(?:api|account|learn|studio|control|support)(?:\/|$)/.test(route) || route === '/app/'));
      // Some Chromium releases emulate offline at the document target only.
      // Stop the loopback fixture from serving both document and worker requests.
      const fixture = new URL(url).hostname === '127.0.0.1';
      async function setFixtureNetwork(state) {
        if (!fixture) return;
        const endpoint = new URL('/__prism_test_network', url);
        endpoint.searchParams.set('state', state);
        assert.equal((await page.request.post(endpoint.href)).status(), 204);
      }
      await setFixtureNetwork('offline');
      await context.setOffline(true);
      try {
        await page.goto(url+'/app/?view=signup');
        await page.getByRole('heading',{name:'You’re offline'}).waitFor({timeout:5000});
        await page.goto(url+'/');
        await page.locator('#hero-title').waitFor({timeout:5000});
      } finally {
        await context.setOffline(false);
        await setFixtureNetwork('online');
      }
    });
    await context.close();
  } finally {
    await browser.close();
    if (evidence) await fs.writeFile(path.join(evidence,'browser-results.json'), JSON.stringify(report,null,2));
    console.log(JSON.stringify({viewportChecks:report.viewports.length, functional:report.functional, axe:report.axe},null,2));
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });

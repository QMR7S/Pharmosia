const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const url = process.env.PHARMOSIA_TEST_URL || 'http://127.0.0.1:8765';
const evidence = process.env.PHARMOSIA_EVIDENCE_DIR;
const widths = process.env.PHARMOSIA_FUNCTION_ONLY ? [] : [320, 360, 375, 390, 412, 414, 430, 480, 640, 768, 844, 1024, 1152, 1200, 1280, 1440, 1920];
const report = { viewports: [], functional: [], axe: [] };
const origin = new URL(url).origin;
const fixture = new URL(url).hostname === '127.0.0.1';
const candidateCache = 'pharmosia-public-prism-extended-v3';
const priorCache = 'pharmosia-public-prism-fixture-prior';

async function screenshot(locator, name, options = {}) {
  if (evidence) await locator.screenshot({ path: path.join(evidence, name + '.png'), animations: 'disabled', ...options });
}
async function selectFromPicker(page, id, value) {
  await page.locator('#' + id + '-trigger').click();
  await page.locator('#' + id + '-choices [data-value="' + value + '"]').click();
  assert.equal(await page.locator('#' + id).inputValue(), value);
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
              await screenshot(page, `full-${width}-${language}-${colorScheme}`, { fullPage: true });
              await audit(page, `${width}-${language}-${colorScheme}`);
            }
          } finally { await context.close(); }
        }
      }
    }

    const context = await browser.newContext({ viewport: {width:390,height:844}, locale:'en-US', colorScheme:'dark', hasTouch:true, isMobile:true, reducedMotion:'reduce' });
    const page = await context.newPage();
    await page.goto(url);
    await functional('Preload the Space Grotesk font before stylesheets', async () => {
      const preload = page.locator('link[rel="preload"][as="font"][href="/app/space-2.woff2"]');
      assert.equal(await preload.count(), 1);
      assert.equal(await preload.getAttribute('crossorigin'), '');
    });
    const root = page.locator('html');
    const menu = page.locator('#mobile-menu');
    const menuToggle = page.locator('#menu-toggle');
    await functional('Approved hero order on phone, split layout from 768px', async () => {
      for (const locale of ['ar-IQ','en-US']) {
        const view = await browser.newPage({ locale, viewport: { width:390, height:844 } });
        try {
          await view.goto(url);
          await view.locator('.hero-art').waitFor();
          const positions = () => view.evaluate(() => {
            const actions = document.querySelector('.hero-actions');
            const art = document.querySelector('.hero-art');
            const a = actions.getBoundingClientRect();
            const r = art.getBoundingClientRect();
            return { dom: !!(actions.compareDocumentPosition(art) & Node.DOCUMENT_POSITION_FOLLOWING),
              stacked: a.bottom <= r.top, split: a.right <= r.left || r.right <= a.left };
          });
          assert.deepEqual(await positions(), { dom:true, stacked:true, split:false }, locale);
          for (const width of [768, 1200]) {
            await view.setViewportSize({ width, height:900 });
            assert.deepEqual(await positions(), { dom:true, stacked:false, split:true }, `${locale} at ${width}px`);
          }
        } finally {
          await view.close();
        }
      }
    });
    await functional('Preferences, persistence, system changes, unsupported locale', async () => {
      await page.locator('#language').click();
      await page.locator('#appearance').click();
      await page.reload();
      assert.equal(await root.getAttribute('lang'), 'ar');
      const localizedHero = page.locator('#hero-title > [data-ar][data-en]');
      assert.equal(await localizedHero.count(), 2);
      const heroLocales = await localizedHero.evaluateAll(nodes => nodes.map(node => ({
        ar: node.dataset.ar,
        en: node.dataset.en,
        text: node.textContent,
      })));
      assert.deepEqual(heroLocales.map(node => node.text), heroLocales.map(node => node.ar));
      assert.equal(await root.getAttribute('data-color'), 'light');
      await page.locator('#device-defaults').click();
      assert.equal(await root.getAttribute('lang'), 'en');
      assert.deepEqual(
        await localizedHero.evaluateAll(nodes => nodes.map(node => node.textContent)),
        heroLocales.map(node => node.en),
      );
      assert.equal(await root.getAttribute('data-theme'), 'system');
      assert.equal(await root.getAttribute('data-color'), 'dark');
      await page.emulateMedia({colorScheme:'light'});
      await page.waitForFunction(() => document.documentElement.dataset.color === 'light');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'language');
      const other = await browser.newPage({locale:'fr-FR'});
      await other.goto(url);
      assert.equal(await other.locator('html').getAttribute('lang'), 'en');
      await other.close();
      const invalidContext = await browser.newContext({ locale:'ar-IQ', colorScheme:'dark' });
      await invalidContext.addInitScript(() => {
        localStorage.setItem('pharmosia-site-language', 'fr');
        localStorage.setItem('pharmosia-site-appearance', 'neon');
      });
      const invalid = await invalidContext.newPage();
      await invalid.goto(url);
      assert.equal(await invalid.locator('html').getAttribute('lang'), 'ar');
      assert.equal(await invalid.locator('html').getAttribute('data-theme'), 'system');
      assert.equal(await invalid.locator('html').getAttribute('data-color'), 'dark');
      assert.deepEqual(await invalid.evaluate(() => [
        localStorage.getItem('pharmosia-site-language'),
        localStorage.getItem('pharmosia-site-appearance'),
      ]), [null, null]);
      await invalid.evaluate(() => window.pharmosiaPreferences.setLanguage('fr'));
      assert.equal(await invalid.locator('html').getAttribute('lang'), 'ar');
      await invalidContext.close();
    });
    await functional('Inline navigation, focus, Escape, browser Back and section navigation', async () => {
      const headerCoordinates = () => page.evaluate(() => ['.bar .brand img','#language','#appearance','#menu-toggle'].map(selector => {
        const { x, y } = document.querySelector(selector).getBoundingClientRect();
        return [Math.round(x),Math.round(y)];
      }));
      await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
      await page.waitForFunction(() => scrollY <= 1 && !document.querySelector('.bar').hasAttribute('data-compact'));
      const coordinates = await headerCoordinates();
      for (const [top, compact] of [[120,true],[75,true],[40,false]]) {
        await page.evaluate(top => scrollTo({top,behavior:'instant'}),top);
        await page.waitForFunction(compact => document.querySelector('.bar').hasAttribute('data-compact') === compact,compact);
      }
      await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
      await menuToggle.click();
      await menu.waitFor({state:'visible'});
      const menuBounds = await menu.boundingBox();
      assert.ok(menuBounds.height <= 500);
      assert.equal(await menu.evaluate(element => getComputedStyle(element).position), 'static');
      await screenshot(page, 'mobile-navigation');
      assert.equal(await menu.locator('[data-menu-language], [data-menu-theme]').count(), 0);
      assert.equal(await menuToggle.getAttribute('aria-expanded'),'true');
      for (let index = 0; index < 8; index++) {
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.querySelector('#mobile-menu').contains(document.activeElement)), true);
      }
      await page.keyboard.press('Escape');
      await menu.waitFor({state:'hidden'});
      await page.waitForFunction(() => document.activeElement.id === 'menu-toggle' && !history.state?.prismMenu);
      await page.locator('#language').click();
      assert.equal(await root.getAttribute('lang'),'ar');
      await page.waitForFunction(() => scrollY <= 1 && !document.querySelector('.bar').hasAttribute('data-compact'));
      (await headerCoordinates()).forEach(([x, y], i) => {
        assert.equal(y, coordinates[i][1]);
        assert.ok(i === 0 ? x > coordinates[i][0] : x < coordinates[i][0]);
      });
      await page.locator('#language').click();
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
      assert.ok(await page.locator('#explore [role="tablist"]').evaluate(node => node.hasAttribute('data-more-after')));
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
      await page.locator('[data-tab-step="1"]').click();
      assert.ok(await page.locator('#panel-course').isVisible());
      await page.locator('#language').click();
      assert.ok(await page.locator('#panel-course').isVisible());
      await page.locator('#language').click();
      await screenshot(page.locator('#explore'), 'interactive-app-showcase');
      await screenshot(page.locator('#students'), 'student-experience');
      await screenshot(page.locator('#instructors'), 'instructor-experience');
      await selectFromPicker(page,'journey-role','teacher');
      assert.equal(await page.locator('#journey-panel-teacher li').count(),5);
      assert.equal(await page.locator('#journey-panel-teacher li:visible').count(),1);
      const journeyNext = page.locator('[data-journey-next]');
      for (let step=2; step<=5; step++) {
        await journeyNext.click();
        assert.equal(await page.locator('[data-journey-count]').textContent(), `${step} / 5`);
      }
      assert.equal(await journeyNext.isDisabled(), true);
      await selectFromPicker(page,'journey-role','student');
      assert.equal(await page.locator('[data-journey-count]').textContent(), '1 / 5');
      await page.locator('[data-journey-node="3"]').click();
      assert.equal(await page.locator('[data-journey-node="3"]').getAttribute('aria-current'),'step');
      await selectFromPicker(page,'journey-role','teacher');
      assert.equal(await page.locator('[data-journey-count]').textContent(), '5 / 5');
      await selectFromPicker(page,'journey-step','2');
      await selectFromPicker(page,'journey-role','student');
      assert.equal(await page.locator('[data-journey-count]').textContent(), '3 / 5');
      await page.locator('[data-journey-reset]').click();
      assert.equal(await page.locator('[data-journey-count]').textContent(), '1 / 5');
    });
    await functional('Footer dropdowns anchor at full width and install guide handles Back', async () => {
      for (const locale of ['ar-IQ', 'en-US']) {
        for (const viewport of [{width:320,height:480}, {width:390,height:844}, {width:1440,height:900}]) {
          const view = await browser.newPage({ viewport, locale, reducedMotion:'reduce' });
          try {
            await view.goto(url);
            for (const menu of ['footer-directory', 'footer-policy']) {
              const trigger = view.locator('#' + menu + '-trigger');
              const options = view.locator('#' + menu + '-links');
              await trigger.click();
              const a = await trigger.boundingBox();
              const b = await options.boundingBox();
              const header = await view.locator('.top').boundingBox();
              assert.ok(Math.abs(a.x - b.x) < 1 && Math.abs(a.width - b.width) < 1);
              assert.ok(b.y >= header.y + header.height && b.y + b.height <= viewport.height);
              await view.keyboard.press('Escape');
              await options.waitFor({state:'hidden'});
              assert.equal(await trigger.evaluate(node => node === document.activeElement), true);
            }
            const cta = view.locator('[data-install-guide]');
            await cta.click();
            const sheet = view.locator('#install-guide-inline');
            await sheet.waitFor();
            assert.equal(await sheet.evaluate(element => getComputedStyle(element).position), 'static');
            assert.equal(await cta.getAttribute('aria-expanded'), 'true');
            await selectFromPicker(view,'install-device','android');
            assert.ok(await sheet.locator('[data-device=android]').isVisible());
            await view.goBack();
            await sheet.waitFor({state:'hidden'});
            assert.equal(await cta.evaluate(node => node === document.activeElement), true);
            assert.ok(await view.locator('#install [data-device=android]').isVisible());
            if (viewport.width >= 1152) {
              await view.locator('#menu-toggle').click();
              await view.locator('[data-menu-rail]').click();
              assert.equal(await view.locator('#mobile-menu').evaluate(node => node.hasAttribute('data-rail')),true);
              await view.keyboard.press('Escape');
              await view.locator('#mobile-menu').waitFor({state:'hidden'});
            }
          } finally {
            await view.close();
          }
        }
      }
    });
    await functional('Public guide, disclosures, readiness and share fallback', async () => {
      await page.goto(url);
      await page.locator('#students a[href="#quick-activation"]').click();
      assert.equal(await page.locator('#quick-activation').evaluate(node => node.open), true);
      await page.locator('#instructors a[href="#quick-instructor"]').click();
      assert.equal(await page.locator('#quick-activation').evaluate(node => node.open), false);
      await page.locator('[data-ready]').first().check();
      assert.equal(await page.locator('#ready-count').textContent(), '1 / 4');
      await page.locator('#ready-reset').click();
      assert.equal(await page.locator('#ready-count').textContent(), '0 / 4');
      await page.locator('#quick-support > summary').click();
      await page.locator('#inline-account-help > summary').click();
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#inline-account-help').evaluate(node => node.open), false);
      assert.equal(await page.locator('#quick-support').evaluate(node => node.open), true);
      assert.equal(await page.locator('#guide-results li:visible').count(), 4);
      await page.locator('#guide-more').click();
      assert.equal(await page.locator('#guide-results li:visible').count(), 11);
      await page.locator('#guide-query').fill('الكود');
      assert.equal(await page.locator('#guide-results li:visible').count(), 1);
      await page.locator('#guide-query').fill('<img src=x>');
      assert.equal(await page.locator('#guide-empty').isVisible(), true);
      assert.equal(await page.locator('#guide-results img').count(), 0);
      await page.locator('#guide-clear').click();
      assert.equal(await page.locator('#guide-results li:visible').count(), 4);
      assert.equal(await page.locator('.foot-links button[aria-expanded=true]').count(), 0);
      await page.setViewportSize({width:1200,height:900});
      assert.equal(await page.locator('.foot-links button[aria-expanded=false]').count(), 2);
      await page.setViewportSize({width:390,height:844});
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
          writeText: async () => { throw new DOMException('Denied', 'NotAllowedError'); },
        }});
        Object.defineProperty(navigator, 'share', { configurable: true, value: async () => {
          throw new DOMException('Cancelled', 'AbortError');
        }});
      });
      const account = page.locator('#community .social-telegram');
      await account.locator('[data-copy]').click();
      assert.equal(await account.locator('input').inputValue(), 'https://t.me/Pharmosia');
      assert.equal(await account.locator('input').evaluate(input => input === document.activeElement), true);
      await account.locator('[data-share]').click();
      assert.equal(await account.locator('[data-share-status=cancelled]').isVisible(), true);
    });
    await functional('Interactive product specimens use only local state', async () => {
      await page.goto(url);
      const search = page.locator('#sample-search');
      await search.fill('no matching item');
      assert.equal(await page.locator('[data-demo-empty]').isVisible(), true);
      await search.fill('university');
      assert.equal(await page.locator('.canvas-courses li:visible').count(), 1);
      await page.locator('#showcase-expand').click();
      assert.equal(await page.locator('#showcase-expand').getAttribute('aria-expanded'), 'true');
      await page.locator('#preview-disciplines').click();
      await page.locator('#sample-disciplines').selectOption('health');
      assert.equal(await page.locator('.canvas-disciplines [data-kind]:visible').count(), 1);
      await page.locator('#preview-progress').click();
      await page.locator('[data-sample-progress]').first().check();
      assert.equal(await page.locator('.canvas-progress output').textContent(), '1 / 3');
      await page.locator('#preview-instructor').click();
      await page.locator('[data-studio-next]').click();
      assert.equal(await page.locator('.canvas-instructor li').nth(1).getAttribute('aria-current'), 'step');
      await page.locator('#preview-codes').click();
      assert.equal(await page.locator('[data-tab-step="1"]').isDisabled(), true);
      await page.locator('#panel-codes a').click();
      assert.equal(await page.locator('#quick-activation').evaluate(node => node.open), true);
    });
    await functional('Lucide geometry is complete and accessible', async () => {
      await page.goto(url);
      const icons = await page.locator('svg[stroke-width="2"]').evaluateAll(nodes => ({
        count: nodes.length,
        complex: nodes.filter(node => node.querySelector('circle,rect,line,polyline,polygon')).length,
        viewBoxes: nodes.every(node => node.getAttribute('viewBox') === '0 0 24 24'),
        hidden: nodes.every(node => node.getAttribute('aria-hidden') === 'true' && node.getAttribute('focusable') === 'false'),
      }));
      assert.ok(icons.count >= 20, JSON.stringify(icons));
      assert.ok(icons.complex >= 10, JSON.stringify(icons));
      assert.equal(icons.viewBoxes, true);
      assert.equal(icons.hidden, true);
    });
    await functional('Official routes, account links, accessibility, and FAQ states', async () => {
      const destinations = await page.locator('footer a[href^="/"]').evaluateAll(links => [...new Set(links.map(a => a.href))]);
      for (const destination of destinations) {
        const response = await page.request.get(destination);
        const headers = response.headers();
        assert.equal(response.status(),200,destination);
        assert.match(headers['x-robots-tag'], /noindex/);
        assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
        assert.match(headers['content-security-policy'], /object-src 'none'/);
        assert.equal(headers['x-content-type-options'],'nosniff');
        assert.equal(headers['x-frame-options'],'DENY');
        assert.match(headers['permissions-policy'], /geolocation=\(\)/);
        assert.match(await response.text(), /<meta name="robots" content="noindex, nofollow">/);
      }
      for (const destination of ['/app/','/app/?view=signup','/app/?view=signup&role=doctor']) {
        const response = await page.request.get(url+destination);
        assert.equal(response.status(),200);
        assert.ok(response.headers()['cache-control'].includes('no-store'));
      }
      const social = await page.locator('#community [data-social]').evaluateAll(links => links.map(a => a.href));
      assert.deepEqual(social, ['https://t.me/Pharmosia','https://t.me/Farmosia','https://www.instagram.com/Pharmosia.iq/','https://www.youtube.com/@Pharmosia']);
      await page.goto(url+'/help/#code-help');
      assert.equal(await page.locator('#code-help').evaluate(node => node.open),true);
      await page.locator('#faq-search').fill('activation');
      assert.equal(await page.locator('.info-page details[data-category]:visible').count(),1);
      await page.locator('#faq-search').fill('unmatched term');
      assert.equal(await page.locator('#faq-empty').isVisible(),true);
      await page.locator('#faq-search').clear();
      await selectFromPicker(page,'faq-category','student');
      assert.equal(await page.locator('.info-page details[data-category]:visible').count(),2);
      await selectFromPicker(page,'faq-category','all');
      await page.goto(url+'/help/');
      const metadata = key => page.locator(`meta[property="${key}"]`).getAttribute('content');
      assert.match(await page.locator('meta[name="description"]').getAttribute('content'), /installation/);
      assert.equal(await metadata('og:title'), 'Help | Pharmosia');
      assert.equal(await metadata('og:locale'), 'en_US');
      await page.locator('#language').click();
      assert.equal(await metadata('og:title'), 'المساعدة | Pharmosia');
      assert.equal(await metadata('og:locale'), 'ar_IQ');
      assert.match(await metadata('og:description'), /التفعيل/);
      await page.locator('#device-defaults').click();
      await page.locator('#install-help summary').click();
      await page.locator('#language').click();
      assert.ok(await page.locator('#install-help').evaluate(node => node.open));
      await page.locator('#device-defaults').click();
      await screenshot(page,'help-center');
      await audit(page,'help-center');
    });
    await functional('Glass pickers, keyboard, dismissal and pointer feedback', async () => {
      await page.goto(url+'/install/');
      const trigger = page.locator('#install-device-trigger');
      const choices = page.locator('#install-device-choices');
      await trigger.press('ArrowDown');
      assert.ok(await choices.isVisible());
      assert.ok(await page.evaluate(() => document.activeElement.matches('[role=option]')));
      await page.keyboard.press('Home');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#install-device').inputValue(),'android');
      assert.equal(await trigger.getAttribute('aria-expanded'),'false');
      await trigger.click();
      const box = await choices.boundingBox();
      assert.ok(box.y >= -1 && box.y + box.height <= 845);
      await screenshot(page,'prism-device-dropdown');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => document.activeElement.id),'install-device-trigger');
      await trigger.click();
      await page.locator('#install-title').click();
      assert.ok(!(await choices.isVisible()));
      await trigger.scrollIntoViewIfNeeded();
      const bounds = await trigger.boundingBox();
      await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
      await page.mouse.down();
      assert.equal(await trigger.evaluate(node => node.hasAttribute('data-prism-press')), true);
      await page.waitForFunction(() => !!document.querySelector('#install-device-trigger')?.style.getPropertyValue('--prism-x'));
      assert.ok(await trigger.evaluate(node => !!node.style.getPropertyValue('--prism-x')));
      assert.equal(await trigger.evaluate(node => getComputedStyle(node).transform),'none');
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#install-device-trigger .picker-icon')).transform !== 'none');
      assert.deepEqual(await trigger.boundingBox(), bounds);
      await page.mouse.up();
      assert.equal(await trigger.evaluate(node => node.hasAttribute('data-prism-press')), false);
    });
    await functional('Keyboard skip link, narrow reflow, enlarged text and short landscape', async () => {
      const access = await browser.newPage({ viewport:{width:320,height:720}, locale:'en-US', reducedMotion:'reduce' });
      try {
        await access.goto(url);
        await access.keyboard.press('Tab');
        assert.equal(await access.evaluate(() => document.activeElement.className), 'skip');
        await access.keyboard.press('Enter');
        await access.waitForFunction(() => document.activeElement.id === 'main');
        await access.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        for (const language of ['en','ar']) {
          assert.equal(await access.locator('html').getAttribute('lang'),language);
          const rootSize = await access.evaluate(() => ({
            width: document.documentElement.clientWidth,
            scroll: document.documentElement.scrollWidth,
            font: getComputedStyle(document.documentElement).fontSize,
          }));
          assert.equal(rootSize.font,'32px');
          assert.ok(rootSize.scroll - rootSize.width <= 1, JSON.stringify(rootSize));
          if (language === 'en') await access.locator('#language').click();
        }
        await access.setViewportSize({width:844,height:390});
        await access.reload();
        assert.equal(await access.locator('.top').evaluate(node => getComputedStyle(node).position),'sticky');
        await access.setViewportSize({width:844,height:360});
        assert.equal(await access.locator('.top').evaluate(node => getComputedStyle(node).position),'relative');
        await access.locator('#menu-toggle').click();
        await access.locator('#mobile-menu a[href="/#how"]').click();
        await access.waitForURL('**/#how');
        await access.waitForFunction(() => {
          const heading = document.getElementById('how-title').getBoundingClientRect();
          return heading.top >= 0 && heading.bottom <= innerHeight;
        });
      } finally {
        await access.close();
      }
    });
    await functional('Chromium device detection and simulated standalone launch', async () => {
      for (const [name, hint] of [['Pixel 7','android'],['iPhone 13','ios'],['iPad Mini','ipad'],['Desktop Chrome','windows']]) {
        const device = await browser.newPage(devices[name]);
        try {
          await device.goto(url+'/install/');
          assert.equal(await device.locator('#install-device').inputValue(),hint,name);
          if (hint === 'ios' || hint === 'ipad') {
            await device.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value:true }));
            await device.reload();
            assert.ok(await device.locator('[data-standalone]').isVisible(),name);
            assert.ok(!(await device.locator('[data-install-direct]').isVisible()),name);
          }
        } finally {
          await device.close();
        }
      }
    });
    await functional('Install guidance, prompt handling and service worker offline isolation', async () => {
      const installContext = await browser.newContext({ locale:'en-US' });
      const installPage = await installContext.newPage();
      async function setFixtureWorker(version) {
        const endpoint = new URL('/__prism_test_worker', url);
        endpoint.searchParams.set('version', version);
        assert.equal((await installPage.request.post(endpoint.href)).status(), 204);
      }
      try {
        if (fixture) {
          await setFixtureWorker('prior');
          await installPage.goto(url+'/install/');
          await installPage.waitForFunction(async (key) => (await caches.keys()).includes(key), priorCache);
          await installPage.evaluate(() => navigator.serviceWorker.ready.then(() => true));
          await installPage.reload();
          assert.ok(await installPage.evaluate(() => !!navigator.serviceWorker.controller));
          await installPage.evaluate(() => caches.open('pharmosia-regression-unrelated').then(() => true));
          await setFixtureWorker('candidate');
          await installPage.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
          await installPage.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()).waiting);
          assert.ok(await installPage.evaluate(async key => (await caches.keys()).includes(key), priorCache));
          // Closing all pages controlled by the old worker allows normal activation.
          await installPage.goto('about:blank');
        }
        await installPage.goto(url+'/install/');
        if (fixture) {
          await installPage.waitForFunction(async ({ current, prior }) => {
            const keys = await caches.keys();
            return keys.includes(current) && !keys.includes(prior) && keys.includes('pharmosia-regression-unrelated');
          }, { current:candidateCache, prior:priorCache });
        }
      } finally {
        if (fixture) await setFixtureWorker('candidate');
        await installContext.close();
      }
      await page.goto(url+'/install/');
      for (const device of ['ios','ipad','telegram','android','windows','desktop']) {
        await selectFromPicker(page,'install-device',device);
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
      await page.evaluate(() => {
        const event = new Event('beforeinstallprompt', { cancelable: true });
        event.prompt = async () => { throw new Error('Synthetic prompt failure'); };
        window.dispatchEvent(event);
      });
      await page.locator('[data-install-direct]').click();
      assert.equal(await page.locator('[data-install-error]').innerText(), 'The install prompt could not open. Follow the steps for your device.');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'install-device-trigger');
      await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((_, reject) => setTimeout(() => reject(new Error('Service worker did not activate')), 5000))]));
      const manifest = await (await page.request.get(url+'/manifest.webmanifest')).json();
      assert.deepEqual([manifest.id, manifest.start_url, manifest.scope],['/app/','/app/','/']);
      await page.reload();
      assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), true);
      const cached = await page.evaluate(async key => (await (await caches.open(key)).keys()).map(item => new URL(item.url).pathname), candidateCache);
      const publicPages = ['/', '/about/', '/help/', '/install/', '/privacy/', '/terms/', '/subscriptions/', '/instructor-policy/', '/content-policy/', '/contact/', '/accessibility/'];
      for (const route of publicPages) assert.ok(cached.includes(route), route);
      assert.ok(!cached.some(route => /^\/(?:api|account|learn|studio|control|support)(?:\/|$)/.test(route) || route === '/app/'));
      // Some Chromium releases emulate offline at the document target only.
      // Stop the loopback fixture from serving both document and worker requests.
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
        assert.equal(await page.getByRole('heading', { level:1 }).count(), 1);
        for (const route of publicPages) {
          await page.goto(url+route);
          await page.locator('#main h1').waitFor({timeout:5000});
        }
        await page.goto(url+'/help?source=test#code-help');
        assert.equal(await page.locator('#code-help').evaluate(node => node.open),true);
        const directApp = await page.goto(url+'/app');
        assert.equal(directApp.status(),200);
        await page.getByRole('heading',{name:'You’re offline'}).waitFor({timeout:5000});
      } finally {
        await context.setOffline(false);
        await setFixtureNetwork('online');
      }
    });
    await context.close();
    await functional('Protected Admin Studio desktop, touch and persistence', () => require('./prism-cms-browser.cjs')(browser));
    await functional('Independent owner login and logout over HTTPS', () => require('./prism-owner-browser.cjs')(browser));
    if (fixture) await functional('Approved Smoked Glass review and Stage 27 functions', () => require('./prism-design-lock-browser.cjs')(browser, origin));
  } finally {
    await browser.close();
    if (evidence) await fs.writeFile(path.join(evidence,'browser-results.json'), JSON.stringify(report,null,2));
    console.log(JSON.stringify({viewportChecks:report.viewports.length, functional:report.functional, axe:report.axe},null,2));
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });

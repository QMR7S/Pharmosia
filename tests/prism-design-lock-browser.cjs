const assert = require('node:assert/strict');

module.exports = async function verifyDesignLock(browser, origin) {
  const size = [320,375,768,1024,1440];
  const context = await browser.newContext({ locale:'ar-IQ',colorScheme:'dark',serviceWorkers:'block' });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/prism/content',route=>route.fulfill({ json:{ entries:[{
      type:'guide',slug:'local-qa',locales:{
        ar:{title:'دليل اختبار',summary:'',blocks:[{kind:'text',text:'تجربة محلية'}]},
        en:{title:'Test guide',summary:'',blocks:[{kind:'text',text:'Local fixture'}]},
      },
    }] } }));
    const response = await page.goto(origin+'/design-lock/');
    assert.equal(response.status(),200);
    await page.getByText('دليل اختبار',{exact:true}).waitFor();
    assert.match(await page.locator('h1').innerText(),/مساحة واحدة/);
    const open = page.getByRole('link',{name:'فتح المنصة'});
    assert.equal(await open.getAttribute('href'),'https://pharmosia-auth-preview.mahmoudqmr7s.workers.dev/app/');
    for (const width of size) {
      await page.setViewportSize({width,height:844});
      for (const lang of ['ar','en']) {
        for (const theme of ['dark','light']) {
          if (await page.locator('html').getAttribute('lang') !== lang) await page.locator('#langToggle').click();
          if (await page.locator('html').getAttribute('data-color') !== theme) await page.locator('#themeToggle').click();
          await page.waitForFunction(() => {
            const image = document.querySelector('.brand-logo');
            return image.complete && image.naturalWidth > 0;
          });
          const layout = await page.evaluate(()=>({
            scroll: document.documentElement.scrollWidth,
            direction: document.documentElement.dir,
            background: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
          }));
          assert.ok(layout.scroll <= width, JSON.stringify({ width,lang,theme,layout }));
          assert.equal(layout.direction,lang==='ar'?'rtl':'ltr');
          assert.equal(layout.background,theme==='dark'?'#101218':'#e9edf4');
        }
      }
    }
    await page.setViewportSize({width:375,height:844});
    const menu=page.locator('#menuToggle');
    await menu.click();
    assert.equal(await menu.getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await menu.getAttribute('aria-expanded'),'false');
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'menuToggle');
    await page.locator('#installAction').click();
    await page.locator('#installResult').waitFor();
    assert.equal(await page.locator('#installGuide details[open]').count(),1);
    await page.evaluate(()=>{
      const event=new Event('beforeinstallprompt',{cancelable:true});
      event.prompt=()=>Promise.resolve();
      event.userChoice=new Promise(resolve=>{window.finishInstall=resolve;});
      window.dispatchEvent(event);
    });
    await page.locator('#installAction').click();
    await page.locator('#review-install-wait').waitFor();
    await page.evaluate(()=>window.finishInstall({outcome:'dismissed'}));
    await page.locator('#review-install-wait').waitFor({state:'hidden'});
    assert.match(await page.locator('#installResult').innerText(),/closed/i);
    assert.equal(await page.locator('[data-prism-admin]').count(),0);
    await page.getByText('Test guide',{exact:true}).waitFor();
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    assert.equal(await page.locator('html').getAttribute('data-color'),'light');
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
};

const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createInterface } = require('node:readline');

module.exports = async function verifyStudio(browser) {
  const dir = await mkdtemp(join(tmpdir(),'pharmosia-prism-ci-'));
  let server;
  try {
    execFileSync(process.execPath,['scripts/build-prism-cms.mjs',dir],{stdio:'ignore'});
    server = spawn(process.execPath,['tests/prism-cms-browser-server.mjs',dir],{stdio:['ignore','pipe','inherit']});
    const { origin, publicOrigin } = await new Promise((resolve,reject) => {
      const timer = setTimeout(()=>reject(new Error('Studio fixture did not start')),10000);
      createInterface({input:server.stdout}).once('line',line=>{clearTimeout(timer);resolve(JSON.parse(line));});
      server.once('exit',code=>{clearTimeout(timer);reject(new Error('Studio fixture exited '+code));});
    });
    const guest = await browser.newContext();
    try {
      assert.equal((await guest.request.get(origin)).status(),403);
      await guest.addCookies([{ name:'prism-ci-identity',value:'ordinary',url:origin }]);
      assert.equal((await guest.request.get(origin+'/api/admin/entries')).status(),403);
    } finally { await guest.close(); }
    async function owner(viewport, locale, hasTouch = false) {
      const context = await browser.newContext({viewport,locale,hasTouch});
      await context.addCookies([{ name:'prism-ci-identity',value:'owner',url:origin }]);
      return context;
    }
    const desktop = await owner({width:1440,height:900},'en-US');
    const phone = await owner({width:390,height:844},'ar-IQ',true);
    const publicContext = await browser.newContext({viewport:{width:320,height:844},locale:'ar-IQ',hasTouch:true});
    try {
      const page = await desktop.newPage();
      const errors = [];
      page.on('pageerror',error=>errors.push(error.message));
      const served = await page.goto(origin);
      assert.equal(served.status(),200);
      assert.match(served.headers()['cache-control'],/no-store/);
      assert.equal(served.headers()['x-robots-tag'],'noindex, nofollow');
      await page.getByRole('button',{name:'Guides',exact:true}).click();
      await page.getByRole('textbox',{name:'URL slug'}).fill('ci-guide');
      await page.getByRole('button',{name:'New draft'}).click();
      await page.getByRole('textbox',{name:'Title',exact:true}).fill('دليل معتمد');
      await page.getByRole('button',{name:'Add block'}).click();
      await page.getByRole('textbox',{name:'Text',exact:true}).fill('تعليمات الاختبار');
      await page.getByLabel('Editor language',{exact:true}).selectOption('en');
      await page.getByRole('textbox',{name:'Title',exact:true}).fill('Verified guide');
      await page.getByRole('button',{name:'Add block'}).click();
      await page.getByRole('textbox',{name:'Text',exact:true}).fill('Step one');
      await page.getByRole('button',{name:'Add block'}).click();
      await page.getByRole('textbox',{name:'Text',exact:true}).last().fill('Step zero');
      const move = page.getByRole('button',{name:'Move up'}).last();
      await move.focus();
      await page.keyboard.press('Enter');
      await page.getByLabel('Language',{exact:true}).selectOption('en');
      assert.match(await page.locator('#studio-preview').innerText(),/Step zero\s+Step one/);
      await page.getByRole('button',{name:'Save draft'}).click();
      await page.getByText('Draft saved.',{exact:true}).waitFor();
      const publicBefore = await desktop.request.get(publicOrigin+'/api/prism/content');
      assert.deepEqual((await publicBefore.json()).entries,[]);
      const second = await phone.newPage();
      await second.goto(origin);
      await second.getByRole('button',{name:'الإرشادات',exact:true}).tap();
      await second.getByRole('button',{name:'تحرير',exact:true}).tap();
      await second.getByRole('textbox',{name:'العنوان',exact:true}).waitFor();
      assert.equal(await second.getByRole('textbox',{name:'العنوان',exact:true}).inputValue(),'دليل معتمد');
      assert.ok(await second.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      await page.getByRole('checkbox',{name:'I confirm the selected action'}).check();
      await page.getByRole('button',{name:'Publish or schedule'}).click();
      await page.getByText('The change was saved.',{exact:true}).waitFor();
      const after = await desktop.request.get(publicOrigin+'/api/prism/content');
      const entries = (await after.json()).entries;
      assert.equal(entries[0].locales.en.title,'Verified guide');
      assert.deepEqual(entries[0].locales.en.blocks.map(block=>block.text),['Step zero','Step one']);

      const later = new Date(Date.now() + 3600000).toISOString().slice(0,16);
      await page.getByLabel('Publish time (UTC)').fill(later);
      await page.getByLabel('Editor language',{exact:true}).selectOption('ar');
      assert.equal(await page.getByLabel('Publish time (UTC)').inputValue(),later);
      await page.getByRole('checkbox',{name:'I confirm the selected action'}).check();
      await page.getByRole('button',{name:'Publish or schedule'}).click();
      await page.getByRole('button',{name:'Cancel schedule'}).waitFor();
      await page.getByRole('button',{name:'Scheduling',exact:true}).click();
      await page.getByText('ci-guide',{exact:true}).waitFor();
      assert.match(await page.getByText(later.replace('T',' ')+':00 UTC',{exact:true}).innerText(),/UTC$/);
      await page.getByRole('button',{name:'Edit',exact:true}).click();
      await page.getByRole('checkbox',{name:'I confirm the selected action'}).check();
      await page.getByRole('button',{name:'Cancel schedule'}).click();
      await page.getByRole('button',{name:'Cancel schedule'}).waitFor({state:'detached'});
      assert.deepEqual((await (await desktop.request.get(publicOrigin+'/api/prism/content')).json()).entries, entries);

      async function post(url, data) {
        const response = await desktop.request.post(origin + '/api/admin' + url, { data, headers:{ origin } });
        assert.ok(response.ok(), await response.text());
        return response.json();
      }
      const literalMarkup = '<strong>Literal markup</strong>';
      const longTitle = 'LongRelease'.repeat(13);
      const longArabicTitle = 'تحديثالمنصة'.repeat(13);
      const release = await post('/entries', { type:'release', slug:'long-release', body:{
        version:'1.0', effectiveDay:'2026-01-01', platforms:['web','android'],
        locales:{
          en:{ title:longTitle, blocks:[{kind:'text',text:literalMarkup},{kind:'button',text:'Install'.repeat(22),url:'/install/'}] },
          ar:{ title:longArabicTitle, blocks:[{kind:'text',text:'تعليماتالتحديث'.repeat(15)}] },
        },
      } });
      await post('/entries/'+release.entry.id+'/publish', { generation:release.entry.generation, confirm:true });
      const visitor = await publicContext.newPage();
      visitor.on('pageerror',error=>errors.push(error.message));
      await visitor.goto(publicOrigin + '/#prism-release-long-release');
      const releaseCard = visitor.locator('#prism-release-long-release');
      await releaseCard.locator('summary').waitFor();
      assert.equal(await releaseCard.getAttribute('open'), '');
      assert.equal(await visitor.evaluate(() => document.activeElement?.parentElement?.id), 'prism-release-long-release');
      assert.equal(await releaseCard.locator('summary strong').textContent(), longArabicTitle);
      await visitor.locator('#language').click();
      assert.equal(await releaseCard.locator('summary strong').textContent(), longTitle);
      assert.equal(await releaseCard.locator('.prism-copy').textContent(), literalMarkup);
      assert.equal(await releaseCard.locator('.prism-copy strong').count(), 0);
      assert.equal(await releaseCard.locator('.prism-content-meta').last().textContent(), 'Web, Android');
      assert.ok(await visitor.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const search = visitor.locator('[data-prism-search]');
      await search.fill('تعليماتالتحديث');
      assert.equal(await releaseCard.count(), 1);
      await visitor.locator('[data-prism-category="guide"]').click();
      await search.fill('');
      assert.equal(await releaseCard.count(), 0);
      assert.equal(await visitor.locator('#prism-guide-ci-guide').count(), 1);
      assert.deepEqual(errors,[]);
    } finally { await Promise.all([desktop.close(), phone.close(), publicContext.close()]); }
  } finally {
    server?.kill();
    await rm(dir,{recursive:true,force:true});
  }
};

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
    const origin = await new Promise((resolve,reject) => {
      const timer = setTimeout(()=>reject(new Error('Studio fixture did not start')),10000);
      createInterface({input:server.stdout}).once('line',line=>{clearTimeout(timer);resolve(line);});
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
      const publicBefore = await desktop.request.get(origin+'/api/prism/content');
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
      const after = await desktop.request.get(origin+'/api/prism/content');
      const entries = (await after.json()).entries;
      assert.equal(entries[0].locales.en.title,'Verified guide');
      assert.deepEqual(entries[0].locales.en.blocks.map(block=>block.text),['Step zero','Step one']);
      assert.deepEqual(errors,[]);
    } finally { await desktop.close(); await phone.close(); }
  } finally {
    server?.kill();
    await rm(dir,{recursive:true,force:true});
  }
};

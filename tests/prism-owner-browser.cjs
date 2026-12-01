const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createInterface } = require('node:readline');

module.exports = async function verifyOwner(browser) {
  const { totpAt } = await import('../cms/owner-totp.mjs');
  const dir = await mkdtemp(join(tmpdir(), 'pharmosia-owner-ci-'));
  let server;
  try {
    execFileSync(process.execPath, ['scripts/build-prism-cms.mjs', join(dir,'assets')], {stdio:'ignore'});
    execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-days','1',
      '-subj','/CN=localhost','-keyout',join(dir,'test.key'),'-out',join(dir,'test.crt')], {stdio:'ignore'});
    server = spawn(process.execPath, ['tests/prism-owner-browser-server.mjs',dir], {stdio:['ignore','pipe','inherit']});
    const origin = await new Promise((resolve,reject) => {
      const timer = setTimeout(()=>reject(new Error('Owner fixture did not start')),10000);
      createInterface({input:server.stdout}).once('line',line=>{clearTimeout(timer);resolve(line);});
      server.once('exit',code=>{clearTimeout(timer);reject(new Error('Owner fixture exited '+code));});
    });
    const ctx = await browser.newContext({ignoreHTTPSErrors:true, viewport:{width:320,height:780}});
    try {
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror',error=>errors.push(error.message));
      assert.equal((await ctx.request.get(origin+'/prism-studio.js')).status(),403);
      await page.goto(origin);
      assert.match(page.url(), /\/owner-login\.html$/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      await page.getByLabel('Owner email').fill('SupportPharmosia@gmail.com');
      await page.getByLabel('Password').fill('1'.repeat(64));
      const code = await totpAt('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',Math.floor(Date.now()/30000));
      await page.getByLabel('Authenticator code').fill(code);
      await page.getByRole('button',{name:'Sign in'}).click();
      await page.waitForURL(origin+'/');
      await page.locator('#owner-logout').waitFor();
      const authCookie = (await ctx.cookies()).find(item=>item.name==='__Host-pharmosia_owner');
      assert.ok(authCookie?.secure && authCookie.httpOnly && authCookie.sameSite==='Strict');
      await page.getByRole('button',{name:'Permissions'}).click();
      assert.equal(await page.getByRole('link',{name:'Verify again for sensitive actions'}).getAttribute('href'),
        '/owner-login.html?step=verify');
      const sensitive = await ctx.request.get(origin+'/api/admin/critical/session');
      assert.equal((await sensitive.json()).error, 'step_up_required');
      await page.locator('#owner-logout').click();
      await page.waitForURL(origin+'/owner-login.html');
      assert.equal((await ctx.request.get(origin+'/api/admin/session')).status(), 403);
      await page.getByRole('link',{name:'Recover authenticator'}).click();
      await page.getByLabel('Recovery code').waitFor();
      assert.deepEqual(errors,[]);
    } finally { await ctx.close(); }
  } finally {
    server?.kill();
    await rm(dir,{recursive:true,force:true});
  }
};

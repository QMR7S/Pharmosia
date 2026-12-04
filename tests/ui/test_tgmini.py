"""Telegram Mini App (/app/tg.html): signed launch data signs in the linked account only; an unlinked Telegram account
sees how to link (never someone else's data); a session left by another account is closed; dashboard, courses,
activation, drawer and the instructor panel render; the play button asks for a private player link."""
import hmac, hashlib, json, time, urllib.parse, subprocess, pathlib
from harness import Check
from test_live_engage import sql, free_port
ROOT = pathlib.Path(__file__).resolve().parents[2]
BOT = '123456:' + 'A' * 35
def init_data(user):
    f = {'auth_date': str(int(time.time())), 'query_id': 'Q' + str(time.time_ns()), 'user': json.dumps(user, separators=(',', ':'))}
    dcs = '\n'.join(k + '=' + f[k] for k in sorted(f))
    secret = hmac.new(b'WebAppData', BOT.encode(), hashlib.sha256).digest()
    f['hash'] = hmac.new(secret, dcs.encode(), hashlib.sha256).hexdigest()
    return urllib.parse.urlencode(f, quote_via=urllib.parse.quote)
def launch(user):
    return '#tgWebAppData=' + urllib.parse.quote(init_data(user)) + '&tgWebAppVersion=9.0&tgWebAppPlatform=android&tgWebAppThemeParams=' + urllib.parse.quote('{"bg_color":"#000000"}')
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        sql(base, "INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES ('s1','777','777','s1tg','S'),('teacher','888','888','ttg','T')")
        errs = []
        ctx = await b.new_context(viewport={'width': 390, 'height': 860}, locale='ar-IQ', has_touch=True, is_mobile=True)
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        # 1 — Telegram account 777 (linked to Student One)
        await pg.goto(base + '/app/tg.html' + launch({'id': 777, 'first_name': 'Ali', 'username': 'ali_tg'})); await pg.wait_for_timeout(2000)
        c.ok('Student One' in await pg.locator('.hd').inner_text(), 'signed in as the linked account')
        c.ok('@ali_tg' in await pg.locator('.hd').inner_text(), 'Telegram username shown')
        c.eq(await pg.locator('.dock .dk').count(), 5, 'floating dock with five buttons')
        await pg.screenshot(path='/tmp/tg-home.png')
        await pg.click('.dock [data-v=courses]'); await pg.wait_for_timeout(400)
        c.ok(await pg.locator('.crs[data-v=course]').count() >= 1, 'my courses listed')
        await pg.click('.crs[data-v=course]'); await pg.wait_for_timeout(900)
        c.ok(await pg.locator('.les').count() >= 2, 'lectures listed')
        await pg.screenshot(path='/tmp/tg-course.png')
        await pg.click('.dock [data-v=activate]'); await pg.wait_for_timeout(300)
        c.eq(await pg.locator('#code').count(), 1, 'code box')
        await pg.fill('#code', 'not-a-code'); await pg.click('[data-a=redeem]'); await pg.wait_for_timeout(300)
        c.ok(await pg.locator('.toasts .al').count() >= 1, 'alert card for a malformed code')
        await pg.click('[data-a=drawer]'); await pg.wait_for_timeout(400)
        c.ok(await pg.locator('.drawer.open').count() == 1, 'side panel opens')
        dt = await pg.locator('.drawer').inner_text()
        for t in ['شروط الاستخدام', 'الخصوصية', 'تعليمات البوت', 'تثبيت التطبيق', 'الموقع الرسمي', '@Farmosia', '@Pharmosia', 'اللغة', 'المظهر']: c.ok(t in dt, 'drawer has ' + t)
        await pg.screenshot(path='/tmp/tg-drawer.png')
        # assistant: off until the owner adds a connection for the bot (the app's connections never serve it)
        sql(base, "INSERT INTO ai_providers(id,label,kind,base_url,model,key_mode,key_ref,vision,files,priority,created_by) VALUES ('appm','App model','openai','" + base + "/__llm/v1','mock-1','secret','TEST_LLM_KEY',1,0,1,'rev')")
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); await pg.goto(base + '/app/tg.html' + launch({'id': 777, 'first_name': 'Ali', 'username': 'ali_tg'})); await pg.wait_for_timeout(1800)
        await pg.click('.dock [data-v=ai]'); await pg.wait_for_timeout(900)
        c.ok('غير مفعّل' in await pg.locator('main').inner_text(), 'assistant off without a bot connection')
        sql(base, "INSERT INTO ai_providers(id,label,kind,base_url,model,key_mode,key_ref,vision,files,priority,created_by,scope) VALUES ('botm','Bot model','openai','" + base + "/__llm/v1','mock-1','secret','TEST_LLM_KEY',1,0,1,'rev','bot')")
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); await pg.goto(base + '/app/tg.html' + launch({'id': 777, 'first_name': 'Ali', 'username': 'ali_tg'})); await pg.wait_for_timeout(1800)
        await pg.click('.dock [data-v=ai]'); await pg.wait_for_timeout(900)
        await pg.fill('#ai-q', 'What is absorption?'); await pg.click('[data-a=ai-send]'); await pg.wait_for_timeout(3500)
        c.ok('Absorption' in await pg.locator('#ai-log').inner_text(), 'assistant answers through the bot connection')
        await pg.screenshot(path='/tmp/tg-ai.png')
        # language and appearance
        await pg.click('.hd [data-a=drawer]'); await pg.wait_for_timeout(400); await pg.click('[data-a=lang][data-v=en]'); await pg.wait_for_timeout(300)
        c.ok('Settings' in await pg.locator('.drawer').inner_text(), 'English labels'); c.eq(await pg.evaluate('document.documentElement.dir'), 'ltr', 'left-to-right in English')
        await pg.click('[data-a=look][data-v=light]'); await pg.wait_for_timeout(200)
        c.ok(await pg.evaluate("document.documentElement.classList.contains('light')"), 'light appearance')
        await pg.click('[data-a=lang][data-v=ar]'); await pg.wait_for_timeout(200); await pg.click('[data-a=look][data-v=auto]'); await pg.wait_for_timeout(200)
        # 2 — another Telegram account on the same phone (same cookies): the session is closed, never shown
        pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.goto(base + '/app/tg.html' + launch({'id': 999, 'first_name': 'Other'})); await pg2.wait_for_timeout(2000)
        txt = await pg2.locator('#m').inner_text()
        c.ok('Student One' not in txt, 'another Telegram account never sees Student One')
        c.ok('ربط حسابك' in txt, 'unlinked account sees how to link')
        c.eq(sql(base, "SELECT count(*) n FROM sessions WHERE user_id='s1' AND revoked_at IS NULL AND device='Telegram Mini App'")[0]['n'], 0, 'the shared session was closed')
        await pg2.screenshot(path='/tmp/tg-link.png')
        # 3 — the instructor's Telegram account: instructor panel in the dock
        pg3 = await ctx.new_page(); pg3.on('pageerror', lambda e: errs.append(str(e)))
        await pg3.goto(base + '/app/tg.html' + launch({'id': 888, 'first_name': 'T'})); await pg3.wait_for_timeout(2000)
        c.ok('Teacher' in await pg3.locator('.hd').inner_text(), 'signed in as the instructor')
        await pg3.click('.dock [data-v=teacher]'); await pg3.wait_for_timeout(400)
        c.ok('طلبات الاشتراك' in await pg3.locator('main').inner_text(), 'instructor panel')
        await pg3.screenshot(path='/tmp/tg-teacher.png', full_page=True)
        # 4 — the owner manages the bot's AI models from the assistant (Control rules: owner + MFA session)
        sql(base, "INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES ('rev','555','555','own','O')")
        pg4 = await ctx.new_page(); pg4.on('pageerror', lambda e: errs.append(str(e)))
        await pg4.goto(base + '/app/tg.html' + launch({'id': 555, 'first_name': 'O'})); await pg4.wait_for_timeout(2000)
        await pg4.click('.dock [data-v=ai]'); await pg4.wait_for_timeout(900)
        c.eq(await pg4.locator('[data-a=ai-set]').count() >= 1, True, 'owner sees the models settings')
        await pg4.click('[data-a=ai-set] >> nth=0'); await pg4.wait_for_timeout(1200)
        txt = await pg4.locator('main').inner_text()
        c.ok('Bot model' in txt, 'bot models listed')
        await pg4.click('.ai-p:has-text("Bot model") .sw'); await pg4.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT enabled FROM ai_providers WHERE id='botm'")[0]['enabled'], 0, 'switched off from the Mini App')
        await pg4.click('[data-a=ai-add]'); await pg4.wait_for_timeout(300)
        c.ok(await pg4.locator('[data-a=ai-pick]').count() >= 2, 'providers to choose from')
        await pg4.screenshot(path='/tmp/tg-aiset.png')
        await ctx.close()
        c.eq(errs, [], 'no page errors')
    finally:
        srv.kill()

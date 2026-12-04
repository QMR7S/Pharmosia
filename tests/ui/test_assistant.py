"""AI assistant (Stage 8): quiz, plan, history pin/delete/reopen, voice panel, lesson context."""
import time
from harness import page, seed, STUDENT, Check
NOW = int(time.time() * 1000)
EN = {'c1': {'code': 'PHC-TEST-0001', 'since': NOW, 'ends': NOW + 864e5 * 200, 'done': ['0-0'], 'last': NOW}}
async def run(b, c):
    for tag, w, loc, dark in [('m-ar', 390, 'ar-IQ', False), ('d-en-dark', 1366, 'en-US', True)]:
        errs = []; pg = await page(b, w, 860, errs, dark=dark, locale=loc, touch=w < 500)
        await pg.add_init_script(seed({'ph.user': STUDENT, 'ph.enroll': EN, 'ph.goalSet': 'true'}))
        await pg.goto('http://test.local/index.html#assistant'); await pg.wait_for_timeout(1000)
        if w < 500: await pg.click('.as2-bar [data-act=as-hist]'); await pg.wait_for_timeout(400)
        await pg.click('[data-act=as-info]'); c.ok(await pg.locator('.as-info, [data-key=as-info]').count() > 0, f'{tag}: info panel (in the side drawer)'); await pg.click('[data-act=as-info]')
        if w < 500: await pg.click('.as2-scrim', position={'x': 12, 'y': 300}); await pg.wait_for_timeout(400)
        c.ok(await pg.locator('.as2-sug .as2-chip').count() >= 1, f'{tag}: suggestion chips above the composer')
        c.ok(await pg.locator('.as2-speak:visible').count() == 1 and await pg.locator('.as2-send:visible').count() == 0, f'{tag}: empty box shows Speak, not Send')
        await pg.fill('#as-q', 'اختبرني'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(4500)
        c.ok(await pg.locator('.as-quiz').count() >= 1, f'{tag}: quiz card')
        await pg.click('[data-act=as-mpick]'); await pg.wait_for_timeout(200); await pg.click('[data-act=as-mode][data-v=plan]'); await pg.fill('#as-q', 'plan'); c.ok(await pg.locator('.as2-send:visible').count() == 1, f'{tag}: typing turns Speak into Send'); await pg.click('[data-act=as-send]'); await pg.wait_for_timeout(5500)
        c.ok(await pg.locator('.as-m.bot').count() >= 2, f'{tag}: plan reply')
        await pg.screenshot(path=f'/tmp/as-{tag}.png')
        await pg.click('.as2-bar [data-act=as-new]'); await pg.wait_for_timeout(300)
        if w < 500: await pg.click('.as2-bar [data-act=as-hist]'); await pg.wait_for_timeout(400)
        await pg.click('[data-act=as-pin] >> nth=0'); await pg.click('[data-act=as-del] >> nth=0'); await pg.wait_for_timeout(200)
        c.eq(await pg.locator('.as-c.del').count(), 1, f'{tag}: inline delete confirm'); await pg.click('[data-act=as-delno]')
        await pg.click('[data-act=as-open] >> nth=0'); await pg.wait_for_timeout(400)
        c.ok(await pg.locator('.as-m').count() >= 4, f'{tag}: reopened chat keeps messages')
        await pg.click('.as2-bar [data-act=as-von]'); await pg.wait_for_timeout(500); await pg.click('[data-act=as-voff]')
        await pg.goto('http://test.local/index.html#lesson-c1-0-1'); await pg.wait_for_timeout(700)
        await pg.click('[data-act=ltab][data-v=ai]'); await pg.click('[data-act=ai-lesson][data-v=sum]'); await pg.wait_for_timeout(4500)
        c.eq(await pg.locator('.as-ctxbar').count(), 1, f'{tag}: lesson context bar')
        c.ok(not errs, f'{tag}: console errors {errs[:3]}')
        await pg.context.close()

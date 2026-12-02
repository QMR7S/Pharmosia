"""Account & settings (Stage 9): completeness, playback defaults, accessibility, export, typed delete."""
import json, time
from harness import page, seed, STUDENT, Check
NOW = int(time.time() * 1000)
async def run(b, c):
    for tag, w, loc, dark in [('m-ar', 390, 'ar-IQ', False), ('d-en-dark', 1366, 'en-US', True)]:
        errs = []; pg = await page(b, w, 860, errs, dark=dark, locale=loc, touch=w < 500)
        await pg.add_init_script(seed({'ph.user': STUDENT, 'ph.goalSet': 'true', 'ph.enroll': {'c1': {'code': 'X', 'since': NOW, 'ends': NOW + 864e5 * 90, 'done': ['0-0'], 'last': NOW}},
                                       'ph.aiConvs': [{'id': 'c1', 'title': 't', 'at': NOW, 'up': NOW, 'pin': False, 'ctx': None, 'msgs': [{'w': 'me', 't': 'hi', 'at': NOW}]}], 'ph.dl': {'c1:0-0': {'at': NOW, 'q': '720'}}}))
        await pg.goto('http://test.local/index.html#account'); await pg.wait_for_timeout(900)
        c.eq(await pg.locator('.ac-stats .fs-i').count(), 5, f'{tag}: stats strip')
        await pg.click('[data-act=ac-fix][data-v=phone]'); await pg.wait_for_timeout(500)
        c.eq(await pg.evaluate('document.activeElement.id'), 'a-ph', f'{tag}: completeness jumps to field')
        await pg.goto('http://test.local/index.html#settings'); await pg.wait_for_timeout(800)
        await pg.click('[data-act=ac-set][data-k=playSpeed][data-v="1.5"]'); await pg.click('label:has([data-acp=saver]) .tr'); await pg.wait_for_timeout(300)
        pr = await pg.evaluate("JSON.parse(localStorage.getItem('ph.prefs'))")
        c.eq((pr.get('playSpeed'), pr.get('playQual'), pr.get('saver')), (1.5, '480', True), f'{tag}: playback prefs')
        await pg.click('[data-act=ac-set][data-k=motion][data-v=reduce]'); await pg.wait_for_timeout(200)
        c.eq(await pg.evaluate('document.documentElement.dataset.motion'), 'reduce', f'{tag}: reduced motion applied')
        await pg.click('[data-act=ac-clr][data-v=ai]'); await pg.click('[data-act=ac-clryes][data-v=ai]'); await pg.wait_for_timeout(200)
        c.eq(await pg.evaluate("localStorage.getItem('ph.aiConvs')"), '[]', f'{tag}: assistant history cleared')
        async with pg.expect_download() as di: await pg.click('[data-key=data] [data-act=ac-export]')
        d = await di.value; data = json.load(open(await d.path()))
        c.ok(data.get('user', {}).get('contact') == STUDENT['contact'] and 'enroll' in data, f'{tag}: export contains own data')
        await pg.click('[data-act=dd][data-v=del]'); await pg.wait_for_timeout(300)
        c.ok(await pg.locator('[data-act=ac-delete]').is_disabled(), f'{tag}: delete disabled before typing')
        await pg.fill('#del-in', 'حذف' if loc.startswith('ar') else 'DELETE')
        c.ok(not await pg.locator('[data-act=ac-delete]').is_disabled(), f'{tag}: delete enabled after typing')
        await pg.goto('http://test.local/index.html#lesson-c1-0-1'); await pg.wait_for_timeout(700)
        c.ok('1.5' in await pg.locator('[data-act=pl-menu][data-v=speed]').inner_text(), f'{tag}: lesson uses default speed')
        c.ok(not errs, f'{tag}: console errors {errs[:3]}')
        await pg.context.close()

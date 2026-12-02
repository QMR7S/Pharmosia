"""Owner control centre (Stage 10) and its effect on students and on sign-up.
Seed records are synthetic test fixtures in an isolated browser profile."""
import json, time
from harness import page, seed, STUDENT, OWNER, Check
NOW = int(time.time() * 1000); D = 86400000
F = {"display": "Dr Test", "disc": "pharm", "uni": "uob", "gov": "Baghdad", "mode": "rec", "price": "paid", "amount": "25000", "about": "x", "bio": "y", "channel": "telegram", "handle": "@t"}
SEED = {
    'ph.inbox': [{"id": "PHJ-1", "at": NOW - 3 * D, "by": {"name": "A", "contact": "a@example.test"}, "f": F, "status": "new", "note": "", "seen": False}],
    'ph.ilog': [{"rid": "PHJ-1", "k": "submitted", "at": NOW - 3 * D}],
    'ph.subs': [{"id": "S1", "cid": "c1", "at": NOW - 2 * D, "student": {"name": STUDENT['name'], "contact": STUDENT['contact'], "uni": "uob", "stage": "2"}, "status": "sent"}],
    'ph.slog': [{"rid": "S1", "k": "req", "at": NOW - 2 * D}],
    'ph.reports': [{"id": "R1", "cid": "c1", "at": NOW - D, "by": {"name": "B", "contact": "b@example.test"}, "reason": 0, "note": "", "status": "open"}],
    'ph.unireq': [{"id": "u1", "at": NOW - D, "name": "Test University", "gov": "Babil", "type": "priv", "site": "", "disc": "pharm", "by": {"name": "B", "contact": "b@example.test", "role": "student"}, "status": "open", "note": ""}],
}
async def run(b, c):
    for tag, w, loc, dark in [('d-ar', 1366, 'ar-IQ', False), ('m-en-dark', 390, 'en-US', True)]:
        errs = []; pg = await page(b, w, 860, errs, dark=dark, locale=loc, touch=w < 500)
        await pg.add_init_script(seed({**SEED, 'ph.user': OWNER}))
        await pg.goto('http://test.local/index.html#home'); await pg.wait_for_timeout(1000)
        c.eq(await pg.locator('.adm-att .li').count(), 3, f'{tag}: attention items')
        c.eq(await pg.locator('.adm-col').count(), 14, f'{tag}: 14 activity columns')
        await pg.goto('http://test.local/index.html#users'); await pg.wait_for_timeout(600)
        await pg.fill('#au-q', 'student@'); await pg.wait_for_timeout(400)
        c.eq(await pg.locator('.adm .rq').count(), 1, f'{tag}: user search')
        await pg.click('[data-act=au-open]'); await pg.wait_for_timeout(400); await pg.click('[data-act=au-mode]'); await pg.wait_for_timeout(500)
        await pg.fill('[data-admtxt]', 'Sharing a subscription code'); await pg.locator('[data-act=au-do]').scroll_into_view_if_needed(); await pg.wait_for_timeout(200)
        await pg.click('[data-act=au-do]'); await pg.wait_for_timeout(300)
        await pg.goto('http://test.local/index.html#broadcast'); await pg.wait_for_timeout(500)
        await pg.fill('#bc-t', 'Exam timetable'); await pg.fill('#bc-x', 'The mid-term timetable is published on the course page.')
        await pg.click('[data-act=bc-set][data-k=aud][data-v=student]'); await pg.click('[data-act=bc-set][data-k=k][data-v=important]'); await pg.click('[data-act=bc-sure]'); await pg.click('[data-act=bc-send]'); await pg.wait_for_timeout(300)
        c.eq(await pg.locator('.adm-bc').count(), 1, f'{tag}: announcement listed')
        await pg.goto('http://test.local/index.html#platform'); await pg.wait_for_timeout(500)
        await pg.click('label:has([data-pf=maint]) .tr'); await pg.click('[data-act=pf-ai][data-v="10"]'); await pg.click('label:has([data-pf=regDoctor]) .tr'); await pg.click('[data-act=uni-add]'); await pg.wait_for_timeout(300)
        P = await pg.evaluate("JSON.parse(localStorage.getItem('ph.platform'))")
        c.eq((P['aiLimit'], P['regDoctor'], P['maint']['on']), (10, False, True), f'{tag}: platform settings saved')
        c.ok(await pg.evaluate("REF.universities.some(u=>u.id==='xu1')"), f'{tag}: university added')
        await pg.goto('http://test.local/index.html#requests'); await pg.wait_for_timeout(400)
        await pg.click('[data-act=dd][data-v="rq-PHJ-1"]'); await pg.click('[data-act=ow-approve]'); await pg.wait_for_timeout(300)
        ks = await pg.evaluate("JSON.parse(localStorage.getItem('ph.audit')).map(a=>a.k)")
        c.ok(all(k in ks for k in ['ususp', 'bcast', 'plat', 'uniadd', 'approve']), f'{tag}: audit trail {ks}')
        # as the student
        await pg.evaluate("localStorage.setItem('ph.user', %r)" % json.dumps(STUDENT)); await pg.reload(); await pg.wait_for_timeout(900)
        c.eq(await pg.locator('.susp').count(), 1, f'{tag}: suspended student blocked')
        await pg.evaluate("localStorage.removeItem('ph.ausers')"); await pg.reload(); await pg.wait_for_timeout(1500)
        c.eq(await pg.locator('.maint').count(), 1, f'{tag}: maintenance banner')
        c.ok(await pg.locator('.tst').count() >= 1, f'{tag}: important announcement pops up')
        await pg.goto('http://test.local/index.html#notifications'); await pg.wait_for_timeout(500)
        c.eq(await pg.locator('.nrow:has-text("Exam timetable")').count(), 1, f'{tag}: announcement in notifications')
        c.eq(await pg.evaluate("PH_ASSIST_STATS().limit"), 10, f'{tag}: assistant limit applied')
        c.ok(not errs, f'{tag}: console errors {errs[:3]}')
        await pg.context.close()
    # sign-up honours the closed instructor registration
    errs = []; pg = await page(b, 390, 860, errs, touch=True)
    await pg.add_init_script("localStorage.setItem('ph.platform',JSON.stringify({regDoctor:false}))")
    await pg.goto('http://test.local/auth.html#signup'); await pg.wait_for_timeout(600)
    await pg.fill('#f-name', 'Test Person Name'); await pg.fill('#f-email', 'new@example.test'); await pg.fill('#f-spw', 'Pharm2026!'); await pg.fill('#f-spw2', 'Pharm2026!')
    await pg.click('button[form=sf]'); await pg.wait_for_timeout(500)
    await pg.click('[data-act=role][data-v=doctor]', force=True); await pg.wait_for_timeout(200)
    c.eq(await pg.locator('[data-act=role][data-v=doctor][aria-checked=true]').count(), 0, 'signup: closed role not selectable')
    c.ok(not errs, f'signup: console errors {errs[:3]}')
    await pg.context.close()

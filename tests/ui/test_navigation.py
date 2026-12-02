"""Every role, both languages: open every page linked from the menu and check it renders
with no script errors, no CSP violations and no horizontal overflow."""
import asyncio, time
from harness import page, seed, VIEWS, STUDENT, DOCTOR, OWNER, Check
NOW = int(time.time() * 1000)
async def run(b, c):
    for role, u in [('student', STUDENT), ('doctor', DOCTOR), ('owner', OWNER)]:
        for tag, w, loc, dark in VIEWS:
            errs = []
            pg = await page(b, w, 860, errs, dark=dark, locale=loc, touch=w < 500)
            extra = {'ph.enroll': {'c1': {'code': 'PHC-TEST-0001', 'since': NOW, 'ends': NOW + 864e5 * 90, 'done': [], 'last': NOW}}} if role == 'student' else {}
            await pg.add_init_script(seed({'ph.user': u, 'ph.goalSet': 'true', **extra}))
            await pg.goto('http://test.local/index.html#home'); await pg.wait_for_timeout(900)
            hrefs = await pg.evaluate("[...new Set([...document.querySelectorAll('a[href^=\"#\"]')].map(a=>a.getAttribute('href')).filter(h=>h.length>1&&h!=='#view'&&!/^#(lesson|course|doctor|practice|exam)-/.test(h)))]")
            c.ok(len(hrefs) >= 5, f'{role}/{tag}: only {len(hrefs)} menu links')
            for h in hrefs:
                await pg.goto('http://test.local/index.html' + h); await pg.wait_for_timeout(350)
                main = await pg.evaluate("(document.querySelector('main')||document.body).innerText.trim().length")
                over = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
                c.ok(main > 20, f'{role}/{tag} {h}: empty page')
                c.ok(over <= 1, f'{role}/{tag} {h}: horizontal overflow {over}px')
            await pg.goto('http://test.local/index.html#home'); await pg.wait_for_timeout(400)
            await pg.focus('.skip'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
            c.ok(await pg.evaluate("location.hash") == '#home' and await pg.evaluate("document.activeElement.id") == 'view', f'{role}/{tag}: skip link moves focus without changing page')
            await pg.goto('http://test.local/index.html#lesson-c1-0-1'); await pg.wait_for_timeout(500)
            c.ok(not [e for e in errs if 'seeded' not in e], f'{role}/{tag}: console errors {errs[:3]}')
            await pg.context.close()

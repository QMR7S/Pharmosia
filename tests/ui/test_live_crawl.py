"""I7 — final review of the live paths: every page each role can reach from links in the live app.
For a student with courses, a new student, an instructor and the owner, in Arabic (mobile) and English (desktop):
follow every in-app link (breadth first), and on each page check — no console or page errors, no broken values
(undefined / NaN / [object …]), the page has content, nothing overflows sideways on a phone, every button and link
has an accessible name, every image has alt text, ids are unique. Unknown routes fall back safely."""
import json, pathlib, socket, subprocess, urllib.request, urllib.parse
from harness import Check
ROOT = pathlib.Path(__file__).resolve().parents[2]
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
PROBE = r"""() => {
  const v = document.querySelector('#view'), t = (v ? v.innerText : '') || '';
  const bad = (t.match(/\b(undefined|NaN)\b|\[object [A-Za-z]+\]/g) || []).slice(0, 3);
  const over = document.documentElement.scrollWidth - innerWidth;
  const unnamed = [...document.querySelectorAll('button, a[href], [role=button]')].filter(e => {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return false;
    const n = (e.getAttribute('aria-label') || e.getAttribute('title') || e.innerText || '').trim();
    return !n && !e.querySelector('img[alt]:not([alt=""])');
  }).map(e => (e.dataset.act || e.getAttribute('href') || e.className || e.tagName) + '').slice(0, 4);
  const noalt = [...document.querySelectorAll('img')].filter(i => !i.hasAttribute('alt')).map(i => i.src.slice(0, 60)).slice(0, 3);
  const ids = {}; document.querySelectorAll('[id]').forEach(e => ids[e.id] = (ids[e.id] || 0) + 1);
  const dup = Object.keys(ids).filter(k => ids[k] > 1).slice(0, 4);
  const links = [...new Set([...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => h.length > 1))];
  return { len: t.trim().length, bad, over, unnamed, noalt, dup, links, h: location.hash };
}"""
SKIP = ('#main', '#view', '#top')
async def crawl(b, c, base, uid, start, w, loc, cap=70):
    ctx = await b.new_context(viewport={'width': w, 'height': 860}, locale=loc, has_touch=w < 500, is_mobile=w < 500)
    await ctx.add_init_script("try{if(localStorage.getItem('ph.fold')===null)localStorage.setItem('ph.fold',JSON.stringify({'*':false}))}catch(e){}")   # tests read every section: start them open
    pg = await ctx.new_page(); errs = []
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'{base}/__test/login?u={uid}&to={start}'); await pg.wait_for_timeout(2300)
    if loc.startswith('en'):
        await pg.evaluate("() => { try { const s = JSON.parse(localStorage.getItem('ph.settings') || '{}'); s.lang = 'en'; localStorage.setItem('ph.settings', JSON.stringify(s)); } catch (e) {} }")
    seen, queue, pages, problems = set(), ['#' + start], 0, []
    while queue and pages < cap:
        h = queue.pop(0)
        if h in seen or h.startswith(SKIP): continue
        seen.add(h); n0 = len(errs)
        await pg.evaluate(f"location.hash = {json.dumps(h)}"); await pg.wait_for_timeout(450)
        r = await pg.evaluate(PROBE); pages += 1
        tag = f'{uid}/{loc[:2]}/{w} {h}'
        if r['len'] < 20: problems.append(f'{tag}: empty page')
        if r['bad']: problems.append(f'{tag}: broken values {r["bad"]}')
        if w < 500 and r['over'] > 2: problems.append(f'{tag}: overflows sideways by {r["over"]}px')
        if r['unnamed']: problems.append(f'{tag}: unnamed controls {r["unnamed"]}')
        if r['noalt']: problems.append(f'{tag}: images without alt {r["noalt"]}')
        if r['dup']: problems.append(f'{tag}: duplicate ids {r["dup"]}')
        if len(errs) > n0: problems.append(f'{tag}: console {errs[n0:n0 + 2]}')
        for l in r['links']:
            if l not in seen and l not in queue: queue.append(l)
    # an unknown route must not break the app
    await pg.evaluate("location.hash = '#no-such-page-xyz'"); await pg.wait_for_timeout(400)
    r = await pg.evaluate(PROBE)
    if r['len'] < 10: problems.append(f'{uid}: unknown route shows an empty page')
    await ctx.close()
    return pages, problems
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        urllib.request.urlopen(base + '/__test/seed-ai').read()
        total, allp = 0, []
        for uid, start, w, loc in [('s1', 'home', 390, 'ar-IQ'), ('s9', 'home', 390, 'ar-IQ'), ('teacher', 'home', 390, 'ar-IQ'), ('rev', 'home', 390, 'ar-IQ'),
                                   ('s1', 'home', 1366, 'en-US'), ('teacher', 'home', 1366, 'en-US'), ('rev', 'home', 1366, 'en-US')]:
            n, p = await crawl(b, c, base, uid, start, w, loc); total += n; allp += p
            c.ok(n >= 8, f'{uid}/{loc}: crawled {n} pages')
        print(f'  crawled {total} page views')
        for p in allp: print('   -', p)
        c.ok(not allp, f'{len(allp)} problems found')
    finally:
        srv.kill()

"""Shared Playwright harness for the /app interface (preview mode).
Serves public/app from disk under the *real* headers from public/_headers, so every test
also checks that the interface works under the production Content-Security-Policy."""
import json, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parents[2] / 'public'
APP = ROOT / 'app'
TYPES = {'html': 'text/html', 'css': 'text/css', 'js': 'text/javascript', 'png': 'image/png', 'svg': 'image/svg+xml',
         'woff2': 'font/woff2', 'webmanifest': 'application/manifest+json', 'json': 'application/json', 'jpg': 'image/jpeg', 'webp': 'image/webp'}

def headers():
    h = {}
    for line in (ROOT / '_headers').read_text(encoding='utf8').splitlines():
        m = re.match(r'^\s+([A-Za-z-]+):\s*(.+)$', line)
        if m: h[m.group(1).lower()] = m.group(2).strip()
    return h
HEADERS = headers()
assert 'content-security-policy' in HEADERS, 'public/_headers has no CSP'

async def _route(r):
    p = r.request.url.split('test.local/')[1].split('#')[0].split('?')[0] or 'auth.html'
    if p.startswith('api/'):                      # no backend: the app must fall back to preview mode
        return await r.fulfill(status=404, body='')
    f = (APP / p).resolve()
    if APP not in f.parents or not f.is_file(): return await r.fulfill(status=404, body='')
    await r.fulfill(status=200, body=f.read_bytes(), headers={**HEADERS, 'content-type': TYPES.get(f.suffix[1:], 'application/octet-stream')})

async def page(browser, w, h, errs, dark=False, locale='ar-IQ', touch=False):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, color_scheme='dark' if dark else 'light', locale=locale, has_touch=touch, is_mobile=touch)
    await ctx.add_init_script("try{if(localStorage.getItem('ph.fold')===null)localStorage.setItem('ph.fold',JSON.stringify({'*':false}))}catch(e){}")   # tests read every section: start them open
    pg = await ctx.new_page(); await pg.route('http://test.local/**', _route)
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append(str(e) + ' @ ' + pg.url))
    return pg

def seed(data):
    """init script that seeds localStorage once per tab (keys are full 'ph.*' names)."""
    d = {k: (v if isinstance(v, str) else json.dumps(v)) for k, v in data.items()}
    return "if(!sessionStorage.getItem('seeded')){localStorage.clear();localStorage.setItem('ph.fold',JSON.stringify({'*':false}));var o=%s;for(var k in o)localStorage.setItem(k,o[k]);sessionStorage.setItem('seeded','1')}if(!localStorage.getItem('ph.splashAt'))localStorage.setItem('ph.splashAt',String(Date.now()))" % json.dumps(d)

VIEWS = [('m-ar', 390, 'ar-IQ', False), ('d-en-dark', 1366, 'en-US', True)]
STUDENT = {"name": "Test Student", "contact": "student@example.test", "via": "email", "role": "student", "disc": "pharm", "uni": "uob", "stage": "2"}
DOCTOR = {"name": "Test Instructor", "contact": "doctor@example.test", "via": "email", "role": "doctor", "disc": "pharm", "uni": "uob"}
OWNER = {"name": "Pharmosia team", "contact": "SupportPharmosia@gmail.com", "via": "google", "role": "owner"}

class Check:
    def __init__(self, name): self.name, self.fails = name, []
    def ok(self, cond, msg):
        if not cond: self.fails.append(msg)
    def eq(self, a, b, msg): self.ok(a == b, f'{msg}: expected {b!r}, got {a!r}')

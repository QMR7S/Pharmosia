"""Live mode (I6b): the assistant on the server and the owner's AI models page.
Local mode before any model exists; the owner adds a model (custom OpenAI-compatible → the test server's mock),
tests it, switches it off and on; a student then gets streamed replies with rich formatting, a quiz card the model
wrote, an image attachment, the lecture as context, usage counting; the installed-app service worker registers."""
import base64, json, pathlib, socket, subprocess, struct, urllib.request, urllib.parse, zlib
from harness import Check
ROOT = pathlib.Path(__file__).resolve().parents[2]
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def get(base, path):
    with urllib.request.urlopen(base + path) as r: return json.load(r)
def sql(base, q): return get(base, '/__test/sql?q=' + urllib.parse.quote(q))['rows']
def png(path, w=64, h=40):
    raw = b''.join(b'\x00' + bytes(sum(([(x * 4) % 256, 120, 200] for x in range(w)), [])) for _ in range(h))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    pathlib.Path(path).write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))
async def as_user(b, errs, base, uid, to, w=390, loc='en-US'):
    ctx = await b.new_context(viewport={'width': w, 'height': 900}, locale=loc, has_touch=w < 500, is_mobile=w < 500)
    await ctx.add_init_script("try{if(localStorage.getItem('ph.fold')===null)localStorage.setItem('ph.fold',JSON.stringify({'*':false}))}catch(e){}")   # tests read every section: start them open
    pg = await ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(f'{base}/__test/login?u={uid}&to={to}'); await pg.wait_for_timeout(2300)
    return pg
async def send(pg, text, wait=2600):
    await pg.fill('#as-q', text); await pg.click('[data-act=as-send]'); await pg.wait_for_timeout(wait)
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        errs = []
        # 1 — no model yet: the student's assistant says local mode and still answers locally
        st = await as_user(b, errs, base, 's1', 'assistant')
        head = await st.locator('.as2-bar').inner_text()
        c.ok('Local mode' in head, f'local mode is labelled ({head[:80]!r})')
        await st.context.close()

        # 2 — the owner adds a model from the AI models page (custom OpenAI-compatible → mock), tests it
        ow = await as_user(b, errs, base, 'rev', 'ai', w=1366)
        txt = await ow.locator('main').inner_text()
        c.ok('No model running yet' in txt, 'empty state explains local mode')
        await ow.click('[data-act=la-new]'); await ow.wait_for_timeout(300)
        c.ok(await ow.locator('.la-p').count() >= 9, 'presets offered (free first)')
        first = await ow.locator('.la-p').first.inner_text()
        c.ok('Free' in first, f'a free preset is first ({first[:40]!r})')
        await ow.click('[data-act=la-pick][data-v=custom]'); await ow.wait_for_timeout(300)
        await ow.fill('#la-label', 'Mock Gemini'); await ow.fill('#la-model', 'mock-1'); await ow.fill('#la-base_url', base + '/__llm/v1')
        await ow.fill('#la-key_ref', 'TEST_LLM_KEY'); await ow.click('[data-act=la-flip][data-v=vision]')
        await ow.click('[data-act=la-save][data-v=test]'); await ow.wait_for_timeout(2500)
        rows = sql(base, "SELECT label,kind,model,key_mode,key_ref,vision,last_test_ok FROM ai_providers")
        c.eq(rows, [{'label': 'Mock Gemini', 'kind': 'openai', 'model': 'mock-1', 'key_mode': 'secret', 'key_ref': 'TEST_LLM_KEY', 'vision': 1, 'last_test_ok': 1}], 'model saved and tested')
        card = await ow.locator('.la-card').first.inner_text()
        c.ok('Works' in card and 'تمام OK' in card, f'test result shown on the card ({card[:160]!r})')
        c.ok('runs on 1 model' in await ow.locator('[data-key=la-sum]').inner_text(), 'summary counts the running model')
        # switch off → the summary updates; on again
        await ow.click('label.la-sw .tr'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT enabled FROM ai_providers")[0]['enabled'], 0, 'switched off')
        await ow.click('label.la-sw .tr'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT enabled FROM ai_providers")[0]['enabled'], 1, 'switched on again')
        # a second model that fails its test (wrong secret name), then removed
        await ow.click('[data-act=la-new]'); await ow.click('[data-act=la-pick][data-v=custom]')
        await ow.fill('#la-label', 'Broken'); await ow.fill('#la-model', 'x'); await ow.fill('#la-base_url', base + '/__llm/v1'); await ow.fill('#la-key_ref', 'NOT_SET_KEY')
        await ow.click('[data-act=la-save][data-v=test]'); await ow.wait_for_timeout(2000)
        c.ok('Key not found on the server' in await ow.locator('.la-card').nth(1).inner_text(), 'a missing key is explained')
        await ow.click('.la-card >> nth=1 >> [data-act=la-del]'); await ow.click('[data-act=la-delyes]'); await ow.wait_for_timeout(1200)
        c.eq(sql(base, "SELECT count(*) n FROM ai_providers")[0]['n'], 1, 'second model removed')
        acts = [r['action'] for r in sql(base, "SELECT action FROM audit_events WHERE target_type='ai_provider'")]
        c.ok(all(a in acts for a in ['ai_provider_added', 'ai_provider_tested', 'ai_provider_disabled', 'ai_provider_enabled', 'ai_provider_removed']), f'audited ({acts})')
        await ow.screenshot(path='/tmp/la-models.png', full_page=True)
        await ow.context.close()

        # 3 — the student: streamed reply with table, code, note and page link; model badge; usage 1/20
        st = await as_user(b, errs, base, 's1', 'assistant')
        head = await st.locator('.as2-bar').inner_text()
        c.ok('Online' in head, f'header says online ({head[:60]!r})')
        await st.click('[data-act=as-mpick]'); await st.click('[data-act=as-mode][data-v=explain]')
        await st.fill('#as-q', 'Explain absorption'); await st.click('[data-act=as-send]')
        await st.wait_for_timeout(700)
        mid = await st.locator('.as-m.bot').last.inner_text()
        await st.wait_for_timeout(2400)
        last = st.locator('.as-m.bot').last
        c.ok(await last.locator('.as-tbl table td').count() == 4, 'table rendered')
        c.ok(await last.locator('pre.as-code').count() == 1 and await last.locator('blockquote').count() == 1, 'code block and key note rendered')
        c.eq(await last.locator('a.as-lk').get_attribute('href'), '#explore', 'page link rendered as an in-app link')
        c.ok(await last.locator('.as-via').count() == 0 and 'Mock Gemini' not in await st.locator('.as-main').inner_text(), 'the model name is not shown to users')
        c.ok(await last.locator('[data-act=as-fb] svg').count() == 2, 'modern like / dislike icons')
        c.ok(len(mid) < len(await last.inner_text()), 'reply streamed in progressively')
        c.ok('1/20' in await st.locator('.as2-use').text_content(), 'usage counted from the server')
        c.eq(sql(base, "SELECT count FROM ai_usage WHERE user_id='s1'")[0]['count'], 1, 'usage stored on the server')
        c.ok('Student One' in get(base, '/__test/llm-last')['system'], 'the model knows who is asking')
        await st.screenshot(path='/tmp/as-live.png', full_page=False)
        # quiz card written by the model → interactive
        await st.click('[data-act=as-mpick]'); await st.click('[data-act=as-mode][data-v=quiz]'); await send(st, 'Quiz me', 2800)
        c.ok(await st.locator('.as-m.bot').last.locator('.as-quiz .lq-o').count() == 3, 'quiz card from the model is interactive')
        c.ok('```' not in await st.locator('.as-m.bot').last.inner_text(), 'the raw quiz block is hidden')
        await st.click('.as-m.bot >> nth=-1 >> [data-act=as-ans] >> nth=1'); await st.wait_for_timeout(500)
        c.ok('IV puts the whole dose' in await st.locator('.as-m.bot').last.inner_text(), 'explanation after answering')
        # image attachment: tray (no pop-up) → chip → sent to a vision model
        img = '/tmp/as-slide.png'; png(img)
        await st.click('[data-act=as-tray]'); await st.wait_for_timeout(200)
        c.ok(await st.locator('.as-tray .as-tr').count() == 3, 'attachment tray opens inline')
        await st.set_input_files('#as-f-img', img); await st.wait_for_timeout(800)
        c.ok(await st.locator('.as-atts.pend .as-att img').count() == 1, 'image chip with thumbnail')
        await st.click('[data-act=as-mpick]'); await st.click('[data-act=as-mode][data-v=explain]'); await send(st, 'What is on this slide?', 2400)
        c.ok(get(base, '/__test/llm-last')['image'] is True, 'image reached the model')
        c.ok('I can see your image' in await st.locator('.as-m.bot').last.inner_text(), 'reply about the image')
        c.ok(await st.locator('.as-m.mine').last.locator('.as-att img').count() == 1, 'sent message keeps a thumbnail')
        c.ok(get(base, '/__test/llm-last')['turns'] >= 6, 'conversation history goes with the request')
        # from a lecture: the lecture is the context
        await st.goto(base + '/app/index.html#lesson-c1-0-1'); await st.wait_for_timeout(1800)
        await st.click('[data-act=ltab][data-v=ai]'); await st.wait_for_timeout(300)
        await st.click('[data-act=ai-lesson][data-v=explain]'); await st.wait_for_timeout(3200)
        sysp = get(base, '/__test/llm-last')['system']
        c.ok('Current lecture: Absorption' in sysp and 'Chapters:' in sysp and 'Which route gives 100% bioavailability?' in sysp, 'lecture context (title, chapters, question prompts)')
        c.ok('Intravenous' not in sysp.split('Current lecture')[1], 'answers to the lecture questions are not sent')
        c.ok('They distribute into fat' in sysp, "instructor's Q&A answer included")
        await st.context.close()

        # 4 — installed app: service worker registers on the real origin; manifest has shortcuts
        ap = await as_user(b, errs, base, 's1', 'home')
        reg = await ap.evaluate("navigator.serviceWorker.ready.then(r => r.scope)")
        c.ok(reg.endswith('/app/'), f'service worker active for /app/ ({reg})')
        man = get(base, '/app/manifest.webmanifest')
        c.ok(any(s['url'].endswith('#assistant') for s in man['shortcuts']), 'manifest shortcut to the assistant')
        await ap.context.close()
        c.ok(not errs, f'no console errors: {errs[:3]}')
    finally:
        srv.kill()

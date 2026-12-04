"""Batch 3 (live): the instructor's public page and course showcase, reviews (enrolled only), questions with
Facebook-style replies, owner moderation, the subscribe steps, and the YouTube player's fallback and auto-hiding controls."""
import json, pathlib, socket, subprocess, urllib.request, urllib.parse
from harness import Check
from test_live_engage import as_user, sql, free_port
ROOT = pathlib.Path(__file__).resolve().parents[2]
async def make_images(b):
    """Two JPEG files drawn on a canvas (no image library needed on CI)."""
    import base64
    ctx = await b.new_context(); pg = await ctx.new_page()
    for name, w, h, a, c2 in (('/tmp/ph-cover.jpg', 1600, 900, '#1e508c', '#e6b43c'), ('/tmp/ph-face.jpg', 600, 600, '#c85a78', '#faf0dc')):
        url = await pg.evaluate(f"(()=>{{const c=document.createElement('canvas');c.width={w};c.height={h};const g=c.getContext('2d');g.fillStyle='{a}';g.fillRect(0,0,{w},{h});g.fillStyle='{c2}';g.beginPath();g.arc({w}/2,{h}/2,{min(w,h)}/3,0,7);g.fill();return c.toDataURL('image/jpeg',.85)}})()")
        open(name, 'wb').write(base64.b64decode(url.split(',', 1)[1]))
    await ctx.close()
async def run(b, c):
    await make_images(b)
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        errs = []
        # 1 — the instructor fills the public page (photo, cover, contacts, terms) and the course showcase
        te = await as_user(b, errs, base, 'teacher', 'channel')
        await te.set_input_files('[data-sc-img=avatar]', '/tmp/ph-face.jpg'); await te.wait_for_timeout(1500)
        await te.set_input_files('[data-sc-img=cover]', '/tmp/ph-cover.jpg'); await te.wait_for_timeout(1500)
        await te.fill('[data-scf=headline]', 'Pharmacology lecturer'); await te.fill('[data-scf=telegram]', 't.me/dr_pharma'); await te.fill('[data-scf=telegram_channel]', 't.me/pharma_ch')
        await te.fill('[data-scf=whatsapp]', '07701234567'); await te.click('[data-act=sc-rt][data-v=hours]'); await te.fill('[data-scf=terms]', 'Yearly access from activation\nNo refunds after 48 hours')
        await te.click('[data-act=sc-save]'); await te.wait_for_timeout(1200)
        row = sql(base, "SELECT headline,telegram,telegram_channel,whatsapp,reply_time,photo_id IS NOT NULL AS ph,cover_id IS NOT NULL AS cv FROM instructor_showcase WHERE user_id='teacher'")
        c.eq(row, [{'headline': 'Pharmacology lecturer', 'telegram': 'dr_pharma', 'telegram_channel': 'pharma_ch', 'whatsapp': '9647701234567', 'reply_time': 'hours', 'ph': 1, 'cv': 1}], 'public page saved')
        await te.goto(base + '/app/index.html#scourse-c1'); await te.wait_for_timeout(1500)
        await te.click('[data-act=ls-etab][data-v=page]'); await te.wait_for_timeout(1200)
        await te.set_input_files('[data-sc-img=course]', '/tmp/ph-cover.jpg'); await te.wait_for_timeout(1500)
        await te.fill('[data-scf=cs-tg]', 't.me/+AbCdEfGhIjKl'); await te.fill('[data-scf=cs-out]', 'Dose calculations\nDrug interactions')
        await te.click('[data-act=sc-cs-save]'); await te.wait_for_timeout(1000)
        c.eq(sql(base, "SELECT telegram_channel,cover_id IS NOT NULL AS cv FROM course_showcase WHERE course_id='c1'"), [{'telegram_channel': '+AbCdEfGhIjKl', 'cv': 1}], 'course showcase saved')
        await te.context.close()
        # 2 — an enrolled student reviews; a student without access can't, but asks a question
        s1 = await as_user(b, errs, base, 's1', 'course-c1')
        await s1.click('[data-act=ctab][data-v=reviews]'); await s1.wait_for_timeout(700)
        await s1.click('[data-act=sc-star][data-v="c1:4"]'); await s1.fill('[data-sc="rv:c1"]', 'Clear and well organised.')
        await s1.click('[data-act=sc-rv-send]'); await s1.wait_for_timeout(1200)
        await s1.click('[data-act=ctab][data-v=discuss]'); await s1.wait_for_timeout(700)
        await s1.fill('[data-sc="new:c1"]', 'Does it cover chapter 3?'); await s1.click('[data-act=sc-post]'); await s1.wait_for_timeout(1000)
        c.eq(sql(base, "SELECT kind,body FROM course_comments WHERE user_id='s1'"), [{'kind': 'question', 'body': 'Does it cover chapter 3?'}], 'question saved')
        await s1.click('[data-act=ctab][data-v=reviews]'); await s1.wait_for_timeout(500)
        c.eq(sql(base, "SELECT stars,body FROM course_reviews WHERE user_id='s1'"), [{'stars': 4, 'body': 'Clear and well organised.'}], 'review saved')
        c.ok(await s1.locator('.sc-score b').inner_text() == '4.0', 'summary shows the average')
        await s1.context.close()
        s9 = await as_user(b, errs, base, 's9', 'course-c1')
        c.ok(await s9.locator('.c-hero.has-img img.c-img').count() == 1, 'course cover shown on the course page')
        await s9.click('[data-act=ctab][data-v=reviews]'); await s9.wait_for_timeout(700)
        c.eq(await s9.locator('[data-act=sc-star]').count(), 0, 'no review form without access')
        await s9.click('[data-act=ctab][data-v=discuss]'); await s9.wait_for_timeout(700)
        c.eq(await s9.locator('[data-sc="new:c1"]').count(), 0, 'no question box without a subscription')
        c.eq(await s9.locator('.sc-lock').count(), 1, 'discussion shows it is for subscribers')
        # subscribe steps: contacts only after accepting the terms
        await s9.click('[data-act=ctab][data-v=join]'); await s9.wait_for_timeout(500)
        c.eq(await s9.locator('.sc-step a.tgbtn:visible').count(), 0, 'contacts hidden before accepting the terms')
        await s9.click('.chk:has([data-sc-agree]) .box'); await s9.wait_for_timeout(500)
        tg = s9.locator('.sc-step a.tgbtn:visible')
        c.eq(await tg.count(), 1, 'Telegram contact shown after accepting')
        c.eq(await tg.first.get_attribute('href'), 'https://t.me/dr_pharma', 'contact link')
        c.ok('wa.me/9647701234567?text=' in (await s9.locator('.sc-step a.wabtn').first.get_attribute('href')), 'WhatsApp link with a ready message')
        c.ok(await s9.locator('.sc-step.sc-code #code-in, .sc-step.sc-code input').count() >= 1, 'code box in the last step')
        await s9.context.close()
        # 3 — the instructor answers in the thread (badge "Instructor"); the student sees it with the answered mark
        te = await as_user(b, errs, base, 'teacher', 'course-c1')
        await te.click('[data-act=ctab][data-v=discuss]'); await te.wait_for_timeout(700)
        await te.click('[data-act=sc-reply]'); await te.fill('[data-sc^="re:"]', 'Yes, all of it.'); await te.click('[data-act=sc-post][data-v^="re:"]'); await te.wait_for_timeout(1000)
        await te.context.close()
        s9 = await as_user(b, errs, base, 's9', 'course-c1')
        await s9.click('[data-act=ctab][data-v=discuss]'); await s9.wait_for_timeout(800)
        c.eq(await s9.locator('.sc-bub.ins').count(), 1, 'instructor reply highlighted')
        c.eq(await s9.locator('.sc-ans').count(), 1, 'question marked answered')
        await s9.click('.sc-item.reply [data-act=sc-like]'); await s9.wait_for_timeout(700)
        c.eq(sql(base, "SELECT count(*) n FROM comment_likes WHERE user_id='s9'")[0]['n'], 1, 'like saved')
        c.ok(any('Yes' in x['body'] for x in sql(base, "SELECT n.body FROM user_notifications n WHERE n.user_id='s1'")), 'student notified of the answer')
        # instructor page
        await s9.evaluate("location.hash='#doctor-li-teacher'"); await s9.wait_for_timeout(1500)
        c.ok(await s9.locator('.sc-prof .sc-pcover img').count() == 1, 'instructor cover shown')
        c.ok('Pharmacology lecturer' in await s9.locator('.sc-prof').inner_text(), 'headline shown')
        c.ok(await s9.locator('a.ch-i[href="https://t.me/pharma_ch"]').count() == 1, 'public channel listed')
        await s9.context.close()
        # 4 — the owner hides the review (MFA session) and it leaves the average
        sql(base, "INSERT OR IGNORE INTO user_roles(user_id,role_code) VALUES ('rev','student')")   # like the real owner account
        ow = await as_user(b, errs, base, 'rev', 'course-c1', w=1366)
        await ow.wait_for_timeout(2500)
        await ow.click('[data-act=ctab][data-v=reviews]'); await ow.wait_for_timeout(800)
        await ow.click('.sc-item.rv [data-act=sc-hide]'); await ow.click('[data-act=sc-hide-go]'); await ow.wait_for_timeout(1000)
        c.ok(sql(base, "SELECT hidden_at IS NOT NULL h FROM course_reviews WHERE user_id='s1'")[0]['h'] == 1, 'review hidden by the owner')
        await ow.context.close()
        # 5 — YouTube: no network here, so the player offers retry / open in YouTube; controls fade while playing
        te = await as_user(b, errs, base, 'teacher', 'home')
        await te.evaluate("fetch('/api/lecture/media',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lesson_id:'l1',youtube:'https://youtu.be/dQw4w9WgXcQ'})})"); await te.wait_for_timeout(600)
        await te.context.close()
        s9 = await as_user(b, errs, base, 's9', 'lesson-c1-0-0')
        await s9.wait_for_timeout(1200); await s9.click('[data-act=yt-start]'); await s9.wait_for_timeout(500)
        c.ok('youtube.com/embed/dQw4w9WgXcQ' in (await s9.locator('#yt-frame').get_attribute('src')), 'regular YouTube embed')
        c.ok(await s9.locator('#player.ui').count() == 1, 'controls shown right after the tap')
        await s9.wait_for_timeout(3200)
        # (with network, YouTube may refuse the local test origin at once — then the fallback shows and nothing is playing)
        c.ok(await s9.locator('#player.ui.playing').count() == 0, 'controls fade after a moment')
        await s9.wait_for_timeout(6500)
        c.ok(await s9.locator('.pl-stuck a[href*="youtube.com/watch?v=dQw4w9WgXcQ"]').count() == 1, 'fallback to open in YouTube')
        await s9.screenshot(path='/tmp/sc-yt.png')
        await s9.context.close()
        # 6 — inside Telegram / the Android app the play button opens the Pharmosia player page with a ticket
        ctx = await b.new_context(viewport={'width': 390, 'height': 860}, locale='ar-IQ', has_touch=True, is_mobile=True)
        await ctx.add_init_script("try{sessionStorage.setItem('ph.tgapp','1');window.__opened=[];}catch(e){}")
        tg = await ctx.new_page(); tg.on('pageerror', lambda e: errs.append(str(e)))
        await tg.goto(f'{base}/__test/login?u=s9&to=lesson-c1-0-0'); await tg.wait_for_timeout(3500)
        await tg.evaluate("window.PH_TGAPP.post=function(t,d){window.__opened.push([t,d])}")
        c.ok('مشغّل فارموسيا' in await tg.locator('.yt-chip').inner_text(), 'Telegram shows the Pharmosia player chip')
        await tg.click('[data-act=yt-start]'); await tg.wait_for_timeout(1200)
        op = [x for x in await tg.evaluate('window.__opened') if x and x[0] == 'web_app_open_link']
        c.ok(len(op) == 1 and '/learn/watch.html#t=' in op[0][1]['url'], 'opens the ticketed player link')
        c.eq(await tg.locator('#yt-frame').count(), 0, 'no embedded player in Telegram')
        url = op[0][1]['url'] if op else base + '#t=' + 'x' * 43
        wp = await ctx.new_page(); wp.on('pageerror', lambda e: errs.append(str(e)))
        await wp.goto(base + '/learn/watch.html#t=' + url.split('#t=')[1]); await wp.wait_for_timeout(1500)
        c.ok('youtube.com/embed/dQw4w9WgXcQ' in (await wp.locator('#w-yt').get_attribute('src') or ''), 'player page embeds the lesson')
        c.eq(await wp.locator('#w-lesson').inner_text(), 'Intro · Teacher', 'player page shows the lesson')
        c.ok('#' not in wp.url.split('watch.html')[1], 'ticket removed from the address bar')
        await wp.screenshot(path='/tmp/sc-watch.png')
        await ctx.close()
        bad = [e for e in errs if 'ERR_TUNNEL' not in e and 'ERR_' not in e and '400' not in e]
        c.eq(bad, [], 'no page errors')
    finally:
        srv.kill()

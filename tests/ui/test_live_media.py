"""Live mode (Phase 2): the instructor gives a lesson its video (an unlisted YouTube link) and a PDF file;
an enrolled student gets both on the lesson page and opens the PDF in the in-app viewer (pdf.js), under a
watermark with their name; a student without access gets neither."""
import pathlib, subprocess
from harness import Check
from test_live_studio import free_port, sql, new_page, ROOT
PDF = str(pathlib.Path(__file__).with_name('fixture-lecture.pdf'))
async def run(b, c):
    port = free_port(); base = f'http://127.0.0.1:{port}'
    srv = subprocess.Popen(['node', '--no-warnings', str(ROOT / 'tests/live/server.mjs'), str(port)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        c.ok('ready' in srv.stdout.readline(), 'test server did not start')
        errs = []; pg = await new_page(b, errs)
        await pg.goto(base + '/__test/login?u=teacher&to=scourse-c1'); await pg.wait_for_timeout(2500)
        await pg.click('[data-act=la-open][data-v=l2]'); await pg.wait_for_timeout(900)
        c.eq(await pg.locator('.la-media').count(), 1, 'video & files tab opens first')
        await pg.fill('#la-yt', 'https://evil.test/watch?v=dQw4w9WgXcQ'); await pg.wait_for_timeout(200)
        c.ok(await pg.locator('.la-media .err').count() == 1, 'a non-YouTube link is flagged')
        await pg.fill('#la-yt', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5'); await pg.wait_for_timeout(200)
        c.ok(await pg.locator('.la-yt-prev img').count() == 1, 'thumbnail preview')
        await pg.click('[data-act=la-ytsave]'); await pg.wait_for_timeout(700)
        c.eq(sql(base, "SELECT youtube_id FROM lesson_media WHERE lesson_id='l2'")[0]['youtube_id'], 'dQw4w9WgXcQ', 'video saved')
        await pg.set_input_files('[data-la-file]', PDF); await pg.wait_for_timeout(1800)
        rows = sql(base, "SELECT name,mime FROM lesson_files WHERE lesson_id='l2'")
        c.eq([(r['name'], r['mime']) for r in rows], [('fixture-lecture.pdf', 'application/pdf')], 'PDF uploaded and recorded')
        c.eq(await pg.locator('.la-files .li').count(), 1, 'file listed in the studio')
        await pg.context.close(); c.ok(not errs, f'studio console errors {errs[:3]}')
        # the enrolled student
        errs = []; pg = await new_page(b, errs, w=390, loc='ar-IQ')
        await pg.goto(base + '/__test/login?u=s1&to=lesson-c1-0-1'); await pg.wait_for_timeout(2600)
        c.ok(await pg.locator('#player.yt, #player img.yt-thumb, #yt-frame').count() >= 1, 'student gets the YouTube video')
        c.eq(await pg.locator('[data-act=f-view]').count(), 1, 'student sees the lecture file')
        await pg.click('[data-act=f-view]'); await pg.wait_for_timeout(2500)
        c.ok(await pg.locator('.fv').count() == 1, 'in-app viewer opens')
        c.ok(await pg.locator('.fv-page canvas').count() >= 1, 'PDF page drawn by pdf.js')
        c.ok('Student One' in (await pg.locator('.fv-wm').first.inner_text()), 'watermark with the student name')
        c.eq(await pg.locator('.fv a[download], .fv [href]').count(), 0, 'no download link in the viewer')
        await pg.go_back(); await pg.wait_for_timeout(500)
        c.eq(await pg.locator('.fv').count(), 0, 'back closes the viewer')
        # My downloads: keep the file on the device, read it with no connection, lose it when access ends
        await pg.click('[data-act=dl-save]'); await pg.wait_for_timeout(1500)
        c.eq(await pg.evaluate('PH_OFFLINE.list().length'), 1, 'file kept on the device')
        c.eq(await pg.locator('[data-act=dl-save][aria-pressed=true]').count(), 1, 'save button shows it is kept')
        await pg.evaluate("location.hash='#downloads'"); await pg.wait_for_timeout(900)
        c.eq(await pg.locator('.dl-row').count(), 1, 'listed in My downloads')
        await pg.context.set_offline(True); await pg.wait_for_timeout(200)
        await pg.click('[data-act=dl-open]'); await pg.wait_for_timeout(2500)
        c.ok(await pg.locator('.fv-page canvas').count() >= 1, 'opens with no connection, drawn from the device copy')
        c.ok('Student One' in (await pg.locator('.fv-wm').first.inner_text()), 'offline copy still watermarked')
        await pg.go_back(); await pg.wait_for_timeout(400); await pg.context.set_offline(False)
        sql(base, "UPDATE enrollment_grants SET revoked_at=unixepoch() WHERE user_id='s1'")
        c.eq(await pg.evaluate('PH_OFFLINE.sync(true)'), 1, 'access ended: the device copy is removed')
        c.eq(await pg.evaluate("PH_OFFLINE.list().length + ':' + 0"), '0:0', 'nothing left in My downloads')
        sql(base, "UPDATE enrollment_grants SET revoked_at=NULL WHERE user_id='s1'")
        await pg.context.close(); c.ok(not errs, f'student console errors {errs[:3]}')
        # an expired student gets nothing
        fid = sql(base, "SELECT id FROM lesson_files WHERE lesson_id='l2'")[0]['id']
        errs = []; pg = await new_page(b, errs)
        await pg.goto(base + '/__test/login?u=s2&to=home'); await pg.wait_for_timeout(1500)
        st = await pg.evaluate(f"fetch('/api/lecture/file?id={fid}').then(r=>r.status)")
        c.eq(st, 404, 'no file for a student without access')
        await pg.context.close()
    finally:
        srv.terminate()

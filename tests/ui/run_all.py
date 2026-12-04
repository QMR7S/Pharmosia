"""Run every UI test module; exit 1 on any failure.  Usage: python3 tests/ui/run_all.py [name ...]"""
import asyncio, importlib, os, sys, time, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from playwright.async_api import async_playwright
from harness import Check
MODULES = ['test_navigation', 'test_assistant', 'test_account', 'test_owner', 'test_live_account', 'test_live_lecture', 'test_live_studio', 'test_live_engage', 'test_live_owner', 'test_live_rights', 'test_live_assistant', 'test_live_crawl', 'test_touch', 'test_live_media', 'test_look', 'test_live_onboard', 'test_ui2', 'test_live_social', 'test_tgmini', 'test_live_qbank']
async def main(names):
    exe = os.environ.get('CHROME_PATH')
    total = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        for name in names:
            c = Check(name); t = time.time()
            try: await importlib.import_module(name).run(b, c)
            except Exception as e: c.fails.append(f'crashed: {type(e).__name__}: {str(e)[:300]}')
            print(('PASS' if not c.fails else 'FAIL'), name, f'({time.time() - t:.0f}s)')
            for f in c.fails: print('   -', f)
            total += len(c.fails)
        await b.close()
    print('ui tests:', 'all passed' if not total else f'{total} failure(s)')
    return 1 if total else 0
if __name__ == '__main__':
    sys.exit(asyncio.run(main(sys.argv[1:] or MODULES)))

// Renders promo.html frame-by-frame and encodes it with the soundtrack.
//   node render.js                 -> pharmosia-promo.mp4 (1920x1080, 30 fps)
//   node render.js --stills 1,6,10 -> PNG stills only (for checking)
// Needs: Playwright (Chromium) and ffmpeg. Soundtrack: python3 soundtrack.py first.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const FPS = 30, W = 1920, H = 1080, WORKERS = 4;
const dir = __dirname;
const url = 'file://' + path.join(dir, 'promo.html') + '?render';
const args = process.argv.slice(2);
const framesDir = process.env.FRAMES_DIR || path.join(dir, '.frames');

async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
  return page;
}
async function shot(page, t, file) {
  await page.evaluate(t => window.seek(t), t);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: file, type: file.endsWith('.jpg') ? 'jpeg' : 'png', quality: file.endsWith('.jpg') ? 95 : undefined });
}

(async () => {
  const browser = await chromium.launch();
  if (args[0] === '--stills') {
    const page = await openPage(browser);
    const out = args[2] || dir;
    for (const t of args[1].split(',').map(Number)) await shot(page, t, path.join(out, `still-${t}.png`));
    await browser.close(); return;
  }
  const duration = await (await openPage(browser)).evaluate(() => window.DURATION);
  const total = Math.round(duration * FPS);
  fs.mkdirSync(framesDir, { recursive: true });
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    const page = await openPage(browser);
    while (next < total) {
      const f = next++;
      await shot(page, f / FPS, path.join(framesDir, `f${String(f).padStart(5, '0')}.jpg`));
      if (++done % 60 === 0) console.log(`frames ${done}/${total}`);
    }
  }));
  await browser.close();

  const audio = path.join(dir, 'soundtrack.wav');
  const ff = ['-y', '-framerate', String(FPS), '-i', path.join(framesDir, 'f%05d.jpg')];
  if (fs.existsSync(audio)) ff.push('-i', audio, '-c:a', 'aac', '-b:a', '192k', '-shortest');
  ff.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    path.join(dir, 'pharmosia-promo.mp4'));
  await new Promise((res, rej) => spawn('ffmpeg', ff, { stdio: 'inherit' }).on('exit', c => c ? rej(c) : res()));
  console.log('done: pharmosia-promo.mp4');
})();

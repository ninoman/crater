// node render.mjs preview | node render.mjs all <outDir>
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [mode, OUT = 'preview'] = process.argv.slice(2);
const meta = JSON.parse(readFileSync('rec/meta.json'));
const marks = Object.fromEntries(meta.marks.map((m) => [m.name, m.t]));
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
await p.goto('file://' + process.cwd() + '/carousel.html');
await p.evaluate(() => document.fonts.ready);
await p.evaluate((m) => setMeta(m), { frames: meta.frames, marks });
mkdirSync(OUT, { recursive: true });
const SLIDES = [['01', 'cover-a'], ['02', 'start'], ['03', 'add'], ['04', 'share'], ['05', 'why'], ['06', 'lately'], ['07', 'bulk'], ['08', 'final']];
const CLIPS = new Set(['start', 'add', 'share', 'why', 'lately', 'bulk']);
const only = process.env.ONLY?.split(',');
for (const [n, id] of SLIDES.filter(([, id]) => !only || only.includes(id))) {
  if (!CLIPS.has(id)) { await p.evaluate((id) => renderStill(id), id); await p.screenshot({ path: `${OUT}/${n}-${id}.png` }); continue; }
  const len = await p.evaluate((id) => clipLen(id), id);
  if (mode !== 'all') {
    for (const t of [len * .3, len * .85]) { await p.evaluate(([id, t]) => renderClip(id, t), [id, t]); await p.screenshot({ path: `${OUT}/${n}-${id}-${t.toFixed(1)}.png` }); }
    continue;
  }
  rmSync('sf', { recursive: true, force: true }); mkdirSync('sf');
  const frames = Math.round(len * 30);
  for (let f = 0; f < frames; f++) {
    await p.evaluate(([id, t]) => renderClip(id, t), [id, f / 30]);
    await p.screenshot({ path: `sf/${String(f).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', '30', '-i', 'sf/%04d.jpg', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', `${OUT}/${n}-${id}.mp4`]);
  console.log(n, id, len + 's');
}
rmSync('sf', { recursive: true, force: true });
await b.close();

// node render.mjs [outDir] — one PNG per slide.
// Needs src/ (the captures), fonts/Archivo.ttf and playwright-core; see README.md.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const OUT = process.argv[2] ?? 'preview';
const SLIDES = [['01', 's1'], ['02', 's2'], ['03', 's3'], ['04', 's4'], ['05', 's5'], ['06', 's6']];
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
await p.goto('file://' + process.cwd() + '/slides.html');
await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
mkdirSync(OUT, { recursive: true });
for (const [n, id] of SLIDES) {
  await p.evaluate((id) => window.show(id), id);
  await p.screenshot({ path: `${OUT}/${n}-${id}.png` });
}
await b.close();

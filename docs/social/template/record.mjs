// Stop-motion recorder: every captured frame gets a synthetic time 1/30 s apart (or a hold),
// so cursor moves and scrolls come out perfectly smooth whatever the screenshot speed.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
rmSync('rec', { recursive: true, force: true }); mkdirSync('rec');
const b = await chromium.connectOverCDP('http://localhost:9222');
const p = b.contexts()[0].pages()[0];
const cdp = await p.context().newCDPSession(p);
const emulate = () => cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
await emulate();
const FPS = 30;
let clock = 0, recording = false;
const frames = [], marks = [];
const save = () => writeFileSync('rec/meta.json', JSON.stringify({ frames, marks }, null, 1));
async function shot() {
  if (!recording) return;
  const f = `rec/${String(frames.length).padStart(5, '0')}.jpg`;
  await p.screenshot({ path: f, type: 'jpeg', quality: 90 });
  frames.push({ f, t: clock });
  clock += 1 / FPS;
}
const hold = (s) => { if (recording) clock += s; };
const mark = (name) => { marks.push({ name, t: clock }); console.log('mark', name, clock.toFixed(2)); save(); };
// capture real-time UI changes for `s` seconds, keeping synthetic time = real elapsed
async function live(s) {
  const end = Date.now() + s * 1000;
  while (Date.now() < end) { const t0 = Date.now(); await shot(); clock += (Date.now() - t0) / 1000 - 1 / FPS; }
}
let cur = { x: 900, y: 600 };
const injectCursor = () => p.evaluate(({ x, y }) => {
  if (document.getElementById('__cur')) return;
  const d = document.createElement('div'); d.id = '__cur';
  d.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 2l16 10-7 1.5L9.5 21z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  Object.assign(d.style, { position: 'fixed', left: x + 'px', top: y + 'px', zIndex: 2147483647, pointerEvents: 'none', transformOrigin: '4px 2px' });
  document.documentElement.appendChild(d);
}, cur);
const setCur = (pos, scale = 1) => p.evaluate(({ x, y, scale }) => { const d = document.getElementById('__cur'); if (d) { d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.transform = `scale(${scale})`; } }, { ...pos, scale });
async function moveTo(x, y, s = .8) {
  const n = Math.round(s * FPS), a = { ...cur };
  for (let i = 1; i <= n; i++) {
    const k = i / n, e = k < .5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2) / 2;
    cur = { x: a.x + (x - a.x) * e, y: a.y + (y - a.y) * e };
    await setCur(cur); await p.mouse.move(cur.x, cur.y); await shot();
  }
}
async function clickOn(loc, name) {
  const bb = await loc.boundingBox();
  await moveTo(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await shot(); await shot(); await shot();
  await setCur(cur, .8); await shot(); await shot();
  mark(name);
  await p.mouse.click(cur.x, cur.y);
  await setCur(cur, 1);
  await live(1.2);
}
async function openRelease(url) {
  recording = false;
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await emulate();
  await p.waitForTimeout(3000);
  const crater = p.getByRole('button', { name: 'Crater', exact: true });
  if (await crater.isVisible().catch(() => false)) { await crater.click(); await p.waitForTimeout(1200); }
  await p.getByRole('tab', { name: 'Stack' }).click();
  await p.waitForTimeout(2000);
  await p.evaluate(() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; a?.blur(); });
  await injectCursor();
  await p.mouse.move(cur.x, cur.y);
}
// the sidebar's scrolling list lives in a shadow root
const scrollList = (dy) => p.evaluate((dy) => {
  const walk = (root) => { for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) { const r = walk(el.shadowRoot); if (r) return r; }
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 40 && el.getBoundingClientRect().left > 1000) return el;
  } };
  const el = walk(document); if (el) el.scrollTop += dy; return !!el;
}, dy);
const addHere = async () => { await p.getByText('+ Add this release').click(); await p.waitForTimeout(2500); };

// Clean slate: delete an earlier "Pearson Sound" stack if one is there
await openRelease('https://music.pearsonsound.com/track/xlb');
for (;;) {
  const opts = p.getByRole('button', { name: /Options for Pearson Sound/ });
  const sel = p.locator('select').filter({ has: p.locator('option', { hasText: 'Pearson Sound' }) }).first();
  if (!(await sel.count())) break;
  const v = await sel.locator('option', { hasText: 'Pearson Sound' }).first().getAttribute('value');
  await sel.selectOption(v); await p.waitForTimeout(800);
  await opts.click(); await p.getByRole('menuitem', { name: 'Delete' }).click(); await p.getByRole('button', { name: 'Delete stack' }).click();
  await p.waitForTimeout(1000);
}

// 1. start a stack
await openRelease('https://music.pearsonsound.com/track/xlb');
recording = true; mark('page:xlb'); await shot(); hold(1.0);
await clickOn(p.getByRole('button', { name: 'New stack' }), 'click:new');
await shot(); hold(1.5);
// 2. add one release on camera
await openRelease('https://punctuality.bandcamp.com/track/carousel');
recording = true; mark('page:carousel'); await shot(); hold(1.5);
await clickOn(p.getByText('+ Add this release'), 'click:add');
await shot(); hold(1.5);
// two more off camera, then back to the dark Carousel page for the results
await openRelease('https://pureblast.bandcamp.com/track/track-1'); await addHere();
await openRelease('https://interactivetest.bandcamp.com/track/sideeffect'); await addHere();
await openRelease('https://punctuality.bandcamp.com/track/carousel');
await p.waitForTimeout(2500);
// 3. results
recording = true; mark('page:results'); await shot(); hold(1.0);
await clickOn(p.getByText(/Built from|^\d+ releases$/), 'click:expand');
await shot(); hold(2.0);
await clickOn(p.getByText(/Built from|^\d+ releases$/), 'click:collapse');
const pa = await p.getByText('Play all').boundingBox();
await moveTo(pa.x - 160, pa.y + 320, .6);
mark('scroll');
for (let i = 0; i < 75; i++) { const k = Math.sin(Math.PI * i / 75); await scrollList(2 + 14 * k); await shot(); }
await shot(); hold(1.2);
mark('scroll-end');
recording = false;
for (let i = 0; i < 30; i++) await scrollList(-60);
await p.waitForTimeout(300);
recording = true; mark('pre-lately'); await shot(); hold(.5);
await clickOn(p.getByText('Lately', { exact: true }), 'click:lately');
await live(1.5); await shot(); hold(2.5);
mark('lately-end');
// 4. collection bulk bar
recording = false;
await p.goto('https://bandcamp.com/neeo_', { waitUntil: 'domcontentloaded' });
await emulate();
await p.waitForTimeout(4000);
// collapse the profile Stack sidebar so the grid is clear (reopened at the end)
const collapse = p.getByRole('button', { name: 'Collapse Stack' });
const wasOpen = await collapse.isVisible().catch(() => false);
if (wasOpen) await collapse.click();
await p.waitForTimeout(800);
await p.mouse.move(500, 600); await p.mouse.wheel(0, 420); await p.waitForTimeout(1200);
await p.evaluate(() => { let a = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; a?.blur(); });
await injectCursor(); cur = { x: 700, y: 300 }; await setCur(cur); await p.mouse.move(cur.x, cur.y);
recording = true; mark('page:collection'); await shot(); hold(.8);
const boxes = p.getByRole('checkbox', { name: /^Select / });
for (let i = 0; i < 3; i++) {
  const card = boxes.nth(i);
  const bb = await card.boundingBox();
  await moveTo(bb.x + 40, bb.y + 60, .5); // hover the card so its checkbox shows
  await clickOn(card, 'click:select' + i);
}
await shot(); hold(.6);
await clickOn(p.getByRole('button', { name: 'Add to stack ▾' }), 'click:bulk-menu');
const item = p.getByRole('menuitem', { name: /Pearson Sound/ });
const ib = await item.boundingBox();
await moveTo(ib.x + 80, ib.y + ib.height / 2, .6);
await live(.4); await shot(); hold(2.0);
mark('collection-end');
recording = false;
await p.keyboard.press('Escape');
await p.getByRole('button', { name: 'Clear' }).click();
if (wasOpen) await p.getByRole('button', { name: 'Stack', exact: true }).click().catch(() => console.log('could not reopen profile Stack sidebar'));
mark('end');
save();
console.log(frames.length, 'frames,', clock.toFixed(1), 's');
process.exit(0);

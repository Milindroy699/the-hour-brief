// Browser test for Home's Today's mix row (home.js; owner, 2026-12-29: "unable to slide from one to another easily"). Real touch
// input through Chromium's DevTools (Android), against the local site; nothing live. Also run: node mix.mjs webkit (redraw and arrival only)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os';
const { webkit, chromium, devices } = createRequire(new URL('../video/editorial/', import.meta.url).pathname)('playwright'); const { start } = await import('./static.mjs');
const eng = process.argv[2] || 'chromium', port = eng === 'webkit' ? 8875 : 8876;
await start({ port, audioDir: fs.mkdtempSync(os.tmpdir() + '/na-') }); const b = await (eng === 'webkit' ? webkit : chromium).launch();
const x = await b.newContext({ ...devices[eng === 'webkit' ? 'iPhone 14 Pro' : 'Pixel 7'] }), p = await x.newPage();
await x.route(/\/api\/|clarity|_vercel/, (r) => r.fulfill({ status: 200, body: '{}', contentType: 'application/json' }));
await x.addInitScript(() => { window.HB_NO_SW = true; localStorage.setItem('hb-onb-v1', 'done:2026-12-01'); });
let bad = 0; const check = (n, c, d = '') => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(d))); };
await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(1500);
await p.evaluate(() => { window.__draws = 0; new MutationObserver((m) => m.forEach((r) => { if ([...r.addedNodes].some((n) => n.querySelector && n.querySelector('.hm-mix'))) window.__draws++; })).observe(document.querySelector('.hm-scroll'), { childList: true }); });
await p.waitForTimeout(4500); console.log('redraws in the first seconds:', await p.evaluate(() => window.__draws));
const at = () => p.evaluate(() => { const r = document.querySelector('.hm-mix'), k = [...r.children]; let i = 0, d = 1e9; k.forEach((c, j) => { const v = Math.abs(c.offsetLeft - k[0].offsetLeft - r.scrollLeft); if (v < d) { d = v; i = j; } }); return { i, n: k.length, off: Math.round(d), left: Math.round(r.scrollLeft), top: Math.round(document.querySelector('.hm-scroll').scrollTop), rTop: r.scrollTop, vert: r.scrollHeight - r.clientHeight }; });
const to = async (left) => { await p.evaluate((l) => { const r = document.querySelector('.hm-mix'); r.scrollTo({ left: l, behavior: 'instant' }); r.scrollIntoView({ block: 'center' }); }, left); await p.waitForTimeout(400); };
await to(0); console.log(await at());
if (eng === 'chromium') {
  const c = await x.newCDPSession(p);
  const swipe = async (dx, dy, ms) => { const bx = await p.evaluate(() => { const r = document.querySelector('.hm-mix').getBoundingClientRect(); return { y: r.top + r.height / 2 }; }); const x0 = dx < 0 ? 330 : 70, n = Math.max(3, Math.round(ms / 16)); const t = (type, i) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x0 + dx * i / n, y: bx.y + dy * i / n }] }); await t('touchStart', 0); for (let i = 1; i <= n; i++) { await t('touchMove', i); await p.waitForTimeout(14); } await t('touchEnd'); await p.waitForTimeout(900); };
  for (const [name, dx, dy, ms] of [['short quick flick', -60, 0, 80], ['short slow swipe', -70, 0, 350], ['a quarter of the card, slow', -90, 0, 500], ['slanted down', -90, 45, 250], ['slanted up', -90, -55, 250], ['long swipe', -220, 0, 300]]) { await to(0); const a = await at(); await swipe(dx, dy, ms); const z = await at(); check(`${name}: moves to the next card, exactly one`, z.i === 1 && z.off <= 2, z); check(`${name}: the page stays`, Math.abs(z.top - a.top) < 12, [a.top, z.top]); }
  await to(0); for (let i = 1; i <= 3; i++) { await swipe(-80, 10, 250); const z = await at(); check(`swipe ${i} of 3 in a row`, z.i === i, z); }
  await swipe(80, 0, 250); check('back one', (await at()).i === 2, await at());
  await to(0); await p.evaluate(() => { document.querySelector('.hm-scroll').scrollTop -= 0; }); let a = await at(); await swipe(-10, -140, 250); let z = await at(); check('an up-and-down swipe on the cards scrolls the page', Math.abs(z.top - a.top) > 60 && z.i === 0, [a, z]);
  await to(0); await swipe(-14, 0, 120); check('a tiny wobble stays put', (await at()).i === 0, await at());
}
await p.waitForTimeout(800); await to(0); await p.evaluate(() => { const r = document.querySelector('.hm-mix'); r.scrollTo({ left: r.children[2].offsetLeft - r.children[0].offsetLeft, behavior: 'instant' }); }); await p.waitForTimeout(300); const title = () => p.evaluate(() => { const r = document.querySelector('.hm-mix'), L = r.getBoundingClientRect().left; return [...r.children].sort((a, b) => Math.abs(a.getBoundingClientRect().left - L - 20) - Math.abs(b.getBoundingClientRect().left - L - 20))[0].className; }); const was = await title();
for (const ev of ['hb:quiz', 'hb:sprint']) { await p.evaluate((e) => document.dispatchEvent(new CustomEvent(e)), ev); await p.waitForTimeout(300); }
const now = await title(); check('Home redrawing itself keeps the card you were on', was === now && (await at()).left > 0, [was, now]);
// a redraw while the finger is on the row waits for it
const mid = await p.evaluate(async () => { const r = document.querySelector('.hm-mix'), ev = (t) => { const e = new Event(t, { bubbles: true }); Object.defineProperty(e, 'touches', { value: t === 'touchend' ? [] : [{ clientX: 200, clientY: 300 }] }); r.dispatchEvent(e); }; ev('touchstart'); document.dispatchEvent(new CustomEvent('hb:quiz')); await new Promise((o) => setTimeout(o, 600)); const kept = r.isConnected; ev('touchend'); await new Promise((o) => setTimeout(o, 1700)); return { kept, drawnAfter: !r.isConnected }; });
check('a redraw never happens under the finger, and still happens after', mid.kept && mid.drawnAfter, mid);
console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);

// Browser test for Home's Today's mix row (home.js; owner, 2026-12-29: "unable to slide from one to another easily"). Real touch
// input through Chromium's DevTools (Android) and touch events in WebKit (iPhone), against the local site; nothing live.
//   node mix.mjs [chromium|webkit]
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
const at = () => p.evaluate(() => { const r = document.querySelector('.hm-mix'), k = [...r.children]; let i = 0, d = 1e9; k.forEach((c, j) => { const v = Math.abs(Math.min(c.offsetLeft - k[0].offsetLeft, r.scrollWidth - r.clientWidth) - r.scrollLeft); if (v < d) { d = v; i = j; } }); return { i, n: k.length, off: Math.round(d), left: Math.round(r.scrollLeft), top: Math.round(document.querySelector('.hm-scroll').scrollTop), rTop: r.scrollTop, vert: r.scrollHeight - r.clientHeight }; });
const to = async (left) => { await p.evaluate((l) => { const r = document.querySelector('.hm-mix'); r.scrollTo({ left: l, behavior: 'instant' }); r.scrollIntoView({ block: 'center' }); }, left); await p.waitForTimeout(400); };
await to(0); console.log(await at());
const cdp = eng === 'chromium' ? await x.newCDPSession(p) : null;
if (cdp) {
  const c = cdp;
  const swipe = async (dx, dy, ms) => { const bx = await p.evaluate(() => { const r = document.querySelector('.hm-mix').getBoundingClientRect(); return { y: r.top + r.height / 2 }; }); const x0 = dx < 0 ? 330 : 70, n = Math.max(3, Math.round(ms / 16)); const t = (type, i) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x0 + dx * i / n, y: bx.y + dy * i / n }] }); await t('touchStart', 0); for (let i = 1; i <= n; i++) { await t('touchMove', i); await p.waitForTimeout(14); } await t('touchEnd'); await p.waitForTimeout(900); };
  for (const [name, dx, dy, ms] of [['short quick flick', -60, 0, 80], ['short slow swipe', -70, 0, 350], ['a quarter of the card, slow', -90, 0, 500], ['slanted down', -90, 45, 250], ['slanted up', -90, -55, 250], ['long swipe', -220, 0, 300]]) { await to(0); const a = await at(); await swipe(dx, dy, ms); const z = await at(); check(`${name}: moves to the next card, exactly one`, z.i === 1 && z.off <= 2, z); check(`${name}: the page stays`, Math.abs(z.top - a.top) < 12, [a.top, z.top]); }
  await to(0); for (let i = 1; i <= 3; i++) { await swipe(-80, 10, 250); const z = await at(); check(`swipe ${i} of 3 in a row`, z.i === i, z); }
  await swipe(80, 0, 250); check('back one', (await at()).i === 2, await at());
  await to(0); await p.evaluate(() => { document.querySelector('.hm-scroll').scrollTop -= 0; }); let a = await at(); await swipe(-10, -140, 250); let z = await at(); check('an up-and-down swipe on the cards scrolls the page', Math.abs(z.top - a.top) > 60 && z.i === 0, [a, z]);
  await to(0); await swipe(-80, 0, 250); check('a swipe right after scrolling the page works', (await at()).i === 1, await at());
}
// every pair of cards, with and without the gift card, however soon the next swipe comes; the last card and the first hold
const quick = async (dx, gap) => {
  const y = await p.evaluate(() => { const r = document.querySelector('.hm-mix').getBoundingClientRect(); return r.top + r.height / 2; }), X = dx < 0 ? 320 : 80, N = 6;
  if (cdp) { const c = cdp; const t = (type, i) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X + dx * i / N, y: y + i }] }); await t('touchStart', 0); for (let i = 1; i <= N; i++) { await t('touchMove', i); await p.waitForTimeout(12); } await t('touchEnd'); }
  else await p.evaluate(async ([X, y, dx, N]) => { const el = document.elementFromPoint(X, y); const ev = (t, i) => { const e = new Event(t, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: t === 'touchend' ? [] : [{ clientX: X + dx * i / N, clientY: y + i }] }); el.dispatchEvent(e); }; ev('touchstart', 0); for (let i = 1; i <= N; i++) { ev('touchmove', i); await new Promise((o) => setTimeout(o, 12)); } ev('touchend', N); }, [X, y, dx, N]);
  await p.waitForTimeout(gap);
};
for (const gift of [true, false]) {
  if (!gift) { await p.evaluate(() => { localStorage.setItem('hb-gift-card-done', '1'); window.HBHome.redraw(); }); await p.waitForTimeout(900); }
  for (const gap of [900, 300, 120, 30]) {
    await to(0); await p.waitForTimeout(300); const n = (await at()).n, seen = [];
    for (let i = 1; i < n; i++) { await quick(-70, gap); if (gap === 900) seen.push((await at()).i); }
    await p.waitForTimeout(500); const z = await at();
    check(`${gift ? 'gift card first' : 'no gift card'}, ${gap} ms between swipes: ${n - 1} swipes reach card ${n}`, z.i === n - 1 && (gap !== 900 || seen.every((v, i) => v === i + 1)), { z, seen });
    if (gap === 120) { await quick(-70, 500); check('the last card holds', (await at()).i === n - 1); for (let i = 1; i < n; i++) await quick(70, gap); await p.waitForTimeout(500); check('and back to the first', (await at()).left === 0, await at()); }
  }
}
check('no card opened by swiping', await p.evaluate(() => document.documentElement.classList.contains('hb-home-open') && !document.querySelector('.sv, .md')) );
await p.waitForTimeout(800); await to(0); await p.evaluate(() => { const r = document.querySelector('.hm-mix'); r.scrollTo({ left: r.children[2].offsetLeft - r.children[0].offsetLeft, behavior: 'instant' }); }); await p.waitForTimeout(300); const title = () => p.evaluate(() => { const r = document.querySelector('.hm-mix'), L = r.getBoundingClientRect().left; return [...r.children].sort((a, b) => Math.abs(a.getBoundingClientRect().left - L - 20) - Math.abs(b.getBoundingClientRect().left - L - 20))[0].className; }); const was = await title();
for (const ev of ['hb:quiz', 'hb:sprint']) { await p.evaluate((e) => document.dispatchEvent(new CustomEvent(e)), ev); await p.waitForTimeout(300); }
const now = await title(); check('Home redrawing itself keeps the card you were on', was === now && (await at()).left > 0, [was, now]);
// a redraw while the finger is on the row waits for it
const mid = await p.evaluate(async () => { const r = document.querySelector('.hm-mix'), ev = (t) => { const e = new Event(t, { bubbles: true }); Object.defineProperty(e, 'touches', { value: t === 'touchend' ? [] : [{ clientX: 200, clientY: 300 }] }); r.dispatchEvent(e); }; ev('touchstart'); document.dispatchEvent(new CustomEvent('hb:quiz')); await new Promise((o) => setTimeout(o, 600)); const kept = r.isConnected; ev('touchend'); await new Promise((o) => setTimeout(o, 1700)); return { kept, drawnAfter: !r.isConnected }; });
check('a redraw never happens under the finger, and still happens after', mid.kept && mid.drawnAfter, mid);
// last: a 10 px wobble is a tap to the browser and opens the card, as it should; the row itself stays put
if (cdp) { await to(0); const t = (type, dx) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 200 + dx, y: 400 }] }); await t('touchStart', 0); await t('touchMove', -10); await t('touchEnd'); await p.waitForTimeout(600); check('a tiny wobble stays put', (await at()).left === 0, await at()); }
console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);

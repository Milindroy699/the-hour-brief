// Browser test for opening the app on a slow phone or network (index.html's loader, owner 2027-01-01: "it temporarily loaded an old
// view"): the loader stays until Home is up; the list underneath never shows.
//   node boot.mjs [webkit|chromium] [DIR for pictures]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os';
const { webkit, chromium, devices } = createRequire(new URL('../video/editorial/', import.meta.url).pathname)('playwright'); const { start } = await import('./static.mjs');
const eng = process.argv[2] || 'webkit', port = 8885, S = process.argv[3] || fs.mkdtempSync(os.tmpdir() + '/hb-boot-');
await start({ port, audioDir: fs.mkdtempSync(os.tmpdir() + '/na-') }); const b = await (eng === 'webkit' ? webkit : chromium).launch();
let ok = 0, bad = 0; const check = (n, c, d = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(d))); };
const HB = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8'), OLD = HB.replace(/\n\s*\/\/ boot:start[\s\S]*?\/\/ boot:end[^\n]*/, "\n    setTimeout(function () { h.classList.remove('hb-boot'); }, 2500);");
async function open({ delay, html = HB, shot }) {
  const x = await b.newContext({ ...devices[eng === 'webkit' ? 'iPhone 14 Pro' : 'Pixel 7'] }), p = await x.newPage();
  await x.route(/\/api\/|clarity|_vercel|r2\.dev/, (r) => r.fulfill({ status: 200, body: '{}', contentType: 'application/json' }));
  await x.route(/\/home\.js/, async (r) => { if (delay === 'broken') return r.abort(); if (delay === 'never') return; await new Promise((k) => setTimeout(k, delay)); r.continue().catch(() => {}); });
  await x.route(`http://127.0.0.1:${port}/`, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await x.addInitScript(() => { window.HB_NO_SW = true; localStorage.setItem('hb-onb-v1', 'done:2026-12-01'); localStorage.setItem('hb-sv-learnt-v1', '2');
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} };
    // seen: every 50 ms, is the list showing (no loader, no Home)
    window.__list = 0; const t = setInterval(() => { const c = document.documentElement.classList; if (document.body && !c.contains('hb-boot') && !c.contains('hb-home-open')) window.__list += 50; if (c.contains('hb-home-open') && !c.contains('hb-boot')) { window.__home = Math.round(performance.now()); clearInterval(t); } }, 50); });
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'commit' }); if (shot) { await p.waitForTimeout(3300); await p.screenshot({ path: `${S}/${eng}-boot-${shot}.png` }); }
  await p.waitForFunction(() => window.__home || performance.now() > 11000, null, { timeout: 20000 }); const r = await p.evaluate(() => ({ list: window.__list, home: window.__home || 0 })); await x.close(); return r;
}
const [now, quick, never, broken, before] = await Promise.all([open({ delay: 4500, shot: 'now' }), open({ delay: 0 }), open({ delay: 'never' }), open({ delay: 'broken' }), open({ delay: 4500, html: OLD, shot: 'before' })]);
console.log('with the old limit, the list showed for', before.list, 'ms');
check('the old limit did show the list (so this test can see it)', before.list > 500, before);
check('slow: the loader stays until Home is up, the list never shows', now.list === 0 && now.home > 0, now);
check('quick: Home comes up as before', quick.list === 0 && quick.home > 0, quick);
check('Home never arrives: the list is still there to read in the end', never.list > 0, never);
check('Home cannot load at all: the list shows without the long wait', broken.list > 5000, broken);
console.log(`${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);

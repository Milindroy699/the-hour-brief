// The Finance story ring (home.js loadFin): beside Explained, opens the film, moves on to the next ring; no film, no ring.
//   node finance.mjs [chromium|webkit]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os';
const { webkit, chromium, devices } = createRequire(new URL('../video/editorial/', import.meta.url).pathname)('playwright'); const { start } = await import('./static.mjs');
const eng = process.argv[2] || 'webkit', port = eng === 'webkit' ? 8885 : 8886; await start({ port, audioDir: fs.mkdtempSync(os.tmpdir() + '/na-') }); const b = await (eng === 'webkit' ? webkit : chromium).launch();
let bad = 0; const check = (n, c, d = '') => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(d))); };
const cors = { 'access-control-allow-origin': '*' }, uses = [];
for (const has of [true, false]) {
  const x = await b.newContext({ ...devices[eng === 'webkit' ? 'iPhone 14 Pro' : 'Pixel 7'] }), p = await x.newPage(); p.on('pageerror', (e) => { if (!/access control/.test(e.message)) check('no script error', false, e.message); });
  await x.route(/\/api\/|clarity|_vercel/, (r) => { uses.push(r.request().postData() || r.request().url()); r.fulfill({ status: 200, body: '{}', contentType: 'application/json' }); });
  await x.route(/r2\.dev\//, (r) => { const u = r.request().url(), d = (/(\d{4}-\d\d-\d\d)\.json/.exec(u) || [])[1];
    if (/finance\/.*\.json/.test(u) && has) return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ date: d, title: 'The scam call', app: 'finance/scam-call-app.mp4', cover: 'finance/scam-call.jpg' }) });
    if (/shorts\/.*\.json/.test(u)) return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ date: d, style: 'explainer', title: 'The day', story: 'x', app: 'shorts/a.mp4', cover: 'shorts/a.jpg', duration: 20 }) });
    if (/\.mp4/.test(u)) return;                          // never answers: the film stays on its cover while we look
    if (/\.jpg/.test(u)) return r.fulfill({ status: 200, headers: cors, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="16"><rect width="9" height="16" fill="#526"/></svg>' });
    return r.fulfill({ status: 404, headers: cors, body: '' }); });
  await x.addInitScript(() => { window.HB_NO_SW = true; localStorage.setItem('hb-onb-v1', 'done:2026-12-01'); localStorage.setItem('hb-sv-learnt-v1', '2'); });
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForSelector('.hm-ring[data-id="explained"]'); await p.waitForTimeout(1200);
  const ids = await p.$$eval('.hm-ring', (e) => e.map((r) => r.dataset.id));
  if (!has) { check('no film, no ring; Explained stays', !ids.includes('finance') && ids.includes('explained'), ids); await x.close(); continue; }
  check('the ring is there once, with Explained untouched', ids.filter((i) => i === 'finance').length === 1 && ids.filter((i) => i === 'explained').length === 1, ids);
  const see = () => p.evaluate(() => { const s = document.querySelector('.sv'); return s && { who: s.querySelector('.sv-who').textContent, cta: s.querySelector('.sv-cta').textContent, src: (s.querySelector('video') || {}).src || '' }; });
  await p.evaluate(() => document.querySelector('.hm-ring[data-id="finance"]').click()); await p.waitForTimeout(700); let s = await see();
  check('it opens the film, named, with its own button', s && s.who === 'Finance Explained' && /finance\/scam-call-app\.mp4$/.test(s.src) && /Next story|brief/.test(s.cta), s);
  await p.click('.sv-cta'); await p.waitForTimeout(1200); s = await see(); check('the button moves on to another story', !s || s.who !== 'Finance Explained', s);
  await p.evaluate(() => { const c = document.querySelector('.sv-x:not(.sv-snd)'); if (c) c.click(); }); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.hm-ring[data-id="explained"]').click()); await p.waitForTimeout(700); s = await see(); check('Explained still opens its own video and story button', s && s.who === 'Explained' && /shorts\/a\.mp4$/.test(s.src) && s.cta === 'Read the story', s);
  // straight from Explained to Finance in one go: the player must load the second film, not replay the first
  await p.evaluate(() => { document.querySelector('.sv-x:not(.sv-snd)').click(); }); await p.waitForTimeout(500);
  await p.evaluate(() => { const row = document.querySelector('.hm-rings'), g = (i) => row.querySelector(`[data-id="${i}"]`); g('explained').after(g('finance')); [...row.children].forEach((r) => r.classList.remove('seen')); g('explained').click(); }); await p.waitForTimeout(700);
  await p.evaluate(() => document.querySelector('.sv-next').click()); await p.waitForTimeout(1200); s = await see(); check('from Explained on to Finance: the second film loads', s && s.who === 'Finance Explained' && /finance\/scam-call-app\.mp4$/.test(s.src), s);
  await x.close();
}
console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);

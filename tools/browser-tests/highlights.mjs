// The highlight stories as films (home.js loadHi): a ring with a film plays it, one without keeps its picture, a film that
// won't play falls back to the picture, and a day without films looks as before.
//   node highlights.mjs [chromium|webkit]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os';
const { webkit, chromium, devices } = createRequire(new URL('../video/editorial/', import.meta.url).pathname)('playwright'); const { start } = await import('./static.mjs');
const eng = process.argv[2] || 'webkit', port = eng === 'webkit' ? 8887 : 8888; await start({ port, audioDir: fs.mkdtempSync(os.tmpdir() + '/na-') }); const b = await (eng === 'webkit' ? webkit : chromium).launch();
let bad = 0; const check = (n, c, d = '') => { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(d))); };
const cors = { 'access-control-allow-origin': '*' }, uses = [];
const FIVE = ['ai-1', 'biz-1', 'mkt-1', 'ai-2'];                       // biz-2 has none
await Promise.all(['yes', 'none', 'broken'].map(async (day) => {
  const x = await b.newContext({ ...devices[eng === 'webkit' ? 'iPhone 14 Pro' : 'Pixel 7'] }), p = await x.newPage(); p.on('pageerror', (e) => { if (!/access control/.test(e.message)) check(day + ': no script error', false, e.message); });
  await x.route(/\/api\/|clarity|_vercel/, (r) => r.fulfill({ status: 200, body: '{}', contentType: 'application/json' }));
  await x.route(/r2\.dev\//, (r) => { const u = r.request().url(), d = (/(\d{4}-\d\d-\d\d)\.json/.exec(u) || [])[1];
    if (/highlights\/.*\.json/.test(u) && day !== 'none') return r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify({ date: d, stories: FIVE.map((id) => ({ id, app: `highlights/${d}/${id}.mp4?v=1`, cover: `highlights/${d}/${id}.jpg?v=1`, dur: 18 })) }) });
    if (/\.mp4/.test(u) && day === 'yes') return;          // never answers: the film stays on its cover while we look
    if (/\.jpg/.test(u)) return r.fulfill({ status: 200, headers: cors, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="16"><rect width="9" height="16" fill="#526"/></svg>' });
    return r.fulfill({ status: 404, headers: cors, body: '' }); });
  await x.addInitScript(() => { window.HB_NO_SW = true; localStorage.setItem('hb-onb-v1', 'done:2026-12-01'); localStorage.setItem('hb-sv-learnt-v1', '2'); });
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForSelector('.hm-ring[data-id="ai-1"]'); await p.waitForTimeout(1500);
  const plays = await p.$$eval('.hm-ring', (e) => e.filter((r) => r.querySelector('.hm-ring-pl')).map((r) => r.dataset.id));
  const see = () => p.evaluate(() => { const s = document.querySelector('.sv'), v = s && s.querySelector('video'); return s && { video: s.querySelector('.sv-is-video') !== null, own: s.querySelector('.sv-is-story') !== null, cta: s.querySelector('.sv-cta').textContent, src: (v && v.getAttribute('src')) || '', head: (s.querySelector('.sv-story-h') || {}).textContent || '' }; });
  const open = async (id) => { await p.evaluate((id) => { const c = document.querySelector('.sv-x:not(.sv-snd)'); if (c) c.click(); return new Promise((ok) => setTimeout(() => { document.querySelector(`.hm-ring[data-id="${id}"]`).click(); ok(); }, 500)); }, id); await p.waitForTimeout(900); return see(); };
  let s = await open('biz-1');
  if (day === 'none') { check('no films: no play marks on the stories, pictures as before', !plays.some((i) => /-\d$/.test(i)) && s && !s.video && s.own, { plays, s }); await x.close(); return; }
  if (day === 'broken') { await p.waitForFunction(() => !document.querySelector('.sv .sv-is-video'), null, { timeout: 15000 }).catch(() => {}); s = await see(); check('a film that will not play: the same story as a picture, not skipped', s && !s.video && s.own && /Tata Sons/.test(s.head), s); await x.close(); return; }
  check('a play mark on each ring with a film, none on the other', FIVE.every((i) => plays.includes(i)) && !plays.includes('biz-2'), plays);
  const off = await p.$$eval('.hm-ring', (e) => e.filter((r) => r.querySelector('.hm-ring-pl')).map((r) => { const o = r.querySelector('.hm-ring-o').getBoundingClientRect(), q = r.querySelector('.hm-ring-pl').getBoundingClientRect(); return [Math.round(o.right - q.right), Math.round(o.bottom - q.bottom)]; }));
  check('each play mark sits on the corner of its own ring', off.length >= 4 && off.every(([x, y]) => Math.abs(x) <= 6 && Math.abs(y) <= 6), off);
  check('the ring plays its own film, with Read the story', s && s.video && /\/biz-1\.mp4/.test(s.src) && s.cta === 'Read the story', s);
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
  await p.click('.sv-next'); await p.waitForTimeout(1200); const n = await see(); check('on to the next story: its own film', n && n.video && /\/mkt-1\.mp4/.test(n.src), n);
  s = await open('biz-2'); check('a story without a film keeps its picture', s && !s.video && s.own, s);
  s = await open('ai-1'); await p.click('.sv-cta'); await p.waitForTimeout(1500); check('Read the story opens that story', await p.evaluate(() => !document.querySelector('.sv:not(.sv-out)') && !!document.querySelector('.dk-track, .deck, [data-story-id="ai-1"]')));
  await x.close();
}));
console.log(bad ? bad + ' failed' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);

// Browser test for Home settling after it opens (home.js settle; owner, 2026-12-31): the greeting and the streak's words fold away
// once, the days stay and open again on a tap; and the gift programme's ring. Local site only, nothing live.
//   node settle.mjs [webkit|chromium] [DIR for pictures]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os';
const { webkit, chromium, devices } = createRequire(new URL('../video/editorial/', import.meta.url).pathname)('playwright'); const { start } = await import('./static.mjs');
const eng = process.argv[2] || 'webkit', port = eng === 'webkit' ? 8881 : 8882, S = process.argv[3] || fs.mkdtempSync(os.tmpdir() + '/hb-settle-');
await start({ port, audioDir: fs.mkdtempSync(os.tmpdir() + '/na-') }); const b = await (eng === 'webkit' ? webkit : chromium).launch();
let ok = 0, bad = 0; const check = (n, c, d = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(d))); }; const errs = [];
const DATE = /data-edition-date="([\d-]+)"/.exec(fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8'))[1], ago = (n) => new Date(Date.parse(DATE + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
async function phone({ at = `${DATE}T08:00:00+05:30`, store = {}, opts = {}, scroll = 0 } = {}) {
  const x = await b.newContext({ ...devices[eng === 'webkit' ? 'iPhone 14 Pro' : 'Pixel 7'], ...opts }), p = await x.newPage(); p.on('pageerror', (e) => { if (!/access control/.test(e.message)) errs.push(e.message); });
  await x.route(/\/api\/|clarity|_vercel/, (r) => r.fulfill({ status: 200, body: '{}', contentType: 'application/json' })); await x.route(/social\/ig\/|shorts\/|finance\/|highlights\//, (r) => r.fulfill({ status: 404, body: '' }));
  await x.addInitScript(([t, st, scr]) => {
    // the page notes for itself how it opened and how it slid, so a slow computer can't miss it
    window.__slid = 0; document.addEventListener('transitionrun', (e) => { if (e.propertyName === 'height' && e.target.classList && e.target.classList.contains('hm-hello-fold')) window.__slid = 1; }, true); const T = window.__tops = []; let done = false; (function f() { const h = document.querySelector('.hm-hello-fold'), r = document.querySelector('.hm-rings'), q = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : -1; };
      if (h && r && !document.documentElement.classList.contains('hb-boot')) { if (!window.__open && !h.classList.contains('shut')) window.__open = { hello: q('.hm-hello-fold'), head: q('.hm-read .hm-fold'), week: q('.hm-read-week'), top: Math.round(r.getBoundingClientRect().top), at: performance.now() }; if (scr && !done) { done = true; document.querySelector('.hm-scroll').scrollTop = scr; }
        if (h.classList.contains('moving')) { if (!window.__moved) window.__moved = performance.now(); const v = Math.round(r.getBoundingClientRect().top); if (T[T.length - 1] !== v) T.push(v); } } requestAnimationFrame(f); })();
    const off = Date.parse(t) - Date.now(), D = Date; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } };
    window.HB_NO_SW = true; const s = { 'hb-sv-learnt-v1': '2', 'hb-md-swiped': '1', 'hb-onb-v1': 'done:2026-12-01', ...st }; for (const k in s) if (localStorage.getItem(k) == null) localStorage.setItem(k, s[k]);
  }, [at, store, scroll]);
  await p.goto(`http://127.0.0.1:${port}/`, { waitUntil: "commit" }); await p.waitForSelector('.hm-ring', { timeout: 15000 }); return { x, p };
}
const at = (p) => p.evaluate(() => { const h = (q) => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().height) : -1; }; const w = document.querySelector('.hm-read-week'); return { hello: h('.hm-hello-fold'), head: h('.hm-read .hm-fold'), week: h('.hm-read-week'), exp: w && w.getAttribute('aria-expanded'), top: Math.round(document.querySelector('.hm-rings').getBoundingClientRect().top), rings: [...document.querySelectorAll('.hm-ring')].map((r) => r.dataset.id + (r.classList.contains('seen') ? '*' : '')) }; });
const folded = (p) => p.waitForFunction(() => { const e = document.querySelector('.hm-hello-fold'); return e && e.classList.contains('shut') && !e.classList.contains('moving'); }, null, { timeout: 15000 });
const jobs = [
  async () => {   // a normal morning
    const { p, x } = await phone({ store: { 'hb-read-v1': JSON.stringify({ d: [ago(2), ago(1), DATE], best: 3 }), 'hb-name-v1': '"Milind"' } });
    await folded(p); const { o, seen, dwell } = await p.evaluate(() => ({ o: window.__open, seen: window.__tops, dwell: window.__moved - window.__open.at })); let up = true, s; for (let i = 1; i < seen.length; i++) if (seen[i] > seen[i - 1] + 1) up = false;
    check('opens in full: greeting, streak words and days', o && o.hello > 30 && o.head > 40 && o.week > 30, o); check('and stays long enough to read', dwell > 2500, dwell);
    const slid = await p.evaluate(() => window.__slid); check('it slides, not jumps', (seen.length >= 3 || slid) && up, { seen, slid });   // a slow computer draws few frames of it: then the browser's own word that a slide ran
    const f = await at(p); check('then only the days stay', f.hello === 0 && f.head === 0 && f.week === o.week && f.exp === 'false' && f.top < o.top - 30, f); await p.screenshot({ path: `${S}/${eng}-2-folded.png` });
    check('nothing sticks out sideways', await p.evaluate(() => document.querySelector('.hm-scroll').scrollWidth <= innerWidth)); check('the seven days are even', await p.evaluate(() => { const c = [...document.querySelectorAll('.hm-read-d')].map((e) => e.getBoundingClientRect().left), g = c.slice(1).map((v, i) => v - c[i]); return Math.max(...g) - Math.min(...g) < 1.5; }));
    await p.evaluate(() => window.HBHome.redraw()); await p.waitForTimeout(200); s = await at(p); check('a redraw keeps it folded', s.hello === 0 && s.head === 0, s);
    await p.tap('.hm-read-week'); await p.waitForTimeout(800); s = await at(p); check('a tap on the days opens the words and Share', s.head > 40 && s.exp === 'true' && await p.isVisible('.hm-read-sh'), s); await p.screenshot({ path: `${S}/${eng}-3-expanded.png` });
    await p.evaluate(() => window.HBHome.redraw()); await p.waitForTimeout(200); s = await at(p); check('a redraw keeps it open', s.head > 40 && s.hello === 0, s);
    await p.evaluate(() => { window.__sh = 0; window.HBShareStreak = () => { window.__sh++; }; }); await p.tap('.hm-read-sh'); check('Share shares, and does not fold', await p.evaluate(() => window.__sh === 1) && (await at(p)).head > 40);
    await p.tap('.hm-read-week'); await p.waitForTimeout(800); s = await at(p); check('a second tap folds it', s.head === 0 && s.exp === 'false', s); await x.close();
  },
  async () => {   // scrolled: leave the page alone until back at the top
    const { p, x } = await phone({ store: { 'hb-read-v1': JSON.stringify({ d: [ago(1)], best: 1 }) }, scroll: 200 }); await p.waitForTimeout(6000);
    let s = await at(p); check('scrolled down: nothing moves', s.hello > 30, s); await p.evaluate(() => { document.querySelector('.hm-scroll').scrollTop = 0; }); await folded(p); s = await at(p); check('back at the top: it folds', s.head === 0, s);
    await p.tap('.hm-read-week'); await p.waitForTimeout(700); await p.tap('.hm-read-go'); await p.waitForTimeout(700); check('Read opens the Brief', !(await p.evaluate(() => window.HBHome.isOpen()))); await x.close();
  },
  async () => {   // the gift ring, today and tomorrow
    const { p, x } = await phone(); await p.waitForSelector('.hm-ring-gift'); await folded(p); let s = await at(p); check('the gift is the first story in the morning', s.rings[0] === 'gift', s.rings);
    await p.evaluate(() => document.querySelector('.hm-ring-gift').click()); await p.waitForTimeout(900); await p.screenshot({ path: `${S}/${eng}-4-gift.png` }); check('it opens as a story with a button', await p.evaluate(() => /Wrap a gift/.test(document.querySelector('.sv .sv-cta').textContent)));
    await p.evaluate(() => document.querySelector('.sv .sv-cta').click()); await p.waitForTimeout(700); check('the button opens the gift sheet', !!(await p.$('.gf-sheet'))); await p.evaluate(() => document.querySelector('.gf-sheet .rd-close').click());
    await p.evaluate(() => window.HBHome.redraw()); await p.waitForTimeout(200); s = await at(p); check('seen: it stays, among the seen ones', s.rings.includes('gift*') && s.rings[0] !== 'gift*', s.rings);
    await p.evaluate(() => { const e = document.querySelector('[data-edition-date]'); e.setAttribute('data-edition-date', '2027-01-02'); window.HBHome.redraw(); }); await p.waitForTimeout(200); s = await at(p); check('the next edition brings it to the front again', s.rings[0] === 'gift', s.rings); await x.close();
  },
  async () => {   // the programme is over; and a phone that asks for less motion; Night
    const { p, x } = await phone({ at: '2027-01-07T08:00:00+05:30', store: { 'hb-skin-v1': 'midnight', 'hb-read-v1': JSON.stringify({ d: [ago(1), DATE], best: 2 }) }, opts: { reducedMotion: 'reduce' } }); await folded(p); await p.waitForTimeout(500); const s = await at(p); check('after 6 January the ring is gone', !s.rings.some((r) => /gift/.test(r)), s.rings); check('less motion: it folds without sliding', s.hello === 0 && s.head === 0, s); await p.screenshot({ path: `${S}/${eng}-5-night.png` }); await x.close();
  },
];
const run = (j) => j().catch((e) => check('ran to the end', false, e.message.slice(0, 300)));
if (eng === 'webkit') for (const j of jobs) await run(j);      // Safari's engine stops animation in a page that is not in front
else await Promise.all(jobs.map(run));
check('no page errors', !errs.length, errs); console.log(`${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);

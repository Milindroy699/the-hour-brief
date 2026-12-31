// Browser test for the films in the What's new story (home.js tipsList/tipsRing, owner 2027-01-01): each new thing is painted as a film
// with its own button; when the film can't be fetched the same slide appears in words; the buttons go where they say.
//   node whatsnew.mjs [webkit|chromium] [DIR for pictures]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os';
const { webkit, chromium, devices } = createRequire(new URL('../video/editorial/', import.meta.url).pathname)('playwright'); const { start } = await import('./static.mjs');
const eng = process.argv[2] || 'webkit', port = 8887, S = process.argv[3] || fs.mkdtempSync(os.tmpdir() + '/hb-wn-');
await start({ port, audioDir: fs.mkdtempSync(os.tmpdir() + '/na-') }); const b = await (eng === 'webkit' ? webkit : chromium).launch();
let ok = 0, bad = 0; const check = (n, c, d = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(d))); }; const errs = [];
const PIC = fs.readFileSync(new URL('../../brand/tips/ai.jpg', import.meta.url));
async function open(films) {      // films: 'wait' (they never arrive, so the slide stays painted as a film) or 'gone' (404)
  const x = await b.newContext({ ...devices[eng === 'webkit' ? 'iPhone 14 Pro' : 'Pixel 7'] }), p = await x.newPage(); p.on('pageerror', (e) => { if (!/access control/.test(e.message)) errs.push(e.message); });
  await x.route(/\/api\/|clarity|_vercel/, (r) => r.fulfill({ status: 200, body: '{}', contentType: 'application/json' })); await x.route(/social\/ig\/|shorts\/|highlights\/|finance\//, (r) => r.fulfill({ status: 404, body: '' }));
  await x.route(/whatsnew\/.*\.jpg/, (r) => r.fulfill({ status: 200, body: PIC, contentType: 'image/jpeg' })); await x.route(/whatsnew\/.*\.mp4/, (r) => (films === 'gone' ? r.fulfill({ status: 404, body: '' }) : undefined));
  await x.addInitScript(() => { window.HB_NO_SW = true; localStorage.setItem('hb-sv-learnt-v1', '2'); localStorage.setItem('hb-md-swiped', '1'); localStorage.setItem('hb-onb-v1', 'done:2026-12-01'); });
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForSelector('.hm-ring[data-id=tips]', { timeout: 20000 }); await p.waitForTimeout(2500); await p.evaluate(() => document.querySelector('.hm-ring[data-id=tips]').click()); await p.waitForTimeout(500);
  return { x, p, st: () => p.evaluate(() => { const v = document.querySelector('.sv:not(.sv-out)'); if (!v) return null; const f = v.querySelector('.sv-face:not([aria-hidden])'), m = f.querySelector('video'), t = f.querySelector('.sv-text'), r = f.querySelector('.sv-cta').getBoundingClientRect(); return { film: f.classList.contains('sv-is-video'), src: ((m && m.getAttribute('src')) || '').split('/').slice(-2).join('/'), shown: !!m && getComputedStyle(m).display !== 'none', words: getComputedStyle(t).display !== 'none' && t.textContent, cta: f.querySelector('.sv-cta').textContent, inView: r.bottom <= innerHeight && r.width > 100, bars: f.querySelectorAll('.sv-bar').length }; }) };
}
const A = await open('wait');
const seen = []; for (let i = 0; i < 5; i++) { const s = await A.st(); seen.push(s); if (!i) await A.p.screenshot({ path: `${S}/${eng}-whatsnew-film.png` }); await A.p.click('.sv .sv-next'); await A.p.waitForTimeout(250); }
console.log(seen.map((s) => s && s.src + ' [' + s.cta + ']').join('\n'));
check('the five new things come first, each as its film', seen.map((s) => s && s.src).join() === ['films', 'talk', 'ai', 'explained', 'word'].map((k) => `2027-01/${k}.mp4`).join(), seen);
check('a film fills the slide, its button is on screen', seen.every((s) => s && s.film && s.shown && s.inView), seen);
let s = await A.st(); check('then the tips, in words', s && !s.film && !!s.words && s.words.length > 20, s);
const G = await open('gone');      // opened only now: a slide in words moves on by itself after a few seconds
s = await G.st(); check('a film that is not there: the same thing in words', s && !s.film && /short films/.test(s.words) && s.cta === seen[0].cta, s); await G.p.screenshot({ path: `${S}/${eng}-whatsnew-words.png` });
await G.p.evaluate(() => { window.__who = []; new MutationObserver(() => { const w = document.querySelector('.sv:not(.sv-out) .sv-who'), t = w ? w.textContent : '(none)'; if (window.__who[window.__who.length - 1] !== t) window.__who.push(t); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); });
await G.p.click('.sv .sv-cta'); const opened = await G.p.waitForFunction(() => { const w = document.querySelector('.sv:not(.sv-out) .sv-who'); return w && w.textContent !== 'What’s new' && w.textContent; }, null, { timeout: 8000 }).then((h) => h.jsonValue()).catch(() => ''); check('"Watch today’s stories" opens a story ring', !!opened, await G.p.evaluate(() => ({ seen: window.__who, home: HBHome.isOpen(), rings: [...document.querySelectorAll('.hm-ring')].map((r) => r.dataset.id).join(), html: document.documentElement.className })));
await A.x.close(); const B2 = await open('gone'); await B2.p.click('.sv .sv-next'); await B2.p.waitForTimeout(400); s = await B2.st(); await B2.p.click('.sv .sv-cta'); await B2.p.waitForTimeout(1800); check('"Listen to the conversation" opens the player', /conversation/.test(s.cta) && await B2.p.evaluate(() => !!(window.HBListen && window.HBListen.hubOpen())), s);
check('no errors on the page', !errs.length, errs); console.log(`${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);

// Browser test for the daily games (games.js, 2026-12-23): The Hour Word and Headline Shuffle under the quiz on the
// Challenge screen, played to the end, the share texts, saved results, the ?g= deep link, and the Night theme.
// Runs against a local copy of the site (static.mjs); nothing live.   node games.mjs [screenshotDir]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch } from './cdp.mjs';
import { start } from './static.mjs';

const OUT = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'hb-games-shots-'));
fs.mkdirSync(OUT, { recursive: true });
await start({ port: 8799, audioDir: fs.mkdtempSync(path.join(os.tmpdir(), 'hb-noaudio-')) });
const B = 'http://127.0.0.1:8799';
let pass = 0, fail = 0;
const check = (n, ok, x = '') => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  -> ' + x)); };
const c = await launch(9389, { home: true });
await c.send('Network.enable');
await c.send('Network.setBlockedURLs', { urls: ['*clarity.ms*', '*/_vercel/insights*', '*/api/track*'] });
const HTML = fs.readFileSync(path.resolve(import.meta.dirname, '../../index.html'), 'utf8');
const DATE = (HTML.match(/data-edition-date="(\d{4}-\d{2}-\d{2})"/) || [])[1];
const J = async (e) => JSON.parse(await c.ev(`JSON.stringify(${e})`));
const BASE = `(() => { window.__shared = []; navigator.share = (p) => { window.__shared.push(p); return Promise.resolve(); };
  const f = window.fetch; window.fetch = (u, o) => { u = String(u); if (u.indexOf('/api/') >= 0 || u.indexOf('/social/') >= 0) return Promise.resolve(new Response('{}', { status: 200 })); return f(u, o); }; })();`;
let ids = [];
async function open(p = '/?quiz=1', store = {}, wait = 3200) {
  for (const id of ids) await c.unpreload(id);
  ids = [await c.preload(BASE)];
  await c.viewport(390, 844, true, false);
  await c.goto(B + '/about.html', 300);
  await c.ev(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem('hb-onb-v1', '1'); localStorage.setItem('hb-swipe-hint-v1', '1');
    ${Object.entries(store).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join(' ')} 'ok'`);
  await c.goto(B + p, wait);
}

await open();
let t = await J(`({ sec: !!document.getElementById('hb-games'), cards: [...document.querySelectorAll('.hbg-card')].map((b) => b.textContent), inQuiz: !!document.querySelector('#quiz #hb-games') })`);
check('two game cards under the quiz', t.sec && t.inQuiz && t.cards.length === 2 && /The Hour Word/.test(t.cards[0]) && /Headline Shuffle/.test(t.cards[1]), JSON.stringify(t));
await c.ev(`document.getElementById('qz-tab-games').click()`); await c.sleep(300);
t = await J(`({ inPane: !!document.querySelector('#qz-pane-games #hb-games'), shown: !document.getElementById('qz-pane-games').hidden, leagues: document.querySelector('.qz-leagues').hidden })`);
check('the Games tab holds the games; leagues hidden for a reader in none', t.inPane && t.shown && t.leagues, JSON.stringify(t));
await c.shot(`${OUT}/01-cards.png`);

// The Hour Word: two wrong guesses, then the answer
await c.ev(`document.querySelectorAll('.hbg-card')[0].click()`); await c.sleep(400);
const typeWord = async (w) => { for (const ch of w) { await c.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '${ch}' }))`); } await c.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))`); await c.sleep(900); };
await typeWord('abc');
check('a short guess shakes and is not counted', (await J(`document.querySelectorAll('.hbg-grid .hbg-cell.s0, .hbg-grid .hbg-cell.s1, .hbg-grid .hbg-cell.s2').length`)) === 0);
for (let k = 0; k < 3; k++) await c.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }))`);
t = await J(`(document.querySelector('.hbg-legend') || {}).textContent || ''`);
check('the colour key says what violet, yellow and grey mean', /Right spot/.test(t) && /In word, wrong spot/.test(t) && /Not in word/.test(t), t);
await typeWord('QUIRK');
t = await J(`document.querySelector('.hbg-word .hbg-sub').textContent`);
check('after a guess the line reads it back in plain words', /right spot|another spot|aren’t in it|None of these letters/.test(t), t);
await typeWord('FJORD'); await typeWord('NYMPH');
t = await J(`({ hint: (document.querySelector('.hbg-hint') || {}).textContent || '', hidden: document.querySelector('.hbg-hint').hidden })`);
check('after three misses a hint appears', !t.hidden && /Hint/.test(t.hint), JSON.stringify(t));
await c.shot(`${OUT}/02-word-mid.png`);
const answer = await c.ev(`HBGames._test.word`);
check('the day has a five-letter word', /^[A-Z]{5}$/.test(answer), answer);
await typeWord(answer);
t = await J(`({ end: !document.querySelector('.hbg-end').hidden, big: (document.querySelector('.hbg-verdict') || {}).textContent, kb: document.querySelector('.hbg-kb').hidden, saved: JSON.parse(localStorage.getItem('hb-games-v1')).word })`);
check('solving shows the end, hides the keyboard, saves the result', t.end && t.kb && /!|\./.test(t.big) && Object.values(t.saved)[0].won === true && Object.values(t.saved)[0].g.length === 4, JSON.stringify(t));
await c.shot(`${OUT}/03-word-done.png`);
await c.ev(`document.querySelector('.hbg-share').click()`); await c.sleep(300);
t = await J(`window.__shared[0]`);
check('the share text: title, 4/6, four rows of squares, no answer, www link', /^The Hour Word · .* · 4\/6/.test(t.text) && t.text.split('\n').filter((l) => /^[⬜🟨🟪]+$/u.test(l)).length === 4 && t.text.indexOf(answer) < 0 && /^https:\/\/www\.thehourbrief\.com\/\?quiz=1&g=word/.test(t.url), JSON.stringify(t));
await c.ev(`document.querySelector('.hbg-x').click()`); await c.sleep(400);
t = await J(`document.querySelectorAll('.hbg-card')[0].textContent`);
check('the card now shows the result and Share', /Solved in 4\/6/.test(t) && /Share/.test(t), t);

// Headline Shuffle: one slip, then the right order
await c.ev(`document.querySelectorAll('.hbg-card')[1].click()`); await c.sleep(400);
await c.shot(`${OUT}/04-shuffle-start.png`);
const n = await c.ev(`document.querySelectorAll('.hbg-chip').length`);
await c.ev(`[...document.querySelectorAll('.hbg-chip')].find((b) => b.dataset.i !== '0' && b.textContent !== [...document.querySelectorAll('.hbg-chip')].find((x) => x.dataset.i === '0').textContent).click()`); await c.sleep(100);
for (let i = 0; i < n; i++) { await c.ev(`[...document.querySelectorAll('.hbg-chip')].find((b) => b.dataset.i === '${i}').click()`); await c.sleep(120); }
t = await J(`({ end: !document.querySelector('.hbg-end').hidden, meta: [...document.querySelectorAll('.hbg-chip2')].map((x) => x.textContent), line: document.querySelector('.hbg-line').textContent, saved: Object.values(JSON.parse(localStorage.getItem('hb-games-v1')).shuffle)[0] })`);
check('the headline rebuilt in order, one slip counted', t.end && t.saved.done && t.saved.slips === 1 && /1 slip/.test(t.meta[0]), JSON.stringify(t));
await c.shot(`${OUT}/05-shuffle-done.png`);
await c.ev(`document.querySelector('.hbg-share').click()`); await c.sleep(300);
t = await J(`window.__shared[1]`);
check('shuffle share: time, 1 slip, squares, g=shuffle link', /^Headline Shuffle · /.test(t.text) && /1 slip/.test(t.text) && /🟥/u.test(t.text) && /g=shuffle/.test(t.url), JSON.stringify(t));

// the deep link opens the game, and the games work on Night
await open('/?quiz=1&g=word', { 'hb-skin-v1': 'midnight' }, 4200);
t = await J(`({ ov: !!document.querySelector('.hbg-ov.hbg-word'), skin: document.documentElement.dataset.skin })`);
check('?g=word opens The Hour Word', t.ov, JSON.stringify(t));
await c.shot(`${OUT}/06-word-night.png`);
await c.ev(`history.back()`); await c.sleep(400);
check('the back gesture closes the game', !(await c.ev(`!!document.querySelector('.hbg-ov')`)));
// each game has its own link (the Telegram pack sends one post per game)
await open('/?quiz=1&g=shuffle', {}, 4200);
check('?g=shuffle opens Headline Shuffle', await c.ev(`!!document.querySelector('.hbg-ov.hbg-shuf')`));

// Home: the games card under the Challenge opens the Games tab
await open('/', {}, 3600);
t = await J(`(document.querySelector('.hm-games') || {}).textContent || ''`);
check('Home shows the games card', /Two quick games/.test(t), t);
await c.ev(`(() => { const g = document.querySelector(".hm-games"); g.parentNode.scrollLeft = g.offsetLeft - 20; g.scrollIntoView({ block: "center" }); document.querySelectorAll(".hb-thnudge").forEach((x) => x.remove()); })()`); await c.sleep(400);
await c.shot(`${OUT}/07-home.png`);
await c.ev(`document.querySelector('.hm-games').click()`); await c.sleep(900);
check('tapping it opens Challenge on Games', (await c.ev(`(document.querySelector('.qz-seg-btn.on') || {}).textContent`)) === 'Games');

// the reading streak on Home: two days read before today, today not yet; opening the Brief counts today
const dd = (n) => new Date(Date.parse(DATE + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
await open('/', { 'hb-read-v1': JSON.stringify({ d: [dd(2), dd(1)], best: 2 }) }, 3600);
t = await J(`({ t: (document.querySelector('.hm-read') || {}).textContent || '', on: document.querySelectorAll('.hm-read-d.on').length })`);
check('Home shows a 2-day reading streak, two days ticked, asks to read today', /2-day reading streak/.test(t.t) && /keep it going/.test(t.t) && t.on === 2, JSON.stringify(t));
await c.ev(`document.querySelectorAll('.hb-thnudge').forEach((x) => x.remove()); document.querySelector('.hm-read').scrollIntoView({ block: 'center' })`); await c.sleep(200);
await c.shot(`${OUT}/08-read-streak.png`);
await c.ev(`document.querySelector('.hm-read').click()`); await c.sleep(900);
t = await J(`({ st: JSON.parse(localStorage.getItem('hb-read-v1')), r: HBRead.streak() })`);
check('opening the Brief counts today: a 3-day streak, best 3', t.r.n === 3 && t.r.today && t.st.best === 3, JSON.stringify(t));

// archive pages don't get the games
const arch = fs.readdirSync(path.resolve(import.meta.dirname, '../../archive')).filter((f) => /^\d{4}-\d{2}-\d{2}\.html$/.test(f)).sort().pop();
await open('/archive/' + arch);
check('no games on a past edition', !(await c.ev(`!!document.getElementById('hb-games')`)));

console.log(`\n${pass} passed, ${fail} failed · screenshots in ${OUT}`);
await c.close();
process.exit(fail ? 1 : 0);

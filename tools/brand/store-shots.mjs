// Store screenshots, framed: a caption on the brand background above the real app UI (headless Chrome, the app look,
// the latest edition in the repo, light mode except the last). Replaces screenshots.mjs's bare shots (2026-11-21).
//   node tools/brand/store-shots.mjs [--raw-only] [--only 6.3in] [--xmas] [--shot 05-sprint]
//   --shot: redo one picture in every set and leave the others as they are
//   --xmas: Google Play only, a Christmas set (the gift card, floating gift and the gift tree showing; night frames)
//           -> mobile/play-store/screenshots-xmas/ (swap in for the season, back to screenshots/ after 6 Jan)
// -> mobile/play-store/screenshots/        1080x1920  (Google Play phone)
//    mobile/app-store/screenshots/         1320x2868  (iPhone 6.9-inch)
//    mobile/app-store/screenshots-6.5in/   1242x2688  (iPhone 6.5-inch)
//    mobile/app-store/screenshots-6.3in/   1206x2622  (iPhone with Dynamic Island, medium display)
//    mobile/app-store/screenshots-ipad/    2064x2752  (iPad 13-inch)
//    mobile/app-store/screenshots-duo/     1398x2034  (iPhone Duo)
// Leagues show sample generated names (a mocked league API); everything else is the real edition.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { launch } from '../browser-tests/cdp.mjs';
import { start } from '../browser-tests/static.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const req = createRequire(path.join(root, 'tools/video/package.json'));
const satoriMod = await import(req.resolve('satori')); const satori = satoriMod.default && typeof satoriMod.default === 'function' ? satoriMod.default : (satoriMod.default && satoriMod.default.default) || satoriMod.satori;
const { Resvg } = req('@resvg/resvg-js');

const RAW_ONLY = process.argv.includes('--raw-only');
const XMAS = process.argv.includes('--xmas');
const RAW = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-shots-'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-rec-'));
execFileSync('node', ['generate.mjs', '--dry', '--date', 'latest', '--out', tmp], { cwd: path.join(root, 'tools/audio'), stdio: 'ignore' });
const { server } = await start({ port: 8804, audioDir: tmp });
const B = 'http://127.0.0.1:8804';
const c = await launch(9396, { home: true });          // the phone and app layout (Home, Brief, Voices, Challenge)

const LATEST = /data-edition-date="(\d{4}-\d{2}-\d{2})"/.exec(fs.readFileSync(path.join(root, 'index.html'), 'utf8'))[1];
const dayBefore = (n) => new Date(Date.parse(LATEST + 'T00:00:00Z') - n * 86400000).toISOString().slice(0, 10);
// today's result: 4 of 5, with the real answers (the last one missed)
const QZ = JSON.parse(/<script[^>]*id="quiz-data"[^>]*>([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(root, 'index.html'), 'utf8'))[1]).questions;
const picks = QZ.map((q, i) => (i === QZ.length - 1 ? (q.answer + 1) % q.options.length : q.answer));
const quizSeed = { r: { [dayBefore(3)]: { s: 3, t: 5 }, [dayBefore(2)]: { s: 4, t: 5 }, [dayBefore(1)]: { s: 5, t: 5 }, [LATEST]: { s: QZ.length - 1, t: QZ.length, a: picks } } };
const QUIET = { n: 0, last: '2020-01-01', done: true };
// a sample league for the quiz shot (generated names, as the app gives players)
const board = (code, name, kind) => ({ code, name, kind, label: kind === 'office' ? 'Office' : '', max: kind === 'office' ? 300 : 30, members: kind === 'office' ? 42 : 5, date: LATEST, isMember: true, me: 'Calm Wombat 80',
  today: [{ h: 'Swift Otter 12', s: 5, rank: 1 }, { h: 'Calm Wombat 80', s: 4, me: true, rank: 2 }, { h: 'Lucky Heron 44', s: 4, rank: 2 }, { h: 'Bold Panda 7', s: 3, rank: 4 }],
  todayCount: kind === 'office' ? 31 : 4, yet: [], yetCount: kind === 'office' ? 11 : 1, week: [], weekCount: 0, hist: [] });
const pre = `window.HB_AUDIO_BASE='${B}/__audio'; window.HB_NO_SW = true; window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} };
  (() => { const of = window.fetch; window.fetch = (u, o) => { u = String(u);
    if (u.includes('/api/league') && o && String(o.body || '').includes('"op":"gift"')) { const a = JSON.parse(o.body).a;
      return Promise.resolve(new Response(JSON.stringify(a === 'board' ? { top: [], gifters: 0, me: null } : { code: 'K7Q2MX', name: 'Priya', opens: 6, joined: 2, url: 'https://www.thehourbrief.com/g/K7Q2MX' }), { status: 200, headers: { 'Content-Type': 'application/json' } })); }
    if (u.includes('/api/league')) { const code = (new URL(u, location.href).searchParams.get('code')) || 'K7Q2MX';
      return Promise.resolve(new Response(JSON.stringify(code === 'R4D9TP' ? ${JSON.stringify(board('R4D9TP', 'Acme Product team', 'office'))} : ${JSON.stringify(board('K7Q2MX', 'Swift Otters', 'friends'))}), { status: 200, headers: { 'Content-Type': 'application/json' } })); }
    if (u.includes('/api/quiz-stats')) return Promise.resolve(new Response(JSON.stringify({ ok: true, n: 1284, dist: [40, 96, 210, 388, 350, 200] }), { status: 200 }));
    return of(u, o); }; })();`;

// The scenes (2026-11-26: the new app: the welcome, Home by day and by night, a story, Listen, the full-screen quiz and its
// score, Voices): [file, caption, sub, dark frame, { at: local time, store: what this phone has, path, go }]
const named = { 'hb-onb-v1': 'done:2026-11-01', 'hb-name-v1': 'Priya', 'hb-read-v1': JSON.stringify({ d: [4, 3, 2, 1].map((n) => dayBefore(n)), best: 4 }),   // a 4-day reading streak on Home
   'hb-nudge-v2': JSON.stringify({ first: Date.now(), last: Date.now(), home: { n: 0, at: 0, no: 0, stop: true }, score: 0, save: 0, dot: Date.now() }) };
const streakSeed = { r: { [dayBefore(4)]: { s: 4, t: 5 }, [dayBefore(3)]: { s: 3, t: 5 }, [dayBefore(2)]: { s: 4, t: 5 }, [dayBefore(1)]: { s: 5, t: 5 } }, b: { first: dayBefore(4), streak3: dayBefore(2) }, bs: 4 };
const answers = QZ.map((q) => q.answer);
const SCENES = [
  ['01-welcome', 'The 7-minute morning brief', 'AI, business and Indian markets, ready every day by 7 AM', true, { at: '09:00', store: {}, wait: 3200 }],
  ['02-home', 'Your morning, at a glance', 'Top stories, Voices, the quiz and today’s word game in one place', false, { at: '09:30', store: { ...named, 'hb-quiz-v1': streakSeed } }],
  ['03-story', 'Every story in under a minute', 'A short summary, the takeaway and the source', false, { at: '09:30', store: { ...named, 'hb-quiz-v1': streakSeed }, go: async () => {
    await c.ev(`document.querySelector('.hm-lead').click(); 'ok'`); await c.sleep(1800); } }],
  ['04-listen', 'Hear the whole brief', 'Read aloud in minutes, even with your screen off', false, { at: '09:30', store: { ...named, 'hb-quiz-v1': streakSeed }, go: async () => {
    await c.ev(`document.querySelector('.hm-listen').click(); 'ok'`); await c.sleep(2600); } }],
  // 2026-12-25 (release 1.2.1): the 9 AM sprint and The Hour Word replace the score and night shots (Play allows 8)
  // 2026-12-26: in app 1.2.1+ the 07:30 morning push is the sprint (on by default); the shot runs in a browser, so the
  // switch row is set to read the way the app shows it
  ['05-sprint', 'The 5-minute sprint', 'At 7:30 AM: read, quiz, play before the clock runs out. Live on your lock screen.', true, { at: '07:30', store: { ...named, 'hb-quiz-v1': streakSeed }, go: async () => {
    await c.ev(`(window.HBWithSprint ? HBWithSprint(function () { HBSprint.open(); }) : HBSprint.open()); 'ok'`); await c.sleep(1800);
    await c.ev(`(function () { var o = document.querySelector('.sp-opt'); if (!o) return 'no row'; o.classList.add('on'); o.setAttribute('aria-checked', 'true');
      o.querySelector('strong').textContent = 'Every day at 7:30 AM'; o.querySelector('em').textContent = 'A push starts your five minutes, with the clock counting down on your lock screen.'; return 'ok'; })()`); await c.sleep(300); } }],
  ['06-quiz', 'Five questions on today’s news', 'One at a time, with the why behind every answer', true, { at: '09:30', store: { ...named, 'hb-quiz-v1': streakSeed }, go: async () => {
    await c.ev(`HBQuizPlay(); 'ok'`); await c.sleep(900);
    await c.ev(`document.querySelectorAll('.qz-play .quiz-opt')[${answers[0]}].click(); 'ok'`); await c.sleep(1100); } }],
  ['07-word', 'The Hour Word', 'A daily five-letter word from the news. Six tries. Keep your streak.', true, { at: '09:30', store: { ...named, 'hb-quiz-v1': streakSeed }, go: async () => {
    // two real guesses that aren't today's answer (the game shows its colours; no word list check)
    await c.ev(`(function () { var ans = HBGames._test.word, g = ['MONEY', 'STOCK', 'TRADE', 'PRICE', 'CHIPS'].filter(function (w) { return w !== ans; }).slice(0, 2);
      var all = JSON.parse(localStorage.getItem('hb-games-v1') || '{}'); all.word = {}; all.word['${LATEST}'] = { g: g }; localStorage.setItem('hb-games-v1', JSON.stringify(all)); return 'ok'; })()`);
    await c.ev(`HBChrome.tab('quiz'); 'ok'`); await c.sleep(900);
    await c.ev(`window.HBQuizTab && HBQuizTab('games'); 'ok'`); await c.sleep(900);
    await c.ev(`HBGames.word(); 'ok'`); await c.sleep(1800); } }],
  ['08-voices', 'The best minds, every week', 'Long reads on tech, product, business and finance', false, { at: '09:30', store: named, path: '/leaders.html', wait: 3200 }],
];
// The Christmas set (2026-12-25): Home with the gift card and the floating gift, the gift tree, then the usual story
// shots; Voices makes room for the tree (Play allows 8)
const XSCENES = [
  SCENES[0],
  ['02-home', 'Your morning, at a glance', 'Top stories, the quiz, today’s word game, and a gift to send', true, { at: '09:30', xmas: true, store: { ...named, 'hb-quiz-v1': streakSeed }, go: async () => {
    await c.ev(`(function () { var g = document.querySelector('.hm-gift'), f = document.querySelector('.gf-fab'); if (f) f.remove(); if (g) { var p = g.parentElement; while (p && p.scrollHeight <= p.clientHeight + 1) p = p.parentElement; g.scrollIntoView({ block: 'start' }); if (p) p.scrollTop -= 64; } return 'ok'; })()`); await c.sleep(900); } }],
  ['03-gift', 'Gift the app this Christmas', 'Every friend who unwraps it puts a present under your tree', true, { at: '09:30', xmas: true, store: { ...named, 'hb-quiz-v1': streakSeed, 'hb-gift-v1': JSON.stringify({ code: 'K7Q2MX', name: 'Priya', url: 'https://www.thehourbrief.com/g/K7Q2MX' }), 'hb-gift-last': '6' }, go: async () => {
    await c.ev(`HBGift.open(); 'ok'`); await c.sleep(2200); } }],
  SCENES[2], SCENES[4], SCENES[5], SCENES[6], SCENES[3],
].map(([f, cap, sub, , o], i) => [String(i + 1).padStart(2, '0') + f.slice(2), cap, sub, true, o]);
if (XMAS) SCENES.splice(0, SCENES.length, ...XSCENES);
const SHOT = process.argv.includes('--shot') ? process.argv[process.argv.indexOf('--shot') + 1] : '';
if (SHOT) SCENES.splice(0, SCENES.length, ...SCENES.filter((x) => x[0] === SHOT));
const clock = (iso) => `(() => { const D = Date, fixed = new D('${iso}').getTime(), t0 = D.now(); window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [fixed + (D.now() - t0)])); } static now() { return fixed + (D.now() - t0); } }; })();`;

async function capture(w, h, dpr, dir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [file, , , , sc] of SCENES) {
    const ids = [await c.preload(pre), await c.preload(clock(`${LATEST}T${sc.at}:00`))];
    await c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true });
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
    await c.goto(B + '/about.html', 200);
    const store = { ...(sc.xmas ? {} : { 'hb-gift-fab-x': '1', 'hb-gift-sent': String(Date.now()) }), 'hb-tip-v1': JSON.stringify(QUIET),   // no seasonal gift button/card in store shots
      'hb-deck-nudge-v1': 'done', 'hb-swipe-hint-v1': '1', 'hb-league-v1': JSON.stringify({ mid: 'a1b2c3d4e5f60718293a4b5c6d7e8f90', leagues: [{ code: 'R4D9TP', name: 'Acme Product team', kind: 'office' }, { code: 'K7Q2MX', name: 'Swift Otters', kind: 'friends' }] }), ...sc.store };
    await c.ev(`localStorage.clear(); sessionStorage.clear(); ${Object.entries(store).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(typeof v === 'string' ? v : JSON.stringify(v))});`).join(' ')} 'ok'`);
    await c.goto(B + (sc.path || '/'), sc.wait || 3000);
    await c.ev(`document.documentElement.style.scrollBehavior = 'auto'; document.fonts.ready.then(() => 'ok')`);
    if (sc.go) await sc.go();
    // no badge/streak celebration over a store shot (a seeded perfect score awards one on load)
    await c.ev(`document.querySelectorAll('.qz-cele').forEach(function (e) { e.remove(); }); document.documentElement.classList.remove('qz-cele-open'); 'ok'`); await c.sleep(300);
    await c.shot(path.join(dir, `${file}.png`));
    for (const id of ids) await c.unpreload(id);
  }
}

// ---- framing: brand background, caption, the UI with rounded corners ----
const font = (f) => fs.readFileSync(path.join(root, 'fonts', f));
const FONTS = [
  { name: 'Inter', data: font('inter-latin-700-normal.woff'), weight: 700, style: 'normal' },
  { name: 'Inter', data: font('inter-latin-400-normal.woff'), weight: 400, style: 'normal' },
];
// App Store rating line over the first App Store screenshot (owner, 2026-12-26). Apple allows it; Play doesn't (no ratings
// on Play graphics or screenshots). Keep RATING true to the store: checked 26 Dec, 5.0 from 7 ratings (itunes lookup).
const RATING = '5.0 on the App Store';
const star = (s) => ({ type: 'svg', props: { width: s, height: s, viewBox: '0 0 24 24', children: [{ type: 'path', props: { fill: '#f7c948', d: 'M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z' } }] } });
async function frame(rawFile, outFile, W, H, caption, sub, dark, rating) {
  const shot = fs.readFileSync(rawFile);
  const pad = Math.round(W * 0.07), capH = Math.round(H * 0.2);
  const imgW = W - pad * 2, imgH = H - capH - Math.round(H * 0.035);
  const node = { type: 'div', props: { style: { width: W, height: H, display: 'flex', flexDirection: 'column', alignItems: 'center',
    background: XMAS ? 'radial-gradient(120% 70% at 50% 0%, #4a3797 0%, #241a58 45%, #100c2a 100%)' : dark ? 'linear-gradient(180deg, #17142e 0%, #0c0d15 100%)' : 'linear-gradient(180deg, #4b2fd6 0%, #2a1a8a 100%)', fontFamily: 'Inter' },
    children: [
      { type: 'div', props: { style: { height: capH, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', padding: `0 ${pad}px`, textAlign: 'center' }, children: [
        ...(rating ? [{ type: 'div', props: { style: { display: 'flex', alignItems: 'center', gap: Math.round(W * 0.006), marginBottom: Math.round(H * 0.012), padding: `${Math.round(W * 0.009)}px ${Math.round(W * 0.026)}px`, borderRadius: 999, background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.22)' }, children: [
          ...[0, 1, 2, 3, 4].map(() => star(Math.round(W * 0.03))),
          { type: 'div', props: { style: { color: '#fff', fontSize: Math.round(W * 0.026), fontWeight: 700, marginLeft: Math.round(W * 0.012) }, children: rating } },
        ] } }] : []),
        { type: 'div', props: { style: { color: '#fff', fontSize: Math.round(W * 0.066), fontWeight: 700, lineHeight: 1.12, letterSpacing: '-0.02em' }, children: caption } },
        { type: 'div', props: { style: { color: XMAS ? '#f7d878' : 'rgba(255,255,255,0.78)', fontSize: Math.round(W * 0.034), fontWeight: 400, marginTop: Math.round(H * 0.012), lineHeight: 1.3 }, children: sub } },
      ] } },
      { type: 'div', props: { style: { width: imgW, height: imgH, display: 'flex', overflow: 'hidden', borderRadius: Math.round(W * 0.05), boxShadow: '0 30px 80px rgba(0,0,0,0.35)', border: `${Math.max(2, Math.round(W * 0.004))}px solid rgba(255,255,255,0.18)` }, children: [
        { type: 'img', props: { src: `data:image/png;base64,${shot.toString('base64')}`, width: imgW, style: { width: imgW, objectFit: 'cover', objectPosition: 'top' } } },
      ] } },
    ] } };
  const svg = await satori(node, { width: W, height: H, fonts: FONTS });
  fs.writeFileSync(outFile, new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng());
}

const SETS = [
  { dir: 'mobile/play-store/screenshots', W: 1080, H: 1920 },
  { dir: 'mobile/app-store/screenshots', W: 1320, H: 2868 },
  { dir: 'mobile/app-store/screenshots-6.5in', W: 1242, H: 2688 },
  { dir: 'mobile/app-store/screenshots-6.3in', W: 1206, H: 2622 },          // "iPhone with Dynamic Island (medium display)"

  { dir: 'mobile/app-store/screenshots-ipad', W: 2064, H: 2752, ipad: true },
  { dir: 'mobile/app-store/screenshots-duo', W: 1398, H: 2034, ipad: true },       // "iPhone Duo" (unfolded, tablet-like width)
];
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
const RUN = XMAS ? [{ dir: 'mobile/play-store/screenshots-xmas', W: 1080, H: 1920 }] : SETS.filter((x) => !ONLY || x.dir.includes(ONLY));
for (const set of RUN) {
  // the UI is captured at a phone (or iPad) CSS size whose shape matches the frame's picture area
  const W = set.W, H = set.H, pad = Math.round(W * 0.07), imgW = W - pad * 2, imgH = H - Math.round(H * 0.2) - Math.round(H * 0.035);
  const cssW = set.ipad ? 820 : 393, dpr = 3, cssH = Math.round(cssW * imgH / imgW);
  const rawDir = path.join(RAW, set.dir.replace(/\//g, '_'));
  await capture(cssW, cssH, set.ipad ? 2 : dpr, rawDir);
  if (RAW_ONLY) { console.log('raw shots in', rawDir); continue; }
  const out = path.join(root, set.dir);
  fs.mkdirSync(out, { recursive: true });
  if (!SHOT) for (const f of fs.readdirSync(out)) if (f.endsWith('.png')) fs.rmSync(path.join(out, f));
  for (const [file, caption, sub, dark] of SCENES) await frame(path.join(rawDir, `${file}.png`), path.join(out, `${file}.png`), W, H, caption, sub, dark, set.dir.includes('app-store') && file.startsWith('01-') ? RATING : '');
  console.log('wrote', set.dir);
}
c.close(); server.close();
console.log('done');

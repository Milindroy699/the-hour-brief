// Link-preview images (1200x630 PNG; type=status is a 1080x1920 status card). Stateless: everything drawn comes from the query string,
// so results are deterministic and cache forever at the edge. Falls back to the static card on error.
// Rendered with satori (layout to SVG) + resvg (SVG to PNG); fonts are read from /fonts, the logo from /brand.
// Look: the app's navy + violet + green (see app.css), Newsreader headlines, Space Grotesk labels, Inter body.
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const W = 1200;
const H = 630;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const C = { bg: '#0c0d15', ink: '#ffffff', soft: '#a6a8c4', body: '#dcdcf0', violet: '#8b6cf6', bar: '#5e43f3', green: '#7fdcbf', greenBg: 'rgba(127,220,191,0.14)', lav: '#b9acff', lavBg: 'rgba(139,108,246,0.18)' };
const LANES = {
  ai: { label: 'AI & TECH' },
  biz: { label: 'BUSINESS' },
  mkt: { label: 'MARKETS' },
};
const SERIF = 'Newsreader, NewsreaderExt, Inter, InterExt';
const LABEL = 'SpaceGrotesk, SpaceGroteskExt, Inter, InterExt';

const h = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

function clip(s, n) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  return s.slice(0, n).replace(/\s+\S*$/, '') + '…';
}

function pretty(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
  if (!m) return '';
  const wd = DAYS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
  return `${wd} ${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}

let logoCache = null;
function logoSrc() {
  if (!logoCache) logoCache = 'data:image/png;base64,' + fs.readFileSync(path.join(process.cwd(), 'brand', 'logo-256.png')).toString('base64');
  return logoCache;
}
const logo = (size) => ({ type: 'img', props: { src: logoSrc(), width: size, height: size, style: { borderRadius: Math.round(size * 0.24) } } });

const wordmark = (size = 40) => h({ alignItems: 'center', gap: 14, fontFamily: LABEL, fontSize: size, fontWeight: 700, letterSpacing: -1 }, [
  h({ color: C.ink }, 'THE HOUR'),
  h({ color: C.violet }, 'BRIEF'),
]);

const pill = (text, fg = C.green, bg = C.greenBg) =>
  h({ padding: '8px 18px', borderRadius: 999, background: bg, color: fg, fontFamily: LABEL, fontSize: 21, fontWeight: 700, letterSpacing: 1.5 }, text);
const chip = (lane) => pill((LANES[lane] || LANES.ai).label);

function frame(date, body) {
  return h({ width: '100%', height: '100%', flexDirection: 'column', background: C.bg, backgroundImage: 'radial-gradient(circle at 12% 0%, rgba(94,67,243,0.30), rgba(12,13,21,0) 55%)', padding: '46px 64px 0 64px', fontFamily: 'Inter, InterExt', color: C.ink }, [
    h({ justifyContent: 'space-between', alignItems: 'center', width: '100%' }, [
      h({ alignItems: 'center', gap: 18 }, [logo(64), wordmark(38)]),
      h({ fontSize: 27, fontWeight: 400, color: C.soft }, pretty(date)),
    ]),
    h({ flexDirection: 'column', flex: 1, justifyContent: 'center', width: '100%' }, body),
    h({ justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingBottom: 38, fontSize: 25, color: C.soft, fontWeight: 400 }, [
      h({}, 'thehourbrief.com'),
      h({ color: C.lav, fontWeight: 700 }, 'Free · no sign-up'),
    ]),
    h({ position: 'absolute', left: 0, bottom: 0, width: '100%', height: 14, background: C.bar }, undefined),
  ]);
}

const RATINGS = { avg: '5.0', count: 15 };
const STAR = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#f5c451" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>').toString('base64');

// The generic brand card (also written to /og-image.png by tools/brand/og.mjs)
function brandCard() {
  return h({ width: '100%', height: '100%', flexDirection: 'column', justifyContent: 'center', background: C.bg, backgroundImage: 'radial-gradient(circle at 20% 15%, rgba(94,67,243,0.34), rgba(12,13,21,0) 60%)', padding: '0 84px', fontFamily: 'Inter, InterExt', color: C.ink }, [
    h({ alignItems: 'center', gap: 40 }, [
      logo(190),
      h({ flexDirection: 'column', gap: 4 }, [
        wordmark(88),
        h({ fontFamily: SERIF, fontWeight: 400, fontSize: 40, lineHeight: 1.25, color: C.body, marginTop: 14 }, 'In 7 minutes, by 7 AM.'),
        h({ fontFamily: SERIF, fontWeight: 400, fontSize: 40, lineHeight: 1.25, color: C.soft }, 'Get your morning hour back.'),
      ]),
    ]),
    // Store ratings (2026-12-18: 7 App Store + 8 Google Play, all five stars). Update RATINGS when the count changes.
    h({ alignSelf: 'flex-start', alignItems: 'center', gap: 16, marginTop: 38, padding: '12px 26px 12px 18px', borderRadius: 999, border: '2px solid rgba(245,196,81,0.6)', backgroundImage: 'linear-gradient(135deg, rgba(245,196,81,0.22), rgba(245,196,81,0.06))' }, [
      h({ gap: 6 }, [0, 1, 2, 3, 4].map(() => ({ type: 'img', props: { src: STAR, width: 40, height: 40 } }))),
      h({ fontSize: 32, fontWeight: 700, color: C.ink }, 'Readers rate it ' + RATINGS.avg),
      h({ fontSize: 24, color: C.soft }, 'App Store & Google Play'),
    ]),
    h({ gap: 14, marginTop: 28 }, [pill('AI & TECH'), pill('PRODUCT & BUSINESS'), pill('STOCK MARKET'), pill('DAILY QUIZ', C.lav, C.lavBg)]),
    h({ position: 'absolute', left: 0, bottom: 0, width: '100%', height: 14, background: C.bar }, undefined),
  ]);
}

function editionCard(q) {
  const rows = ['ai', 'biz', 'mkt'].map((k) => {
    const t = clip(q.get(k), 118);
    return t ? h({ alignItems: 'flex-start', gap: 22, marginTop: 22 }, [
      h({ width: 168, flexShrink: 0 }, chip(k)),
      h({ flex: 1, fontSize: 28, lineHeight: 1.3, fontWeight: 400, color: C.body }, t),
    ]) : null;
  }).filter(Boolean);
  const n = q.get('n');
  return frame(q.get('d'), [
    h({ fontFamily: LABEL, fontSize: 28, fontWeight: 700, color: C.lav, letterSpacing: 3 }, n ? `EDITION ${String(n).padStart(3, '0')}` : 'DAILY DIGEST'),
    h({ fontFamily: SERIF, fontSize: 58, fontWeight: 500, lineHeight: 1.1, marginTop: 8, letterSpacing: -1 }, 'Everything that mattered today'),
    ...(rows.length ? rows : [h({ fontSize: 30, marginTop: 24, color: C.body, fontWeight: 400 }, 'AI & tech, product & business, and the markets — in one sitting.')]),
  ]);
}

function storyCard(q) {
  const headline = clip(q.get('h'), 150) || 'The Hour Brief';
  const size = headline.length <= 60 ? 64 : headline.length <= 90 ? 56 : headline.length <= 130 ? 48 : 42;
  const take = clip(q.get('t'), 160);
  return frame(q.get('d'), [
    h({}, chip(q.get('lane'))),
    h({ fontFamily: SERIF, fontSize: size + 4, fontWeight: 500, lineHeight: 1.12, marginTop: 24, letterSpacing: -1 }, headline),
    take ? h({ marginTop: 24, borderLeft: `6px solid ${C.bar}`, paddingLeft: 22, fontSize: 30, lineHeight: 1.35, color: C.body, fontWeight: 400 }, take) : h({}, undefined),
  ]);
}

function quizCard(q) {
  const total = Math.min(10, Math.max(1, parseInt(q.get('total'), 10) || 5));
  const score = Math.min(total, Math.max(0, parseInt(q.get('score'), 10) || 0));
  const sq = (q.get('sq') || '').replace(/[^01]/g, '').slice(0, total);
  const squares = sq.length === total
    ? h({ gap: 16, marginTop: 6 }, sq.split('').map((c) => h({ width: 76, height: 76, borderRadius: 14, background: c === '1' ? '#3fbf95' : '#e5645f' }, undefined)))
    : h({}, undefined);
  return frame(q.get('d'), [
    h({ fontFamily: LABEL, fontSize: 28, fontWeight: 700, color: C.lav, letterSpacing: 3 }, 'DAILY QUIZ'),
    h({ alignItems: 'center', gap: 36, marginTop: 6 }, [
      h({ fontFamily: SERIF, fontSize: 64, fontWeight: 500, lineHeight: 1.1, width: 470, letterSpacing: -1 }, 'Can you beat my score?'),
      h({ fontFamily: SERIF, fontSize: 210, fontWeight: 500, letterSpacing: -6, lineHeight: 1 }, `${score}/${total}`),
    ]),
    squares,
  ]);
}

function leagueCard(q) {
  return frame('', [
    h({ fontFamily: LABEL, fontSize: 28, fontWeight: 700, color: C.lav, letterSpacing: 3 }, 'FRIENDS LEAGUE'),
    h({ fontFamily: SERIF, fontSize: 90, fontWeight: 500, lineHeight: 1.05, marginTop: 10, letterSpacing: -2 }, 'Join my league'),
    h({ fontFamily: LABEL, fontSize: 52, fontWeight: 700, color: C.violet, marginTop: 14 }, clip(q.get('name'), 40) || 'Play with friends'),
    h({ fontSize: 32, fontWeight: 400, color: C.body, marginTop: 24, lineHeight: 1.35 }, 'A 5-question daily news quiz. Beat your friends, keep your streak.'),
  ]);
}

// The Christmas gift link's preview (2026-12-25, /g/<code>): "<Name> sent you a gift", with a wrapped box drawn in boxes
function giftBox(size) {
  const u = size / 300, red = '#d6453d', dark = '#a8302a', gold = '#f2c94c';
  return h({ position: 'relative', width: 300 * u, height: 320 * u, flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end' }, [
    h({ position: 'absolute', top: 0, left: 66 * u, width: 84 * u, height: 66 * u, borderRadius: 44 * u, border: `${16 * u}px solid ${gold}`, transform: 'rotate(-24deg)' }, undefined),
    h({ position: 'absolute', top: 0, left: 150 * u, width: 84 * u, height: 66 * u, borderRadius: 44 * u, border: `${16 * u}px solid ${gold}`, transform: 'rotate(24deg)' }, undefined),
    h({ position: 'relative', width: 300 * u, height: 74 * u, borderRadius: 14 * u, background: red, justifyContent: 'center' }, [h({ width: 46 * u, height: 74 * u, background: gold }, undefined)]),
    h({ position: 'relative', width: 268 * u, height: 196 * u, borderRadius: `0 0 ${16 * u}px ${16 * u}px`, background: dark, justifyContent: 'center' }, [h({ width: 46 * u, height: 196 * u, background: gold }, undefined)]),
  ]);
}
function giftCard(q) {
  const name = clip(q.get('name'), 24);
  return frame('', [
    h({ alignItems: 'center', justifyContent: 'space-between', width: '100%' }, [
      h({ flexDirection: 'column', width: 700 }, [
        h({ fontFamily: LABEL, fontSize: 28, fontWeight: 700, color: '#f2c94c', letterSpacing: 3 }, 'A CHRISTMAS GIFT'),
        h({ fontFamily: SERIF, fontSize: name && name.length > 12 ? 70 : 84, fontWeight: 500, lineHeight: 1.05, marginTop: 12, letterSpacing: -2 }, `${name || 'A friend'} sent you a gift`),
        h({ fontSize: 32, fontWeight: 400, color: C.body, marginTop: 22, lineHeight: 1.35 }, 'Tap to unwrap a free 7-minute morning brief on AI, business and markets, plus a daily quiz and a word game.'),
      ]),
      giftBox(300),
    ]),
  ]);
}

// WhatsApp/Instagram status card, 1080x1920 (9:16) — the daily post kit's image (see social/README.md).
// WhatsApp draws its own UI over roughly the top and bottom 220px, so everything that matters sits between.
const SW = 1080;
const SH = 1920;
let qrCache = null;
function qrSrc() {
  if (!qrCache) qrCache = 'data:image/png;base64,' + fs.readFileSync(path.join(process.cwd(), 'brand', 'app-qr.png')).toString('base64');
  return qrCache;
}
// With a picture (owner, 2026-12-28: "statuses … have illustrations (people or clay model) … with QR code"): the story's
// own picture (story-art.yml: clay art or a credited photo) fills the top, the line sits under it, and the app QR code
// sits at the bottom. pic must be on our R2 host (pushPic checks); without one it falls back to the text-only card.
function statusPicCard(q, pic) {
  const insight = clip(q.get('i'), 150) || 'Everything that mattered today, in one sitting.';
  const size = insight.length <= 60 ? 70 : insight.length <= 100 ? 60 : 52;
  const lane = LANES[q.get('lane')] ? q.get('lane') : null;
  const credit = clip(q.get('cr'), 70);
  const n = q.get('n');
  return h({ width: '100%', height: '100%', flexDirection: 'column', background: C.bg, backgroundImage: 'radial-gradient(circle at 15% 8%, rgba(94,67,243,0.38), rgba(12,13,21,0) 55%)', padding: '230px 72px 240px 72px', fontFamily: 'Inter, InterExt', color: C.ink }, [
    h({ alignItems: 'center', justifyContent: 'space-between' }, [
      h({ alignItems: 'center', gap: 18 }, [logo(76), wordmark(42)]),
      h({ fontSize: 30, color: C.soft }, pretty(q.get('d'))),
    ]),
    h({ marginTop: 40, width: 936, height: 640, borderRadius: 36, overflow: 'hidden', position: 'relative' }, [
      { type: 'img', props: { src: pic, width: 936, height: 640, style: { objectFit: 'cover', width: 936, height: 640 } } },
      credit ? h({ position: 'absolute', right: 16, bottom: 12, fontSize: 18, color: 'rgba(255,255,255,0.85)', background: 'rgba(0,0,0,0.45)', padding: '4px 10px', borderRadius: 8 }, credit) : h({}, undefined),
    ]),
    h({ flexDirection: 'column', flex: 1, justifyContent: 'center' }, [
      h({ alignItems: 'center', gap: 14 }, [pill(clip(q.get('k'), 28).toUpperCase() || 'TODAY’S INSIGHT', C.lav, C.lavBg), lane ? chip(lane) : h({}, undefined)]),
      h({ marginTop: 28, fontFamily: SERIF, fontSize: size, fontWeight: 500, lineHeight: 1.14, letterSpacing: -1 }, insight),
      n ? h({ marginTop: 20, fontSize: 28, color: C.soft }, `Edition ${String(n).padStart(3, '0')}`) : h({}, undefined),
    ]),
    h({ alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.08)', borderRadius: 32, padding: '24px 28px' }, [
      h({ flexDirection: 'column', gap: 8 }, [
        h({ fontFamily: LABEL, fontSize: 38, fontWeight: 700 }, 'Read the full brief'),
        h({ fontSize: 30, color: C.green, fontWeight: 700 }, 'thehourbrief.com'),
        h({ fontSize: 26, color: C.soft }, 'Scan for the free app'),
      ]),
      h({ background: '#ffffff', borderRadius: 20, padding: 12 }, [{ type: 'img', props: { src: qrSrc(), width: 176, height: 176 } }]),
    ]),
  ]);
}
function statusCard(q) {
  const insight = clip(q.get('i'), 190) || 'Everything that mattered today, in one sitting.';
  const size = insight.length <= 70 ? 92 : insight.length <= 110 ? 80 : insight.length <= 150 ? 70 : 62;
  const n = q.get('n');
  const lane = LANES[q.get('lane')] ? q.get('lane') : null;
  return h({ width: '100%', height: '100%', flexDirection: 'column', background: C.bg, backgroundImage: 'radial-gradient(circle at 15% 8%, rgba(94,67,243,0.38), rgba(12,13,21,0) 55%), radial-gradient(circle at 95% 95%, rgba(127,220,191,0.12), rgba(12,13,21,0) 45%)', padding: '240px 84px 260px 84px', fontFamily: 'Inter, InterExt', color: C.ink }, [
    h({ alignItems: 'center', gap: 22 }, [logo(92), wordmark(50)]),
    h({ flexDirection: 'column', flex: 1, justifyContent: 'center' }, [
      h({ alignItems: 'center', gap: 16 }, [
        pill(clip(q.get('k'), 28).toUpperCase() || 'TODAY’S INSIGHT', C.lav, C.lavBg),
        lane ? chip(lane) : h({}, undefined),
      ]),
      h({ marginTop: 44, borderLeft: `10px solid ${C.bar}`, paddingLeft: 40, fontFamily: SERIF, fontSize: size, fontWeight: 500, lineHeight: 1.16, letterSpacing: -1.5 }, insight),
      h({ marginTop: 48, fontSize: 34, color: C.soft, fontWeight: 400 }, n ? `Edition ${String(n).padStart(3, '0')} · ${pretty(q.get('d'))}` : pretty(q.get('d'))),
    ]),
    h({ alignItems: 'center', justifyContent: 'space-between' }, [
      h({ flexDirection: 'column', gap: 12 }, [
        h({ fontFamily: LABEL, fontSize: 40, fontWeight: 700, color: C.ink }, 'Read the full brief'),
        h({ fontSize: 34, color: C.green, fontWeight: 700 }, 'thehourbrief.com'),
        h({ fontSize: 30, color: C.soft, fontWeight: 400 }, 'Scan for the free app'),
      ]),
      h({ background: '#ffffff', borderRadius: 20, padding: 12 }, [{ type: 'img', props: { src: qrSrc(), width: 176, height: 176 } }]),
    ]),
  ]);
}

let fontCache = null;
function loadFonts() {
  if (!fontCache) {
    const read = (f) => fs.readFileSync(path.join(process.cwd(), 'fonts', f));
    fontCache = [
      { name: 'Inter', data: read('inter-latin-700-normal.woff'), weight: 700, style: 'normal' },
      { name: 'InterExt', data: read('inter-latin-ext-700-normal.woff'), weight: 700, style: 'normal' },
      { name: 'Inter', data: read('inter-latin-400-normal.woff'), weight: 400, style: 'normal' },
      { name: 'InterExt', data: read('inter-latin-ext-400-normal.woff'), weight: 400, style: 'normal' },
      { name: 'Newsreader', data: read('newsreader-latin-500-normal.woff'), weight: 500, style: 'normal' },
      { name: 'NewsreaderExt', data: read('newsreader-latin-ext-500-normal.woff'), weight: 500, style: 'normal' },
      { name: 'Newsreader', data: read('newsreader-latin-400-normal.woff'), weight: 400, style: 'normal' },
      { name: 'SpaceGrotesk', data: read('space-grotesk-latin-700-normal.woff'), weight: 700, style: 'normal' },
      { name: 'SpaceGroteskExt', data: read('space-grotesk-latin-ext-700-normal.woff'), weight: 700, style: 'normal' },
    ];
  }
  return fontCache;
}


// Push notification picture (owner, 2026-12-03: "users can't recall the brand"): 1200x600 (2:1, what Android's big-picture
// style shows and iOS's notification extension crops least). The brand on the left, always: logo, wordmark, the section and
// the headline in the house serif; on the right the story's own picture (story-art on R2) when there is one, else the
// brand glow. ?t= headline, ?k= small label (section or kind), ?pic= an https://pub-…r2.dev picture.
const PW = 1200, PH = 600;
const R2_HOST = 'pub-1dafea4a948540db8413a044895e083c.r2.dev';
async function pushPic(q) {
  const u = q.get('pic');
  if (!u) return null;
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:' || url.host !== R2_HOST) return null;
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    return `data:${r.headers.get('content-type') || 'image/jpeg'};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  } catch (e) { return null; }
}
function pushCard(q, pic) {
  const headline = clip(q.get('t'), 110) || 'Today’s brief is ready';
  const size = headline.length <= 50 ? 58 : headline.length <= 80 ? 50 : 44;
  const label = clip(q.get('k'), 28).toUpperCase();
  const textW = pic ? 690 : 1072;
  return h({ width: '100%', height: '100%', background: C.bg, backgroundImage: 'radial-gradient(circle at 10% 0%, rgba(94,67,243,0.42), rgba(12,13,21,0) 60%)', fontFamily: 'Inter, InterExt', color: C.ink }, [
    h({ flexDirection: 'column', width: textW, padding: '44px 0 40px 64px', justifyContent: 'space-between' }, [
      h({ alignItems: 'center', gap: 16 }, [logo(58), wordmark(34)]),
      h({ flexDirection: 'column' }, [
        label ? h({ marginBottom: 16 }, pill(label, C.lav, C.lavBg)) : h({}, undefined),
        h({ fontFamily: SERIF, fontSize: size, fontWeight: 500, lineHeight: 1.1, letterSpacing: -1, paddingRight: 30 }, headline),
      ]),
      h({ fontSize: 24, color: C.soft, fontWeight: 400 }, 'Everything that mattered today, in one sitting'),
    ]),
    pic ? h({ position: 'relative', width: PW - textW, height: PH }, [
      { type: 'img', props: { src: pic, width: PW - textW, height: PH, style: { objectFit: 'cover', width: PW - textW, height: PH } } },
      h({ position: 'absolute', left: 0, top: 0, width: 140, height: PH, backgroundImage: 'linear-gradient(to right, #0c0d15, rgba(12,13,21,0))' }, undefined),
    ]) : h({}, undefined),
    h({ position: 'absolute', left: 0, bottom: 0, width: '100%', height: 10, background: C.bar }, undefined),
  ]);
}

// The 9 AM sprint push's picture (owner, 2026-12-25: "a 5 min countdown timer at 9 am" with "some nice banner"): 1200x600 like
// the other push pictures. The brand and the three steps on the left, a big 5:00 clock face on the right.
function timerCard(m = 5) {   // m: the sprint's minutes (?m=)
  const word = { 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 10: 'Ten' }[m];
  const step = (n, t) => h({ alignItems: 'center', gap: 14 }, [
    h({ width: 44, height: 44, borderRadius: 22, background: C.lavBg, color: C.lav, fontFamily: LABEL, fontSize: 24, fontWeight: 700, alignItems: 'center', justifyContent: 'center' }, String(n)),
    h({ fontSize: 30, fontWeight: 700, color: C.ink }, t),
  ]);
  const ticks = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI, r = 168, cx = 200, cy = 200;
    ticks.push(h({ position: 'absolute', left: cx + Math.sin(a) * r - 5, top: cy - Math.cos(a) * r - 5, width: 10, height: 10, borderRadius: 5, background: i === 0 ? '#f2c94c' : 'rgba(185,172,255,0.45)' }, undefined));
  }
  return h({ width: '100%', height: '100%', background: C.bg, backgroundImage: 'radial-gradient(circle at 10% 0%, rgba(94,67,243,0.45), rgba(12,13,21,0) 60%), radial-gradient(circle at 82% 50%, rgba(242,201,76,0.16), rgba(12,13,21,0) 45%)', fontFamily: 'Inter, InterExt', color: C.ink }, [
    h({ flexDirection: 'column', width: 700, padding: '44px 0 44px 64px', justifyContent: 'space-between' }, [
      h({ alignItems: 'center', gap: 16 }, [logo(58), wordmark(34)]),
      h({ flexDirection: 'column' }, [
        h({ fontFamily: LABEL, fontSize: 26, fontWeight: 700, color: '#f2c94c', letterSpacing: 3 }, `THE ${m}-MINUTE SPRINT`),
        h({ fontFamily: SERIF, fontSize: 66, fontWeight: 500, lineHeight: 1.05, letterSpacing: -1.5, marginTop: 10 }, `${word} minutes. Starts now.`),
      ]),
      h({ flexDirection: 'column', gap: 12 }, [step(1, 'Swipe the brief'), step(2, 'Take the quiz'), step(3, 'Play The Hour Word')]),
    ]),
    h({ width: 500, alignItems: 'center', justifyContent: 'center' }, [
      h({ position: 'relative', width: 400, height: 400, alignItems: 'center', justifyContent: 'center' }, [
        h({ position: 'absolute', left: 20, top: 20, width: 360, height: 360, borderRadius: 180, border: '18px solid #5e43f3', background: 'rgba(94,67,243,0.12)' }, undefined),
        ...ticks,
        h({ flexDirection: 'column', alignItems: 'center' }, [
          h({ fontFamily: LABEL, fontSize: m > 9 ? 106 : 128, fontWeight: 700, letterSpacing: -4, color: C.ink }, `${m}:00`),
          h({ fontSize: 26, color: C.lav, fontWeight: 700, letterSpacing: 2, marginTop: -6 }, 'MINUTES'),
        ]),
      ]),
    ]),
    h({ position: 'absolute', left: 0, bottom: 0, width: '100%', height: 10, background: '#f2c94c' }, undefined),
  ]);
}

export { brandCard, loadFonts };

export default async function handler(req, res) {
  try {
    const q = new URL(req.url, 'http://localhost').searchParams;
    const type = q.get('type');
    const pic = (type === 'push' || type === 'status') ? await pushPic(q) : null;
    const card = type === 'push' ? pushCard(q, pic) : type === 'story' ? storyCard(q) : type === 'quiz' ? quizCard(q) : type === 'league' ? leagueCard(q) : type === 'gift' ? giftCard(q) : type === 'timer' ? timerCard([3, 4, 5, 6, 7, 8, 10].includes(Number(q.get('m'))) ? Number(q.get('m')) : 5) : type === 'brand' ? brandCard() : type === 'status' ? (pic ? statusPicCard(q, pic) : statusCard(q)) : editionCard(q);
    const [w, ht] = type === 'status' ? [SW, SH] : (type === 'push' || type === 'timer') ? [PW, PH] : [W, H];
    const svg = await satori(card, { width: w, height: ht, fonts: loadFonts() });
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: w } }).render().asPng();
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
    res.status(200).send(Buffer.from(png));
  } catch (e) {
    res.setHeader('Location', '/og-image.png');
    res.status(302).end();
  }
}

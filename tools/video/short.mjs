// Daily vertical short (YouTube Shorts / Instagram Reels / WhatsApp status video): "3 things that mattered today".
//
// Built only from what already exists each morning, so it costs nothing extra: the morning recording (R2 audio/<date>/
// manifest.json + the Quick mp3, made by .github/workflows/audio.yml) and the edition page. It cuts the intro and the three
// section takeaways out of the narration (the manifest has each one's start and end), draws one 1080x1920 frame per caption
// line with satori + resvg (the share-image renderer, same fonts), ends on an app card, and joins it all with ffmpeg.
// Captions are the exact narrated text; the recording has timings per section, not per word, so within a section each line
// is shown for a time proportional to its length.
//
//   node short.mjs --date YYYY-MM-DD|latest [--out DIR] [--audio-base URL]
//     writes DIR/<date>.mp4, DIR/<date>.jpg (cover) and DIR/<date>.json (titles and captions ready to post)
// Needs ffmpeg. Run from anywhere; reads the edition from the repo (archive/<date>.html, or index.html for the latest).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { createHash } from 'node:crypto';
import { buildUnits, editionMeta } from '../audio/script.mjs';
import { synthesize } from '../audio/sarvam.mjs';
import { isKokoro } from '../audio/kokoro.mjs';
import { make as makeExplainer, prepare3d, scriptPath } from './explainer/explainer.mjs';

const REPO = path.resolve(import.meta.dirname, '../..');
const SITE = 'https://www.thehourbrief.com';
const AUDIO_BASE_DEFAULT = 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev';
const WHATSAPP = 'https://whatsapp.com/channel/0029Vb9RU0kCXC3F1pRY6q2L';
const TELEGRAM = 'https://t.me/thehourbrief';
const SPOTIFY = 'https://open.spotify.com/show/1FjOE5ABaOEzUTxwJeaoYr';
const APPLE = 'https://podcasts.apple.com/us/podcast/the-hour-brief/id6837406304';
const AMAZON = 'https://music.amazon.com/podcasts/191ea61e-41ab-4d99-aa47-012a56027de9/the-hour-brief';
const W = 1080, H = 1920;
const LANES = [['ai', 'AI & Tech'], ['biz', 'Business'], ['mkt', 'Markets']];
const NIGHT = { bg: '#0c0d15', ink: '#ffffff', soft: '#c9c5ea', faint: '#8e8ab0', violet: '#8b6cf6', violetDeep: '#5e43f3', line: 'rgba(255,255,255,0.14)', card: 'rgba(255,255,255,0.09)', chip: 'rgba(255,255,255,0.08)' };
// Over the morning sky (owner's Veo loop, 2026-11-25): dark ink on light, the caption on a frosted white card.
const DAY = { bg: '#f6efe8', ink: '#1d1a33', soft: '#4a4560', faint: '#6f6a8a', violet: '#5e43f3', violetDeep: '#5e43f3', line: 'rgba(29,26,51,0.14)', card: 'rgba(255,255,255,0.74)', chip: 'rgba(255,255,255,0.7)' };
let C = NIGHT;
// The moving backgrounds (owner's Veo clips, 2026-11-25; seamless loops made with an xfade of each clip's end into its start):
// the hourglass opener (sped up to OPENER_SECONDS), the morning sky behind the three takeaways, the night sky behind the
// outro. Frames are then drawn with no background of their own and laid over them. Without the files, the flat look as before.
const MOTION = path.join(import.meta.dirname, 'motion');
const hasMotion = () => ['opener.mp4', 'morning.mp4', 'night.mp4'].every((f) => fs.existsSync(path.join(MOTION, f)));
const OPENER_SECONDS = 3;
let CLEAR = false;
const END_SECONDS = 3.5;                    // the silent end card, only if the spoken outro is not available
// The spoken outro, in the day's voice: one clip per end card, so each card lasts exactly as long as its sentence. The words
// never change, so each clip is recorded once (Sarvam, about ₹1 in all) and kept on R2 as shorts/outro-<hash>.mp3; a new voice,
// pace or wording gets a new hash and is recorded again. Places listed in `also` must match what is really live.
export const OUTRO = [
  { kind: 'app', say: 'That’s today’s brief in a minute. For every story and the full audio, get the free Hour Brief app, on iPhone and Android.' },
  { kind: 'also', say: 'You can also listen on Spotify, Apple Podcasts and Amazon Music, and get the brief every morning on WhatsApp and Telegram.', also: ['Spotify', 'Apple Podcasts', 'Amazon Music', 'WhatsApp', 'Telegram'] },
  { kind: 'bye', say: 'Search The Hour Brief, or tap the link. See you tomorrow.' },
];
const OUTRO_GAP = 0.35;                      // a breath between the last takeaway and the outro

// ---- reading the edition ----
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–', hellip: '…', rarr: '→' };
// accented letters: &eacute; -> é, &Uuml; -> Ü (28 Dec 2026: a Reel title went out as "Nestl&eacute;")
const MARKS = { acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', tilde: '\u0303', cedil: '\u0327', caron: '\u030c' };
const accent = (e) => { const m = /^([a-z])(acute|grave|circ|uml|tilde|cedil|caron)$/i.exec(e); return m ? (m[1] + MARKS[m[2].toLowerCase()]).normalize('NFC') : undefined; };
export function text(html) {
  return String(html || '').replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()] ?? accent(e) ?? m))
    .replace(/\s+/g, ' ').trim();
}
const clip = (s, n) => { s = String(s || '').trim(); return s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…'; };
export function leadHeadlines(html) {
  const out = {};
  for (const [id] of LANES) {
    const sec = (new RegExp(`<section class="lane ${id}" id="${id}">([\\s\\S]*?)</section>`).exec(html) || [])[1] || '';
    out[id] = text((/<h3>([\s\S]*?)<\/h3>/.exec(sec) || [])[1]);
  }
  return out;
}

// Caption lines: at most `max` characters, broken at word boundaries, preferring to end a line at punctuation.
export function captionLines(t, max = 44) {
  const words = String(t).replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (next.length > max && cur) { lines.push(cur); cur = w; }
    else { cur = next; if (/[.,;:!?—]$/.test(w) && cur.length > max * 0.55) { lines.push(cur); cur = ''; } }
  }
  if (cur) lines.push(cur);
  return lines;
}
// Spread a segment's duration over its lines by length (with a floor so short lines still register).
export function timeLines(lines, seconds) {
  const weight = lines.map((l) => l.length + 10);
  const total = weight.reduce((a, b) => a + b, 0);
  return lines.map((l, i) => ({ text: l, dur: (seconds * weight[i]) / total }));
}

// ---- drawing a frame (satori elements) ----
const el = (type, style, children) => ({ type, props: { style: { display: 'flex', ...style }, children } });
const img = (src, size, style = {}) => ({ type: 'img', props: { src, width: size, height: size, style: { borderRadius: size * 0.22, ...style } } });
let LOGO = null;
const logo = () => (LOGO ||= 'data:image/png;base64,' + fs.readFileSync(path.join(REPO, 'brand', 'logo-256.png')).toString('base64'));
function fonts() {
  const read = (f) => fs.readFileSync(path.join(REPO, 'fonts', f));
  return [
    { name: 'Inter', data: read('inter-latin-700-normal.woff'), weight: 700, style: 'normal' },
    { name: 'InterExt', data: read('inter-latin-ext-700-normal.woff'), weight: 700, style: 'normal' },
    { name: 'Inter', data: read('inter-latin-400-normal.woff'), weight: 400, style: 'normal' },
    { name: 'InterExt', data: read('inter-latin-ext-400-normal.woff'), weight: 400, style: 'normal' },
    { name: 'Newsreader', data: read('newsreader-latin-500-normal.woff'), weight: 500, style: 'normal' },
    { name: 'NewsreaderExt', data: read('newsreader-latin-ext-500-normal.woff'), weight: 500, style: 'normal' },
    { name: 'SpaceGrotesk', data: read('space-grotesk-latin-700-normal.woff'), weight: 700, style: 'normal' },
    { name: 'SpaceGroteskExt', data: read('space-grotesk-latin-ext-700-normal.woff'), weight: 700, style: 'normal' },
  ];
}
const SANS = 'Inter, InterExt', SERIF = 'Newsreader, NewsreaderExt', LABEL = 'SpaceGrotesk, SpaceGroteskExt';

function frameShell(children, { glow = '50% 0%' } = {}) {
  // Instagram and YouTube cover the bottom ~380px (caption, buttons) and a strip on the right: nothing important goes there.
  return el('div', {
    width: W, height: H, flexDirection: 'column', padding: '120px 96px 400px 80px', ...(CLEAR ? {} : { backgroundColor: C.bg,
    backgroundImage: `radial-gradient(circle at ${glow}, rgba(94,67,243,0.55), rgba(12,13,21,0) 62%)` }), color: C.ink, fontFamily: SANS,
  }, children);
}
function masthead(when) {
  return el('div', { alignItems: 'center', gap: 26 }, [
    img(logo(), 92),
    el('div', { flexDirection: 'column' }, [
      el('div', { fontFamily: LABEL, fontSize: 40, letterSpacing: 1, fontWeight: 700 }, [el('span', {}, 'THE HOUR\u00a0'), el('span', { color: C.violet }, 'BRIEF')]),
      el('div', { fontSize: 30, color: C.soft }, when),
    ]),
  ]);
}
function progress(active) {
  return el('div', { gap: 14, marginTop: 56 }, [0, 1, 2].map((i) => el('div', { flexGrow: 1, height: 10, borderRadius: 5, backgroundColor: i <= active ? C.violet : C.line })));
}
function caption(line) {
  return el('div', { backgroundColor: C.card, borderRadius: 30, padding: '34px 40px', border: `2px solid ${C.line}` },
    [el('div', { fontSize: 62, fontWeight: 700, lineHeight: 1.22 }, line)]);
}

export function introFrame({ when, edition, line }) {
  return frameShell([
    masthead(when),
    el('div', { flexGrow: 0.6 }),
    el('div', { fontFamily: LABEL, fontSize: 34, color: C.violet, letterSpacing: 2 }, edition ? `EDITION ${String(edition).padStart(3, '0')}` : 'TODAY'),
    el('div', { fontFamily: SERIF, fontSize: 112, lineHeight: 1.04, marginTop: 18, fontWeight: 500 }, '3 things that mattered today'),
    el('div', { fontSize: 36, color: C.soft, marginTop: 26 }, 'AI & Tech · Business · Markets'),
    el('div', { height: 70 }),
    caption(line),
    el('div', { flexGrow: 0.4 }),
  ], { glow: '50% 40%' });
}
export function laneFrame({ when, index, label, headline, line }) {
  return frameShell([
    masthead(when),
    progress(index),
    el('div', { flexGrow: 0.55 }),
    el('div', {}, [el('div', { fontFamily: LABEL, fontSize: 34, letterSpacing: 2, color: '#fff', backgroundColor: C.violetDeep, padding: '12px 24px', borderRadius: 999 }, `${index + 1} / 3 · ${label.toUpperCase()}`)]),
    el('div', { fontFamily: SERIF, fontSize: 70, lineHeight: 1.13, marginTop: 30, fontWeight: 500 }, clip(headline, 120)),
    el('div', { height: 64 }),
    caption(line),
    el('div', { flexGrow: 0.45 }),
  ]);
}
const APPLE_PATH = 'M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.9-.8-3.1-.8C6.8 7.4 5.3 8.3 4.5 9.8c-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8s1.9.8 3.1.8c1.3 0 2.1-1.2 2.9-2.4.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.7-1-2.7-4.1zM14.2 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.1 1.8-1 2.9 1.1.1 2.1-.5 2.8-1.3z';
const PLAY_PATH = 'M3.6 2.3c-.3.3-.4.7-.4 1.2v17c0 .5.1.9.4 1.2l9.6-9.7-9.6-9.7zm10.6 10.7l2.9 2.9-11.2 6.4c-.4.2-.8.3-1.1.2l9.4-9.5zm4-4l3 1.7c.9.5.9 1.3 0 1.8l-3 1.7-3.2-3.2 3.2-2zM5.1 1.9c.4-.1.7 0 1.1.2l11.2 6.4-2.9 2.9-9.4-9.5z';
const icon = (d, size = 46) => ({ type: 'svg', props: { width: size, height: size, viewBox: '0 0 24 24', fill: '#fff', children: { type: 'path', props: { d } } } });
const storeBadge = (d, small, big) => el('div', { alignItems: 'center', gap: 18, backgroundColor: '#000', border: '2px solid rgba(255,255,255,0.35)', borderRadius: 22, padding: '18px 30px' },
  [icon(d), el('div', { flexDirection: 'column' }, [el('div', { fontSize: 24, color: C.soft }, small), el('div', { fontSize: 40, fontWeight: 700 }, big)])]);
const DOT = { Spotify: '#1ed760', WhatsApp: '#25d366', Telegram: '#2aabee', 'Apple Podcasts': '#b150e2', 'YouTube Music': '#ff0033', 'Amazon Music': '#25d1da', JioSaavn: '#2bc5b4' };
const chip = (name) => el('div', { alignItems: 'center', gap: 18, backgroundColor: C.chip, border: `2px solid ${C.line}`, borderRadius: 999, padding: '20px 34px' },
  [el('div', { width: 22, height: 22, borderRadius: 11, backgroundColor: DOT[name] || C.violet }), el('div', { fontSize: 44, fontWeight: 700 }, name)]);

// The outro's three cards (kind: app, also, bye), shown while each sentence is spoken.
export function outroFrame({ when, kind, also = [] }) {
  if (kind === 'app') {
    return frameShell([
      masthead(when),
      el('div', { flexGrow: 0.6 }),
      el('div', { justifyContent: 'center' }, [img(logo(), 200, { boxShadow: '0 0 80px rgba(139,108,246,0.6)' })]),
      el('div', { fontFamily: SERIF, fontSize: 88, lineHeight: 1.06, marginTop: 50, fontWeight: 500, justifyContent: 'center', textAlign: 'center' }, 'Every story + the full audio'),
      el('div', { fontSize: 40, color: C.soft, marginTop: 22, justifyContent: 'center', textAlign: 'center' }, 'Free app · iPhone & Android'),
      el('div', { justifyContent: 'center', gap: 22, marginTop: 50 }, [storeBadge(APPLE_PATH, 'Download on the', 'App Store'), storeBadge(PLAY_PATH, 'Get it on', 'Google Play')]),
      el('div', { flexGrow: 0.4 }),
    ], { glow: '50% 42%' });
  }
  if (kind === 'also') {
    return frameShell([
      masthead(when),
      el('div', { flexGrow: 0.6 }),
      el('div', { fontFamily: LABEL, fontSize: 36, color: C.violet, letterSpacing: 3, justifyContent: 'center' }, 'ALSO ON'),
      el('div', { fontFamily: SERIF, fontSize: 84, lineHeight: 1.08, marginTop: 20, fontWeight: 500, justifyContent: 'center', textAlign: 'center' }, 'Listen, or get it every morning'),
      el('div', { flexDirection: 'column', alignItems: 'center', gap: 24, marginTop: 56 }, also.map(chip)),
      el('div', { flexGrow: 0.4 }),
    ], { glow: '50% 45%' });
  }
  return frameShell([
    masthead(when),
    el('div', { flexGrow: 0.6 }),
    el('div', { justifyContent: 'center' }, [img(logo(), 170)]),
    el('div', { fontFamily: SERIF, fontSize: 92, lineHeight: 1.06, marginTop: 46, fontWeight: 500, flexDirection: 'column', alignItems: 'center' }, [el('div', {}, 'Search'), el('div', {}, '“The Hour Brief”')]),
    el('div', { fontSize: 40, color: C.soft, marginTop: 24, justifyContent: 'center' }, 'thehourbrief.com'),
    el('div', { justifyContent: 'center', marginTop: 46 }, [el('div', { fontFamily: LABEL, fontSize: 40, letterSpacing: 2, backgroundColor: C.violetDeep, padding: '18px 40px', borderRadius: 999 }, 'LINK IN BIO')]),
    el('div', { fontSize: 36, color: C.faint, marginTop: 40, justifyContent: 'center' }, 'See you tomorrow'),
    el('div', { flexGrow: 0.4 }),
  ], { glow: '50% 45%' });
}

// Each outro clip: from R2 if already recorded, else recorded now (needs SARVAM_API_KEY) and also written to `outDir` so the
// workflow can keep it. Returns null (and the short ends on the silent card) if a clip can't be had.
export const outroKey = (o, voice, pace) => createHash('sha1').update(JSON.stringify({ say: o.say, voice, pace, model: 'bulbul:v3' })).digest('hex').slice(0, 12);
async function outroAudio({ work, outDir, base, voice, pace }) {
  const clips = [];
  for (const o of OUTRO) {
    const name = `outro-${outroKey(o, voice, pace)}.mp3`, file = path.join(work, name);
    const r = await fetch(`${base}/shorts/${name}`).catch(() => null);
    if (r && r.ok) fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    else if (isKokoro(voice)) { console.warn('no spoken outro in the free voice: ending on the silent card'); return null; }
    else if (process.env.SARVAM_API_KEY) {
      const parts = await synthesize(process.env.SARVAM_API_KEY, { text: o.say, speaker: voice, pace });
      const wavs = parts.map((b, i) => { const f = path.join(work, `${name}.${i}.wav`); fs.writeFileSync(f, b); return f; });
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...wavs.flatMap((w) => ['-i', w]), '-filter_complex', `${wavs.map((_, i) => `[${i}:a]`).join('')}concat=n=${wavs.length}:v=0:a=1[a]`, '-map', '[a]', '-c:a', 'libmp3lame', '-b:a', '64k', file]);
      fs.mkdirSync(outDir, { recursive: true });
      fs.copyFileSync(file, path.join(outDir, name));
      console.log(`recorded outro clip ${name} (${o.kind})`);
    } else { console.warn(`no outro clip ${name} and no SARVAM_API_KEY: ending on the silent card`); return null; }
    const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
    clips.push({ ...o, file, dur });
  }
  return clips;
}

export function endFrame({ when }) {
  return frameShell([
    masthead(when),
    el('div', { flexGrow: 1 }),
    el('div', { justifyContent: 'center' }, [img(logo(), 220, { boxShadow: '0 0 80px rgba(139,108,246,0.6)' })]),
    el('div', { fontFamily: SERIF, fontSize: 92, lineHeight: 1.06, marginTop: 56, fontWeight: 500, justifyContent: 'center', textAlign: 'center' }, 'Get the full brief, free'),
    el('div', { fontSize: 40, color: C.soft, marginTop: 24, justifyContent: 'center', textAlign: 'center' }, 'The Hour Brief app · iPhone & Android'),
    el('div', { justifyContent: 'center', marginTop: 44 }, [el('div', { fontFamily: LABEL, fontSize: 40, letterSpacing: 2, backgroundColor: C.violetDeep, padding: '18px 40px', borderRadius: 999 }, 'LINK IN BIO')]),
    el('div', { fontSize: 32, color: C.faint, marginTop: 40, justifyContent: 'center', textAlign: 'center' }, 'Every morning on WhatsApp and Telegram'),
  ], { glow: '50% 45%' });
}

async function render(node, file, f) {
  const svg = await satori(node, { width: W, height: H, fonts: f });
  fs.writeFileSync(file, new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng());
}

// ---- the short ----
export function plan({ manifest, html }) {
  const q = manifest && manifest.modes && manifest.modes.quick;
  if (!q || !Array.isArray(q.cues)) throw new Error('no Quick recording in the manifest');
  const units = Object.fromEntries(buildUnits(html, 'quick').map((u) => [u.id, u]));
  const cues = Object.fromEntries(q.cues.map((c) => [c.id, c]));
  const heads = leadHeadlines(html);
  const want = ['intro', ...LANES.map(([id]) => `lane:${id}`)];
  const segs = [];
  want.forEach((id, k) => {
    const c = cues[id], u = units[id];
    if (!c || !u) return;
    const next = q.cues[q.cues.indexOf(c) + 1];
    const start = Math.max(0, c.start - 0.05), end = Math.min(c.end + 0.3, next ? next.start : c.end + 0.3);
    const lane = k ? LANES[k - 1] : null;
    // The narration starts each section with its name ("AI and Tech."): the chip already shows it, so it is not captioned twice.
    const spoken = lane ? u.text.replace(/^[^.]*\.\s*/, '') : u.text;
    const lines = timeLines(captionLines(spoken), end - start);
    if (lane && lines.length) lines[0] = { ...lines[0], text: lines[0].text };
    segs.push({ id, start, end, lane: lane ? { id: lane[0], label: lane[1], index: k - 1, headline: heads[lane[0]] } : null, lines });
  });
  if (segs.filter((s) => s.lane).length < 3) throw new Error('the recording does not have all three section takeaways');
  return { file: q.file, segs, duration: segs.reduce((a, s) => a + (s.end - s.start), 0) + END_SECONDS, heads };
}

export function postText({ date, edition, heads, when, v2 }) {
  const items = LANES.map(([id, label], i) => `${i + 1}. ${label}: ${heads[id]}`);
  const tags = '#Shorts #India #News #StockMarket #Sensex #Nifty #AI #Business';
  const lead = clip(heads.ai || heads.biz || heads.mkt, 62);
  return {
    youtube: {
      title: clip(`3 things that mattered today: ${lead}`, 92) + ' #Shorts',
      description: [`The Hour Brief${edition ? `, Edition ${edition}` : ''} · ${when}`, '', ...items, '',
        `Read the full brief and get the free app: ${SITE}/app?src=youtube-shorts`,
        `Listen on Spotify: ${SPOTIFY}`, `Apple Podcasts: ${APPLE}`, `Amazon Music: ${AMAZON}`, `Every morning on WhatsApp: ${WHATSAPP}`, `and Telegram: ${TELEGRAM}`, '', 'Narrated by an AI-generated voice. Not investment advice.', '', tags].join('\n'),
    },
    instagram: {
      caption: [v2 ? `${clip(heads.ai || heads.biz || heads.mkt, 80)} 👀 + 2 more stories that matter today` : `3 things that mattered today (${when}) 👇`, '', ...items, '', ...(v2 ? ['Which one matters most to you? Comment 1, 2 or 3 👇', ''] : []),
        '📱 The full brief, read aloud, with a daily quiz: free app, link in bio.', '🎧 Also on Spotify · every morning on WhatsApp and Telegram.', 'Narrated by an AI-generated voice. Not investment advice.', '',
        tags.replace('#Shorts ', '#Reels ')].join('\n'),
    },
    whatsapp: `🎬 3 things that mattered today (${when})\n\nFull brief 👉 ${SITE}/e/${date}?src=whatsapp-video\n📱 Free app: ${SITE}/app?src=whatsapp-video`,
  };
}


// ---- v2 (owner, 2026-12-03: "changes in the video style or animation … to garner views and engagement", "everyday …
// something unique"): a hook in the first second (the top story's picture and a headline, the voice already talking; no
// opener, no date read out), each section over its lead story's picture (story-art.yml: a free photo of the person or
// company, or the day's illustration) with a slow zoom, big few-word captions for watching muted, narration at 1.1x, and a
// short ending that asks for a comment and a follow. Unique each day: the accent colour and the hook line rotate by date,
// and the pictures are the day's own, in the day's art style. Falls back to v1 when the pictures aren't there.
const HOOKS = ['Three stories worth your next minute', 'Before your first meeting', 'What mattered today, in under a minute', 'Today, in three stories', 'The three headlines that matter today', 'Your one-minute catch-up', 'What you should know this morning'];
const dayNo = (date) => Math.round(Date.parse(date + 'T00:00:00Z') / 864e5);
const TEMPO = 1.1;
// the picture card (rounded, inset) between the masthead and the words; the bottom ~380px stays clear for the apps' buttons
const CARD = { x: 80, y: 380, w: 920, h: 720, r: 44 };
function v2Overlay({ when, index, label, headline, chunk, hook, frac = 1, said = 1e9 }) {
  return el('div', { width: W, height: H, flexDirection: 'column', padding: '120px 80px 0', color: C.ink, fontFamily: SANS }, [
    masthead(when),
    // the progress bar: this section's segment fills as it is spoken
    el('div', { gap: 14, marginTop: 40 }, [0, 1, 2].map((i) => el('div', { flexGrow: 1, flexBasis: 0, height: 10, borderRadius: 5, backgroundColor: i < index ? C.violet : C.line, overflow: 'hidden' },
      i === index ? [el('div', { width: `${Math.round(Math.min(1, Math.max(0, frac)) * 1000) / 10}%`, height: 10, borderRadius: 5, backgroundColor: C.violet })] : []))),
    // over the picture: the section chip at its top-left, and (first second only) the hook at its foot
    el('div', { position: 'absolute', left: CARD.x + 28, top: CARD.y + 28 }, [
      el('div', { fontFamily: LABEL, fontSize: 32, letterSpacing: 2, color: '#fff', backgroundColor: C.violetDeep, padding: '10px 22px', borderRadius: 999 }, `${index + 1} / 3 · ${label.toUpperCase()}`),
    ]),
    ...(hook ? [el('div', { position: 'absolute', left: CARD.x, top: CARD.y + CARD.h - 210, width: CARD.w, height: 210, alignItems: 'flex-end', padding: '0 36px 34px',
      borderRadius: `0 0 ${CARD.r}px ${CARD.r}px`, backgroundImage: 'linear-gradient(to bottom, rgba(12,13,21,0), rgba(12,13,21,0.78))' }, [
      el('div', { fontFamily: SERIF, fontSize: 60, fontWeight: 500, lineHeight: 1.08, color: '#fff' }, hook),
    ])] : []),
    el('div', { position: 'absolute', left: 80, right: 120, top: CARD.y + CARD.h + 40, flexDirection: 'column' }, [
      el('div', { fontFamily: SERIF, fontSize: 54, fontWeight: 500, lineHeight: 1.12 }, clip(headline, 120)),
      el('div', { marginTop: 30, backgroundColor: C.card, borderRadius: 30, padding: '24px 34px', border: `2px solid ${C.line}` },
        // word by word: the words already spoken in full ink, the rest faint, so the line reads along with the voice
        [el('div', { fontSize: 56, fontWeight: 700, lineHeight: 1.18, flexWrap: 'wrap' }, String(chunk).split(' ').map((w, i, all) =>
          el('span', { color: i < said ? C.ink : 'rgba(29,26,51,0.28)', marginRight: i < all.length - 1 ? 15 : 0 }, w)))]),
    ]),
  ]);
}
// the rounded mask for the picture card
const v2Mask = () => el('div', { width: CARD.w, height: CARD.h, backgroundColor: '#000' }, [el('div', { width: CARD.w, height: CARD.h, borderRadius: CARD.r, backgroundColor: '#fff' })]);
function v2End({ when }) {
  return frameShell([
    masthead(when),
    el('div', { flexGrow: 0.7 }),
    el('div', { justifyContent: 'center' }, [img(logo(), 190, { boxShadow: '0 0 80px rgba(139,108,246,0.6)' })]),
    el('div', { fontFamily: SERIF, fontSize: 88, lineHeight: 1.06, marginTop: 56, fontWeight: 500, justifyContent: 'center', textAlign: 'center' }, 'Which one matters most to you?'),
    el('div', { fontSize: 44, color: C.soft, marginTop: 26, justifyContent: 'center', textAlign: 'center' }, 'Tell us in the comments: 1, 2 or 3'),
    el('div', { justifyContent: 'center', marginTop: 52 }, [el('div', { fontFamily: LABEL, fontSize: 38, letterSpacing: 2, backgroundColor: C.violetDeep, padding: '18px 40px', borderRadius: 999 }, 'FOLLOW FOR TOMORROW’S THREE')]),
    el('div', { fontSize: 34, color: C.faint, marginTop: 36, justifyContent: 'center', textAlign: 'center' }, 'Every story and the full audio: free app, link in bio'),
    el('div', { flexGrow: 0.4 }),
  ], { glow: '50% 40%' });
}
async function makeV2({ p, date, base, work, out, mp3, manifest, f }) {
  const T0 = Date.now(), tick = (m) => console.log(`short v2 +${((Date.now() - T0) / 1000).toFixed(1)}s ${m}`);
  // the pictures are made by story-art.yml at about the same time as the recording: wait up to 10 minutes for them
  let idx = null;
  for (let i = 0; i < 21 && !idx; i++) {
    idx = await fetch(`${base}/social/art/${date}/index.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!idx && i < 20) { console.log('short v2: waiting for the story pictures…'); await new Promise((r) => setTimeout(r, 30000)); }
  }
  if (!idx || !idx.stories) { console.warn("short v2: no picture index"); return null; }
  const lanes = p.segs.filter((s) => s.lane);
  const pics = [];
  for (const s of lanes) {
    const e = idx.stories[`${s.lane.id}-1`];
    if (!e || !e.f) { console.warn(`short v2: no picture for ${s.lane.id}-1`); return null; }
    const r = await fetch(`${base}/social/art/${date}/${e.f}`).catch(() => null);
    if (!r || !r.ok) { console.warn(`short v2: picture ${e.f} ${r ? r.status : "unreachable"}`); return null; }
    const file = path.join(work, `pic-${s.lane.id}.jpg`);
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    pics.push({ file, top: e.kind === 'person' });
  }
  const n = dayNo(date), hook = HOOKS[n % HOOKS.length];
  const when = new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  if (!hasMotion()) { console.warn("short v2: no sky loops"); return null; }
  CLEAR = true; C = DAY;
  const maskPng = path.join(work, 'v2-mask.png');
  { const svg = await satori(v2Mask(), { width: CARD.w, height: CARD.h, fonts: f }); fs.writeFileSync(maskPng, new Resvg(svg).render().asPng()); }
  let skyAt = 0;
  const parts = [];
  for (const [k, s] of lanes.entries()) {
    const segDur = (s.end - s.start) / TEMPO;
    // captions: the section's narration in short chunks, timed by length; the first ~1.6s of the first section is the hook
    const spoken = s.lines.map((l) => l.text).join(' ');
    const chunks = timeLines(captionLines(spoken, 30), segDur);
    const list = [];
    let t = 0;
    for (const [i, ch] of chunks.entries()) {
      const words = ch.text.split(' ');
      const wts = words.map((w) => w.length + 3), wsum = wts.reduce((a2, b2) => a2 + b2, 0);
      for (let wi = 0; wi < words.length; wi++) {
        const d = (ch.dur * wts[wi]) / wsum;
        const file = path.join(work, `v2-${k}-${i}-${wi}.png`);
        await render(v2Overlay({ when, index: k, label: s.lane.label, headline: s.lane.headline, chunk: ch.text, said: wi + 1, frac: (t + d) / segDur, hook: k === 0 && t < 1.6 ? hook : null }), file, f);
        list.push(`file '${file}'\nduration ${d.toFixed(3)}`);
        t += d;
      }
    }
    const last = list[list.length - 1].split('\n')[0];
    fs.writeFileSync(path.join(work, `v2-${k}.txt`), list.join('\n') + '\n' + last + '\n');
    tick(`section ${k + 1}: ${list.length} caption frames drawn`);
    const frames = Math.ceil(segDur * 30);
    const zin = k % 2 === 0;   // a slow push in on one section, out on the next
    const z = zin ? `min(1+on*${(0.10 / frames).toFixed(6)},1.10)` : `max(1.10-on*${(0.10 / frames).toFixed(6)},1)`;
    const top = pics[k].top, CW = Math.round(CARD.w * 1.15), CH = Math.round(CARD.h * 1.15);
    const clipOut = path.join(work, `v2-${k}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-stream_loop', '-1', '-ss', skyAt.toFixed(2), '-i', path.join(MOTION, 'morning.mp4'),
      '-i', pics[k].file, '-loop', '1', '-i', maskPng, '-f', 'concat', '-safe', '0', '-i', path.join(work, `v2-${k}.txt`),   // one picture frame: zoompan draws the whole section from it
      '-ss', s.start.toFixed(3), '-t', (s.end - s.start).toFixed(3), '-i', mp3,
      '-filter_complex',
      `[0:v]scale=${W}:${H}:flags=lanczos,setsar=1,fps=30[sky];` +
      `[1:v]scale=${CW}:${CH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${CW}:${CH}:(iw-ow)/2:${top ? '0' : '(ih-oh)/2'},` +
        `zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='${top ? '0' : 'ih/2-(ih/zoom/2)'}':d=${frames}:s=${CARD.w}x${CARD.h}:fps=30,format=rgba[pic];` +
      `[2:v]scale=${CARD.w}:${CARD.h},format=gray[m];[pic][m]alphamerge,fade=t=in:st=0:d=0.5:alpha=1[card];` +
      `[sky][card]overlay=x=${CARD.x}:y='${CARD.y}+70*pow(max(0,1-t/0.5),2)':shortest=0[b1];[3:v]fps=30,format=rgba[ov];[b1][ov]overlay=0:0:shortest=0,` +
        `trim=0:${segDur.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p[v];` +
      `[4:a]atempo=${TEMPO},aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:${segDur.toFixed(3)}[a]`,
      '-map', '[v]', '-map', '[a]', '-t', segDur.toFixed(3), '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-c:a', 'aac', '-b:a', '128k', clipOut]);
    skyAt += segDur;
    tick(`section ${k + 1}: video done`);
    parts.push(clipOut);
  }
  // the ending: 3.8s, the comment ask and the follow, with the day's closing line from the outro if it is on R2
  const endPng = path.join(work, 'v2-end.png');
  C = NIGHT;
  await render(v2End({ when }), endPng, f);
  const bye = OUTRO.find((o) => o.kind === 'bye');
  const byeName = `outro-${outroKey(bye, manifest.voice || 'neha', manifest.pace || 1.4)}.mp3`;
  const byeFile = path.join(work, byeName);
  const br = await fetch(`${base}/shorts/${byeName}`).catch(() => null);
  const hasBye = !!(br && br.ok);
  if (hasBye) fs.writeFileSync(byeFile, Buffer.from(await br.arrayBuffer()));
  const END = 3.8, endOut = path.join(work, 'v2-end.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-t', String(END), '-i', endPng, ...(hasBye ? ['-i', byeFile] : ['-f', 'lavfi', '-t', String(END), '-i', 'anullsrc=r=44100:cl=stereo']),
    '-stream_loop', '-1', '-i', path.join(MOTION, 'night.mp4'),
    '-filter_complex', `[2:v]scale=${W}:${H}:flags=lanczos,setsar=1,fps=30[sky];[0:v]fps=30,format=rgba[e];[sky][e]overlay=0:0:shortest=1,trim=0:${END},setpts=PTS-STARTPTS,format=yuv420p,fade=t=in:st=0:d=0.2[v];[1:a]atempo=${TEMPO},volume=4dB,aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:${END}[a]`,
    '-map', '[v]', '-map', '[a]', '-t', String(END), '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-c:a', 'aac', '-b:a', '128k', endOut]);
  parts.push(endOut);
  fs.writeFileSync(path.join(work, 'v2-all.txt'), parts.map((x) => `file '${x}'`).join('\n'));
  fs.mkdirSync(out, { recursive: true });
  const mp4 = path.join(out, `${date}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(work, 'v2-all.txt'), '-c', 'copy', '-movflags', '+faststart', mp4]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.4', '-i', mp4, '-frames:v', '1', '-q:v', '3', path.join(out, `${date}.jpg`)]);
  return { mp4, style: 'v2', accent: C.violet, hook };
}

// The daily explainer's words (owner, 2026-12-29: one illustrated story replaces "3 things that mattered"): one story, so one
// link to it, the question from its end card, and `x` for the owner's post on X (Telegram).
export function explainerText({ s, date, edition, when, story }) {
  const tags = ['#Shorts', '#India', '#News', ...(s.tags || []).map((t) => '#' + t), '#Explained'].filter((t, i, a) => a.findIndex((q) => q.toLowerCase() === t.toLowerCase()) === i).join(' ');
  const link = `${SITE}/s/${date}/${s.story}`;
  return {
    youtube: {
      title: clip(s.title, 78) + ' | Explained #Shorts',
      description: [s.caption, '', story.rawSay, '', `Read the story and its sources: ${link}?src=youtube-shorts`, `Get the free app: ${SITE}/app?src=youtube-shorts`, '',
        `The Hour Brief${edition ? `, Edition ${edition}` : ''} · ${when}. Source: ${s.source}.`, `Listen on Spotify: ${SPOTIFY}`, `Apple Podcasts: ${APPLE}`, `Every morning on WhatsApp: ${WHATSAPP}`, '',
        'Illustrated explainer, narrated by an AI-generated voice. Not investment advice.', '', tags].join('\n'),
    },
    instagram: { caption: [s.caption, '', `${s.ask} Tell us below 👇`, '', '📱 The full story and today’s brief: free app, link in bio.', `Source: ${s.source}. Illustrated explainer, narrated by an AI-generated voice. Not investment advice.`, '', tags.replace('#Shorts ', '#Reels ')].join('\n') },
    whatsapp: `🎬 ${s.title}\n\nThe full story 👉 ${link}?src=whatsapp-video\n📱 Free app: ${SITE}/app?src=whatsapp-video`,
    x: `${s.x}\n\n${s.ask}`,
  };
}

async function main() {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
  let date = arg('--date', 'latest');
  const out = path.resolve(arg('--out', path.join(import.meta.dirname, 'out')));
  const base = (arg('--audio-base', process.env.R2_PUBLIC_URL || AUDIO_BASE_DEFAULT)).replace(/\/$/, '');
  if (date === 'latest') date = editionMeta(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')).date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('no edition date');
  const pagePath = [path.join(REPO, 'archive', `${date}.html`), path.join(REPO, 'index.html')].find((p) => fs.existsSync(p) && editionMeta(fs.readFileSync(p, 'utf8')).date === date);
  if (!pagePath) throw new Error(`no edition page for ${date}`);
  const html = fs.readFileSync(pagePath, 'utf8');
  const { number: edition } = editionMeta(html);
  const mres = await fetch(`${base}/audio/${date}/manifest.json`, { cache: 'no-store' });
  if (!mres.ok) throw new Error(`no recording for ${date} (manifest ${mres.status})`);
  const manifest = await mres.json();
  const p = plan({ manifest, html });
  const when = new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'short-'));
  const mp3 = path.join(work, 'quick.mp3');
  const ares = await fetch(`${base}/audio/${date}/${p.file}`);
  if (!ares.ok) throw new Error(`audio ${p.file}: ${ares.status}`);
  fs.writeFileSync(mp3, Buffer.from(await ares.arrayBuffer()));

  // --prepare FILE: only write the plan the 3D frames are drawn from (short.yml draws them on several computers, then --frames DIR)
  const prep = arg('--prepare', ''), look = process.env.EXPLAINER_LOOK || '';      // repo variable EXPLAINER_LOOK=2d turns the 3D look off
  if (prep) { if (fs.existsSync(scriptPath(date)) && process.env.SHORT_EXPLAINER !== 'off' && look !== '2d' && (look === '3d' || date >= '2026-12-30')) await prepare3d({ script: JSON.parse(fs.readFileSync(scriptPath(date), 'utf8')), html, date, manifest, mp3, work }, path.resolve(prep)); else console.log('no 3D look today'); fs.rmSync(work, { recursive: true, force: true }); return; }
  if (fs.existsSync(scriptPath(date)) && process.env.SHORT_EXPLAINER !== 'off') {
    try {
      const s = JSON.parse(fs.readFileSync(scriptPath(date), 'utf8')), ex = await makeExplainer({ script: s, html, date, manifest, mp3, work, out, frames: arg('--frames', '') });
      const meta = { v: 3, style: 'explainer', look: ex.look, hook: s.title, title: s.title, story: s.story, date, edition, audio: p.file, duration: Math.round(ex.plan.total * 10) / 10, bytes: fs.statSync(ex.mp4).size,
        video: `shorts/${date}.mp4`, cover: `shorts/${date}.jpg`, app: `shorts/${date}-app.mp4`, appBytes: fs.statSync(ex.app).size, generated: new Date().toISOString(), ...explainerText({ s, date, edition, when, story: ex.story }) };
      fs.writeFileSync(path.join(out, `${date}.json`), JSON.stringify(meta, null, 2));
      fs.rmSync(work, { recursive: true, force: true });
      console.log(`explainer (${ex.look}) for ${date}: "${s.title}", ${meta.duration}s, ${(meta.bytes / 1e6).toFixed(1)} MB (app copy ${(meta.appBytes / 1e6).toFixed(1)} MB) -> ${ex.mp4}`);
      return;
    } catch (e) { console.warn('::warning::explainer failed, the three-headlines Reel instead:', e.message); }
  }
  const f = fonts();
  if (process.env.SHORT_STYLE === 'v2') {   // repo variable SHORT_STYLE=v2 turns it on (short.yml)
    const v2 = await makeV2({ p, date, base, work, out, mp3, manifest, f }).catch((e) => { console.warn('short v2 failed, v1 instead:', e.message); return null; });
    if (v2) {
      const probe = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v2.mp4]).toString().trim());
      const meta = { v: 2, style: 'v2', accent: v2.accent, hook: v2.hook, date, edition, audio: p.file, duration: Math.round(probe * 10) / 10, bytes: fs.statSync(v2.mp4).size,
        video: `shorts/${date}.mp4`, cover: `shorts/${date}.jpg`, generated: new Date().toISOString(), ...postText({ date, edition, heads: p.heads, when, v2: true }) };
      fs.writeFileSync(path.join(out, `${date}.json`), JSON.stringify(meta, null, 2));
      fs.rmSync(work, { recursive: true, force: true });
      console.log(`short v2 for ${date}: ${meta.duration}s, ${(meta.bytes / 1e6).toFixed(1)} MB -> ${v2.mp4}`);
      return;
    }
    console.log('short v2: pictures not ready, v1');
  }
  // frames: one per caption line, then the end card
  const motion = hasMotion();
  CLEAR = motion;
  C = motion ? DAY : NIGHT;
  const list = [];
  let n = 0;
  for (const s of p.segs) {
    for (const ln of s.lines) {
      const file = path.join(work, `f${String(++n).padStart(3, '0')}.png`);
      await render(s.lane ? laneFrame({ when, index: s.lane.index, label: s.lane.label, headline: s.lane.headline, line: ln.text }) : introFrame({ when, edition, line: ln.text }), file, f);
      list.push({ file, dur: ln.dur });
    }
  }
  const mainSeconds = list.reduce((a, x) => a + x.dur, 0);   // the takeaways: morning sky; everything after: night sky
  C = NIGHT;
  // the ending: the spoken outro over its three cards, or (no outro clips) the silent end card
  const outro = await outroAudio({ work, outDir: out, base, voice: manifest.voice || 'neha', pace: manifest.pace || 1.4 });
  let total = p.duration - END_SECONDS;
  if (outro) {
    for (const [k, o] of outro.entries()) {
      const file = path.join(work, `outro-${o.kind}.png`);
      await render(outroFrame({ when, kind: o.kind, also: o.also }), file, f);
      const dur = o.dur + (k === 0 ? OUTRO_GAP : 0) + (k === outro.length - 1 ? 0.8 : 0);   // a breath before, a beat after
      list.push({ file, dur });
      total += dur;
    }
  } else {
    const endFile = path.join(work, 'end.png');
    await render(endFrame({ when }), endFile, f);
    list.push({ file: endFile, dur: END_SECONDS });
    total += END_SECONDS;
  }
  const last = list[list.length - 1].file;
  fs.writeFileSync(path.join(work, 'frames.txt'), list.map((x) => `file '${x.file}'\nduration ${x.dur.toFixed(3)}`).join('\n') + `\nfile '${last}'\n`);

  // audio: the chosen sections, then the outro clips (inputs 2..), all at one format, padded to the video's length
  const norm = 'aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono';
  const trims = p.segs.map((s, i) => `[1:a]atrim=start=${s.start.toFixed(3)}:end=${s.end.toFixed(3)},asetpts=PTS-STARTPTS,${norm}[a${i}]`);
  const labels = p.segs.map((_, i) => `[a${i}]`);
  if (outro) {
    trims.push(`aevalsrc=0:d=${OUTRO_GAP}:s=44100,${norm}[gap]`);
    labels.push('[gap]');
    outro.forEach((o, k) => { trims.push(`[${k + 2}:a]${norm},volume=4dB,alimiter=limit=0.97[o${k}]`); labels.push(`[o${k}]`); });   // the outro clips come out ~4 dB quieter than the day's narration
  }
  fs.mkdirSync(out, { recursive: true });
  const mp4 = path.join(out, `${date}.mp4`);
  const audioIn = ['-f', 'concat', '-safe', '0', '-i', path.join(work, 'frames.txt'), '-i', mp3, ...(outro ? outro.flatMap((o) => ['-i', o.file]) : [])];
  if (motion) {
    // the opener (sped up), then the frames over the morning sky (the takeaways) and the night sky (the outro); the voice
    // starts as the opener fades into the first frame
    // a dip through black between the opener and the first frame (concat, not xfade: GitHub's older ffmpeg refused xfade's
    // inputs as "not a constant frame rate" on 2026-11-26, though this Mac's ffmpeg accepted them)
    const X = 0.35, shift = OPENER_SECONDS, nIn = 2 + (outro ? outro.length : 0), iO = nIn, iM = nIn + 1, iN = nIn + 2;
    const prep = 'scale=1080:1920:flags=lanczos,setsar=1,fps=30';
    const video = [
      `[${iO}:v]setpts=PTS/${(8 / OPENER_SECONDS).toFixed(4)},${prep},trim=0:${OPENER_SECONDS},setpts=PTS-STARTPTS,format=yuv420p,fade=t=out:st=${(OPENER_SECONDS - X).toFixed(2)}:d=${X}[op]`,
      `[${iM}:v]${prep},trim=0:${mainSeconds.toFixed(3)},setpts=PTS-STARTPTS[bm]`,
      `[${iN}:v]${prep},trim=0:${(total - mainSeconds).toFixed(3)},setpts=PTS-STARTPTS[bn]`,
      '[bm][bn]concat=n=2:v=1:a=0[bg]', '[0:v]fps=30,format=rgba[fr]', `[bg][fr]overlay=0:0:shortest=1,format=yuv420p,fade=t=in:st=0:d=${X}[main]`,
      '[op][main]concat=n=2:v=1:a=0[vout]',
    ];
    const ms = Math.round(shift * 1000);
    const join = labels.join('') + `concat=n=${labels.length}:v=0:a=1,adelay=${ms}:all=1,apad=whole_dur=${(total + shift).toFixed(3)}[aout]`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...audioIn, '-i', path.join(MOTION, 'opener.mp4'), '-stream_loop', '-1', '-i', path.join(MOTION, 'morning.mp4'), '-stream_loop', '-1', '-i', path.join(MOTION, 'night.mp4'),
      '-filter_complex', `${trims.join(';')};${join};${video.join(';')}`, '-map', '[vout]', '-map', '[aout]',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-t', (total + shift).toFixed(3), '-movflags', '+faststart', mp4]);
    // the cover: the first takeaway's frame, over the sky
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (shift + X + list[0].dur + 0.2).toFixed(3), '-i', mp4, '-frames:v', '1', '-q:v', '3', path.join(out, `${date}.jpg`)]);
    total += shift;
  } else {
    const join = labels.join('') + `concat=n=${labels.length}:v=0:a=1,apad=whole_dur=${total.toFixed(3)}[aout]`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...audioIn,
      '-filter_complex', `${trims.join(';')};${join}`, '-map', '0:v', '-map', '[aout]',
      '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-tune', 'stillimage',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-t', total.toFixed(3), '-movflags', '+faststart', mp4]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', list[Math.min(1, list.length - 1)].file, '-q:v', '3', path.join(out, `${date}.jpg`)]);
  }
  const probe = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4]).toString().trim());
  const meta = { v: 1, date, edition, audio: p.file, duration: Math.round(probe * 10) / 10, bytes: fs.statSync(mp4).size,
    video: `shorts/${date}.mp4`, cover: `shorts/${date}.jpg`, generated: new Date().toISOString(), ...postText({ date, edition, heads: p.heads, when }) };
  fs.writeFileSync(path.join(out, `${date}.json`), JSON.stringify(meta, null, 2));
  fs.rmSync(work, { recursive: true, force: true });
  console.log(`short for ${date}: ${meta.duration}s, ${(meta.bytes / 1e6).toFixed(1)} MB, ${list.length} frames, ${outro ? 'spoken outro' : 'silent end card'} -> ${mp4}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error('short failed:', e.message); process.exit(1); });
}

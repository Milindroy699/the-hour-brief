// The conversation episode (owner, 2026-12-31: "improve the podcast to a conversation between the male and the female where the top
// stories are discussed with its implications and impact and second order effects"): Asha and Arjun, our two free AI voices.
// Script: social/talk/<date>.json (README there). Free: made on GitHub (talk.yml), or on a Mac with KOKORO_DIR and KOKORO_PYTHON (lively.py).
//   node talk.mjs --stories DATE           the day's stories in full, to write from
//   node talk.mjs --check DATE             the script is sound (who speaks, length, every figure is in the edition)
//   node talk.mjs --make DATE --out DIR    DIR/<date>.mp3 and DIR/<date>.json (chapters)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import * as cheerio from 'cheerio';
import { VOICES, sayable } from './kokoro.mjs';
import { withSounds } from './said.mjs';
import { silenceWav } from './wav.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
export const HOSTS = ['asha', 'arjun'];
// Feeling (owner, 2026-12-31: "modulation, loudness, excitement and energy to vary, pitch to change as well"): a mood in square brackets,
// at the start of a line or of any sentence in it, holds until the next one. speed ×, pitch in semitones, range = how far the melody
// swings, db = louder or softer, pause = the breath before it. lively.py does the moving.
export const MOODS = {
  plain: { speed: 1, pitch: 0, range: 1.15, db: 0, pause: 0.2 },
  excited: { speed: 1.09, pitch: 1.9, range: 1.4, db: 2.5, pause: 0.12 },
  curious: { speed: 1.02, pitch: 1.1, range: 1.35, db: 0.3, pause: 0.22 },
  warm: { speed: 0.98, pitch: 0.5, range: 1.25, db: 0, pause: 0.22 },
  firm: { speed: 0.96, pitch: -0.2, range: 1.3, db: 1.8, pause: 0.3 },
  serious: { speed: 0.93, pitch: -1.1, range: 1, db: -0.8, pause: 0.38 },
  quiet: { speed: 0.9, pitch: -0.6, range: 0.95, db: -3.5, pause: 0.42 },
};
const TAG = /\[([a-z]+)\]\s*/g;
export const plain = (t) => String(t).replace(TAG, '');
export function pieces(text) {      // "[firm] One. [quiet] Two." -> [{ mood, text }]; no mood given: a question is curious, an exclamation excited
  const out = []; let mood = '', at = 0; const put = (s) => { s = s.trim(); if (s) out.push({ mood: mood || (/!$/.test(s) ? 'excited' : /\?$/.test(s) ? 'curious' : 'plain'), text: s }); };
  for (const m of String(text).matchAll(TAG)) { put(text.slice(at, m.index)); mood = m[1]; at = m.index + m[0].length; }
  put(String(text).slice(at)); return out;
}
// our hosts' own names, exactly: AA-sha, UR-joon (the voice said "uh-SHAH" and "AH-jun"; owner, 2026-12-31)
export const named = (t) => t.replace(/\bAsha\b/g, '{Asha|ˈɑːʃɑː}').replace(/\bArjun\b/g, '{Arjun|ˈʌɾdʒʊn}');
const PROSODY = { asha: 'af_heart:0.5', arjun: 'am_fenrir:0.4' };
const PACE = { asha: 1.08, arjun: 1.06 }, SIDE = { asha: 0.42, arjun: 0.58 };      // a little apart, as two people at a table
const longDay = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
// said every day, word for word: who is talking, and what this is not
export const opening = (date) => [['asha', `[excited] It's ${longDay(date)}. This is The Hour Brief! [warm] I'm Asha.`], ['arjun', "[excited] And I'm Arjun! [warm] We're both AI voices, talking through stories from today's edition."]];
export const CLOSING = [['arjun', "[warm] That's The Hour Brief. Every story we discussed, with its source, is in the free app and at the hour brief dot com."], ['asha', "[plain] This is analysis, not financial advice. [excited] See you tomorrow!"]];

export function stories(html) {
  const $ = cheerio.load(html), out = {};
  $('.item[data-story-id]').each((_, el) => { const x = $(el).clone(); x.find('button, .votes, .vote-count, script, style').remove(); out[$(el).attr('data-story-id')] = x.text().replace(/\s+/g, ' ').trim(); });
  return out;
}
const figures = (t) => (String(t).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => String(Number(n.replace(/,/g, ''))));
const ADVICE = /\b(you should (buy|sell|invest)|we recommend|buy (the|this) (stock|dip)|sell your|guaranteed|will definitely|sure to (rise|fall))\b/i;
export function check(s, html) {
  const bad = [], st = stories(html), used = new Set(); const moods = {}; let words = 0, turns = 0, last = '', run = 0; const count = { asha: 0, arjun: 0 };
  if (!s.title || s.title.length > 90) bad.push('title: missing, or over 90 characters');
  if (!Array.isArray(s.parts) || s.parts.length < 3 || s.parts.length > 7) return [...bad, 'parts: 3 to 7 of them'];
  s.parts.forEach((p, i) => {
    const at = `part ${i + 1}`, ids = p.stories || [];
    if (!p.label || p.label.length > 60) bad.push(`${at}: a label of up to 60 characters (the chapter's name)`);
    ids.forEach((id) => { if (!st[id]) bad.push(`${at}: no story ${id} in this edition`); used.add(id); });
    if (!ids.length && i !== s.parts.length - 1) bad.push(`${at}: which stories is it about`);
    const have = new Set(figures((ids.length ? ids : [...used]).map((id) => st[id] || '').join(' ')));
    (p.lines || []).forEach(([who, raw], k) => { const text = plain(raw);
      const l = `${at}, line ${k + 1}`;
      if (!HOSTS.includes(who)) return bad.push(`${l}: who is "${who}"`);
      run = who === last ? run + 1 : 1; last = who; if (run > 2) bad.push(`${l}: ${who} speaks three times in a row`);
      pieces(raw).forEach((x) => { if (!MOODS[x.mood]) bad.push(`${l}: no mood called "${x.mood}" (${Object.keys(MOODS).join(', ')})`); moods[x.mood] = (moods[x.mood] || 0) + 1; });
      const n = String(text).split(/\s+/).length; words += n; turns++; count[who] += n;
      if (n > 65) bad.push(`${l}: ${n} words in one go (65 at most)`);
      figures(text).forEach((f) => { if (!have.has(f)) bad.push(`${l}: the figure ${f} is not in the stories of this part`); });
      if (ADVICE.test(text)) bad.push(`${l}: sounds like advice or a promise`);
      if (/[—<>*_#]|https?:/.test(text)) bad.push(`${l}: signs a voice can't say`);
    });
  });
  if (words < 750 || words > 1500) bad.push(`${words} words in all (750 to 1500, about 5 to 10 minutes)`);
  const share = count.asha / (words || 1); if (share < 0.35 || share > 0.65) bad.push(`Asha has ${Math.round(share * 100)}% of the words (35 to 65)`);
  const said = Object.values(moods).reduce((a, b) => a + b, 0);
  if (Object.keys(moods).length < 5) bad.push(`only ${Object.keys(moods).length} moods: use at least 5, or it sounds flat`);
  Object.entries(moods).forEach(([m, n]) => { if (n / said > 0.4) bad.push(`${m} is ${Math.round(100 * n / said)}% of it: 40% at most, or it stops meaning anything`); });
  if (turns < 30) bad.push(`${turns} turns: more back and forth (30 at least)`);
  return bad;
}

export async function speak(P, tmp, procs = Number(process.env.TALK_PROCS) || 2) {
  const home = process.env.KOKORO_DIR || path.join(os.homedir(), '.cache', 'kokoro'), here = import.meta.dirname;
  const items = P.map((p) => { const m = MOODS[p.mood]; return { text: withSounds(named(sayable(p.text))), out: p.raw, voice: VOICES[p.who], prosody: PROSODY[p.who], speed: PACE[p.who] * m.speed, pitch: m.pitch, range: m.range, db: m.db }; });
  await Promise.all(Array.from({ length: procs }, (_, k) => new Promise((ok, no) => {
    const job = path.join(tmp, `job-${k}.json`); fs.writeFileSync(job, JSON.stringify({ model: path.join(home, 'kokoro-v1.0.onnx'), voices: path.join(home, 'voices-v1.0.bin'), items: items.filter((_, i) => i % procs === k) }));
    const c = spawn(process.env.KOKORO_PYTHON || 'python3', [path.join(here, 'lively.py'), job], { stdio: ['ignore', 'inherit', 'inherit'] }); c.on('error', no); c.on('close', (x) => (x ? no(new Error(`lively.py ended with ${x}`)) : ok()));
  })));
  for (const p of P) { const r = SIDE[p.who]; execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', '-i', p.raw, '-af', `aresample=44100,pan=stereo|c0=${(2 * (1 - r)).toFixed(2)}*c0|c1=${(2 * r).toFixed(2)}*c0`, p.f]); }
}
export async function make(s, date, dir) {
  const ff = (a) => execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', ...a], { stdio: ['ignore', 'inherit', 'inherit'] });
  const secs = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]).toString());
  const parts = [{ label: 'Welcome', lines: opening(date) }, ...s.parts, { label: 'Goodbye', lines: CLOSING }];
  const L = parts.flatMap((p, i) => p.lines.map(([who, text], k) => ({ who, text, i, first: k === 0 })));
  const P = L.flatMap((l, n) => pieces(l.text).map((x, k) => ({ ...x, who: l.who, n, k })));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-talk-')), list = [], cues = []; let at = 0;
  P.forEach((p, i) => { p.raw = path.join(tmp, `p${i}.raw.wav`); p.f = path.join(tmp, `p${i}.wav`); });
  await speak(P, tmp);
  const gap = (g) => { const raw = path.join(tmp, `g${g}.raw.wav`), f = path.join(tmp, `g${g}.wav`); if (!fs.existsSync(f)) { fs.writeFileSync(raw, silenceWav(g)); ff(['-i', raw, '-ar', '44100', '-ac', '2', f]); } list.push(`file '${f}'`); at += g; };
  L.forEach((l, n) => {
    const mine = P.filter((p) => p.n === n);
    const prev = L[n - 1];
    // a new subject gets a breath; a quick reaction comes quickly; the same person going on, a short pause
    if (prev) gap(l.first ? 0.95 : prev.who === l.who ? 0.3 : plain(l.text).split(/\s+/).length <= 7 ? 0.14 : /\?$/.test(prev.text) ? 0.32 : 0.22);
    if (l.first) cues.push({ label: parts[l.i].label, stories: parts[l.i].stories || [], start: Math.round(at * 100) / 100 });
    mine.forEach((p) => { if (p.k) gap(MOODS[p.mood].pause); list.push(`file '${p.f}'`); at += secs(p.f); });
  });
  fs.writeFileSync(path.join(tmp, 'l.txt'), list.join('\n')); fs.mkdirSync(dir, { recursive: true });
  // one volume for the whole episode, so the loud and the soft moments stay (a levelling filter would flatten them again)
  const loud = Number(/I:\s*(-[\d.]+) LUFS[\s\S]*$/.exec(spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'l.txt'), '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }).stderr.split('Summary:').pop())[1]);
  const mp3 = path.join(dir, `${date}.mp3`);
  ff(['-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'l.txt'), '-af', `volume=${(-16 - loud).toFixed(2)}dB,alimiter=limit=0.84:level=false`, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '96k', '-metadata', `title=${s.title}`, '-metadata', 'artist=The Hour Brief', mp3]);
  const out = { v: 1, date, title: s.title, duration: Math.round(secs(mp3) * 10) / 10, bytes: fs.statSync(mp3).size, voices: HOSTS, cues };
  fs.writeFileSync(path.join(dir, `${date}.json`), JSON.stringify(out, null, 1)); fs.rmSync(tmp, { recursive: true, force: true });
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, date = arg('--stories') || arg('--check') || arg('--make');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('--stories, --check or --make with a date'); process.exit(2); }
  const html = fs.readFileSync(path.join(ROOT, `archive/${date}.html`), 'utf8');
  if (arg('--stories')) for (const [id, t] of Object.entries(stories(html))) console.log(`${id}: ${t}\n`);
  else {
    const s = JSON.parse(fs.readFileSync(arg('--script', path.join(ROOT, `social/talk/${date}.json`)), 'utf8')), bad = check(s, html);
    if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
    if (arg('--check')) console.log('OK'); else { const o = await make(s, date, path.resolve(arg('--out', 'out/talk'))); console.log(`${(o.duration / 60).toFixed(1)} minutes, ${(o.bytes / 1e6).toFixed(1)} MB`); }
  }
}

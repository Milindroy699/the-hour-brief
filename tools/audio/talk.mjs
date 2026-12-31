// The conversation episode (owner, 2026-12-31: "improve the podcast to a conversation between the male and the female where the top
// stories are discussed with its implications and impact and second order effects"): Asha and Arjun, our two free AI voices.
// Script: social/talk/<date>.json (README there). Free: made on the machine itself (kokoro.mjs).
//   node talk.mjs --stories DATE           the day's stories in full, to write from
//   node talk.mjs --check DATE             the script is sound (who speaks, length, every figure is in the edition)
//   node talk.mjs --make DATE --out DIR    DIR/<date>.mp3 and DIR/<date>.json (chapters)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as cheerio from 'cheerio';
import { kokoroAll } from './kokoro.mjs';
import { silenceWav } from './wav.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
export const HOSTS = ['asha', 'arjun'];
const PACE = { asha: 1.08, arjun: 1.06 }, SIDE = { asha: 0.42, arjun: 0.58 };      // a little apart, as two people at a table
const longDay = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
// said every day, word for word: who is talking, and what this is not
export const opening = (date) => [['asha', `It's ${longDay(date)}. This is The Hour Brief. I'm Asha.`], ['arjun', "And I'm Arjun. We're both AI voices, talking through stories from today's edition."]];
export const CLOSING = [['arjun', "That's The Hour Brief. Every story we discussed, with its source, is in the free app and at the hour brief dot com."], ['asha', "This is analysis, not financial advice. See you tomorrow."]];

export function stories(html) {
  const $ = cheerio.load(html), out = {};
  $('.item[data-story-id]').each((_, el) => { const x = $(el).clone(); x.find('button, .votes, .vote-count, script, style').remove(); out[$(el).attr('data-story-id')] = x.text().replace(/\s+/g, ' ').trim(); });
  return out;
}
const figures = (t) => (String(t).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => String(Number(n.replace(/,/g, ''))));
const ADVICE = /\b(you should (buy|sell|invest)|we recommend|buy (the|this) (stock|dip)|sell your|guaranteed|will definitely|sure to (rise|fall))\b/i;
export function check(s, html) {
  const bad = [], st = stories(html), used = new Set(); let words = 0, turns = 0, last = '', run = 0; const count = { asha: 0, arjun: 0 };
  if (!s.title || s.title.length > 90) bad.push('title: missing, or over 90 characters');
  if (!Array.isArray(s.parts) || s.parts.length < 3 || s.parts.length > 7) return [...bad, 'parts: 3 to 7 of them'];
  s.parts.forEach((p, i) => {
    const at = `part ${i + 1}`, ids = p.stories || [];
    if (!p.label || p.label.length > 60) bad.push(`${at}: a label of up to 60 characters (the chapter's name)`);
    ids.forEach((id) => { if (!st[id]) bad.push(`${at}: no story ${id} in this edition`); used.add(id); });
    if (!ids.length && i !== s.parts.length - 1) bad.push(`${at}: which stories is it about`);
    const have = new Set(figures((ids.length ? ids : [...used]).map((id) => st[id] || '').join(' ')));
    (p.lines || []).forEach(([who, text], k) => {
      const l = `${at}, line ${k + 1}`;
      if (!HOSTS.includes(who)) return bad.push(`${l}: who is "${who}"`);
      run = who === last ? run + 1 : 1; last = who; if (run > 2) bad.push(`${l}: ${who} speaks three times in a row`);
      const n = String(text).split(/\s+/).length; words += n; turns++; count[who] += n;
      if (n > 65) bad.push(`${l}: ${n} words in one go (65 at most)`);
      figures(text).forEach((f) => { if (!have.has(f)) bad.push(`${l}: the figure ${f} is not in the stories of this part`); });
      if (ADVICE.test(text)) bad.push(`${l}: sounds like advice or a promise`);
      if (/[—<>*_#]|https?:/.test(text)) bad.push(`${l}: signs a voice can't say`);
    });
  });
  if (words < 750 || words > 1500) bad.push(`${words} words in all (750 to 1500, about 5 to 10 minutes)`);
  const share = count.asha / (words || 1); if (share < 0.35 || share > 0.65) bad.push(`Asha has ${Math.round(share * 100)}% of the words (35 to 65)`);
  if (turns < 30) bad.push(`${turns} turns: more back and forth (30 at least)`);
  return bad;
}

export async function make(s, date, dir) {
  const ff = (a) => execFileSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', ...a], { stdio: ['ignore', 'inherit', 'inherit'] });
  const secs = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f]).toString());
  const parts = [{ label: 'Welcome', lines: opening(date) }, ...s.parts, { label: 'Goodbye', lines: CLOSING }];
  const L = parts.flatMap((p, i) => p.lines.map(([who, text], k) => ({ who, text, i, first: k === 0 })));
  for (const who of HOSTS) { const mine = L.filter((l) => l.who === who), w = await kokoroAll(mine.map((l) => l.text), { voice: who, speed: PACE[who] }); mine.forEach((l, k) => { l.wav = w[k]; }); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-talk-')), list = [], cues = []; let at = 0;
  const gap = (g) => { const raw = path.join(tmp, `g${g}.raw.wav`), f = path.join(tmp, `g${g}.wav`); if (!fs.existsSync(f)) { fs.writeFileSync(raw, silenceWav(g)); ff(['-i', raw, '-ar', '44100', '-ac', '2', f]); } list.push(`file '${f}'`); at += g; };
  L.forEach((l, n) => {
    const raw = path.join(tmp, `${n}.raw.wav`), f = path.join(tmp, `${n}.wav`), r = SIDE[l.who]; fs.writeFileSync(raw, l.wav);
    // both voices equally loud, each slightly to its own side
    ff(['-i', raw, '-af', `loudnorm=I=-18:TP=-2:LRA=11,aresample=44100,pan=stereo|c0=${(2 * (1 - r)).toFixed(2)}*c0|c1=${(2 * r).toFixed(2)}*c0`, f]);
    const prev = L[n - 1];
    // a new subject gets a breath; a quick reaction comes quickly; the same person going on, a short pause
    if (prev) gap(l.first ? 0.95 : prev.who === l.who ? 0.3 : l.text.split(/\s+/).length <= 7 ? 0.14 : /\?$/.test(prev.text) ? 0.32 : 0.22);
    if (l.first) cues.push({ label: parts[l.i].label, stories: parts[l.i].stories || [], start: Math.round(at * 100) / 100 });
    list.push(`file '${f}'`); at += secs(f);
  });
  fs.writeFileSync(path.join(tmp, 'l.txt'), list.join('\n')); fs.mkdirSync(dir, { recursive: true });
  const mp3 = path.join(dir, `${date}.mp3`);
  ff(['-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'l.txt'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '96k', '-metadata', `title=${s.title}`, '-metadata', 'artist=The Hour Brief', mp3]);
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

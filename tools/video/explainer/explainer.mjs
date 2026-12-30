// The daily explainer (owner, 2026-12-29): the day's biggest story as a ~20-second illustrated video. It replaces the
// "3 headlines that matter" Reel: same files on R2 (shorts/<date>.mp4/.jpg/.json), so Instagram, YouTube, the Telegram message
// for X and the app all follow it. The script, social/explainer/<date>.json, is written each morning by the "Explainer writer"
// task (format: social/explainer/README.md); the voice is that story's part of the morning recording, so nothing is paid for.
//
//   node explainer.mjs --check  DATE            is the script right? (needs only `npm ci` in tools/audio and tools/video)
//   node explainer.mjs --frames DATE [--out F]  one picture with the middle of every scene, to look at (no ffmpeg needed)
//   short.mjs calls make() for the video itself.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { Worker, isMainThread, workerData } from 'node:worker_threads';
import { Resvg } from '@resvg/resvg-js';
import { buildUnits } from '../../audio/script.mjs';
import { frame, GRAIN, SPEC, LOOKS, END } from './scenes.mjs';
import { fontFiles, missing } from './text.mjs';
import { makeSound } from './sound.mjs';
import { planEditorial } from '../editorial/timing.mjs';
import { keySpan } from '../editorial/layout.mjs';

const REPO = path.resolve(import.meta.dirname, '../../..');
const run = promisify(execFile), FPS = 30, W = 1080, H = 1920;
export const scriptPath = (date) => path.join(REPO, 'social', 'explainer', `${date}.json`);
const norm = (s) => String(s || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const ENT = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ({ amp: '&', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', mdash: '—', ndash: '–', nbsp: ' ', quot: '"', lt: '<', gt: '>', eacute: 'é', rarr: '→', euro: '€', pound: '£' })[e.toLowerCase()] ?? m));

export const plain = (h) => ENT(h).replace(/\s+/g, ' ').trim();
// the story as published: what is spoken, and everything written about it (every figure in the video must be in there)
export function storyOf(html, id) {
  const u = buildUnits(html, 'quick').find((x) => x.id === `story:${id}`), f = buildUnits(html, 'full').find((x) => x.id === `story:${id}`);
  if (!u) return null;
  const k = html.indexOf(`data-story-id="${id}"`), next = html.indexOf('data-story-id="', k + 20), part = html.slice(k, next > 0 ? next : k + 12000);
  const sources = [...part.matchAll(/class="src"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => norm(ENT(m[1])).replace(/→/g, '').trim());
  return { say: norm(u.text), rawSay: u.text.replace(/\s+/g, ' ').trim(), all: norm(`${u.text} ${f ? f.text : ''} ${ENT(part)}`), sources: sources.join(' | '), title: u.title };
}

// ---- the check ----
const WORDS = { 50: ['half'], 33.3: ['one-third', 'a third'], 66.7: ['two-thirds'], 25: ['a quarter', 'one-quarter'], 75: ['three-quarters', 'three quarters'] };
export function check(s, html, date, strict = false, lean = false) {   // lean: the plain look's headlines (h) are not needed (highlights)
           // strict: also what only the 3D look needs (the writer's check)
  const bad = [], err = (m) => bad.push(m);
  if (!s || typeof s !== 'object') return ['not a JSON object'];
  if (s.date !== date) err(`date must be ${date}`);
  const st = storyOf(html, s.story);
  if (!st) return [...bad, `story "${s.story}" is not in the ${date} edition`];
  const nums = new Set((st.all.match(/\d[\d,]*(\.\d+)?/g) || []).map((x) => x.replace(/,/g, '').replace(/\.$/, ''))), low = st.all.toLowerCase();
  const text = (v, max, where) => {
    if (typeof v !== 'string') { err(`${where}: text expected`); return; }
    if (v.length > max) err(`${where}: ${v.length} characters, at most ${max}: "${v}"`);
    if (/<|>|&\w+;/.test(v)) err(`${where}: plain text only: "${v}"`);
    const no = missing(v); if (no.length) err(`${where}: the fonts can't draw ${no.join(' ')}`);
    for (const n of v.match(/\d[\d,]*(\.\d+)?/g) || []) if (!nums.has(n.replace(/,/g, ''))) err(`${where}: ${n} is not in the story: "${v}"`);
  };
  const named = (v, where) => { const w = norm(v).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 2 && !['the', 'and'].includes(x)); if (w.length && !w.some((x) => low.includes(x.replace(/s$/, '')))) err(`${where}: "${v}" is not named in the story`); };
  text(s.title ?? '', 60, 'title'); text(s.ask ?? '', 48, 'ask'); text(s.source ?? '', 60, 'source'); text(s.caption ?? '', 320, 'caption'); text(s.x ?? '', 180, 'x');
  for (const k of ['title', 'ask', 'source', 'caption', 'x']) if (!s[k]) err(`${k} is missing`);
  if (s.ask && !/\?$/.test(s.ask)) err('ask must be a question');
  if (s.source && !st.sources.toLowerCase().split(/[^\p{L}\p{N}]+/u).some((w) => w.length > 2 && s.source.toLowerCase().includes(w))) err(`source "${s.source}" is not one of the story's sources (${st.sources})`);
  if (!Array.isArray(s.tags) || s.tags.length > 4 || s.tags.some((t) => !/^[A-Za-z][A-Za-z0-9]{1,24}$/.test(t))) err('tags: up to 4 words, letters and digits only, no #');
  const sc = Array.isArray(s.scenes) ? s.scenes : [];
  if (sc.length < 4 || sc.length > 8) err(`scenes: ${sc.length}, must be 4 to 8`);
  const said = norm(sc.map((x) => x.say).join(' '));
  if (said !== st.say) { let i = 0; while (i < said.length && said[i] === st.say[i]) i++; err(`the "say" parts joined with spaces must be exactly the narration.\n    differs at: "${st.say.slice(Math.max(0, i - 20), i + 40)}"\n    you have:   "${said.slice(Math.max(0, i - 20), i + 40)}"\n    narration:  ${st.rawSay}`); }
  const field = (v, rule, where) => {
    const need = typeof rule === 'string' && rule.endsWith('!'), max = parseInt(rule, 10);
    if (rule === 'look') { for (const [k, x] of Object.entries(v || {})) if (!LOOKS[k] || !LOOKS[k].includes(x)) err(`${where}.${k}: one of ${LOOKS[k] ? LOOKS[k].join(', ') : 'unknown field'}`); return; }
    if (rule === 'bool') { if (v !== undefined && typeof v !== 'boolean') err(`${where}: true or false`); return; }
    if (rule === 1 && where.endsWith('.tone')) { if (v !== undefined && !['good', 'bad', 'gold', 'violet'].includes(v)) err(`${where}: good, bad, gold or violet`); return; }
    if (rule === 'num') { if (typeof v !== 'number' || !(v > 0)) { err(`${where}: a number above 0`); return; } const ws = WORDS[v] || []; if (!nums.has(String(v)) && !ws.some((w) => low.includes(w))) err(`${where}: ${v} is not in the story`); return; }
    if (Array.isArray(rule) && (typeof rule[0] === 'object' || (typeof rule[0] === 'string' && typeof rule[1] === 'number'))) {
      const [r, lo, hi] = rule; if (v === undefined && lo === 0) return;
      if (!Array.isArray(v) || v.length < lo || v.length > hi) { err(`${where}: a list of ${lo} to ${hi}`); return; }
      v.forEach((x, i) => (typeof r === 'object' ? obj(x, r, `${where}[${i}]`) : field(x, r, `${where}[${i}]`))); return;
    }
    if (Array.isArray(rule)) { if (!rule.includes(v)) err(`${where}: one of ${rule.filter(Boolean).join(', ')}`); return; }
    if (typeof rule === 'object') { obj(v, rule, where); return; }
    if (v === undefined || v === '') { if (need) err(`${where} is missing`); return; }
    text(v, max, where); if (/\.(name|who)$/.test(where)) named(v, where);
  };
  const obj = (v, spec, where) => { if (!v || typeof v !== 'object') { err(`${where} is missing`); return; } for (const [k, r] of Object.entries(spec)) field(v[k], r, `${where}.${k}`); for (const k of Object.keys(v)) if (!(k in spec) && !['say', 'h', 'art', 'key'].includes(k)) err(`${where}.${k}: not a field here (${Object.keys(spec).join(', ')})`); };
  sc.forEach((x, i) => {
    const w = `scene ${i + 1}`;
    if (!x || !SPEC[x.art]) { err(`${w}: art must be one of ${Object.keys(SPEC).join(', ')}`); return; }
    if (typeof x.say !== 'string' || x.say.length < 14 || x.say.length > 90) err(`${w}.say: 14 to 90 characters (it is ${String(x.say || '').length}), so the scene lasts about 1.5 to 5 seconds`);
    if (lean && x.h === undefined) { /* only the plain look shows them */ } else if (!Array.isArray(x.h) || x.h.length !== 2) err(`${w}.h: two lines`); else x.h.forEach((l, k) => { text(l, 24, `${w}.h[${k}]`); if (!l) err(`${w}.h[${k}] is empty`); });
    obj(x, SPEC[x.art], w);
    if (x.key !== undefined || strict) {
      if (typeof x.key !== 'string' || !x.key) err(`${w}.key is missing: 1 to 3 words of "say" to show very big`);
      else if (x.key.length > 18 || x.key.split(/\s+/).length > 3) err(`${w}.key: at most 3 words and 18 characters: "${x.key}"`);
      else if (!keySpan(String(x.say).split(/\s+/), x.key)) err(`${w}.key: "${x.key}" is not in its "say", word for word`);
      else if ([x.stamp, x.value, x.big, x.show].some((v) => v && norm(v).toLowerCase() === norm(x.key).toLowerCase())) err(`${w}.key: "${x.key}" is already on the drawing, pick other words`);
    }
    if (x.art === 'share' && !x.big && !nums.has(String(x.pct))) err(`${w}.big is needed: the story says it in words, so ${x.pct}% must not be shown`);
    if (x.art === 'quote' && x.text && !st.all.toLowerCase().includes(norm(x.text).toLowerCase().replace(/[.,]$/, ''))) err(`${w}.text: a quote must be word for word from the story`);
    if (i && sc[i - 1].art === x.art) err(`${w}: the same drawing twice in a row`);
  });
  if (new Set(sc.map((x) => x && x.art)).size < Math.min(4, sc.length)) err('use at least 4 different drawings');
  return bad;
}

// ---- timing: the recording has no word times, so each phrase gets time by its length, then moves to the pause nearest to it ----
const weight = (t) => [...t].reduce((a, c) => a + (/\d/.test(c) ? 2.4 : /[%$€£₹]/.test(c) ? 7 : 1), 0) + (/[.!?]["”’]?$/.test(t) ? 5 : /[,;:]$/.test(t) ? 3 : 0);
export function phrases(say, max = 50) {
  const parts = say.split(/(?<=[.,;:!?]["”’]?)\s+/), out = [];
  for (const p of parts) { if (out.length && (out[out.length - 1] + ' ' + p).length <= 30) out[out.length - 1] += ' ' + p; else out.push(p); }
  return out.flatMap((p) => { if (p.length <= max) return [p]; const n = Math.ceil(p.length / max), w = p.split(' '), L = ['']; for (const x of w) { const c = L[L.length - 1]; if (c && (c + ' ' + x).length > Math.max(p.length / n + 5, 18) && L.length < n) L.push(x); else L[L.length - 1] = c ? c + ' ' + x : x; } return L; });
}
export function align(list, total, pauses) {
  const ws = list.map(weight), sum = ws.reduce((a, b) => a + b, 0), edge = [0];
  for (const w of ws) edge.push(edge[edge.length - 1] + w / sum * total);
  const fixed = new Map([[0, 0], [list.length, total]]), left = [...pauses];
  let from = 0;
  for (let i = 1; i < list.length; i++) {
    if (!/[.,;:!?]["”’]?$/.test(list[i - 1])) continue;
    const a = fixed.get(from), rest = ws.slice(from).reduce((x, y) => x + y, 0), est = a + ws.slice(from, i).reduce((x, y) => x + y, 0) / rest * (total - a);
    const near = left.filter((p) => p > a + 0.5 && Math.abs(p - est) < 0.9).sort((x, y) => Math.abs(x - est) - Math.abs(y - est))[0];
    if (near !== undefined) { fixed.set(i, near); from = i; }
  }
  const ks = [...fixed.keys()].sort((a, b) => a - b), out = [];
  for (let k = 0; k + 1 < ks.length; k++) { const [i, j] = [ks[k], ks[k + 1]], a = fixed.get(i), span = fixed.get(j) - a, tot = ws.slice(i, j).reduce((x, y) => x + y, 0); let acc = 0; for (let n = i; n < j; n++) { out.push({ text: list[n], start: a + acc / tot * span, end: a + (acc + ws[n]) / tot * span }); acc += ws[n]; } }
  return out;
}
export function planOf(s, rawSay, voice, pauses = []) {
  // the captions show the page's own punctuation (curly quotes), whatever the script typed
  let at = 0; const scenes = s.scenes.map((x) => { const say = rawSay.slice(at, at + norm(x.say).length); at += say.length + 1; return { ...x, ph: phrases(say) }; });
  const caps = align(scenes.flatMap((x) => x.ph), voice, pauses);
  let k = 0; for (const x of scenes) { x.start = caps[k].start; k += x.ph.length; } scenes.forEach((x, i) => { x.end = i + 1 < scenes.length ? scenes[i + 1].start : voice; });
  return { voice, total: voice + END, scenes, caps, ask: s.ask, source: s.source };
}

// ---- drawing ----
const draw = (t, plan) => new Resvg(frame(t, plan), { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Inter' } }).render();
async function chunk({ plan, a, b, file, grain }) {
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0', '-loop', '1', '-r', String(FPS), '-i', grain, '-filter_complex', '[0]format=gbrp[b];[b][1]overlay=0:0:format=gbrp:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-threads', '1', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => { ff.on('close', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok())); ff.on('error', no); ff.stdin.on('error', () => {}); });
  for (let i = a; i < b; i++) if (!ff.stdin.write(draw(i / FPS, plan).pixels)) await new Promise((r) => { const go = () => { ff.stdin.off('drain', go); ff.off('close', go); r(); }; ff.stdin.once('drain', go); ff.once('close', go); });
  ff.stdin.end(); await done;
}
if (!isMainThread && workerData && workerData.explainer) await chunk(workerData);

// where the drawing makes a sound: when its stamp lands
const HIT = { people: (x) => (x.stamp ? (x.doc ? 1.2 : 1) : 0), person: (x) => (x.stamp ? 0.95 : 0), scale: () => 0.78, deadline: () => 0.6, split: () => 0.62, doc: (x) => (x.stamp ? 1 : 0), chip: (x) => (x.stamp ? 0.95 : 0), item: (x) => (x.icon === 'gavel' ? 0.68 : x.stamp ? 0.95 : 0), place: (x) => (x.stamp ? 0.9 : 0), versus: () => 0.6, phone: (x) => (x.stamp ? 1.1 : 0) };

// the story's part of the recording, and the plan for the plain look
async function prepare({ script, html, date, manifest, mp3, work, lean }) {
  const bad = check(script, html, date, false, lean);
  if (bad.length) throw new Error(`script not right: ${bad.join('; ')}`);
  const st = storyOf(html, script.story), q = manifest.modes.quick, i = q.cues.findIndex((c) => c.id === `story:${script.story}`);
  if (i < 0) throw new Error('the recording does not have this story');
  const cue = q.cues[i], next = q.cues[i + 1], a = Math.max(0, cue.start - 0.05), b = Math.min(cue.end + 0.25, next ? next.start : cue.end + 0.25), voice = b - a;
  const vwav = path.join(work, 'voice.wav');
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', a.toFixed(3), '-t', voice.toFixed(3), '-i', mp3, '-ar', '48000', vwav]);
  const { stderr } = await run('ffmpeg', ['-i', vwav, '-af', 'silencedetect=noise=-34dB:d=0.13', '-f', 'null', '-']);
  const pauses = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1] - 0.04).filter((p) => p > 0.4 && p < voice - 0.4);
  return { st, vwav, voice, pauses, plan: planOf(script, st.rawSay, voice, pauses) };
}

// ---- the 3D look (tools/video/editorial, owner's choice 2026-12-29) ----
// Its frames take a computer without a graphics card about 5 seconds each, so short.yml shares them between several: prepare3d()
// writes the plan, editorial/render.mjs draws a share of the frames, make() joins them. Anything missing: the plain look.
export const idOf = (script, manifest) => createHash('sha1').update(JSON.stringify([script, manifest.modes.quick.file])).digest('hex').slice(0, 12);
export async function plan3d(o) {                                 // one story: its voice (a wav) and what the 3D scenes show when
  const { st, vwav, voice, pauses, plan } = await prepare(o); let at = 0, heard = null;
  const scenes = plan.scenes.map((x, i) => { const say = st.rawSay.slice(at, at + norm(o.script.scenes[i].say).length); at += say.length + 1; return { ...o.script.scenes[i], say, start: x.start, end: x.end }; });
  if (o.hear !== false) try { heard = JSON.parse((await run(process.env.PYTHON || 'python3', [path.join(import.meta.dirname, '../editorial/words.py'), vwav], { maxBuffer: 1e7, timeout: 240000 })).stdout); } catch (e) { console.warn('::warning::no word times, estimating them:', String(e.message).split('\n')[0]); }
  return { st, vwav, voice, ...planEditorial(o.script, scenes, voice, heard, END, pauses) };
}
export async function prepare3d(o, file) {
  const { st, vwav, ...plan } = await plan3d(o), p = { id: idOf(o.script, o.manifest), fps: FPS, ...plan }; p.frames = Math.round(p.total * FPS);
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(p)); console.log(`3D plan: ${p.scenes.length} scenes, ${p.frames} frames, word times ${p.heard ? 'heard' : 'estimated'}`); return p;
}
const HIT3 = { people: (x) => (x.stamp ? (x.doc ? 1.2 : 0.95) : 0), person: (x) => (x.stamp ? 0.95 : 0), split: () => 0.62, scale: () => 0.75, deadline: () => 0.7, doc: (x) => (x.stamp ? 0.95 : 0), place: (x) => (x.stamp ? 0.95 : 0), chip: (x) => (x.stamp ? 0.95 : 0), phone: (x) => (x.stamp ? 1.05 : 0), number: () => 0.4, versus: () => 0.47, item: () => 0.42 };
export function frames3d(dir, id) {                                       // the plan and its frames, only when every one is there
  if (!dir || !fs.existsSync(path.join(dir, 'plan.json'))) return null;
  const p = JSON.parse(fs.readFileSync(path.join(dir, 'plan.json'), 'utf8')); let miss = 0;
  if (p.id !== id) { console.warn('::warning::the 3D frames are for another script or recording: plain look'); return null; }
  for (let i = 0; i < p.frames; i++) { const f = path.join(dir, `${String(i).padStart(5, '0')}.jpg`); if (!fs.existsSync(f) || fs.statSync(f).size < 5000) miss++; }
  if (miss) { console.warn(`::warning::${miss} of ${p.frames} 3D frames are missing: plain look`); return null; }
  return p;
}

// the drawn frames as one silent film
export const joinFrames = (dir, file) => run('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'), '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', file]);
// music and effects under the voice, joined to the film
export async function addSound({ files, vwav, plan, hits = HIT3, voice, date, work, mp4 }) {
  const wav = path.join(work, 'music.wav');
  makeSound(wav, { total: plan.total, cuts: [...plan.scenes.slice(1).map((x) => x.start), voice], hits: plan.scenes.map((x) => { const h = hits[x.art] ? hits[x.art](x) : 0; return h && h < x.end - x.start ? x.start + h : 0; }).filter(Boolean), end: voice, day: Math.round(Date.parse(date) / 864e5) });
  fs.writeFileSync(path.join(work, 'ex.txt'), files.map((f) => `file '${f}'`).join('\n'));
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(work, 'ex.txt'), '-i', vwav, '-i', wav, '-filter_complex',
    `[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${plan.total.toFixed(3)},asplit[v][k];[2:a][k]sidechaincompress=threshold=0.03:ratio=5:attack=20:release=350[m];[v][m]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', plan.total.toFixed(3), '-movflags', '+faststart', mp4]);
}
// a smaller copy for the app, whole or one part of the film
export const appCopy = (mp4, app, from = 0, secs = 0) => run('ffmpeg', ['-y', '-loglevel', 'error', ...(secs ? ['-ss', from.toFixed(3), '-t', secs.toFixed(3)] : []), '-i', mp4, '-vf', 'scale=720:1280:flags=lanczos', ...(secs ? ['-af', `afade=t=in:d=0.12,afade=t=out:st=${(secs - 0.4).toFixed(3)}:d=0.4`] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-maxrate', '1600k', '-bufsize', '3200k', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', app]);

export async function make({ script, html, date, manifest, mp3, work, out, frames }) {
  const T0 = Date.now(), tick = (m) => console.log(`explainer +${((Date.now() - T0) / 1000).toFixed(1)}s ${m}`);
  const { st, vwav, voice, pauses, plan: flat } = await prepare({ script, html, date, manifest, mp3, work }), p3 = frames3d(frames, idOf(script, manifest)), plan = p3 || flat, n = Math.round(plan.total * FPS), hits = p3 ? HIT3 : HIT;
  tick(`${voice.toFixed(1)}s of voice, ${pauses.length} pauses, ${plan.scenes.length} scenes, ${n} frames`);
  const J = Math.max(2, Math.min(6, os.availableParallelism() - (process.env.CI ? 0 : 2))), files = [];
  const grain = path.join(work, 'grain.png'); fs.writeFileSync(grain, new Resvg(GRAIN).render().asPng());
  if (p3) { files.push(path.join(work, 'ex-3d.mp4')); await joinFrames(frames, files[0]); }
  else await Promise.all(Array.from({ length: J }, (_, j) => new Promise((ok, no) => {
    const file = path.join(work, `ex-${j}.mp4`); files[j] = file;
    const w = new Worker(new URL(import.meta.url), { workerData: { explainer: true, plan, a: Math.round(n * j / J), b: Math.round(n * (j + 1) / J), file, grain } });
    w.on('error', no); w.on('exit', (c) => (c ? no(new Error(`drawing part ${j + 1} stopped`)) : ok()));
  })));
  tick('drawn');
  fs.mkdirSync(out, { recursive: true });
  const mp4 = path.join(out, `${date}.mp4`), app = path.join(out, `${date}-app.mp4`);
  await addSound({ files, vwav, plan, hits, voice, date, work, mp4 });
  const cover = plan.scenes[0], ct = Math.min(cover.end - 0.35, cover.start + 1.9);
  await Promise.all([
    // the app's copy: smaller, so it opens quickly on mobile data
    appCopy(mp4, app),
    run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', ct.toFixed(2), '-i', mp4, '-frames:v', '1', '-q:v', '3', path.join(out, `${date}.jpg`)]),
  ]);
  tick('joined');
  return { mp4, app, plan, story: st, look: p3 ? '3d' : '2d' };
}

// one picture with the middle of every scene and the end card, for looking at
export function framesSheet(script, html, file) {
  const st = storyOf(html, script.story), plan = planOf(script, st.rawSay, st.rawSay.length / 14.5), ts = [...plan.scenes.map((s) => Math.min(s.end - 0.25, s.start + 2)), plan.voice + 1.5];
  const w = 360, h = 640, cols = Math.min(ts.length, 5), rows = Math.ceil(ts.length / cols);
  const img = ts.map((t, i) => `<image x="${(i % cols) * w}" y="${Math.floor(i / cols) * h}" width="${w}" height="${h}" href="data:image/png;base64,${draw(t, plan).asPng().toString('base64')}"/>`).join('');
  fs.writeFileSync(file, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * w}" height="${rows * h}">${img}</svg>`).render().asPng());
}

if (isMainThread && import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv, mode = a[2], date = a[3];
  if (!['--check', '--frames', '--say'].includes(mode) || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('usage: explainer.mjs --say|--check|--frames YYYY-MM-DD'); process.exit(2); }
  const html = fs.readFileSync(path.join(REPO, 'archive', `${date}.html`), 'utf8');
  if (mode === '--say') { for (const u of buildUnits(html, 'quick').filter((x) => x.kind === 'story')) console.log(`${u.id.slice(6)}  (about ${Math.round(u.text.length / 14.5)}s)  ${u.text}`); process.exit(0); }
  let s; try { s = JSON.parse(fs.readFileSync(scriptPath(date), 'utf8')); } catch (e) { console.error(`cannot read ${scriptPath(date)}: ${e.message}`); process.exit(1); }
  const bad = check(s, html, date, true);
  if (bad.length) { console.error(`NOT OK, ${bad.length} to fix:\n- ${bad.join('\n- ')}`); if (mode === '--check') process.exit(1); }
  else console.log(`OK: ${s.scenes.length} scenes on ${s.story}`);
  if (mode === '--frames') { const f = a.indexOf('--out') > 0 ? a[a.indexOf('--out') + 1] : path.join(os.tmpdir(), `explainer-${date}.png`); framesSheet(s, html, f); console.log(f); }
}

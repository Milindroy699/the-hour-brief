// The day's highlights (owner, 2026-12-30): the five stories in the app's story rings as one film for YouTube Shorts and
// Instagram Reels, and each story's piece on its own for the app. Same 3D look and the same morning recording as the daily
// explainer, so it costs nothing. The script, social/highlights/<date>.json, is written by the "Explainer writer" task
// (format: social/highlights/README.md). Drawn by .github/workflows/highlights.yml.
//
//   node highlights.mjs --check DATE
//   node highlights.mjs --stories DATE                      the five stories, their words and sources
//   node highlights.mjs --id DATE                           which film the script and recording give (nothing: no recording yet)
//   node highlights.mjs --prepare DATE --out plan.json      when every word is said, what every scene shows
//   node highlights.mjs --make DATE --frames DIR --out DIR   <date>.mp4 .jpg .json and <date>/<story>.mp4 .jpg
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
import { check as checkStory, plain, storyOf, plan3d, idOf, frames3d, joinFrames, addSound, appCopy } from '../explainer/explainer.mjs';
import { END } from '../explainer/scenes.mjs';
import { buildUnits, editionMeta } from '../../audio/script.mjs';

const REPO = path.resolve(import.meta.dirname, '../../..'), run = promisify(execFile), FPS = 30, GAP = 0.5, SITE = 'https://www.thehourbrief.com';
const BASE = (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '');
export const scriptPath = (date) => path.join(REPO, 'social', 'highlights', `${date}.json`);

// the same five as the app's rings and the Instagram carousel (insta.mjs topFive): each section's first story, then each second
export function topFive(html) {
  const lanes = {}; for (const u of buildUnits(html, 'quick')) if (u.kind === 'story') (lanes[u.lane] ||= []).push(u.id.slice(6));
  const out = []; for (let k = 0; out.length < 5 && k < 6; k++) for (const l of Object.values(lanes)) if (l[k] && out.length < 5) out.push(l[k]);
  return out;
}
const full = (s, p) => ({ date: s.date, title: '-', ask: 'What do you think?', caption: '-', x: '-', tags: [], ...p });
export function check(s, html, date) {
  if (!s || typeof s !== 'object') return ['not a JSON object'];
  const bad = [], five = topFive(html), L = Array.isArray(s.stories) ? s.stories : [];
  if (s.date !== date) bad.push(`date must be ${date}`);
  if (L.length < 3 || L.length > 5) bad.push(`stories: ${L.length}, must be 3 to 5`);
  if (new Set(L.map((p) => p && p.story)).size !== L.length) bad.push('the same story twice');
  for (const p of L) { if (!p || !five.includes(p.story)) { bad.push(`"${p && p.story}" is not one of today's five (${five.join(', ')})`); continue; } bad.push(...checkStory(full(s, p), html, date, true, true).map((m) => `${p.story}: ${m}`)); }
  const order = L.map((p) => p && five.indexOf(p.story)); if (order.some((k, i) => i && k < order[i - 1])) bad.push(`keep the order ${five.join(', ')}`);
  const nums = new Set([String(L.length)]); for (const p of L) { const st = p && storyOf(html, p.story); if (st) for (const n of st.all.match(/\d[\d,]*(\.\d+)?/g) || []) nums.add(n.replace(/,/g, '').replace(/\.$/, '')); }
  for (const [k, max] of [['title', 60], ['ask', 48], ['caption', 420], ['x', 180]]) {
    const v = s[k]; if (typeof v !== 'string' || !v) { bad.push(`${k} is missing`); continue; }
    if (v.length > max) bad.push(`${k}: ${v.length} characters, at most ${max}`);
    if (/<|>|&\w+;/.test(v)) bad.push(`${k}: plain text only`);
    for (const n of v.match(/\d[\d,]*(\.\d+)?/g) || []) if (!nums.has(n.replace(/,/g, ''))) bad.push(`${k}: ${n} is not in these stories`);
  }
  if (s.ask && !/\?$/.test(s.ask)) bad.push('ask must be a question');
  if (!Array.isArray(s.tags) || s.tags.length > 5 || s.tags.some((t) => !/^[A-Za-z][A-Za-z0-9]{1,24}$/.test(t))) bad.push('tags: up to 5 words, letters and digits only, no #');
  return bad;
}
// one long plan out of one plan a story: the stories follow each other with a short breath, one end card at the end
export function joinPlans(s, parts) {
  let at = 0; const scenes = [], stories = [];
  parts.forEach((p, k) => {
    const len = p.voice + (k < parts.length - 1 ? GAP : 0);
    p.scenes.forEach((x, i) => scenes.push({ ...x, kick: `TODAY’S HIGHLIGHTS · ${k + 1} OF ${parts.length}`, start: x.start + at, end: (i === p.scenes.length - 1 ? len : x.end) + at, words: x.words.map((w) => ({ ...w, at: w.at + at })) }));
    stories.push({ id: s.stories[k].story, start: at, end: at + len }); at += len;
  });
  const total = at + END;
  return { fps: FPS, voice: at, total, frames: Math.round(total * FPS), scenes, stories, ask: s.ask, source: [...new Set(s.stories.map((p) => p.source))].join(', ') };
}
async function parts(s, html, manifest, mp3, work, hear = true) {     // one after the other: the word listener takes the whole machine
  const out = []; for (const p of s.stories) { const w = path.join(work, p.story); fs.mkdirSync(w, { recursive: true }); out.push(await plan3d({ script: full(s, p), html, date: s.date, manifest, mp3, work: w, hear, lean: true })); } return out;
}
// the headline as printed ("F&O"), not as spoken ("F and O")
export const headline = (html, id) => { const k = html.indexOf(`data-story-id="${id}"`), m = /<h3[^>]*>([\s\S]*?)<\/h3>/.exec(html.slice(k, k + 6000)); return m ? plain(m[1]) : storyOf(html, id).title; };
export function words({ s, html, edition, when }) {
  const L = s.stories.map((p) => ({ id: p.story, head: headline(html, p.story) })), n = L.length, tags = [...new Set(['Shorts', 'News', 'India', ...s.tags])].map((t) => '#' + t).join(' ');
  const about = 'Illustrations, narrated by an AI-generated voice. Not investment advice.', src = [...new Set(s.stories.map((p) => p.source))].join(', ');
  return {
    youtube: { title: `${s.title} | ${n} stories today #Shorts`, description: [s.caption, '', ...L.map((x, i) => `${i + 1}. ${x.head}\n${SITE}/s/${s.date}/${x.id}?src=youtube-shorts`), '', `Get the free app: ${SITE}/app?src=youtube-shorts`, '', `The Hour Brief${edition ? `, Edition ${edition}` : ''} · ${when}. Sources: ${src}.`, about, '', tags].join('\n') },
    instagram: { caption: [s.caption, '', ...L.map((x, i) => `${i + 1}. ${x.head}`), '', `${s.ask} Tell us below 👇`, '', '📱 All of today’s stories: free app, link in bio.', `Sources: ${src}. ${about}`, '', tags.replace('#Shorts', '#Reels')].join('\n') },
    x: `${s.x}\n\n${s.ask}`,
  };
}
async function main() {
  const a = process.argv, mode = a[2], date = a[3], arg = (n, d) => { const i = a.indexOf(n); return i > 0 ? a[i + 1] : d; };
  if (!['--check', '--stories', '--id', '--prepare', '--make'].includes(mode) || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { console.error('usage: highlights.mjs --stories|--check|--prepare|--make YYYY-MM-DD'); process.exit(2); }
  const html = fs.readFileSync(path.join(REPO, 'archive', `${date}.html`), 'utf8');
  if (mode === '--stories') { for (const id of topFive(html)) { const t = storyOf(html, id); console.log(`${id}  (about ${Math.round(t.rawSay.length / 14.5)}s)  source: ${t.sources}\n  ${t.rawSay}\n`); } return; }
  const s = JSON.parse(fs.readFileSync(scriptPath(date), 'utf8')), bad = check(s, html, date);
  if (bad.length) { console.error(`NOT OK, ${bad.length} to fix:\n- ${bad.join('\n- ')}`); process.exit(1); }
  if (mode === '--check') { console.log(`OK: ${s.stories.length} stories, ${s.stories.reduce((n, p) => n + p.scenes.length, 0)} scenes`); return; }
  const mres = await fetch(`${BASE}/audio/${date}/manifest.json`, { cache: 'no-store' }); if (!mres.ok) throw new Error(`no recording for ${date}`);
  const manifest = await mres.json(); if (mode === '--id') { console.log(idOf(s, manifest)); return; }
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-hl-')), mp3 = path.join(work, 'quick.mp3');
  fs.writeFileSync(mp3, Buffer.from(await (await fetch(`${BASE}/audio/${date}/${manifest.modes.quick.file}`)).arrayBuffer()));
  const id = idOf(s, manifest), out = path.resolve(arg('--out', 'out'));
  if (mode === '--prepare') {
    const p = await parts(s, html, manifest, mp3, work), plan = { id, ...joinPlans(s, p) };
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(plan));
    console.log(`${plan.stories.length} stories, ${plan.scenes.length} scenes, ${plan.total.toFixed(1)}s, ${plan.frames} frames; word times: ${p.map((x) => (x.heard ? 'heard' : 'estimated')).join(', ')}`);
  } else {
    const plan = frames3d(arg('--frames', ''), id); if (!plan) throw new Error('the frames are not complete');
    const p = await parts(s, html, manifest, mp3, work, false), film = path.join(work, 'film.mp4'), voice = path.join(work, 'voice.wav'), mp4 = path.join(out, `${date}.mp4`);
    fs.mkdirSync(path.join(out, date), { recursive: true });
    const list = []; for (const [k, x] of p.entries()) { const f = path.join(work, `v${k}.wav`), z = plan.stories[k]; await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', x.vwav, '-af', `apad=whole_dur=${(z.end - z.start).toFixed(3)}`, '-ac', '1', '-c:a', 'pcm_s16le', f]); list.push(`file '${f}'`); }
    fs.writeFileSync(path.join(work, 'v.txt'), list.join('\n'));
    await Promise.all([run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(work, 'v.txt'), '-c', 'copy', voice]), joinFrames(arg('--frames', ''), film)]);
    await addSound({ files: [film], vwav: voice, plan, voice: plan.voice, date, work, mp4 });
    const still = (t, f) => run('ffmpeg', ['-y', '-loglevel', 'error', '-ss', t.toFixed(2), '-i', mp4, '-frames:v', '1', '-q:v', '3', f]);
    const cover = (z) => { const c = plan.scenes.find((x) => x.start >= z.start - 0.01); return Math.min(c.end - 0.3, c.start + 1.9); };
    await still(cover(plan.stories[0]), path.join(out, `${date}.jpg`));
    for (const z of plan.stories) await Promise.all([appCopy(mp4, path.join(out, date, `${z.id}.mp4`), z.start, z.end - z.start), still(cover(z), path.join(out, date, `${z.id}.jpg`))]);
    const m = editionMeta(html), when = new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    const meta = { v: 1, kind: 'highlights', date, edition: m.number, title: s.title, audio: manifest.modes.quick.file, id, duration: Math.round(plan.total * 10) / 10, video: `highlights/${date}.mp4`, cover: `highlights/${date}.jpg`,
      stories: plan.stories.map((z) => ({ id: z.id, app: `highlights/${date}/${z.id}.mp4?v=${id.slice(0, 6)}`, cover: `highlights/${date}/${z.id}.jpg?v=${id.slice(0, 6)}`, dur: Math.round((z.end - z.start) * 10) / 10 })), generated: new Date().toISOString(), ...words({ s, html, edition: m.number, when }) };
    fs.writeFileSync(path.join(out, `${date}.json`), JSON.stringify(meta, null, 1));
    console.log(`highlights ${date}: ${meta.duration}s, ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB; pieces ${meta.stories.map((z) => `${z.id} ${z.dur}s ${(fs.statSync(path.join(out, date, `${z.id}.mp4`)).size / 1e6).toFixed(1)} MB`).join(', ')}`);
  }
  fs.rmSync(work, { recursive: true, force: true });
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });

// What's new in the app, as motion films (owner, 2027-01-01: "video animations with motion and animation to show what's new"): one film
// for sharing, and one short piece a feature for the app's What's new story. Drawn by the daily explainer's 3D kit (editorial/, its
// scenes are in features.js), spoken by our own free voices, with real pieces of our own films inside. Costs nothing.
//   node whatsnew.mjs --prepare --out DIR             DIR/plan.json (what is said when, what is shown) and DIR/voice.wav
//        with --sketch: no voices, guessed times, to look at stills quickly (--at 1.2,5: DIR/still-*.jpg)
//   node whatsnew.mjs --make --frames DIR --out OUT   OUT/<id>.mp4 .jpg .json and OUT/<id>/<piece>.mp4 .jpg
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util';
import { speak, MOODS } from '../../audio/talk.mjs'; import { planEditorial } from '../editorial/timing.mjs'; import { keySpan } from '../editorial/layout.mjs'; import { joinFrames, addSound, appCopy } from '../explainer/explainer.mjs'; import { END } from '../explainer/scenes.mjs';
const run = promisify(execFile), FPS = 30, GAP = 0.32, BASE = (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '');
const HERE = import.meta.dirname, arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, ff = (...a) => run('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', ...a], { maxBuffer: 1 << 28 });
const secs = async (f) => Number((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])).stdout);
const s = JSON.parse(fs.readFileSync(path.join(HERE, arg('--script', 'script.json')), 'utf8')), out = path.resolve(arg('--out', 'out/whatsnew')); fs.mkdirSync(out, { recursive: true });
async function footage(work) {                                     // a few real frames of each film, small, carried inside the plan
  const F = {}, src = {}; for (const c of Object.values(s.clips)) src[c.from] ||= path.join(work, c.from.replace(/\W/g, '-') + '.mp4');
  await Promise.all(Object.entries(src).map(async ([u, f]) => { const r = await fetch(`${BASE}/${u}`); if (!r.ok) throw new Error(`${u}: ${r.status}`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); }));
  for (const [k, c] of Object.entries(s.clips)) { const d = path.join(work, k); fs.mkdirSync(d); const crop = c.crop ? `crop=iw*${c.crop[2]}:iw*${c.crop[2]}:iw*${c.crop[0]}:ih*${c.crop[1]},scale=300:300` : 'scale=432:768';
    await ff('-ss', String(c.at), '-t', String(c.secs), '-i', src[c.from], '-vf', `fps=15,${crop}:flags=lanczos`, '-q:v', '5', path.join(d, '%03d.jpg')); F[k] = { fps: 15, frames: fs.readdirSync(d).sort().map((f) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(d, f)).toString('base64')) }; }
  return F;
}
const said = (x) => (x.sounds ? `{${x.say.replace(/[{}|]/g, '')}|${x.sounds}}` : x.say);      // sounds: a line in another language, in exact sounds (IPA)
async function prepare() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-wn-')), P = s.pieces.flatMap((p, k) => p.scenes.map((x, i) => ({ who: p.who, mood: x.mood, text: said(x), k, i, raw: path.join(work, `r${k}-${i}.wav`), f: path.join(work, `s${k}-${i}.wav`) })));
  for (const p of P) if (!MOODS[p.mood]) throw new Error(`no mood ${p.mood}`); for (const x of s.pieces.flatMap((p) => p.scenes)) if (!keySpan(x.say.split(/\s+/), x.key)) throw new Error(`"${x.key}" is not in "${x.say}"`);
  const O = s.outro && { ...s.outro, text: said(s.outro), k: -1, i: 0, raw: path.join(work, 'ro.wav'), f: path.join(work, 'so.wav') }; if (O) P.push(O);   // said over the end card
  const sketch = process.argv.includes('--sketch'), silent = () => Promise.all(P.map((p) => ff('-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', (p.text.length / 15).toFixed(2), p.f)));
  const [F] = await Promise.all([footage(work), sketch ? silent() : speak(P, work)]); let at = 0; const scenes = [], pieces = [], list = [];
  const quiet = async (d) => { const f = path.join(work, `q${d}.wav`); if (!fs.existsSync(f)) await ff('-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', String(d), f); return `file '${f}'`; };
  for (const [k, p] of s.pieces.entries()) {
    const mine = P.filter((q) => q.k === k), one = path.join(work, `p${k}.wav`), L = [], est = []; let t = 0;
    for (const q of mine) { if (q.i) { L.push(await quiet(0.16)); t += 0.16; } const d = await secs(q.f); est.push({ ...p.scenes[q.i], who: p.who, start: t, end: t + d }); t += d; L.push(`file '${q.f}'`); }
    fs.writeFileSync(one + '.txt', L.join('\n')); await ff('-f', 'concat', '-safe', '0', '-i', one + '.txt', '-c:a', 'pcm_s16le', one); const voice = await secs(one); let heard = null;
    if (!sketch) try { heard = JSON.parse((await run(process.env.PYTHON || 'python3', [path.join(HERE, '../editorial/words.py'), one], { maxBuffer: 1e7, timeout: 240000 })).stdout); } catch (e) { console.warn('::warning::no word times, estimating them'); }
    // each line's own recording says when the line starts; the listener only times the words inside it
    const plan = planEditorial(s, est, voice, heard, 0), len = voice + (k < s.pieces.length - 1 ? GAP : 0.25) + (p.hold || 0);      // hold: the last picture stays a moment longer
    plan.scenes.forEach((x, i) => { const S0 = est[i], z = x.words.map((w) => ({ ...w, at: Math.min(S0.end - 0.12, Math.max(S0.start, w.at)) })), start = i ? S0.start - 0.08 : 0, end = i === est.length - 1 ? len : est[i + 1].start - 0.08, o = { ...x, dark: S0.dark ?? (x.art in { hosts: 1, whys: 1, cinema: 1 }), kick: p.kick || 'WHAT’S NEW', start: at + start, end: at + end, words: z.map((w) => ({ ...w, at: at + w.at })) };
      if (S0.on) { const hit = z.filter((w) => w.t.toLowerCase().replace(/\W/g, '') === S0.on); o.at = (hit[(S0.nth || 1) - 1] || z[0]).at - start; } scenes.push(o); });
    pieces.push({ id: p.id, start: at, end: at + len }); console.log(`${p.id}: ${voice.toFixed(1)} s, words ${plan.heard ? 'heard' : 'estimated'}`); at += len; list.push(`file '${one}'`, await quiet(+(len - voice).toFixed(2)));
  }
  fs.writeFileSync(path.join(work, 'all.txt'), (O ? [...list, await quiet(0.3), `file '${O.f}'`] : list).join('\n')); await ff('-f', 'concat', '-safe', '0', '-i', path.join(work, 'all.txt'), '-c:a', 'pcm_s16le', path.join(out, 'voice.wav'));
  const total = at + END, plan = { fps: FPS, voice: at, total, frames: Math.round(total * FPS), scenes, pieces, ask: s.ask, under: s.under, note: s.note, source: '', footage: F };
  fs.writeFileSync(path.join(out, 'plan.json'), JSON.stringify(plan)); fs.rmSync(work, { recursive: true, force: true }); console.log(`${scenes.length} scenes, ${total.toFixed(1)} s, ${plan.frames} frames, plan ${(fs.statSync(path.join(out, 'plan.json')).size / 1e6).toFixed(1)} MB`);
}
async function make() {
  const dir = path.resolve(arg('--frames')), plan = JSON.parse(fs.readFileSync(path.join(dir, 'plan.json'), 'utf8')), miss = Array.from({ length: plan.frames }, (_, i) => `${String(i).padStart(5, '0')}.jpg`).filter((f) => !fs.existsSync(path.join(dir, f))); if (miss.length) throw new Error(`${miss.length} frames are missing`);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-wn-')), film = path.join(work, 'film.mp4'), mp4 = path.join(out, `${s.id}.mp4`), d = path.join(out, s.id); fs.mkdirSync(d, { recursive: true }); await joinFrames(dir, film);
  await addSound({ files: [film], vwav: path.join(dir, 'voice.wav'), plan, voice: plan.voice, date: '2027-01-01', work, mp4 }); const still = (t, f) => ff('-ss', t.toFixed(2), '-i', mp4, '-frames:v', '1', '-q:v', '3', f);
  await still(plan.pieces[0].end - 0.35, path.join(out, `${s.id}.jpg`)); const list = [];
  for (const z of plan.pieces.slice(1)) { const c = plan.scenes.find((x) => x.start >= z.start - 0.01); await appCopy(mp4, path.join(d, `${z.id}.mp4`), z.start, z.end - z.start); await still(c.end - 0.12, path.join(d, `${z.id}.jpg`)); list.push({ id: z.id, app: `whatsnew/${s.id}/${z.id}.mp4`, cover: `whatsnew/${s.id}/${z.id}.jpg`, dur: +(z.end - z.start).toFixed(1) }); }
  fs.writeFileSync(path.join(out, `${s.id}.json`), JSON.stringify({ v: 1, id: s.id, title: s.title, duration: +plan.total.toFixed(1), video: `whatsnew/${s.id}.mp4`, pieces: list }, null, 1)); fs.rmSync(work, { recursive: true, force: true }); console.log(JSON.stringify(list));
}
if (process.argv.includes('--prepare')) await prepare(); else if (process.argv.includes('--make')) await make(); else { console.error('--prepare or --make'); process.exit(2); }

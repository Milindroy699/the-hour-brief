// The day's Instagram posts on YouTube Shorts as well (owner, 2026-11-29: "Can we have the quiz and carousel posts on
// YouTube as well just like Instagram"). YouTube has no image posts in its API, so:
//   --carousel <date>  the morning carousel's slides (social/ig/<date>/n.jpg) become a vertical slideshow Short: each slide
//                      3.2 s on a blurred copy of itself (1080x1920), joined with dips through black (fade + concat; GitHub's
//                      ffmpeg refuses xfade on these, see short.mjs)
//   --evening <date>   the evening quiz Reel (evening.mp4) as it is
// Each date is posted once per kind (KV yt:carousel:<date>, yt:evening:<date>). Needs YT_CLIENT_ID / YT_CLIENT_SECRET /
// YT_REFRESH_TOKEN (the Daily short's connection) and the KV credentials. --dry prints what it would post.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { kv, kvNote, toYouTube } from '../video/publish.mjs';

const PUBLIC = (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '');
const FF = process.env.FFMPEG || 'ffmpeg';
const APP = 'https://www.thehourbrief.com/app?src=youtube';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const dry = process.argv.includes('--dry'), force = process.argv.includes('--force');
const get = async (u) => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`${r.status} ${u}`); return Buffer.from(await r.arrayBuffer()); };
const tags = (t) => (t.match(/#\w+/g) || []).slice(0, 12).join(' ');
const clean = (t) => String(t).replace(/link in bio/gi, 'the app (link below)').replace(/\n*#\w+(\s+#\w+)*\s*$/, '').trim();

async function once(kind, date, fn) {
  const key = `yt:${kind}:${date}`;
  // also noted next to the post on R2 (instagram.yml uploads out/yt), so nothing goes up twice while the database can't save
  const note = `${date}/yt-${kind}.json`;
  if (!force && !dry) {
    const r = await fetch(`${PUBLIC}/social/ig/${note}?t=${Date.now()}`, { cache: 'no-store' });
    if (r.ok) { console.log(`youtube ${kind}: already posted for ${date} (${(await r.json()).url})`); return; }
    if (r.status !== 404) throw new Error(`can't tell whether ${date} is posted (R2 ${r.status})`);
    const done = await kv(['GET', key]); if (done) { console.log(`youtube ${kind}: already posted for ${date} (${done})`); return; }
  }
  const out = await fn();
  if (!out || out.skipped || out.dry) { console.log(`youtube ${kind}:`, JSON.stringify(out).slice(0, 600)); return; }
  const rec = JSON.stringify({ ...out, at: new Date().toISOString() });
  fs.mkdirSync(`out/yt/${date}`, { recursive: true });
  fs.writeFileSync(`out/yt/${note}`, rec);
  await kvNote(['SET', key, rec, 'EX', String(120 * 86400)]);
  await kvNote(['SADD', `yt:${kind}s`, date]);
  console.log(`youtube ${kind} posted: ${out.url}`);
}

async function carousel(date) {
  const meta = JSON.parse((await get(`${PUBLIC}/social/ig/${date}/meta.json`)).toString());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytc-'));
  // Narrated (owner, 2026-12-02: "for YouTube there is no audio"): each story slide plays that story from the day's Listen
  // recording (audio/<date>/manifest.json cues), the cover plays its intro; other slides (quiz, app) a short silent beat.
  let mp3 = null, cues = [];
  try {
    const man = JSON.parse((await get(`${PUBLIC}/audio/${date}/manifest.json`)).toString());
    const q = man.modes && (man.modes.quick || Object.values(man.modes)[0]);
    if (q && q.file && q.cues) { mp3 = path.join(dir, 'ep.mp3'); fs.writeFileSync(mp3, await get(`${PUBLIC}/audio/${date}/${q.file}`)); cues = q.cues; }
  } catch (e) { console.log(`youtube carousel: no recording for ${date} (${e.message}); silent`); }
  const storyIds = (meta.stories || []).map((st) => st.id);
  const cueFor = (k) => {
    if (!mp3) return null;
    if (k === 0) return cues.find((c) => c.kind === 'intro') || null;
    const id = storyIds[k - 1];
    return id ? cues.find((c) => c.id === `story:${id}`) || null : null;
  };
  const parts = [];
  for (const [k, f] of meta.slides.entries()) {
    const img = path.join(dir, `s${k}.jpg`), clip = path.join(dir, `c${k}.mp4`);
    fs.writeFileSync(img, await get(`${PUBLIC}/social/ig/${date}/${f}`));
    const cue = cueFor(k);
    const d = cue ? Math.min(Math.max(cue.end - cue.start + 0.5, 3), 30) : (k === 0 ? 2.6 : 3.2);
    const audioIn = cue ? ['-ss', String(cue.start), '-t', String(d), '-i', mp3] : ['-f', 'lavfi', '-t', String(d), '-i', 'anullsrc=r=44100:cl=stereo'];
    execFileSync(FF, ['-loglevel', 'error', '-y', '-loop', '1', '-t', String(d), '-i', img, ...audioIn, '-filter_complex',
      `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=28:2,eq=brightness=-0.12[bg];` +
      `[0:v]scale=1080:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,fps=30,format=yuv420p,` +
      `fade=t=in:st=0:d=0.25,fade=t=out:st=${(d - 0.25).toFixed(2)}:d=0.25[v];` +
      `[1:a]aresample=44100,aformat=channel_layouts=stereo,apad,atrim=0:${d.toFixed(3)},afade=t=out:st=${(d - 0.3).toFixed(2)}:d=0.3[a]`,
      '-map', '[v]', '-map', '[a]', '-t', String(d), '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-r', '30', '-c:a', 'aac', '-b:a', '128k', clip]);
    parts.push(clip);
  }
  const list = path.join(dir, 'list.txt');
  fs.writeFileSync(list, parts.map((p) => `file '${p}'`).join('\n'));
  const out = path.join(dir, 'carousel.mp4');
  execFileSync(FF, ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out]);
  if (process.env.YT_KEEP) fs.copyFileSync(out, process.env.YT_KEEP);
  const first = meta.caption.split('\n')[0] || 'The day in 5';
  const yt = {
    title: `${first} · The Hour Brief #shorts`.slice(0, 100),
    description: `${clean(meta.caption)}\n\nGet the free app (iPhone & Android): ${APP}\n\n${tags(meta.caption) || '#news #business #technology #india'} #shorts`,
  };
  return toYouTube({ youtube: yt }, fs.readFileSync(out), { dry });
}

async function evening(date) {
  const meta = JSON.parse((await get(`${PUBLIC}/social/ig/${date}/evening.json`)).toString());
  if (!meta.video) return { skipped: 'no video for this evening (an image post): nothing for YouTube' };
  const video = await get(`${PUBLIC}/social/ig/${date}/${meta.video}`);
  if (meta.youtube) return toYouTube({ youtube: meta.youtube }, video, { dry });   // a finance film: its own title and words (finance.mjs)
  const q = meta.question || '';
  const yt = {
    title: ((t) => (t.length > 90 ? t.slice(0, 89).replace(/\s+\S*$/, '') + '…' : t))(`Can you answer? ${q}`) + ' #shorts',
    description: `${clean(meta.caption)}\n\nThe answer and today's full quiz are in the app: ${APP}\n\n${tags(meta.caption) || '#quiz #newsquiz'} #shorts`,
  };
  return toYouTube({ youtube: yt }, video, { dry });
}

const date = arg('--carousel') || arg('--evening');
if (!date) { console.log('usage: yt-social.mjs --carousel <date> | --evening <date> [--dry] [--force]'); process.exit(2); }
const kind = process.argv.includes('--carousel') ? 'carousel' : 'evening';
once(kind, date, () => (kind === 'carousel' ? carousel(date) : evening(date))).catch((e) => { console.error(`youtube ${kind}: ${e.message}`); process.exit(1); });

// A picture for every story in the edition, for the app's cards and Home (owner, 2026-11-29: "show the brand specific
// images and keep it as background against the story card content", as Audiline does; "if this works, we can do this in
// the Instagram stories as well"). For each story, in order:
//   1. a freely licensed photo of the PERSON it is about (photo.mjs entityFor + freePhoto: Wikimedia Commons, credited)
//   2. a freely licensed photo of the COMPANY or BRAND it is about (brandFor: a product, store or building; never a logo)
//   3. an illustration from FLUX on Workers AI, in the day's Instagram style (the same idea rules: no text, no people)
// Never news-agency photos, never AI likenesses of real people. Output: out/<date>/<storyId>.jpg (720 wide) + index.json
//   { v, date, style, stories: { <id>: { f, kind: 'person'|'brand'|'art', who?, credit? } } }
// which .github/workflows/story-art.yml puts on R2 at social/art/<date>/ and mobile.js reads.
//   node tools/social/story-art.mjs [--date latest] [--out out/art] [--no-photos] [--only <id>]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { generate, STYLES } from './art.mjs';
import { entityFor, brandFor, freePhoto } from './photo.mjs';
import { readEdition, rotationStyle, subjectFor, GUARD } from './insta.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const FF = process.env.FFMPEG || 'ffmpeg';

function toJpeg(buf, file, trim = false) {
  const raw = file + '.raw';
  fs.writeFileSync(raw, buf);
  // 720 wide, plain sRGB JPEG, small enough for a phone on a slow network (~60-120 KB). An illustration loses 10% at each side and 8% top and bottom:
  // the print styles paint a paper margin there, which showed as a cream border on the cards (owner, 2026-11-29).
  execFileSync(FF, ['-loglevel', 'error', '-y', '-i', raw, '-vf', (trim ? 'crop=iw*0.8:ih*0.84,' : '') + 'scale=720:-2', '-q:v', '6', file]);
  fs.unlinkSync(raw);
}

async function main() {
  const date = arg('--date', 'latest'), outRoot = arg('--out', 'out/art'), only = arg('--only');
  const file = date === 'latest' || !fs.existsSync(path.join(ROOT, `archive/${date}.html`)) ? path.join(ROOT, 'index.html') : path.join(ROOT, `archive/${date}.html`);
  const ed = readEdition(fs.readFileSync(file, 'utf8'));
  if (date !== 'latest' && ed.date !== date) throw new Error(`no edition for ${date} (found ${ed.date})`);
  const style = arg('--style') || rotationStyle(ed.date);
  const dir = path.join(outRoot, ed.date);
  fs.mkdirSync(dir, { recursive: true });
  const index = { v: 1, date: ed.date, style, stories: {}, madeAt: new Date().toISOString() };
  // What is already published for this day: a story whose new picture can't be made (the daily free image allowance used
  // up, a model error) keeps its old one, and a day is never republished with fewer pictures (2026-11-29: a rerun over the
  // allowance published an empty list and the cards fell back to the defaults).
  const PUB = (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '');
  const prev = await fetch(`${PUB}/social/art/${ed.date}/index.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const skip = (process.env.RESTORE_SKIP || '').split(',').filter(Boolean);
  async function keepOld(id) {
    if (prev && prev.stories && prev.stories[id]) return prev.stories[id];
    if (skip.includes(id)) return null;
    const ok = await fetch(`${PUB}/social/art/${ed.date}/${id}.jpg`, { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
    return ok ? { f: `${id}.jpg`, kind: 'art', restored: true } : null;     // the picture is still there from an earlier run
  }
  // "Before the news": a free photo of the day's word (owner, 2026-11-29: "an image from open source for Kintsugi and each
  // day's word"), from its Wikipedia article on Wikimedia Commons, credited; none if there is no free one.
  const html = fs.readFileSync(file, 'utf8');
  const word = ((/class="pause-word"[^>]*>([^<]{2,60})</.exec(html) || [])[1] || '').replace(/&[a-z]+;/g, ' ').trim();
  async function wordPicture() {
    if (!word || process.argv.includes('--no-photos')) return null;
    for (const title of [word, word.charAt(0).toUpperCase() + word.slice(1)]) {
      try {
        const p = await freePhoto(title);
        if (!p) continue;
        const f = path.join(dir, 'word.jpg');
        toJpeg(p.buf, f);
        console.log(`word: ${word} (${p.credit})`);
        return { f: 'word.jpg', word, credit: p.credit, page: p.page || null };
      } catch (e) { console.warn(`word ${title}: ${e.message}`); }
    }
    console.log(`word: ${word || '(none)'}: no free photo`);
    return null;
  }
  if (process.argv.includes('--word-only')) {        // add the word's picture to a day already made
    const out = prev || index;
    out.stories = out.stories || {};
    for (const l of ed.lanes) for (const st of l.stories) if (!out.stories[st.id]) { const k = await keepOld(st.id); if (k) out.stories[st.id] = k; }
    out.word = await wordPicture();
    fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(out, null, 1));
    return;
  }
  if (only) { if (!prev) throw new Error(`nothing published for ${ed.date} yet`); index.stories = { ...prev.stories }; index.word = prev.word; }   // one picture made again, the rest as published
  else index.word = await wordPicture();
  const used = [], noPhotos = process.argv.includes('--no-photos'), seen = new Set();
  for (const lane of ed.lanes) {
    for (const st of lane.stories) {
      if (only && st.id !== only) continue;
      const s = { ...st, lane: lane.tag, key: lane.key }, f = path.join(dir, `${s.id}${only ? '-' + Date.now().toString(36) : ''}.jpg`);   // a new name when made again: phones keep a picture for a week
      let entry = null;
      if (!noPhotos) {
        for (const [kind, find] of [['person', entityFor], ['brand', brandFor]]) {
          try {
            const who = await find(s);
            if (!who || seen.has(who)) continue;          // the same face or brand twice in a day reads as a mistake
            const p = await freePhoto(who, { check: true });
            if (!p) continue;
            toJpeg(p.buf, f);
            seen.add(who);
            entry = { f: path.basename(f), kind, who, credit: p.credit, page: p.page || null };
            break;
          } catch (e) { console.warn(`${s.id} ${kind}: ${e.message}`); }
        }
      }
      if (!entry) {
        const idea = await subjectFor(s, used);
        used.push(idea);
        let buf = null;
        for (let t = 0; !buf && t < 3; t++) { try { buf = await generate(`${idea}. ${STYLES[style]} ${GUARD}`, 'klein'); } catch (e) { console.warn(`${s.id} art: ${e.message}`); } }
        if (!buf) {
          const old = await keepOld(s.id);
          if (old) { index.stories[s.id] = old; console.warn(`${s.id}: no new picture, kept the earlier one`); }
          else console.warn(`${s.id}: no picture, the app keeps its default`);
          continue;
        }
        toJpeg(buf, f, true);
        entry = { f: path.basename(f), kind: 'art', idea };
      }
      index.stories[s.id] = entry;
      console.log(`${s.id}: ${entry.kind}${entry.who ? ' · ' + entry.who : ''}`);
    }
  }
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(index, null, 1));
  console.log(`made ${Object.keys(index.stories).length} pictures for ${ed.date} -> ${dir}`);
}

main().catch((e) => { console.error(e); process.exit(1); });

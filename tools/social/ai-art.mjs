// One picture per AI model for the AI tracker (owner, 2026-12-27: "nice background imagery … like you have done before"),
// for the model cards on Home and /ai/models/<id>.html. FLUX on Workers AI (tools/social/art.mjs), one house style, no
// logos, no words, no faces. Named <id>-<released>.jpg, so a new model in a family gets a new picture; made once, kept.
//   node tools/social/ai-art.mjs --out out/ai-art [--force]     makes the missing ones (checks R2's public copy first)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { generate } from './art.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const PUBLIC = (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '') + '/social/ai-art/';
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const out = path.resolve(arg('--out') || 'out/ai-art');
const force = process.argv.includes('--force');

const STYLE = 'Cinematic editorial illustration, deep indigo and violet night palette with warm gold light, soft volumetric glow, fine grain, layered depth, calm and premium, wide composition with open space at the bottom.';
const GUARD = 'No text, no letters, no numbers, no logos, no screens with writing, no watermarks, no people, no faces, no robots.';
// a scene per kind of model, a few each so a page of models doesn't repeat
const SCENES = {
  image: ['a glass prism splitting a beam of light into floating painted canvases', 'paint ribbons swirling into a sky of soft colour', 'a field of floating picture frames catching the dawn'],
  video: ['film-strip ribbons unfurling across a moonlit valley', 'a lantern projecting moving light shapes onto drifting clouds', 'a river of light frames flowing through a canyon'],
  voice: ['sound waves as glowing silk ribbons over a calm sea', 'a conch shell releasing rings of golden light', 'tall grass bending in luminous wave patterns'],
  code: ['floating building blocks assembling into a bridge of light', 'a lattice of glowing threads weaving itself in the air', 'a clockwork orchard of brass gears and leaves'],
  open: ['an open gateway in a stone wall pouring warm light into a garden', 'seeds of light scattering from an open hand-shaped flower', 'many small lanterns rising together from a lake'],
  chat: ['a constellation of connected glowing orbs above a quiet city skyline', 'a lighthouse beam drawing paths across a night ocean', 'an observatory dome opening to a sky of linked stars', 'a vast library of floating light-filled books', 'mountain peaks connected by threads of golden light'],
};
const kindOf = (m) => { const t = `${m.type} ${m.name}`.toLowerCase(); return /image|picture/.test(t) ? 'image' : /video/.test(t) ? 'video' : /voice|audio|speech/.test(t) ? 'voice' : /cod/.test(t) ? 'code' : m.open ? 'open' : 'chat'; };
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const { models = [] } = JSON.parse(fs.readFileSync(path.join(root, 'ai/models.json'), 'utf8'));
fs.mkdirSync(out, { recursive: true });
let made = 0;
// no two models share a scene (owner wants each to look like its own): the kind's list first, then any unused scene
const ALL = Object.values(SCENES).flat(), taken = new Set();
function sceneFor(m) {
  const list = SCENES[kindOf(m)], h = hash(m.id);
  for (let i = 0; i < list.length; i++) { const sc = list[(h + i) % list.length]; if (!taken.has(sc)) { taken.add(sc); return sc; } }
  for (let i = 0; i < ALL.length; i++) { const sc = ALL[(h + i) % ALL.length]; if (!taken.has(sc)) { taken.add(sc); return sc; } }
  return list[h % list.length];
}
for (const m of models.slice().sort((a, b) => (a.id < b.id ? -1 : 1))) {
  const name = `${m.id}-${m.released}.jpg`, scene = sceneFor(m), k = kindOf(m);
  if (!force) { const r = await fetch(PUBLIC + name, { method: 'HEAD' }).catch(() => null); if (r && r.ok) { console.log(`have ${name}`); continue; } }
  let buf = null;
  for (let t = 0; !buf && t < 3; t++) { try { buf = await generate(`${scene}. ${STYLE} ${GUARD}`, 'klein', { width: 1024, height: 768 }); } catch (e) { console.warn(`${m.id}: ${e.message}`); } }
  if (!buf) { console.warn(`${m.id}: no picture (kept the plain background)`); continue; }
  const raw = path.join(out, name + '.src');
  fs.writeFileSync(raw, buf);
  try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-q:v', '4', path.join(out, name)]); } catch (e) { fs.copyFileSync(raw, path.join(out, name)); }
  fs.unlinkSync(raw);
  console.log(`made ${name} (${k}: ${scene})`);
  made++;
}
console.log(`ai-art: ${made} made`);

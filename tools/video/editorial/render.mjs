// node render.mjs PLAN.json OUTDIR [--part 3/12 | --missing] [--browsers 3] [--scale 1]   draws the film's frames, or one computer's share of them
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { draw } from './draw.mjs';
const [, , file, out] = process.argv, arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const plan = JSON.parse(fs.readFileSync(file, 'utf8')), [k, n] = arg('--part', '1/1').split('/').map(Number), BLOCK = 8, only = process.argv.includes('--missing');   // small blocks, so slow and quick scenes are shared evenly
const frames = Array.from({ length: plan.frames }, (_, i) => i).filter((i) => Math.floor(i / BLOCK) % n === k - 1).map((i) => [i / plan.fps, `${String(i).padStart(5, '0')}.jpg`]).filter(([, f]) => !only || !fs.existsSync(path.join(out, f)));
if (!frames.length) { console.log('nothing to draw'); process.exit(0); }
await draw({ plan, frames, out, dir: path.join(os.tmpdir(), `hb-3d-${k}`), browsers: +arg('--browsers', 3), scale: +arg('--scale', 1) });

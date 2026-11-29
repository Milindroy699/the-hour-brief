// One-off brand pictures from FLUX on Workers AI (e.g. a Voices pillar's tile/banner art). Run by .github/workflows/brand-art.yml.
//   node tools/social/brand-art.mjs --name principles --n 4 --prompt "…"   -> out/brand-art/<name>-<k>.jpg
import fs from 'node:fs';
import path from 'node:path';
import { generate } from './art.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const name = arg('--name', 'art'), n = Number(arg('--n', '4')), prompt = arg('--prompt', ''), model = arg('--model', 'klein');
if (!prompt) { console.error('--prompt is required'); process.exit(2); }
const dir = 'out/brand-art';
fs.mkdirSync(dir, { recursive: true });
for (let k = 1; k <= n; k++) {
  try { fs.writeFileSync(path.join(dir, `${name}-${k}.jpg`), await generate(prompt, model)); console.log(`made ${name}-${k}.jpg`); }
  catch (e) { console.warn(`${name}-${k}: ${e.message}`); }
}

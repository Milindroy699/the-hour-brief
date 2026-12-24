// Christmas art in the clay style (owner, 2026-12-25: "improve the graphic quality of the christmas … cut out the christmas
// tree pic just like that"): FLUX on Workers AI (art.mjs), each subject on plain white so it cuts out cleanly
// (.github/workflows/xmas-art.yml removes the background with rembg and trims). Fictional subjects only, no text.
//   node tools/social/xmas-art.mjs <outDir>
import fs from 'node:fs';
import path from 'node:path';
import { generate } from './art.mjs';

const CLAY = 'Soft 3D clay render, matte plasticine materials with subtle fingerprint texture, rounded cute shapes, gentle studio lighting from the top left, soft contact shadow, high detail, centred, the whole object in frame with generous margin, isolated on a plain flat pure white background, no text, no letters, no logos.';
const JOBS = [
  ['tree-a', 'klein', 'A cute decorated Christmas tree, plump layered tiers of deep green clay, glossy gold, violet and red baubles, a string of tiny warm glowing lights, a shining gold star on top, three small wrapped presents with gold ribbon bows at its base.'],
  ['tree-b', 'klein', 'A charming round Christmas tree made of soft green clay with little snow caps on each tier, gold and violet ornaments, tiny warm fairy lights, a glowing gold star on top, a small wooden pot base, two wrapped gifts beside it.'],
  ['tree-c', 'schnell', 'A cute Christmas tree, layered green clay tiers dusted with snow, red, gold and violet baubles, golden garland, a bright gold star on top, small presents with bows at the base.'],
  ['tree-bare', 'klein', 'A cute decorated Christmas tree on its own, plump layered tiers of deep green clay, gold, violet and red baubles, a string of tiny warm glowing lights, a shining gold star on top, a small brown trunk, nothing at its base.'],
  ['gift-red', 'schnell', 'A single small wrapped gift box, glossy red clay wrapping with a gold ribbon and a big gold bow.'],
  ['gift-violet', 'schnell', 'A single small wrapped gift box, violet clay wrapping with a gold ribbon and a big gold bow.'],
  ['gift-green', 'schnell', 'A single small wrapped gift box, green clay wrapping with a cream ribbon and a big cream bow.'],
  ['gift-gold', 'schnell', 'A single small wrapped gift box, golden yellow clay wrapping with a red ribbon and a big red bow.'],
  ['santa', 'klein', 'A cute chubby Santa Claus figurine, round friendly face with rosy cheeks and a fluffy white beard, red suit with white trim, holding a small wrapped present, cartoon toy style.'],
  ['snowman', 'schnell', 'A cute little snowman figurine with a violet knitted scarf and a tiny gold star on his hat, coal button eyes and a carrot nose.'],
];

const out = process.argv[2] || 'xmas-art';
fs.mkdirSync(out, { recursive: true });
for (const [id, model, subject] of JOBS) {
  try {
    const buf = await generate(subject + ' ' + CLAY, model, { width: 1024, height: 1024, steps: 8 });
    fs.writeFileSync(path.join(out, `${id}.png`), buf);
    console.log('made', id, model, buf.length);
  } catch (e) { console.log('failed', id, e.message); }
}

// AI presenter test (2026-12-06): a talking-head video of the day's narration from one portrait, on Replicate.
// Tries open-source image+audio -> video models and saves each result, to compare before anything goes daily.
//
//   REPLICATE_API_TOKEN=... node tools/video/avatar-test.mjs --image <url> --audio <url> [--models a/b,c/d] [--out dir]
//
// Each model's input names differ, so they are read from the model's own schema: the first image-like field gets the
// portrait, the first audio-like field gets the narration. Models that can't be found are skipped with a note.
import fs from 'node:fs';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const TOKEN = process.env.REPLICATE_API_TOKEN;
if (!TOKEN) { console.error('REPLICATE_API_TOKEN is not set'); process.exit(1); }
const IMAGE = arg('image'), AUDIO = arg('audio'), OUT = arg('out', 'out/avatar');
if (!IMAGE || !AUDIO) { console.error('--image and --audio (public URLs) are required'); process.exit(1); }
const SEARCH = ['infinitetalk', 'multitalk', 'hallo', 'echomimic', 'sadtalker'];
const H = { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' };
const api = async (p, opt = {}) => { const r = await fetch('https://api.replicate.com/v1' + p, { headers: H, ...opt }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t }; } if (!r.ok) throw new Error(`${r.status} ${p}: ${(j.detail || t).toString().slice(0, 200)}`); return j; };

async function findModels() {
  if (arg('models')) return arg('models').split(',').map((s) => s.trim()).filter(Boolean);
  const found = [];
  for (const q of SEARCH) {
    try {
      const r = await api('/search?query=' + encodeURIComponent(q + ' talking'));
      const m = ((r.models || []).map((x) => x.model || x)).find((x) => x && x.owner && x.name);
      if (m) found.push(`${m.owner}/${m.name}`);
    } catch (e) { console.log(`search ${q}: ${e.message}`); }
  }
  return [...new Set(found)];
}

function pickFields(schema) {
  const props = (((schema || {}).components || {}).schemas || {}).Input?.properties || {};
  const names = Object.keys(props);
  const img = names.find((n) => /^(image|source_image|portrait|face|ref_image|input_image|reference_image|cond_image|image_path|img)$/i.test(n)) || names.find((n) => /image|portrait|face/i.test(n) && props[n].format === 'uri');
  const aud = names.find((n) => /^(audio|driven_audio|audio_file|input_audio|speech|audio_path|cond_audio|wav)$/i.test(n)) || names.find((n) => /audio|speech|wav/i.test(n));
  return { img, aud, names };
}

async function run(slug) {
  const t0 = Date.now();
  const model = await api('/models/' + slug);
  const ver = model.latest_version;
  if (!ver) throw new Error('no public version');
  const { img, aud, names } = pickFields(ver.openapi_schema);
  if (!img || !aud) throw new Error(`can't map inputs (fields: ${names.join(', ')})`);
  const input = { [img]: IMAGE, [aud]: AUDIO };
  console.log(`${slug}: ${img} <- portrait, ${aud} <- narration`);
  let p = await api('/predictions', { method: 'POST', body: JSON.stringify({ version: ver.id, input }) });
  while (!['succeeded', 'failed', 'canceled'].includes(p.status)) {
    await new Promise((r) => setTimeout(r, 8000));
    p = await api('/predictions/' + p.id);
    if (Date.now() - t0 > 25 * 60000) throw new Error('took over 25 minutes');
  }
  if (p.status !== 'succeeded') throw new Error(`${p.status}: ${String(p.error || '').slice(0, 300)}`);
  const url = Array.isArray(p.output) ? p.output.find((u) => /\.mp4/.test(u)) || p.output[0] : (p.output && p.output.video) || p.output;
  const file = path.join(OUT, slug.replace('/', '__') + '.mp4');
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(file, Buffer.from(await (await fetch(url)).arrayBuffer()));
  const secs = Math.round((Date.now() - t0) / 1000);
  const cost = p.metrics && p.metrics.predict_time ? `${Math.round(p.metrics.predict_time)}s of GPU` : 'GPU time not reported';
  return { slug, file, secs, cost };
}

const models = await findModels();
console.log('models to try:', models.join(', ') || '(none found)');
const results = [];
for (const m of models) {
  try { const r = await run(m); results.push(r); console.log(`OK  ${m}: ${r.file} in ${r.secs}s (${r.cost})`); }
  catch (e) { results.push({ slug: m, error: e.message }); console.log(`SKIP ${m}: ${e.message}`); }
}
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 2));

// node --test tools/audio/test/names-check.test.mjs   (no voice model needed)
import test from 'node:test'; import assert from 'node:assert/strict'; import { heard, newWords, wordsOf } from '../names-check.mjs';
test('only words never said before are listed, once, with where they are', () => {
  const n = newWords(["Bids for Zyntrix rose. Zyntrix's bids fell."], new Set(['bids', 'for', 'rose', 'fell'])); assert.deepEqual([...n.keys()], ['Zyntrix']); assert.match(n.get('Zyntrix'), /Bids for Zyntrix rose/);
});
test('names with marks, dots and digits stay whole', () => assert.deepEqual(wordsOf("Nestlé’s Couche-Tard and Ripik.ai, Q2.").map((w) => w.word), ['Nestlé', 'Couche-Tard', 'and', 'Ripik.ai', 'Q2']));
test('the words of the past month are remembered', () => { const h = heard(); assert.ok(h.size > 3000); for (const w of ['Ather', 'Claude', 'lakh']) assert.ok(h.has(w), w); });
test('a recorded day is made again only when the voice would now say something differently', async () => {
  const { execFile } = await import('node:child_process'), http = await import('node:http'), fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-said-')), dir = path.resolve(import.meta.dirname, '..'); let have = null;
  const server = http.createServer((q, r) => { r.writeHead(have ? 200 : 404); r.end(JSON.stringify(have)); }); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const run = () => new Promise((ok) => execFile('node', ['generate.mjs', '--date', '2026-12-30', '--voice', 'asha', '--dry', '--skip-existing', '--out', out], { cwd: dir, env: { ...process.env, R2_PUBLIC_URL: `http://127.0.0.1:${server.address().port}` } }, (e, so, se) => ok(so + se)));
  assert.match(await run(), /Done\./); const m = JSON.parse(fs.readFileSync(path.join(out, 'audio/2026-12-30/manifest.json'), 'utf8')); assert.match(m.modes.quick.said, /^[0-9a-f]{12}$/);
  have = m; assert.match(await run(), /nothing to do/);
  have = { ...m, modes: { quick: { ...m.modes.quick, said: 'older0sounds' } } }; assert.match(await run(), /pronunciation was corrected since\) — recording again/); server.close();
});

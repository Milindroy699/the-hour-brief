// node --test tools/social/test/finance.test.mjs   (no network)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { films, filmFor, check, makeFilmEvening } from '../finance.mjs';
test('the list of films is sound', () => assert.deepEqual(check(), []));
test('a date without a film has none', () => assert.equal(filmFor('2020-01-01'), null));
test('the check catches a missing advice line and a date used twice', () => { const f = films()[0]; assert.equal(check([f, { ...f, slug: 'other', instagram: 'x' }]).length, 2); });
test('the evening files are the film, its cover and its own words', async () => {
  const f = films()[0], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fin-')), asked = [];
  const m = await makeFilmEvening(f, dir, 'http://x', async (u) => { asked.push(u); return new Response(Buffer.alloc(2e6)); });
  assert.deepEqual(asked.sort(), [`http://x/finance/${f.slug}.jpg`, `http://x/finance/${f.slug}.mp4`]);
  assert.equal(m.type, 'finance'); assert.equal(m.caption, f.instagram); assert.ok(m.youtube.title.endsWith('#Shorts'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'evening.json'))).video, 'evening.mp4');
});
test('a film that cannot be fetched is refused, so the quiz is made instead', async () => {
  await assert.rejects(makeFilmEvening(films()[0], os.tmpdir(), 'http://x', async () => new Response('', { status: 404 })), /404/);
});
test('another film of ours can take a day: its own files, not called a finance film', async () => {
  const f = films().find((q) => q.store), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-')), asked = [];
  const m = await makeFilmEvening(f, dir, 'https://x', async (u) => { asked.push(u); return { ok: true, arrayBuffer: async () => new ArrayBuffer(2e6) }; });
  assert.deepEqual(asked, [`https://x/${f.store}.mp4`, `https://x/${f.store}.jpg`]); assert.equal(m.style, 'whatsnew'); assert.equal(m.caption, f.instagram);
  assert.equal(check([{ ...f, instagram: 'no line about how it was made' }]).length, 1);
});

// node --test tools/video/test/explainer.test.mjs   (no network, no ffmpeg)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { check, phrases, align, planOf, storyOf } from '../explainer/explainer.mjs';
import { frame, SPEC } from '../explainer/scenes.mjs';

const REPO = path.resolve(import.meta.dirname, '../../..'), D = '2026-12-28';
const html = fs.readFileSync(path.join(REPO, 'archive', `${D}.html`), 'utf8');
const sample = () => JSON.parse(fs.readFileSync(path.join(REPO, 'social/explainer', `${D}.json`), 'utf8'));
const wrong = (change) => { const s = sample(); change(s); return check(s, html, D).join('\n'); };

test('the example passes the check', () => assert.deepEqual(check(sample(), html, D), []));

test('invented or changed content is refused', () => {
  assert.match(wrong((s) => { s.scenes[0].h[0] = 'A 97% landslide'; }), /97 is not in the story/);
  assert.match(wrong((s) => { s.scenes[3].pct = 71; }), /71 is not in the story/);
  assert.match(wrong((s) => { delete s.scenes[3].big; }), /big is needed/);
  assert.match(wrong((s) => { s.scenes[2].name = 'Elon Musk'; }), /not named in the story/);
  assert.match(wrong((s) => { s.scenes[1].say = 'Chandrasekaran casts the final vote'; }), /exactly the narration/);
  assert.match(wrong((s) => { s.source = 'Bloomberg'; }), /not one of the story's sources/);
  assert.match(wrong((s) => { const { say, h } = s.scenes[5]; s.scenes[5] = { say, h, art: 'quote', text: 'We will never list', who: 'Noel Tata' }; }), /word for word/);
});

test('shape mistakes are refused, not drawn', () => {
  assert.match(wrong((s) => { s.scenes[0].art = 'explosion'; }), /art must be one of/);
  assert.match(wrong((s) => { s.scenes[1].colour = 'red'; }), /not a field here/);
  assert.match(wrong((s) => { s.scenes[0].h[0] = 'x'.repeat(40); }), /at most 24/);
  assert.match(wrong((s) => { s.scenes = s.scenes.slice(0, 3); }), /must be 4 to 8/);
  assert.match(wrong((s) => { s.date = '2026-12-27'; }), /date must be/);
  assert.match(wrong((s) => { s.story = 'biz-99'; }), /not in the .* edition/);
  assert.ok(check(null, html, D).length);
});

test('phrases keep every word; timings run from 0 to the end without gaps and use the pauses', () => {
  const say = storyOf(html, 'biz-1').rawSay, list = phrases(say);
  assert.equal(list.join(' '), say);
  const caps = align(list, 17.75, [2.73, 6.49]);
  assert.equal(caps[0].start, 0);
  assert.ok(Math.abs(caps.at(-1).end - 17.75) < 1e-9);
  caps.slice(1).forEach((c, i) => { assert.ok(Math.abs(c.start - caps[i].end) < 1e-9); assert.ok(c.end > c.start); });
  assert.ok(caps.some((c) => c.start === 2.73), 'a phrase starts at the real pause');
});

test('every moment of the example draws a whole picture', () => {
  const s = sample(), st = storyOf(html, s.story), plan = planOf(s, st.rawSay, 17.75, []);
  for (let t = 0; t < plan.total; t += 0.4) { const f = frame(t, plan); assert.ok(f.startsWith('<svg') && f.endsWith('</svg>')); assert.ok(!/NaN|undefined|Infinity/.test(f), `bad value at ${t}`); }
});

test('the guide lists every drawing', () => {
  const md = fs.readFileSync(path.join(REPO, 'social/explainer/README.md'), 'utf8');
  for (const k of Object.keys(SPEC)) assert.ok(md.includes(`| \`${k}\` |`), k);
});

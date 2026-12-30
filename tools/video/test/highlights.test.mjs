// node --test tools/video/test/highlights.test.mjs   (no network, no ffmpeg)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { check, headline, topFive, joinPlans, words } from '../highlights/highlights.mjs';
import { storyOf } from '../explainer/explainer.mjs'; import { planEditorial } from '../editorial/timing.mjs';
const REPO = path.resolve(import.meta.dirname, '../../..'), D = '2026-12-30', html = fs.readFileSync(path.join(REPO, `archive/${D}.html`), 'utf8');
const sample = () => JSON.parse(fs.readFileSync(path.join(REPO, `social/highlights/${D}.json`), 'utf8')), wrong = (f) => { const s = sample(); f(s); return check(s, html, D).join('\n'); };
test('the five are the app\'s rings: each section\'s first, then its second', () => assert.deepEqual(topFive(html), ['ai-1', 'biz-1', 'mkt-1', 'ai-2', 'biz-2']));
test('the example passes', () => assert.deepEqual(check(sample(), html, D), []));
test('wrong stories, order, figures and words are refused', () => {
  assert.match(wrong((s) => { s.stories.reverse(); }), /keep the order/);
  assert.match(wrong((s) => { s.stories[1].story = 'biz-4'; }), /not one of today's five/);
  assert.match(wrong((s) => { s.stories = s.stories.slice(0, 2); }), /must be 3 to 5/);
  assert.match(wrong((s) => { s.stories[1] = s.stories[0]; }), /same story twice/);
  assert.match(wrong((s) => { s.stories[0].scenes[2].value = '399-1'; }), /399 is not in the story/);
  assert.match(wrong((s) => { s.stories[2].scenes[0].say = 'Markets fall a little today'; }), /exactly the narration/);
  assert.match(wrong((s) => { s.stories[0].source = 'Reuters'; }), /not one of the story's sources/);
  assert.match(wrong((s) => { s.caption = 'A 77% fall'; }), /77 is not in these stories/);
  assert.match(wrong((s) => { delete s.ask; }), /ask is missing/);
});
test('one timeline: no gaps, every word inside its scene, pieces cover all but the end card', () => {
  const s = sample(), parts = s.stories.map((p) => { const say = p.scenes.map((x) => x.say), n = say.join(' ').length, V = n / 14.5; let a = 0; return planEditorial(p, p.scenes.map((x) => { const start = a; a += x.say.length / say.join('').length * V; return { ...x, start, end: a }; }), V, null, 4); });
  const p = joinPlans(s, parts); assert.equal(p.scenes[0].start, 0); assert.equal(p.stories.length, 5);
  p.scenes.slice(1).forEach((x, i) => assert.ok(Math.abs(x.start - p.scenes[i].end) < 1e-6)); assert.ok(Math.abs(p.scenes.at(-1).end - p.voice) < 1e-6);
  for (const x of p.scenes) { assert.ok(x.end > x.start); for (const w of x.words) assert.ok(w.at >= x.start - 0.01 && w.at < x.end, `${w.t} ${w.at} ${x.start}-${x.end}`); }
  p.stories.forEach((z, i) => assert.equal(z.start, i ? p.stories[i - 1].end : 0)); assert.equal(p.frames, Math.round((p.voice + 4) * 30)); assert.match(p.scenes.at(-1).kick, /5 OF 5/);
});
test('the posts name every story and say the voice is AI', () => {
  const w = words({ s: sample(), html, edition: 134, when: '30 December 2026' });
  assert.ok(w.youtube.title.length <= 100); assert.ok(w.instagram.caption.length <= 2200);
  for (const p of sample().stories) { const h = headline(html, p.story); assert.ok(w.youtube.description.includes(h)); assert.ok(w.instagram.caption.includes(h)); }
  for (const t of [w.youtube.description, w.instagram.caption]) assert.match(t, /AI-generated voice\. Not investment advice/); assert.match(w.instagram.caption, /F&O expiry/); assert.doesNotMatch(JSON.stringify(w), /undefined|NaN/);
});

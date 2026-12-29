// node --test tools/video/test/explainer.test.mjs   (no network, no ffmpeg)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { check, phrases, align, planOf, storyOf } from '../explainer/explainer.mjs';
import { frame, SPEC } from '../explainer/scenes.mjs';
import { layout } from '../editorial/layout.mjs';
import { matchTimes, planEditorial, trimPauses } from '../editorial/timing.mjs';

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

// ---- the 3D look ----
const L = (say, key) => layout(say, key), W = 1080;
test('the key words: needed in the writer\'s check, taken from the narration, not already on the drawing', () => {
  const strict = (change) => { const s = sample(); change(s); return check(s, html, D, true).join('\n'); };
  assert.equal(strict(() => {}), '');
  assert.match(strict((s) => { delete s.scenes[0].key; }), /key is missing/);
  assert.match(strict((s) => { s.scenes[0].key = 'rejects'; }), /not in its "say"/);
  assert.match(strict((s) => { s.scenes[2].key = 'dissent'; }), /already on the drawing/);
  const old = sample(); old.scenes.forEach((x) => delete x.key); assert.deepEqual(check(old, html, D), [], 'a script without key words still makes a video');
});
test('every spoken word is on screen once, inside the frame, clear of the picture and of the apps\' buttons', () => {
  const says = ['Tata Sons’ board approves a public-listing plan,', 'Chandrasekaran casts the deciding vote', 'A chairman casting the deciding vote against the trust that owns two-thirds of the company', 'Profit jumped to ₹1,24,500 crore in one quarter', 'internationalisation, telecommunications and pharmaceuticals', 'It is over', 'The Reserve Bank of India kept its main interest rate at 5.25% for a third time in a row,', 'OpenAI', 'Microsoft-backed OpenAI will now let its employees sell shares worth 10 billion dollars', ...Object.values(sample().scenes).map((s) => s.say)];
  for (const say of says) for (const key of [undefined, say.split(' ').slice(-1)[0], say.split(' ').slice(0, 1)[0], say.split(' ').slice(1, 3).join(' ')]) {
    const l = L(say, key || undefined), n = say.split(' ').length; assert.deepEqual(l.words.map((w) => w.i).sort((a, b) => a - b), [...Array(n).keys()], say);
    for (const w of l.words) { assert.ok(w.x >= 40 && w.x + w.w <= W - 40, `${w.t} runs off in "${say}" (${Math.round(w.x)} to ${Math.round(w.x + w.w)})`); assert.ok(w.y > 215 && w.y < 1735, `${w.t} at ${w.y} in "${say}"`); assert.ok(w.size >= 40); }
    assert.ok(l.zone[1] - l.zone[0] > 480, `no room for the picture in "${say}" / ${key}: ${l.zone.map(Math.round)}`);
  }
});
test('word times: misheard words are filled in, nonsense is refused', () => {
  const text = 'Tata Sons’ board approves a public-listing plan, Chandrasekaran casts the deciding vote'.split(' '), heard = [['Tata', 0, 0.2], ['Sun\'s', 0.2, 0.6], ['board', 0.7, 0.9], ['approves', 0.9, 1.2], ['a', 1.2, 1.6], ['public', 1.6, 1.8], ['listing', 1.8, 2.1], ['plan.', 2.1, 2.5], ['Chandushikran', 2.8, 3.3], ['cast', 3.3, 3.5], ['a', 3.6, 3.8], ['deciding', 3.8, 4.1], ['vote', 4.1, 4.5]];
  const t = matchTimes(text, heard); assert.equal(t[3], 0.9); assert.equal(t.at(-1), 4.1); assert.equal(t[7], 2.8);
  assert.equal(matchTimes(text, [['Thank', 0, 1], ['you', 1, 2]]), null);
  assert.equal(matchTimes(text, heard.map(([w], i) => [w, i * 0.04, i * 0.04 + 0.04])), null);
  const sc = [{ say: text.slice(0, 7).join(' '), art: 'people', start: 0, end: 2.6 }, { say: text.slice(7).join(' '), art: 'number', start: 2.6, end: 4.6 }];
  for (const h of [heard, null]) { const p = planEditorial({ ask: 'x?', source: 'y' }, sc, 4.6, h, 4), at = p.scenes.flatMap((s) => [...s.words].sort((a, b) => a.i - b.i).map((w) => w.at)); at.slice(1).forEach((v, i) => assert.ok(v > at[i])); assert.equal(p.scenes[0].start, 0); assert.equal(p.scenes[1].end, 4.6); assert.equal(p.scenes[0].end, p.scenes[1].start); }
});
test('every drawing and every icon and building has a 3D scene', () => {
  const src = fs.readFileSync(path.join(REPO, 'tools/video/editorial/scenes.js'), 'utf8'), obj = fs.readFileSync(path.join(REPO, 'tools/video/editorial/objects.js'), 'utf8');
  for (const k of Object.keys(SPEC)) assert.ok(src.includes(`\nS.${k} = `), k);
  for (const k of [...SPEC.item.icon, ...SPEC.place.kind]) assert.match(obj, new RegExp(`\\n  ${k}: `), k);
});

test('the guide lists every drawing', () => {
  const md = fs.readFileSync(path.join(REPO, 'social/explainer/README.md'), 'utf8');
  for (const k of Object.keys(SPEC)) assert.ok(md.includes(`| \`${k}\` |`), k);
});

test('a word heard together with the silence before it starts where the silence ends', () => {
  assert.deepEqual(trimPauses([['said.', 1, 1.4], ['The', 1.4, 2.1], ['board', 2.1, 2.5]], [1.86, 2.48]), [['said.', 1, 1.4], ['The', 1.86, 2.1], ['board', 2.1, 2.5]]);
  assert.deepEqual(trimPauses([['a', 0, 1]]), [['a', 0, 1]]);
});

test('commas inside a line stay, so a list reads as a list; the line and the big words end without one', () => {
  const t = (say, key) => L(say, key).words.sort((a, b) => a.i - b.i).map((w) => w.t).join(' ');
  assert.equal(t('Four US states sue OpenAI, Anthropic, Google and Meta,', 'sue'), 'Four US states sue OpenAI, Anthropic, Google and Meta');
  assert.equal(t('the fight is over the rule, not the need.', 'rule'), 'the fight is over the rule not the need');
});

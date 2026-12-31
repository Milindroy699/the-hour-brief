// node --test tools/audio/test/talk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { check, opening, CLOSING, pieces, named } from '../talk.mjs';
const ROOT = path.resolve(import.meta.dirname, '../../..');
const html = fs.readFileSync(path.join(ROOT, 'archive/2026-12-31.html'), 'utf8');
const good = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'social/talk/2026-12-31.json'), 'utf8'));
const says = (s, re) => assert.ok(check(s, html).some((b) => re.test(b)), `expected ${re}: ${check(s, html).join(' | ')}`);
test('the example is sound', () => assert.deepEqual(check(good(), html), []));
test('a figure that is not in the stories is refused', () => { const s = good(); s.parts[1].lines[0][1] += ' Down 3.14%.'; says(s, /figure 3\.14/); });
test('a figure from another part is refused too', () => { const s = good(); s.parts[2].lines[0][1] += ' That is 226 crore.'; says(s, /figure 226/); });
test('advice, a story that does not exist, and one voice going on and on are refused', () => {
  let s = good(); s.parts[1].lines[3][1] = 'You should buy metals.'; says(s, /advice/);
  s = good(); s.parts[0].stories.push('ai-99'); says(s, /no story ai-99/);
  s = good(); s.parts[0].lines.splice(1, 0, ['asha', 'One.'], ['asha', 'Two.']); says(s, /three times/);
});
test('it always says they are AI voices and that it is not advice', () => { assert.match(opening('2026-12-31').flat().join(' '), /AI voices/); assert.match(CLOSING.flat().join(' '), /not financial advice/); });
test('moods: read from the line, never spoken, and never all the same', () => {
  assert.deepEqual(pieces('[firm] One. Two. [quiet] Three.'), [{ mood: 'firm', text: 'One. Two.' }, { mood: 'quiet', text: 'Three.' }]);
  assert.deepEqual(pieces('Why?').concat(pieces('Yes!'), pieces('Yes.')).map((x) => x.mood), ['curious', 'excited', 'plain']);
  let s = good(); s.parts[0].lines[0][1] = '[angry] Hello.'; says(s, /no mood called "angry"/);
  s = good(); s.parts.forEach((p) => p.lines.forEach((l) => { l[1] = '[plain] ' + l[1].replace(/\[[a-z]+\]\s*/g, ''); })); says(s, /only 1 moods/); says(s, /40% at most/);
});
test('the hosts say their own names right', () => assert.equal(named("I'm Asha. Arjun's here."), "I'm {Asha|ˈɑːʃɑː}. {Arjun|ˈʌɾdʒʊn}'s here."));

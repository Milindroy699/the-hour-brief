// node --test tools/audio/test/kokoro.test.mjs   (no voice model needed)
import test from 'node:test'; import assert from 'node:assert/strict'; import { isKokoro, sayable, voiceFor } from '../kokoro.mjs'; import { SAID, withSounds } from '../said.mjs';
test('which voices are free', () => { assert.ok(isKokoro('hf_alpha')); assert.ok(isKokoro('hf_alpha:0.55+bf_emma:0.45')); assert.ok(isKokoro('asha') && isKokoro('arjun')); assert.ok(!isKokoro('neha')); });
test('Asha on weekdays, Arjun at weekends', () => assert.deepEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'].map(voiceFor), ['asha', 'asha', 'arjun', 'arjun', 'asha']));
test('money, percent, ranges and capitals are spelled out', () => {
  for (const [a, b] of [['pays $14.5 billion for it', 'pays 14.5 billion dollars for it'], ['₹1,250 crore', '1250 crore rupees'], ['₹1.5 lakh crore', '1.5 lakh crore rupees'], ['$5.', '5 dollars.'], ['a ₹999 trick', 'a 999 rupees trick'],
    ['fell 0.41%', 'fell 0.41 percent'], ['passed 331-0', 'passed 331 to 0'], ['4-to-1 gap', '4-to-1 gap'], ['$10-12 billion', '10 to 12 billion dollars'], ['cross 164,725 for 2026,', 'cross 164725 for twenty twenty-six,'], ['a ₹46-crore Series B', 'a 46 crore rupee Series B'], ["2026's layoffs in 2030", "twenty twenty-six's layoffs in twenty thirty"], ['sold 2,026 units, ₹2,026 and 2026-27', 'sold 2026 units, 2026 rupees and 2026 to 27'], ['by mid-2027.', 'by mid-twenty twenty-seven.'], ['a $1-billion-plus loan', 'a 1 billion dollars-plus loan'], ['$4/$20 per million', '4 dollars and 20 dollars per million'], ['the EV/EBITDA (+0.04%)', 'the EV EBITDA (plus 0.04 percent)'], ['230+ firms', '230 plus firms'], ['since 2015', 'since twenty fifteen'], ['a 25bps cut', 'a 25 basis points cut'], ['back above 60,000.', 'back above 60000.']]) assert.equal(sayable(a), b);
});
test('names and capitals carry their exact sounds', () => {
  for (const [a, b] of [["Ather's AI-driven scooter", "{Ather|ˈeɪθə}'s {AI|ˌeɪˈaɪ} driven scooter"], ['IPOs in FY27', '{IPO|ˌaɪpˌiːˈəʊ}s in {FY|ˌɛfwˈaɪ} 27'], ['the US-China deal', 'the {US|jˌuːˈɛs} China deal'], ['GPT-5.2', '{GPT|dʒˌiːpˌiːtˈiː} 5.2'], ['5 lakhs', '5 {lakh|lˈɑːk}s'],
    ['Gather, Black and OpenAI', 'Gather, Black and OpenAI'], ['NOT a BIG day', 'NOT a BIG day'], ['Couche-Tard', '{Couche-Tard|kˌuːʃtˈɑː}']]) assert.equal(withSounds(a), b);
  for (const [w, p] of Object.entries(SAID)) assert.match(p, /^[abdefhijklmnopstuvwzæɐɑɒɔəɛɜɡɪŋɹʃʊʌʒðθːˈˌ]+$/, w), assert.ok(p.includes('ˈ'), w);
});

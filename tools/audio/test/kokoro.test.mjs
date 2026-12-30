// node --test tools/audio/test/kokoro.test.mjs   (no voice model needed)
import test from 'node:test'; import assert from 'node:assert/strict'; import { isKokoro, sayable, voiceFor } from '../kokoro.mjs';
test('which voices are free', () => { assert.ok(isKokoro('hf_alpha')); assert.ok(isKokoro('hf_alpha:0.55+bf_emma:0.45')); assert.ok(isKokoro('asha') && isKokoro('arjun')); assert.ok(!isKokoro('neha')); });
test('Asha on weekdays, Arjun at weekends', () => assert.deepEqual(['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'].map(voiceFor), ['asha', 'asha', 'arjun', 'arjun', 'asha']));
test('money, percent, ranges and capitals are spelled out', () => {
  for (const [a, b] of [['pays $14.5 billion for it', 'pays 14.5 billion dollars for it'], ['₹1,250 crore', '1250 crore rupees'], ['₹1.5 lakh crore', '1.5 lakh crore rupees'], ['$5.', '5 dollars.'], ['a ₹999 trick', 'a 999 rupees trick'],
    ['fell 0.41%', 'fell 0.41 percent'], ['passed 331-0', 'passed 331 to 0'], ['4-to-1 gap', '4-to-1 gap'], ['$10-12 billion', '10 to 12 billion dollars'], ['cross 164,725 for 2026,', 'cross 164725 for 2026,'], ['IT stocks', 'I T stocks'], ['enterprise CIOs', 'enterprise C I Os'], ['the AI bill', 'the A I bill'], ['Ather Energy overtakes', 'Ayther Energy overtakes'], ['SEBI and it', 'SEBI and it'], ['back above 60,000.', 'back above 60000.']]) assert.equal(sayable(a), b);
});

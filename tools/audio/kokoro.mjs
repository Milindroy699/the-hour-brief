// The free voice (owner, 2026-12-30: "replace the Sarvam AI voice"): Kokoro, run by kokoro.py on the machine itself. No key, no
// credit. Our two voices have names (shown in the player as "Asha (AI voice)"); a raw Kokoro voice or mix (it has a "_") works too, for
// try-outs. Any other name is Sarvam's.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { withSounds } from './said.mjs';
export const VOICES = { asha: 'hf_alpha:0.55+bf_emma:0.45', arjun: 'hm_omega:0.55+bm_george:0.45' };
export const isKokoro = (voice) => voice in VOICES || /_/.test(voice);
// owner, 2026-12-31: "voice 3 and voice 6 is good. use voice 3 mostly" -> Asha on weekdays, Arjun at weekends
export const voiceFor = (date) => ([0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay()) ? 'arjun' : 'asha');
const MONEY = { $: 'dollars', '₹': 'rupees', '€': 'euros', '£': 'pounds' }, ONE = { $: 'dollar', '₹': 'rupee', '€': 'euro', '£': 'pound' }, SIZE = '(?:trillion|billion|million|thousand|lakh crore|lakh|crore)', UNIT = '(?:[\\s-]?(?:trillion|billion|million|thousand|lakh crore|lakh|crore)\\b)?';
const TENS = { 1: '', 2: 'twenty', 3: 'thirty', 4: 'forty' }, ONES = ' one two three four five six seven eight nine'.split(' '), TEENS = 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
// what Sarvam worked out by itself and this voice needs spelled out: money, percent, ranges (names and capitals: said.mjs)
export function sayable(t) {
  return String(t).replace(/\/(?=[$₹€£])/g, ' and ').replace(/(?<=\p{L})\/(?=\p{L})/gu, ' ').replace(/(\d)\+(?=\s|$)/g, '$1 plus')
    .replace(new RegExp(`(?<![\\d.,$₹€£])(?<!\\d[-–])20([1-4]\\d)(?![\\d.]\\d|\\d|,\\d|\\s?%|[-–]\\d|[\\s-]?${SIZE}\\b)`, 'g'), (m, y) => `twenty ${TENS[y[0]]}${y[0] === '1' ? TEENS[y[1]] : +y[1] ? '-' + ONES[y[1]] : ''}`)      // 2026, a year
    .replace(new RegExp(`([$₹€£])(\\d[\\d,]*(?:\\.\\d+)?)-(${SIZE})\\b(?!-)`, 'g'), (m, c, n, u) => `${n} ${u} ${ONE[c]}`)      // a ₹46-crore round
    .replace(/(?<=\d),(?=\d)/g, '')
    .replace(new RegExp(`([$₹€£])\\s?(\\d+(?:\\.\\d+)?)(\\s?(?:to|-|–)\\s?)[$₹€£]?(\\d+(?:\\.\\d+)?)(${UNIT})`, 'g'), (m, c, a, _, b, u) => `${a} to ${b}${u} ${MONEY[c]}`)
    .replace(new RegExp(`([$₹€£])\\s?(\\d+(?:\\.\\d+)?)(${UNIT})`, 'g'), (m, c, n, u) => `${n}${u.replace('-', ' ')} ${MONEY[c]}`)
    .replace(/(\d)\s?%/g, '$1 percent')
    .replace(/(\d)\s?[-–]\s?(?=\d)/g, '$1 to ')
    .replace(/(^|[\s(])[-−](?=\d)/g, '$1minus ').replace(/(^|[\s(])\+(?=\d)/g, '$1plus ')
    .replace(/(\d)\s?bps\b/g, '$1 basis points')
    .replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
}
export async function kokoroAll(texts, { voice, speed = 1.08, procs = 2 }) {      // -> one WAV buffer a text, in order
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hb-kokoro-')), home = process.env.KOKORO_DIR || path.join(os.homedir(), '.cache', 'kokoro'), out = texts.map((_, i) => path.join(dir, `${i}.wav`));
  const items = texts.map((t, i) => ({ text: withSounds(sayable(t)), out: out[i] })), n = Math.min(procs, items.length);
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => {
    const job = path.join(dir, `job-${k}.json`); fs.writeFileSync(job, JSON.stringify({ model: path.join(home, 'kokoro-v1.0.onnx'), voices: path.join(home, 'voices-v1.0.bin'), voice: VOICES[voice] || voice, speed, items: items.filter((_, i) => i % n === k) }));
    const p = spawn(process.env.KOKORO_PYTHON || 'python3', [path.join(import.meta.dirname, 'kokoro.py'), job], { stdio: ['ignore', 'inherit', 'inherit'] }); p.on('error', no); p.on('close', (c) => (c ? no(new Error(`kokoro.py ended with ${c}`)) : ok()));
  })));
  const wavs = out.map((f) => fs.readFileSync(f)); fs.rmSync(dir, { recursive: true, force: true }); return wavs;
}

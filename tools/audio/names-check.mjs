// The daily voice check (owner, 2026-12-31: "you have to make reviews every day for the voice fixes"). How to do it: VOICE-CHECK.md
//   node tools/audio/names-check.mjs DATE          words of that edition the voice has never said before, with the sounds it will make
//   node tools/audio/names-check.mjs DATE --done   after the review: remember them (heard.txt), so tomorrow lists only new ones
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { buildUnits } from './script.mjs'; import { sayable } from './kokoro.mjs'; import { withSounds } from './said.mjs';
const DIR = import.meta.dirname, HEARD = path.join(DIR, 'heard.txt'), WORD = /[\p{L}][\p{L}\p{N}'’.&-]*[\p{L}\p{N}]|\p{L}/gu;
export const wordsOf = (text) => [...text.matchAll(WORD)].map((m) => ({ word: m[0].replace(/['’]s$/, ''), at: m.index }));
export const heard = () => new Set(fs.existsSync(HEARD) ? fs.readFileSync(HEARD, 'utf8').split('\n').filter(Boolean) : []);
// a word starting a sentence is not new when its small-letter form is known
export function newWords(texts, known) {
  const out = new Map(); for (const t of texts) for (const { word, at } of wordsOf(t)) if (!known.has(word) && !known.has(word.toLowerCase()) && !out.has(word)) out.set(word, t.slice(Math.max(0, at - 40), at + word.length + 40).replace(/\s+/g, ' '));
  return out;
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === import.meta.filename) {
  const date = process.argv[2]; if (!/^\d{4}-\d\d-\d\d$/.test(date || '')) { console.error('Give a date: names-check.mjs 2026-12-31'); process.exit(1); }
  const texts = buildUnits(fs.readFileSync(path.join(DIR, '../../archive', `${date}.html`), 'utf8'), 'quick').map((u) => u.text), known = heard(), fresh = newWords(texts, known);
  if (process.argv.includes('--done')) { fs.writeFileSync(HEARD, [...new Set([...known, ...fresh.keys()])].sort().join('\n') + '\n'); console.log(`${fresh.size} words remembered`); process.exit(0); }
  const numbers = [...new Set(texts.map(sayable).flatMap((t) => [...t.matchAll(/(?:\S+ )?\S*[\d$₹€£%+=/@#*]\S*(?: \S+){0,3}/g)].map((m) => m[0])))];
  const ask = [...fresh.keys(), ...numbers].map((t) => withSounds(t)), f = path.join(os.tmpdir(), `hb-names-${process.pid}.json`); fs.writeFileSync(f, JSON.stringify(ask));
  const said = execFileSync(process.env.KOKORO_PYTHON || 'python3', [path.join(DIR, 'sounds.py'), f], { encoding: 'utf8' }).split('\n'); fs.rmSync(f);
  console.log(`NEW WORDS (${fresh.size}): word [sounds] …where it is said…`); [...fresh].forEach(([w, c], i) => console.log(`${w} [${said[i]}]${ask[i].includes('{') ? ' (exact)' : ''} …${c}…`));
  console.log(`\nNUMBERS (${numbers.length}): as written out for the voice [sounds]`); numbers.forEach((n, i) => console.log(`${n} [${said[fresh.size + i]}]`));
}

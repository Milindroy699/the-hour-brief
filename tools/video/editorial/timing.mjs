// When is each word of the narration said? Whisper hears the times but mishears some words, so its list is matched to the known
// text (only the times are used). Without it, or when too little matches, the old estimate by word length is used.
import { layout } from './layout.mjs';
const bare = (w) => w.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
const like = (a, b) => { if (!a || !b) return 0; if (a === b) return 1; const m = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) m[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return 1 - m[a.length][b.length] / Math.max(a.length, b.length); };
export function matchTimes(text, heard) {                         // -> [start of every word] or null
  const A = text.map(bare), B = heard.map((h) => bare(h[0])), n = A.length, m = B.length, S = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  const sim = (i, j) => { const q = like(A[i], B[j]); return q >= 0.5 ? q : -0.6; };
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) S[i][j] = Math.max(S[i - 1][j], S[i][j - 1], S[i - 1][j - 1] + sim(i - 1, j - 1));
  const at = Array(n).fill(null); let i = n, j = m, hit = 0;
  while (i && j) { if (S[i][j] === S[i - 1][j]) i--; else if (S[i][j] === S[i][j - 1]) j--; else { i--; j--; at[i] = heard[j][1]; hit++; } }
  let gap = 0, run = 0; for (const t of at) { run = t === null ? run + 1 : 0; gap = Math.max(gap, run); }
  const k = at.filter((t) => t !== null), rushed = k.some((t, q) => q >= 5 && t - k[q - 5] < 0.6);   // nobody says 5 words in 0.6 seconds
  return hit / n >= 0.6 && gap <= 5 && !rushed ? at : null;
}
// Whisper sometimes counts the silence before a word as part of it: such a word starts where the silence ends
export const trimPauses = (heard, pauses = []) => heard.map(([w, a, b, ...x]) => { const p = pauses.filter((q) => q > a && q < b - 0.05).pop(); return [w, p ?? a, b, ...x]; });
export function planEditorial(script, scenes, voice, heard, end, pauses = []) {  // scenes: [{say (as published), start, end (the estimate), ...}]
  const lists = scenes.map((s) => s.say.trim().split(/\s+/)), all = lists.flat(), at = heard && matchTimes(all, trimPauses(heard, pauses)), est = [];
  scenes.forEach((s, k) => { const L = lists[k], w = L.map((t) => t.length + 1.5), sum = w.reduce((a, b) => a + b, 0); let acc = 0; L.forEach((_, i) => { est.push(s.start + acc / sum * (s.end - s.start)); acc += w[i]; }); });
  const T = est.slice();
  if (at) { const known = [...at.keys()].filter((i) => at[i] !== null); for (let i = 0; i < T.length; i++) { const p = known.filter((k) => k <= i).pop(), n = known.find((k) => k >= i); if (at[i] !== null) T[i] = at[i]; else { const a = p === undefined ? [-1, 0] : [p, at[p]], b = n === undefined ? [T.length, voice] : [n, at[n]], len = (q) => all.slice(a[0] < 0 ? 0 : a[0], q).reduce((x, y) => x + y.length + 1.5, 0); T[i] = a[1] + (b[1] - a[1]) * len(i) / Math.max(1, len(b[0])); } } for (let i = 1; i < T.length; i++) T[i] = Math.max(T[i], T[i - 1] + 0.04); }
  let k = 0, studio = 0; const out = scenes.map((s, i) => { const n = lists[i].length, l = layout(s.say, s.key), times = T.slice(k, k + n), start = i ? Math.max(0, times[0] - 0.1) : 0; k += n; return { ...s, start, zone: l.zone, words: l.words.map((w) => ({ ...w, at: times[w.i] })) }; });
  out.forEach((s, i) => { s.end = i + 1 < out.length ? out[i + 1].start : voice; });
  // a boardroom scene is dark; studio scenes are light, and every second one in a row is dark
  const ROOMS = ['people', 'person', 'split', 'scale', 'deadline', 'doc', 'quote', 'place', 'hosts', 'whys', 'cinema']; for (const s of out) { if (ROOMS.includes(s.art)) { s.dark = true; studio = 0; } else s.dark = studio++ % 2 === 1; }
  return { voice, total: voice + end, scenes: out, ask: script.ask, source: script.source, heard: !!at };
}

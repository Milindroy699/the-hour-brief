// Music and effects for the explainer, made from sine waves and noise (no files, no licence). A soft pad with plucks; a whoosh
// at each scene change, a thud when a stamp lands, a chime on the end card. The chords change by day.
import fs from 'node:fs';
const R = 48000, PI2 = Math.PI * 2;
const SETS = [
  [[110, 164.8, 220, 261.6], [87.3, 174.6, 220, 261.6], [130.8, 164.8, 196, 261.6], [98, 146.8, 196, 246.9]],
  [[98, 146.8, 196, 233.1], [77.8, 155.6, 196, 233.1], [116.5, 146.8, 174.6, 233.1], [87.3, 130.8, 174.6, 220]],
  [[123.5, 185, 246.9, 293.7], [98, 196, 246.9, 293.7], [146.8, 185, 220, 293.7], [110, 164.8, 220, 277.2]],
];
export function makeSound(file, { total, cuts = [], hits = [], end, day = 0 }) {
  const N = Math.round(total * R), L = new Float32Array(N), Q = new Float32Array(N);
  let seed = 12345 + day; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
  const add = (t, d, v, pan, f) => { const k = Math.round(t * R), n = Math.round(d * R); for (let i = 0; i < n; i++) { const j = k + i; if (j < 0 || j >= N) { f(i / R); continue; } const x = f(i / R) * v; L[j] += x * (1 - Math.max(0, pan)); Q[j] += x * (1 + Math.min(0, pan)); } };
  const tone = (t, f, d, v, { a = 0.01, dec = 4, pan = 0 } = {}) => add(t, d, v, pan, (s) => (Math.sin(PI2 * f * s) + 0.3 * Math.sin(PI2 * 2 * f * s) + 0.12 * Math.sin(PI2 * 3 * f * s)) * Math.min(1, s / a) * Math.exp(-dec * s) * Math.min(1, (d - s) / 0.05));
  const pad = (t, f, d, v) => add(t, d, v, 0, (s) => (Math.sin(PI2 * f * s) + 0.6 * Math.sin(PI2 * f * 1.004 * s) + 0.2 * Math.sin(2 * PI2 * f * s)) * Math.max(0, Math.min(1, s / 0.6, (d - s) / 0.6)));
  const thud = (t, v) => add(t, 0.5, v, 0, (s) => Math.sin(PI2 * (55 * s + 3.2 * (1 - Math.exp(-22 * s)))) * Math.exp(-11 * s) + rnd() * 0.35 * Math.exp(-60 * s));
  const whoosh = (t, v, d = 0.45) => { let y = 0; add(t, d, v, 0, (s) => { const p = s / d; y += (0.02 + 0.16 * Math.sin(Math.PI * p)) * (rnd() - y); return y * Math.sin(Math.PI * p) ** 2; }); };
  const ch = SETS[day % SETS.length];
  for (let t = 0, i = 0; t < total - 0.8; t += 2.7, i++) { const c = ch[i % 4]; for (const f of c) pad(t, f, Math.min(3.2, total - t), 0.02); for (let k = 0; k < 6; k++) if (t + k * 0.45 < total - 0.8) tone(t + k * 0.45, c[1 + (k % 3)] * 2, 0.9, 0.03, { dec: 5, pan: k % 2 ? 0.4 : -0.4 }); }
  for (const x of cuts) whoosh(x - 0.1, 0.55);
  for (const x of hits) thud(x, 0.42);
  [523.3, 659.3, 784, 1046.5].forEach((f, k) => tone(end + 0.35 + k * 0.1, f, 1.8, 0.075, { dec: 2.6 }));
  const b = Buffer.alloc(44 + N * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { const f = Math.min(1, (N - i) / R / 0.8); b.writeInt16LE(Math.max(-1, Math.min(1, L[i] * f)) * 32000 | 0, 44 + i * 4); b.writeInt16LE(Math.max(-1, Math.min(1, Q[i] * f)) * 32000 | 0, 46 + i * 4); }
  fs.writeFileSync(file, b);
}

// Where the spoken words go on screen. Every word of the narration is shown, once, when it is said: the lead-in at the top, the
// key words very big, the rest under them. Pure arithmetic (no browser), so the tests can check that nothing runs off the frame.
import { width } from '../explainer/text.mjs';
export const W = 1080, H = 1920, SIDE = 78, TOP = 222, KEY = 1372, FLOOR = 1690;      // FLOOR: below it Instagram and YouTube put their own buttons
const FACE = { n: { sp: -0.03 }, i: { sp: -0.045 } }, STOP = new Set('a an the of to in on at by for and or but is are was were be been it its this that with as from over into than then will would has have had not no more most their his her they he she we you our your'.split(' '));
const wd = (t, size, f) => width(t, size, f, FACE[f].sp * size), bare = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}%₹$€£]+/gu, '');
// the key words when the script does not name them: a figure, else a name, else the longest word, late in the line if possible
export function guessKey(ws) {
  const s = ws.map((w, i) => { const b = bare(w); return (/\d/.test(w) ? 9 : 0) + (STOP.has(b) || b.length < 4 ? -20 : 0) + Math.min(b.length, 10) * 0.6 + (/^\p{Lu}/u.test(w) && i ? 2 : 0) + i / ws.length * 3 - (b.length > 13 ? 4 : 0); });
  let a = s.indexOf(Math.max(...s)), b = a + 1; if (/\d/.test(ws[a]) && ws[b] && /^(%|crore|lakh|million|billion|trillion|per|percent|points|bps|years?|days?|months?)/i.test(ws[b])) b++;
  return [a, b];
}
export function keySpan(ws, key) { if (!key) return guessKey(ws); const k = key.split(/\s+/).map(bare); for (let i = 0; i + k.length <= ws.length; i++) if (k.every((x, j) => bare(ws[i + j]) === x)) return [i, i + k.length]; return null; }
function flow(items, max) {                                       // items: {t, i, size, f} -> lines, words sharing a baseline
  const L = [[]]; let w = 0;
  for (const it of items) { const ww = wd(it.t, it.size, it.f), last = L[L.length - 1].at(-1), gap = last ? Math.min(it.size, last.size) * 0.26 : 0; if (w + gap + ww > max && L[L.length - 1].length) { L.push([]); w = 0; } const l = L[L.length - 1]; const x = w + (l.length ? gap : 0); l.push({ ...it, x, w: ww }); w = x + ww; }
  return L;
}
const place = (L, y, align) => { const out = []; for (const l of L) { const big = Math.max(...l.map((q) => q.size)), tot = l[l.length - 1].x + l[l.length - 1].w, x0 = align === 'left' ? SIDE : (W - tot) / 2; y += big * 0.8; for (const q of l) out.push({ ...q, x: x0 + q.x, y }); y += big * 0.26; } return { out, end: y }; };
export function layout(say, key) {
  const ws = say.trim().split(/\s+/), [a, b] = keySpan(ws, key) || guessKey(ws), max = W - 2 * SIDE, item = (i, size, f, role) => ({ t: ws[i].replace(/^[-–—]+$/, '–').replace(i >= a && i < b || i === ws.length - 1 ? /(?<=.)[.,;:]+$/ : /(?<=.)[.;]+$/, ''), i, size, f, role });
  const keyText = ws.slice(a, b).map((t) => t.replace(/(?<=.)[.,;:]+$/, '')), fit = (top, f) => { let z = top; while (z > 60 && keyText.reduce((n, t) => n + wd(t, z, f), 0) + (keyText.length - 1) * z * 0.26 > max) z -= 3; return z; };
  const pre = ws.slice(0, a), post = ws.slice(b), res = [];
  const small = (from, to, size, limit) => { let z = size, L; for (;;) { L = flow(ws.slice(from, to).map((_, q) => item(from + q, z, 'i', 'say')), max); if (L.length <= limit || z < 46) return L; z -= 3; } };
  if (!pre.length && post.length) {                                // the key words open the line: they lead at the top
    const z = fit(210, 'n'), p = place(flow(keyText.map((_, q) => item(a + q, z, 'n', 'key')), max + 40), TOP, 'left'); res.push(...p.out);
    const short = post.join(' ').length <= 26, L = small(b, ws.length, short ? 88 : 80, short ? 1 : 3);
    res.push(...place(L, short ? p.end + 8 : FLOOR - 60 - L.length * 86, short ? 'left' : 'center').out);
    return { words: res, zone: [p.end + (short ? 118 : 24), short ? 1500 : FLOOR - 90 - L.length * 86] };
  }
  const n = pre.join(' ').length, cand = pre.map((w, i) => [i, STOP.has(bare(w)) ? 0 : bare(w).length]).sort((x, y) => y[1] - x[1])[0], hero = cand && cand[1] > 3 ? cand[0] : -1; let k = n <= 16 ? 1.25 : n <= 34 ? 1.08 : 0.94, p;
  if (pre.length) for (;;) { p = place(flow(pre.map((_, i) => (i === hero ? item(i, Math.min(150 * k, 150 * k * max / Math.max(max, wd(ws[i], 150 * k, 'n'))), 'n', 'hero') : item(i, 82 * k, 'i', 'say'))), max), TOP, 'left'); if (p.end <= 590 || k < 0.5) break; k -= 0.05; }
  if (p) res.push(...p.out);
  const L2 = post.length ? small(b, ws.length, 78, 2) : [], z = fit(L2.length > 1 ? 220 : 262, 'i'), rows = L2.reduce((s, l) => s + Math.max(...l.map((q) => q.size)) * 1.06, 0), y = Math.min(KEY, FLOOR - rows - z * 1.06), q = place(flow(keyText.map((_, j) => item(a + j, z, 'i', 'key')), max + 4), y, 'center');
  res.push(...q.out); if (L2.length) res.push(...place(L2, q.end - z * 0.04, 'center').out);
  return { words: res, zone: [Math.max(p ? p.end : 0, 400) + 24, y + z * 0.06] };
}

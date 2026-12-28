// Text for the explainer frames: the site's WOFF fonts as TTF files (resvg reads only TTF/OTF), and text widths, so a long
// label is drawn smaller instead of running off its box.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const FONTS = path.resolve(import.meta.dirname, '../../../fonts');
const FACES = {
  n: ['Newsreader', 500, ['newsreader-latin-500-normal', 'newsreader-latin-ext-500-normal']],
  i: ['Inter', 700, ['inter-latin-700-normal', 'inter-latin-ext-700-normal']],
  g: ['Space Grotesk', 700, ['space-grotesk-latin-700-normal', 'space-grotesk-latin-ext-700-normal']],
};
export function woffToTtf(b) {
  const n = b.readUInt16BE(12), parts = [];
  const head = Buffer.alloc(12 + 16 * n);
  b.copy(head, 0, 4, 8); head.writeUInt16BE(n, 4);
  let at = head.length;
  for (let i = 0; i < n; i++) {
    const o = 44 + i * 20, off = b.readUInt32BE(o + 4), clen = b.readUInt32BE(o + 8), len = b.readUInt32BE(o + 12);
    let d = b.subarray(off, off + clen);
    if (clen < len) d = zlib.inflateSync(d);
    const e = 12 + 16 * i;
    b.copy(head, e, o, o + 4); head.writeUInt32BE(b.readUInt32BE(o + 16), e + 4); head.writeUInt32BE(at, e + 8); head.writeUInt32BE(len, e + 12);
    const pad = Buffer.alloc((4 - (len % 4)) % 4);
    parts.push(d, pad); at += len + pad.length;
  }
  return Buffer.concat([head, ...parts]);
}
// the family name inside the file (the serif's 500 file calls itself something else than "Newsreader")
function familyName(ttf) {
  for (let i = 0; i < ttf.readUInt16BE(4); i++) {
    const o = 12 + 16 * i; if (ttf.toString('latin1', o, o + 4) !== 'name') continue;
    const t = ttf.readUInt32BE(o + 8), str = t + ttf.readUInt16BE(t + 4), got = {};
    for (let k = 0; k < ttf.readUInt16BE(t + 2); k++) { const r = t + 6 + k * 12, id = ttf.readUInt16BE(r + 6); if (ttf.readUInt16BE(r) !== 3) continue; const at = str + ttf.readUInt16BE(r + 10), b = Buffer.from(ttf.subarray(at, at + ttf.readUInt16BE(r + 8))).swap16(); got[id] = b.toString('utf16le'); }
    return got[16] || got[1];
  }
  return '';
}
// advance widths from cmap (format 4) + hmtx
function metrics(ttf) {
  const t = {}, n = ttf.readUInt16BE(4);
  for (let i = 0; i < n; i++) { const o = 12 + 16 * i; t[ttf.toString('latin1', o, o + 4)] = ttf.readUInt32BE(o + 8); }
  const upm = ttf.readUInt16BE(t.head + 18), nh = ttf.readUInt16BE(t.hhea + 34), subs = ttf.readUInt16BE(t.cmap + 2);
  let c = 0;
  for (let i = 0; i < subs; i++) { const o = t.cmap + ttf.readUInt32BE(t.cmap + 4 + i * 8 + 4); if (ttf.readUInt16BE(o) === 4) c = o; }
  const seg = c ? ttf.readUInt16BE(c + 6) / 2 : 0;
  return (code) => {
    for (let i = 0; i < seg; i++) {
      const end = ttf.readUInt16BE(c + 14 + i * 2);
      if (code > end) continue;
      const start = ttf.readUInt16BE(c + 16 + seg * 2 + i * 2);
      if (code < start) return 0;
      const delta = ttf.readUInt16BE(c + 16 + seg * 4 + i * 2), rp = c + 16 + seg * 6 + i * 2, ro = ttf.readUInt16BE(rp);
      let g = ro ? ttf.readUInt16BE(rp + ro + (code - start) * 2) : code;
      if (!g) return 0;
      g = (g + delta) & 0xffff;
      return g ? ttf.readUInt16BE(t.hmtx + Math.min(g, nh - 1) * 4) / upm : 0;
    }
    return 0;
  };
}
const faces = {};
export const fontFiles = [];
{
  const dir = path.join(os.tmpdir(), 'hb-explainer-fonts');
  fs.mkdirSync(dir, { recursive: true });
  for (const [k, [family, weight, files]] of Object.entries(FACES)) {
    const ms = [], names = [];
    for (const f of files) {
      const ttf = woffToTtf(fs.readFileSync(path.join(FONTS, `${f}.woff`))), out = path.join(dir, `${f}.ttf`), tmp = `${out}.${process.pid}.${Math.random().toString(36).slice(2)}`;
      fs.writeFileSync(tmp, ttf); fs.renameSync(tmp, out);          // several workers start at once
      fontFiles.push(out); ms.push(metrics(ttf)); names.push(familyName(ttf));
    }
    faces[k] = { family: [...new Set([...names, family])].join(', '), weight, w: new Map(), of: (code) => ms[0](code) || ms[1](code) };
  }
}
const chW = (f, ch) => { let v = f.w.get(ch); if (v === undefined) { v = f.of(ch.codePointAt(0)); f.w.set(ch, v); } return v; };
// characters none of our fonts can draw (they would come out as empty boxes)
export const missing = (s, c = 'i') => [...String(s)].filter((ch) => ch.trim() && !chW(faces[c], ch));
export const width = (s, size, c = 'n', spacing = 0) => { let w = 0; for (const ch of String(s)) w += (chW(faces[c], ch) || 0.6) * size + spacing; return w; };
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// T(x, y, size, text, colour, face, anchor, {max width, letter spacing})
export function T(x, y, size, s, fill = '#fff', c = 'n', anchor = 'middle', { max = 0, sp = 0 } = {}) {
  const f = faces[c], w = width(s, size, c, sp);
  if (max && w > max) { const k = max / w; size *= k; sp *= k; }
  return `<text x="${x}" y="${y}" font-size="${size.toFixed(2)}" fill="${fill}" font-family="${f.family}" font-weight="${f.weight}" text-anchor="${anchor}"${sp ? ` letter-spacing="${sp}"` : ''}>${esc(s)}</text>`;
}
// words into balanced lines (at most `max` characters each)
export function wrap(s, max) {
  const words = String(s).trim().split(/\s+/), pack = (m) => { const L = ['']; for (const w of words) { const n = L[L.length - 1] ? L[L.length - 1] + ' ' + w : w; if (n.length > m && L[L.length - 1]) L.push(w); else L[L.length - 1] = n; } return L; };
  let L = pack(max);
  for (let m = max - 1; m > 8; m--) { const k = pack(m); if (k.length > L.length || k.some((l) => l.length > max)) break; L = k; }
  return L;
}
export const family = (c) => `font-family="${faces[c].family}" font-weight="${faces[c].weight}"`;

// The reading-habit badges as enamel pins (owner, 2026-12-26: "improve the image quality of the reading habit badges so
// that it looks cool"). They match the painted quiz badges in brand/rewards/badges/ (metal rim, enamel face, rim dots)
// with a morning theme: a dawn sky, the sun rising over an open book, and the streak number. The rim climbs with the
// streak: bronze (3), silver (7), gold (30), gold with laurels (100), gold with laurels and stars (365).
//
//   node tools/brand/read-badges.mjs      writes brand/rewards/badges/read3.webp … read365.webp (400 px, transparent)
import { launch } from '../browser-tests/cdp.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'brand/rewards/badges');
const FONT = 'data:font/woff2;base64,' + fs.readFileSync(path.join(ROOT, 'webfonts/space-grotesk-latin-wght-normal.woff2')).toString('base64');
const SIZE = 400;

const METAL = {
  bronze: ['#ffd9b5', '#c27a43', '#f0b585', '#8a4d22', '#e8a46d'],
  silver: ['#ffffff', '#aeb8c6', '#f2f5f9', '#7c8696', '#dfe4eb'],
  gold: ['#fff3c4', '#d9a53a', '#fbe7a6', '#a8741f', '#f2cd6b'],
};
const BADGES = [
  { id: 'read3', n: '3', metal: 'bronze' },
  { id: 'read7', n: '7', metal: 'silver' },
  { id: 'read30', n: '30', metal: 'gold' },
  { id: 'read100', n: '100', metal: 'gold', laurel: true },
  { id: 'read365', n: '365', metal: 'gold', laurel: true, stars: true },
];

function svg(b) {
  const m = METAL[b.metal];
  const dots = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return `<circle cx="${(128 + Math.cos(a) * 99).toFixed(1)}" cy="${(128 + Math.sin(a) * 99).toFixed(1)}" r="2.6" fill="url(#rim)" opacity=".95"/>`;
  }).join('');
  const rays = Array.from({ length: 11 }, (_, i) => {
    const a = Math.PI + (i / 10) * Math.PI, x = 128 + Math.cos(a) * 92, y = 176 + Math.sin(a) * 92;
    return `<line x1="128" y1="176" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#ffe6a3" stroke-width="5" stroke-linecap="round" opacity=".22"/>`;
  }).join('');
  // laurel: leaves along the lower rim, both sides
  const leaf = (side) => Array.from({ length: 7 }, (_, i) => {
    const a = (side < 0 ? 200 - i * 16 : -20 + i * 16) * Math.PI / 180;
    const x = 128 + Math.cos(a) * 124, y = 128 + Math.sin(a) * 124;
    const rot = (a * 180 / Math.PI) + 90 + (side < 0 ? 35 : -35);
    return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="14" ry="5.5" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="url(#rim)" stroke="#7a5313" stroke-width=".8"/>`;
  }).join('');
  const star = (x, y, r) => {
    const p = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; return `${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`; }).join(' ');
    return `<polygon points="${p}" fill="url(#rim)" stroke="#7a5313" stroke-width="1"/>`;
  };
  const fs3 = b.n.length >= 3 ? 50 : b.n.length === 2 ? 64 : 76;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -14 284 284" width="${SIZE}" height="${SIZE}">
  <defs>
    <style>@font-face { font-family: SG; src: url(${FONT}) format('woff2'); font-weight: 300 700; }</style>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${m[0]}"/><stop offset=".3" stop-color="${m[1]}"/><stop offset=".55" stop-color="${m[2]}"/><stop offset=".8" stop-color="${m[3]}"/><stop offset="1" stop-color="${m[4]}"/>
    </linearGradient>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b1850"/><stop offset=".45" stop-color="#4b33b8"/><stop offset=".72" stop-color="#b8579b"/><stop offset="1" stop-color="#ffa15c"/>
    </linearGradient>
    <radialGradient id="sun" cx=".5" cy=".45" r=".6">
      <stop offset="0" stop-color="#fff8d6"/><stop offset=".55" stop-color="#ffd36b"/><stop offset="1" stop-color="#ff9a3d"/>
    </radialGradient>
    <linearGradient id="page" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e9e3ff"/></linearGradient>
    <radialGradient id="gloss" cx=".35" cy=".2" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <clipPath id="face"><circle cx="128" cy="128" r="92"/></clipPath>
    <filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#1a0f3a" flood-opacity=".35"/></filter>
    <filter id="txt" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#120a35" flood-opacity=".55"/></filter>
  </defs>
  <g filter="url(#drop)">
    ${b.laurel ? leaf(-1) + leaf(1) : ''}
    <circle cx="128" cy="128" r="118" fill="url(#rim)"/>
    <circle cx="128" cy="128" r="110" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="2"/>
    <circle cx="128" cy="128" r="106" fill="#140f3a"/>
    <circle cx="128" cy="128" r="104" fill="url(#sky)"/>
    ${dots}
    <g clip-path="url(#face)">
      <circle cx="128" cy="128" r="92" fill="url(#sky)"/>
      ${rays}
      <circle cx="128" cy="178" r="40" fill="url(#sun)"/>
      <circle cx="128" cy="178" r="52" fill="#ffd36b" opacity=".18"/>
      <!-- the open book -->
      <path d="M58 196 Q93 180 126 192 L126 236 Q93 224 58 238 Z" fill="url(#page)" stroke="#5b43c9" stroke-width="2"/>
      <path d="M198 196 Q163 180 130 192 L130 236 Q163 224 198 238 Z" fill="url(#page)" stroke="#5b43c9" stroke-width="2"/>
      <path d="M70 204 Q95 194 118 201 M70 214 Q95 204 118 211 M138 201 Q161 194 186 204 M138 211 Q161 204 186 214" stroke="#b7a9f2" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="74" cy="70" r="1.8" fill="#fff" opacity=".9"/><circle cx="182" cy="62" r="1.4" fill="#fff" opacity=".8"/><circle cx="160" cy="92" r="1.2" fill="#fff" opacity=".7"/><circle cx="92" cy="104" r="1.1" fill="#fff" opacity=".6"/>
    </g>
    <text x="128" y="${b.n.length >= 3 ? 136 : 140}" text-anchor="middle" font-family="SG" font-weight="700" font-size="${fs3}" letter-spacing="-2" fill="#fff" filter="url(#txt)">${b.n}</text>
    <circle cx="128" cy="128" r="104" fill="url(#gloss)"/>
    ${b.stars ? star(128, 14, 13) + star(96, 20, 9) + star(160, 20, 9) : ''}
  </g>
</svg>`;
}

// Chrome draws each SVG (font embedded) onto a canvas and encodes it as WebP
const c = await launch(9397);
await c.goto('about:blank', 300);
for (const b of BADGES) {
  const webp = await c.ev(`(async () => {
    const svg = ${JSON.stringify(svg(b))};
    const im = new Image(); im.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); await im.decode();
    await new Promise((r) => setTimeout(r, 120)); await im.decode();
    const cv = document.createElement('canvas'); cv.width = cv.height = ${SIZE};
    cv.getContext('2d').drawImage(im, 0, 0, ${SIZE}, ${SIZE});
    return cv.toDataURL('image/webp', 0.9).split(',')[1];
  })()`);
  if (!webp || webp.__error) { console.error(b.id, webp && webp.__error); process.exitCode = 1; continue; }
  const buf = Buffer.from(webp, 'base64');
  fs.writeFileSync(path.join(OUT, b.id + '.webp'), buf);
  console.log(b.id + '.webp', Math.round(buf.length / 1024) + ' KB');
}
await c.close();

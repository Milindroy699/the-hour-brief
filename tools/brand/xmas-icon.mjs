// The Christmas Play Store icon (2026-12-25, owner: "new christmas app icon with a hat"): the 512px store icon with a
// Santa hat on the hourglass. Store listing only (the phone's launcher icon is in the app build); swap back after 6 Jan.
//   node tools/brand/xmas-icon.mjs  ->  mobile/play-store/icon-512-xmas.png
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = path.resolve(import.meta.dirname, '../..');
const { Resvg } = createRequire(path.join(root, 'tools/video/package.json'))('@resvg/resvg-js');
const icon = fs.readFileSync(path.join(root, 'mobile/play-store/icon-512.png')).toString('base64');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<defs>
  <linearGradient id="red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5a4f"/><stop offset=".55" stop-color="#d6332b"/><stop offset="1" stop-color="#9c1f1a"/></linearGradient>
  <radialGradient id="fur" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f1eefa"/><stop offset="1" stop-color="#cfc8e6"/></radialGradient>
  <radialGradient id="pom" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".65" stop-color="#efeaf8"/><stop offset="1" stop-color="#c4bce0"/></radialGradient>
  <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#0a0620" flood-opacity=".55"/></filter>
</defs>
<image href="data:image/png;base64,${icon}" width="512" height="512"/>
<g filter="url(#sh)" transform="rotate(-5 256 90) translate(0 6)">
  <!-- the cone, flopping to the right -->
  <path d="M152 88 C170 46 226 22 292 26 C346 30 386 56 404 100 C394 86 376 76 356 78 C340 82 330 90 326 96 Z" fill="url(#red)"/>
  <path d="M300 30 C340 36 374 58 392 88 C380 80 366 76 352 78 C336 62 320 46 300 30 Z" fill="#7d1612" opacity=".35"/>
  <path d="M152 88 C170 46 226 22 292 26 C258 34 216 54 198 90 Z" fill="#ffffff" opacity=".14"/>
  <!-- the fur band over the hourglass's top cap -->
  <rect x="126" y="70" width="268" height="46" rx="23" fill="url(#fur)"/>
  <rect x="140" y="76" width="200" height="10" rx="5" fill="#fff" opacity=".7"/>
  <!-- the pom-pom -->
  <circle cx="404" cy="110" r="28" fill="url(#pom)"/>
  <circle cx="395" cy="100" r="8" fill="#fff" opacity=".8"/>
</g>
</svg>`;
const out = path.join(root, 'mobile/play-store/icon-512-xmas.png');
fs.writeFileSync(out, new Resvg(svg, { fitTo: { mode: 'width', value: 512 } }).render().asPng());
console.log('wrote', path.relative(root, out));

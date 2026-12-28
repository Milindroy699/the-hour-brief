// The drawings for the daily explainer video: one function per kind of scene, all in one style (night violet, gold, faceless
// people). Everything is SVG drawn from (seconds into the scene, the script's labels), so the same script always gives the
// same video. The kinds and their fields are listed in social/explainer/README.md; SPEC below is what --check enforces.
import fs from 'node:fs';
import path from 'node:path';
import { T, wrap, width, family, esc } from './text.mjs';

const REPO = path.resolve(import.meta.dirname, '../../..');
const S = Math.sin, PI = Math.PI;
const C = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const P = (t, a, d) => C((t - a) / d);
const E = (x) => 1 - Math.pow(1 - x, 3);
const IO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const B = (x) => { const c = 1.70158; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const TONE = { good: '#37c28d', bad: '#ff7a66', gold: '#ffd27a', violet: '#b4a2ff' };
const tone = (s, d = 'gold') => TONE[s.tone] || TONE[d];
const g = (tr, o, i) => (o <= 0.002 ? '' : `<g transform="${tr}" opacity="${o.toFixed(3)}">${i}</g>`);
const at = (x, y, s, i, o = 1, r = 0) => g(`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${r.toFixed(2)}) scale(${Math.max(s, 0.001).toFixed(4)})`, o, i);
const glow = (x, y, r, o, id = 'glow') => (o <= 0.01 ? '' : `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})" opacity="${o.toFixed(3)}"/>`);
const shadow = (x, y, rx, o = 0.5) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.12}" fill="#05030f" opacity="${o}"/>`;

export const DEFS = `<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1f63"/><stop offset=".55" stop-color="#15102f"/><stop offset="1" stop-color="#0a0818"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
<radialGradient id="red"><stop offset="0" stop-color="#ff7a66" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a66" stop-opacity="0"/></radialGradient>
<radialGradient id="grn"><stop offset="0" stop-color="#37c28d" stop-opacity=".5"/><stop offset="1" stop-color="#37c28d" stop-opacity="0"/></radialGradient>
<radialGradient id="vio"><stop offset="0" stop-color="#8b6cf6" stop-opacity=".6"/><stop offset="1" stop-color="#8b6cf6" stop-opacity="0"/></radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe3a0"/><stop offset=".5" stop-color="#f2b84b"/><stop offset="1" stop-color="#c17f1c"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a5603d"/><stop offset="1" stop-color="#4b2430"/></linearGradient>
<linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e9dfcd"/></linearGradient>
<linearGradient id="vi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b4a2ff"/><stop offset="1" stop-color="#5e43f3"/></linearGradient>
<linearGradient id="rd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffa595"/><stop offset="1" stop-color="#d9452f"/></linearGradient>
<linearGradient id="gr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ff0c6"/><stop offset="1" stop-color="#1f9d74"/></linearGradient>
<linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a57c4"/><stop offset="1" stop-color="#2f2368"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3ecff"/><stop offset="1" stop-color="#a99bd6"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a4f86"/><stop offset="1" stop-color="#1d1739"/></linearGradient>
<linearGradient id="skinlight" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3c9a8"/><stop offset="1" stop-color="#cf9470"/></linearGradient>
<linearGradient id="skinmedium" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d99c72"/><stop offset="1" stop-color="#a86a48"/></linearGradient>
<linearGradient id="skindark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f5c3f"/><stop offset="1" stop-color="#5a3424"/></linearGradient>
<filter id="sh" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#05030f" flood-opacity=".55"/></filter>
</defs>`;
// the paper grain: slow to draw, the same on every frame, so it is drawn once and laid over the video by ffmpeg
export const GRAIN = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 -.18"/></filter><rect width="1080" height="1920" filter="url(#n)" opacity=".10"/></svg>';

// ---- people: faceless, so no real person's face is ever drawn; the name tag says who it is ----
const HAIR = { black: '#231b29', brown: '#5a3a2b', grey: '#97949f', blonde: '#d8ae68', white: '#dedbe6', red: '#a8492c' };
const SUITS = [['#3b2f74', '#2a2158', '#f2b84b'], ['#284c6b', '#1d3a54', '#ff8f7a'], ['#57489f', '#40348a', '#7fdcbf']];
function man(look = {}, n = 0, m = {}) {
  const [suit, lap, tie] = SUITS[n % 3], { arm = 0, tilt = 0, br = 0 } = m;
  const hair = HAIR[look.hairColor] || HAIR.black, style = look.hair || 'short', skin = `url(#skin${look.skin || 'medium'})`;
  const neck = { light: '#c98e6c', medium: '#96593b', dark: '#4d2c1e' }[look.skin || 'medium'], outfit = look.outfit || 'suit';
  const hand = arm ? `<g transform="rotate(${-150 * arm} 150 -150)"><path d="M120 -178 Q190 -170 196 -90 L190 40 Q160 62 128 40 L116 -90Z" fill="${suit}"/><rect x="126" y="34" width="66" height="22" rx="8" fill="#fff"/><path d="M128 56 h62 q8 50 -14 70 q-20 12 -38 0 q-20 -24 -10 -70Z" fill="${skin}"/></g>` : '';
  const back = style === 'long' ? `<path d="M-96 -372 Q-104 -480 0 -484 Q104 -480 96 -372 L108 -226 Q60 -196 0 -200 Q-60 -196 -108 -226Z" fill="${hair}"/>` : style === 'bun' ? `<circle cx="0" cy="-492" r="40" fill="${hair}"/>` : '';
  const top = style === 'bald' ? '' : style === 'turban'
    ? `<path d="M-92 -366 Q-112 -486 0 -496 Q112 -486 92 -366 Q50 -412 0 -414 Q-50 -412 -92 -366Z" fill="${look.hairColor ? hair : '#6a4ff5'}"/><path d="M-90 -376 Q-20 -470 70 -462 M-96 -404 Q-30 -486 30 -492" stroke="#fff" stroke-opacity=".22" stroke-width="7" fill="none"/>`
    : `<path d="M-86 -352 Q-98 -470 -6 -474 Q100 -480 86 -352 Q78 -374 70 -404 Q20 -396 -34 -420 Q-66 -404 -72 -384Z" fill="${hair}"/>`;
  const beard = look.beard || style === 'turban' ? `<path d="M-79 -344 Q-72 -250 0 -246 Q72 -250 79 -344 Q60 -306 0 -304 Q-60 -306 -79 -344Z" fill="${style === 'turban' && !look.hairColor ? HAIR.black : hair}"/>` : '';
  const body = outfit === 'hoodie'
    ? `<path d="M-200 0 Q-206 -170 -96 -204 L-42 -228 H42 L96 -204 Q206 -170 200 0Z" fill="${suit}"/><path d="M-84 -210 Q0 -130 84 -210 Q70 -250 0 -240 Q-70 -250 -84 -210Z" fill="${lap}"/><path d="M-26 -160 v66 M26 -160 v66" stroke="#fff" stroke-opacity=".7" stroke-width="7" stroke-linecap="round"/>`
    : outfit === 'blouse'
      ? `<path d="M-200 0 Q-206 -170 -96 -204 L-42 -228 H42 L96 -204 Q206 -170 200 0Z" fill="${suit}"/><path d="M-46 -230 L0 -70 L46 -230Z" fill="#f7f3ff"/><path d="M-50 -232 L-96 -202 L-62 -150 L-78 -138 L0 0 L-6 -70Z" fill="${lap}"/><path d="M50 -232 L96 -202 L62 -150 L78 -138 L0 0 L6 -70Z" fill="${lap}"/><circle cx="0" cy="-190" r="9" fill="url(#gold)"/>`
      : `<path d="M-200 0 Q-206 -170 -96 -204 L-42 -228 H42 L96 -204 Q206 -170 200 0Z" fill="${suit}"/><path d="M-48 -230 L0 -96 L48 -230Z" fill="#f7f3ff"/><path d="M-14 -200 h28 l8 26 -14 92 -8 14 -8 -14 -14 -92Z" fill="${tie}"/><path d="M-50 -232 L-96 -202 L-62 -150 L-78 -138 L0 0 L-8 -92Z" fill="${lap}"/><path d="M50 -232 L96 -202 L62 -150 L78 -138 L0 0 L8 -92Z" fill="${lap}"/>`;
  return `<g transform="translate(0 ${br.toFixed(2)})">${hand}<g transform="rotate(${tilt.toFixed(2)} 0 -240)">${back}</g>${body}<path d="M-200 0 Q-206 -170 -96 -204 L-60 -219 Q-150 -120 -140 0Z" fill="#fff" opacity=".07"/>
 <g transform="rotate(${tilt.toFixed(2)} 0 -240)"><path d="M-34 -282 h68 v52 q-34 34 -68 0Z" fill="${neck}"/><ellipse cx="-80" cy="-346" rx="15" ry="24" fill="${skin}"/><ellipse cx="80" cy="-346" rx="15" ry="24" fill="${skin}"/><path d="M-78 -380 Q-78 -444 0 -444 Q78 -444 78 -380 V-338 Q74 -262 0 -256 Q-74 -262 -78 -338Z" fill="${skin}"/>${beard}${top}${look.glasses ? '<g fill="none" stroke="#1b1430" stroke-width="7"><rect x="-58" y="-366" width="48" height="36" rx="13"/><rect x="10" y="-366" width="48" height="36" rx="13"/><path d="M-10 -352 h20"/></g>' : ''}</g></g>`;
}

// ---- small pieces ----
const tag = (x, y, a, b, o, col = '#f2b84b', w = 430) => { x = C(x, 60 + w / 2, 1020 - w / 2); return at(x, y, 0.8 + 0.2 * B(o), `<rect x="${-w / 2}" y="-56" width="${w}" height="${b ? 116 : 92}" rx="26" fill="#0c0a1e" opacity=".9" stroke="${col}" stroke-width="3"/>${T(0, b ? -6 : 4, 38, a, '#fff', 'n', 'middle', { max: w - 40 })}${b ? T(0, 36, 27, b, col, 'i', 'middle', { max: w - 40 }) : ''}`, C(o)); };
const stamp = (x, y, s, txt, col, p, r, paper) => {
  if (p <= 0 || !txt) return '';
  if (paper && col === TONE.good) col = '#1f9d74'; if (paper && col === TONE.bad) col = '#cf3f2b'; if (paper && col === TONE.gold) col = '#a86b10'; if (paper && col === TONE.violet) col = '#5e43f3';
  return at(x, y, s * (2.4 - 1.4 * E(p)), `${paper ? '' : '<rect x="-250" y="-70" width="500" height="140" rx="18" fill="#120c2b" opacity=".92"/>'}<rect x="-250" y="-70" width="500" height="140" rx="18" fill="none" stroke="${col}" stroke-width="11"/><rect x="-234" y="-54" width="468" height="108" rx="10" fill="none" stroke="${col}" stroke-width="4"/>${T(0, 28, 82, String(txt).toUpperCase(), col, 'g', 'middle', { max: 430, sp: 4 })}`, C(p * 2.2), r);
};
const pill = (x, y, s, w, fill, col, size = 40, h = 84) => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${Math.min(26, h / 2)}" fill="${fill}"/>${T(x, y + size * 0.35, size, s, col, 'g', 'middle', { max: w - 34 })}`;
const room = () => `<g><rect x="90" y="560" width="900" height="560" rx="26" fill="#221950"/>${[0, 1, 2].map((i) => `<g transform="translate(${120 + i * 290} 590)"><rect width="260" height="500" rx="12" fill="#3a2d80"/><circle cx="${150 - i * 20}" cy="150" r="110" fill="url(#vio)"/>${[0, 1, 2, 3, 4].map((k) => { const h = 90 + ((i * 5 + k * 7) % 6) * 48; return `<rect x="${8 + k * 50}" y="${500 - h}" width="44" height="${h}" fill="#1a1340"/>${[0, 1, 2, 3].map((j) => (h > j * 46 + 50 ? `<rect x="${16 + k * 50}" y="${516 - h + j * 46}" width="9" height="14" fill="#ffd27a" opacity="${0.35 + 0.45 * ((i + j * 3 + k) % 3) / 2}"/><rect x="${34 + k * 50}" y="${516 - h + j * 46}" width="9" height="14" fill="#ffd27a" opacity="${0.2 + 0.5 * ((i * 2 + j + k) % 3) / 2}"/>` : '')).join('')}`; }).join('')}</g>`).join('')}</g>`;
const table = '<path d="M60 1010 Q540 940 1020 1010 L1080 1190 Q540 1270 0 1190Z" fill="url(#wood)" filter="url(#sh)"/><path d="M60 1010 Q540 940 1020 1010 L1026 1028 Q540 958 54 1028Z" fill="#e0a070" opacity=".5"/>';
const sheet = (title, w = 500, h = 250) => `<rect x="${-w / 2}" y="${-h * 0.44}" width="${w}" height="${h}" rx="12" fill="url(#paper)" filter="url(#sh)"/>${T(0, -h * 0.136, 50, title, '#231a4d', 'n', 'middle', { max: w - 60 })}<path d="M${-w / 2 + 60} 0 h${w - 120} M${-w / 2 + 60} ${h * 0.45} h${w * 0.5}" stroke="#cfc5dc" stroke-width="10" stroke-linecap="round"/>`;
// a counted-up figure: "₹2,115 crore" runs from 0 to 2,115; anything that isn't one plain number just appears
export function count(v, p) {
  const m = /^([^\d]*)(\d[\d,]*)(\.\d+)?([^\d]*)$/.exec(String(v));
  if (!m || p >= 1) return String(v);
  const dec = m[3] ? m[3].length - 1 : 0, n = Number(m[2].replace(/,/g, '') + (m[3] || ''));
  let s = (n * p).toFixed(dec);
  if (m[2].includes(',')) { let [a, b] = s.split('.'); a = a.replace(/\B(?=(\d{3})+(?!\d))/g, ','); s = b ? `${a}.${b}` : a; }
  return m[1] + s + m[4];
}

// ---- objects (item scenes): each drawn in a 500x500 space around 0,0 ----
const ICON = {
  lock: (u, col) => { const o = P(u, 0.5, 0.35) * (col === TONE.bad ? 1 : 0); return `<path d="M-90 -30 v-90 a90 90 0 0 1 180 0 v${90 - 0 * o}" transform="rotate(${28 * E(o)} 90 -30)" fill="none" stroke="url(#stone)" stroke-width="38" stroke-linecap="round"/><rect x="-150" y="-40" width="300" height="240" rx="36" fill="url(#gold)" filter="url(#sh)"/><circle cx="0" cy="66" r="30" fill="#4a2f05"/><rect x="-11" y="76" width="22" height="62" rx="10" fill="#4a2f05"/>`; },
  shield: () => '<path d="M0 -220 L180 -150 V10 Q170 150 0 225 Q-170 150 -180 10 V-150Z" fill="url(#vi)" filter="url(#sh)"/><path d="M0 -220 L180 -150 V10 Q170 150 0 225Z" fill="#fff" opacity=".12"/><path d="M-80 0 l58 62 l108 -124" fill="none" stroke="#fff" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>',
  globe: (u) => { const r = 200; return `<circle r="${r}" fill="url(#wall)" filter="url(#sh)"/><g fill="none" stroke="#c9bcff" stroke-width="7" opacity=".8"><circle r="${r}"/><path d="M-200 0 H200 M-174 -100 H174 M-174 100 H174"/>${[0, 1, 2].map((k) => `<ellipse rx="${Math.abs(r * Math.cos(u * 0.5 + k * PI / 3)).toFixed(1)}" ry="${r}"/>`).join('')}</g><circle cx="70" cy="-60" r="20" fill="#ffd27a"/><circle cx="-90" cy="50" r="20" fill="#ffd27a"/><path d="M70 -60 Q-40 -90 -90 50" fill="none" stroke="#ffd27a" stroke-width="8" stroke-dasharray="4 22" stroke-linecap="round" stroke-dashoffset="${(-u * 60).toFixed(1)}"/>`; },
  truck: (u) => { const w = (x) => `<g transform="translate(${x} 130) rotate(${(u * 260).toFixed(1)})"><circle r="48" fill="#120c2b"/><circle r="24" fill="#a99bd6"/><path d="M-22 0 h44 M0 -22 v44" stroke="#120c2b" stroke-width="7"/></g>`; return `<g transform="translate(0 ${(3 * S(u * 14)).toFixed(1)})"><rect x="-240" y="-130" width="310" height="240" rx="18" fill="url(#stone)" filter="url(#sh)"/><path d="M80 -70 h90 l64 86 v94 H80Z" fill="url(#vi)" filter="url(#sh)"/><path d="M104 -44 h54 l42 58 h-96Z" fill="#120c2b"/></g>${w(-140)}${w(150)}<path d="M-330 60 h-50 M-300 0 h-90 M-320 -60 h-40" stroke="#b4a2ff" stroke-width="10" stroke-linecap="round" opacity=".6"/>`; },
  ship: (u) => `<g transform="rotate(${(2.4 * S(u * 1.8)).toFixed(2)})">${[0, 1, 2, 3].map((i) => [0, 1].map((j) => `<rect x="${-190 + i * 82}" y="${-60 - j * 66}" width="76" height="60" rx="6" fill="${['url(#gold)', 'url(#vi)', 'url(#rd)', 'url(#gr)'][(i + j * 2) % 4]}"/>`).join('')).join('')}<path d="M140 0 v-150 h70 v150Z" fill="url(#stone)"/><path d="M-250 0 H270 L210 120 H-190Z" fill="url(#rd)" filter="url(#sh)"/></g><path d="M-330 ${120 + 6 * S(u * 2)} q55 -36 110 0 t110 0 t110 0 t110 0 t110 0 v90 h-660Z" fill="#5e43f3" opacity=".75"/>`,
  plane: (u) => `<g transform="translate(0 ${(12 * S(u * 1.6)).toFixed(1)}) rotate(-14)"><path d="M-240 20 Q-240 -40 -150 -44 H150 Q250 -40 270 10 Q250 50 150 52 H-170 Q-240 52 -240 20Z" fill="url(#stone)" filter="url(#sh)"/><path d="M-20 30 L-130 200 h70 L110 30Z" fill="url(#vi)"/><path d="M-20 -40 L-90 -150 h46 L80 -40Z" fill="#5e43f3"/><path d="M-230 0 L-290 -120 h56 L-150 -40Z" fill="url(#vi)"/><g fill="#2a2158">${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${-90 + i * 48}" cy="-6" r="11"/>`).join('')}</g></g>`,
  car: (u) => { const w = (x) => `<g transform="translate(${x} 100) rotate(${(u * 260).toFixed(1)})"><circle r="54" fill="#120c2b"/><circle r="28" fill="#a99bd6"/><path d="M-24 0 h48 M0 -24 v48" stroke="#120c2b" stroke-width="7"/></g>`; return `<path d="M-260 90 V10 Q-250 -20 -190 -26 L-120 -120 Q-110 -134 -84 -134 H76 Q100 -134 114 -118 L186 -28 Q262 -18 264 24 V90Z" fill="url(#rd)" filter="url(#sh)"/><path d="M-150 -30 L-88 -106 H-12 V-30Z M12 -30 V-106 H78 L138 -30Z" fill="#120c2b"/><circle cx="246" cy="24" r="15" fill="#ffe3a0"/>${w(-150)}${w(150)}`; },
  oil: (u) => `<rect x="-140" y="-190" width="280" height="390" rx="30" fill="url(#steel)" filter="url(#sh)"/><path d="M-152 -80 h304 M-152 90 h304" stroke="#8b6cf6" stroke-width="22" stroke-linecap="round"/><ellipse cy="-190" rx="140" ry="34" fill="#6d61a0"/><path d="M0 -40 q56 74 0 100 q-56 -26 0 -100Z" transform="translate(0 ${(5 * S(u * 3)).toFixed(1)})" fill="url(#gold)"/>`,
  gold: () => { const b = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-96 50 L-70 -44 H70 L96 50Z" fill="url(#gold)" stroke="#8a5a12" stroke-width="4"/><path d="M-60 -34 H60 L64 -18 H-64Z" fill="#fff" opacity=".45"/></g>`; return `<g filter="url(#sh)">${b(-104, 120)}${b(104, 120)}${b(0, 20)}</g><path d="M150 -110 l14 34 34 14 -34 14 -14 34 -14 -34 -34 -14 34 -14Z" fill="#fff3d0"/>`; },
  gavel: (u) => { const k = u < 0.55 ? -34 * E(P(u, 0.1, 0.4)) : -34 + 34 * E(P(u, 0.55, 0.14)); return `<rect x="-190" y="140" width="300" height="54" rx="16" fill="url(#wood)" filter="url(#sh)"/><g transform="rotate(${k.toFixed(2)} 210 90)"><rect x="-20" y="34" width="270" height="34" rx="16" fill="url(#gold)" transform="rotate(-8 100 50)"/><g transform="rotate(-8 -50 50)"><rect x="-120" y="-40" width="140" height="190" rx="18" fill="url(#wood)" filter="url(#sh)"/><path d="M-120 0 h140 M-120 112 h140" stroke="url(#gold)" stroke-width="16"/></g></g>`; },
  bulb: (u) => `${glow(0, -40, 330, 0.5 + 0.4 * P(u, 0.4, 0.3) + 0.06 * S(u * 7))}<path d="M-66 96 Q-66 40 -110 -8 Q-160 -80 -112 -164 Q-70 -230 0 -230 Q70 -230 112 -164 Q160 -80 110 -8 Q66 40 66 96Z" fill="url(#gold)" filter="url(#sh)"/><path d="M-34 80 V-20 l34 -34 34 34 V80" fill="none" stroke="#8a5a12" stroke-width="10"/><rect x="-64" y="104" width="128" height="30" rx="12" fill="#a99bd6"/><rect x="-54" y="142" width="108" height="28" rx="12" fill="#8478b8"/><rect x="-32" y="178" width="64" height="22" rx="11" fill="#5a4f86"/>`,
  magnifier: (u) => `<g transform="translate(${(40 * S(u * 1.5)).toFixed(1)} ${(22 * Math.cos(u * 1.5)).toFixed(1)})"><rect x="66" y="84" width="230" height="52" rx="24" transform="rotate(45 80 90)" fill="url(#wood)" filter="url(#sh)"/><circle cx="-20" cy="-20" r="150" fill="#b4a2ff" opacity=".18"/><circle cx="-20" cy="-20" r="150" fill="none" stroke="url(#gold)" stroke-width="34" filter="url(#sh)"/><path d="M-110 -70 Q-80 -130 -10 -134" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".7"/></g>`,
  rocket: (u) => `<g transform="translate(0 ${(60 * (1 - E(P(u, 0, 0.8))) - 24 * P(u, 0.8, 3) + 5 * S(u * 16)).toFixed(1)}) rotate(16)"><path d="M-44 150 Q0 ${(300 + 40 * S(u * 30)).toFixed(0)} 44 150Z" fill="url(#gold)"/><path d="M-22 150 Q0 230 22 150Z" fill="#fff3d0"/><path d="M-80 60 L-150 160 L-60 140Z M80 60 L150 160 L60 140Z" fill="url(#rd)"/><path d="M0 -250 Q96 -140 86 40 L60 150 H-60 L-86 40 Q-96 -140 0 -250Z" fill="url(#stone)" filter="url(#sh)"/><path d="M0 -250 Q50 -192 70 -120 H-70 Q-50 -192 0 -250Z" fill="url(#rd)"/><circle cy="-40" r="42" fill="#2a2158" stroke="#b4a2ff" stroke-width="13"/></g>`,
  robot: (u) => { const bl = (u % 2.6) > 2.45 ? 0.1 : 1; return `<g transform="translate(0 ${(6 * S(u * 2)).toFixed(1)})"><path d="M0 -190 v-50" stroke="#a99bd6" stroke-width="14"/><circle cy="-250" r="22" fill="#ffd27a"/><rect x="-160" y="-190" width="320" height="240" rx="62" fill="url(#stone)" filter="url(#sh)"/><rect x="-124" y="-146" width="248" height="150" rx="46" fill="#120c2b"/><ellipse cx="-56" cy="-72" rx="24" ry="${24 * bl}" fill="#7fdcbf"/><ellipse cx="56" cy="-72" rx="24" ry="${24 * bl}" fill="#7fdcbf"/><path d="M-120 210 Q-120 76 0 76 Q120 76 120 210Z" fill="url(#vi)" filter="url(#sh)"/><circle cy="150" r="22" fill="#ffd27a"/></g>`; },
  food: () => '<path d="M-210 0 H210 Q200 170 60 200 H-60 Q-200 170 -210 0Z" fill="url(#rd)" filter="url(#sh)"/><path d="M-196 0 Q-150 -90 -70 -70 Q0 -140 76 -74 Q160 -90 196 0Z" fill="url(#gold)"/><path d="M-60 -140 q-22 -34 0 -66 t0 -60 M20 -150 q-22 -34 0 -66 t0 -60 M96 -140 q-22 -34 0 -66 t0 -60" stroke="#e4dcff" stroke-width="12" fill="none" stroke-linecap="round" opacity=".55"/>',
  pill: (u) => `<g transform="rotate(${(-32 + 4 * S(u * 1.6)).toFixed(1)})" filter="url(#sh)"><path d="M0 -84 H-140 a84 84 0 0 0 0 168 H0Z" fill="url(#rd)"/><path d="M0 -84 H140 a84 84 0 0 1 0 168 H0Z" fill="url(#stone)"/><path d="M-150 -50 H130" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".5"/></g>`,
  battery: (u) => { const k = E(P(u, 0.3, 1.1)); return `<rect x="-210" y="-110" width="390" height="220" rx="42" fill="#120c2b" stroke="url(#stone)" stroke-width="18" filter="url(#sh)"/><rect x="194" y="-46" width="34" height="92" rx="14" fill="url(#stone)"/>${[0, 1, 2, 3].map((i) => (k * 4 > i ? `<rect x="${-180 + i * 84}" y="-80" width="70" height="160" rx="16" fill="url(#gr)"/>` : '')).join('')}<path d="M10 -70 L-50 20 H-6 L-24 76 L40 -16 H-4Z" fill="#fff"/>`; },
  cart: (u) => `<g transform="translate(0 ${(4 * S(u * 3)).toFixed(1)})"><path d="M-240 -170 h62 l56 250 h240" fill="none" stroke="url(#stone)" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/><path d="M-162 -110 H214 L170 40 H-128Z" fill="url(#vi)" filter="url(#sh)"/><rect x="-90" y="-190" width="110" height="110" rx="14" fill="url(#gold)"/><rect x="40" y="-164" width="96" height="84" rx="14" fill="url(#rd)"/><circle cx="-90" cy="150" r="34" fill="url(#stone)"/><circle cx="100" cy="150" r="34" fill="url(#stone)"/></g>`,
};
export const ICONS = Object.keys(ICON);

const PLACE = {
  office: (sign) => `<rect x="-190" y="-330" width="380" height="640" rx="18" fill="url(#wall)" filter="url(#sh)"/>${[0, 1, 2, 3, 4, 5].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${-158 + c * 84}" y="${-190 + r * 72}" width="58" height="46" rx="6" fill="#ffd27a" opacity="${0.25 + 0.6 * ((r * 3 + c * 5) % 4) / 3}"/>`).join('')).join('')}<rect x="-46" y="244" width="92" height="66" fill="#120c2b"/>${pill(0, -268, sign, 340, '#120c2b', '#fff', 46, 84)}`,
  bank: (sign) => `<path d="M-330 -120 L0 -310 L330 -120Z" fill="url(#stone)" filter="url(#sh)"/><rect x="-310" y="-120" width="620" height="92" fill="#d9cff5"/>${T(0, -56, 54, sign, '#2a2158', 'g', 'middle', { max: 560 })}<rect x="-270" y="-28" width="540" height="270" fill="#2a2158"/>${[0, 1, 2, 3].map((i) => `<rect x="${-276 + i * 168}" y="-28" width="48" height="270" fill="url(#stone)"/>`).join('')}<rect x="-320" y="242" width="640" height="34" fill="#d9cff5"/><rect x="-350" y="276" width="700" height="34" fill="#a99bd6"/>`,
  capitol: (sign) => `<path d="M-130 -90 Q-130 -270 0 -280 Q130 -270 130 -90Z" fill="url(#stone)" filter="url(#sh)"/><path d="M0 -280 v-64" stroke="#d9cff5" stroke-width="10"/><path d="M4 -344 h64 v36 h-64Z" fill="url(#gold)"/><rect x="-150" y="-98" width="300" height="40" fill="#d9cff5"/><rect x="-340" y="-58" width="680" height="300" fill="url(#wall)"/>${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${-318 + i * 100}" y="40" width="34" height="202" fill="url(#stone)"/>`).join('')}<rect x="-340" y="-58" width="680" height="88" fill="#d9cff5"/>${T(0, 4, 50, sign, '#2a2158', 'g', 'middle', { max: 620 })}<rect x="-370" y="242" width="740" height="60" fill="#a99bd6"/>`,
  factory: (sign, u) => `${[0, 1, 2].map((i) => { const p = ((u * 0.5 + i / 3) % 1); return `<circle cx="${(170 + 60 * p).toFixed(1)}" cy="${(-260 - 130 * p).toFixed(1)}" r="${(26 + 40 * p).toFixed(1)}" fill="#c9bcff" opacity="${(0.4 * (1 - p)).toFixed(2)}"/>`; }).join('')}<rect x="140" y="-240" width="66" height="300" fill="url(#steel)"/><path d="M-320 280 V-20 L-170 -120 V-20 L-20 -120 V-20 L130 -120 V-20 H320 V280Z" fill="url(#wall)" filter="url(#sh)"/>${[0, 1, 2, 3].map((i) => `<rect x="${-270 + i * 140}" y="150" width="84" height="66" rx="8" fill="#ffd27a" opacity="${0.5 + 0.12 * i}"/>`).join('')}${pill(0, 60, sign, 520, '#120c2b', '#fff', 48, 92)}`,
  shop: (sign) => `<rect x="-290" y="-120" width="580" height="420" rx="16" fill="url(#wall)" filter="url(#sh)"/><rect x="-250" y="60" width="300" height="190" rx="12" fill="#ffd27a" opacity=".85"/><rect x="90" y="60" width="150" height="240" rx="10" fill="#120c2b"/><circle cx="216" cy="184" r="9" fill="#ffd27a"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M${-318 + i * 106} -60 h106 v66 a53 53 0 0 1 -106 0Z" fill="${i % 2 ? '#f7f3ff' : '#ff7a66'}"/>`).join('')}${pill(0, -140, sign, 560, '#120c2b', '#fff', 52, 110)}`,
  exchange: (sign, u) => `<rect x="-340" y="-260" width="680" height="430" rx="30" fill="#120c2b" stroke="url(#vi)" stroke-width="14" filter="url(#sh)"/>${T(0, -176, 52, sign, '#fff', 'g', 'middle', { max: 600 })}${[0, 1, 2, 3, 4, 5, 6].map((i) => { const h = 60 + 130 * Math.abs(S(i * 1.7 + 0.6 + u * 0.35)), up = (i * 5) % 3 > 0; return `<path d="M${-258 + i * 86} ${(140 - h - 24).toFixed(0)} V146" stroke="${up ? '#37c28d' : '#ff7a66'}" stroke-width="5"/><rect x="${-280 + i * 86}" y="${(130 - h).toFixed(0)}" width="44" height="${(h - 6).toFixed(0)}" rx="6" fill="${up ? 'url(#gr)' : 'url(#rd)'}"/>`; }).join('')}<path d="M-60 170 h120 l24 110 h-168Z" fill="url(#steel)"/>`,
};
export const PLACES = Object.keys(PLACE);

// ---- the scenes. u = seconds into the scene, s = its fields. Drawn in x 60-1020, y 540-1300 ----
export const ART = {
  people(u, s) {
    const L = s.people, n = L.length, pos = n === 1 ? [[540, 1030, 0.86]] : n === 2 ? [[330, 1020, 0.74], [750, 1020, 0.74]] : [[290, 1010, 0.62], [790, 1010, 0.62], [540, 1030, 0.82]];
    const order = n === 3 ? [L[0], L[2], L[1]] : L;      // the middle one stands in front
    const act = P(u, 0.25, 0.5);
    return room() + order.map((q, i) => at(pos[i][0], pos[i][1], pos[i][2], man(q.look, i + (n === 3 && i === 2 ? 1 : 0), { br: 3 * S(u * 2.2 + i) }))).join('') + table
      + (s.doc ? at(540, 1120 - 70 * (1 - E(act)), 0.92, sheet(s.doc), P(u, 0.15, 0.25), -3) + stamp(556, 1172, 0.66, s.stamp, tone(s, 'good'), P(u, 1.1, 0.2), -10, true) : stamp(540, 1130, 0.8, s.stamp, tone(s, 'good'), P(u, 0.9, 0.2), -6))
      + order.map((q, i) => (q.name ? tag(n === 3 ? [215, 865, 540][i] : n === 2 ? [300, 780][i] : 540, 1268, q.name, q.role, P(u, 0.35 + 0.15 * i, 0.3), '#f2b84b', n === 3 ? 304 : 430) : '')).join('');
  },
  person(u, s) {
    return glow(540, 860, 430, 1, 'vio') + at(s.hand ? 500 : 540, 1270, 1.32, man(s.look, s.outfitNo || 1, { arm: s.hand ? B(P(u, 0.15, 0.5)) : 0, tilt: -3 * S(u * 2), br: 3 * S(u * 2) }))
      + stamp(330, 1130, 0.86, s.stamp, tone(s, 'bad'), P(u, 0.85, 0.2), -9) + tag(s.stamp ? 760 : 540, 1270, s.name, s.role, P(u, 0.3, 0.3), s.stamp ? tone(s, 'bad') : '#f2b84b');
  },
  scale(u, s) {
    const k = s.tip === 'even' ? 0 : B(P(u, 0.75, 0.5)), dir = s.tip === 'right' ? 1 : -1;
    const a = dir * 13 * k + S(u * 9) * 1.8 * Math.exp(-Math.max(0, u - 1.1) * 2.2) * (u > 0.9 || s.tip === 'even' ? 1 : 0), R = a * PI / 180, dy = S(R) * 300, dx = Math.cos(R) * 300;
    const pan = (x, y, l, c, f) => `<path d="M${x} ${y} L${x - 120} ${y + 230} M${x} ${y} L${x + 120} ${y + 230}" stroke="#ffe3a0" stroke-width="5"/><path d="M${x - 150} ${y + 230} h300 q-20 84 -150 84 q-130 0 -150 -84Z" fill="url(#gold)" filter="url(#sh)"/><rect x="${x - 122}" y="${y + 142}" width="244" height="86" rx="16" fill="${c}"/>${T(x, y + 200, 42, l, f, 'g', 'middle', { max: 214 })}`;
    const side = dir < 0 ? 240 : 840, d = P(u, 0.2, 0.55);
    return shadow(540, 1250, 250) + glow(side, 900, 330, k) + `<path d="M516 690 h48 l14 500 h-76Z" fill="url(#gold)"/><path d="M380 1240 q10 -60 160 -60 q150 0 160 60Z" fill="url(#gold)" filter="url(#sh)"/><g transform="rotate(${a.toFixed(3)} 540 700)"><rect x="230" y="686" width="620" height="28" rx="14" fill="url(#gold)"/></g><circle cx="540" cy="700" r="38" fill="url(#gold)" stroke="#8a5a12" stroke-width="5"/>${pan(540 - dx, 700 - dy, s.left, '#6a4ff5', '#fff')}${pan(540 + dx, 700 + dy, s.right, '#f7f3ff', '#2a2158')}`
      + (s.tip !== 'even' && u < 0.8 ? at(side, 560 + 300 * d * d, 1, '<rect x="-62" y="-44" width="124" height="88" rx="10" fill="url(#gold)" stroke="#fff3d0" stroke-width="4"/><path d="M-26 0 l18 20 l36 -40" stroke="#4a2f05" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>', P(u, 0.1, 0.15), -14 + 20 * d) : '')
      + (s.who ? tag(dir < 0 ? 300 : 780, 1290, s.who, s.role, P(u, 0.3, 0.3)) : '');
  },
  share(u, s) {
    const p = IO(P(u, 0.3, 1.2)), r = 235, L = 2 * PI * r, v = P(u, 1.3, 0.4), big = s.big || `${s.pct}%`;   // no counting up here: half-way it would read as a real share
    return `<circle cx="540" cy="880" r="${r}" fill="none" stroke="#3a2d80" stroke-width="120"/><circle cx="540" cy="880" r="${r}" fill="none" stroke="url(#${s.tone === 'bad' ? 'rd' : s.tone === 'good' ? 'gr' : 'vi'})" stroke-width="120" stroke-dasharray="${(L * s.pct / 100 * p).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 540 880)" filter="url(#sh)"/>${g('translate(0 0)', P(u, 0.3, 0.4), T(540, 915, 130, big, '#fff', 'n', 'middle', { max: 320 }))}` + tag(540, 1262, s.label, s.sub, v, '#b4a2ff', 560);
  },
  split(u, s) {
    const d = E(P(u, 0.6, 0.6)), x = 100 * d, z = u > 0.6 && u < 0.9 ? 9 * S(u * 90) : 0;
    const half = (k) => `<g transform="translate(${(k * x + z).toFixed(1)} ${(26 * d).toFixed(1)}) rotate(${(k * 5 * d).toFixed(2)} 540 1100)">${at(540 + k * 220, 1080, 0.92, man((k < 0 ? s.left : s.right).look, k < 0 ? 0 : 1, { tilt: -k * 5 * d }))}<path d="${k < 0 ? 'M110 1060 L520 1040 L548 1096 L514 1140 L556 1210 L90 1210Z' : 'M970 1060 L520 1040 L548 1096 L514 1140 L556 1210 L990 1210Z'}" fill="url(#wood)"/></g>`;
    return (d > 0 ? `<path d="M540 600 L500 780 L580 890 L510 1050 L560 1250" stroke="#ffd27a" stroke-width="${(16 * d).toFixed(1)}" fill="none" opacity="${(0.9 * d).toFixed(2)}" stroke-linejoin="round"/>${glow(540, 1050, 300, d * 0.8)}` : '') + half(-1) + half(1)
      + tag(280, 1262, s.left.name, s.left.role, P(u, 0.25, 0.3), '#b4a2ff', 420) + tag(800, 1262, s.right.name, s.right.role, P(u, 0.4, 0.3), '#ff9a86', 420);
  },
  deadline(u, s, D) {
    const q = C(0.25 + u / Math.max(2, D) * 0.75), top = 1 - q, H = 'M-145 -276 H145 Q145 -110 18 0 Q145 110 145 276 H-145 Q-145 110 -18 0 Q-145 -110 -145 -276Z';
    return glow(540, 880, 460, 0.5 + 0.3 * S(u * 6)) + at(540, 880, 0.98 + 0.02 * S(u * 6), `<rect x="-210" y="-330" width="420" height="48" rx="22" fill="url(#vi)" filter="url(#sh)"/><rect x="-210" y="282" width="420" height="48" rx="22" fill="url(#vi)" filter="url(#sh)"/><path d="M-180 -285 v570 M180 -285 v570" stroke="#8b6cf6" stroke-width="16"/><clipPath id="hg"><path d="${H}"/></clipPath><path d="${H}" fill="#fff" opacity=".12"/><g clip-path="url(#hg)"><rect x="-150" y="${-20 - 215 * top}" width="300" height="${20 + 215 * top}" fill="url(#gold)"/><path d="M-170 290 L-150 ${276 - 70 * q} Q0 ${276 - 330 * q} 150 ${276 - 70 * q} L170 290Z" fill="url(#gold)"/><rect x="-6" y="-20" width="12" height="290" fill="#ffd27a"/></g><path d="${H}" fill="none" stroke="#e4dcff" stroke-width="7" opacity=".8"/>`)
      + stamp(540, 1150, 0.86, s.stamp, tone(s), P(u, 0.5, 0.2), -4) + (s.note ? tag(540, 1278, s.note, '', P(u, 0.75, 0.3), '#b4a2ff', 560) : '');
  },
  number(u, s) {
    const p = E(P(u, 0.15, 1)), up = s.arrow === 'up', dn = s.arrow === 'down', col = s.tone ? tone(s) : up ? TONE.good : dn ? TONE.bad : TONE.gold, m = P(u, 0.3, 0.8);
    const arrow = up || dn ? at(540, 700 + (up ? 1 : -1) * 90 * (1 - E(m)), 1, `<g transform="${dn ? 'rotate(180)' : ''}"><path d="M0 -130 L120 0 H52 V120 H-52 V0 H-120Z" fill="url(#${col === TONE.bad ? 'rd' : col === TONE.good ? 'gr' : 'gold'})" filter="url(#sh)"/></g>`, m) : '';
    const y = arrow ? 1020 : 930;
    return glow(540, y - 60, 480, 0.9 * p, col === TONE.bad ? 'red' : col === TONE.good ? 'grn' : 'glow') + arrow + at(540, y, 0.86 + 0.14 * B(P(u, 0.1, 0.5)), T(0, 0, 250, count(s.value, p), '#fff', 'n', 'middle', { max: 900 }), P(u, 0.05, 0.2))
      + wrap(s.label, 30).map((l, i) => T(540, y + 100 + i * 62, 50, l, col, 'i', 'middle', { max: 900 })).map((x) => g('translate(0 0)', P(u, 0.5, 0.3), x)).join('');
  },
  bars(u, s) {
    const L = s.items, n = L.length, max = Math.max(...L.map((b) => b.value)), w = Math.min(220, 760 / n), gap = 860 / n;
    return `<path d="M100 1180 H980" stroke="#6d61a0" stroke-width="8" stroke-linecap="round"/>` + L.map((b, i) => { const p = E(P(u, 0.25 + i * 0.22, 0.7)), h = Math.max(8, 470 * b.value / max * p), x = 540 + (i - (n - 1) / 2) * gap, hot = b.hot; return `<rect x="${x - w / 2}" y="${1176 - h}" width="${w}" height="${h}" rx="18" fill="url(#${hot ? (s.tone === 'bad' ? 'rd' : 'gold') : 'vi'})" filter="url(#sh)"/>${T(x, 1176 - h - 28, 62, count(b.show, p), '#fff', 'n', 'middle', { max: gap - 16 })}${T(x, 1240, 36, b.label, hot ? '#ffd27a' : '#cfc6f2', 'i', 'middle', { max: gap - 16 })}`; }).join('');
  },
  move(u, s) {
    const dn = s.dir === 'down', p = E(P(u, 0.2, 1.1)), pts = [[0, 0.1], [0.16, 0.26], [0.3, 0.16], [0.46, 0.5], [0.6, 0.42], [0.78, 0.8], [1, 1]].map(([a, b]) => [130 + 760 * a, dn ? 720 + 400 * b : 1120 - 400 * b]);
    const len = pts.slice(1).reduce((t, q, i) => t + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0); let left = len * p, out = [pts[0]];
    for (let i = 1; i < pts.length && left > 0; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), k = Math.min(1, left / d); out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]); left -= d; }
    const [ex, ey] = out[out.length - 1], id = dn ? 'rd' : 'gr', d = out.map((q, i) => (i ? 'L' : 'M') + q.map((v) => v.toFixed(1)).join(' ')).join(' ');
    return `<rect x="80" y="600" width="920" height="600" rx="34" fill="#120c2b" opacity=".75"/><path d="M130 760 H950 M130 900 H950 M130 1040 H950" stroke="#3a2d80" stroke-width="4"/><path d="${d} L${ex.toFixed(1)} 1160 L130 1160Z" fill="url(#${id})" opacity=".18"/><path d="${d}" fill="none" stroke="${dn ? '#ff7a66' : '#37c28d'}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>${glow(ex, ey, 110, 0.9, dn ? 'red' : 'grn')}<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="24" fill="#fff"/>`
      + (s.from ? pill(230, dn ? 680 : 1200 - 130 + 60, s.from, 260, '#2a2158', '#cfc6f2', 38, 74) : '') + (s.to ? g('translate(0 0)', P(u, 1.1, 0.25), pill(830, dn ? 1040 : 670, s.to, 280, dn ? '#d9452f' : '#1f9d74', '#fff', 44, 84)) : '') + (s.label ? tag(540, 1262, s.label, s.sub, P(u, 0.6, 0.3), dn ? '#ff9a86' : '#7fdcbf', 620) : '');
  },
  place(u, s) {
    return glow(540, 860, 480, 1, 'vio') + shadow(540, 1212, 390) + at(540, 900 + 50 * (1 - E(P(u, 0, 0.45))), 1, PLACE[s.kind](s.sign, u), P(u, 0, 0.25)) + stamp(640, 1130, 0.8, s.stamp, tone(s), P(u, 0.8, 0.2), -8) + (s.label ? tag(540, 1278, s.label, s.sub, P(u, 0.45, 0.3), '#f2b84b', 600) : '');
  },
  doc(u, s) {
    const L = s.lines || [];
    return glow(540, 880, 460, 1, 'vio') + at(540, 900 + 160 * (1 - E(P(u, 0, 0.45))), 1, `<rect x="-300" y="-330" width="600" height="700" rx="22" fill="url(#paper)" filter="url(#sh)"/><path d="M-300 -308 a22 22 0 0 1 22 -22 h556 a22 22 0 0 1 22 22 v28 h-600Z" fill="url(#vi)"/>${wrap(s.title, 20).slice(0, 2).map((l, i) => T(0, -190 + i * 72, 66, l, '#231a4d', 'n', 'middle', { max: 520 })).join('')}`
      + (L.length ? L.map((l, i) => { const o = P(u, 0.5 + i * 0.3, 0.3); return g('translate(0 0)', o, `<circle cx="-236" cy="${-30 + i * 86}" r="17" fill="url(#vi)"/>${T(-200, -16 + i * 86, 40, l, '#3a2f66', 'i', 'start', { max: 450 })}`); }).join('') : '<path d="M-230 -30 h460 M-230 40 h460 M-230 110 h300" stroke="#cfc5dc" stroke-width="14" stroke-linecap="round"/>'), P(u, 0, 0.2), -2.5)
      + stamp(600, 1190, 0.92, s.stamp, tone(s, 'good'), P(u, 0.9, 0.2), -10, true);
  },
  flow(u, s) {
    const node = (x, l, k) => `<circle cx="${x}" cy="900" r="146" fill="url(#${k})" filter="url(#sh)"/>${wrap(l, 10).slice(0, 2).map((q, i, a) => T(x, 916 + (i - (a.length - 1) / 2) * 54, 48, q, '#fff', 'g', 'middle', { max: 244 })).join('')}`;
    let c = ''; for (let i = 0; i < 6; i++) { const q = (u * 0.55 + i / 6) % 1; c += `<g transform="translate(${(356 + 368 * q).toFixed(1)} ${(900 - 120 * S(q * PI)).toFixed(1)})" opacity="${C(Math.min(q, 1 - q) * 8).toFixed(2)}"><circle r="38" fill="url(#gold)" stroke="#8a5a12" stroke-width="4"/><circle r="25" fill="none" stroke="#fff3d0" stroke-width="4"/></g>`; }
    return `<path d="M356 900 Q540 660 724 900" fill="none" stroke="#ffd27a" stroke-width="5" stroke-dasharray="6 18" opacity=".5"/>` + c + at(230, 0, 1, '') + node(210, s.from, 'vi') + node(870, s.to, 'gr') + (s.amount ? at(540, 660, 0.8 + 0.2 * B(P(u, 0.35, 0.4)), T(0, 0, 130, s.amount, '#ffd27a', 'n', 'middle', { max: 620 }), P(u, 0.35, 0.2)) : '') + (s.label ? tag(540, 1190, s.label, s.sub, P(u, 0.6, 0.3), '#f2b84b', 620) : '');
  },
  chip(u, s) {
    const k = 0.6 + 0.4 * S(u * 3), pins = [0, 1, 2, 3, 4].map((i) => { const q = -160 + i * 80; return `<path d="M${q} -330 v90 M${q} 240 v90 M-330 ${q} h90 M240 ${q} h90" stroke="url(#gold)" stroke-width="22" stroke-linecap="round"/>`; }).join('');
    const tr = [0, 1, 2, 3, 4].map((i) => { const q = -160 + i * 80, o = ((u * 260 + i * 70) % 260); return `<circle cx="${(-250 - o).toFixed(0)}" cy="${q}" r="8" fill="#ffd27a" opacity="${(1 - o / 260).toFixed(2)}"/><circle cx="${(250 + o).toFixed(0)}" cy="${q}" r="8" fill="#ffd27a" opacity="${(1 - o / 260).toFixed(2)}"/>`; }).join('');
    return glow(540, 880, 500, 0.5 + 0.4 * k, s.tone === 'bad' ? 'red' : 'glow') + at(540, 880, 0.84 + 0.1 * B(P(u, 0, 0.45)), `${tr}${pins}<rect x="-250" y="-250" width="500" height="500" rx="44" fill="url(#steel)" filter="url(#sh)"/><rect x="-176" y="-176" width="352" height="352" rx="30" fill="url(#${s.tone === 'bad' ? 'rd' : 'vi'})"/><path d="M-176 -146 a30 30 0 0 1 30 -30 h292 L-176 146Z" fill="#fff" opacity=".12"/>${wrap(s.label, 9).slice(0, 2).map((l, i, a) => T(0, 26 + (i - (a.length - 1) / 2) * 78, 74, l, '#fff', 'g', 'middle', { max: 310 })).join('')}`) + stamp(690, 1140, 0.8, s.stamp, tone(s, 'bad'), P(u, 0.85, 0.2), -9) + (s.sub ? tag(400, 1262, s.sub, '', P(u, 0.5, 0.3), '#f2b84b', 560) : '');
  },
  phone(u, s) {
    const lines = wrap(s.text || '', 17).slice(0, 4);
    return glow(540, 880, 460, 1, 'vio') + at(540, 900 + 120 * (1 - E(P(u, 0, 0.45))), 1.02, `<rect x="-200" y="-350" width="400" height="720" rx="58" fill="#0c0a1e" stroke="url(#stone)" stroke-width="16" filter="url(#sh)"/><rect x="-176" y="-326" width="352" height="672" rx="40" fill="url(#wall)"/><rect x="-54" y="-310" width="108" height="24" rx="12" fill="#0c0a1e"/>${T(0, -220, 44, s.title, '#fff', 'g', 'middle', { max: 310 })}${s.big ? at(0, -80, 0.7 + 0.3 * B(P(u, 0.4, 0.4)), T(0, 0, 110, s.big, '#ffd27a', 'n', 'middle', { max: 310 }), P(u, 0.4, 0.2)) : ''}<g opacity="${P(u, 0.65, 0.3).toFixed(2)}"><rect x="-152" y="-20" width="304" height="${50 + lines.length * 50}" rx="24" fill="#fff" opacity=".96"/>${lines.map((l, i) => T(0, 34 + i * 50, 36, l, '#2a2158', 'i', 'middle', { max: 270 })).join('')}</g>`, P(u, 0, 0.2), -3) + stamp(700, 1190, 0.76, s.stamp, tone(s), P(u, 1, 0.2), -9);
  },
  quote(u, s) {
    const L = wrap(s.text, 24), n = L.length, z = n > 4 ? 60 : 70, h = n * (z + 16) + 130, y = 860 - h / 2;
    const tot = s.text.length, sh = P(u, 0.2, 1.3) * tot; let acc = 0;
    return glow(540, 860, 480, 1, 'vio') + at(540, 860, 0.9 + 0.1 * B(P(u, 0, 0.45)), `<g transform="translate(-540 -860)"><path d="M110 ${y + 40} a40 40 0 0 1 40 -40 h780 a40 40 0 0 1 40 40 v${h - 80} a40 40 0 0 1 -40 40 h-560 l-80 74 v-74 h-140 a40 40 0 0 1 -40 -40Z" fill="url(#paper)" filter="url(#sh)"/>${T(150, y + 116, 170, '“', '#8b6cf6', 'n', 'start')}${L.map((l, i) => { const o = C((sh - acc) / 10); acc += l.length; return `<g opacity="${o.toFixed(2)}">${T(560, y + 108 + i * (z + 16), z, l, '#231a4d', 'n', 'middle', { max: 720 })}</g>`; }).join('')}</g>`, P(u, 0, 0.2)) + (s.who ? tag(420, 1240, s.who, s.role, P(u, 0.5, 0.3)) : '');
  },
  versus(u, s) {
    const card = (x, q, k, o, r) => at(x + (x < 540 ? -1 : 1) * 220 * (1 - E(o)), 880, 1, `<rect x="-215" y="-260" width="430" height="520" rx="36" fill="url(#${k})" filter="url(#sh)"/><rect x="-215" y="-260" width="430" height="170" rx="36" fill="#fff" opacity=".12"/>${wrap(q.title, 11).slice(0, 2).map((l, i, a) => T(0, -30 + (i - (a.length - 1) / 2) * 74, 74, l, '#fff', 'n', 'middle', { max: 380 })).join('')}${wrap(q.sub || '', 18).slice(0, 3).map((l, i) => T(0, 92 + i * 48, 36, l, '#fff', 'i', 'middle', { max: 380 })).join('')}`, C(o * 2), r);
    return card(295, s.left, 'vi', P(u, 0.05, 0.4), -3) + card(785, s.right, 'rd', P(u, 0.25, 0.4), 3) + at(540, 880, B(P(u, 0.55, 0.35)), `<circle r="76" fill="#0c0a1e" stroke="#ffd27a" stroke-width="9"/>${T(0, 22, 62, 'VS', '#ffd27a', 'g')}`, P(u, 0.55, 0.1)) + (s.label ? tag(540, 1250, s.label, '', P(u, 0.8, 0.3), '#f2b84b', 640) : '');
  },
  crowd(u, s) {
    let o = ''; for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) { const i = r * 9 + c, p = B(P(u, 0.1 + ((i * 7) % 45) * 0.022, 0.3)), x = 116 + c * 106 + (r % 2 ? 24 : -24) * 0.6; o += at(x, 700 + r * 122, 0.9 * p, `<circle cy="-30" r="24" fill="${i % 4 === 0 ? '#ffd27a' : i % 3 ? '#8b6cf6' : '#b4a2ff'}"/><path d="M-40 44 Q-40 0 0 0 Q40 0 40 44Z" fill="${i % 4 === 0 ? '#f2b84b' : i % 3 ? '#5e43f3' : '#8b6cf6'}"/>`, C(p)); }
    return o + at(540, 940, 0.9 + 0.1 * B(P(u, 0.8, 0.35)), `<rect x="-400" y="-130" width="800" height="260" rx="44" fill="#0c0a1e" opacity=".93" stroke="${tone(s)}" stroke-width="5"/>${T(0, 26, 140, count(s.value, E(P(u, 0.7, 0.8))), '#fff', 'n', 'middle', { max: 720 })}${T(0, 92, 44, s.label, tone(s), 'i', 'middle', { max: 720 })}`, P(u, 0.7, 0.25));
  },
  item(u, s) {
    const col = tone(s, 'gold');
    return glow(540, 870, 480, 1, s.tone === 'bad' ? 'red' : s.tone === 'good' ? 'grn' : 'vio') + shadow(540, 1168, 260) + at(540, 890, 1.22 * (0.7 + 0.3 * B(P(u, 0, 0.45))), ICON[s.icon](u, col), P(u, 0, 0.2)) + stamp(700, 1100, 0.8, s.stamp, col, P(u, 0.85, 0.2), -9) + (s.label ? tag(540, 1262, s.label, s.sub, P(u, 0.4, 0.3), col, 640) : '');
  },
};

// ---- what each kind takes: name -> max characters ('!' = required). Enforced by explainer.mjs --check ----
const LOOK = 'look';
export const SPEC = {
  people: { people: [{ name: 22, role: 26, look: LOOK }, 1, 3], doc: 24, stamp: 12, tone: 1 },
  person: { name: '22!', role: 28, look: LOOK, hand: 'bool', stamp: 12, tone: 1 },
  scale: { left: '10!', right: '10!', tip: ['left', 'right', 'even'], who: 22, role: 28 },
  share: { pct: 'num', big: 12, label: '34!', sub: 40, tone: 1 },
  split: { left: { name: '22!', role: 26, look: LOOK }, right: { name: '22!', role: 26, look: LOOK } },
  deadline: { stamp: '12!', note: 34, tone: 1 },
  number: { value: '14!', label: '56!', arrow: ['up', 'down', 'none', undefined], tone: 1 },
  bars: { items: [{ label: '14!', show: '10!', value: 'num', hot: 'bool' }, 2, 4], tone: 1 },
  move: { dir: ['up', 'down'], from: 14, to: 14, label: 34, sub: 40 },
  place: { kind: PLACES, sign: '16!', label: 34, sub: 40, stamp: 12, tone: 1 },
  doc: { title: '38!', lines: ['26', 0, 4], stamp: 12, tone: 1 },
  flow: { from: '18!', to: '18!', amount: 14, label: 34, sub: 40 },
  chip: { label: '16!', sub: 30, stamp: 12, tone: 1 },
  phone: { title: '16!', big: 10, text: 60, stamp: 12, tone: 1 },
  quote: { text: '110!', who: '24!', role: 28 },
  versus: { left: { title: '20!', sub: 48 }, right: { title: '20!', sub: 48 }, label: 36 },
  crowd: { value: '14!', label: '34!', tone: 1 },
  item: { icon: ICONS, label: 34, sub: 40, stamp: 12, tone: 1 },
};
export const LOOKS = { hair: ['short', 'long', 'bun', 'bald', 'turban'], hairColor: Object.keys(HAIR), skin: ['light', 'medium', 'dark'], outfit: ['suit', 'blouse', 'hoodie'], glasses: [true, false], beard: [true, false] };

// ---- one frame ----
const b64 = (f) => `data:image/png;base64,${fs.readFileSync(path.join(REPO, 'brand', f)).toString('base64')}`;
let LOGO = null, QR = null;
const headLines = (h, p, y = 372) => { const w = Math.max(...h.map((l) => width(l, 88, 'n'))), z = 88 * Math.min(1, 940 / w); return g(`translate(0 ${(34 * (1 - p)).toFixed(1)})`, p, T(540, y, z, h[0]) + (h[1] ? T(540, y + 94, z, h[1], '#ffd27a') : '')); };
function captions(t, caps) {
  const c = caps.find((q) => t >= q.start && t < q.end);
  if (!c) return '';
  const L = wrap(c.text, 27).map((l) => l.split(' ')), tot = c.text.split(' ').reduce((s, x) => s + x.length + 1.5, 0), now = (t - c.start) / Math.max(0.2, c.end - c.start - 0.12) * tot;
  const z = 58 * Math.min(1, 830 / Math.max(...L.map((l) => width(l.join(' '), 58, 'i')))), h = L.length * 76 + 44, y = 1424 - h / 2;
  let acc = 0;
  return `<rect x="90" y="${y}" width="900" height="${h}" rx="34" fill="#080615" opacity=".78"/>` + L.map((l, i) => { let x = 540 - width(l.join(' '), z, 'i') / 2; return l.map((w) => { const on = now >= acc; acc += w.length + 1.5; const o = `<text x="${x.toFixed(1)}" y="${y + 80 + i * 76}" font-size="${z.toFixed(1)}" fill="${on ? '#fff' : '#8d84b8'}" ${family('i')}>${esc(w)}</text>`; x += width(w + ' ', z, 'i'); return o; }).join(''); }).join('');
}
export const END = 4;                                 // seconds of end card after the voice
// `layer` = only the words (for laying over a 3D render); the end card is always the full picture
export function frame(t, plan, { layer = false } = {}) {
  const words = layer && t < plan.voice;
  let h = words ? '<linearGradient id="t1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0818" stop-opacity=".82"/><stop offset=".62" stop-color="#0a0818" stop-opacity=".5"/><stop offset="1" stop-color="#0a0818" stop-opacity="0"/></linearGradient><rect width="1080" height="640" fill="url(#t1)"/>' : `<rect width="1080" height="1920" fill="url(#bg)"/><circle cx="${(540 + 90 * S(t * 0.5)).toFixed(1)}" cy="760" r="760" fill="url(#vio)" opacity=".55"/>`;
  if (!words) for (let i = 0; i < 26; i++) h += `<circle cx="${((i * 251) % 1080 + 14 * S(t + i)).toFixed(1)}" cy="${(1920 - ((t * (18 + (i % 5) * 9) + i * 173) % 1920)).toFixed(1)}" r="${2 + (i % 3)}" fill="#ffd27a" opacity="${(0.12 + 0.12 * (i % 3)).toFixed(2)}"/>`;
  const V = plan.voice;
  plan.scenes.forEach((s, n) => {
    const a = s.start, b = s.end; if (t < a || t >= b) return;
    const u = t - a, D = b - a, i = E(P(t, a, 0.3)), o = 1 - P(t, b - 0.16, 0.16), k = (n ? 0.95 + 0.05 * i : 1) * (1 + 0.03 * u / D);
    h += g('translate(0 0)', Math.min(n ? i : 1, o), (layer ? (s.tags3d || []).map((q) => tag(q.x, q.y, q.a, q.b, P(u, q.at || 0.3, 0.3), q.col || '#f2b84b', q.w || 430)).join('') : g(`translate(540 900) scale(${(0.94 * k).toFixed(4)}) translate(-540 -900)`, 1, ART[s.art](u, s, D))) + headLines(s.h, n ? E(P(u, 0, 0.4)) : 1));
  });
  if (t >= V) {
    LOGO ||= b64('logo-256.png'); QR ||= b64('app-qr.png');
    const u = t - V, p = E(P(u, 0, 0.35)), q = B(P(u, 0.3, 0.45));
    h += g('translate(0 0)', p, `<circle cx="540" cy="560" r="480" fill="url(#vio)"/><clipPath id="lg"><rect x="-110" y="-110" width="220" height="220" rx="50"/></clipPath><g transform="translate(540 ${(400 + 8 * S(u * 2)).toFixed(1)})"><g clip-path="url(#lg)"><image href="${LOGO}" x="-110" y="-110" width="220" height="220"/></g></g>${wrap(plan.ask, 24).slice(0, 2).map((l, i) => T(540, 640 + i * 88, 78, l, i ? '#ffd27a' : '#fff', 'n', 'middle', { max: 940 })).join('')}${T(540, 800, 40, 'Tell us in the comments', '#c3bde6', 'i')}${at(540, 1010, q, `<rect x="-150" y="-150" width="300" height="300" rx="30" fill="#fff" filter="url(#sh)"/><image href="${QR}" x="-131" y="-131" width="262" height="262"/>`, C(q * 2))}${T(540, 1226, 44, 'The Hour Brief: free app', '#fff', 'i')}${T(540, 1286, 44, 'thehourbrief.com', '#7fdcbf', 'i')}${T(540, 1370, 28, `Source: ${plan.source}`, '#a49dcc', 'i', 'middle', { max: 900 })}${T(540, 1412, 28, 'AI-generated voice. Illustration, not real footage.', '#a49dcc', 'i')}`);
  } else h += T(540, 252, 30, 'THE HOUR BRIEF  ·  EXPLAINED', '#b4a2ff', 'g', 'middle', { sp: 4 }) + captions(t, plan.caps);
  // the story's own progress line
  h += `<rect x="90" y="1536" width="900" height="6" rx="3" fill="#fff" opacity=".14"/><rect x="90" y="1536" width="${(900 * C(t / plan.total)).toFixed(1)}" height="6" rx="3" fill="#b4a2ff"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${DEFS}${h}</svg>`;
}

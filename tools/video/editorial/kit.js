// Clay kit: materials, people and props for 3D news dioramas (Three.js). Everything is posed from time, never from a clock.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { THREE };
export const C = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), P = (t, a, d) => C((t - a) / d), E = (x) => 1 - Math.pow(1 - x, 3), IO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2), L = (a, b, k) => a + (b - a) * k;
export const B = (x) => { const c = 1.70158; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const spring = (t, f = 9, d = 3) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(f * t));
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// a faint fingerprint-like bump so surfaces read as clay, not plastic
const noiseTex = (() => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), r = rng(7); x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { const v = 100 + r() * 56 | 0; x.strokeStyle = `rgba(${v},${v},${v},.35)`; x.lineWidth = 1 + r() * 5; x.beginPath(); const a = r() * n, b = r() * n; x.moveTo(a, b); x.quadraticCurveTo(a + r() * 40 - 20, b + r() * 40 - 20, a + r() * 70 - 35, b + r() * 70 - 35); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t; })();
const cache = {};
export const clay = (color, o = {}) => cache[color + JSON.stringify(o)] ||= new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.55, sheen: 0.12, sheenRoughness: 0.6, sheenColor: new THREE.Color(color), bumpMap: noiseTex, bumpScale: 0.6, ...o });
export const metal = (color = '#e9a93a') => cache['m' + color] ||= new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.27, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.5 });
export const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: true });

export function mesh(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; return m; }
export const box = (w, h, d, mat, p, r, rad = 0.06) => mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(rad, w / 2.01, h / 2.01, d / 2.01)), mat, p, r);
// a thin square-edged bar: rounded ones this thin sparkle on GitHub's software renderer
export const bar = (w, h, d, mat, p, r) => mesh(new THREE.BoxGeometry(w, h, d), mat, p, r);
export const ball = (r, mat, p, s) => mesh(new THREE.SphereGeometry(r, 48, 36), mat, p, [0, 0, 0], s);
export const cyl = (a, b, h, mat, p, r) => mesh(new THREE.CylinderGeometry(a, b, h, 48), mat, p, r);
export const lathe = (pts, mat, p, r, seg = 72) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat, p, r);
export const group = (...a) => { const g = new THREE.Group(); a.forEach((x) => x && g.add(x)); return g; };
export function plate(pts, depth, mat, p, bevel = 0.02, r) { const s = new THREE.Shape(); pts.forEach((q, i) => (q.length === 4 ? s.quadraticCurveTo(...q) : i ? s.lineTo(...q) : s.moveTo(...q))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 8, curveSegments: 28 }); g.translate(0, 0, -depth / 2); return mesh(g, mat, p, r); }
// a rod between two points; .set(a, b) moves it
export function limb(r, mat) { const m = mesh(new THREE.CapsuleGeometry(r, 1, 12, 28), mat); m.set = (a, b) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.scale.set(1, l, 1); return m; }; return m; }

// a picture made of words, on a plane or a box face
export function label(w, h, draw) { const c = document.createElement('canvas'); c.width = Math.round(w * 256); c.height = Math.round(h * 256); const x = c.getContext('2d'); x.scale(256, 256); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// text is set at its real pixel size (WebKit breaks glyphs drawn at a tiny size and scaled up)
export const say = (x, s, cx, cy, max, size, font) => { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.textBaseline = 'alphabetic'; let z = size * 256; const F = (v) => `${font === 'N' ? 500 : 700} ${v}px ${font}`; x.font = F(z); const w = x.measureText(s).width; if (w > max * 256) { z *= max * 256 / w; x.font = F(z); } const m = x.measureText(s), dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2; x.fillText(s, cx * 256, cy * 256 + dy); x.restore(); };
export const words = (s, w, h, color, font = 'G', size = 0.6) => label(w, h, (x) => { x.fillStyle = color; say(x, s, w / 2, h / 2, w * 0.88, size * h, font); });
export function decal(tex, w, h, p, r, o = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...o })); m.position.set(...(p || [0, 0, 0])); m.rotation.set(...(r || [0, 0, 0])); m.receiveShadow = true; return m; }
// a block with a word on its front
export const block = (s, w, h, d, mat, col, font) => group(box(w, h, d, mat, [0, 0, 0], [0, 0, 0], 0.09), decal(words(s, w, h, col, font), w, h, [0, 0, d / 2 + 0.004]));

// ---- a person: clay bust, no eyes or mouth (never a likeness); name goes on a tag ----
const SKIN = { light: '#eab48f', medium: '#c98a62', dark: '#7d4d35' };
const HAIR = { black: '#1f1822', brown: '#50321f', grey: '#a9a5b2', white: '#dcd8e4', blonde: '#cf9d55' };
export function person({ suit = '#3d2f8c', shirt = '#f4efff', tie = '#eea93a', hair = 'grey', skin = 'medium', glasses = false, style = 'short' } = {}) {
  const S = clay(suit), Sd = clay(new THREE.Color(suit).multiplyScalar(0.62).getStyle()), K = clay(SKIN[skin], { roughness: 0.55, sheen: 0.2 }), H = clay(HAIR[hair], { roughness: 0.75 }), W = clay(shirt);
  const g = new THREE.Group();
  const body = plate([[-0.78, -0.3], [-0.8, 0.72], [-0.78, 1.08, -0.34, 1.2], [0.34, 1.2], [0.78, 1.08, 0.8, 0.72], [0.78, -0.3]], 0.34, S, [0, 0, 0], 0.24);
  g.add(body, plate([[-0.27, 1.34], [0.27, 1.34], [0, 0.42]], 0.03, W, [0, 0, 0.42], 0.015), plate([[-0.075, 1.24], [0.075, 1.24], [0.05, 1.12], [0.105, 0.56], [0, 0.43], [-0.105, 0.56], [-0.05, 1.12]], 0.05, clay(tie), [0, 0, 0.46], 0.02));
  for (const k of [-1, 1]) g.add(plate([[k * 0.24, 1.38], [k * 0.5, 1.2], [k * 0.4, 0.93], [k * 0.5, 0.86], [k * 0.02, 0.2]], 0.05, Sd, [0, 0, 0.45], 0.025), mesh(new THREE.TorusGeometry(0.2, 0.055, 14, 28, 1.7), W, [k * 0.09, 1.4, 0.16], [1.25, k * 0.35, k > 0 ? -0.55 : 1.95]));
  for (let i = 0; i < 2; i++) g.add(ball(0.035, metal(), [0.02, 0.06 - i * 0.2, 0.44]));
  g.add(cyl(0.19, 0.23, 0.42, K, [0, 1.42, 0]));
  const head = new THREE.Group(); head.position.set(0, 1.5, 0); g.add(head);
  head.add(ball(0.52, K, [0, 0.56, 0], [0.9, 1.1, 0.94]), ball(0.2, K, [0, 0.2, 0.2], [1.25, 0.8, 0.9]), ball(0.09, K, [0, 0.5, 0.5], [0.85, 1.15, 1]));
  for (const k of [-1, 1]) head.add(ball(0.12, K, [k * 0.47, 0.52, -0.02], [0.5, 1, 0.8]), mesh(new THREE.CapsuleGeometry(0.032, 0.15, 8, 12), H, [k * 0.2, 0.8, 0.42], [0.3, 0, Math.PI / 2 - k * 0.16]));
  if (style !== 'bald') {
    head.add(mesh(new THREE.SphereGeometry(0.56, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.5), H, [0, 0.66, -0.05], [-0.42, 0, 0], [0.93, 1.06, 1]));
    for (const [x, y, z, r, sx] of [[-0.22, 1.08, 0.24, 0.2, 1.5], [0.12, 1.12, 0.26, 0.21, 1.6], [0.36, 0.98, 0.14, 0.16, 1], [-0.4, 0.93, 0.1, 0.15, 1], [-0.44, 0.7, -0.02, 0.12, 0.6], [0.44, 0.7, -0.02, 0.12, 0.6]]) head.add(ball(r, H, [x, y, z], [sx, 0.72, 1]));
  }
  if (glasses) { const G = clay('#17112a', { roughness: 0.3, clearcoat: 0.8 }); for (const k of [-1, 1]) head.add(mesh(new THREE.TorusGeometry(0.145, 0.026, 14, 40), G, [k * 0.19, 0.58, 0.47], [0, k * 0.16, 0], [1.08, 0.9, 1]), box(0.03, 0.03, 0.5, G, [k * 0.42, 0.62, 0.22], [0, k * 0.1, 0], 0.01)); head.add(box(0.12, 0.028, 0.03, G, [0, 0.6, 0.5], [0, 0, 0], 0.01)); }
  // arms: shoulder -> elbow -> hand, posable
  const arms = [-1, 1].map((k) => { const u = limb(0.185, S), f = limb(0.165, S), cuff = cyl(0.165, 0.165, 0.1, W), hand = new THREE.Group(); hand.add(ball(0.17, K, [0, 0.12, 0], [0.95, 1.1, 0.6])); for (let i = 0; i < 4; i++) hand.add(mesh(new THREE.CapsuleGeometry(0.045, 0.17, 8, 14), K, [-0.115 + i * 0.077, 0.33 - Math.abs(i - 1.4) * 0.025, 0.01], [0, 0, 0.13 - i * 0.085])); hand.add(mesh(new THREE.CapsuleGeometry(0.05, 0.13, 8, 14), K, [-k * 0.18, 0.14, 0.03], [0, 0, k * 0.8])); g.add(u, f, cuff, hand); return { k, pose(e, h, bend = 0) { const s = V(k * 0.84, 0.86, 0), ev = V(...e), hv = V(...h); u.set(s, ev); f.set(ev, hv); const d = hv.clone().sub(ev).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d); cuff.position.copy(hv).addScaledVector(d, 0.14); cuff.quaternion.copy(q); hand.position.copy(hv).addScaledVector(d, 0.16); hand.quaternion.copy(q); hand.rotateX(bend); } }; });
  g.head = head; g.arms = arms;
  g.rest = () => arms.forEach(({ k, pose }) => pose([k * 1.12, 0.28, 0.4], [k * 0.52, 0.2, 1.02], 0.25));
  g.idle = (t, n = 0) => { head.rotation.set(0.03 * Math.sin(t * 1.7 + n), 0.09 * Math.sin(t * 1.1 + n * 2), 0.03 * Math.sin(t * 1.3 + n)); g.scale.y = 1 + 0.006 * Math.sin(t * 2.4 + n); };
  g.rest(); return g;
}

// ---- props ----
const woodTex = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), r = rng(21); x.fillStyle = '#7c4326'; x.fillRect(0, 0, 1024, 512); for (let i = 0; i < 190; i++) { const y = r() * 512; x.strokeStyle = r() > 0.5 ? `rgba(48,20,12,${0.1 + r() * 0.25})` : `rgba(196,122,70,${0.06 + r() * 0.16})`; x.lineWidth = 1 + r() * 4; x.beginPath(); x.moveTo(0, y); for (let k = 0; k <= 1024; k += 64) x.lineTo(k, y + Math.sin(k * 0.008 + i) * 9); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
export const wood = () => cache.wood ||= new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25 });
export function city(w, h, seed) { return label(w, h, (x) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b1550'); g.addColorStop(0.6, '#5a3fae'); g.addColorStop(1, '#e08a5a'); x.fillStyle = g; x.fillRect(0, 0, w, h); const r = rng(seed); for (let layer = 0; layer < 2; layer++) for (let i = 0; i < w * 3; i++) { const bw = 0.3 + r() * 0.35, bh = h * (0.18 + r() * (layer ? 0.38 : 0.55)), bx = r() * w - 0.2; x.fillStyle = layer ? '#130e33' : '#2a2068'; x.fillRect(bx, h - bh, bw, bh); for (let a = 0.06; a < bw - 0.06; a += 0.09) for (let b = 0.1; b < bh - 0.05; b += 0.13) if (r() > 0.5) { x.fillStyle = r() > 0.25 ? '#ffc766' : '#a9c4ff'; x.globalAlpha = 0.35 + r() * 0.65; x.fillRect(bx + a, h - bh + b, 0.045, 0.06); x.globalAlpha = 1; } } }); }
export function windowWall(z = -5.2) {
  const g = new THREE.Group(), F = clay('#2a2160'), t = [];
  g.add(box(30, 16, 0.3, clay('#1d1646'), [0, 5, z - 0.4]));
  for (let i = -2; i <= 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 6.4), new THREE.MeshBasicMaterial({ map: city(2.7, 6.4, 31 + i * 17) })); m.position.set(i * 3.15, 3.7, z); m.material.color.setScalar(1.15); g.add(m); t.push(m); for (const k of [-1, 1]) g.add(box(0.2, 6.9, 0.35, F, [i * 3.15 + k * 1.46, 3.7, z + 0.05])); g.add(bar(0.1, 6.4, 0.2, F, [i * 3.15, 3.7, z + 0.05]), bar(2.9, 0.1, 0.2, F, [i * 3.15, 4.6, z + 0.05]), box(3.2, 0.24, 0.5, F, [i * 3.15, 0.45, z + 0.1]), box(3.2, 0.24, 0.4, F, [i * 3.15, 6.98, z + 0.05])); }
  return g;
}
export function lamp(x, y, z) { return group(cyl(0.015, 0.015, 6, clay('#17112a'), [x, y + 3.2, z]), lathe([[0.05, 0.42], [0.12, 0.4], [0.2, 0.2], [0.6, 0], [0.57, 0], [0.18, 0.17], [0.05, 0.3]], metal(), [x, y, z]), ball(0.14, glow('#ffd9a0', 5), [x, y + 0.06, z])); }
export const chair = (x, z) => group(box(1.75, 2.3, 0.28, clay('#241a52', { roughness: 0.4, clearcoat: 0.5 }), [x, 0.9, z], [-0.05, 0, 0], 0.2), ...[0, 1, 2].map((i) => ball(0.045, metal(), [x - 0.5 + i * 0.5, 1.75, z + 0.16])));
export function rubberStamp() { return group(box(1.7, 0.16, 0.62, clay('#5a2c1c', { roughness: 0.4, clearcoat: 0.6 }), [0, 0.1, 0], [0, 0, 0], 0.05), box(1.6, 0.07, 0.54, clay('#1f9d74'), [0, 0.0, 0], [0, 0, 0], 0.02), lathe([[0, 0], [0.2, 0], [0.22, 0.08], [0.11, 0.24], [0.1, 0.5], [0.2, 0.72], [0.24, 0.9], [0.17, 1.06], [0, 1.1]], clay('#8a4526', { roughness: 0.35, clearcoat: 0.8 }), [0, 0.17, 0])); }
export const inkStamp = (s, col, w = 1.6, h = 0.5) => label(w, h, (x) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = 0.045; x.strokeRect(0.05, 0.05, w - 0.1, h - 0.1); x.lineWidth = 0.016; x.strokeRect(0.1, 0.1, w - 0.2, h - 0.2); say(x, s, w / 2, h / 2, w - 0.36, h * 0.62, 'G'); x.globalCompositeOperation = 'destination-out'; const r = rng(5); for (let i = 0; i < 260; i++) { x.globalAlpha = 0.25 + r() * 0.5; x.beginPath(); x.arc(r() * w, r() * h, 0.004 + r() * 0.012, 0, 7); x.fill(); } });
export const sheetTex = (title) => label(2.6, 1.7, (x, w, h) => { x.fillStyle = '#ddd2bd'; x.fillRect(0, 0, w, h); x.fillStyle = '#231a4d'; say(x, title, w / 2, 0.36, 2.2, 0.29, 'N'); x.fillStyle = '#b5a9c4'; for (let i = 0; i < 5; i++) x.fillRect(0.25, 0.68 + i * 0.18, i === 4 ? 1.1 : 2.1, 0.055); });

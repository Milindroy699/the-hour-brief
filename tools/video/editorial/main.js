// The page that draws the film, one frame at a time: the 3D scene, then the words on top.
import { THREE, C, P, E } from './kit.js';
import { SCENES, ROOM, cast } from './scenes.js';
import { loadFootage } from './features.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
// a broken pixel (not a number, or absurdly bright) would be spread into a white dot by the blur: take a good neighbour instead
const CLEAN = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 u;
bool bad(vec4 c) { return any(isnan(c)) || any(isinf(c)) || max(c.r, max(c.g, c.b)) > 60.0 || min(c.r, min(c.g, c.b)) < 0.0; }
void main() { ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(tDiffuse, 0) - 1; vec4 c = texelFetch(tDiffuse, p, 0);
  if (bad(c)) { vec4 good = vec4(0.0, 0.0, 0.0, 1.0); for (int r = 1; r <= 3; r++) { vec4 a = texelFetch(tDiffuse, clamp(p + ivec2(0, r), ivec2(0), top), 0), b = texelFetch(tDiffuse, clamp(p - ivec2(0, r), ivec2(0), top), 0); if (!bad(a)) { good = a; break; } if (!bad(b)) { good = b; break; } } c = good; }
  gl_FragColor = c; }` };
const W = 1080, H = 1920, INK = '#1b1536', FONT = { n: ['500', 'N', -0.03], i: ['700', 'I', -0.045], g: ['700', 'G', 0] };
let R, plan, cv, x, env, cam, comp, rp, bk, logo, qr; const built = {};
const img = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; });
window.boot = async (p, q = 1) => {
  plan = p; cast(p.scenes); await loadFootage(p.footage); await Promise.all(['500 20px N', '700 20px I', '700 20px G'].map((f) => document.fonts.load(f, 'AaĀ₹é')));
  [logo, qr] = await Promise.all([img('logo.png'), img('qr.png')]);
  R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); R.setPixelRatio(1); R.setSize(W * q, H * q); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping;
  env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture; cam = new THREE.PerspectiveCamera(44, W / H, 0.1, 80);
  comp = new EffectComposer(R, new THREE.WebGLRenderTarget(W * q, H * q, { type: THREE.HalfFloatType, samples: 4 })); rp = new RenderPass(new THREE.Scene(), cam); bk = new BokehPass(new THREE.Scene(), cam, { focus: 10, aperture: 0.001, maxblur: 0.008 }); comp.addPass(rp); comp.addPass(new ShaderPass(CLEAN)); comp.addPass(bk); comp.addPass(new OutputPass());
  cv = document.createElement('canvas'); cv.width = W; cv.height = H; x = cv.getContext('2d', { alpha: false }); document.body.append(cv);
  const g = R.getContext(), d = g.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : '';
};
const get = (i) => built[i] ||= (() => {
  for (const k in built) delete built[k];                          // one scene in memory at a time
  const s = plan.scenes[i], dark = s.dark, room = ROOM.has(s.art), o = SCENES[s.art](s, dark), sc = new THREE.Scene(), bg = room ? '#0d0924' : dark ? '#1c1542' : '#f4efe4'; sc.background = new THREE.Color(bg); sc.fog = new THREE.Fog(bg, 16, 42); sc.environment = env; sc.environmentIntensity = room ? 0.28 : dark ? 0.42 : 0.4; sc.add(o.set);
  const spot = (c, n, p, t, a = 0.7) => { const l = new THREE.SpotLight(c, n, 44, a, 0.8, 2); l.position.set(...p); l.target.position.set(...t); sc.add(l, l.target); return l; };
  const key = spot(dark ? '#ffe2bd' : '#fff3e2', room ? 330 : dark ? 420 : 400, [-5.5, 9.5, 8], [0, 0.6, 0], room ? 0.62 : 0.8); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.radius = 7; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  if (dark) { spot('#8f6bff', 520, [7, 6.5, -4], [0, 1, 0]); spot('#ff8f6b', 160, [-7.5, 4, -3.5], [0, 1, 0]); }
  sc.add(new THREE.HemisphereLight(dark ? '#a99bff' : '#ffffff', dark ? '#2a1a3f' : '#e6dcc8', dark ? 0.75 : 0.85)); return { ...o, sc, room, dark, s };
})();
const font = (f, z) => `${FONT[f][0]} ${z}px ${FONT[f][1]}, ${FONT[f][1]}x`;
function word(t, X, Y, z, f, col, k = 1, shadow) { if (k <= 0) return; x.save(); x.globalAlpha = C(k * 1.4); if (k < 1) { x.filter = `blur(${((1 - k) * 14).toFixed(1)}px)`; } else if (shadow) { x.shadowColor = shadow; x.shadowBlur = z * 0.22; x.shadowOffsetY = z * 0.05; } x.font = font(f, z); x.letterSpacing = `${FONT[f][2] * z}px`; x.fillStyle = col; x.translate(X, Y + (1 - k) * z * 0.4); x.scale(1 + (1 - k) * 0.1, 1 + (1 - k) * 0.1); x.fillText(t, 0, 0); x.restore(); }
const meas = (t, f, z, sp = FONT[f][2]) => { x.save(); x.font = font(f, z); x.letterSpacing = `${sp * z}px`; const w = x.measureText(t).width; x.restore(); return w; };
const COL = { dark: { say: '#ffffff', hero: '#ffffff', key: '#ffc655' }, light: { say: INK, hero: INK, key: '#5e43f3' } }, TONED = { dark: { bad: '#ff6a55', good: '#5fe0a8', violet: '#b7a3ff' }, light: { bad: '#dc3526', good: '#12805a', gold: '#a86a00' } };
// frame the subject in the space the words leave free: how much to zoom and shift, from its outline early and late in the scene
function fit(o, D) {
  const [top0, bot0] = o.s.zone, foot = (o.tags || []).filter((g) => g.foot).reduce((n, g) => Math.max(n, g.b ? 116 : 82), 0), top = top0, bot = bot0 - foot; let a = [1e9, 1e9], b = [-1e9, -1e9]; const v = new THREE.Vector3(), bb = new THREE.Box3();
  for (const u of [D * 0.55, D * 0.98]) { o.pose(u, D); aim(o.cam(u, D), 0, 1, null); o.sc.updateMatrixWorld(true); for (const h of o.hero) if (h) h.traverseVisible((m) => { if (!m.isMesh || !m.geometry.attributes.position) return; m.geometry.computeBoundingBox(); bb.copy(m.geometry.boundingBox); for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z); m.localToWorld(v).project(cam); a = [Math.min(a[0], v.x), Math.min(a[1], v.y)]; b = [Math.max(b[0], v.x), Math.max(b[1], v.y)]; } }); }
  const w = (b[0] - a[0]) / 2 * W, h = (b[1] - a[1]) / 2 * H, k = Math.min(1.12, (W - 90) / w, (bot - top) / h); return { k, x: (a[0] + b[0]) / 4 * W * k, y: -(a[1] + b[1]) / 4 * H * k + H / 2 - (top + bot) / 2, foot: bot + 12 };
}
function aim(c, t, z, f) { cam.clearViewOffset(); cam.zoom = f ? f.k / z : 1; cam.position.set(c.p[0] + 0.02 * Math.sin(t * 1.9), c.p[1] + 0.016 * Math.sin(t * 2.7 + 1), c.p[2]); cam.lookAt(...c.t); if (f) cam.setViewOffset(W, H, f.x, f.y, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
function tag(g, u, room, f) {
  const k = E(P(u, g.from, 0.3)); if (k <= 0) return; const v = g.foot ? { x: 0, y: 1 - 2 * f.foot / H } : g.at().project(cam), z1 = 35, z2 = 25, max = (g.w || 640) - 44; let a = z1, b = z2; const wa = meas(g.a, 'i', z1, -0.02), wb = g.b ? meas(g.b, 'i', z2, 0) : 0; if (wa > max) a *= max / wa; if (wb > max) b *= max / wb;
  const w = Math.max(Math.min(wa, max), Math.min(wb, max)) + 44, h = g.b ? 98 : 64, X = Math.min(W - 40 - w, Math.max(40, (v.x * 0.5 + 0.5) * W - w / 2)), Y = g.foot ? f.foot : Math.min(f.foot - h, (0.5 - v.y * 0.5) * H - h / 2);
  x.save(); x.globalAlpha = C(k * 1.3); x.translate(X, Y + (1 - k) * 26); x.shadowColor = 'rgba(10,6,24,.45)'; x.shadowBlur = 24; x.shadowOffsetY = 8; x.fillStyle = room ? '#fbf6ea' : INK; x.beginPath(); x.roundRect(0, 0, w, h, 14); x.fill(); x.shadowColor = 'transparent'; x.fillStyle = room ? INK : '#fff'; x.font = font('i', a); x.letterSpacing = `${-0.02 * a}px`; x.fillText(g.a, 22, g.b ? 44 : 43); if (g.b) { x.globalAlpha *= 0.74; x.font = font('i', b); x.letterSpacing = '0px'; x.fillText(g.b, 22, 79); } x.restore();
}
const center = (t, y, z, f, col, k = 1) => word(t, (W - meas(t, f, z)) / 2, y, z, f, col, k);
const lines = (t, f, z, max) => { const L = ['']; for (const w of t.split(' ')) { const c = L[L.length - 1], n = c ? c + ' ' + w : w; if (c && meas(n, f, z) > max) L.push(w); else L[L.length - 1] = n; } return L; };
function end(u) {
  const k = (d) => E(P(u, d, 0.4)); const g = x.createRadialGradient(540, 820, 100, 540, 820, 1250); g.addColorStop(0, '#fbf8f1'); g.addColorStop(1, '#e4dccb'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(94,67,243,.16)'; x.lineWidth = 120; x.beginPath(); x.moveTo(-100, 1500); x.bezierCurveTo(300, 1200, 200, 700, 700, 560); x.quadraticCurveTo(1100, 400, 1200, 100); x.stroke();
  if (logo) { x.save(); x.globalAlpha = k(0); x.beginPath(); x.roundRect(455, 300, 170, 170, 40); x.clip(); x.drawImage(logo, 455, 300, 170, 170); x.restore(); }
  let z = 124, L = lines(plan.ask, 'n', z, 900); while (L.length > 3) { z -= 8; L = lines(plan.ask, 'n', z, 900); } let y = 640; L.forEach((l, i) => { center(l, y, z, 'n', i === L.length - 1 && L.length > 1 ? '#5e43f3' : INK, k(0.1 + i * 0.08)); y += z * 1.02; }); center(plan.under || 'Tell us in the comments', y + 10, 42, 'i', INK, k(0.3)); y += 70;
  if (qr) { x.save(); x.globalAlpha = k(0.4); x.shadowColor = 'rgba(10,6,24,.2)'; x.shadowBlur = 50; x.shadowOffsetY = 20; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(375, y, 330, 330, 26); x.fill(); x.shadowColor = 'transparent'; x.drawImage(qr, 395, y + 20, 290, 290); x.restore(); } y += 410;
  center('The Hour Brief: free app', y, 46, 'i', INK, k(0.45)); center('thehourbrief.com', y + 62, 46, 'i', '#5e43f3', k(0.5)); if (plan.source) center(`${plan.source.includes(', ') ? 'Sources' : 'Source'}: ${plan.source}`, y + 140, Math.min(28, 28 * 940 / meas(`Sources: ${plan.source}`, 'i', 28)), 'i', '#6d6780', k(0.55)); center(plan.note || 'AI-generated voice. Illustration, not real footage.', y + 180, 28, 'i', '#6d6780', k(0.55));
}
window.shot = (t) => {
  x.setTransform(1, 0, 0, 1, 0, 0); let i = plan.scenes.findIndex((s) => t >= s.start && t < s.end);
  if (i < 0) { end(t - plan.voice); return out(); }
  const o = get(i), s = o.s, u = t - s.start, D = s.end - s.start, f = o.fit ||= fit(o, D), c = o.cam(u, D); o.pose(u, D);
  // each cut lands with a quick push in, and a held camera is never perfectly still
  const z = 1 + 0.16 * (1 - E(P(u, 0, 0.38))) * (i ? 1 : 0); aim(c, t, z, f);
  R.toneMappingExposure = o.room ? 0.84 : o.dark ? 0.9 : 0.96; rp.scene = o.sc; bk.scene = o.sc; bk.uniforms.focus.value = cam.position.distanceTo(new THREE.Vector3(...c.t)); bk.uniforms.aperture.value = c.a; comp.render(); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, W, H);
  // calm the picture behind the words
  const tone = o.dark ? '10,7,30' : '246,241,231', a = o.room ? 0.86 : 0.55, g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(${tone},${a})`); g.addColorStop(C((s.zone[0] - 150) / H), `rgba(${tone},${a * 0.72})`); g.addColorStop(C((s.zone[0] + 10) / H), `rgba(${tone},0)`); g.addColorStop(C((s.zone[1] - 130) / H), `rgba(${tone},0)`); g.addColorStop(C((s.zone[1] + 60) / H), `rgba(${tone},${a * 0.8})`); g.addColorStop(1, `rgba(${tone},${Math.min(1, a * 1.08)})`); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (const q of o.tags || []) tag(q, u, o.dark, f);
  x.save(); x.font = font('g', 27); x.letterSpacing = '5px'; x.fillStyle = o.dark ? '#b7a3ff' : '#6a50e8'; const kt = s.kick || 'THE HOUR BRIEF · EXPLAINED'; x.fillText(kt, (W - x.measureText(kt).width) / 2, 176); x.restore();
  const m = o.dark ? 'dark' : 'light', sh = o.dark ? 'rgba(8,4,26,.6)' : '';
  for (const w of s.words) word(w.t, w.x, w.y, w.size, w.f, w.role === 'key' ? TONED[m][s.tone] || COL[m].key : COL[m][w.role], E(P(t, w.at - 0.08, 0.3)), sh);
  return out();
};
const out = () => cv.toDataURL('image/jpeg', 0.95);

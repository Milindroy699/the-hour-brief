// Draws frames: bundles the page and opens it in a few browsers at once. With --part, one of several computers does its share.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';
const HERE = import.meta.dirname, REPO = path.resolve(HERE, '../../..');
export async function page(dir) {
  fs.mkdirSync(dir, { recursive: true }); await build({ entryPoints: [path.join(HERE, 'main.js')], bundle: true, minify: true, outfile: path.join(dir, 'bundle.js'), logLevel: 'warning' });
  const F = (n, w, f) => `@font-face{font-family:${n};font-weight:${w};src:url("file://${REPO}/fonts/${f}-latin-${w}-normal.woff")}@font-face{font-family:${n}x;font-weight:${w};src:url("file://${REPO}/fonts/${f}-latin-ext-${w}-normal.woff")}`;
  for (const f of ['logo.png', 'qr.png']) fs.copyFileSync(path.join(HERE, 'img', f), path.join(dir, f));
  fs.writeFileSync(path.join(dir, 'page.html'), `<!doctype html><meta charset=utf-8><style>${F('N', 500, 'newsreader')}${F('I', 700, 'inter')}${F('G', 700, 'space-grotesk')}body{margin:0}</style><script src="bundle.js"></script>`);
}
export async function draw({ plan, frames, dir, out, browsers = 3, scale = 1, log = console.log }) {   // frames: [[seconds, file name]]
  await page(dir); fs.mkdirSync(out, { recursive: true }); const args = process.platform === 'darwin' && !process.env.SOFTWARE_GL ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']; let done = 0; const T0 = Date.now(), n = Math.min(browsers, frames.length);
  await Promise.all(Array.from({ length: n }, async (_, i) => {
    const mine = frames.slice(Math.floor(frames.length * i / n), Math.floor(frames.length * (i + 1) / n)), b = await chromium.launch({ args: [...args, '--allow-file-access-from-files'] });
    try { const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }), bad = []; p.on('pageerror', (e) => bad.push(e.message)); await p.goto(`file://${path.resolve(dir, 'page.html')}`); const gpu = await p.evaluate(([x, q]) => boot(x, q), [plan, scale]); if (!i) log(`drawing with ${gpu}`);
      for (const [t, name] of mine) { const u = await p.evaluate((v) => shot(v), t); if (bad.length) throw new Error(bad[0]); fs.writeFileSync(path.join(out, name), Buffer.from(u.split(',')[1], 'base64')); if (++done % 50 === 0) log(`${done}/${frames.length} frames, ${((Date.now() - T0) / 1000).toFixed(0)}s`); }
    } finally { await b.close(); }
  })); log(`${frames.length} frames in ${((Date.now() - T0) / 1000).toFixed(0)}s`);
}

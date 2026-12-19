// -> brand/promo/flyer-<cohort>.png (A4 at 300 dpi-ish, 4x), black and white, QR to /app?src=flyer-<cohort>
import path from 'node:path';
import { launch } from '../browser-tests/cdp.mjs';
const root = path.resolve(import.meta.dirname, '../..');
const c = await launch(9388);
await c.send('Emulation.setDeviceMetricsOverride', { width: 1055, height: 1491, deviceScaleFactor: 4, mobile: false });
for (const k of ['traders', 'business', 'students', 'tech']) {
  await c.goto('file://' + path.join(import.meta.dirname, 'flyer.html') + '?c=' + k, 1500);
  await c.ev(`document.fonts.ready.then(() => 'ok')`);
  await c.shot(path.join(root, `brand/promo/flyer-${k}.png`));
}
c.close();
console.log('flyers written');

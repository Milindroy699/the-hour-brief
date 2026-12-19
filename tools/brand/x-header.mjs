// Google Play feature graphic (1024x500 PNG, no transparency):  node tools/brand/feature-graphic.mjs
// -> brand/promo/x-header-1500x500.png (X profile header with a QR to /app?src=x-header)
import path from 'node:path';
import { launch } from '../browser-tests/cdp.mjs';
const root = path.resolve(import.meta.dirname, '../..');
const c = await launch(9386);
await c.send('Emulation.setDeviceMetricsOverride', { width: 1500, height: 500, deviceScaleFactor: 1, mobile: false });
await c.goto('file://' + path.join(import.meta.dirname, 'x-header.html'), 1800);
await c.ev(`document.fonts.ready.then(() => 'ok')`);
await c.shot(path.join(root, 'brand/promo/x-header-1500x500.png'));
c.close();
console.log('x header written');

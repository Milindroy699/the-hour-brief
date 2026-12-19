// -> brand/promo/flyer-footer.png: the flyer's bottom band (QR to /app?src=flyer), 4x for print
import path from 'node:path';
import { launch } from '../browser-tests/cdp.mjs';
const root = path.resolve(import.meta.dirname, '../..');
const c = await launch(9387);
await c.send('Emulation.setDeviceMetricsOverride', { width: 1055, height: 200, deviceScaleFactor: 4, mobile: false });
await c.goto('file://' + path.join(import.meta.dirname, 'flyer-footer.html'), 1500);
await c.ev(`document.fonts.ready.then(() => 'ok')`);
await c.shot(path.join(root, 'brand/promo/flyer-footer.png'));
c.close();

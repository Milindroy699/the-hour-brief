// The 07:30 countdown push finds the phones on app 1.2.1+ even when the database refuses about half the reads and every write.
// All fakes: nothing is sent.   node --test tools/api-tests/sprint-morning.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), dir = new URL('../../api/', import.meta.url).pathname;
Object.assign(process.env, { KV_REST_API_URL: 'http://kv.test', KV_REST_API_TOKEN: 't', FIREBASE_PROJECT_ID: 'p' });
const wait = setTimeout; globalThis.setTimeout = (f) => wait(f, 0);
const flat = (o) => Object.entries(o).flat();
const DB = { 'push:device-token': { a: 'A', b: 'B', c: 'C', d: 'D' }, 'device:platform': { a: 'android', b: 'ios', c: 'android', d: 'android' }, 'device:version': { a: '1.2.1', b: '1.2.1', c: '1.1.9', d: '1.2.1' }, 'timer:lat': { b: 'LAT' }, 'timer:on': { d: '0|2026-12-29' } };
let refuse = 0.5, seen = 0;
globalThis.fetch = async (u) => {
  const [cmd, key] = new URL(u).pathname.slice(1).split('/').map(decodeURIComponent); seen++;
  const no = cmd !== 'HGETALL' && cmd !== 'GET' ? true : refuse === 1 || (refuse && seen % 2 === 0) || (refuse && seen < 12);   // first a run of refusals, then every other one
  return { ok: true, json: async () => (no ? { error: 'ERR max requests limit exceeded.' } : { result: cmd === 'HGETALL' ? flat(DB[key] || {}) : null }) };
};
const sent = [], real = require(dir + '_push.js'), f = require.resolve(dir + '_push.js');
require.cache[f].exports = { ...real, sendSprint: async (t, p) => { sent.push(...t); return { live: 0, countdown: t.length, plain: 0, failed: 0 }; } };
const K = require(dir + '_kit.js');
test('half the reads refused: every 1.2.1 phone gets the countdown, older apps and a phone that switched it off do not', async () => {
  const r = await K.sendSprintPush({ morning: true });
  assert.equal(r.ok, true); assert.deepEqual(r.tokens.sort(), ['A', 'B']); assert.equal(sent.find((t) => t.token === 'B').lat, 'LAT');
});
test('no reads at all: it says so instead of "no phones", so the headline push goes to everyone', async () => {
  refuse = 1; await assert.rejects(K.sendSprintPush({ morning: true }), /database down/);
});
test('ten minutes unless the phone chose its own length', async () => {
  refuse = 0; DB['timer:on'].a = '1|2026-12-29||5';
  const r = await K.sendSprintPush({ morning: true, dry: true });
  assert.ok(Math.abs(r.payload.end - Date.now() - 10 * 60000) < 5000); assert.match(r.payload.image, /m=10$/); assert.equal(r.payload.name, 'The 10-minute sprint');
  sent.length = 0; await K.sendSprintPush({ morning: true }); assert.deepEqual(sent.map((t) => t.token + t.m).sort(), ['A5', 'B10']);
});

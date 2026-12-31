// The New Year gift push (_kit.js sendGiftLaunch): who gets which words, once a morning, and never while the database refuses to save.
//   node --test tools/api-tests/gift-ny.test.mjs      (a pretend database and pretend phones; nothing is sent)
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), P = req.resolve('../../api/_push.js');
let db = {}, refuse = false, sent = [];
const kv = async (c) => { const [op, k] = c;
  if (op === 'HGETALL') return { result: db[k] || [] }; if (op === 'GET') return { result: db[k] ?? null };
  if (refuse) return { error: 'ERR max requests limit exceeded' }; if (op === 'SET') { if (db[k]) return { result: null }; db[k] = '1'; return { result: 'OK' }; } return { result: 1 }; };
req.cache[P] = { id: P, filename: P, loaded: true, exports: { kv, kvSure: kv, allTokens: async () => ['tA', 'tB', 'tC', 'tD'], sendToTokens: async (to, p) => { sent.push([to, p]); return { successCount: to.length, failureCount: 0 }; }, sendSprint: async () => ({}) } };
process.env.FIREBASE_PROJECT_ID = 'x'; const { sendGiftLaunch } = req('../../api/_kit.js');
const fresh = () => { db = { 'push:device-token': ['a', 'tA', 'b', 'tB', 'c', 'tC'], 'gift:dev': ['b', 'ABCDEF'] }; sent = []; refuse = false; };
test('new and returning gifters get their own words; a phone already pushed this morning is left alone', async () => {
  fresh(); const r = await sendGiftLaunch({ date: '2027-01-01', skip: [['c']] }); assert.equal(r.sent, 3);
  assert.deepEqual(sent.map((x) => x[0]), [['tA', 'tD'], ['tB']]); assert.match(sent[0][1].title, /Happy New Year/); assert.match(sent[0][1].url, /gift=new&src=push-gift-ny/); assert.match(sent[1][1].url, /gift=me/);
  assert.equal((await sendGiftLaunch({ date: '2027-01-01' })).skipped, 'already sent'); assert.equal(sent.length, 2);
});
test('someone with a gift is not asked every day; the next morning is its own', async () => { fresh(); await sendGiftLaunch({ date: '2027-01-02' }); assert.deepEqual(sent.map((x) => x[0]), [['tA', 'tC', 'tD']]); });
test('nothing goes out while the database refuses to save, or after 6 January', async () => {
  fresh(); refuse = true; assert.equal((await sendGiftLaunch({ date: '2027-01-01' })).ok, false); fresh(); assert.match((await sendGiftLaunch({ date: '2027-01-07' })).skipped, /outside/); assert.equal(sent.length, 0);
});
test('no Christmas left, and titles fit a phone', async () => { fresh(); for (let d = 1; d < 7; d++) for (const g of (await sendGiftLaunch({ date: `2027-01-0${d}`, dry: true })).groups) { assert.doesNotMatch(JSON.stringify(g), /christmas/i); assert.ok(g.payload.title.length <= 60, g.payload.title); } });

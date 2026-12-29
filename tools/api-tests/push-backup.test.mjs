// The morning push without the database (api/_push.js, 2026-12-29). Fake database, fake Firebase, fake GitHub: nothing is sent.
//   node --test tools/api-tests/push-backup.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
Object.assign(process.env, { KV_REST_API_URL: 'http://kv.test', KV_REST_API_TOKEN: 't', FIREBASE_PROJECT_ID: 'p', FIREBASE_CLIENT_EMAIL: 'e', FIREBASE_PRIVATE_KEY: 'k', GH_COMMIT_TOKEN: '' });
const wait = setTimeout; globalThis.setTimeout = (f) => wait(f, 0);   // no real pauses between retries
let kvMode = 'up', store = {}, sent = [], joined = [], published = '2026-12-29T01:09:25Z', joinFails = false;
const messaging = {
  send: async (m, dry) => { sent.push({ to: m.topic, m, dry }); return 'id'; },
  sendEachForMulticast: async (m) => { sent.push({ to: m.tokens, m }); return { successCount: m.tokens.length, failureCount: 0, responses: m.tokens.map(() => ({ success: true })) }; },
  subscribeToTopic: async (t) => { if (joinFails) throw new Error('refused'); joined.push(...t); return { successCount: t.length, failureCount: 0, errors: [] }; },
};
const stub = (id, exports) => { const f = require.resolve(id, { paths: [new URL('../../api/', import.meta.url).pathname] }); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
stub('firebase-admin/app', { initializeApp: () => ({}), cert: (x) => x, getApps: () => [] });
stub('firebase-admin/messaging', { getMessaging: () => messaging });
globalThis.fetch = async (u) => {
  u = String(u); const json = (o, ok = true) => ({ ok, status: ok ? 200 : 400, json: async () => o });
  if (u.startsWith('https://api.github.com')) return published ? json([{ commit: { message: 'Publish edition 133 — 2026-12-29', committer: { date: published } } }]) : json(null, false);
  assert.ok(u.startsWith('http://kv.test/'), 'unexpected request ' + u);
  if (kvMode === 'net') throw new Error('network');
  if (kvMode === 'down' || (kvMode === 'half' && Math.random() > 0.33)) return json({ error: 'ERR max requests limit exceeded. Limit: 500000, Usage: 500000.' }, false);
  const [c, k, ...x] = u.slice(15).split('/').map(decodeURIComponent);
  if (kvMode === 'nowrites' && !['GET', 'SMEMBERS'].includes(c)) return json({ error: 'ERR max requests limit exceeded.' }, false);
  if (c === 'GET') return json({ result: store[k] ?? null });
  if (c === 'SET') { if (x.includes('NX') && store[k]) return json({ result: null }); store[k] = x[0]; return json({ result: 'OK' }); }
  if (c === 'DEL') { delete store[k]; return json({ result: 1 }); }
  if (c === 'SMEMBERS') return json({ result: k.endsWith('ios') ? ['i1'] : ['a1', 'a2'] });
  return json({ result: 1 });
};
const { sendEditionPush, backupSlot } = require('../../api/_push.js');
const d = { date: '2026-12-29', edition: 133, editionUrl: 'https://the-hour-brief.vercel.app/' }, SLOTS = ['0 2 * * *', '30 2 * * *', '0 4 * * *', '30 4 * * *', '30 5 * * *', '30 12 * * *'];
const reset = (m) => { kvMode = m; store = {}; sent = []; joined = []; joinFails = false; published = '2026-12-29T01:09:25Z'; };

test('the slot is the first at least 5 minutes after the edition came out', () => {
  assert.equal(backupSlot('2026-12-29', '2026-12-29T01:09:25Z'), '0 2 * * *');
  assert.equal(backupSlot('2026-12-29', '2026-12-29T01:57:00Z'), '30 2 * * *');
  assert.equal(backupSlot('2026-12-29', '2026-12-29T05:40:00Z'), '30 12 * * *');
  assert.equal(backupSlot('2026-12-29', '2026-12-29T13:00:00Z'), null);
  assert.equal(backupSlot('2026-12-29', null), '0 2 * * *');
});
for (const mode of ['down', 'net']) test(`database ${mode}: over the whole day exactly one push, to the topic`, async () => {
  for (const at of ['2026-12-29T01:09:25Z', '2026-12-29T02:10:00Z', null]) {
    reset(mode); published = at;
    for (const slot of SLOTS) await sendEditionPush(d, { slot, payload: { title: 'T', body: 'B', url: d.editionUrl } });
    assert.equal(sent.length, 1); assert.equal(sent[0].to, 'hb-morning'); assert.equal(sent[0].m.data.kind, 'morning'); assert.equal(sent[0].dry, false);
  }
});
test('database down: a call by hand sends nothing unless forced', async () => {
  reset('down'); await sendEditionPush(d, {}); assert.equal(sent.length, 0);
  await sendEditionPush(d, { force: true }); assert.equal(sent.length, 1);
});
test('database up: the usual push to each phone, once, and the phones join the topic once a week', async () => {
  reset('up'); for (const slot of SLOTS) await sendEditionPush(d, { slot, skipTokens: ['a2'] });
  assert.equal(sent.length, 1); assert.deepEqual(sent[0].to, ['i1', 'a1']); assert.deepEqual(joined.sort(), ['a1', 'a2', 'i1']);
  delete store['push:edition-sent:2026-12-29']; await sendEditionPush(d, {}); assert.equal(joined.length, 3);
});
test('joining the topic fails: the push still counts as sent, and joining is tried again', async () => {
  reset('up'); joinFails = true; const r = await sendEditionPush(d, {}); assert.equal(r.ok, true); assert.equal(store['push:topic-sync'], undefined); assert.ok(store['push:edition-sent:2026-12-29']);
});
test('database half down (1 request in 3 answers): one notification a day on the phone, never to only some phones', async () => {
  let direct = 0;
  for (let day = 0; day < 40; day++) {
    reset('half'); for (const slot of SLOTS) await sendEditionPush(d, { slot });
    const phones = sent.filter((x) => Array.isArray(x.to)), topic = sent.filter((x) => x.to === 'hb-morning');
    phones.forEach((x) => { assert.equal(x.to.length, 3); direct++; });
    assert.ok(sent.length >= 1 && sent.length <= 2 && topic.length <= 1, JSON.stringify(sent.map((x) => x.to)));
    assert.equal(new Set(sent.map((x) => x.m.android.notification.tag)).size, 1);   // a second one (the note couldn't be saved the first time) replaces the first on the phone
  }
  assert.ok(direct > 30, String(direct));
});
test('reads work but nothing can be saved (29 Dec 2026): every phone gets exactly one push, and joins the backup list', async () => {
  for (const at of ['2026-12-29T01:09:25Z', '2026-12-29T02:10:00Z', '2026-12-29T05:40:00Z', null]) {
    reset('nowrites'); published = at;
    for (const slot of SLOTS) await sendEditionPush(d, { slot, payload: { title: 'T', body: 'B', url: d.editionUrl } });
    assert.equal(sent.length, 1); assert.deepEqual(sent[0].to, ['i1', 'a1', 'a2']); assert.equal(joined.length, 3);
  }
  reset('nowrites'); await sendEditionPush(d, {}); assert.equal(sent.length, 0);   // by hand, without force: nothing
});

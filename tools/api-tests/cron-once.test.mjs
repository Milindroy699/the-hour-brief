// While the database refuses writes, each once-a-day job runs in exactly one cron slot (api/post-digest.js turns). All fakes: nothing is sent.
//   node --test tools/api-tests/cron-once.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), dir = new URL('../../api/', import.meta.url).pathname;
Object.assign(process.env, { CRON_SECRET: 's', KV_REST_API_URL: 'http://kv.test', KV_REST_API_TOKEN: 't', FIREBASE_PROJECT_ID: '', TELEGRAM_BOT_TOKEN: 'b', TELEGRAM_CHAT_ID: '@c', GH_COMMIT_TOKEN: 'g' });
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10), wait = setTimeout; globalThis.setTimeout = (f) => wait(f, 0);
let n = {}, blocked = true, edition, kit;
const hit = (k, out = { ok: true }) => async () => { n[k] = (n[k] || 0) + 1; return out; };
const stub = (id, exports) => { const f = require.resolve(dir + id); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const real = require(dir + '_push.js');
stub('_digest.js', { buildDigest: async () => ({ date: today, edition: 1, editionUrl: 'u', telegram: 't' }) });
stub('_push.js', { ...real, sendEditionPush: async (d, o) => { if (o.slot === real.backupSlot(today, edition)) { await hit('morning')(); return { ok: true }; } return { ok: true, backup: true, skipped: 'x' }; }, sendReengagementPush: hit('reeng') });
const K = new Proxy({ morningPushPayload: async () => null, sendSprintPush: async (o) => { await hit(o.morning ? 'sprintAm' : 'sprint9')(); return { ok: true, tokens: [] }; }, deliverKit: hit('kit'), sendInsightPush: hit('insight'), deliverXSlot: hit('x'), sendReviewReminder: hit('review'), sendGiftLaunch: hit('gift'), sendUpdateNudge: hit('update') }, { get: (o, k) => (k in o ? o[k] : async () => ({ ok: true })) });
stub('_kit.js', K);
stub('_linkedin.js', { postMember: hit('liMember'), memberReminder: async () => null, postMorning: hit('liPage'), postLeaders: hit('leaders'), postCarousel: hit('carousel') });
globalThis.fetch = async (u) => {
  u = String(u); const json = (o) => ({ ok: true, status: 200, json: async () => o, text: async () => '' });
  if (u.includes('kv.test')) return json(blocked && !/\/GET\//i.test(u) ? { error: 'ERR max requests limit exceeded.' } : { result: /\/GET\//i.test(u) ? null : 'OK' });
  if (u.includes('/commits?path=index.html')) return json(edition ? [{ commit: { message: `Publish edition 1 — ${today}`, committer: { date: edition } } }] : []);
  if (u.includes('/commits?path=social/')) return json(kit ? [{ commit: { message: 'Post kit', committer: { date: kit } } }] : []);
  if (u.includes('api.telegram.org')) { await hit('channel')(); return json({ ok: true, result: {} }); }
  if (u.includes('/dispatches')) return { ok: true, status: 204 };
  throw new Error('unexpected ' + u);
};
const handler = require(dir + 'post-digest.js');
const SLOTS = ['0 2 * * *', '30 2 * * *', '30 3 * * *', '0 4 * * *', '15 4 * * *', '30 4 * * *', '30 5 * * *', '15 6 * * *', '30 9 * * *', '30 10 * * *', '30 12 * * *', '30 13 * * *'];
const day = async (ed, kt) => {
  n = {}; edition = ed && `${today}T${ed}:00Z`; kit = kt && `${today}T${kt}:00Z`;
  for (const s of SLOTS) { let code; const res = { setHeader() {}, status(c) { code = c; return this; }, json() { return this; }, send() { return this; } }; await handler({ query: {}, headers: { authorization: 'Bearer s', 'x-vercel-cron-schedule': s } }, res); assert.equal(code, 200, s); }
  return n;
};
test('writes refused, usual morning: everything exactly once', async () => {
  const r = await day('01:09', '01:47');
  for (const k of ['morning', 'sprintAm', 'channel', 'kit', 'liMember', 'liPage', 'leaders', 'carousel', 'insight', 'review']) assert.equal(r[k], 1, k + ' ' + JSON.stringify(r));
  assert.equal(r.update, undefined);   // how often each phone was reminded can't be saved: reminders wait
  assert.equal(r.sprint9, undefined);
});
test('writes refused, late edition or late kit: still once each', async () => {
  for (const [e, k] of [['02:10', '02:20'], ['01:09', '03:50'], ['04:10', '04:40'], ['', '']]) {
    const r = await day(e, k); for (const x of ['morning', 'channel', 'kit', 'liMember', 'liPage', 'insight']) assert.equal(r[x], 1, `${e}/${k} ${x} ${JSON.stringify(r)}`);
  }
});
test('edition after the morning slots: the push goes at 18:00 and the quiz push at 19:00', async () => {
  const r = await day('06:30', '06:40'); assert.equal(r.morning, 1); assert.equal(r.insight, 1);
});
test('database fine: every slot still tries its job (the saved notes stop repeats, as before)', async () => {
  blocked = false; const r = await day('01:09', '01:47'); assert.equal(r.kit, 5); assert.equal(r.liPage, 5); assert.equal(r.leaders, 2); assert.equal(r.sprint9, 1);
});

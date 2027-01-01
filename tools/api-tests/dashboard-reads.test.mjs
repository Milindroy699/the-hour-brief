// growth.html / app-analytics.html numbers while the database refuses some or all requests (api/_kvread.js). Fake database only.
//   node --test tools/api-tests/dashboard-reads.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
Object.assign(process.env, { KV_REST_API_URL: 'http://kv.test', KV_REST_API_TOKEN: 't', STATS_KEY: 'k' });
const wait = setTimeout; globalThis.setTimeout = (f) => wait(f, 0);
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
let refuse = 0, todayActive = 0, writes = [];
const answer = ([c, k, ...more]) => {
  if (c === 'MGET') return [k, ...more].map((x) => answer(['GET', x]));
  if (c === 'SCAN') return ['0', ['acct:u1', 'acct:u2', 'acct:fb:x']];
  if (c === 'HGETALL') return k === 'gift:dev' ? ['d1', 'ABC234'] : /^gift:/.test(k) ? ['t', '5', 'name', 'A'] : /^learn:/.test(k) ? ['view', '3', 'view|a', '3'] : /^bl$/.test(k) ? ['dirs:a', '{"x":1}'] : ['a', '7'];
  if (c === 'ZCARD') return 4;
  if (c === 'SCARD') return k === `active:${today}` ? todayActive : 4;
  if (c === 'EXISTS') return 0;
  if (c === 'HGET') return '1798346580309';
  if (/^(SMEMBERS|SUNION|LRANGE)$/.test(c)) return ['m1'];
  if (/^(GET|PFCOUNT)$/.test(c)) return '2';
  writes.push(c + ' ' + k); return 1;
};
globalThis.fetch = async (u, o = {}) => {
  u = String(u); if (!u.startsWith('http://kv.test')) return { ok: false, status: 404, json: async () => null, text: async () => '' };
  if (Math.random() < refuse) return { ok: false, status: 400, json: async () => ({ error: 'ERR max requests limit exceeded. Limit: 500000' }) };
  assert.ok(u.endsWith('/pipeline'), u);
  return { ok: true, status: 200, json: async () => JSON.parse(o.body).map((c) => ({ result: answer(c) })) };
};
const h = require('../../api/track.js');
const get = async (action, days = 3) => { const r = { code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; } }; await h({ method: 'GET', headers: {}, query: { action, key: 'k', days } }, r); return r; };
const ACTIONS = ['report', 'app', 'accounts', 'push', 'learn', 'usage', 'plan', 'backlinks', 'gifts', 'users', 'sprintfb'];
const plain = ({ generated, paused, ...b }) => JSON.stringify(b).replace(/"(mcp|tg)Users":(null|2)/g, '');   // unique people: null when refused
test('half the requests refused: the same numbers as a healthy database, for every part', async () => {
  for (const a of ACTIONS) {
    refuse = 0; const good = await get(a); assert.equal(good.code, 200, a);
    refuse = 0.5; for (let i = 0; i < 5; i++) { const r = await get(a); assert.equal(r.code, 200, a + JSON.stringify(r.body)); assert.equal(plain(r.body), plain(good.body), a); }
  }
  refuse = 0; assert.equal((await get('learn')).body.totals.view, 9); assert.equal((await get('accounts')).body.total, 2); assert.deepEqual(writes, []);
});
test('paused shows only when today is empty and the limit is reached', async () => {
  refuse = 0.5; assert.equal((await get('report')).body.paused, true); assert.equal((await get('app')).body.paused, true);
  refuse = 0; assert.equal((await get('report')).body.paused, undefined);
  refuse = 0.5; todayActive = 3; assert.equal((await get('app')).body.paused, undefined); todayActive = 0;
});
test('nothing answers: an error that says why, never zeros', async () => {
  refuse = 1; for (const a of ACTIONS.filter((x) => x !== 'sprintfb')) { const r = await get(a); assert.equal(r.code, 500, a); assert.match(r.body.detail, /monthly limit/, a); }
});

// The like, view and comment counters readers see (api/interactions.js): few database commands, never zeros for a refusal.
//   node --test tools/api-tests/counters.test.mjs     Fake database only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
Object.assign(process.env, { KV_REST_API_URL: 'http://kv.test', KV_REST_API_TOKEN: 't' });
const wait = setTimeout; globalThis.setTimeout = (f) => wait(f, 0);
let db, used = 0, refuse = false;
const reset = () => { db = { 'leader:likes:p1': '3', 'leader:views:p1': '40', 'leader:comments:p1': ['a', 'b'], 'leader:views:p2': '5', 'votes:like:d:s1': '2', 'votes:dislike:d:s2': '1' }; used = 0; refuse = false; };
const run = ([c, k, ...v]) => { used++; switch (c) {
  case 'MGET': return [k, ...v].map((x) => db[x] ?? null);
  case 'LLEN': return (db[k] || []).length;
  case 'SET': if (v.includes('NX') && k in db) return null; db[k] = v[0]; return 'OK';
  case 'RPUSH': return (db[k] ||= []).push(v[0]);
  case 'INCR': return (db[k] = String(+(db[k] || 0) + 1)) * 1;
  default: return 1; } };
globalThis.fetch = async (u, o = {}) => { if (refuse) return { ok: false, json: async () => ({ error: 'ERR max requests limit exceeded. Limit: 500000' }) };
  const one = !String(u).endsWith('/pipeline'); return { ok: true, json: async () => (one ? { result: run(String(u).replace('http://kv.test/', '').split('/').map(decodeURIComponent)) } : JSON.parse(o.body).map((c) => ({ result: run(c) }))) }; };
const h = require('../../api/interactions.js');
const call = async (query, body) => { const r = { code: 0, head: {}, setHeader(k, v) { this.head[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; }, end() {} }; await h({ method: body ? 'POST' : 'GET', headers: { 'x-forwarded-for': '1.1.1.1' }, query, body }, r); return r; };
const stats = () => call({ action: 'leader-stats', ids: 'p1,p2' }), votes = () => call({ action: 'vote', ids: 'd:s1,d:s2' });
test('the same numbers as before, in one command once the comments are counted', async () => {
  reset(); const want = { p1: { likes: 3, views: 40, comments: 2 }, p2: { likes: 0, views: 5, comments: 0 } };
  assert.deepEqual((await stats()).body, want); used = 0; const r = await stats(); assert.deepEqual(r.body, want); assert.equal(used, 1); assert.match(r.head['Vercel-CDN-Cache-Control'], /s-maxage=900/);
  used = 0; const v = await votes(); assert.deepEqual(v.body, { 'd:s1': { like: 2, dislike: 0 }, 'd:s2': { like: 0, dislike: 1 } }); assert.equal(used, 1);
});
test('a new comment is counted', async () => {
  reset(); await stats(); const p = await call({ action: 'leader-comments' }, { id: 'p1', text: 'hello' }); assert.equal(p.code, 200); assert.equal((await stats()).body.p1.comments, 3);
  await call({ action: 'leader-comments' }, { id: 'p3', text: 'first' }); assert.equal(db['leader:ccount:p3'], '1');
});
test('a refusal is an error that nobody keeps, not a page of zeros', async () => {
  reset(); refuse = true; for (const r of [await stats(), await votes()]) { assert.equal(r.code, 503); assert.equal(r.head['Cache-Control'], 'no-store'); assert.equal(r.head['Vercel-CDN-Cache-Control'], undefined); }
});

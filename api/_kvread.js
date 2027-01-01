// Reading the dashboards' numbers while the database is over its monthly limit (Upstash free plan, 500k commands; reached on
// 28 Dec 2026). It then refuses about one read in three, whole requests at a time, and as far as we can see every write. A refusal used to show
// as 0 on growth.html and app-analytics.html, so reads ask again until answered, and throw (never "0") when nothing answers.
const URL_ = () => process.env.KV_REST_API_URL, TOKEN = () => process.env.KV_REST_API_TOKEN;
const READS = new Set(['GET', 'MGET', 'HGET', 'HMGET', 'HGETALL', 'SCARD', 'SMEMBERS', 'SUNION', 'ZCARD', 'ZSCORE', 'ZCOUNT', 'ZRANGEBYSCORE', 'ZREVRANGE', 'LRANGE', 'EXISTS', 'PFCOUNT', 'SCAN']);
const readOnly = (commands) => commands.every((c) => READS.has(String(c[0]).toUpperCase()));
const LIMIT = /max requests limit/i;

async function ask(commands) {
  const r = await fetch(`${URL_()}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(commands) });
  const b = await r.json();
  const bad = Array.isArray(b) ? b.find((x) => x && x.error) : b || {};
  return { rows: Array.isArray(b) && !bad ? b.map((x) => x.result) : null, error: bad ? String(bad.error || 'no answer') : '' };
}
// Several GETs become one MGET (each command counts towards the monthly limit); the answers go back where they belong.
// [command, ...] -> [result, ...]
async function pipeRead(all, tries = 12) {
  const gets = all.filter((c) => c[0] === 'GET'), merge = gets.length > 1, commands = merge ? [['MGET', ...gets.map((c) => c[1])], ...all.filter((c) => c[0] !== 'GET')] : all;
  const back = (rows) => { if (!merge) return rows; const g = rows[0] || []; let i = 0, k = 1; return all.map((c) => (c[0] === 'GET' ? g[i++] ?? null : rows[k++])); };
  let why = '';
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, Math.min(40 * i, 300)));
    const a = await ask(commands).catch((e) => ({ rows: null, error: e.message }));
    if (a.rows) return back(a.rows);
    why = a.error;
  }
  throw new Error(LIMIT.test(why) ? 'the database is over its monthly limit' : 'database not answering: ' + why.slice(0, 80));
}
// same shape as the kv() helpers: { result }
const kvRead = async (command) => ({ result: (await pipeRead([command]))[0] });
// Is the limit reached? A few small reads; stops at the first refusal. Only worth asking when today's numbers are empty.
async function overLimit() {
  for (let i = 0; i < 10; i++) { const a = await ask([['EXISTS', 'limit:check']]).catch(() => null); if (a && LIMIT.test(a.error)) return true; }
  return false;
}
module.exports = { pipeRead, kvRead, overLimit, readOnly };

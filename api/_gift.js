// Christmas gift links (2026-12-25): a reader makes a gift link (/g/<code>) with their first name and sends it to a
// friend. The friend's page shows a wrapped present to tap open ("<Name> sent you a gift"), which unwraps into the
// brief, the quiz and The Hour Word. The sender sees how many friends unwrapped their gift and joined, like presents
// under a tree, and gets one push when a new friend opens it.
// Routed through api/league.js (POST {op:'gift', a:...}) so it adds no Vercel function.
// Stored (all expire 180 days after the last write):
//   gift:<code>      hash { dev, name, t }       who made it (device id) and the first name they typed
//   gift:dev         hash device id -> code       one gift link per phone, reused when they make it again
//   gift:<code>:o    set of device ids that opened it (the sender's own device is never counted)
//   gift:<code>:j    set of device ids that went on to read a brief after opening it
//   gift:board       sorted set code -> friends who unwrapped it (the Top gifters board, 25 Dec); rebuilt from
//                    gift:dev if it is ever missing
// No phone numbers, emails or full names: a first name of letters only.
const crypto = require('crypto');
const { kv, sendToTokens } = require('./_push');
const { kvRead } = require('./_kvread');
const { CANON } = require('./_edition');

const TTL = String(180 * 86400);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-Z2-9]{6}$/;
const DEV_RE = /^[A-Za-z0-9-]{8,64}$/;
// kept off the public Top gifters board (owner, 2026-12-25: "hide my name in the leaderboard"): the owner's own gift link
const HIDDEN = new Set(['YEXTTC']);

function cleanFirst(raw) {
  const { BLOCK } = require('./league');
  const n = String(raw || '').replace(/\s+/g, ' ').trim().split(' ')[0].slice(0, 24);
  if (!n || !/^[\p{L}][\p{L}'.-]{0,23}$/u.test(n)) return '';
  if (BLOCK.test(n)) return '';
  return n.charAt(0).toUpperCase() + n.slice(1);
}
const newCode = () => Array.from(crypto.randomBytes(6), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
const val = (r) => (r && r.result) || null;
function flat(r) {
  const out = {}, a = val(r) || [];
  for (let i = 0; i + 1 < a.length; i += 2) out[a[i]] = a[i + 1];
  return out;
}

// Public facts for the gift page (api/share.js): the sender's first name and how many friends unwrapped it.
async function info(code) {
  if (!CODE_RE.test(String(code || ''))) return null;
  const [meta, opens] = await Promise.all([kv(['HGETALL', `gift:${code}`]), kv(['SCARD', `gift:${code}:o`])]);
  const m = flat(meta);
  if (!m.t) return null;
  return { code, name: m.name || '', opens: parseInt(val(opens), 10) || 0 };
}

async function stat(code, dev) {
  const [meta, o, j] = await Promise.all([kv(['HGETALL', `gift:${code}`]), kv(['SCARD', `gift:${code}:o`]), kv(['SCARD', `gift:${code}:j`])]);
  const m = flat(meta);
  if (!m.t || m.dev !== dev) return null;
  return { code, name: m.name || '', opens: parseInt(val(o), 10) || 0, joined: parseInt(val(j), 10) || 0, url: `https://www.thehourbrief.com/g/${code}` };
}

// One push to the sender when a new friend unwraps their gift, at most one every 30 minutes per gift.
async function tellSender(code, meta, opens) {
  if (!meta.dev) return;
  const ok = val(await kv(['SET', `gift:${code}:pushed`, '1', 'NX', 'EX', '1800']));
  if (!ok) return;
  const tok = val(await kv(['HGET', 'push:device-token', meta.dev]));
  if (!tok) return;
  const n = opens === 1 ? 'A friend unwrapped your gift' : `${opens} friends have unwrapped your gift`;
  const rank = HIDDEN.has(code) ? null : await placeOf(code);
  await sendToTokens([tok], {
    title: `🎁 ${n}`,
    body: rank && rank <= 10 ? `You're #${rank} on Top gifters. Send it to one more friend to climb.` : 'Your Hour Brief gift was opened. Send one to another friend?',
    url: `${CANON}/?gift=me&src=push-gift`,
    label: 'Your gift',
    kind: 'gift',
  }).catch((e) => console.warn('gift push failed:', e && e.message));
}

// A reader's place on the board (ties share it): 1 + how many have strictly more presents
async function placeOf(code) {
  const sc = val(await kv(['ZSCORE', 'gift:board', code]));
  if (sc == null) return null;
  const above = parseInt(val(await kv(['ZCOUNT', 'gift:board', `(${sc}`, '+inf'])), 10) || 0;
  return above + 1;
}
async function pushTo(dev, msg) {
  const tok = dev && val(await kv(['HGET', 'push:device-token', dev]));
  if (!tok) return;
  await sendToTokens([tok], { url: `${CANON}/?gift=me&src=push-gift`, label: 'Your gift', kind: 'gift', ...msg }).catch((e) => console.warn('gift push failed:', e && e.message));
}
// Leaderboard catch-up (owner, 2026-12-25): when a gift reaches n presents it passes whoever had n-1 (they were tied). Tell
// those in the top 10 they were passed and what wins it back; at most one such push per reader every 3 hours.
async function tellPassed(code, meta, opens) {
  if (opens < 2) return;
  const passed = (val(await kv(['ZRANGEBYSCORE', 'gift:board', String(opens - 1), String(opens - 1)])) || []).filter((c) => c !== code && !HIDDEN.has(c)).slice(0, 5);
  for (const c of passed) {
    const place = await placeOf(c);
    if (!place || place > 10) continue;
    if (!val(await kv(['SET', `gift:${c}:passedpush`, '1', 'NX', 'EX', '10800']))) continue;
    const dev = val(await kv(['HGET', `gift:${c}`, 'dev']));
    await pushTo(dev, {
      title: `🏆 ${meta.name || 'Someone'} just passed you on Top gifters`,
      body: `You're #${place} now. Two more friends unwrapping your gift win your place back (ties go to whoever got there first).`,
    });
  }
}
// A friend who unwrapped the gift went on to read the brief: one push per gift every 6 hours
async function tellJoined(code, meta) {
  if (!val(await kv(['SET', `gift:${code}:joinpush`, '1', 'NX', 'EX', '21600']))) return;
  const j = parseInt(val(await kv(['SCARD', `gift:${code}:j`])), 10) || 1;
  await pushTo(meta.dev, {
    title: j === 1 ? '📖 Your friend is reading The Hour Brief' : `📖 ${j} friends you gifted now read The Hour Brief`,
    body: 'Your gift worked. Send it to another friend to climb Top gifters.',
  });
}

async function handle(req, res, body, { limited }) {
  const bad = (msg, code = 400) => res.status(code).json({ error: msg });
  const a = String(body.a || '');
  const dev = String(body.dev || '');
  if (!DEV_RE.test(dev)) return bad('missing device');
  const code = String(body.code || '').toUpperCase();

  if (a === 'new') {
    const name = cleanFirst(body.name);
    if (!name) return bad('Type your first name (letters only).');
    const mine = val(await kv(['HGET', 'gift:dev', dev]));
    if (mine && CODE_RE.test(mine)) {
      await Promise.all([kv(['HSET', `gift:${mine}`, 'name', name]), kv(['EXPIRE', `gift:${mine}`, TTL])]);
      return res.status(200).json(await stat(mine, dev));
    }
    if (await limited(req, 'gift-new', 12)) return bad('Too many gift links from here today. Try tomorrow.', 429);
    for (let i = 0; i < 5; i++) {
      const c = newCode();
      const r = await kv(['HSETNX', `gift:${c}`, 't', String(Date.now())]);
      // the database refuses to save (its monthly limit, 28-31 Dec 2026): say so, trying again at once can't help
      if (r && r.error) return bad('We can\u2019t save new gift links right now. Please try again in a few hours.', 503);
      const took = val(r);
      if (took !== 1) continue;
      await Promise.all([
        kv(['HSET', `gift:${c}`, 'dev', dev, 'name', name]),
        kv(['EXPIRE', `gift:${c}`, TTL]),
        kv(['HSET', 'gift:dev', dev, c]),
      ]);
      return res.status(200).json(await stat(c, dev));
    }
    return bad('Could not make a link. Try again.', 500);
  }

  if (a === 'board') return res.status(200).json(await board(CODE_RE.test(code) ? code : '', dev));

  if (!CODE_RE.test(code)) return bad('bad code');

  if (a === 'mine') {   // the sender's own numbers, for the gift sheet
    const s = await stat(code, dev);
    return s ? res.status(200).json(s) : bad('not found', 404);
  }

  if (a === 'open' || a === 'join' || a === 'app') {
    if (await limited(req, 'gift-open', 200)) return res.status(200).json({ ok: true });
    const meta = flat(await kv(['HGETALL', `gift:${code}`]));
    if (!meta.t) return bad('not found', 404);
    if (meta.dev === dev) return res.status(200).json({ ok: true, own: true });
    const set = a === 'open' ? `gift:${code}:o` : a === 'app' ? `gift:${code}:a` : `gift:${code}:j`;   // :a = tapped "Get the app" (25 Dec)
    const added = val(await kv(['SADD', set, dev])) === 1;
    await kv(['EXPIRE', set, TTL]);
    if (a === 'open' && added) {
      const opens = parseInt(val(await kv(['SCARD', set])), 10) || 1;
      // nt = when the gift reached its current count: the contest tie-break (owner, 2026-12-26: tied on 6 Jan, whoever got there first wins)
      if (!HIDDEN.has(code)) await Promise.all([kv(['ZADD', 'gift:board', String(opens), code]), kv(['EXPIRE', 'gift:board', TTL]), kv(['HSET', `gift:${code}`, 'nt', String(Date.now())])]);
      await tellSender(code, meta, opens);
      if (!HIDDEN.has(code)) await tellPassed(code, meta, opens);
    }
    if (a === 'join' && added) await tellJoined(code, meta);
    return res.status(200).json({ ok: true, fresh: added });
  }

  return bad('unknown action');
}

// Top gifters (owner, 2026-12-25: "a leaderboard of how many christmas gifts they were able to get by sharing"): the 10
// gift links the most friends unwrapped (ties: first to reach the count), first names only, plus the asking reader's own place when their code is theirs.
async function rebuildBoard() {
  if (!val(await kv(['SET', 'gift:board:built', '1', 'NX', 'EX', '600']))) return;   // at most once every 10 minutes
  const map = flat(await kv(['HGETALL', 'gift:dev']));
  const codes = [...new Set(Object.values(map))].filter((c) => CODE_RE.test(c));
  const counts = await Promise.all(codes.map((c) => kv(['SCARD', `gift:${c}:o`]).then((r) => parseInt(val(r), 10) || 0)));
  const args = [];
  codes.forEach((c, i) => { if (counts[i] > 0 && !HIDDEN.has(c)) args.push(String(counts[i]), c); });
  if (args.length) await Promise.all([kv(['ZADD', 'gift:board', ...args]), kv(['EXPIRE', 'gift:board', TTL])]);
}
async function board(code, dev) {
  if (!(parseInt(val(await kv(['ZCARD', 'gift:board'])), 10) > 0)) await rebuildBoard();
  if (HIDDEN.size) await kv(['ZREM', 'gift:board', ...HIDDEN]);
  // Ties are broken by who reached the count first (owner, 2026-12-26, for the 6 Jan contest): 'nt' is stamped when a gift
  // reaches its current count; gifts whose count dates from before 26 Dec have no stamp and fall back to when the link was made.
  const [top, size] = await Promise.all([kv(['ZREVRANGE', 'gift:board', '0', '49', 'WITHSCORES']), kv(['ZCARD', 'gift:board'])]);
  const a = val(top) || [];
  let rows = [];
  for (let i = 0; i + 1 < a.length; i += 2) rows.push({ code: a[i], n: parseInt(a[i + 1], 10) || 0 });
  const metas = await Promise.all(rows.map((r) => kv(['HMGET', `gift:${r.code}`, 'name', 'nt', 't']).then((x) => val(x) || [])));
  rows.forEach((r, i) => { r.name = metas[i][0]; r.at = parseInt(metas[i][1] || metas[i][2], 10) || Infinity; });
  rows.sort((x, y) => y.n - x.n || x.at - y.at || (x.code < y.code ? -1 : 1));
  let me = null;
  if (code && !HIDDEN.has(code)) {
    const owner = val(await kv(['HGET', `gift:${code}`, 'dev']));
    if (owner === dev) {
      const k = rows.findIndex((r) => r.code === code);
      if (k >= 0) me = { rank: k + 1, n: rows[k].n };
      else {
        const [rank, sc] = await Promise.all([placeOf(code), kv(['ZSCORE', 'gift:board', code])]);
        me = { rank, n: parseInt(val(sc), 10) || 0 };
      }
    }
  }
  // one place each, ties broken by time; no codes or device ids leave the server
  const out = rows.slice(0, 10).map((r, i) => ({ place: i + 1, name: r.name || 'A reader', n: r.n, me: !!(me && r.code === code) }));
  return { top: out, gifters: parseInt(val(size), 10) || 0, me };
}

// Every gift link and how far it went, newest first (growth.html › Gifts, via /api/track?action=gifts with the stats key).
// Names and counts only: no device ids leave the server.
async function list() {
  const map = flat(await kvRead(['HGETALL', 'gift:dev']));
  const codes = [...new Set(Object.values(map))].filter((c) => CODE_RE.test(c));
  const rows = await Promise.all(codes.map(async (c) => {
    const [meta, o, j, ap] = await Promise.all([kvRead(['HGETALL', `gift:${c}`]), kvRead(['SCARD', `gift:${c}:o`]), kvRead(['SCARD', `gift:${c}:j`]), kvRead(['SCARD', `gift:${c}:a`])]);
    const m = flat(meta);
    return m.t ? { code: c, name: m.name || '', made: parseInt(m.t, 10) || 0, opens: parseInt(val(o), 10) || 0, apps: parseInt(val(ap), 10) || 0, joined: parseInt(val(j), 10) || 0 } : null;
  }));
  const gifts = rows.filter(Boolean).sort((a, b) => b.made - a.made);
  return { gifts, total: gifts.length, opens: gifts.reduce((n, g) => n + g.opens, 0), apps: gifts.reduce((n, g) => n + g.apps, 0), joined: gifts.reduce((n, g) => n + g.joined, 0) };
}

module.exports = { handle, info, cleanFirst, list };

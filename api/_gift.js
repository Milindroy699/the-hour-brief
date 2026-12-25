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
const { CANON } = require('./_edition');

const TTL = String(180 * 86400);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-Z2-9]{6}$/;
const DEV_RE = /^[A-Za-z0-9-]{8,64}$/;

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
  await sendToTokens([tok], {
    title: `🎁 ${n}`,
    body: 'Your Hour Brief gift was opened. Send one to another friend?',
    url: `${CANON}/?gift=me&src=push-gift`,
    label: 'Your gift',
    kind: 'gift',
  }).catch((e) => console.warn('gift push failed:', e && e.message));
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
      const took = val(await kv(['HSETNX', `gift:${c}`, 't', String(Date.now())]));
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
      await Promise.all([kv(['ZADD', 'gift:board', String(opens), code]), kv(['EXPIRE', 'gift:board', TTL])]);
      await tellSender(code, meta, opens);
    }
    return res.status(200).json({ ok: true, fresh: added });
  }

  return bad('unknown action');
}

// Top gifters (owner, 2026-12-25: "a leaderboard of how many christmas gifts they were able to get by sharing"): the 10
// gift links the most friends unwrapped, first names only, plus the asking reader's own place when their code is theirs.
async function rebuildBoard() {
  if (!val(await kv(['SET', 'gift:board:built', '1', 'NX', 'EX', '600']))) return;   // at most once every 10 minutes
  const map = flat(await kv(['HGETALL', 'gift:dev']));
  const codes = [...new Set(Object.values(map))].filter((c) => CODE_RE.test(c));
  const counts = await Promise.all(codes.map((c) => kv(['SCARD', `gift:${c}:o`]).then((r) => parseInt(val(r), 10) || 0)));
  const args = [];
  codes.forEach((c, i) => { if (counts[i] > 0) args.push(String(counts[i]), c); });
  if (args.length) await Promise.all([kv(['ZADD', 'gift:board', ...args]), kv(['EXPIRE', 'gift:board', TTL])]);
}
async function board(code, dev) {
  if (!(parseInt(val(await kv(['ZCARD', 'gift:board'])), 10) > 0)) await rebuildBoard();
  const [top, size] = await Promise.all([kv(['ZREVRANGE', 'gift:board', '0', '9', 'WITHSCORES']), kv(['ZCARD', 'gift:board'])]);
  const a = val(top) || [], rows = [];
  for (let i = 0; i + 1 < a.length; i += 2) rows.push({ code: a[i], n: parseInt(a[i + 1], 10) || 0 });
  const names = await Promise.all(rows.map((r) => kv(['HGET', `gift:${r.code}`, 'name']).then(val)));
  let me = null;
  if (code) {
    const owner = val(await kv(['HGET', `gift:${code}`, 'dev']));
    if (owner === dev) {
      const [rk, sc] = await Promise.all([kv(['ZREVRANK', 'gift:board', code]), kv(['ZSCORE', 'gift:board', code])]);
      const r = val(rk);
      me = { rank: r == null ? null : parseInt(r, 10) + 1, n: parseInt(val(sc), 10) || 0 };
    }
  }
  // ties share a place; no codes or device ids leave the server
  let place = 0, prev = -1;
  const out = rows.map((r, i) => { if (r.n !== prev) { place = i + 1; prev = r.n; } return { place, name: names[i] || 'A reader', n: r.n, me: !!(me && r.code === code) }; });
  if (me && me.rank) { const tie = out.find((r) => r.n === me.n); if (tie) me.rank = Math.min(me.rank, tie.place); }
  return { top: out, gifters: parseInt(val(size), 10) || 0, me };
}

// Every gift link and how far it went, newest first (growth.html › Gifts, via /api/track?action=gifts with the stats key).
// Names and counts only: no device ids leave the server.
async function list() {
  const map = flat(await kv(['HGETALL', 'gift:dev']));
  const codes = [...new Set(Object.values(map))].filter((c) => CODE_RE.test(c));
  const rows = await Promise.all(codes.map(async (c) => {
    const [meta, o, j, ap] = await Promise.all([kv(['HGETALL', `gift:${c}`]), kv(['SCARD', `gift:${c}:o`]), kv(['SCARD', `gift:${c}:j`]), kv(['SCARD', `gift:${c}:a`])]);
    const m = flat(meta);
    return m.t ? { code: c, name: m.name || '', made: parseInt(m.t, 10) || 0, opens: parseInt(val(o), 10) || 0, apps: parseInt(val(ap), 10) || 0, joined: parseInt(val(j), 10) || 0 } : null;
  }));
  const gifts = rows.filter(Boolean).sort((a, b) => b.made - a.made);
  return { gifts, total: gifts.length, opens: gifts.reduce((n, g) => n + g.opens, 0), apps: gifts.reduce((n, g) => n + g.apps, 0), joined: gifts.reduce((n, g) => n + g.joined, 0) };
}

module.exports = { handle, info, cleanFirst, list };

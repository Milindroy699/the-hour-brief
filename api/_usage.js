// Usage counts for the MCP connector and the Telegram reader bot (2026-12-17), read by growth.html via
// api/track.js action=usage. Per IST day: a hash of counters (use:<date>) and a HyperLogLog of hashed visitors
// (uu:mcp:<date>, uu:tg:<date>) so we get unique counts without keeping any IP or chat id. Never throws.
const crypto = require('crypto');
const day = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const TTL = String(400 * 86400);

async function count(kind, fields, who) {
  const URL = process.env.KV_REST_API_URL, TOKEN = process.env.KV_REST_API_TOKEN;
  if (!URL || !TOKEN || !fields.length) return;
  const d = day(), h = `use:${d}`;
  const cmds = fields.map((f) => ['HINCRBY', h, String(f).slice(0, 120), '1']);
  if (Math.random() < 0.05) cmds.push(['EXPIRE', h, TTL]);   // sampled: saves a command per call (KV free-plan cap)
  if (who) {
    const u = `uu:${kind}:${d}`;
    cmds.push(['PFADD', u, crypto.createHash('sha256').update(`thb-use:${d}:${who}`).digest('hex').slice(0, 24)]);
    if (Math.random() < 0.05) cmds.push(['EXPIRE', u, TTL]);
  }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 1500);
  try {
    await fetch(`${URL}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds), signal: ctl.signal });
  } catch (e) { /* counting must never break a reply */ } finally { clearTimeout(t); }
}

module.exports = { count, day };

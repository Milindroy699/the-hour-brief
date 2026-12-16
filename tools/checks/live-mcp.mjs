// Live check for the public MCP server (/mcp, api/_mcp.js). The server reads the edition pages, Voices and Learn
// by their current markup, so a layout change can quietly break it. This calls every tool the way an AI assistant
// would and fails if a parser comes back empty or a field goes missing.
//   node tools/checks/live-mcp.mjs                 (live, default https://www.thehourbrief.com)
//   SITE_URL=http://127.0.0.1:3000 node tools/checks/live-mcp.mjs
//   node tools/checks/live-mcp.mjs --local         (runs api/_mcp.js in-process: use before pushing template changes)
const SITE = process.env.SITE_URL || 'https://www.thehourbrief.com';
const LOCAL = process.argv.includes('--local');
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

let rpcLocal = null;
if (LOCAL) {
  const { createRequire } = await import('node:module');
  const mcp = createRequire(import.meta.url)('../../api/_mcp.js');
  rpcLocal = (body) => new Promise((resolve) => mcp({ method: 'POST', body }, {
    setHeader() {}, status() { return this; }, end() { resolve(null); }, json(o) { resolve(o); }, send(t) { resolve(JSON.parse(t)); },
  }));
}
let n = 0;
async function rpc(method, params) {
  const body = { jsonrpc: '2.0', id: ++n, method, params };
  if (rpcLocal) return rpcLocal(body);
  const r = await fetch(SITE + '/mcp', { method: 'POST', headers: { 'x-thb-check': '1', 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method}: HTTP ${r.status}`);
  return r.json();
}
async function tool(name, args = {}) {
  const r = await rpc('tools/call', { name, arguments: args });
  if (!r.result || r.result.isError) { fails.push(`${name}: ${r.error ? r.error.message : r.result.content[0].text}`); return null; }
  return r.result.structuredContent;
}

try {
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'thb-live-check', version: '1' } });
  check(init.result && init.result.serverInfo, 'initialize: no serverInfo');
  const list = await rpc('tools/list', {});
  check(list.result && list.result.tools.length >= 10, 'tools/list: fewer than 10 tools');

  const today = await tool('get_today_brief');
  if (today) {
    check(/^\d{4}-\d{2}-\d{2}$/.test(today.date), 'today: no date');
    check(today.edition > 0, 'today: no edition number');
    check(Object.keys(today.section_takeaways).length === 3, `today: ${Object.keys(today.section_takeaways).length}/3 section takeaways`);
    check(today.stories.length >= 9, `today: only ${today.stories.length} stories parsed`);
    for (const sec of ['AI & Tech', 'Product & Business', 'Stock Market']) check(today.stories.some((s) => s.section === sec), `today: no ${sec} stories`);
    const bad = today.stories.filter((s) => !s.headline || !s.summary || !s.takeaway || !s.source || !/^https?:/.test(s.source.url));
    check(!bad.length, `today: stories missing headline/summary/takeaway/source: ${bad.map((s) => s.id).join(', ')}`);
    const one = await tool('get_story', { date: today.date, id: 'mkt-1' });
    check(one && one.headline, 'get_story mkt-1: empty');
    const quiz = await tool('get_daily_quiz', { date: today.date });
    check(quiz && quiz.questions.length >= 3 && quiz.questions.every((q) => q.q && Array.isArray(q.options)), 'quiz: fewer than 3 well-formed questions');
  }
  const eds = await tool('list_editions', { limit: 3 });
  check(eds && eds.editions.length === 3 && eds.editions[0].headlines['AI & Tech'], 'list_editions: empty or no headlines');
  const s = await tool('search_editions', { query: 'Nifty' });
  check(s && s.editions.length > 0, 'search_editions "Nifty": no results');
  const v = await tool('list_voices', { limit: 1 });
  if (v && v.voices[0]) { const one = await tool('get_voice', { id: v.voices[0].id }); check(one && one.body && one.body.length > 200, 'get_voice: body too short'); } else check(false, 'list_voices: empty');
  const l = await tool('list_learn_articles', { limit: 1 });
  if (l && l.articles[0]) { const a = await tool('get_learn_article', { slug: l.articles[0].slug }); check(a && a.title && a.text.length > 1000, 'get_learn_article: title missing or text under 1000 chars'); } else check(false, 'list_learn_articles: empty');
} catch (e) {
  fails.push(String(e.message || e));
}

if (fails.length) { console.error('FAIL: MCP server (' + (LOCAL ? 'local' : SITE) + ')\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS: MCP server, every tool returned well-formed data (' + (LOCAL ? 'local' : SITE) + ')');

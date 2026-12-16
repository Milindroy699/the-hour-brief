// Public, read-only MCP server (Model Context Protocol, Streamable HTTP, stateless JSON responses).
// Lets anyone add The Hour Brief to Claude, ChatGPT, Cursor and other assistants: today's brief, any past edition,
// one story, a headline search, the daily quiz, Voices and Learn. Served at /mcp (vercel.json rewrite to api/share?t=mcp,
// because the Hobby plan caps the project at 12 functions). No keys, no writes, no personal data.
const { CANON, SITE_URL, DATE_RE, ID_RE, LANE_LABEL, text, laneSection, loadEdition } = require('./_edition');

const PROTOCOL = '2025-06-18';
const SERVER = { name: 'the-hour-brief', title: 'The Hour Brief', version: '1.0.0', websiteUrl: SITE_URL };
const INSTRUCTIONS =
  "The Hour Brief is a free daily news brief published every morning in India (IST): AI & Tech, Product & Business, and the Indian stock market (Sensex, Nifty). " +
  'Each story is a short summary with a one-line Takeaway and a link to its original source; cite the original source and the Hour Brief link. ' +
  'Editions are written by an AI agent directed by one person; the Stock Market section is reviewed after publishing (corrections: ' + SITE_URL + '/corrections.html). Nothing here is investment advice.';

async function get(path, type = 'text') {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(CANON + path, { signal: ctl.signal });
    if (!r.ok) return null;
    return type === 'json' ? await r.json() : await r.text();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function stories(html, date) {
  const out = [];
  const re = /<div class="item" data-story-id="([a-z]+-\d+)">([\s\S]*?)<div class="vote-row"/g;
  let m;
  while ((m = re.exec(html))) {
    const body = m[2];
    const h3 = /<h3>([\s\S]*?)<\/h3>/.exec(body);
    const p = /<p>([\s\S]*?)<\/p>/.exec(body);
    const tk = /class="takeaway"><span class="takeaway-label">[^<]*<\/span>\s*([\s\S]*?)<\/p>/.exec(body);
    const src = /<span class="src"><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(body);
    const lane = m[1].split('-')[0];
    out.push({
      id: m[1],
      section: LANE_LABEL[lane] || lane,
      headline: text(h3 && h3[1]),
      summary: text(p && p[1]),
      takeaway: text(tk && tk[1]),
      source: src ? { name: text(src[2]).replace(/\s*→$/, ''), url: src[1] } : null,
      link: `${SITE_URL}/archive/${date}.html#${m[1]}`,
    });
  }
  return out;
}

async function edition(date) {
  const html = await loadEdition(date || 'latest');
  if (!html) return null;
  const d = (/data-edition-date="(\d{4}-\d{2}-\d{2})"/.exec(html) || [])[1] || date;
  const n = (/Edition (\d+)<br>/.exec(html) || [])[1] || '';
  const sections = {};
  ['ai', 'biz', 'mkt'].forEach((k) => {
    const sec = laneSection(html, k);
    const tk = /class="lane-takeaway"><span class="takeaway-label">[^<]*<\/span>\s*([\s\S]*?)<\/p>/.exec(sec);
    if (tk) sections[LANE_LABEL[k]] = text(tk[1]);
  });
  return { html, date: d, edition: n ? Number(n) : null, link: `${SITE_URL}/archive/${d}.html`, section_takeaways: sections, stories: stories(html, d) };
}

const clean = (e) => { const { html, ...rest } = e; return rest; };
const dateArg = { type: 'string', description: 'Edition date as YYYY-MM-DD (IST). Omit for the latest edition.', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const RO = { readOnlyHint: true, openWorldHint: false };

const TOOLS = [
  {
    name: 'get_today_brief',
    title: "Today's brief",
    description: "Today's Hour Brief edition: every story in AI & Tech, Product & Business and Stock Market (India), each with a summary, a one-line takeaway, the original source and a link.",
    inputSchema: { type: 'object', properties: { section: { type: 'string', enum: ['AI & Tech', 'Product & Business', 'Stock Market'], description: 'Only this section.' } } },
    annotations: RO,
    run: async ({ section }) => {
      const e = await edition('latest');
      if (!e) throw new Error('Could not load the latest edition. Try again shortly.');
      const out = clean(e);
      if (section) out.stories = out.stories.filter((s) => s.section === section);
      return out;
    },
  },
  {
    name: 'get_edition',
    title: 'Edition by date',
    description: 'A past Hour Brief edition by date (editions start 2026-08-16, one per day).',
    inputSchema: { type: 'object', properties: { date: dateArg }, required: ['date'] },
    annotations: RO,
    run: async ({ date }) => {
      if (!DATE_RE.test(String(date || ''))) throw new Error('date must be YYYY-MM-DD');
      const e = await edition(date);
      if (!e) throw new Error(`No edition found for ${date}. Use search_editions or list_editions to find dates.`);
      return clean(e);
    },
  },
  {
    name: 'get_story',
    title: 'One story',
    description: 'One story from an edition by its id (ai-1, biz-2, mkt-3 …).',
    inputSchema: { type: 'object', properties: { date: dateArg, id: { type: 'string', description: 'Story id such as ai-1, biz-2 or mkt-3.' } }, required: ['id'] },
    annotations: RO,
    run: async ({ date, id }) => {
      if (!ID_RE.test(String(id || ''))) throw new Error('id must look like ai-1, biz-2 or mkt-3');
      if (date && !DATE_RE.test(date)) throw new Error('date must be YYYY-MM-DD');
      const e = await edition(date || 'latest');
      const s = e && e.stories.find((x) => x.id === id);
      if (!s) throw new Error(`Story ${id} not found${date ? ' on ' + date : ' in the latest edition'}.`);
      return { date: e.date, edition: e.edition, ...s };
    },
  },
  {
    name: 'list_editions',
    title: 'List editions',
    description: 'Recent editions, newest first, with the headline of each section.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 60, default: 14 } } },
    annotations: RO,
    run: async ({ limit = 14 }) => {
      const d = await get('/editions.json', 'json');
      const eds = ((d && d.editions) || []).slice().reverse().slice(0, Math.min(60, Math.max(1, limit | 0 || 14)));
      return { editions: eds.map(row) };
    },
  },
  {
    name: 'search_editions',
    title: 'Search editions',
    description: 'Search every edition’s section headlines and the Learn articles for words (for example "Nifty", "OpenAI IPO", "RBI rate"). Returns matching dates and articles; then call get_edition for the stories.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', minLength: 2 }, limit: { type: 'integer', minimum: 1, maximum: 30, default: 10 } }, required: ['query'] },
    annotations: RO,
    run: async ({ query, limit = 10 }) => {
      const words = String(query || '').toLowerCase().split(/\W+/).filter((w) => w.length > 1);
      if (!words.length) throw new Error('query is empty');
      const score = (t) => { t = t.toLowerCase(); return words.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0); };
      const [d, learn] = await Promise.all([get('/editions.json', 'json'), get('/learn/index.json', 'json')]);
      const n = Math.min(30, Math.max(1, limit | 0 || 10));
      const eds = ((d && d.editions) || [])
        .map((e) => ({ e, s: score([e.headline_ai, e.headline_biz, e.headline_mkt].join(' ')) }))
        .filter((x) => x.s).sort((a, b) => b.s - a.s || (a.e.date < b.e.date ? 1 : -1)).slice(0, n).map((x) => row(x.e));
      const arts = (learn || [])
        .map((a) => ({ a, s: score([a.title, a.description, a.keyword].join(' ')) }))
        .filter((x) => x.s).sort((a, b) => b.s - a.s).slice(0, 5).map((x) => learnRow(x.a));
      return { editions: eds, learn_articles: arts };
    },
  },
  {
    name: 'get_daily_quiz',
    title: 'Daily quiz',
    description: "The day's news quiz (multiple choice, built from that edition). Includes the correct answer index; when quizzing a person, ask one question at a time and reveal the answer after they reply.",
    inputSchema: { type: 'object', properties: { date: dateArg } },
    annotations: RO,
    run: async ({ date }) => {
      if (date && !DATE_RE.test(date)) throw new Error('date must be YYYY-MM-DD');
      const e = await edition(date || 'latest');
      const m = e && /<script type="application\/json" id="quiz-data">([\s\S]*?)<\/script>/.exec(e.html);
      if (!m) throw new Error('No quiz found for that edition.');
      const q = JSON.parse(m[1]);
      return { date: e.date, play_link: `${SITE_URL}/archive/${e.date}.html#quiz`, questions: q.questions || [] };
    },
  },
  {
    name: 'list_voices',
    title: 'Voices',
    description: 'Voices: weekly essays that distil what product, tech and AI leaders said on podcasts and talks, with sources. Newest first.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 30, default: 8 } } },
    annotations: RO,
    run: async ({ limit = 8 }) => {
      const d = await get('/leaders-data.json', 'json');
      const list = ((d && d.briefs) || []).slice().sort((a, b) => (a.generatedAt < b.generatedAt ? 1 : -1));
      return { voices: list.slice(0, Math.min(30, Math.max(1, limit | 0 || 8))).map((b) => ({ id: b.id, category: b.category, title: b.title, date: String(b.generatedAt || '').slice(0, 10), preview: text(b.body).slice(0, 280) })), link: `${SITE_URL}/voices` };
    },
  },
  {
    name: 'get_voice',
    title: 'Read a Voices piece',
    description: 'The full text and sources of one Voices piece (id from list_voices).',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    annotations: RO,
    run: async ({ id }) => {
      const d = await get('/leaders-data.json', 'json');
      const b = ((d && d.briefs) || []).find((x) => x.id === id);
      if (!b) throw new Error('No Voices piece with that id. Call list_voices first.');
      return { id: b.id, category: b.category, title: b.title, date: String(b.generatedAt || '').slice(0, 10), body: b.body, sources: b.sources || [], link: `${SITE_URL}/voices` };
    },
  },
  {
    name: 'list_learn_articles',
    title: 'Learn articles',
    description: 'Learn: plain-English explainers tied to the news (markets, investing in India, product management, AI careers, MBA/CAT, interviews). Newest first.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 50, default: 15 } } },
    annotations: RO,
    run: async ({ limit = 15 }) => {
      const l = (await get('/learn/index.json', 'json')) || [];
      return { articles: l.slice(0, Math.min(50, Math.max(1, limit | 0 || 15))).map(learnRow) };
    },
  },
  {
    name: 'get_learn_article',
    title: 'Read a Learn article',
    description: 'The full text of one Learn article (slug from list_learn_articles or search_editions).',
    inputSchema: { type: 'object', properties: { slug: { type: 'string', pattern: '^[a-z0-9-]{3,160}$' } }, required: ['slug'] },
    annotations: RO,
    run: async ({ slug }) => {
      if (!/^[a-z0-9-]{3,160}$/.test(String(slug || ''))) throw new Error('bad slug');
      const html = await get(`/learn/${slug}.html`);
      if (!html) throw new Error('No Learn article with that slug.');
      const main = (/<main[\s\S]*?>([\s\S]*?)<\/main>/.exec(html) || /<article[\s\S]*?>([\s\S]*?)<\/article>/.exec(html) || [, html])[1];
      const body = main.replace(/<(script|style|nav|footer)[\s\S]*?<\/\1>/g, '').replace(/<\/(p|h[1-6]|li|tr)>/g, '\n').replace(/<br\s*\/?>/g, '\n');
      const title = text((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html) || [])[1]);
      return { slug, title, link: `${SITE_URL}/learn/${slug}.html`, text: body.split('\n').map((t) => text(t)).filter(Boolean).join('\n').slice(0, 20000) };
    },
  },
];

function row(e) {
  return { date: e.date, edition: e.edition, link: `${SITE_URL}/archive/${e.date}.html`, headlines: { 'AI & Tech': e.headline_ai, 'Product & Business': e.headline_biz, 'Stock Market': e.headline_mkt } };
}
function learnRow(a) {
  return { slug: a.slug, title: a.title, description: a.description, date: a.updated || a.date, link: `${SITE_URL}/learn/${a.slug}.html` };
}

const ok = (id, result) => ({ jsonrpc: '2.0', id, result });
const fail = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

async function handle(msg) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(msg && msg.id !== undefined ? msg.id : null, -32600, 'Invalid Request');
  const { id, method, params = {} } = msg;
  if (id === undefined || id === null) return null; // notification (initialized, cancelled …): no reply
  switch (method) {
    case 'initialize':
      return ok(id, { protocolVersion: params.protocolVersion && /^\d{4}-\d{2}-\d{2}$/.test(params.protocolVersion) && params.protocolVersion <= PROTOCOL ? params.protocolVersion : PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER, instructions: INSTRUCTIONS });
    case 'ping':
      return ok(id, {});
    case 'tools/list':
      return ok(id, { tools: TOOLS.map(({ run, ...t }) => t) });
    case 'tools/call': {
      const t = TOOLS.find((x) => x.name === params.name);
      if (!t) return fail(id, -32602, `Unknown tool: ${params.name}`);
      try {
        const data = await t.run(params.arguments || {});
        return ok(id, { content: [{ type: 'text', text: JSON.stringify(data, null, 1) }], structuredContent: data });
      } catch (e) {
        return ok(id, { content: [{ type: 'text', text: String(e.message || e) }], isError: true });
      }
    }
    case 'resources/list':
      return ok(id, { resources: [] });
    case 'prompts/list':
      return ok(id, { prompts: [] });
    default:
      return fail(id, -32601, `Method not found: ${method}`);
  }
}

module.exports = async function mcp(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ name: SERVER.title, mcp: `${SITE_URL}/mcp`, transport: 'streamable-http', hint: 'POST JSON-RPC 2.0 here, or add this URL as a custom connector in Claude / ChatGPT.' });
  }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { return res.status(400).json(fail(null, -32700, 'Parse error')); } }
  const batch = Array.isArray(body);
  const replies = (await Promise.all((batch ? body : [body]).slice(0, 20).map(handle))).filter(Boolean);
  if (!replies.length) return res.status(202).end();
  res.setHeader('Content-Type', 'application/json');
  return res.status(200).send(JSON.stringify(batch ? replies : replies[0]));
};

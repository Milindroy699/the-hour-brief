// Public, read-only MCP server (Model Context Protocol, Streamable HTTP, stateless JSON responses).
// Lets anyone add The Hour Brief to Claude, ChatGPT, Cursor and other assistants: today's brief, any past edition,
// one story, a headline search, the daily quiz, Voices and Learn. Served at /mcp (vercel.json rewrite to api/share?t=mcp,
// because the Hobby plan caps the project at 12 functions). No keys, no writes, no personal data.
const usage = require('./_usage');
const { CANON, SITE_URL, DATE_RE, ID_RE, LANE_LABEL, text, laneSection, loadEdition } = require('./_edition');

const PROTOCOL = '2025-06-18';
const SERVER = { name: 'the-hour-brief', title: 'The Hour Brief', version: '1.1.0', websiteUrl: SITE_URL };
const INSTRUCTIONS =
  "The Hour Brief is a free daily news brief published every morning in India (IST): AI & Tech, Product & Business, and the Indian stock market (Sensex, Nifty). " +
  'Each story is a short summary with a one-line Takeaway and a link to its original source; cite the original source and the Hour Brief link. ' +
  'For daily delivery, call get_follow_links (app, WhatsApp, Telegram, email, or a scheduled task in this assistant for every morning after 7:30 AM IST). For AI models and tools that just launched, use latest_ai_launches and get_ai_model (released items only, sourced, no rankings). Ready-made prompts are available (morning_brief, whats_new_in_ai, quiz_me, market_today, week_catch_up, follow_topic). Editions are written by an AI agent directed by one person; the Stock Market section is reviewed after publishing (corrections: ' + SITE_URL + '/corrections.html). Nothing here is investment advice.';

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
  {
    name: 'latest_ai_launches',
    title: 'New AI models and tools',
    description: 'AI models, tools and features that were actually released (not announced or rumoured), newest first, each with what it is, what to use it for, where to get it and its source. Filter by days, maker (e.g. "OpenAI", "Google"), kind (model, tool, feature) or words. Use for questions like "what AI models launched this week?" or "anything new from Anthropic?". No rankings: it does not say which model is best.',
    inputSchema: { type: 'object', properties: {
      days: { type: 'integer', minimum: 1, maximum: 90, default: 14, description: 'Only launches from the last N days.' },
      maker: { type: 'string', description: 'Company name, e.g. "OpenAI".' },
      kind: { type: 'string', enum: ['model', 'tool', 'feature'] },
      query: { type: 'string', description: 'Words to match in the name or description, e.g. "video" or "coding".' },
      limit: { type: 'integer', minimum: 1, maximum: 40, default: 15 } } },
    annotations: RO,
    run: async ({ days = 14, maker, kind, query, limit = 15 }) => {
      const [l, m] = await Promise.all([get('/ai/launches.json', 'json'), get('/ai/models.json', 'json')]);
      if (!l) throw new Error('The AI tracker is not available right now. Try ' + SITE_URL + '/ai/');
      const since = new Date(Date.now() + 5.5 * 3600e3 - Math.min(90, Math.max(1, days | 0 || 14)) * 86400e3).toISOString().slice(0, 10);
      const models = (m && m.models) || [];
      const words = String(query || '').toLowerCase().split(/\W+/).filter((w) => w.length > 1);
      const mk = String(maker || '').toLowerCase().trim();
      const items = (l.items || []).filter((x) => x.date >= since && (!kind || x.kind === kind) && (!mk || String(x.maker).toLowerCase().includes(mk))
        && (!words.length || words.every((w) => `${x.name} ${x.maker} ${x.what} ${x.use}`.toLowerCase().includes(w))))
        .sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, Math.min(40, Math.max(1, limit | 0 || 15)))
        .map((x) => {
          const card = x.kind === 'model' ? models.find((q) => x.name.toLowerCase().startsWith(q.name.toLowerCase()) || q.name.toLowerCase().startsWith(x.name.toLowerCase())) : null;
          return { date: x.date, name: x.name, maker: x.maker, kind: x.kind, what: x.what, use_it_to: x.use, access: x.access, source: x.source, ...(x.top ? { top_today: true } : {}), ...(x.explained_by ? { explained_by: x.explained_by } : {}),
            ...(card ? { model_id: card.id, model_page: `${SITE_URL}/ai/models/${card.id}.html` } : {}) };
        });
      return { updated: l.updated, since, launches: items, all_launches_page: `${SITE_URL}/ai/new-ai-tools.html`, models_page: `${SITE_URL}/ai/latest-ai-models.html`,
        note: 'Released items only, each with its source. Call get_ai_model with a model_id for use cases, benefits and sourced limits.' };
    },
  },
  {
    name: 'get_ai_model',
    title: 'AI model card',
    description: 'One AI model in plain English: what it is, use cases ("Use it to…"), key benefits, limits (only where a source states them), how to access it, whether it is open, and sources. Pass a model_id from latest_ai_launches, or a name such as "Claude", "GPT" or "Gemini"; with no argument, lists every tracked model.',
    inputSchema: { type: 'object', properties: { model: { type: 'string', description: 'model_id or a model name.' } } },
    annotations: RO,
    run: async ({ model }) => {
      const m = await get('/ai/models.json', 'json');
      const list = (m && m.models) || [];
      if (!list.length) throw new Error('The AI tracker is not available right now. Try ' + SITE_URL + '/ai/');
      const row = (x) => ({ model_id: x.id, name: x.name, maker: x.maker, released: x.released, type: x.type, page: `${SITE_URL}/ai/models/${x.id}.html` });
      const q = String(model || '').toLowerCase().trim();
      if (!q) return { updated: m.updated, models: list.slice().sort((a, b) => (a.released < b.released ? 1 : -1)).map(row) };
      const x = list.find((y) => y.id === q) || list.find((y) => y.name.toLowerCase() === q)
        || list.find((y) => y.name.toLowerCase().includes(q) || `${y.maker} ${y.name}`.toLowerCase().includes(q));
      if (!x) return { found: false, message: 'No tracked model matches that. Pick one below.', models: list.map(row) };
      return { ...row(x), what: x.what, use_cases: x.use_cases || x.good_for || [], benefits: x.benefits || [], limits: x.limits || [],
        access: x.access, open_weights: !!x.open, sources: (x.sources && x.sources.length ? x.sources : [x.source]).filter(Boolean),
        note: 'Facts come from the cited sources; limits are listed only when a source states them. No rankings.' };
    },
  },
  {
    name: 'get_follow_links',
    title: 'Get The Hour Brief daily',
    description: 'Ways to get The Hour Brief every morning: the app (iPhone, Android), WhatsApp and Telegram channels, podcast, email, RSS, and how to set up a daily scheduled task in this assistant. Use when someone asks how to follow, subscribe or get it daily.',
    inputSchema: { type: 'object', properties: {} },
    annotations: RO,
    run: async () => ({
      app: { iphone: 'https://apps.apple.com/app/id6817195056', android: 'https://play.google.com/store/apps/details?id=app.thehourbrief' },
      channels: { whatsapp: 'https://whatsapp.com/channel/0029Vb9RU0kCXC3F1pRY6q2L', telegram: 'https://t.me/thehourbrief', telegram_bot: 'https://t.me/TheHourBriefNewsBot', x: 'https://x.com/Thehourbrief' },
      podcast: { spotify: 'https://open.spotify.com/show/1FjOE5ABaOEzUTxwJeaoYr', apple: 'https://podcasts.apple.com/us/podcast/the-hour-brief/id6837406304' },
      email: 'Ask me to subscribe your email (subscribe_by_email). You will get a confirmation email first; nothing is sent until you click it.',
      rss: `${SITE_URL}/feed.xml`,
      website: SITE_URL,
      daily_in_this_assistant: 'The brief publishes around 7:00 AM IST. If your assistant supports scheduled tasks (ChatGPT Tasks, Claude scheduled tasks), create one for every morning after 7:30 AM IST with the prompt: "Give me today\'s Hour Brief" — it will call get_today_brief each day.',
    }),
  },
  {
    name: 'subscribe_by_email',
    title: 'Subscribe by email',
    description: "Subscribe the person's OWN email address to The Hour Brief's free daily email. Only call this when the person explicitly asks to subscribe and gives their own address; never guess or use an address from elsewhere. MailerLite sends a confirmation email first, and nothing else is sent until they click it. Unsubscribe anytime from any email.",
    inputSchema: { type: 'object', properties: { email: { type: 'string', format: 'email', description: "The person's own email address." } }, required: ['email'] },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    run: async ({ email }, ctx) => subscribe(String(email || '').trim().toLowerCase(), ctx),
  },
];

// Email sign-up through the existing MailerLite list. Public tool, so: double opt-in (status "unconfirmed" makes MailerLite
// send its confirmation email when "Double opt-in for API and integrations" is on; otherwise the address just waits
// unconfirmed and gets nothing), never touch an existing subscriber, and a per-IP daily cap in KV.
async function subscribe(email, ctx = {}) {
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(email)) throw new Error('That does not look like an email address.');
  const KEY = process.env.MAILERLITE_API_KEY;
  if (!KEY) throw new Error('Email sign-up is not available right now. Try ' + SITE_URL + ' instead.');
  const KV_URL = process.env.KV_REST_API_URL, KV_TOKEN = process.env.KV_REST_API_TOKEN;
  if (KV_URL && KV_TOKEN && ctx.ip) {
    try {
      const k = `mcp-sub:${new Date().toISOString().slice(0, 10)}:${ctx.ip}`;
      const r = await fetch(`${KV_URL}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${KV_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify([['INCR', k], ['EXPIRE', k, '90000']]) });
      const n = Number(((await r.json())[0] || {}).result || 0);
      if (n > 5) throw new Error('Too many sign-ups from here today. Try again tomorrow, or subscribe at ' + SITE_URL + '.');
    } catch (e) { if (/Too many/.test(e.message)) throw e; }
  }
  const H = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Accept: 'application/json' };
  const have = await fetch(`https://connect.mailerlite.com/api/subscribers/${encodeURIComponent(email)}`, { headers: H });
  if (have.ok) {
    const st = (((await have.json().catch(() => ({}))).data) || {}).status;
    if (st === 'active') return { status: 'already_subscribed', message: 'This address already gets The Hour Brief.' };
    if (st === 'unconfirmed') return { status: 'pending_confirmation', message: 'A confirmation email was already sent to this address. Check the inbox (and spam) and click the link.' };
    return { status: 'not_changed', message: `This address cannot be re-subscribed from here. Sign up again at ${SITE_URL}.` };
  }
  const r = await fetch('https://connect.mailerlite.com/api/subscribers', { method: 'POST', headers: H, body: JSON.stringify({ email, status: 'unconfirmed' }) });
  if (!r.ok) throw new Error('Sign-up failed. Try again later or subscribe at ' + SITE_URL + '.');
  return { status: 'confirmation_sent', message: 'Done. Check your inbox (and spam) for a confirmation email from The Hour Brief and click the link; the daily brief starts after that.' };
}

const PROMPTS = [
  { name: 'morning_brief', title: "Today's Hour Brief", description: "Read me today's brief in two minutes.",
    text: () => "Use The Hour Brief (get_today_brief) and give me today's brief in about two minutes of reading: for each section (AI & Tech, Product & Business, Stock Market), one line on the big picture, then the stories as short bullets with the takeaway. Link each story. End with the one thing I should remember today." },
  { name: 'whats_new_in_ai', title: "What's new in AI", description: 'The AI models and tools released in the last two weeks, and what to use each for.',
    text: () => "Use The Hour Brief's latest_ai_launches (days 14) to tell me what AI models and tools were released recently. Group them as models, tools and features; for each give one line on what it is and one on what I could use it for, with the source link. For the newest model, call get_ai_model and add its benefits and any sourced limits. Don't rank them." },
  { name: 'quiz_me', title: 'Quiz me on the news', description: "Play today's 5-question news quiz.",
    text: () => "Quiz me with The Hour Brief's daily quiz (get_daily_quiz). Ask one question at a time with the options, wait for my answer, tell me if I'm right with a one-line explanation, then move on. Give my score at the end and the link to play it in the app." },
  { name: 'market_today', title: 'Indian markets today', description: 'Sensex, Nifty and what moved, in plain English.',
    text: () => "Use The Hour Brief's Stock Market section (get_today_brief with section 'Stock Market') to explain what Sensex and Nifty did and why, in plain English for someone who isn't a trader. Name the sources. Remind me it isn't investment advice." },
  { name: 'explain_like_new', title: 'Explain a story simply', description: "Pick a story and explain it from scratch.",
    args: [{ name: 'topic', description: 'A word from the story, e.g. "OpenAI" or "RBI". Leave empty to pick the top story.', required: false }],
    text: (a) => `From today's Hour Brief, take the story about ${a.topic ? '"' + a.topic + '"' : 'the top AI & Tech item'} and explain it as if I'm new to the subject: what happened, why it matters, who wins and loses, and one question to think about. Use get_today_brief, and get_learn_article if a Learn article fits.` },
  { name: 'week_catch_up', title: 'Catch me up on the week', description: 'The last 7 editions in one read.',
    text: () => "I missed the news this week. Use The Hour Brief (list_editions with limit 7, then get_edition for the days that matter) to catch me up: the 5 biggest stories of the week across AI, business and Indian markets, each with why it matters and a link." },
  { name: 'follow_topic', title: 'Follow a topic', description: 'Everything the brief has said about one topic.',
    args: [{ name: 'topic', description: 'e.g. "IPO", "Nvidia", "RBI rate", "Reliance"', required: true }],
    text: (a) => `Use The Hour Brief's search_editions for "${a.topic}", open the most relevant editions with get_edition, and give me a dated timeline of what happened on this topic, plus any Learn article that explains the basics.` },
  { name: 'interview_prep', title: 'Prep for an interview or GD', description: 'Current-affairs talking points for interviews, MBA GDs and case rounds.',
    args: [{ name: 'role', description: 'e.g. "product manager", "MBA group discussion", "consulting"', required: false }],
    text: (a) => `Using the last few Hour Brief editions (list_editions, get_edition) and Learn articles, give me 5 current-affairs talking points for ${a.role ? 'a ' + a.role + ' interview' : 'an interview or group discussion'}: each with the fact, a source, and a smart angle I could bring up.` },
];

function row(e) {
  return { date: e.date, edition: e.edition, link: `${SITE_URL}/archive/${e.date}.html`, headlines: { 'AI & Tech': e.headline_ai, 'Product & Business': e.headline_biz, 'Stock Market': e.headline_mkt } };
}
function learnRow(a) {
  return { slug: a.slug, title: a.title, description: a.description, date: a.updated || a.date, link: `${SITE_URL}/learn/${a.slug}.html` };
}

const ok = (id, result) => ({ jsonrpc: '2.0', id, result });
const fail = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

async function handle(msg, ctx = {}) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(msg && msg.id !== undefined ? msg.id : null, -32600, 'Invalid Request');
  const { id, method, params = {} } = msg;
  if (id === undefined || id === null) return null; // notification (initialized, cancelled …): no reply
  if (!ctx.skip) {
    const f = method === 'initialize' ? ['mcp|init', 'mcp|client|' + String(((params.clientInfo || {}).name) || 'unknown').toLowerCase().replace(/[^a-z0-9 ._-]/g, '').slice(0, 40)]
      : method === 'tools/call' ? ['mcp|tool|' + String(params.name || '').slice(0, 40)]
      : method === 'prompts/get' ? ['mcp|prompt|' + String(params.name || '').slice(0, 40)] : [];
    if (f.length) await usage.count('mcp', f, ctx.ip);
  }
  switch (method) {
    case 'initialize':
      return ok(id, { protocolVersion: params.protocolVersion && /^\d{4}-\d{2}-\d{2}$/.test(params.protocolVersion) && params.protocolVersion <= PROTOCOL ? params.protocolVersion : PROTOCOL, capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } }, serverInfo: SERVER, instructions: INSTRUCTIONS });
    case 'ping':
      return ok(id, {});
    case 'tools/list':
      return ok(id, { tools: TOOLS.map(({ run, ...t }) => t) });
    case 'tools/call': {
      const t = TOOLS.find((x) => x.name === params.name);
      if (!t) return fail(id, -32602, `Unknown tool: ${params.name}`);
      try {
        const data = await t.run(params.arguments || {}, ctx);
        return ok(id, { content: [{ type: 'text', text: JSON.stringify(data, null, 1) }], structuredContent: data });
      } catch (e) {
        return ok(id, { content: [{ type: 'text', text: String(e.message || e) }], isError: true });
      }
    }
    case 'resources/list':
      return ok(id, { resources: [] });
    case 'prompts/list':
      return ok(id, { prompts: PROMPTS.map((p) => ({ name: p.name, title: p.title, description: p.description, arguments: p.args || [] })) });
    case 'prompts/get': {
      const p = PROMPTS.find((x) => x.name === params.name);
      if (!p) return fail(id, -32602, `Unknown prompt: ${params.name}`);
      const a = params.arguments || {};
      const miss = (p.args || []).find((x) => x.required && !a[x.name]);
      if (miss) return fail(id, -32602, `Missing argument: ${miss.name}`);
      return ok(id, { description: p.description, messages: [{ role: 'user', content: { type: 'text', text: p.text(a) } }] });
    }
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
  const fwd = req.headers && req.headers['x-forwarded-for'];
  const ctx = { ip: fwd ? String(fwd).split(',')[0].trim() : '', skip: !!(req.headers && req.headers['x-thb-check']) };
  const batch = Array.isArray(body);
  const replies = (await Promise.all((batch ? body : [body]).slice(0, 20).map((m) => handle(m, ctx)))).filter(Boolean);
  if (!replies.length) return res.status(202).end();
  res.setHeader('Content-Type', 'application/json');
  return res.status(200).send(JSON.stringify(batch ? replies : replies[0]));
};
module.exports.TOOLS = TOOLS;
module.exports.handle = handle;

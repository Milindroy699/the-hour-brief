// Public Telegram bot for readers (separate from the owner's post-kit bot, TELEGRAM_BOT_TOKEN, which stays private).
// Telegram calls the webhook /tgbot (vercel.json rewrite to api/share?t=tgbot, the Hobby plan's 12-function cap).
// Answers come from the same tools as the MCP server (api/_mcp.js), so the same daily check covers both.
// Env: TGBOT_TOKEN (from @BotFather). The webhook secret is derived from it, so there is nothing else to set.
//   One-time setup: GET /tgbot?setup=1&key=<STATS_KEY> registers the webhook, commands and bot description.
// No chat ids or names are stored; quiz state rides in the button data.
const crypto = require('crypto');
const mcp = require('./_mcp');
const usage = require('./_usage');
const { SITE_URL } = require('./_edition');

const TOKEN = () => process.env.TGBOT_TOKEN || '';
const SECRET = () => crypto.createHash('sha256').update('thb-tgbot:' + TOKEN()).digest('hex').slice(0, 48);
const tool = (name, args = {}) => mcp.TOOLS.find((t) => t.name === name).run(args, {});
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const SECTIONS = { ai: 'AI & Tech', biz: 'Product & Business', mkt: 'Stock Market' };
const ICON = { 'AI & Tech': '🤖', 'Product & Business': '💼', 'Stock Market': '📈' };

async function api(method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN()}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  return r.json().catch(() => ({}));
}
// Cut long replies at a line break, never inside an HTML tag (Telegram rejects broken markup).
const fit = (t) => (t.length <= 3900 ? t : t.slice(0, t.lastIndexOf('\n', 3900)) + '\n…');
const send = (chat, text, extra = {}) => api('sendMessage', { chat_id: chat, text: fit(text), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra });

const MENU = { inline_keyboard: [
  [{ text: "📰 Today's brief", callback_data: 'today' }, { text: '🧠 Quiz', callback_data: 'quiz' }],
  [{ text: '🤖 AI', callback_data: 'sec|ai' }, { text: '💼 Business', callback_data: 'sec|biz' }, { text: '📈 Markets', callback_data: 'sec|mkt' }],
  [{ text: '🗓 This week', callback_data: 'week' }, { text: '🎙 Voices', callback_data: 'voices' }, { text: '📚 Learn', callback_data: 'learn' }],
  [{ text: '🔔 Get it daily', callback_data: 'follow' }],
] };

const HELP = [
  '<b>The Hour Brief</b>: AI, business and Indian markets, every morning by 7 AM IST.',
  '',
  '/today: today’s brief',
  '/ai /business /markets: one section',
  '/quiz: today’s 5-question news quiz',
  '/week: catch up on the last 7 days',
  '/search <i>words</i>: e.g. /search IPO',
  '/voices: what leaders are saying',
  '/learn: plain-English explainers',
  '/daily: get it every morning',
  '/subscribe <i>email</i>: the daily email',
  '',
  'Or just type a topic, like <i>Nifty</i> or <i>OpenAI</i>.',
].join('\n');

function storyLines(stories) {
  return stories.map((s) => `• <a href="${esc(s.link)}">${esc(s.headline)}</a>\n  <i>${esc(s.takeaway)}</i>`).join('\n\n');
}

async function today(chat, sec) {
  const e = await tool('get_today_brief', sec ? { section: SECTIONS[sec] } : {});
  const when = new Date(e.date + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  if (sec) {
    const name = SECTIONS[sec];
    const out = [`${ICON[name]} <b>${esc(name)}</b> · ${when}`, '', e.section_takeaways[name] ? `${esc(e.section_takeaways[name])}\n` : '', storyLines(e.stories)];
    return send(chat, out.join('\n'), { reply_markup: { inline_keyboard: [[{ text: 'Read on the site', url: e.link }], [{ text: '← Menu', callback_data: 'menu' }]] } });
  }
  // Whole edition: one message per section keeps each under Telegram's 4096-character limit.
  await send(chat, `📰 <b>The Hour Brief</b> · Edition ${e.edition} · ${when}`);
  for (const name of Object.values(SECTIONS)) {
    const st = e.stories.filter((s) => s.section === name);
    if (st.length) await send(chat, `${ICON[name]} <b>${esc(name)}</b>\n${e.section_takeaways[name] ? `<i>${esc(e.section_takeaways[name])}</i>\n` : ''}\n${storyLines(st)}`);
  }
  return send(chat, 'Test yourself on today’s news?', { reply_markup: { inline_keyboard: [[{ text: '🧠 Take the quiz', callback_data: 'quiz' }, { text: 'Open the app', url: `${SITE_URL}/app` }]] } });
}

async function quizQuestion(chat, date, i, score) {
  const q = await tool('get_daily_quiz', date ? { date } : {});
  const item = q.questions[i];
  if (!item) {
    const n = q.questions.length;
    return send(chat, `🏁 <b>You scored ${score}/${n}</b>${score === n ? ' — perfect!' : ''}\n\nCome back tomorrow for a new quiz.`, { reply_markup: { inline_keyboard: [[{ text: 'Share your score', url: `${SITE_URL}/q/${q.date}/${score}` }], [{ text: '← Menu', callback_data: 'menu' }]] } });
  }
  const kb = item.options.map((o, c) => [{ text: o.length > 60 ? o.slice(0, 57) + '…' : o, callback_data: `q|${q.date}|${i}|${c}|${score}` }]);
  return send(chat, `🧠 <b>Question ${i + 1} of ${q.questions.length}</b>\n\n${esc(item.q)}`, { reply_markup: { inline_keyboard: kb } });
}

async function quizAnswer(cb, date, i, c, score) {
  const q = await tool('get_daily_quiz', { date });
  const item = q.questions[i];
  if (!item) return;
  const right = Number(item.answer) === c;
  const msg = cb.message;
  await api('editMessageText', {
    chat_id: msg.chat.id, message_id: msg.message_id, parse_mode: 'HTML', link_preview_options: { is_disabled: true },
    text: `🧠 <b>Question ${i + 1} of ${q.questions.length}</b>\n\n${esc(item.q)}\n\n${right ? '✅ Right' : '❌ Not quite'}: <b>${esc(item.options[item.answer])}</b>\n<i>${esc(item.why || '')}</i>`,
  });
  return quizQuestion(msg.chat.id, date, i + 1, score + (right ? 1 : 0));
}

async function week(chat) {
  const { editions } = await tool('list_editions', { limit: 7 });
  const out = editions.map((e) => `<b><a href="${esc(e.link)}">${esc(new Date(e.date + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }))}</a></b>\n🤖 ${esc(e.headlines['AI & Tech'])}\n💼 ${esc(e.headlines['Product & Business'])}\n📈 ${esc(e.headlines['Stock Market'])}`);
  return send(chat, `🗓 <b>The last 7 days</b>\n\n${out.join('\n\n')}`);
}

async function search(chat, query) {
  const r = await tool('search_editions', { query, limit: 6 });
  if (!r.editions.length && !r.learn_articles.length) return send(chat, `Nothing found for “${esc(query)}”. Try another word, or /today.`);
  const eds = r.editions.map((e) => `• <a href="${esc(e.link)}">${esc(e.date)}</a>: ${esc(Object.values(e.headlines).find((h) => query.toLowerCase().split(/\W+/).some((w) => w.length > 1 && h.toLowerCase().includes(w))) || e.headlines['AI & Tech'])}`);
  const arts = r.learn_articles.map((a) => `• 📚 <a href="${esc(a.link)}">${esc(a.title)}</a>`);
  return send(chat, `🔎 <b>${esc(query)}</b>\n\n${[...eds, ...arts].join('\n')}`);
}

async function voices(chat) {
  const { voices } = await tool('list_voices', { limit: 5 });
  return send(chat, `🎙 <b>Voices</b>: what product, tech and AI leaders are saying\n\n${voices.map((v) => `• <b>${esc(v.title)}</b>\n  ${esc(v.preview.slice(0, 160))}…`).join('\n\n')}`, { reply_markup: { inline_keyboard: [[{ text: 'Read Voices', url: `${SITE_URL}/voices` }]] } });
}

async function learn(chat) {
  const { articles } = await tool('list_learn_articles', { limit: 6 });
  return send(chat, `📚 <b>Learn</b>: plain-English explainers\n\n${articles.map((a) => `• <a href="${esc(a.link)}">${esc(a.title)}</a>`).join('\n')}`);
}

async function follow(chat) {
  const f = await tool('get_follow_links');
  return send(chat, '🔔 <b>Get The Hour Brief every morning</b>\n\nThe Telegram channel posts each edition around 7 AM IST. Or get the app, WhatsApp, the podcast, or email (/subscribe <i>your email</i>).', { reply_markup: { inline_keyboard: [
    [{ text: '📣 Telegram channel', url: f.channels.telegram }, { text: '💬 WhatsApp', url: f.channels.whatsapp }],
    [{ text: '🍎 iPhone app', url: f.app.iphone }, { text: '🤖 Android app', url: f.app.android }],
    [{ text: '🎧 Podcast', url: f.podcast.spotify }],
  ] } });
}

async function subscribeEmail(chat, email, ip) {
  if (!email) return send(chat, 'Send it like this: /subscribe you@example.com');
  try {
    const r = await mcp.TOOLS.find((t) => t.name === 'subscribe_by_email').run({ email }, { ip });
    return send(chat, '📧 ' + esc(r.message));
  } catch (e) { return send(chat, esc(e.message)); }
}

async function onMessage(m) {
  const chat = m.chat.id;
  const t = String(m.text || '').trim();
  if (!t) return send(chat, HELP, { reply_markup: MENU });
  const [cmd0, ...rest] = t.split(/\s+/);
  const cmd = cmd0.toLowerCase().replace(/@\w+$/, '');
  const arg = rest.join(' ').trim();
  const KNOWN = ['/start', '/help', '/menu', '/today', '/ai', '/business', '/biz', '/markets', '/market', '/quiz', '/week', '/voices', '/learn', '/daily', '/follow', '/subscribe', '/search'];
  if (cmd === '/start' && /^[a-z0-9_-]{1,32}$/i.test(arg)) await usage.count('tg', ['tg|from|' + arg.toLowerCase()], chat);
  await usage.count('tg', [KNOWN.includes(cmd) ? 'tg|cmd|' + cmd : t.startsWith('/') ? 'tg|cmd|other' : 'tg|text'], chat);
  switch (cmd) {
    case '/start': case '/help': case '/menu': return send(chat, HELP, { reply_markup: MENU });
    case '/today': return today(chat);
    case '/ai': return today(chat, 'ai');
    case '/business': case '/biz': return today(chat, 'biz');
    case '/markets': case '/market': return today(chat, 'mkt');
    case '/quiz': return quizQuestion(chat, null, 0, 0);
    case '/week': return week(chat);
    case '/voices': return voices(chat);
    case '/learn': return learn(chat);
    case '/daily': case '/follow': return follow(chat);
    case '/subscribe': return subscribeEmail(chat, arg, 'tg:' + chat);
    case '/search': return arg ? search(chat, arg.slice(0, 80)) : send(chat, 'Send it like this: /search IPO');
    default:
      if (t.startsWith('/')) return send(chat, HELP, { reply_markup: MENU });
      if (/^(hi|hello|hey|menu)\b/i.test(t)) return send(chat, HELP, { reply_markup: MENU });
      return search(chat, t.slice(0, 80));
  }
}

async function onCallback(cb) {
  api('answerCallbackQuery', { callback_query_id: cb.id });
  const chat = cb.message && cb.message.chat.id;
  const d = String(cb.data || '').split('|');
  await usage.count('tg', [d[0] === 'q' ? (Number(d[2]) === 4 ? 'tg|quiz|finished' : 'tg|quiz|answer') : 'tg|btn|' + String(d[0]).slice(0, 12)], chat);
  switch (d[0]) {
    case 'today': return today(chat);
    case 'sec': return SECTIONS[d[1]] ? today(chat, d[1]) : null;
    case 'quiz': return quizQuestion(chat, null, 0, 0);
    case 'q': if (/^\d{4}-\d{2}-\d{2}$/.test(d[1])) return quizAnswer(cb, d[1], Number(d[2]) | 0, Number(d[3]) | 0, Number(d[4]) | 0); return null;
    case 'week': return week(chat);
    case 'voices': return voices(chat);
    case 'learn': return learn(chat);
    case 'follow': return follow(chat);
    default: return send(chat, HELP, { reply_markup: MENU });
  }
}

async function setup(base) {
  const hook = await api('setWebhook', { url: `${base}/tgbot`, secret_token: SECRET(), allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  const cmds = await api('setMyCommands', { commands: [
    ['today', "Today's brief"], ['ai', 'AI & Tech'], ['business', 'Product & Business'], ['markets', 'Stock Market (India)'], ['quiz', "Today's news quiz"],
    ['week', 'Catch up on the week'], ['search', 'Search past editions'], ['voices', 'What leaders are saying'], ['learn', 'Explainers'], ['daily', 'Get it every morning'], ['subscribe', 'Daily email'],
  ].map(([command, description]) => ({ command, description })) });
  const desc = await api('setMyDescription', { description: 'The Hour Brief: what moved in AI, business and the Indian stock market, every morning by 7 AM IST. Read today’s brief, take the 5-question news quiz, or search any past edition. Free.' });
  const short = await api('setMyShortDescription', { short_description: 'Daily AI, business and Indian markets brief + news quiz. Free.' });
  return { webhook: hook.ok, commands: cmds.ok, description: desc.ok, short: short.ok, error: hook.description };
}

module.exports = async function tgbot(req, res) {
  if (!TOKEN()) return res.status(503).json({ error: 'bot not configured' });
  const q = req.query || {};
  if (req.method === 'GET' && q.setup === '1') {
    if (!process.env.STATS_KEY || q.key !== process.env.STATS_KEY) return res.status(401).json({ error: 'unauthorized' });
    return res.status(200).json(await setup('https://the-hour-brief.vercel.app'));
  }
  if (req.method !== 'POST' || req.headers['x-telegram-bot-api-secret-token'] !== SECRET()) return res.status(401).end();
  let u = req.body;
  if (typeof u === 'string') { try { u = JSON.parse(u); } catch (e) { u = {}; } }
  try {
    if (u.callback_query) await onCallback(u.callback_query);
    else if (u.message && u.message.chat && u.message.chat.type === 'private') await onMessage(u.message);
  } catch (e) {
    const chat = (u.message && u.message.chat.id) || (u.callback_query && u.callback_query.message && u.callback_query.message.chat.id);
    if (chat) await send(chat, 'Sorry, that didn’t work. Try again in a moment, or open ' + SITE_URL).catch(() => {});
  }
  return res.status(200).json({ ok: true }); // always 200 so Telegram doesn't retry
};
module.exports._test = { onMessage, onCallback, SECRET };

// Daily post kit: one "sharpest insight" per edition (plus, on weekdays, one Thought Leaders pick), written each morning
// by the "Daily post writer" routine into social/<date>.json (see social/README.md), then delivered from Vercel Cron via
// post-digest.js:
//   deliverKit()       -> the owner: Telegram (the status image + caption, then the day's LinkedIn post) and a push to the
//                         owner's own phone opening /share-kit.html (one-tap LinkedIn / WhatsApp status). The day's
//                         Notion row is written by the "Daily post writer" routine itself, through the owner's Claude
//                         Notion connector, so there is no Notion token here.
//   sendInsightPush()  -> 18:00 quiz push, worded per phone (never played / fell off), skipping phones that played today or yesterday
// Each channel is dedupe-keyed on its own, so one failing (or not being set up yet) never blocks the others, and the
// several cron slots that call these can't double-send.
// Env (each optional; a channel without its env is reported as "not set up" and skipped):
//   TELEGRAM_BOT_TOKEN (+ the owner's chat id in Redis kit:telegram-chat or TELEGRAM_OWNER_CHAT_ID),
//   FIREBASE_* (push, shared with _push.js).
const { CANON, SITE_URL, toPublic } = require('./_edition');
const { kv, kvSure, allTokens, sendToTokens, sendSprint } = require('./_push');

const DEDUPE_TTL = String(8 * 86400);   // 8 days: growth.html's Daily run board reads these as the week's record

// App install link appended to everything that goes out: the smart link /app (app.html) sends phones to their own store
// and shows desktops a QR code. `src` says where the link was shared; it reaches Google Play as the install referrer.
const APP_LINKS = { ios: 'https://apps.apple.com/app/id6817195056', android: 'https://play.google.com/store/apps/details?id=app.thehourbrief' };
// ?src= on one of our links, before any #fragment (Voices links are /leaders.html#a=<id>), unless it already has one.
function withSrc(u, src) {
  if (!src || /[?&](src|utm_source)=/.test(u)) return u;
  const i = u.indexOf('#'), base = i < 0 ? u : u.slice(0, i), hash = i < 0 ? '' : u.slice(i);
  return `${base}${base.includes('?') ? '&' : '?'}src=${encodeURIComponent(src)}${hash}`;
}
const voicesLink = (id, src) => withSrc(`${SITE_URL}/voices/${encodeURIComponent(id)}.html`, src);   // its own page (2026-12-12)
const appLink = (src) => `${SITE_URL}/app${src ? `?src=${encodeURIComponent(src)}` : ''}`;
const appBlock = (src) => `📱 Get the free app (iPhone & Android): ${appLink(src)}`;
// Insert a block just above a post's closing hashtags (whether on their own line or ending the last sentence), or at
// the end if it has none.
function beforeTags(text, block) {
  const t = String(text || '').replace(/\s+$/, '');
  const m = /^([\s\S]*?)\s*((?:#[A-Za-z]\w*\s*)+)$/.exec(t);
  if (m && m[1].trim()) return `${m[1].replace(/\s+$/, '')}\n\n${block}\n\n${m[2].trim()}`;
  return `${t}\n\n${block}`;
}
// The Substack (owner, 2026-12-03): offered with the app links on every post draft and post, LinkedIn and WhatsApp alike.
const SUBSTACK_PROFILE = 'https://substack.com/@thehourbrief';
const substackLine = `📝 Read us on Substack: ${SUBSTACK_PROFILE}`;
// The daily quiz + games, offered on every post too (owner, 2026-12-23: "add the quiz thing on your linkedin, whatsapp,
// telegram and other channel posts").
const quizLink = (src) => `${SITE_URL}/?quiz=1${src ? `&src=${encodeURIComponent(src)}` : ''}`;
const quizBlock = (src) => `🧠 Today’s 1-minute quiz + The Hour Word: ${quizLink(src + '-quiz')}`;
const withApp = (text, src) => beforeTags(toPublic(text), `${quizBlock(src)}\n${appBlock(src)}\n${substackLine}`);
// The WhatsApp channel, offered on everything posted to WhatsApp (status and chat messages), above the app links.
const WA_CHANNEL = 'https://whatsapp.com/channel/0029Vb9RU0kCXC3F1pRY6q2L';
const channelLine = '🟢 Follow on WhatsApp for the brief every morning: ' + WA_CHANNEL;
// WhatsApp used the app address so a tap opened the installed app; the owner asked for www everywhere (2026-12-23).
const appStories = (t) => String(t);
const withWhatsApp = (text, src) => beforeTags(appStories(toPublic(text)), `${quizBlock(src)}\n${channelLine}\n${appBlock(src)}\n${substackLine}`);
// Deep links: the day's post is about one story (s.storyId), so its link should open that story, not the top of the edition.
// The routine writes the texts with an edition link (/e/<date>); this turns it into the story's link (/s/<date>/<id>, which
// the app opens directly when installed, and the website scrolls to) and tags it with the channel (?src=) for the growth report.
// Story links already in the text just get the tag. Mirrored in share-kit.html (deepLinks); keep the two in step.
function deepLinks(text, s, src) {
  const id = s && /^[a-z]{1,8}-\d{1,3}$/.test(s.storyId || '') ? s.storyId : '';
  const tag = (u) => (src && !/[?&]src=/.test(u) ? `${u}${u.includes('?') ? '&' : '?'}src=${encodeURIComponent(src)}` : u);
  return String(text || '')
    .replace(/https:\/\/the-hour-brief\.vercel\.app\/e\/(\d{4}-\d{2}-\d{2})(\?[^\s#]*)?/g, (m, date) =>
      tag(id && s.date === date ? `${CANON}/s/${date}/${id}` : `${CANON}/e/${date}`))
    .replace(/https:\/\/the-hour-brief\.vercel\.app\/s\/\d{4}-\d{2}-\d{2}\/[a-z]{1,8}-\d{1,3}(\?[^\s#]*)?/g, (m) => tag(m))
    .replace(/https:\/\/the-hour-brief\.vercel\.app/g, SITE_URL);   // posts show the new address (2026-12-12)
}

function istToday() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

async function loadSocial(date) {
  try {
    const r = await fetch(`${CANON}/social/${date}.json`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const s = await r.json();
    return s && s.date === date && s.insight && s.linkedin ? s : null;
  } catch (e) {
    return null;
  }
}

// The weekly recap ("What actually mattered this week", Sundays): its page, and its links tagged by channel.
const weekLink = (s, src) => `${SITE_URL}/week.html?d=${s.date}${src ? `&src=${encodeURIComponent(src)}` : ''}`;
const weekLinks = (text, s, src) => String(text || '').replace(/https:\/\/the-hour-brief\.vercel\.app\/week\.html\?d=\d{4}-\d{2}-\d{2}(&src=[\w.-]+)?/g, () => weekLink(s, src));
const hasWeekly = (s) => !!(s && s.weekly && s.weekly.linkedin && Array.isArray(s.weekly.items) && s.weekly.items.length);
// Post-to-X and post-to-Reddit links that open the app (or site) with the text filled in. Posting stays a human tap.
const xIntent = (text) => `https://x.com/intent/post?text=${encodeURIComponent(toPublic(text))}`;
const redditSubmit = (sub, title, body) => `https://www.reddit.com/r/${encodeURIComponent(sub)}/submit?type=TEXT&title=${encodeURIComponent(toPublic(title))}&text=${encodeURIComponent(toPublic(body))}`;

// The day's LinkedIn post: on Sundays the weekly recap, on weekdays the punchy Thought Leaders pick, otherwise the edition
// insight's post.
function primaryPost(s) {
  if (hasWeekly(s)) {
    return { kind: 'weekly', label: 'Weekly recap: What actually mattered', text: weekLinks(s.weekly.linkedin, s, 'linkedin'), link: weekLink(s, 'linkedin') };
  }
  if (s.leaders && s.leaders.id && s.leaders.post) {
    return { kind: 'leaders', label: `Voices pick: ${s.leaders.title || s.leaders.id}`, text: tagLinks(s.leaders.post, 'linkedin'), link: voicesLink(s.leaders.id, 'linkedin') };
  }
  return { kind: 'insight', label: 'Today’s insight', text: deepLinks(s.linkedin, s, 'linkedin'), link: links(s).story };
}

// WhatsApp version of the weekday Thought Leaders pick, built from its LinkedIn post: a status image with the hook, and
// a chat message (bold hook, the points, the link, the app links) to forward to chats and groups.
const LANE_OF = { 'tech-ai': 'ai', business: 'biz', product: 'biz', finance: 'mkt' };
function leadersWhatsApp(s) {
  const L = s.leaders;
  if (!L || !L.id || !L.post) return null;
  const link = voicesLink(L.id, 'whatsapp-status'), fwd = voicesLink(L.id, 'whatsapp-forward');
  const lines = String(L.post).split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const hook = lines[0];
  const points = lines.slice(1).filter((x) => !/^#/.test(x) && !/^Read the full breakdown/i.test(x));
  return {
    hook,
    image: `${CANON}/api/og?${new URLSearchParams({ type: 'status', k: 'Voices', i: hook, d: s.date, lane: LANE_OF[L.category] || '' }).toString()}`,
    status: `${hook}\n\nRead the full breakdown 👉 ${link}\n\n${channelLine}\n${appBlock('whatsapp-status')}`,
    message: [`*${hook}*`, ...points, `Read the full breakdown 👉 ${fwd}`, `${channelLine}\n${appBlock('whatsapp-forward')}\n${substackLine}`].join('\n\n'),
  };
}

function links(s) {
  const lane = ['ai', 'biz', 'mkt'].includes(s.lane) ? s.lane : '';
  return {
    edition: `${SITE_URL}/e/${s.date}`,
    story: s.storyId ? `${SITE_URL}/s/${s.date}/${encodeURIComponent(s.storyId)}` : `${SITE_URL}/e/${s.date}`,   // pushes turn these back (_push.js)
    kit: `${CANON}/share-kit.html`,
    image: `${CANON}/api/og?${new URLSearchParams({ type: 'status', i: s.insight, d: s.date, n: String(s.edition || ''), lane }).toString()}`,
  };
}

// Claim a once-per-day slot; returns false if this channel already went out for that date.
async function claim(key, force) {
  if (force) return true;
  const r = await kv(['SET', key, '1', 'EX', DEDUPE_TTL, 'NX']);
  return r && r.result !== null;
}
const release = (key) => kv(['DEL', key]).catch(() => {});

// ---- Telegram (to the owner, not a channel) ----
async function telegramChat() {
  if (process.env.TELEGRAM_OWNER_CHAT_ID) return process.env.TELEGRAM_OWNER_CHAT_ID;
  const r = await kv(['GET', 'kit:telegram-chat']);
  return r && r.result;
}
async function tg(method, payload) {
  // Owner, 2026-12-23: nothing sent to Telegram shows the vercel.app address; every copyable text uses www.thehourbrief.com.
  // (Button URLs are left alone: they're for the owner to tap, not to post.)
  for (const k of ['text', 'caption']) if (typeof payload[k] === 'string') payload[k] = toPublic(payload[k]);
  if (Array.isArray(payload.media)) payload.media = payload.media.map((m) => (m && typeof m.caption === 'string' ? { ...m, caption: toPublic(m.caption) } : m));
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  const data = await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }));
  if (!data.ok) throw new Error(`telegram ${method}: ${data.description || 'failed'}`);
  return data.result;
}
// Pictures for the text posts (owner, 2026-12-27: "imagery for the social media statuses as well which you send on
// telegram"): each post gets a picture to save and attach, sent just before its text so the text stays whole and copyable.
// Only pictures that already exist: the day's story photos (story-art.yml), a model's art, the branded quote card.
const ART_R2 = () => (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '');
const artCache = {};
async function storyArt(date) {
  if (!(date in artCache)) {
    artCache[date] = await fetch(`${ART_R2()}/social/art/${date}/index.json`, { cache: 'no-store', signal: AbortSignal.timeout(6000) })
      .then((r) => (r.ok ? r.json() : null)).then((m) => (m && m.date === date && m.stories ? m : null)).catch(() => null);
  }
  return artCache[date];
}
// the photo for a story id, else the n-th story's photo (in the index's order), else null
async function storyPhoto(date, id, n = 0) {
  const m = await storyArt(date);
  if (!m) return null;
  const st = (id && m.stories[id]) || Object.values(m.stories).filter((x) => x && x.f)[n];
  const key = st && Object.keys(m.stories).find((k) => m.stories[k] === st);
  return st && st.f ? { url: `${ART_R2()}/social/art/${date}/${st.f}`, credit: st.credit || '', id: key } : null;
}
// one picture, best effort: a failed picture never stops the post's text
async function tgPicture(chat, url, note) {
  if (!url) return false;
  try { await tg('sendPhoto', { chat_id: chat, photo: url, ...(note ? { caption: String(note).slice(0, 1024) } : {}) }); return true; } catch (e) { return false; }
}
const picNote = (what, p) => `🖼 Picture for the ${what}: save it and attach it to the post.${p && p.credit ? `\n${p.credit} (keep this credit in the post or alt text)` : ''}`;

async function toTelegram(s, l) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet (message the bot, then pair)' };
  // The status image to save to WhatsApp status, with its caption ready to paste: with the story's picture and the app QR
  // code when the day's art is ready (owner, 2026-12-28), else the text card.
  let photo = l.image;
  const ph = await storyPhoto(s.date, s.storyId, 0).catch(() => null);
  if (ph) { const u = new URL(l.image); u.searchParams.set('pic', ph.url); if (ph.credit) u.searchParams.set('cr', ph.credit.replace(/^Photo: /, '')); photo = u.toString(); }
  await tg('sendPhoto', { chat_id: chat, photo, caption: `${withWhatsApp(deepLinks(s.status, s, 'whatsapp-status'), 'whatsapp-status')}\n\nPost kit: ${l.kit}`.slice(0, 1024) });
  return { ok: true };
}
// The WhatsApp channel post and the status caption as plain messages, each one long-press → Copy (owner, 2026-11-29: "send
// the Whatsapp channel and status post kit to Telegram as well so that i can copy paste from there easily").
async function toTelegramWhatsApp(s) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet (message the bot, then pair)' };
  const { buildDigest } = require('./_digest');
  const d = await buildDigest().catch(() => null);
  const off = { link_preview_options: { is_disabled: true } };
  if (d && d.whatsapp && (!s.date || d.date === s.date)) {
    const ph = await storyPhoto(s.date || d.date, s.storyId, 0);
    await tgPicture(chat, ph ? ph.url : null, picNote('WhatsApp channel post', ph));
    await tg('sendMessage', { chat_id: chat, text: '🟢 WhatsApp channel post: copy the next message and paste it in your channel.', ...off });
    await tg('sendMessage', { chat_id: chat, text: String(d.whatsapp).slice(0, 4096), ...off });
  }
  if (s.status) {
    await tg('sendMessage', { chat_id: chat, text: '📱 WhatsApp status caption: copy the next message (the image is above).', ...off });
    await tg('sendMessage', { chat_id: chat, text: withWhatsApp(deepLinks(s.status, s, 'whatsapp-status'), 'whatsapp-status').slice(0, 4096), ...off });
  }
  return { ok: true, channel: !!(d && d.whatsapp) };
}
// The day's LinkedIn post as its own message (its own dedupe key, so it can follow later the same day). When it already
// went out on the owner's profile automatically, the message says so instead of asking them to post it.
async function toTelegramPost(s, l, ctx = {}) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet (message the bot, then pair)' };
  const p = primaryPost(s);
  const head = ctx.memberPosted ? `✅ Posted to your LinkedIn profile · ${p.label}` : `LinkedIn post · ${p.label}`;
  if (!ctx.memberPosted) {
    let ph = null;
    if (p.kind === 'leaders') { try { const w = leadersWhatsApp(s); ph = w && w.image ? { url: w.image } : null; } catch (e) { /* none */ } }
    else ph = await storyPhoto(s.date, p.kind === 'insight' ? s.storyId : null, 0);
    await tgPicture(chat, ph ? ph.url : l.image, picNote('LinkedIn post', ph));
  }
  await tg('sendMessage', { chat_id: chat, text: `${head}\n\n${withApp(p.text, 'linkedin')}`.slice(0, 4096), link_preview_options: { is_disabled: true } });
  return { ok: true, kind: p.kind };
}

// A one-off note to the owner on Telegram (e.g. the LinkedIn reconnect reminder), once per `key`.
async function notifyOwner(text, key) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet' };
  if (key && !(await claim(key, false))) return { ok: true, skipped: 'already sent' };
  try {
    await tg('sendMessage', { chat_id: chat, text: String(text).slice(0, 4096), link_preview_options: { is_disabled: true } });
    return { ok: true };
  } catch (e) {
    if (key) await release(key);
    return { ok: false, error: e.message };
  }
}

// ---- Push to the owner's own phone ----
async function ownerTokens() {
  const devices = ((await kv(['SMEMBERS', 'push:owner'])) || {}).result || [];
  if (!devices.length) return [];
  const toks = ((await kv(['HMGET', 'push:device-token', ...devices])) || {}).result || [];
  return toks.filter(Boolean);
}
// Weekdays: the Thought Leaders pick for WhatsApp: the status image with the concise status caption, then the full
// message for chats and groups.
async function toTelegramLeaders(s) {
  const w = leadersWhatsApp(s);
  if (!w) return { ok: true, skipped: 'no Voices pick today' };
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet (message the bot, then pair)' };
  await tg('sendPhoto', { chat_id: chat, photo: w.image, caption: `WhatsApp status · Voices pick\n\n${w.status}`.slice(0, 1024) });
  await tg('sendMessage', { chat_id: chat, text: `WhatsApp message for chats & groups:\n\n${w.message}`.slice(0, 4096), link_preview_options: { is_disabled: true } });
  // Voices promo (owner, 2026-12-19): 4 catchy first lines for the LinkedIn post + an email version (social/README.md)
  const L = s.leaders || {};
  if (Array.isArray(L.hooks) && L.hooks.length) {
    await tg('sendMessage', { chat_id: chat, text: `LinkedIn · Voices pick: pick a first line\n\n${L.hooks.map((h, i) => `${i + 1}. ${h}`).join('\n\n')}\n\nThen paste the post below it (drop its own first line).`.slice(0, 4096), link_preview_options: { is_disabled: true } }).catch(() => null);
  }
  if (L.email && L.email.intro) {
    await tg('sendMessage', { chat_id: chat, text: `Email · Voices pick\n\nSubject: ${L.email.subject || ''}\nPreview: ${L.email.preview || ''}\n\n${L.email.intro}`.slice(0, 4096), link_preview_options: { is_disabled: true } }).catch(() => null);
  }
  return { ok: true };
}

// New AI model (owner, 2026-12-27): when the AI tracker logs a model released today or yesterday, send ready-made
// LinkedIn + X posts built only from ai/models.json's sourced fields (no writing step, nothing invented). Owner posts by hand.
function aiPostTexts(m) {
  const page = (src) => withSrc(`${SITE_URL}/ai/models/${m.id}.html`, src);
  const uses = (m.use_cases || []).slice(0, 3).map((u) => { const t = u.replace(/^Use it to /, ''); return `• ${t.charAt(0).toUpperCase()}${t.slice(1)}`; });
  const watch = (m.limits || [])[0];
  const li = [`New AI model: ${m.name} from ${m.maker}.`, '', m.what, '', 'What you can use it for:', ...uses,
    ...(watch ? ['', `Worth knowing: ${watch}`] : []), ...(m.access ? ['', `Where to try it: ${m.access}`] : []),
    '', `Use cases, benefits and limits in one page: ${page('linkedin')}`].join('\n');
  const first = (m.use_cases || [])[0] || '';
  let x = `New AI model: ${m.name} (${m.maker}).\n\n${m.what}`;
  if (first && (x.length + first.length) < 230) x += `\n\n${first}`;
  return { li, x: `${x}\n\n${page('x')}` };
}
async function newAIModel(date) {
  const r = await fetch(`${CANON}/ai/models.json`, { cache: 'no-store' }).catch(() => null);
  if (!r || !r.ok) return null;
  const list = ((await r.json().catch(() => ({}))).models || []);
  const y = new Date(Date.parse(date + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  return list.filter((m) => m.released >= y && m.released <= date && (m.use_cases || []).length && m.what)
    .sort((a, b) => b.released.localeCompare(a.released))[0] || null;
}
async function toTelegramAI(s) {
  const m = await newAIModel(s.date || istToday());
  if (!m) return { ok: true, skipped: 'no new AI model today or yesterday' };
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet' };
  const t = aiPostTexts(m);
  await tgPicture(chat, `${ART_R2()}/social/ai-art/${m.id}-${m.released}.jpg`, picNote('LinkedIn and X posts on ' + m.name));
  await tg('sendMessage', { chat_id: chat, text: `LinkedIn · New AI model\n\n${t.li}`.slice(0, 4096), link_preview_options: { is_disabled: true } });
  await tgWithButtons(chat, `X post · New AI model\n\n${t.x}`, [{ text: '𝕏  Post on X', url: xIntent(t.x) }]);
  return { ok: true, model: m.id };
}

async function toOwnerPush(s, l) {
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
  const tokens = await ownerTokens();
  if (!tokens.length) return { ok: false, skipped: 'owner phone not paired yet' };
  const out = await sendToTokens(tokens, { kind: 'owner', title: 'Your post kit is ready', body: s.insight.slice(0, 150), url: l.kit });
  return { ok: out.successCount > 0, ...out };
}

// A message with one-tap buttons under it (Telegram inline keyboard: each button opens its URL). If Telegram refuses a
// button (say a URL it thinks too long), the message goes out anyway, with the links written into the text.
async function tgWithButtons(chat, text, buttons) {
  try {
    return await tg('sendMessage', { chat_id: chat, text: text.slice(0, 4096), link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: buttons.map((b) => [{ text: b.text, url: b.url }]) } });
  } catch (e) {
    const links = buttons.map((b) => `${b.text}: ${b.url}`).join('\n\n');
    return tg('sendMessage', { chat_id: chat, text: `${text}\n\n${links}`.slice(0, 4096), link_preview_options: { is_disabled: true } });
  }
}

// X: the day's X post, with a link that opens X with it filled in (X's API is paid per post; the owner posts by hand).
async function toTelegramX(s) {
  if (!s.x) return { ok: true, skipped: 'no X post in today’s kit' };
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet' };
  const text = deepLinks(s.x, s, 'x');
  const ph = await storyPhoto(s.date, s.storyId, 0);
  await tgPicture(chat, ph ? ph.url : links(s).image, picNote('X post', ph));
  await tgWithButtons(chat, `X post · tap the button, check it, then Post\n\n${text}`, [{ text: '𝕏  Post on X', url: xIntent(text) }]);
  return { ok: true };
}
// Sundays: the weekly recap's X post and its Reddit post (title, body, and a submit link per suggested community). The
// LinkedIn version is the day's LinkedIn post (primaryPost), so it goes out with the others.
async function toTelegramWeekly(s) {
  if (!hasWeekly(s)) return { ok: true, skipped: 'no weekly recap today' };
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet' };
  const w = s.weekly;
  if (w.x) {
    const xt = weekLinks(w.x, s, 'x');
    await tgWithButtons(chat, `🗓 Weekly recap · X post\n\n${xt}`, [{ text: '𝕏  Post on X', url: xIntent(xt) }]);
  }
  const r = w.reddit;
  if (r && r.title && r.body) {
    const body = weekLinks(r.body, s, 'reddit');
    const subs = (Array.isArray(r.subs) ? r.subs : []).map((x) => String(x).replace(/^\/?r\//, '')).filter((x) => /^\w{2,21}$/.test(x)).slice(0, 3);
    await tgWithButtons(chat, `🗓 Weekly recap · Reddit (read each community’s rules first; post as yourself, one community a week)\n\nTitle:\n${r.title}\n\nBody:\n${body}`,
      subs.map((sub) => ({ text: `Post to r/${sub}`, url: redditSubmit(sub, r.title, body) })));
  }
  // Substack (owner, 2026-11-22): no publishing API, so the post kit's Substack tab lays the week out as posts ready to paste (the recap and
  // the week's Voices long reads, each with title, subtitle, formatted body and a cover image).
  const sub = process.env.SUBSTACK_URL ? String(process.env.SUBSTACK_URL).replace(/\/+$/, '') : '';
  await tgWithButtons(chat, `📰 Substack · this week's posts are ready to paste: the recap, and this week's Voices long reads.\n\nOpen the drafts, then for each one: Copy title, Copy subtitle, Copy post (paste into the body), add the Cover image, publish and send.`,
    [{ text: '📰 Open the Substack drafts', url: `${CANON}/share-kit.html?d=${s.date}#substack` }].concat(sub ? [{ text: 'Open Substack', url: `${sub}/publish/post?type=newsletter` }] : []));
  return { ok: true };
}

// ---- The X growth plan (owner, 2026-11-21: "I will post manually, let me know through Telegram") ----
// The routine writes social.xpack (see social/README.md); these send it to the owner's Telegram through the day, each part
// once (kit:x:<slot>:<date>), with one-tap "Post on X" buttons. Posting stays by hand: X forbids automated replies.
//   thread     10:00 IST  the day's thread, one message per post (post 1 with a button, the rest to reply under it)
//   replies    11:00 IST  reply round 1: facts to use + "find threads" searches (X Latest)
//   afternoon  15:00 IST  standalone post 1
//   evening    18:00 IST  standalone post 2 + the quiz poll + reply round 2
//   score      19:00 IST  the day's scorecard: X visits / app taps / installs, and the plan checklist (growth.html)
const PLAN_START = '2026-11-22';
// reply target per day by week of the plan (week 1, 2, 3, then on)
function planWeek(date) { return Math.max(1, Math.floor((Date.parse(date) - Date.parse(PLAN_START)) / (7 * 864e5)) + 1); }
const replyTarget = (date) => [25, 25, 40, 50][Math.min(planWeek(date), 4) - 1] || 60;
// Tag the site links in a post with where it was posted (no deep-link rewriting: each post already links its own story).
const tagLinks = (text, src) => toPublic(text).replace(/https:\/\/www\.thehourbrief\.com\/[^\s]*/g, (u) => withSrc(u, src));
const xSearch = (q) => `https://x.com/search?q=${encodeURIComponent(q)}&f=live`;
const hasXPack = (s) => !!(s && s.xpack && Array.isArray(s.xpack.thread) && s.xpack.thread.length);

// Backlinks nudge (2026-12-20): until every directory in social/backlinks.json has a status other than empty/Skipped-free
// "To do", Saturday's 19:00 scorecard (weekly) lists the next 3 open ones. It stops by itself once all are Submitted, Pending or Live.
async function backlinkNudge() {
  try {
    const cfg = await fetch(`${CANON}/social/backlinks.json`, { signal: AbortSignal.timeout(6000) }).then((r) => r.json());
    const a = ((await kv(['HGETALL', 'bl'])) || {}).result || [];
    const st = {};
    for (let i = 0; i + 1 < a.length; i += 2) if (String(a[i]).startsWith('dirs:')) { try { st[String(a[i]).slice(5)] = JSON.parse(a[i + 1]).status || ''; } catch (e) {} }
    const open = (cfg.directories || []).filter((d) => !st[d.id] || /^(To do|Not started)?$/i.test(st[d.id]));
    if (!open.length) return '';
    const done = (cfg.directories || []).length - open.length;
    return `\n\n🔗 Backlinks to-do: ${done}/${cfg.directories.length} done. This week's 3 (10 min each):\n${open.slice(0, 3).map((d) => `• ${d.name}: ${d.how}`).join('\n')}\nMark each one on the dashboard's Backlinks tab; this reminder stops when all are submitted.`;
  } catch (e) { return ''; }
}

// Native posts (2026-12-21): xpack.formats are personal-account posts with NO link and no brand (X pays creators for
// Premium views on original posts, and link posts travel less). One per slot: 10:00, 15:00, 18:00. A link, if any,
// goes in a self-reply (f.reply). Each shows who it is written to be sent to, and the five checks.
const GOALS = { save: '🔖 Save post', reply: '💬 Conversation post', reach: '🚀 Reach post' };
async function sendNative(x, i, send) {
  const f = (Array.isArray(x.formats) ? x.formats : [])[i];
  if (!f || !f.text) return [];
  const id = String(f.id || '').replace(/[^\w-]/g, '').slice(0, 8);
  const t = toPublic(f.text);
  const reply = f.reply ? tagLinks(f.reply, `x-fmt-${id.toLowerCase() || 'na'}`) : '';
  const lines = [`${GOALS[f.goal] || '🧪 Post'}${id ? ` · ${id}` : ''} · your own post, no link`, '', t];
  if (f.sendsTo) lines.push('', `📨 Someone sends this to ${f.sendsTo}`);
  if (reply) lines.push('', `Then reply to your own post with:\n${reply}`);
  lines.push('', 'Stay 2 hours after posting and answer every reply with a question ("why?").');
  return [await send(lines.join('\n'), [{ text: '𝕏  Post on X', url: xIntent(t) }])];
}
// Split a post into the text (posted) and its link (a self-reply), since posts with links reach fewer people.
const splitLink = (t) => { const m = String(t).match(/\n*\s*(https:\/\/\S+)\s*$/); return m ? [String(t).slice(0, m.index).trim(), m[1]] : [String(t), '']; };

async function xScore(date) {
  const [g, plan] = await Promise.all([kv(['HGETALL', `g:${date}`]), kv(['HGETALL', `plan:${date}`])]);
  const t = {}, p = {};
  const ga = (g && g.result) || [], pa = (plan && plan.result) || [];
  for (let i = 0; i + 1 < ga.length; i += 2) t[ga[i]] = Number(ga[i + 1]) || 0;
  for (let i = 0; i + 1 < pa.length; i += 2) p[pa[i]] = pa[i + 1];
  let visits = 0, fresh = 0, taps = 0, installs = 0;
  for (const [f, n] of Object.entries(t)) {
    const q = f.split('|');
    if (q[0] === 'i') installs += n;
    else if (/^x(-|$)/.test(q[2] || '')) { if (q[0] === 'v') visits += n; else if (q[0] === 'n') fresh += n; else if (q[0] === 'c') taps += n; }
  }
  return { visits, fresh, taps, installs, plan: p };
}

// Reddit answer drafts (owner, 2026-12-13): social/reddit-queue.json, one a day, sent with the 11:00 'replies' slot. The owner
// picks a thread with the search buttons and posts by hand (never posted from here). Sent once per date.
async function sendRedditDraft(date, { force = false, dry = false } = {}) {
  let q = null;
  try { q = await (await fetch(`${CANON}/social/reddit-queue.json`, { cache: 'no-store', signal: AbortSignal.timeout(8000) })).json(); } catch (e) { return { ok: false, error: 'queue unreadable' }; }
  const it = ((q && q.items) || []).find((x) => x.date === date);
  if (!it) return { ok: true, skipped: 'no Reddit draft today' };
  if (dry) return { ok: true, dry: true, title: it.title };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet' };
  if (!(await claim(`kit:reddit:${date}`, force))) return { ok: true, skipped: 'already sent' };
  const head = `🟠 Reddit answer for today\n${it.title}\nWhere: ${it.where}${it.check ? `\n⚠️ ${it.check}` : ''}\n\n1) Tap a search button, pick a thread from the last 2 weeks that asks this.\n2) Tweak the first line to fit it, then post the text below yourself. Reply to follow-ups.`;
  await tgWithButtons(chat, head, (it.find || []).slice(0, 3).map((u, i) => ({ text: `🔎 Find a thread${it.find.length > 1 ? ` ${i + 1}` : ''}`, url: u })));
  await tg('sendMessage', { chat_id: chat, text: String(it.text).slice(0, 4096), link_preview_options: { is_disabled: true } });
  return { ok: true, sent: it.title };
}

// Instagram's media for X (owner, 2026-12-18: "free, one tap from Telegram"; X's API is paid, Premium doesn't include it).
// Each piece goes to the owner's Telegram once a day, after Instagram has made it: the carousel with the 11:00 X slot, the
// Reel with 15:00, the evening quiz with 19:00. Media first (save it from Telegram), then the X-ready caption with a
// 'Post on X' button (X intents can't attach media: attach the saved files in X, or schedule in X Pro).
const XLINK = 'thehourbrief.com/x?v=5';
const R2 = () => (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '');
const X_MEDIA_BY_SLOT = { replies: 'carousel', afternoon: 'reel', score: 'evening' };
function xCaption(text) {
  return String(text || '')
    .replace(/\n*#\S+(\s+#\S+)*\s*$/g, '')                                     // Instagram hashtags at the end
    .replace(/link in bio/gi, XLINK).replace(/Comment your answer/gi, 'Reply with your answer').replace(/Tell us below/gi, 'Tell me below')
    .replace(/\n{3,}/g, '\n\n').trim();
}
async function sendXMedia(kind, { date = istToday(), force = false, dry = false } = {}) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet' };
  const get = (p) => fetch(`${R2()}/${p}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  let media = [], caption = '', title = '';
  if (kind === 'carousel') {
    const m = await get(`social/ig/${date}/meta.json`);
    if (!m || !Array.isArray(m.slides) || !m.slides.length) return { ok: true, skipped: 'no carousel yet' };
    media = m.slides.slice(0, 4).map((f) => ({ type: 'photo', media: `${R2()}/social/ig/${date}/${f}` }));   // X takes 4 images
    caption = xCaption(m.caption); title = '🖼 Today’s carousel for X (first 4 slides; X allows 4 images)';
  } else if (kind === 'reel') {
    const m = await get(`shorts/${date}.json`);
    if (!m || !m.video) return { ok: true, skipped: 'no Reel yet' };
    media = [{ type: 'video', media: `${R2()}/${m.video}` }];
    const d = (m.youtube && m.youtube.description) || '';
    caption = xCaption(`${m.hook || '3 things that mattered today'} 👇\n\n${d.split('\n').filter((l) => /^\d\./.test(l)).join('\n')}\n\nThe full brief, the audio and a 1-minute quiz: ${XLINK}`);
    title = '🎬 Today’s Reel for X';
    // the illustrated explainer (from 2026-12-29): one story, its own words
    if (m.style === 'explainer') { caption = xCaption(`${m.x}\n\nFull story, free: ${XLINK}`); title = `🎬 Today’s explainer for X: ${m.title}`; }
  } else if (kind === 'evening') {
    const m = await get(`social/ig/${date}/evening.json`);
    if (!m) return { ok: true, skipped: 'no evening post yet' };
    media = [m.video ? { type: 'video', media: `${R2()}/social/ig/${date}/${m.video}` } : { type: 'photo', media: `${R2()}/social/ig/${date}/${m.image}` }];
    caption = xCaption(m.caption); title = '❓ Tonight’s quiz for X (post the answer as a reply later)';
    if (m.type === 'finance') { caption = xCaption(`${m.x}\n\nMore, free: ${XLINK}`); title = `🎬 Tonight’s ${m.style === 'whatsnew' ? '' : 'finance '}film for X: ${m.title}`; }
  } else return { ok: false, error: 'unknown kind' };
  const key = `kit:xmedia:${kind}:${date}`;
  if (dry) return { ok: true, dry: true, kind, media: media.map((x) => x.media), caption };
  if (!(await claim(key, force))) return { ok: true, skipped: 'already sent' };
  try {
    await tg('sendMessage', { chat_id: chat, text: `${title}\nSave the ${media.length > 1 ? 'files' : 'file'} below, then tap Post on X and attach ${media.length > 1 ? 'them' : 'it'} (or schedule in X Pro).`, link_preview_options: { is_disabled: true } });
    if (media.length > 1) await tg('sendMediaGroup', { chat_id: chat, media });
    else if (media[0].type === 'video') await tg('sendVideo', { chat_id: chat, video: media[0].media, supports_streaming: true });
    else await tg('sendPhoto', { chat_id: chat, photo: media[0].media });
    await tgWithButtons(chat, caption, [{ text: '𝕏  Post on X', url: xIntent(caption) }]);
    return { ok: true, kind, sent: media.length };
  } catch (e) { await release(key); return { ok: false, kind, error: e.message }; }
}

async function deliverXSlot({ slot, date = istToday(), force = false, dry = false } = {}) {
  let xmedia = null;
  if (X_MEDIA_BY_SLOT[slot]) { try { xmedia = await sendXMedia(X_MEDIA_BY_SLOT[slot], { date, force, dry }); } catch (e) { xmedia = { ok: false, error: e.message }; } }
  let reddit = null;
  if (slot === 'replies') { try { reddit = await sendRedditDraft(date, { force, dry }); } catch (e) { reddit = { ok: false, error: e.message }; } }
  const s = await loadSocial(date);
  if (slot !== 'score' && !hasXPack(s)) return { ok: true, skipped: 'no X pack today yet' };
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram bot not set up' };
  const chat = await telegramChat();
  if (!chat) return { ok: false, skipped: 'telegram not paired yet' };
  const key = `kit:x:${slot}:${date}`;
  if (!dry && !(await claim(key, force))) return { ok: true, skipped: 'already sent' };
  const x = (s && s.xpack) || {};
  const send = (text, buttons) => (dry ? Promise.resolve({ text, buttons }) : buttons && buttons.length ? tgWithButtons(chat, text, buttons) : tg('sendMessage', { chat_id: chat, text: text.slice(0, 4096), link_preview_options: { is_disabled: true } }));
  const out = [];
  try {
    if (slot === 'thread') {
      const posts = x.thread.map((t) => tagLinks(t, 'x-thread'));
      if (!dry) { const ph = await storyPhoto(date, null, 1); await tgPicture(chat, ph && ph.url, picNote('thread’s first post', ph)); }
      out.push(await send(`🧵 Today’s X thread (${posts.length} posts)\nPost 1 with the button, then reply to your own post with 2, 3… in order.\n\n1/${posts.length}\n${posts[0]}`, [{ text: '𝕏  Post 1 on X', url: xIntent(posts[0]) }]));
      for (let i = 1; i < posts.length; i++) out.push(await send(`${i + 1}/${posts.length}\n${posts[i]}`));
      out.push(...(await sendNative(x, 0, send)));
      try { out.push(...(await sendQuizPack(date, send))); } catch (e) { /* the thread went out; the pack is extra */ }
    } else if (slot === 'replies' || slot === 'evening') {
      if (slot === 'evening') {
        const p2 = x.posts && x.posts[1];
        if (p2 && !dry) { const ph = await storyPhoto(date, null, 2); await tgPicture(chat, ph && ph.url, picNote('18:00 post', ph)); }
        if (p2) { const [t, link] = splitLink(tagLinks(p2.text || p2, 'x')); out.push(await send(`⏰ 18:00 post\n\n${t}${link ? `\n\nThen reply to your own post with:\n${link}` : ''}`, [{ text: '𝕏  Post on X', url: xIntent(t) }])); }
        out.push(...(await sendNative(x, 2, send)));
        if (x.poll && x.poll.question && Array.isArray(x.poll.options)) {
          out.push(await send(`📊 Today’s quiz as an X poll (in X: new post → the poll icon; 1 day)\n\n${x.poll.question}\n\n${x.poll.options.map((o, i) => `Option ${i + 1}: ${o}`).join('\n')}\n\nAt 19:00 or later, reply to your poll with the answer:\n${tagLinks(x.poll.answer || '', 'x-poll')}`));
        }
      }
      const r = x.replies || {};
      const target = replyTarget(date);
      const facts = (r.facts || []).slice(0, 10).map((f, i) => `${i + 1}. ${typeof f === 'string' ? f : f.fact}`).join('\n');
      const searches = (r.searches || []).slice(0, 5);
      out.push(await send(`💬 Reply round ${slot === 'replies' ? '1' : '2'} · today’s target: ${target} replies in total\nOpen a search, pick fresh posts from bigger accounts, and add one fact or angle. No links, no “great post”.${facts ? `\n\nFacts to use:\n${facts}` : ''}`,
        searches.map((q) => ({ text: `🔎 ${q}`, url: xSearch(q) }))));
      const hot = searches.slice(0, 2);
      if (hot.length) out.push(await send('🚆 Quote round · find a post under 2 hours old that is still climbing, and quote it with one sentence that works alone: a number, a story or "no, and here\'s why". Pick a side. Then stay for the replies.',
        hot.map((q) => ({ text: `🔥 ${q}`, url: xSearch(`${q} min_faves:50`) }))));
    } else if (slot === 'afternoon') {
      const p1 = x.posts && x.posts[0];
      if (!p1 && !(x.formats || [])[1]) return { ok: true, skipped: 'no afternoon post' };
      if (!p1) { out.push(...(await sendNative(x, 1, send))); return { ok: true, sent: out.length, ...(dry ? { preview: out } : {}) }; }
      const [t, link] = splitLink(tagLinks(p1.text || p1, 'x'));
      out.push(await send(`⏰ 15:00 · first check this morning's post. If it has 5x your usual views, skip this one and post a better V2 of it instead: add what the comments said was missing, say it's V2, and link it under the original.\n\nOtherwise post this:\n\n${t}${link ? `\n\nThen reply to your own post with:\n${link}` : ''}`, [{ text: '𝕏  Post on X', url: xIntent(t) }]));
      out.push(...(await sendNative(x, 1, send)));
    } else if (slot === 'score') {
      const sc = await xScore(date);
      const p = sc.plan, done = (k) => (p[k] === '1' ? '✅' : '⬜');
      const replies = parseInt(p.replies, 10) || 0;
      out.push(await send([`📈 Today on X (${date}, week ${planWeek(date)} of the plan)`,
        `From X to the site: ${sc.visits} visits (${sc.fresh} new) · ${sc.taps} “Get the app” taps`,
        `All app installs today: ${sc.installs}`, '',
        `${done('x')} morning post  ${done('thread')} thread  ${done('p1')} 15:00  ${done('p2')} 18:00  ${done('poll')} poll`,
        `💬 replies logged: ${replies} / ${replyTarget(date)}`, '',
        'Tick what you did and log followers and impressions (X › Premium/Analytics, or your profile) on the dashboard:'].join('\n') + (new Date(`${date}T12:00:00Z`).getUTCDay() === 6 ? (await backlinkNudge()) + '\n\n💰 Weekly money check: X Premium active · Creator Studio › Monetization: identity verified, payout account connected, eligibility (followers + verified impressions). Pin your four lines; repost them if they flopped.' : ''),
      [{ text: '📊 Open the dashboard', url: `${CANON}/growth.html#plan` }, { text: '🔗 Backlinks tab', url: `${CANON}/growth.html#bl` }]));
      if (new Date(`${date}T12:00:00Z`).getUTCDay() === 6) { try { out.push(...(await networkTemplate(date, send))); } catch (e) { /* extra */ } }
    }
    return { ok: true, sent: out.length, ...(dry ? { preview: out } : {}) };
  } catch (e) {
    if (!dry && !force) await release(key);
    return { ok: false, error: e.message };
  }
}

// ---- The daily quiz pack (owner, 2026-12-23: "share today's quiz ... over a whatsapp message, send it to telegram ...
// the daily X quiz to telegram, whatsapp format as well"): today's first question, ready for WhatsApp (channel, groups,
// a friend) and X, never with the answer. Sent in the 10:00 slot; share-kit.html's Quiz tab builds the same from the page.
const waShare = (text) => `https://wa.me/?text=${encodeURIComponent(toPublic(text))}`;
async function quizPack(date) {
  const { loadEdition, editionInfo } = require('./_edition');
  const html = await loadEdition('latest');
  if (!html || editionInfo(html).d !== date) return null;
  const m = /<script[^>]*id="quiz-data"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  let qs = []; try { qs = m ? (JSON.parse(m[1]).questions || []) : []; } catch (e) { qs = []; }
  const q = qs[0];
  if (!q || !q.q || !Array.isArray(q.options)) return null;
  const L = 'ABCD';
  const opts = q.options.map((o, i) => `${L[i]}) ${o}`).join('\n');
  const link = (src) => `${SITE_URL}/?quiz=1&src=${src}`;
  return {
    n: qs.length,
    wa: `🧠 *Today’s 1-minute news quiz*\n\nQ1. ${q.q}\n\n${opts}\n\nThink you know? Play all ${qs.length} questions (+ today’s Hour Word) and send me your score 👇\n${link('wa-quiz')}`,
    waGroup: `Quiz time, group 🧠 ${qs.length} questions on today’s news, about a minute.\n\nFirst one: ${q.q}\n\nPlay here and post your score in the chat. Let’s see who reads the news 😄\n${link('wa-group-quiz')}`,
    x: `Today’s 1-minute news quiz.\n\nQ1: ${q.q}\n\n${opts}\n\nReply with your answer before you check.`.slice(0, 280),
    xReply: `All ${qs.length} questions + the answer: ${link('x-quiz')}`,
  };
}
async function sendQuizPack(date, send) {
  const p = await quizPack(date);
  if (!p) return [];
  const out = [];
  out.push(await send(`🧠 Quiz pack 1/3 · WhatsApp (channel, status or a friend). No answer in it.\n\n${p.wa}`, [{ text: '🟢 Send on WhatsApp', url: waShare(p.wa) }]));
  out.push(await send(`🧠 Quiz pack 2/3 · WhatsApp groups (friends, batch, office)\n\n${p.waGroup}`, [{ text: '🟢 Send to a group', url: waShare(p.waGroup) }]));
  out.push(await send(`🧠 Quiz pack 3/3 · X post (native, link in your own reply)\n\n${p.x}\n\nThen reply to your own post with:\n${p.xReply}`, [{ text: '𝕏  Post on X', url: xIntent(p.x) }]));
  out.push(...(await sendGamesPack(send)));
  return out;
}
// The daily word game, its own post and link (owner, 2026-12-24: "separate links and posts ... on telegram"; Headline
// Shuffle removed 2026-12-25). No answer: the word is picked on the phone, so this only describes the game.
const gameLink = (g, src) => `${SITE_URL}/?quiz=1&g=${g}&src=${src}`;
function gamesPack() {
  return [
    { id: 'word', name: 'The Hour Word', icon: '🔤',
      wa: `🔤 *The Hour Word*\n\nGuess today’s five-letter word about money, markets or tech in six tries. Same word for everyone today, a new one tomorrow.\n\nPlay and send me your squares 🟪🟨⬜ 👇\n${gameLink('word', 'wa-word')}`,
      x: 'Today’s Hour Word is up 🔤\n\nOne five-letter word about money, markets or tech. Six tries. Same word for everyone.\n\nPost your squares below 🟪🟨⬜',
      xReply: `Play: ${gameLink('word', 'x-word')}` },
  ];
}
async function sendGamesPack(send) {
  const out = [];
  for (const g of gamesPack()) {
    out.push(await send(`🎮 Today’s word game · ${g.name}\nIts own link: ${gameLink(g.id, `tg-${g.id}`)}\n\nWhatsApp:\n${g.wa}\n\nX post (link in your own reply):\n${g.x}\n\nThen reply with:\n${g.xReply}`,
      [{ text: '🟢 Send on WhatsApp', url: waShare(g.wa) }, { text: '𝕏  Post on X', url: xIntent(g.x) }]));
  }
  return out;
}
// One evergreen template a week for the owner's own network (social/templates.json), Saturdays with the score message.
async function networkTemplate(date, send) {
  let d; try { d = await (await fetch(`${CANON}/social/templates.json`, { cache: 'no-store' })).json(); } catch (e) { return []; }
  const list = (d && d.templates) || [];
  if (!list.length) return [];
  const week = Math.floor(Date.parse(date + 'T00:00:00Z') / (7 * 864e5));
  const t = list[week % list.length];
  let learn = null; try { const a = await (await fetch(`${CANON}/learn/index.json`)).json(); learn = a && a[0]; } catch (e) { /* none */ }
  const fill = (s, ch) => String(s || '').replace(/\{learn_title\}/g, learn ? learn.title : '').replace(/\{link\}/g, `${SITE_URL}${(t.link || '/').replace('{learn_url}', learn ? `/learn/${learn.slug}.html` : '/learn/')}${(t.link || '').indexOf('?') >= 0 ? '&' : '?'}src=tpl-${t.id}-${ch}`);
  const wa = fill(t.wa, 'wa'), x = fill(t.x, 'x'), li = fill(t.li, 'li');
  return [await send(`📣 This week’s share for your network · ${t.title}\nWhen: ${t.when}\n\nWhatsApp:\n${wa}\n\nX:\n${x}\n(reply: ${fill(t.xReply, 'x')})\n\nLinkedIn (as a reader):\n${li}\n\nMore templates: share kit → Templates.`,
    [{ text: '🟢 WhatsApp', url: waShare(wa) }, { text: '𝕏  Post', url: xIntent(x) }, { text: '🧰 Share kit', url: `${CANON}/share-kit.html#templates` }])];
}

// ---- Channel numbers (growth.html's Channels tab) ----
// Telegram: the public channel's subscriber count (the bot posts there, so it can read it; per-post views aren't available to
// bots). Instagram: followers, posts, and each recent Reel's likes / comments, plus views / reach / shares / saves when the
// token carries the instagram_manage_insights permission (otherwise insights: 'no permission').
async function channelStats() {
  const out = { at: new Date().toISOString() };
  if (process.env.TELEGRAM_BOT_TOKEN) {
    const chat = process.env.TELEGRAM_CHAT_ID || '@thehourbrief';
    const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/getChatMemberCount?chat_id=${encodeURIComponent(chat)}`, { signal: AbortSignal.timeout(8000) }).then((x) => x.json()).catch(() => null);
    out.telegram = r && r.ok ? { members: r.result } : { error: (r && r.description) || 'unreachable' };
  }
  const raw = ((await kv(['GET', 'ig:auth'])) || {}).result;
  if (raw) {
    try {
      const a = JSON.parse(raw), host = `https://${a.host || 'graph.instagram.com'}`;
      const g = async (p, params) => { const r = await fetch(`${host}${p}?${new URLSearchParams({ ...params, access_token: a.token })}`, { signal: AbortSignal.timeout(10000) }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j; };
      const acct = await g(`/${a.userId}`, { fields: 'username,followers_count,media_count' });
      const media = await g(`/${a.userId}/media`, { fields: 'id,timestamp,like_count,comments_count,permalink,media_product_type', limit: '12' });
      let insights = 'ok';
      const reels = [];
      for (const m of media.data || []) {
        const row = { date: (m.timestamp || '').slice(0, 10), likes: m.like_count || 0, comments: m.comments_count || 0, url: m.permalink };
        if (insights === 'ok') {
          try {
            const ins = await g(`/${m.id}/insights`, { metric: 'views,reach,shares,saved' });
            for (const d of ins.data || []) row[d.name] = (d.values && d.values[0] && d.values[0].value) || d.total_value && d.total_value.value || 0;
          } catch (e) { insights = /permission/i.test(e.message) ? 'no permission' : e.message; }
        }
        reels.push(row);
      }
      out.instagram = { account: acct.username, followers: acct.followers_count, posts: acct.media_count, insights, reels };
    } catch (e) { out.instagram = { error: e.message }; }
  }
  // Substack (2026-11-22): no official API, but every publication's post list (likes, comments, restacks per post) and the
  // profile's follower count are public, read-only JSON. Subscribers are not public: the owner logs them (plan:<date> substack).
  try {
    const pub = String(process.env.SUBSTACK_URL || 'https://thehourbrief.substack.com').replace(/\/+$/, '');
    const handle = process.env.SUBSTACK_HANDLE || 'thehourbrief';
    const ua = { 'User-Agent': 'Mozilla/5.0 (compatible; TheHourBrief-stats/1.0)' };
    const [arch, prof] = await Promise.all([
      fetch(`${pub}/api/v1/archive?sort=new&limit=12`, { headers: ua, signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`https://substack.com/api/v1/user/${encodeURIComponent(handle)}/public_profile`, { headers: ua, signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    const list = arch && (Array.isArray(arch) ? arch : arch.posts);
    if (list) {
      out.substack = {
        url: pub, followers: prof && prof.followerCount != null ? prof.followerCount : null,
        items: list.map((p) => ({ date: String(p.post_date || '').slice(0, 10), title: p.title, url: p.canonical_url, likes: p.reaction_count || 0, comments: (p.comment_count || 0), restacks: p.restacks || 0, words: p.wordcount || 0 })),
      };
    } else out.substack = { url: pub, error: 'could not read the publication' };
  } catch (e) { out.substack = { error: e.message }; }
  return out;
}
// Once a day (the 19:00 slot): keep the day's numbers for the trend lines.
async function snapshotChannels(date = istToday()) {
  const st = await channelStats();
  const f = [];
  if (st.telegram && st.telegram.members != null) f.push('tg', String(st.telegram.members));
  const ig = st.instagram;
  if (ig && ig.followers != null) {
    f.push('ig_followers', String(ig.followers), 'ig_posts', String(ig.posts));
    const sum = (k) => (ig.reels || []).reduce((n, r) => n + (Number(r[k]) || 0), 0);
    f.push('ig_likes', String(sum('likes')), 'ig_comments', String(sum('comments')));
    if (ig.insights === 'ok') f.push('ig_views', String(sum('views')), 'ig_reach', String(sum('reach')));
  }
  const ss = st.substack;
  if (ss && ss.items) {
    const sum = (k) => ss.items.reduce((n, r) => n + (Number(r[k]) || 0), 0);
    f.push('ss_posts', String(ss.items.length), 'ss_likes', String(sum('likes')), 'ss_comments', String(sum('comments')), 'ss_restacks', String(sum('restacks')));
    if (ss.followers != null) f.push('ss_followers', String(ss.followers));
  }
  if (f.length) { await kv(['HSET', `chan:${date}`, ...f]); await kv(['EXPIRE', `chan:${date}`, String(400 * 86400)]); }
  return { ok: true, saved: f.length / 2, telegram: st.telegram, instagram: ig && { followers: ig.followers, insights: ig.insights, error: ig.error } };
}

// `only` limits a run to one channel (e.g. resending just the WhatsApp pick by hand with force).
// The day's vertical video (made by .github/workflows/short.yml from the morning recording), sent to the owner to post as a
// YouTube Short, an Instagram Reel or a WhatsApp status. Not there yet (the recording or the video is still being made): not
// sent, so a later run of the kit today tries again.
const SHORTS_BASE = 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev/shorts';
async function toTelegramShort(s, l) {
  const chat = await telegramChat();
  if (!chat || !process.env.TELEGRAM_BOT_TOKEN) return { ok: false, skipped: 'telegram not paired' };
  const r = await fetch(`${SHORTS_BASE}/${s.date}.json`, { cache: 'no-store', signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!r || !r.ok) return { ok: false, skipped: 'no short for today yet' };
  const v = await r.json();
  const caption = [`🎬 Today’s Short / Reel (${Math.round(v.duration)}s): post it to YouTube Shorts, Instagram Reels or your WhatsApp status.`,
    '', `YouTube title: ${v.youtube.title}`, '', `Captions to copy (YouTube, Instagram, WhatsApp): ${l.kit}#short`].join('\n');
  await tg('sendVideo', { chat_id: chat, video: `${SHORTS_BASE}/${s.date}.mp4`, caption: caption.slice(0, 1024), supports_streaming: true, width: 1080, height: 1920 });
  return { ok: true, duration: v.duration };
}

async function deliverKit({ date = istToday(), force = false, dry = false, only = null, memberPosted = false } = {}) {
  const s = await loadSocial(date);
  if (!s) return { ok: false, date, skipped: 'no social post for this date yet' };
  const l = links(s);
  if (dry) return { ok: true, dry: true, date, social: s, links: l };
  const result = { ok: true, date };
  for (const [name, fn] of [['telegram', toTelegram], ['telegramWhatsApp', toTelegramWhatsApp], ['telegramPost', toTelegramPost], ['telegramLeaders', toTelegramLeaders], ['telegramShort', toTelegramShort], ['telegramX', toTelegramX], ['telegramWeekly', toTelegramWeekly], ['telegramAI', toTelegramAI], ['ownerPush', toOwnerPush]]) {
    if (only && name !== only) continue;
    const key = `kit:${name}:${date}`;
    if (!(await claim(key, force))) { result[name] = { ok: true, skipped: 'already sent' }; continue; }
    try {
      result[name] = await fn(s, l, { memberPosted });
    } catch (e) {
      result[name] = { ok: false, error: e.message };
    }
    // Not sent (not set up yet, or failed): free the slot so a later cron run can still send it today. A forced
    // (by-hand) send that worked still counts as today's, so the scheduled run doesn't send it again.
    if (!result[name].ok && !force) await release(key);
    if (force && result[name].ok && !result[name].skipped) await kv(['SET', key, '1', 'EX', DEDUPE_TTL]).catch(() => {});
  }
  return result;
}

// ---- The owner's daily market review (the site says Milind reads the Stock Market section after it publishes) ----
// A push to the owner's phone, opening today's Stock Market section, once today's edition is live. Sent at most once a day;
// if the edition isn't out yet when it runs, nothing is claimed, so a later run (the digest slots) sends it.
async function sendReviewReminder({ force = false, dry = false } = {}) {
  const date = istToday();
  const { loadEdition, editionInfo } = require('./_edition');
  const info = editionInfo(await loadEdition('latest'), 160);
  if (info.d !== date) return { ok: false, skipped: `today's edition (${date}) is not live yet` };
  const payload = { title: `Market review: Edition ${info.n}`, body: info.lanes.mkt ? `Check today's Stock Market section. ${info.lanes.mkt}`.slice(0, 180) : 'Check today’s Stock Market section.', url: `${CANON}/archive/${date}.html#mkt` };
  if (dry) return { ok: true, dry: true, date, payload };
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
  const tokens = await ownerTokens();
  if (!tokens.length) return { ok: false, skipped: 'owner phone not paired' };
  const key = `kit:review:${date}`;
  if (!(await claim(key, force))) return { ok: true, skipped: 'already sent today' };
  try {
    const out = await sendToTokens(tokens, { ...payload, kind: 'owner' });
    if (!out.successCount && !force) await release(key);
    return { ok: out.successCount > 0, date, ...out };
  } catch (e) { if (!force) await release(key); return { ok: false, error: e.message }; }
}

// ---- The second daily push, to every app user ----
// The morning push (9:30, retried 10:00): the post kit's hook, opening its story. Without a kit yet, the AI lane's line.
// One-off news for app users, sent as that day's morning push instead of the usual headline (owner, 2026-11-22: "send a
// PN that a new version of the app is live"). The new features are in the app already: it loads the site, so nobody
// has to update from the store to see them.
const ANNOUNCE = {
  '2026-11-24': { title: 'A new version of The Hour Brief is here ✨', body: 'Badges and a streak flame that grows, leagues for your office or college, a Sunday recap and a cleaner app. Today’s brief is ready too.' },
};
const TEASES = [
  'What happened, why it matters and what to watch. A 2-minute read, then the rest of today’s brief.',
  'The story everyone will be talking about today, explained in 2 minutes. Tap to read.',
  'Here’s what it means for you, in 2 minutes. Plus today’s quiz.',
];
function teaseBody(d) { return TEASES[(parseInt(String(d.date || '').slice(-2), 10) || 0) % TEASES.length]; }
async function morningPushPayload(d) {
  const a = ANNOUNCE[d.date];
  if (a) return { title: a.title, body: a.body, url: d.editionUrl };
  const s = await loadSocial(d.date);
  // Tease, don't tell (owner, 2026-12-12: ~1% of morning pushes were opened). The kit's body gave the whole story away
  // ("Anthropic moved its risk rating… delayed to January"), so there was nothing left to tap for. The hook stays as the
  // title (with the story's picture, _push.js); the body now promises what's behind the tap.
  if (s && s.push && s.push.title && s.push.body) return { title: s.push.title.slice(0, 65), body: teaseBody(d), url: links(s).story };
  const line = String((d.lanes && (d.lanes.mkt || d.lanes.ai)) || '').replace(/^Today’s \w+ story is /, '');
  return { title: 'Today’s brief is out', body: (line.charAt(0).toUpperCase() + line.slice(1)).slice(0, 150).replace(/\s+\S*$/, '…'), url: d.editionUrl };
}

// The evening push (18:00): today's quiz as a teaser (its first question), opening the quiz. A second, different reason to
// come back. Falls back to the post kit's hook if the edition has no quiz.
async function sendInsightPush({ date = istToday(), force = false, dry = false } = {}) {
  const s = await loadSocial(date);
  let payload = null;
  try {
    const { loadEdition, editionInfo } = require('./_edition');
    const html = await loadEdition('latest');
    if (html && editionInfo(html).d === date) {
      const m = /<script[^>]*id="quiz-data"[^>]*>([\s\S]*?)<\/script>/.exec(html);
      const qs = m ? (JSON.parse(m[1]).questions || []) : [];
      if (qs[0] && qs[0].q) payload = { title: `Today’s quiz: ${qs.length} questions, 1 minute`, body: qs[0].q.slice(0, 170), url: `${CANON}/archive/${date}.html#quiz` };
    }
  } catch (e) { payload = null; }
  if (!payload && s && s.push && s.push.title && s.push.body) payload = { title: s.push.title.slice(0, 65), body: s.push.body.slice(0, 180), url: links(s).story };
  if (!payload) return { ok: false, date, skipped: 'no quiz or post kit for this date yet' };
  // Who gets what (owner, 2026-11-22: "push notifications for users to try the quiz on a daily basis"). From the app's own
  // reports (quiz:last = each phone's last played edition and streak, quiz:done:<date> = phones that played today):
  //   played today ................ nothing
  //   played yesterday ............ "your peers are catching up" with real counts (2026-12-19), then 21:00 last call
  //   played before, not yesterday  "Pick your streak back up"
  //   no play reported ............ "Start your streak today" (plays were reported from 21 Nov 2026, so some may have played before)
  //   a phone we can't match ...... today's quiz, as before (tokens registered before the app sent its device id)
  const yesterday = new Date(Date.parse(date + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  const pairsOf = (r) => { const a = (r && r.result) || [], o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
  const [tokens, last, devTok, done, gdone] = await Promise.all([allTokens(), kv(['HGETALL', 'quiz:last']), kv(['HGETALL', 'push:device-token']), kv(['SMEMBERS', `quiz:done:${date}`]), kv(['SMEMBERS', `games:done:${date}`])]);
  const L = pairsOf(last), T = pairsOf(devTok), D = new Set((done && done.result) || []), G = new Set((gdone && gdone.result) || []);
  const devOf = {};
  for (const [dev, tok] of Object.entries(T)) devOf[tok] = dev;
  const q1 = /^Today’s quiz/.test(payload.title) ? payload.body : '';     // the first question, when today has a quiz
  const groups = {
    lapsed: { payload: { title: 'Pick your streak back up 🔥', body: (q1 ? `Today’s quiz takes a minute. First question: ${q1}` : 'Today’s quiz takes a minute: five questions on the morning’s news.').slice(0, 180), url: payload.url }, tokens: [] },
    fresh: { payload: { title: 'Start your streak today 🔥', body: (q1 ? `One minute, five questions on today’s news, and your first badge. First question: ${q1}` : 'One minute, five questions on today’s news, and your first badge.').slice(0, 180), url: payload.url }, tokens: [] },
    other: { payload, tokens: [] },
  };
  const P = peerCounts(L, date);
  const group = (key, copy) => (groups[key] = groups[key] || { payload: { url: payload.url, ...copy }, tokens: [] });
  let skippedPlayed = 0, skippedStreak = 0;
  for (const tok of tokens) {
    const dev = devOf[tok];
    if (!dev) { groups.other.tokens.push(tok); continue; }
    if (D.has(dev)) {          // quiz done today: The Hour Word, unless it's done too (2026-12-23)
      if (G.has(dev)) { skippedPlayed++; continue; }
      group('games', { url: `${CANON}/?quiz=1&g=word&src=push-games`, title: 'Quiz done ✅ Now today’s word 🔤', body: 'The Hour Word: guess today’s five-letter money word in six tries. Beat your friends’ squares.' }).tokens.push(tok);
      continue;
    }
    const lastDate = String(L[dev] || '').split('|')[0];
    const lastN = +String(L[dev] || '').split('|')[1] || 1;
    if (lastDate === yesterday) { group(`streak${lastN}`, urgencyCopy('evening', { n: lastN, k: P.caughtUp(lastN), played: P.playedToday, date })).tokens.push(tok); continue; }
    if (lastDate && lastN >= 3) { group(`lapsed${lastN}`, urgencyCopy('lapsed', { n: lastN, played: P.playedToday })).tokens.push(tok); continue; }
    // no streak worth naming: today's kind of nudge from the cycle (identity, the quiz's first question, or the top story)
    const t = identityFor(dev, date).type;
    let nc;
    if (t === 'question' && q1) nc = { kind: 'nudge_question', title: 'Can you answer this? 🤔', body: `${q1} Five questions on today’s news, one minute.`.slice(0, 180), url: withSrc(payload.url, 'push-nudge_question') };
    else if (t === 'story' && s && s.push && s.push.title && s.push.body) nc = { kind: 'nudge_story', title: s.push.title.slice(0, 65), body: s.push.body.slice(0, 180), url: withSrc(links(s).story, 'push-nudge_story') };
    else { const ic = identityCopy(dev, date, { quiz: 1 }); nc = { kind: ic.kind, title: ic.title, body: ic.body, url: withSrc(`${CANON}/?brief=1`, `push-${ic.kind}`) }; }
    const g = group(nc.kind, { title: nc.title, body: nc.body, url: nc.url });
    g.kind = nc.kind; g.tokens.push(tok);
  }
  const plan = Object.entries(groups).map(([k, g]) => ({ group: k, phones: g.tokens.length, title: g.payload.title, body: g.payload.body }));
  if (dry) return { ok: true, dry: true, date, payload, plan, skippedPlayed, skippedStreak };
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
  if (!tokens.length) return { ok: true, skipped: 'no registered devices' };
  const key = `push:insight-sent:${date}`;
  if (!(await claim(key, force))) return { ok: true, skipped: 'already pushed', date };
  try {
    let successCount = 0, failureCount = 0;
    for (const g of Object.values(groups)) {
      if (!g.tokens.length) continue;
      const r = await sendToTokens(g.tokens, { ...g.payload, kind: g.kind || ((k) => (/^streak/.test(k) ? 'streak' : k === 'games' ? 'games' : 'quiz'))(Object.keys(groups).find((x) => groups[x] === g) || '') });
      successCount += r.successCount || 0; failureCount += r.failureCount || 0;
    }
    if (force) await kv(['SET', key, '1', 'EX', DEDUPE_TTL]).catch(() => {});
    return { ok: true, date, successCount, failureCount, plan, skippedPlayed, skippedStreak };
  } catch (e) {
    if (!force) await release(key);
    return { ok: false, error: 'push send failed', detail: e.message };
  }
}

// ---- "Keep your streak" (21:00 IST): only phones that played yesterday's quiz and not today's ----
// quiz.js reports each phone's last played edition and streak (quiz:last, quiz:done:<date>, via api/track.js); the
// phone's push token comes from push:device-token. One push per phone, worded with its own streak.
// "Update the app" push (2026-12-06): to phones whose app (device:version, from the launch ping) is older than the
// version live in its store. iPhone: the App Store's own listing; Android: app-version.json once Play has approved
// (live: true). At most twice per release per phone (day 0, then 5 days later), opening the store page. Runs before
// the reminder nudge in the same morning slot, which then skips the phones nudged here.
const newerVer = (a, b) => { const x = String(a || '').split('.'), y = String(b || '').split('.'); for (let k = 0; k < Math.max(x.length, y.length); k++) { const p = +x[k] || 0, q = +y[k] || 0; if (p !== q) return p > q; } return false; };
async function latestVersions() {
  const out = {};
  try { const c = await (await fetch(`${CANON}/app-version.json`, { cache: 'no-store' })).json(); if (c.android && c.android.live) out.android = c.android.version; if (c.ios && c.ios.live) out.ios = c.ios.version; } catch (e) { /* none */ }
  try { const d = await (await fetch('https://itunes.apple.com/lookup?bundleId=app.thehourbrief&country=in')).json(); const v = d && d.results && d.results[0] && d.results[0].version; if (v) out.ios = v; } catch (e) { /* the file's */ }
  return out;
}
async function sendUpdateNudge({ date = istToday(), force = false, dry = false } = {}) {
  const once = `update:nudge:sent:${date}`;
  if (!force && !dry && (await kv(['GET', once]).catch(() => null) || {}).result) return { ok: true, skipped: 'already sent today', date };
  const hash = async (k) => { const a = ((await kv(['HGETALL', k]).catch(() => null)) || {}).result || []; const o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
  const [latest, ver, pf, tokens, sent] = await Promise.all([latestVersions(), hash('device:version'), hash('device:platform'), hash('push:device-token'), hash('update:nudge')]);
  const day = (d) => Date.parse(d + 'T00:00:00Z');
  const due = { ios: [], android: [] };
  for (const [dev, v] of Object.entries(ver)) {
    const p = pf[dev], want = latest[p];
    if (!want || !tokens[dev] || !newerVer(want, v)) continue;
    const [forVer, n, last] = String(sent[dev] || '').split('|'), count = forVer === want ? (+n || 0) : 0;
    if (count >= 2) continue;
    if (count === 1 && (!last || (day(date) - day(last)) / 864e5 < 5)) continue;
    due[p].push([dev, count, want]);
  }
  const total = due.ios.length + due.android.length;
  if (dry) return { ok: true, dry: true, date, latest, due: { ios: due.ios.length, android: due.android.length }, reported: Object.keys(ver).length };
  const res = {};
  for (const p of ['ios', 'android']) {
    if (!due[p].length) continue;
    const r = await sendToTokens(due[p].map(([dev]) => tokens[dev]), {
      kind: 'update',
      title: 'Your morning, in 7 minutes ⏱',
      body: `Version ${latest[p]} turns the morning notification into a countdown: the brief, the quiz and The Hour Word before it ends. Tap to update.`,
      url: p === 'ios' ? 'https://apps.apple.com/app/id6817195056' : 'https://play.google.com/store/apps/details?id=app.thehourbrief',
    });
    res[p] = { sent: r.successCount, failed: r.failureCount };
    await Promise.all(due[p].map(([dev, count, want]) => kv(['HSET', 'update:nudge', dev, `${want}|${count + 1}|${date}`]).catch(() => null)));
  }
  await kv(['SET', once, String(total), 'EX', String(2 * 86400)]).catch(() => null);
  return { ok: true, date, latest, ...res, nudged: [...due.ios, ...due.android].map(([dev]) => dev) };
}

// "The new widget is live" push (2026-12-13): once, to phones already on the widget version (1.1.9+), opening Home on the
// widget card (/?widget=1). Phones still on an older app get the update push instead (it leads with the widget).
const WIDGET_VER = '1.1.9';
async function sendWidgetNudge({ date = istToday(), force = false, dry = false, skip = [] } = {}) {
  const once = `widget:nudge:sent:${date}`;
  if (!force && !dry && (await kv(['GET', once]).catch(() => null) || {}).result) return { ok: true, skipped: 'already sent today', date };
  const hash = async (k) => { const a = ((await kv(['HGETALL', k]).catch(() => null)) || {}).result || []; const o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
  const [ver, tokens, sent, pf, latest] = await Promise.all([hash('device:version'), hash('push:device-token'), hash('widget:nudge'), hash('device:platform'), latestVersions()]);
  // a platform starts only once its store has the widget version live (iPhone: the App Store listing; Android: app-version.json)
  const open = (p) => !!latest[p] && !newerVer(WIDGET_VER, latest[p]);
  const due = Object.entries(ver).filter(([dev, v]) => tokens[dev] && !sent[dev] && skip.indexOf(dev) < 0 && open(pf[dev]) && !newerVer(WIDGET_VER, v)).map(([dev]) => dev);
  const payload = { kind: 'widget', title: 'The new widget is live', body: 'Put today’s top story, Listen and the quiz on your home screen. Tap to set it up in seconds.', url: `${CANON}/?widget=1&src=push-widget` };
  if (dry) return { ok: true, dry: true, date, due: due.length, payload };
  if (!due.length) return { ok: true, skipped: 'nobody due', date, nudged: [] };
  const r = await sendToTokens(due.map((dev) => tokens[dev]), payload);
  await Promise.all(due.map((dev) => kv(['HSET', 'widget:nudge', dev, date]).catch(() => null)));
  await kv(['SET', once, String(due.length), 'EX', String(2 * 86400)]).catch(() => null);
  return { ok: true, date, due: due.length, sent: r.successCount, failed: r.failureCount, nudged: due };
}

// "Set your morning reminder" push (2026-12-06): only to phones that told us their daily reminder is off
// (reminder:on, from capacitor-bridge.js); phones that haven't reported are skipped, so nobody who set it is nagged.
// At most 3 times per phone, spaced day 0, day 4, day 11, and never once it's on. Opens the app on the reminder setup
// (?remind=1). Runs with the morning Instagram slot (09:45 IST, retried 11:45), once a day.
const NUDGE_GAPS = [0, 4, 7];             // days since the previous nudge before the next (1st, 2nd, 3rd)
async function sendReminderNudge({ date = istToday(), force = false, dry = false, skip = [] } = {}) {
  const once = `reminder:nudge:sent:${date}`;
  if (!force && !dry && (await kv(['GET', once]).catch(() => null) || {}).result) return { ok: true, skipped: 'already sent today', date };
  const hash = async (k) => { const a = ((await kv(['HGETALL', k]).catch(() => null)) || {}).result || []; const o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
  const [state, tokens, sent] = await Promise.all([hash('reminder:on'), hash('push:device-token'), hash('reminder:nudge')]);
  const day = (d) => Date.parse(d + 'T00:00:00Z');
  const due = [];
  for (const [dev, v] of Object.entries(state)) {
    if (!/^0\|/.test(v) || !tokens[dev] || skip.indexOf(dev) >= 0) continue;   // reminder on, no push token, or nudged to update today
    const [n, last] = String(sent[dev] || '0|').split('|'), count = +n || 0;
    if (count >= NUDGE_GAPS.length) continue;
    if (count > 0 && (!last || (day(date) - day(last)) / 864e5 < NUDGE_GAPS[count])) continue;
    due.push([dev, count]);
  }
  if (!due.length) { if (!dry) await kv(['SET', once, '0', 'EX', String(2 * 86400)]).catch(() => null); return { ok: true, skipped: 'nobody due', date, reported: Object.keys(state).length }; }
  const payload = {
    kind: 'reminder',
    title: 'Get the brief at 7, every morning',
    body: 'Set a daily reminder and today’s edition will be waiting when you wake up. It takes five seconds.',
    url: `${CANON}/?remind=1&src=push-reminder`,
  };
  if (dry) return { ok: true, dry: true, date, due: due.length, payload };
  const r = await sendToTokens(due.map(([dev]) => tokens[dev]), payload);
  await Promise.all(due.map(([dev, count]) => kv(['HSET', 'reminder:nudge', dev, `${count + 1}|${date}`]).catch(() => null)));
  await kv(['SET', once, String(due.length), 'EX', String(2 * 86400)]).catch(() => null);
  return { ok: true, date, due: due.length, sent: r.successCount, failed: r.failureCount };
}

// ---- Urgency copy from real counts (owner, 2026-12-19: "FOMO pushes", "say your peers are catching up") ----
// Every number is counted from quiz:last / quiz:done:<date>; small counts fall back to the clock, never to a made-up crowd.
// Two wordings each, alternating by day so the same line doesn't repeat every evening.
function peerCounts(L, date) {
  const today = [];                       // streaks of phones that played today
  for (const v of Object.values(L)) { const [d, n] = String(v).split('|'); if (d === date) today.push(+n || 1); }
  return { playedToday: today.length, caughtUp: (n) => today.filter((m) => m >= n).length };
}
// ---- Identity nudges (owner, 2026-12-26: "push notifications which speak in terms of intent: the identity the user wants
// to build: learned, professional, informed with friends circle, office groups ... in positive or negative ways") ----
// Each phone gets one identity and one framing per day, rotating (by device and date) so every reader sees all four over
// a few days and both a gain and a loss framing. Used where we invite someone back (18:00 for phones with no quiz streak
// to protect, 21:00 reading-streak last call); never more pushes than before. No invented numbers or claims about others.
// Opens are counted per identity and framing (kind id_<theme>_<g|l>, pushstats) so the copy that works can win later.
const IDENTITIES = {
  learned: {
    g: ['Sharper than yesterday 🧠', 'Curious people keep up a little every day. Today’s brief takes 7 minutes.'],
    l: ['Don’t let today go by unread', 'The news moved on today. 7 minutes and you’re caught up, not guessing.'],
    streak: { g: (n) => `${n} days of learning something new. Today’s brief keeps the run going.`, l: (n) => `Skip today and your ${n}-day run resets at midnight. 7 minutes keeps it.` },
  },
  pro: {
    g: ['Walk into tomorrow prepared 💼', 'Know what moved in AI, business and markets before your next meeting.'],
    l: ['Don’t be the one who missed it at work', 'Someone will bring up today’s news tomorrow. 7 minutes and you’ll know the story.'],
    streak: { g: (n) => `${n} days of showing up informed at work. Keep it going tonight.`, l: (n) => `Miss today and the ${n}-day run resets. Tomorrow’s meetings won’t wait.` },
  },
  friends: {
    g: ['Be the one who knows 💬', 'When today’s news comes up with friends, have the story and the why behind it.'],
    l: ['Your friends will be talking about it', 'Today’s biggest stories in 7 minutes, so you’re not the one catching up.'],
    streak: { g: (n) => `${n} days of being the one who knows. Today’s brief keeps it that way.`, l: (n) => `Your ${n}-day run ends at midnight. Don’t be the one catching up tomorrow.` },
  },
  office: {
    g: ['Bring something to the team chat 🏢', 'One sharp point from today’s brief is all it takes to stand out tomorrow.'],
    l: ['Don’t walk into the office behind', 'The tech, business and market news your colleagues will mention, in 7 minutes.'],
    streak: { g: (n) => `${n} days ahead of the office chatter. Keep the run going tonight.`, l: (n) => `Your ${n}-day run resets at midnight. Stay the one your team asks.` },
  },
};
const ID_KEYS = Object.keys(IDENTITIES);
// Kept generic (owner, 2026-12-26: "keep it generic and cycle between different types of nudges"): no reader picks an
// identity; each phone cycles through six kinds of 6 PM nudge, one a day: the four identities, today's first quiz question
// (curiosity) and today's top story (the post kit's push line).
const NUDGE_CYCLE = [...ID_KEYS, 'question', 'story'];
function identityFor(dev, date) {
  let h = 0; for (const ch of String(dev || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const day = Math.floor(Date.parse(String(date) + 'T00:00:00Z') / 864e5) || 0;
  return { theme: ID_KEYS[(h + day) % ID_KEYS.length], frame: ((h >> 3) + day) % 2 ? 'l' : 'g', type: NUDGE_CYCLE[(h + day) % NUDGE_CYCLE.length] };
}
function identityCopy(dev, date, { quiz = '', streak = 0 } = {}) {
  const { theme, frame } = identityFor(dev, date), I = IDENTITIES[theme];
  if (streak) return { theme, frame, kind: `id_${theme}_${frame}`, title: `Keep your ${streak}-day reading streak 📖`, body: I.streak[frame](streak) };
  const [title, body] = I[frame];
  return { theme, frame, kind: `id_${theme}_${frame}`, title, body: (quiz ? `${body} Then today’s quiz: one minute.` : body).slice(0, 180) };
}

function urgencyCopy(kind, { n = 0, k = 0, played = 0, date = '' }) {
  const alt = (+String(date).slice(8, 10) || 0) % 2;
  const days = n === 1 ? '1-day' : `${n}-day`;
  if (kind === 'evening') {
    if (k >= 3) return alt ? { title: `${k} readers just matched your ${days} streak 👀`, body: 'Your peers are catching up. 5 questions keeps you ahead.' }
      : { title: `Your peers are catching up: ${k} readers on ${n}+ days`, body: 'Play today’s quiz to stay ahead. About a minute.' };
    if (played >= 5) return alt ? { title: `🔥 Day ${n + 1} is waiting`, body: `${played} readers have already played today. Your streak is next.` }
      : { title: `${played} readers played today. Have you?`, body: `Keep your ${days} streak alive: 5 questions, about a minute.` };
    return { title: `Your ${days} streak needs today’s quiz 🔥`, body: '5 questions, about a minute. It resets at midnight.' };
  }
  if (kind === 'lastcall') {
    const tail = k >= 3 ? `${k} readers already matched it today.` : 'It resets at midnight.';
    return alt ? { title: `⏳ 3 hours left for your ${days} streak`, body: `${tail} 5 questions keeps it alive.` }
      : { title: `Last call: your ${days} streak ends at midnight`, body: `${tail} One minute is all it takes.` };
  }
  if (kind === 'lapsed') {
    if (n >= 3) return { title: `Your ${n}-day run ended. Start a new one 🔥`, body: played >= 5 ? `${played} readers have played today. Day 1 takes a minute.` : 'Day 1 takes a minute: five questions on today’s news.' };
    return { title: 'Pick your streak back up 🔥', body: played >= 5 ? `${played} readers have played today. Your turn: five questions, one minute.` : 'Today’s quiz takes a minute: five questions on the morning’s news.' };
  }
  return null;
}

async function sendStreakReminder({ date = istToday(), force = false, dry = false } = {}) {
  const { loadEdition, editionInfo } = require('./_edition');
  if (editionInfo(await loadEdition('latest')).d !== date) return { ok: true, skipped: 'today’s edition is not out' };
  const pairs = (r) => { const a = (r && r.result) || [], o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
  const [last, tokens, done] = await Promise.all([kv(['HGETALL', 'quiz:last']), kv(['HGETALL', 'push:device-token']), kv(['SMEMBERS', `quiz:done:${date}`])]);
  const L = pairs(last), T = pairs(tokens), D = new Set((done && done.result) || []);
  const yesterday = new Date(Date.parse(date + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  const byStreak = {};
  for (const [dev, v] of Object.entries(L)) {
    const [d, n] = String(v).split('|');
    if (d !== yesterday || D.has(dev) || !T[dev]) continue;
    (byStreak[n] = byStreak[n] || []).push(T[dev]);
  }
  // Reading streaks (owner, 2026-12-23): phones that read yesterday's brief (a run of 2+) and not today's, and that the
  // quiz last call above doesn't already reach, get one "keep your reading streak" push in the same 21:00 slot.
  const [rlast, rdone] = await Promise.all([kv(['HGETALL', 'read:last']), kv(['SMEMBERS', `read:done:${date}`])]);
  const RL = pairs(rlast), RD = new Set((rdone && rdone.result) || []), quizTok = new Set([].concat(...Object.values(byStreak)));
  const byRead = {};
  for (const [dev, v] of Object.entries(RL)) {
    const [d, n] = String(v).split('|');
    if (d !== yesterday || +n < 2 || RD.has(dev) || !T[dev] || quizTok.has(T[dev])) continue;
    const ic = identityCopy(dev, date, { streak: +n });
    (byRead[`${n}|${ic.kind}`] = byRead[`${n}|${ic.kind}`] || { n: +n, ic, toks: [] }).toks.push(T[dev]);
  }
  // The Hour Word streaks (owner, 2026-12-25: "give nudges for people winning on the games"): phones that solved
  // yesterday's word (a run of 2+) and haven't finished today's, and that neither push above reaches.
  const [glast, gdone] = await Promise.all([kv(['HGETALL', 'games:last']), kv(['SMEMBERS', `games:done:${date}`])]);
  const GL = pairs(glast), GD = new Set((gdone && gdone.result) || []), taken = new Set([...quizTok, ...[].concat(...Object.values(byRead).map((r) => r.toks))]);
  const byWord = {};
  for (const [dev, v] of Object.entries(GL)) {
    const [d, n] = String(v).split('|');
    if (d !== yesterday || +n < 2 || GD.has(dev) || !T[dev] || taken.has(T[dev])) continue;
    (byWord[n] = byWord[n] || []).push(T[dev]);
  }
  const targets = Object.values(byStreak).reduce((a, b) => a + b.length, 0) + Object.values(byRead).reduce((a, b) => a + b.toks.length, 0) + Object.values(byWord).reduce((a, b) => a + b.length, 0);
  const P = peerCounts(L, date);
  const plan = Object.entries(byStreak).map(([n, toks]) => ({ streak: +n, phones: toks.length, toks, kind: 'streak',
    payload: { ...urgencyCopy('lastcall', { n: +n, k: P.caughtUp(+n), played: P.playedToday, date }), url: `${CANON}/archive/${date}.html#quiz` } }))
    .concat(Object.values(byRead).map(({ n, ic, toks }) => ({ reading: n, identity: ic.kind, phones: toks.length, toks, kind: ic.kind,
      payload: { title: ic.title, body: ic.body, url: `${CANON}/?brief=1&src=push-read-${ic.kind}` } })))
    .concat(Object.entries(byWord).map(([n, toks]) => ({ word: +n, phones: toks.length, toks, kind: 'games',
      payload: { title: `Keep your ${n}-day Hour Word streak 🔤`, body: +n === 4 ? 'One more solve today earns the Word streak badge.' : 'Today’s five-letter word is waiting. Solve it before midnight.', url: `${CANON}/?quiz=1&g=word&src=push-wordstreak` } })));
  if (dry) return { ok: true, dry: true, date, targets, plan: plan.map(({ toks, ...p }) => p) };
  if (!targets) return { ok: true, skipped: 'nobody to remind', date };
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
  const key = `push:streak-sent:${date}`;
  if (!(await claim(key, force))) return { ok: true, skipped: 'already sent', date };
  try {
    let sent = 0;
    for (const p of plan) { const r = await sendToTokens(p.toks, { ...p.payload, kind: p.kind }); sent += r.successCount || 0; }
    await kv(['SET', key, String(sent), 'EX', DEDUPE_TTL]);
    return { ok: true, date, targets, sent };
  } catch (e) { if (!force) await release(key); return { ok: false, error: e.message }; }
}

// ---- The games launch push (owner, 2026-12-23: "make sure we do some push notifications based outreach"): once, to every
// phone, in the 09:45 slot between 24 and 27 Dec 2026 (the first slot that runs sends it; claim key = once ever). Phones
// already pushed in that slot today (update / widget / reminder nudges) are skipped.
async function sendGamesLaunch({ date = istToday(), force = false, dry = false, skip = [] } = {}) {
  if (!force && (date < '2026-12-24' || date > '2026-12-27')) return { ok: true, skipped: 'outside the launch window', date };
  const key = 'push:games-launch';
  if (!dry && !force && (await kv(['GET', key]).catch(() => null) || {}).result) return { ok: true, skipped: 'already sent' };
  const pairs = (r) => { const a = (r && r.result) || [], o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
  const [tokens, devTok] = await Promise.all([allTokens(), kv(['HGETALL', 'push:device-token'])]);
  const T = pairs(devTok), skipTok = new Set(skip.map((d) => T[Array.isArray(d) ? d[0] : d]).filter(Boolean));
  const to = tokens.filter((t) => !skipTok.has(t));
  const payload = { kind: 'games', title: 'New: The Hour Word 🔤', body: 'A daily five-letter word game on money, markets and tech. Six tries. Can you beat your friends?', url: `${CANON}/?quiz=1&g=word&src=push-games-launch` };
  if (dry) return { ok: true, dry: true, phones: to.length, payload };
  if (!to.length) return { ok: true, skipped: 'no phones' };
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
  if (!(await claim(key, force))) return { ok: true, skipped: 'already sent' };
  try { const r = await sendToTokens(to, payload); await kv(['SET', key, String(r.successCount || 0)]); return { ok: true, sent: r.successCount || 0, failed: r.failureCount || 0 }; }
  catch (e) { if (!force) await release(key); return { ok: false, error: e.message }; }
}

// The gift programme's morning push, in its New Year clothes (owner, 2027-01-01: "yes, connect it with new year theme"): in the
// 09:45 slot, 1 to 6 January, once a morning at most, skipping phones that got another targeted push in the same slot. Someone who
// already has a gift link is asked for one more friend, and only on 1, 3 and 6 January. Opens the gift sheet (gift.js).
const GIFT_NY = {
  '2027-01-01': ['Happy New Year! Gift a friend a smarter 2027 🎁', 'Wrap The Hour Brief with your name on it. It costs nothing, and they get the 7-minute brief every morning.'],
  '2027-01-02': ['Who should read this with you in 2027? 🎁', 'Send a friend a New Year gift: the free morning brief, the daily quiz and The Hour Word.'],
  '2027-01-03': ['A New Year gift that costs nothing 🎁', 'Put your name on it and send it. The top 3 gifters on 6 January win a surprise gift.'],
  '2027-01-04': ['First Monday of 2027 🎁', 'Know someone who wants to follow business news this year? Gift them the free 7-minute brief.'],
  '2027-01-05': ['Two days left to send a New Year gift 🎁', 'A friend unwraps it, a present lands under your tree. The top 3 gifters tomorrow win a surprise gift.'],
  '2027-01-06': ['Last day: gift a friend a smarter 2027 🎁', 'The gifting ends today, and the top 3 gifters win a surprise gift.'],
};
const GIFT_NY_MORE = {
  '2027-01-01': ['Happy New Year! Your gift can go to one more friend 🎁', 'Your link works for everyone you send it to. The top 3 gifters on 6 January win a surprise gift.'],
  '2027-01-03': ['One more friend, one more present 🎁', 'Send your New Year gift again. The top 3 gifters on 6 January win a surprise gift.'],
  '2027-01-06': ['Last day to climb Top gifters 🎁', 'Send your New Year gift to one more friend. The top 3 today win a surprise gift.'],
};
async function sendGiftLaunch({ date = istToday(), force = false, dry = false, skip = [] } = {}) {
  if (!GIFT_NY[date]) return { ok: true, skipped: 'outside the gift window', date };
  const key = `push:gift-ny:${date}`;
  if (!dry && !force && (await kv(['GET', key]).catch(() => null) || {}).result) return { ok: true, skipped: 'already sent' };
  const pairs = (r) => { const a = (r && r.result) || [], o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
  const [tokens, devTok, gifts] = await Promise.all([allTokens(), kv(['HGETALL', 'push:device-token']), kv(['HGETALL', 'gift:dev'])]);
  // half an answer would tell people with a gift to make their first one, or push a phone twice in one slot
  if (!devTok || devTok.error || !gifts || gifts.error) return { ok: false, error: 'the database did not answer' };
  const T = pairs(devTok), tok = (d) => T[Array.isArray(d) ? d[0] : d];
  const skipTok = new Set(skip.map(tok).filter(Boolean)), hasTok = new Set(Object.keys(pairs(gifts)).map(tok).filter(Boolean));
  const free = tokens.filter((t) => !skipTok.has(t));
  const msg = ([title, body], url) => ({ kind: 'gift', label: 'New Year gift', title, body, url: `${CANON}/?gift=${url}&src=push-gift-ny` });
  const groups = [{ who: 'new', to: free.filter((t) => !hasTok.has(t)), payload: msg(GIFT_NY[date], 'new') }];
  if (GIFT_NY_MORE[date]) groups.push({ who: 'more', to: free.filter((t) => hasTok.has(t)), payload: msg(GIFT_NY_MORE[date], 'me') });
  if (dry) return { ok: true, dry: true, date, groups: groups.map((g) => ({ who: g.who, phones: g.to.length, payload: g.payload })) };
  if (!groups.some((g) => g.to.length)) return { ok: true, skipped: 'no phones' };
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
  // no push while the database refuses to save: the gift links it invites to could not be made either (owner, 2027-01-01)
  const c = force ? { result: 'OK' } : await kv(['SET', key, '1', 'EX', DEDUPE_TTL, 'NX']);
  if (!c || c.error) return { ok: false, error: 'the database refuses writes' };
  if (c.result === null) return { ok: true, skipped: 'already sent' };
  let sent = 0, failed = 0; const errors = [];
  for (const g of groups) if (g.to.length) try { const r = await sendToTokens(g.to, g.payload); sent += r.successCount || 0; failed += r.failureCount || 0; } catch (e) { errors.push(e.message); }
  if (errors.length && !sent && !force) await release(key);
  return { ok: !errors.length, sent, failed, ...(errors.length ? { errors } : {}) };
}

// ---- The 9 AM sprint (owner, 2026-12-25: "do a 5 min countdown timer at 9 am" + "some nice banner") ----
// Only phones that joined it (timer.js → event timer_state → timer:on deviceId -> '1|date'). Sent once a day from the
// 09:00 IST cron slot; the five minutes run from the moment it is sent. How each phone shows it: _push.sendSprint.
const SPRINT_NATIVE = '1.2.1';   // the app build with the native countdowns (Android notification clock, iPhone Live Activity)
const vge = (a, b) => { const x = String(a || '').split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== y[i]) return (x[i] || 0) > y[i]; } return true; };
// morning: true (owner, 2026-12-26: "make the morning notification itself the countdown for 1.2.1+ ... at 7:30"): run from the
// 07:30 kit slot, it goes to EVERY phone on app 1.2.1+ with a push token, unless that phone switched the sprint off
// (timer:on '0|…'), and returns their tokens so the headline push skips them. Those phones are kept in timer:am:<date> so
// the 09:00 run (older apps that opted in) doesn't send them a second one.
// The reader's own sprint (timer.js, owner 2026-12-26: "set a time for the sprint" and the length): timer:on also carries
// '|HH:MM|minutes'. A phone with its own time other than this run's (07:30 morning, 09:00 older apps) is left out: the app
// starts its sprint with a local notification at that time instead. Its length sets the push's own countdown.
const SPRINT_MINS = [3, 4, 5, 6, 7, 8, 10], SPRINT_DEF = 7;   // 7 minutes unless the phone chose its own (owner, 2026-12-30); same as timer.js DEF
const sprintPrefs = (v) => { const p = String(v || '').split('|'); return { at: /^\d\d:\d\d$/.test(p[2] || '') ? p[2] : '', m: SPRINT_MINS.includes(+p[3]) ? +p[3] : SPRINT_DEF }; };
async function sendSprintPush({ date = istToday(), force = false, dry = false, owner = false, morning = false } = {}) {
  const key = morning ? `push:timer-am:${date}` : `push:timer:${date}`;
  if (owner) force = true;   // a test to the owner's own phones: never blocks or uses up the day's real send
  if (!owner && !force && !dry && (await kv(['GET', key]).catch(() => null) || {}).result) return { ok: true, skipped: 'already sent today', date };
  // Asked until it answers (30 Dec 2026): a refused read looked like "no phone has 1.2.1", and those phones got the headline
  // instead of the countdown. If the phones can't be read at all this throws, and the headline push goes to everyone.
  const hash = async (k) => { const a = (await kvSure(['HGETALL', k], 20)).result || []; const o = {}; for (let i = 0; i + 1 < a.length; i += 2) o[a[i]] = a[i + 1]; return o; };
  const [on, tokens, pf, ver, lat] = await Promise.all([hash('timer:on'), hash('push:device-token'), hash('device:platform'), hash('device:version'), hash('timer:lat')]);
  const targets = [];
  const owners = owner ? ((await kvSure(['SMEMBERS', 'push:owner'], 20)).result || []) : null;
  let pick;
  if (owners) pick = Object.fromEntries(owners.map((d) => [d, '1|owner']));
  else if (morning) pick = Object.fromEntries(Object.keys(tokens).filter((d) => vge(ver[d], SPRINT_NATIVE) && !/^0\|/.test(on[d] || '') && [ '', '07:30' ].includes(sprintPrefs(on[d]).at)).map((d) => [d, /^1\|/.test(on[d] || '') ? on[d] : '1|auto']));
  else {
    const am = new Set((((await kv(['SMEMBERS', `timer:am:${date}`]).catch(() => null)) || {}).result) || []);
    pick = Object.fromEntries(Object.entries(on).filter(([d, v]) => !am.has(d) && ['', '09:00'].includes(sprintPrefs(v).at)));
  }
  const devs = [];
  for (const [dev, v] of Object.entries(pick)) {
    if (!/^1\|/.test(v) || !tokens[dev]) continue;
    const p = pf[dev] === 'ios' ? 'ios' : 'android', native = vge(ver[dev], SPRINT_NATIVE);
    targets.push({ token: tokens[dev], pf: p, native, lat: p === 'ios' && native ? lat[dev] || '' : '', m: sprintPrefs(v).m });
    devs.push(dev);
  }
  const made = (m) => {
    const end = Date.now() + m * 60 * 1000;
    const by = new Date(end + 5.5 * 3600 * 1000), hm = `${by.getUTCHours() % 12 || 12}:${String(by.getUTCMinutes()).padStart(2, '0')}`;
    return {
      title: morning ? 'Your morning sprint starts now ⏱' : `Your ${m}-minute sprint starts now ⏱`,
      body: morning ? `Today’s brief is in. Swipe it, take the quiz and play The Hour Word by ${hm}.` : `The brief, the quiz and The Hour Word, done by ${hm}. Tap to start.`,
      url: `${CANON}/?timer=1&end=${end}&src=push-timer`,
      image: `${CANON}/api/og?type=timer&v=2&m=${m}`,
      name: `The ${m}-minute sprint`,
      end,
    };
  };
  const payload = made(SPRINT_DEF);
  const split = { live: targets.filter((t) => t.lat).length, countdown: targets.filter((t) => t.pf === 'android' && t.native).length };
  if (dry) return { ok: true, dry: true, date, owner, phones: targets.length, ...split, versions: owner ? targets.map((t) => t.pf + (t.native ? ' 1.2.1+' : ' older')) : undefined, payload };
  if (!targets.length) return { ok: true, skipped: morning ? 'no phones on ' + SPRINT_NATIVE + '+' : 'nobody joined', date, tokens: [] };
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
  if (!owner && !(await claim(key, force))) return { ok: true, skipped: 'already sent', tokens: [] };
  try {
    const r = { live: 0, countdown: 0, plain: 0, failed: 0 };
    for (const m of [...new Set(targets.map((t) => t.m))]) {             // one send per length: each has its own end time
      const g = await sendSprint(targets.filter((t) => t.m === m), made(m));
      for (const k of Object.keys(r)) r[k] += g[k] || 0;
    }
    if (!owner) await kv(['EXPIRE', key, String(3 * 86400)]).catch(() => null);
    if (morning) { await kv(['SADD', `timer:am:${date}`, ...devs]).catch(() => null); await kv(['EXPIRE', `timer:am:${date}`, String(2 * 86400)]).catch(() => null); }
    return { ok: true, date, phones: targets.length, ...r, tokens: morning ? targets.map((t) => t.token) : undefined };
  }
  catch (e) { if (!force) await release(key); return { ok: false, error: e.message }; }
}

// ---- One-time pairing of the owner's phone ----
// The owner relaunches the app; the one device that checked in within the last few minutes (and has a push token)
// becomes the owner device and gets a confirmation push. Refuses if more than one device is that fresh.
async function pairOwnerPhone({ withinMs = 3 * 60 * 1000, dry = false } = {}) {
  // phones already paired don't count (pairing a second phone right after using the first one)
  const paired = new Set(((await kv(['SMEMBERS', 'push:owner'])) || {}).result || []);
  const fresh = (((await kv(['ZRANGEBYSCORE', 'device:lastseen', String(Date.now() - withinMs), '+inf'])) || {}).result || []).filter((d) => !paired.has(d));
  if (!fresh.length) return { ok: false, error: 'no device opened the app in the last few minutes' };
  const toks = ((await kv(['HMGET', 'push:device-token', ...fresh])) || {}).result || [];
  const withToken = fresh.map((d, i) => ({ device: d, token: toks[i] })).filter((x) => x.token);
  if (withToken.length !== 1) return { ok: false, error: `expected exactly one fresh device with a push token, found ${withToken.length} (of ${fresh.length} fresh)` };
  const [{ device, token }] = withToken;
  if (dry) return { ok: true, dry: true, device };
  await kv(['SADD', 'push:owner', device]);
  const out = await sendToTokens([token], { kind: 'owner', title: 'Post kit: this phone is paired', body: 'You’ll get a push here each morning when the day’s post kit is ready.', url: `${CANON}/share-kit.html` });
  return { ok: true, device, ...out };
}

// Store the owner's Telegram chat id from the bot's recent updates (the owner sends the bot any message first).
async function pairTelegram({ dry = false } = {}) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return { ok: false, error: 'TELEGRAM_BOT_TOKEN not set' };
  const updates = await tg('getUpdates', { limit: 50 });
  const chats = {};
  updates.forEach((u) => { const m = u.message || u.edited_message; if (m && m.chat && m.chat.type === 'private') chats[m.chat.id] = m.chat; });
  const list = Object.values(chats).map((c) => ({ id: String(c.id), name: [c.first_name, c.last_name].filter(Boolean).join(' '), username: c.username || '' }));
  if (list.length !== 1) return { ok: false, error: `expected exactly one private chat with the bot, found ${list.length}`, chats: list };
  if (!dry) await kv(['SET', 'kit:telegram-chat', list[0].id]);
  return { ok: true, dry, chat: list[0] };
}

module.exports = { identityCopy, identityFor, sendSprintPush, quizPack, gamesPack, sendGamesPack, sendGamesLaunch, sendGiftLaunch, sendXMedia, sendRedditDraft, withSrc, voicesLink, sendStreakReminder, sendReminderNudge, sendUpdateNudge, sendWidgetNudge, morningPushPayload, channelStats, snapshotChannels, deliverXSlot, xScore, replyTarget, planWeek, PLAN_START, tgWithButtons, weekLink, hasWeekly, xIntent, redditSubmit, sendReviewReminder, APP_LINKS, WA_CHANNEL, appLink, withApp, withWhatsApp, deepLinks, beforeTags, primaryPost, leadersWhatsApp, notifyOwner, istToday, loadSocial, links, deliverKit, sendInsightPush, pairOwnerPhone, pairTelegram };

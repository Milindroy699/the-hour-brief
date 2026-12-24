// Builds the daily channel post (Telegram + WhatsApp) from the latest published edition.
const { CANON, SITE_URL, esc, loadEdition, editionInfo } = require('./_edition');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function prettyDate(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
  if (!m) return '';
  const wd = DAYS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
  return `${wd} ${+m[3]} ${MONTHS[+m[2] - 1]}`;
}

function quizCount(html) {
  const m = /<script type="application\/json" id="quiz-data">([\s\S]*?)<\/script>/.exec(html);
  if (!m) return 0;
  try { return ((JSON.parse(m[1]) || {}).questions || []).length; } catch (e) { return 0; }
}

async function buildDigest() {
  const html = await loadEdition('latest');
  if (!html) return null;
  const info = editionInfo(html, 300);
  if (!info.d) return null;
  const n = quizCount(html);
  // edition + quiz links in the channels use the app address (owner 2026-12-13: a WhatsApp tap on www opened Safari and
  // the App Store banner; the installed apps only claim the vercel.app address until 1.2.0). Learn stays on www (search).
  const editionUrl = `${SITE_URL}/e/${info.d}`;
  const quizUrl = `${SITE_URL}/?quiz=1&utm_source=digest&utm_medium=channel`;   // today's Challenge: the quiz + The Hour Word (2026-12-23; one game since 2026-12-25)
  const chEdition = editionUrl.replace(SITE_URL, CANON), chQuiz = quizUrl.replace(SITE_URL, CANON);   // WhatsApp/Telegram text only
  const head = `The Hour Brief · Edition ${info.n}`;
  const when = prettyDate(info.d);
  const lanes = [
    ['🤖', 'AI & Tech', info.lanes.ai],
    ['💼', 'Product & Business', info.lanes.biz],
    ['📈', 'Stock Market', info.lanes.mkt],
  ].filter((l) => l[2]);
  // the newest Learn article (owner 2026-11-30: one Learn link a day sends real readers, and real readers help it rank)
  let learn = null;
  try { const r = await fetch(`${CANON}/learn/index.json`); if (r.ok) { const a = await r.json(); learn = Array.isArray(a) && a[0] && a[0].slug ? a[0] : null; } } catch (e) { /* no Learn line */ }
  const learnUrl = (src) => learn ? `${SITE_URL}/learn/${learn.slug}.html?utm_source=${src}&utm_medium=channel` : '';
  const quizLine = n ? `Today’s ${n}-question quiz + The Hour Word, about a minute each` : '';

  const telegram = [
    `📰 <b>${esc(head)}</b>`,
    `<i>${esc(when)}</i>`,
    '',
    ...lanes.flatMap(([icon, name, t]) => [`${icon} <b>${esc(name)}</b>`, esc(t), '']),
    ...(n ? [`🧠 <b>${esc(quizLine)}</b>`, `<a href="${esc(chQuiz)}">Play now and challenge a friend</a>`, ''] : []),
    `📖 <a href="${esc(chEdition + '?src=telegram')}">Read the full edition</a>`,
    ...(learn ? [`🎓 Learn: <a href="${esc(learnUrl('telegram'))}">${esc(learn.title)}</a>`] : []),
    `📱 <a href="${esc(SITE_URL + '/app?src=telegram')}">Get the free app</a>: the brief at 8am, audio and the daily quiz`,
    `📝 <a href="https://substack.com/@thehourbrief">Read us on Substack</a>`,
  ].join('\n');

  // src tags each link so the growth report can credit the channel (whatsapp-channel for the post kit's WhatsApp text).
  const plainLines = (bold, src) => [
    `📰 ${bold(head)} · ${when}`,
    '',
    ...lanes.flatMap(([icon, name, t]) => [`${icon} ${bold(name)}`, t, '']),
    ...(n ? [`🧠 ${quizLine}: ${src ? chQuiz.replace('utm_source=digest', `utm_source=${src}`) : chQuiz}`, ''] : []),
    `📖 Full edition: ${chEdition}${src ? `?src=${src}` : ''}`,
    ...(learn ? [`🎓 Learn: ${learn.title}: ${learnUrl(src || 'digest')}`] : []),
    ...(src ? ['', `📱 Get the free app (iPhone & Android): ${SITE_URL}/app?src=${src}`, '📝 Read us on Substack: https://substack.com/@thehourbrief'] : []),
    // channel posts get forwarded: whoever receives one can follow from it
    ...(src === 'whatsapp-channel' ? [`🟢 Forwarded to you? Follow for the brief every morning: https://whatsapp.com/channel/0029Vb9RU0kCXC3F1pRY6q2L`] : []),
  ].join('\n');

  return {
    edition: info.n,
    date: info.d,
    quizQuestions: n,
    lanes: info.lanes,
    editionUrl,
    quizUrl,
    image: `${CANON}/api/og?${new URLSearchParams({ type: 'edition', n: info.n, d: info.d, ai: info.lanes.ai || '', biz: info.lanes.biz || '', mkt: info.lanes.mkt || '' }).toString()}`,
    learn: learn ? { title: learn.title, url: learnUrl('social') } : null,
    telegram,
    whatsapp: plainLines((s) => `*${s}*`, 'whatsapp-channel'),
    plain: plainLines((s) => s),
  };
}

module.exports = { buildDigest, prettyDate };

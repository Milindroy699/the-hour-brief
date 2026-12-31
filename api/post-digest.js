// Posts today's digest to a Telegram channel, and (piggybacking this same cron slot rather than
// spending more of the project's limited Vercel Cron jobs) sends the "edition is ready" push
// notification via sendEditionPush, plus the weekly re-engagement push on Sundays via
// sendReengagementPush — all three independently dedupe-keyed, so one failing never blocks the
// others. Called by Vercel Cron (which sends "Authorization: Bearer $CRON_SECRET") or by hand with
// the same header.
//   ?dry=1   build and return the post without sending
//   ?force=1 post/push even if today's edition/re-engagement was already posted/pushed
// Env: CRON_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (e.g. @yourchannel), KV_REST_API_URL/TOKEN (dedupe).
//
// The same function also runs the daily post kit and LinkedIn Page jobs (kept here, not in new files, to stay within
// the Hobby plan's 12-function cap). A cron slot picks its job by schedule (Vercel sends it in x-vercel-cron-schedule);
// by hand, pass ?job=:
//   digest (default)   Telegram channel post + edition push (+ re-engagement on Sundays), then retries kit/morning
//   kit                daily post kit to the owner (Notion, Telegram, owner push) + LinkedIn Page morning post
//   insight            the second daily push to every app user (today's insight)
//   review             the owner's 9:00 IST push to review today's Stock Market section (retried by the digest slots)
//   linkedin-morning   LinkedIn Page: today's edition highlight
//   linkedin-carousel  LinkedIn Page: the Instagram carousel's slides as one multi-image post (also run by ig-morning)
//   linkedin-leaders   LinkedIn Page: the day's Thought Leaders highlight (weekdays: roundups; weekends: Principles)
//   linkedin-auth      returns a one-time LinkedIn consent link for the Page admin
//   linkedin-status    whether the Page is connected and when its tokens expire
//   push-check         read-only: FCM dry-run of every registered token + which daily pushes were sent
//   pair-phone         marks the one device that opened the app in the last 3 minutes as the owner's phone
//   pair-telegram      stores the owner's Telegram chat (after they message the bot)
//   linkedin-member    the owner's personal LinkedIn: today's post (kit runs it first, every morning)
//   linkedin-member-auth  returns a connect link for the owner's personal LinkedIn (valid a day)
//   linkedin-callback  LinkedIn's OAuth redirect (no cron secret; protected by the one-time state instead)
//   ig                 starts the Instagram workflow on GitHub (&kind=morning|evening|check). GitHub's own schedules for it
//                      ran up to 10 hours late (2026-11-25), so these Vercel slots start it on time instead. Needs
//                      GH_COMMIT_TOKEN with Actions: read and write on the repo.
const crypto = require('crypto');
const { buildDigest } = require('./_digest');
const { sendEditionPush, sendReengagementPush, checkPushHealth, backupSlot, publishedAt, writesBlocked } = require('./_push');
const { sendGamesLaunch, sendGiftLaunch, deliverKit, deliverXSlot, sendXMedia, snapshotChannels, morningPushPayload, sendStreakReminder, sendReminderNudge, sendUpdateNudge, sendWidgetNudge, sendInsightPush, sendReviewReminder, sendSprintPush, pairOwnerPhone, pairTelegram, notifyOwner, istToday: kitDate } = require('./_kit');
const li = require('./_linkedin');

// Which job each Vercel Cron slot runs (see "crons" in vercel.json).
const JOB_BY_SCHEDULE = {
  '30 4 * * *': 'digest',
  '30 5 * * *': 'digest',
  // The edition publishes by ~07:00 IST since 2026-11-30 (owner, 2026-11-29: "8:30 AM is a bit late for early risers"):
  // the kit (morning push to readers + the owner's Telegram kit) now runs at 07:30, with the old 09:30 slot as its retry
  // (every part is sent once a day), and a digest slot at 08:00 sends the push if 07:30 found no edition yet.
  '0 2 * * *': 'kit',
  '30 2 * * *': 'digest',
  '0 4 * * *': 'kit',
  '30 3 * * *': 'review',
  '30 12 * * *': 'insight',
  '30 13 * * *': 'insight',
  '30 15 * * *': 'streak',
  '30 9 * * *': 'linkedin-leaders',
  '30 10 * * *': 'linkedin-leaders',
  '15 4 * * *': 'ig-morning',     // 09:45 IST: the Instagram carousel
  '15 6 * * *': 'ig-morning',     // 11:45 IST: again, in case the edition was late (the workflow skips a date already posted)
  '0 13 * * *': 'ig-evening',     // 18:30 IST: the evening quiz image
  '0 3 * * *': 'trends-check',   // 08:30 IST: did trends land before the writer, and is the article on the trend? Telegram
  '30 1 * * *': 'trends',         // 07:00 IST: what's trending (trends.yml), before the 07:45 SEO writer; GitHub's own schedule ran ~6 h late
};
// The X growth plan's Telegram parts ride on these same slots (see deliverXSlot in _kit.js); each sends at most once a day.
const X_SLOT_BY_SCHEDULE = { '30 4 * * *': 'thread', '30 5 * * *': 'replies', '30 9 * * *': 'afternoon', '30 12 * * *': 'evening', '30 13 * * *': 'score' };

// Several slots do the same job so that one of them catches a late edition; a saved "already sent" stops the others. When the
// database refuses writes (over its monthly limit) that note can't be saved and every slot would send again, so each job then
// belongs to one slot: the first after what it needs was published. Returns what this run may do; everything, normally.
const ALL = { blocked: false, push: true, kit: true, channel: true, again: true };
async function turns(slot, dry) {
  if (!slot || dry || !(await writesBlocked())) return ALL;
  const date = istToday(), [ed, kit] = await Promise.all([publishedAt({ date }), publishedAt({ date }, { kit: true })]);
  const morning = ['0 2 * * *', '30 2 * * *', '0 4 * * *', '30 4 * * *', '30 5 * * *'];
  const late = backupSlot(date, ed) === '30 12 * * *';                       // the morning push itself goes at 18:00: the quiz push moves to 19:00
  return {
    blocked: true,
    push: slot === backupSlot(date, ed),                                      // the morning push (or sprint)
    kit: slot === backupSlot(date, kit || ed, morning),                       // the owner's kit, LinkedIn
    channel: slot === backupSlot(date, ed, ['30 2 * * *', '30 4 * * *', '30 5 * * *']),   // the Telegram channel post
    again: !['15 6 * * *', '30 10 * * *', late ? '30 12 * * *' : '30 13 * * *'].includes(slot),   // the pairs: only the first of two
  };
}
const NOT_MINE = { ok: true, skipped: 'database refuses writes: this job belongs to another slot' };

const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;

async function kv(command) {
  const path = command.map((c) => encodeURIComponent(c)).join('/');
  const r = await fetch(`${KV_URL}/${path}`, { headers: { Authorization: `Bearer ${KV_TOKEN}` } });
  return r.json();
}

function istToday() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

// Start .github/workflows/instagram.yml (auto = the timed run: posts only when the repo variable IG_CAROUSEL is on, and the
// morning carousel only for today's edition). Dry runs say what they would send.
async function startInstagram(kind, { dry = false } = {}) {
  const inputs = kind === 'check' ? { check: 'true' } : { auto: 'true', evening: kind === 'evening' ? 'true' : 'false' };
  if (dry) return { ok: true, dry: true, kind, inputs };
  const token = process.env.GH_COMMIT_TOKEN;
  if (!token) return { ok: false, error: 'GH_COMMIT_TOKEN not configured' };
  const r = await fetch('https://api.github.com/repos/Milindroy699/the-hour-brief/actions/workflows/instagram.yml/dispatches', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'the-hour-brief' },
    body: JSON.stringify({ ref: 'main', inputs }),
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 204) return { ok: true, kind, started: new Date().toISOString() };
  const out = { ok: false, kind, status: r.status, error: (await r.text()).slice(0, 300) };
  // Tell the owner once a day: without this the post just doesn't appear (GitHub's late schedule is the only backup).
  try {
    out.alert = await notifyOwner(`Instagram: the ${kind} post couldn't be started on GitHub (HTTP ${r.status}). ` +
      (r.status === 403 || r.status === 404 ? 'The GitHub token in Vercel (GH_COMMIT_TOKEN) needs the permission "Actions: Read and write" on the-hour-brief. ' : '') +
      'You can post it by hand: GitHub > Actions > Instagram carousel > Run workflow (tick "Post it").', `ig:start-fail:${istToday()}`);
  } catch (e) { out.alert = { ok: false, error: e.message }; }
  return out;
}

// Start .github/workflows/trends.yml on time (2026-12-27: its GitHub schedule ran at ~13:00 IST, after the SEO writer).
async function startTrends({ dry = false } = {}) {
  if (dry) return { ok: true, dry: true };
  const token = process.env.GH_COMMIT_TOKEN;
  if (!token) return { ok: false, error: 'GH_COMMIT_TOKEN not configured' };
  const r = await fetch('https://api.github.com/repos/Milindroy699/the-hour-brief/actions/workflows/trends.yml/dispatches', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'the-hour-brief' },
    body: JSON.stringify({ ref: 'main' }), signal: AbortSignal.timeout(15000),
  });
  return r.status === 204 ? { ok: true, started: new Date().toISOString() } : { ok: false, status: r.status, error: (await r.text()).slice(0, 300) };
}

// 09:00 IST: start short.yml by hand. It does nothing when the day's video exists; when the explainer's script never came, this
// is what makes the older three-headlines Reel, so there is one Reel every day (GitHub's own schedules run hours late).
async function startShort({ dry = false, instagram = false } = {}) {
  if (dry) return { ok: true, dry: true };
  const token = process.env.GH_COMMIT_TOKEN;
  if (!token) return { ok: false, error: 'GH_COMMIT_TOKEN not configured' };
  const r = await fetch('https://api.github.com/repos/Milindroy699/the-hour-brief/actions/workflows/short.yml/dispatches', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'the-hour-brief' },
    body: JSON.stringify({ ref: 'main', ...(instagram ? { inputs: { instagram: 'true' } } : {}) }), signal: AbortSignal.timeout(15000),
  });
  return r.status === 204 ? { ok: true, started: new Date().toISOString() } : { ok: false, status: r.status, error: (await r.text()).slice(0, 300) };
}

// The day's highlights film (owner, 2026-12-30: "a consolidated video of the highlights posted as a short on youtube and reel on
// instagram"): 11:45 IST, again at 15:00. highlights.yml makes it if it isn't there yet and posts a date only once.
// It is Instagram's one Reel of the morning (owner, 2026-12-31: it replaces the single-story video there). Still no film at 15:00:
// the single-story video goes out instead, so the day has its Reel.
async function startHighlights({ dry = false, last = false } = {}) {
  if (last) {
    const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10), base = (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '');
    const code = await fetch(`${base}/highlights/${day}.json`, { method: 'HEAD', signal: AbortSignal.timeout(10000) }).then((r) => r.status).catch(() => 0);
    if (code === 404) return { ...(await startShort({ dry, instagram: true })), instead: 'the single-story video' };
  }
  if (dry) return { ok: true, dry: true };
  const token = process.env.GH_COMMIT_TOKEN;
  if (!token) return { ok: false, error: 'GH_COMMIT_TOKEN not configured' };
  const r = await fetch('https://api.github.com/repos/Milindroy699/the-hour-brief/actions/workflows/highlights.yml/dispatches', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'the-hour-brief' },
    body: JSON.stringify({ ref: 'main', inputs: { post: 'true' } }), signal: AbortSignal.timeout(15000),
  });
  return r.status === 204 ? { ok: true, started: new Date().toISOString() } : { ok: false, status: r.status, error: (await r.text()).slice(0, 300) };
}

// The podcast feed, rebuilt from what is recorded (podcast.yml): a new day waits for its conversation until 09:30 IST, and without one
// the reading goes out here. GitHub's own schedule runs hours late, so this starts it.
async function startFeed({ dry = false } = {}) {
  if (dry) return { ok: true, dry: true };
  const token = process.env.GH_COMMIT_TOKEN;
  if (!token) return { ok: false, error: 'GH_COMMIT_TOKEN not configured' };
  const r = await fetch('https://api.github.com/repos/Milindroy699/the-hour-brief/actions/workflows/podcast.yml/dispatches', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'the-hour-brief' },
    body: JSON.stringify({ ref: 'main' }), signal: AbortSignal.timeout(15000),
  });
  return r.status === 204 ? { ok: true, started: new Date().toISOString() } : { ok: false, status: r.status, error: (await r.text()).slice(0, 300) };
}

// Daily check (owner, 2026-12-27: "update me on telegram"): trends committed before the 02:15 UTC SEO writer, a Learn
// article today, and on the strong trend when there is one. Telegram on 28 Dec either way (first day of the fix), then only
// when something is wrong.
async function trendsCheck({ dry = false } = {}) {
  const token = process.env.GH_COMMIT_TOKEN;
  const H = { Accept: 'application/vnd.github+json', 'User-Agent': 'the-hour-brief', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const day = new Date().toISOString().slice(0, 10);
  const api = (q) => fetch(`https://api.github.com/repos/Milindroy699/the-hour-brief/${q}`, { headers: H, signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const since = `${day}T00:00:00Z`;
  const [tc, lc, tj] = await Promise.all([
    api(`commits?path=learn/trends.json&since=${since}`), api(`commits?path=learn/src&since=${since}`),
    api('contents/learn/trends.json?ref=main'),
  ]);
  let t = null; try { t = tj && JSON.parse(Buffer.from(tj.content, 'base64').toString('utf8')); } catch (e) { t = null; }
  const ist = (iso) => new Date(Date.parse(iso) + 5.5 * 3600e3).toISOString().slice(11, 16) + ' IST';
  const tAt = tc && tc.length ? tc[tc.length - 1].commit.author.date : null;
  const art = (lc || []).find((c) => /^Learn:/.test(c.commit.message));
  const pick = t && (t.picks || []).find((p) => p.strong && p.action === 'write');
  const wrong = [];
  const lines = [];
  if (!tAt) wrong.push('Trends did not run today.');
  else { lines.push(`Trends: ${ist(tAt)}`); if (tAt > `${day}T02:15:00Z`) wrong.push(`Trends landed at ${ist(tAt)}, after the 07:45 writer.`); }
  if (!art) wrong.push('No Learn article today.');
  else lines.push(`Article: ${art.commit.message.split('\n')[0].replace(/^Learn:\s*/, '')} (${ist(art.commit.author.date)})`);
  if (pick) {
    lines.push(`Strong trend: ${pick.topic} (${pick.why})`);
    const words = String(pick.topic).toLowerCase().split(/\W+/).filter((w) => w.length > 2);
    if (art && !words.some((w) => art.commit.message.toLowerCase().includes(w))) wrong.push(`The article is not on the strong trend "${pick.topic}".`);
  } else lines.push('No strong trend today: the weekday article type is fine.');
  const msg = `${wrong.length ? '⚠️ SEO trends check: something is wrong' : '✅ SEO trends check: all good'}\n\n${[...wrong, ...lines].join('\n')}`;
  if (dry) return { ok: true, dry: true, msg };
  if (!wrong.length && day !== '2026-12-28') return { ok: true, quiet: true, msg };
  return { ok: true, msg, sent: await notifyOwner(msg, `trends-check:${day}`) };
}

function authorized(req) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(String(req.headers.authorization || ''));
  const want = Buffer.from(`Bearer ${secret}`);
  return given.length === want.length && crypto.timingSafeEqual(given, want);
}

// Sends today's morning (edition) push if it hasn't gone out yet and today's edition is live. Returns { sent } when it did.
async function catchUpMorning({ dry = false, slot } = {}) {
  try {
    const sentKey = `push:edition-sent:${istToday()}`;
    const r = await fetch(`${process.env.KV_REST_API_URL}/get/${encodeURIComponent(sentKey)}`, { headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` } }).then((x) => x.json()).catch(() => null);
    if (r && r.result) return { sent: false, already: true };
    const d = await buildDigest();
    if (!d || d.date !== istToday()) return { sent: false, skipped: 'edition not out yet' };
    if (dry) return { sent: false, dry: true, wouldSend: true };
    const out = await sendEditionPush(d, { slot, payload: await morningPushPayload(d).catch(() => null) });
    return { sent: !!(out && (out.ok || out.successCount) && !(out.backup && out.skipped)), out };
  } catch (e) { return { sent: false, error: e.message }; }
}

// The morning personal-profile post, then (if its 60-day connection is nearly up) a reconnect link on Telegram.
async function morningMember({ dry = false, force = false } = {}) {
  let member;
  try { member = await li.postMember({ dry, force }); } catch (e) { member = { ok: false, error: e.message }; }
  if (!dry) {
    try {
      const r = await li.memberReminder();
      if (r) {
        const when = r.daysLeft < 0 ? 'has expired' : r.daysLeft === 0 ? 'expires today' : `expires in ${r.daysLeft} day${r.daysLeft === 1 ? '' : 's'}`;
        member.reminder = await notifyOwner(`Your LinkedIn connection for morning posts ${when}. LinkedIn makes it last 60 days; tap to reconnect (valid 24 hours):\n\n${r.url}`, `li:member-reminder:${kitDate()}`);
      }
    } catch (e) { member.reminder = { ok: false, error: e.message }; }
  }
  return member;
}
const posted = (m) => !!(m && (m.ok && !m.dry) || (m && m.skipped === 'already posted'));

function page(title, message) {
  const e = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${e(title)}</title>` +
    `<body style="margin:0;background:#0c0d15;color:#fff;font:17px/1.5 -apple-system,system-ui,sans-serif"><main style="max-width:520px;margin:0 auto;padding:64px 20px">` +
    `<h1 style="font-size:1.4rem">${e(title)}</h1><p style="color:#c9cae0">${e(message)}</p></main></body>`;
}

module.exports = async (req, res) => {
  const q = req.query || {};

  if (q.job === 'linkedin-callback') {
    let out;
    try { out = await li.callback(q); } catch (e) { out = { ok: false, error: e.message }; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(out.ok ? 200 : 400).send(!out.ok ? page('LinkedIn not connected', out.error)
      : out.mode === 'member'
        ? page('LinkedIn connected', `Morning posts will now go out from your profile${out.name ? ` (${out.name})` : ''}. LinkedIn keeps this connection for 60 days, until ${out.accessExpires.slice(0, 10)}; a week before, you'll get a reconnect link on Telegram.`)
        : page('LinkedIn connected', `The Hour Brief can now post to your LinkedIn Page.${out.refreshable ? ' It will stay connected on its own.' : ' LinkedIn did not grant automatic renewal, so you will need to reconnect before ' + out.accessExpires.slice(0, 10) + '.'}`));
    return;
  }

  // A Telegram note to the owner from a GitHub job (e.g. the Sarvam credit alert in tools/audio/credit.sh). GitHub holds the
  // KV token but not the Telegram bot token, so the KV token is the proof: POST {text, key} with "X-KV-Token: <token>".
  if (q.job === 'owner-note') {
    // Proof: a token that can WRITE to this database (the same one, or another valid write token for it: GitHub's copy and
    // Vercel's need not be byte-identical). A short-lived probe key; a read-only token fails it.
    const tok = String(req.headers['x-kv-token'] || '');
    let ok = false;
    if (tok && KV_URL) {
      const given = Buffer.from(tok), want = Buffer.from(String(KV_TOKEN || ''));
      ok = given.length === want.length && crypto.timingSafeEqual(given, want);
      if (!ok) {
        try {
          const r = await fetch(`${KV_URL}/set/owner-note:probe/1/EX/10`, { headers: { Authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(5000) });
          ok = r.ok && ((await r.json()) || {}).result === 'OK';
        } catch (e) { ok = false; }
      }
    }
    if (!ok) { res.status(401).json({ error: 'unauthorized' }); return; }
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
    const text = String((b && b.text) || '').trim();
    if (!text) { res.status(400).json({ error: 'text required' }); return; }
    res.status(200).json(await notifyOwner(text, b.key ? `note:${String(b.key).slice(0, 80)}` : undefined));
    return;
  }

  if (!process.env.CRON_SECRET) { res.status(500).json({ error: 'not configured' }); return; }
  if (!authorized(req)) { res.status(401).json({ error: 'unauthorized' }); return; }

  const dry = q.dry === '1';
  const force = q.force === '1';
  const job = q.job || JOB_BY_SCHEDULE[req.headers['x-vercel-cron-schedule']] || 'digest';
  const slot = q.job ? '' : String(req.headers['x-vercel-cron-schedule'] || '');
  // A cron slot that also carries part of the X plan sends it first (independently: a failure there never blocks the job).
  let xslot;
  const xs = X_SLOT_BY_SCHEDULE[req.headers['x-vercel-cron-schedule']];
  if (xs && !q.job) { try { xslot = await deliverXSlot({ slot: xs }); } catch (e) { xslot = { ok: false, error: e.message }; } }
  // 19:00: keep the day's channel numbers (Telegram subscribers, Instagram) for the Channels tab
  if (xs === 'score' && !q.job) { try { xslot = { ...(xslot || {}), channels: await snapshotChannels() }; } catch (e) { xslot = { ...(xslot || {}), channels: { ok: false, error: e.message } }; } }
  if (slot === '15 6 * * *' || slot === '30 9 * * *') { try { xslot = { ...(xslot || {}), highlights: await startHighlights({ last: slot === '30 9 * * *' }) }; } catch (e) { xslot = { ...(xslot || {}), highlights: { ok: false, error: e.message } }; } }
  if (slot === '15 4 * * *' || slot === '15 6 * * *') { try { xslot = { ...(xslot || {}), feed: await startFeed() }; } catch (e) { xslot = { ...(xslot || {}), feed: { ok: false, error: e.message } }; } }
  const my = await turns(slot, dry);
  const send = (body, status = 200) => res.status(status).json({ job, ...(xslot ? { x: xslot } : {}), ...body });
  try {
    switch (job) {
      case 'x': return send(await deliverXSlot({ slot: String(q.slot || ''), dry, force }));
      case 'xmedia': return send(await sendXMedia(['carousel', 'reel', 'evening'].includes(q.kind) ? q.kind : 'carousel', { dry, force, ...(q.date ? { date: String(q.date) } : {}) }));
      case 'channels': return send(await snapshotChannels());
      case 'ig': return send(await startInstagram(['morning', 'evening', 'check'].includes(q.kind) ? q.kind : 'check', { dry }));
      case 'ig-morning': {
        const ig = await startInstagram('morning', { dry });
        if (!my.again) return send({ ...ig, others: NOT_MINE });
        let liCarousel; try { liCarousel = await li.postCarousel({ dry, force }); } catch (e) { liCarousel = { ok: false, error: e.message }; }
        // how often a phone was reminded can't be saved while writes are refused: these would go to the same phones every day
        if (my.blocked) return send({ ...ig, liCarousel, nudges: { ok: true, skipped: 'database refuses writes: reminders wait' } });
        let updateNudge; try { updateNudge = await sendUpdateNudge({ dry, force }); } catch (e) { updateNudge = { ok: false, error: e.message }; }
        let widgetNudge; try { widgetNudge = await sendWidgetNudge({ dry, force, skip: (updateNudge && updateNudge.nudged) || [] }); } catch (e) { widgetNudge = { ok: false, error: e.message }; }
        const pushed = [...((updateNudge && updateNudge.nudged) || []), ...((widgetNudge && widgetNudge.nudged) || [])];
        let reminderNudge; try { reminderNudge = await sendReminderNudge({ dry, force, skip: pushed }); } catch (e) { reminderNudge = { ok: false, error: e.message }; }
        const pushed2 = [...pushed, ...((reminderNudge && reminderNudge.nudged) || [])];
        let gamesLaunch; try { gamesLaunch = await sendGamesLaunch({ dry, skip: pushed2 }); } catch (e) { gamesLaunch = { ok: false, error: e.message }; }
        let giftLaunch; try { giftLaunch = gamesLaunch && gamesLaunch.sent ? { ok: true, skipped: 'games launch went out today' } : await sendGiftLaunch({ dry, skip: pushed2 }); } catch (e) { giftLaunch = { ok: false, error: e.message }; }
        return send({ ...ig, liCarousel, updateNudge, widgetNudge, reminderNudge, gamesLaunch, giftLaunch });
      }
      case 'linkedin-carousel': return send(await li.postCarousel({ dry, force, ...(q.date ? { date: String(q.date) } : {}) }));
      case 'ig-evening': return send(await startInstagram('evening', { dry }));
      case 'short': return send(await startShort({ dry }));
      case 'highlights': return send(await startHighlights({ dry }));
      case 'trends': return send(await startTrends({ dry }));
      case 'trends-check': return send(await trendsCheck({ dry }));
      case 'streak': return send({ ok: true, streak: await sendStreakReminder({ dry, force }) });
      case 'digest': break;
      case 'kit': {
        if (q.only) return send({ ok: true, kit: await deliverKit({ dry, force, only: String(q.only) }) });
        const member = my.kit ? await morningMember({ dry, force }) : NOT_MINE;
        // 9:30: the morning push goes out here once today's edition is live (the 10:00 digest slot retries it)
        let push;
        // App 1.2.1+ gets the 5-minute sprint as its morning push instead (owner, 2026-12-26); everyone else the headline
        let sprint;
        try {
          const d = await buildDigest();
          if (d && d.date === istToday()) {
            if (my.push) try { sprint = await sendSprintPush({ morning: true, dry, force }); } catch (e) { sprint = { ok: false, error: e.message }; }
            const skipTokens = sprint && sprint.ok && !sprint.dry ? sprint.tokens || [] : [];
            push = await sendEditionPush(d, { force, dry, slot, payload: await morningPushPayload(d), skipTokens });
          } else push = { ok: true, skipped: 'edition not out yet' };
        }
        catch (e) { push = { ok: false, error: e.message }; }
        if (sprint && sprint.tokens) sprint = { ...sprint, tokens: sprint.tokens.length };
        return send({ ok: true, push, sprint, member, kit: my.kit ? await deliverKit({ dry, force, memberPosted: posted(member) }) : NOT_MINE, linkedin: my.kit ? await li.postMorning({ dry, force }) : NOT_MINE });
      }
      case 'linkedin-member': return send(await morningMember({ dry, force }));
      case 'push-check': return send(await checkPushHealth());
      case 'update-nudge': return send({ ok: true, push: await sendUpdateNudge({ dry, force }) });
      case 'widget-nudge': return send({ ok: true, push: await sendWidgetNudge({ dry, force }) });
      case 'games-launch': return send({ ok: true, push: await sendGamesLaunch({ dry, force }) });
      case 'gift-launch': return send({ ok: true, push: await sendGiftLaunch({ dry, force }) });
      case 'reminder-nudge': return send({ ok: true, push: await sendReminderNudge({ dry, force }) });
      case 'linkedin-member-auth': return send(await li.authLink('member'));
      case 'insight': {
        // Never miss the morning push, but never stack two (owner, 2026-12-20: "phase the push notifications but dont miss
        // it"): if today's morning push hasn't gone out (late edition, failed deploy, routine limit), this 18:00 slot sends
        // it instead, and the quiz/streak push moves to the 19:00 slot (insight is once a day, so the later slot sends it).
        const morning = await catchUpMorning({ dry, slot });
        if (morning && morning.sent) return send({ ok: true, morningCatchUp: morning, push: { ok: true, skipped: 'morning push caught up here; quiz push at the next slot' } });
        return send({ ok: true, push: my.again ? await sendInsightPush({ dry, force }) : NOT_MINE });
      }
      // 09:00 IST: the 9 AM sprint push first (its five minutes start when it is sent), then the owner's review reminder
      case 'review': {
        // nobody can be noted as "got the 07:30 sprint" while writes are refused: skip this one rather than send twice
        let timer; try { timer = my.blocked ? NOT_MINE : await sendSprintPush({ dry, force }); } catch (e) { timer = { ok: false, error: e.message }; }
        let short; try { short = await startShort({ dry }); } catch (e) { short = { ok: false, error: e.message }; }
        return send({ ok: true, timer, short, review: await sendReviewReminder({ dry, force }) });
      }
      case 'timer': return send(await sendSprintPush({ dry, force, morning: q.morning === '1' }));
      case 'linkedin-morning': return send(await li.postMorning({ dry, force }));
      case 'linkedin-leaders': return send(my.again ? await li.postLeaders({ dry, force }) : NOT_MINE);
      case 'linkedin-auth': return send(await li.authLink());
      case 'linkedin-status': return send({ ok: true, ...(await li.status()) });
      case 'pair-phone': return send(await pairOwnerPhone({ dry }));
      case 'pair-telegram': return send(await pairTelegram({ dry }));
      default: return send({ ok: false, error: `unknown job "${job}"` }, 400);
    }
  } catch (e) {
    return send({ ok: false, error: e.message }, 500);
  }

  const d = await buildDigest();
  if (!d) { res.status(502).json({ error: 'could not read the latest edition' }); return; }

  if (d.date !== istToday()) {
    res.status(200).json({ ok: false, skipped: 'latest edition is not today’s yet', latest: d.date, today: istToday() });
    return;
  }
  if (dry) { res.status(200).json({ ok: true, dry: true, ...d }); return; }

  // Independent of Telegram below: its own dedupe key, its own failure handling. One failing
  // (e.g. Telegram not configured, which is the current state) never blocks the other.
  const push = await sendEditionPush(d, { force, slot, payload: await morningPushPayload(d).catch(() => null) });

  // Sundays only — dedupe-keyed by date, so if both daily cron windows land on the same Sunday
  // (the usual retry pattern), only the first actually sends.
  const isSunday = new Date(d.date + 'T00:00:00Z').getUTCDay() === 0;
  const reengagement = isSunday && my.push ? await sendReengagementPush({ force }) : { ok: true, skipped: isSunday ? NOT_MINE.skipped : 'not Sunday' };

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  let telegram;
  if (!my.channel) telegram = NOT_MINE;
  else if (!token || !chat) {
    telegram = { ok: false, skipped: 'telegram not configured' };
  } else {
    const key = `digest:tg:${d.date}`;
    const useKv = !!(KV_URL && KV_TOKEN);
    let claimed = true;
    if (useKv && !force) {
      const claim = await kv(['SET', key, '1', 'EX', '691200', 'NX']);
      claimed = claim.result !== null;
    }
    if (!claimed) {
      telegram = { ok: true, skipped: 'already posted', date: d.date };
    } else {
      let data;
      try {
        const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chat,
            text: d.telegram,
            parse_mode: 'HTML',
            link_preview_options: { url: d.editionUrl, prefer_large_media: true, show_above_text: false },
          }),
        });
        data = await r.json();
      } catch (e) {
        data = { ok: false, description: 'network error' };
      }
      if (!data.ok) {
        if (useKv && !force) await kv(['DEL', key]);   // let the retry run post it
        telegram = { ok: false, error: 'telegram rejected the post', detail: data.description || 'unknown' };
      } else {
        telegram = { ok: true, date: d.date, edition: d.edition, messageId: data.result && data.result.message_id };
      }
    }
  }

  // Retries for the morning jobs whose own slot ('0 4 * * *') may have run before today's post kit existed, or not at
  // all (Vercel Cron delivery is best effort). Both are dedupe-keyed, so these are no-ops once sent.
  let kit, linkedin, member, review;
  if (!my.blocked) try { review = await sendReviewReminder({}); } catch (e) { review = { ok: false, error: e.message }; }
  if (my.kit) try { member = await morningMember({}); } catch (e) { member = { ok: false, error: e.message }; }
  if (my.kit) try { kit = await deliverKit({ memberPosted: posted(member) }); } catch (e) { kit = { ok: false, error: e.message }; }
  if (my.kit) try { linkedin = await li.postMorning({}); } catch (e) { linkedin = { ok: false, error: e.message }; }

  res.status(200).json({ ok: true, date: d.date, edition: d.edition, telegram, push, reengagement, review, member, kit, linkedin, ...(xslot ? { x: xslot } : {}) });
};

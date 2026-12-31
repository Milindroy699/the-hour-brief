// Three things in one endpoint, to stay within the Hobby plan's 12-serverless-functions cap
// rather than add a new one: app-level engagement (device pings), push token registration
// (unchanged from the old register-push.js), and feature-adoption event counts (web + app).
//
// Device ping — {deviceId, platform}, sent by capacitor-bridge.js on every native launch,
// independent of push permission (most readers never grant it, so push:tokens alone massively
// undercounts real usage). Updates:
//   device:lastseen        ZSET  deviceId -> last-seen ms            (DAU/WAU/MAU, lapsed check)
//   device:firstseen       HASH  deviceId -> first-seen date         (retention cohorts)
//   device:platform        HASH  deviceId -> 'ios' | 'android'       (platform split)
//   active:<YYYY-MM-DD>    SET   deviceIds active that date          (DAU/WAU/retention curves)
//
// Push token — {token, platform, deviceId?}, unchanged behavior from register-push.js:
//   push:tokens:<platform> SET   tokens                              (who push-edition.js/
//   push:lastseen          ZSET  token -> last-seen ms                push-reengagement.js send to)
//   push:device-token      HASH  deviceId -> token (when the app sends both; used for the owner-only kit push)
//
// Feature event — {event, deviceId?}, fired from any page (web or app) when a reader uses a
// feature with no adoption signal today. deviceId is optional so web callers (no persistent id)
// can still contribute to the aggregate count, just not the unique-device one. Allowlisted names
// only, so this can't become an arbitrary write primitive:
//   event:<name>:<date>         counter  total uses that day
//   event:<name>:devices:<date> SET      deviceIds that used it that day (unique-adoption count)
const crypto = require('crypto');
const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;

// app_link_*: visits to the smart app link (/app), by platform it sent them to.
// push_*: the app's notification permission state and token errors, reported once per launch (diagnostics).
const ALLOWED_EVENTS = new Set(['listen_play', 'app_link_ios', 'app_link_android', 'app_link_desktop', 'push_perm_granted', 'push_perm_denied', 'push_perm_other', 'push_reg_error', 'push_open', 'push_recv', 'reminder_state', 'timer_state', 'timer_lat', 'sprint_fb', 'quiz_done', 'read_day', 'games_done', 'voices_read', 'nav_fail_loaded', 'nav_fail_loading',
  // the website (mobile.js): one visit a day per browser by kind, and the phone "Get the app" bar
  'web_open_ios', 'web_open_android', 'web_open_desktop', 'install_nudge_shown', 'install_nudge_tap',
  // growth: a tap on a podcast-app link (place = which app), and the app prompts' views (place = where)
  'podcast_out', 'app_prompt_shown', 'channel_out']);

// Growth report (GET ?action=report&key=STATS_KEY, read by growth.html). Each event above may carry src (where the visitor came
// from: google, linkedin, podcast, direct...) and place (where on the site, or which channel); they are tallied per day in
//   g:<YYYY-MM-DD>  HASH  v|<kind>|<src> visits (one a day per browser)   n|<kind>|<src> of which first-time visitors
//                         c|<store>|<src>|<place> store clicks via /app   p|<place>|<src> podcast-app taps   s|<place> prompts shown
//                         j|<channel>|<src> taps on the WhatsApp / Telegram channel links
//                         i|<platform> installs (a device's first launch of the app)
// Features counted by mobile.js use() (and listen.js / quiz.js through window.HBUse). Keep in step with growth.html FEATURES.
const FEATURES = new Set(['open', 'home_stories', 'home_stories_all', 'home_before', 'ai_swipe', 'ai_next', 'ai_model_row', 'ai_launch_row', 'ai_creator', 'tips_open', 'stories_learnt', 'ring_quiz', 'ring_word', 'ring_video', 'video_story', 'ring_finance', 'ring_gift', 'onb_have_account', 'tip_widget', 'tip_gift', 'tip_ai', 'tip_films', 'tip_talk', 'tip_explained', 'tip_saved', 'tip_reminder', 'tip_audio', 'tip_word', 'tip_sections', 'tip_theme', 'hm_rings', 'hm_streak', 'hm_badge', 'hm_before', 'hm_nudges', 'hm_quiz', 'hm_links', 'hm_mix', 'hm_ai', 'hm_explore', 'hm_more', 'hm_voices', 'hm_region', 'hm_section', 'hm_asks', 'hm_mix_gift', 'hm_mix_week', 'hm_mix_lead', 'hm_mix_games', 'hm_mix_sprint', 'hm_mix_voice', 'hm_mix_quiz', 'hm_mix_other', 'today', 'cards_view', 'story_save', 'story_share', 'story_vote', 'source_out', 'edition_share', 'saved_list',
  'past_editions', 'past_edition_read', 'weekly', 'audio_open', 'audio_play', 'audio_talk', 'audio_done', 'voices', 'voices_article',
  'challenge_open', 'quiz_start', 'quiz_done', 'quiz_retake_start', 'quiz_retake', 'quiz_share', 'league_create', 'league_join', 'league_invite',
  'badges_view', 'weekly_card', 'weekly_menu', 'menu', 'sections', 'text_size', 'reminder', 'channel_out', 'podcast_out',
  'home', 'home_tap', 'you', 'theme_set', 'logo_home', 'archive_topic', 'ai_open', 'quiz_review',
  'onb_start', 'onb_skip', 'state_restored', 'onb_done', 'signin_open', 'signin_skip', 'signin_you', 'signup_phone', 'signin_phone', 'signin_google', 'signin_apple',
  'signout', 'account_delete', 'nudge_home', 'nudge_home_tap', 'nudge_score_tap',
  'nudge_home_no', 'nudge_home_stop', 'nudge_score', 'nudge_save', 'nudge_save_tap', 'onb_name', 'name_later', 'name_set',
  'rate_ask', 'rate_yes', 'rate_later', 'rate_never', 'onb_tour', 'widget_tip_seen', 'update_seen', 'update_tap', 'update_later', 'region_auto', 'region_set', 'region_open', 'privacy_open', 'widget_tip_ok', 'widget_tip_later', 'widget_pin_ask', 'widget_pinned', 'notif_hint_seen', 'notif_hint_tap', 'state_restored',
  'theme_nudge_seen', 'theme_nudge_night', 'theme_nudge_auto', 'theme_nudge_day',
  'word_start', 'word_done', 'word_win', 'word_share', 'shuffle_start', 'shuffle_done', 'shuffle_share', 'games_open', 'games_record', 'games_badges', 'saved_folder_new', 'saved_folder_move', 'gift_open', 'gift_made', 'gift_home', 'gift_send_wa', 'gift_send_share', 'gift_send_copy', 'gift_fab', 'gift_fab_hide', 'gift_fab_move', 'timer_open', 'timer_start', 'timer_step', 'timer_auto', 'timer_custom', 'timer_fb', 'timer_rate', 'timer_done', 'timer_join', 'timer_leave', 'timer_card_later']);

const SLUG = /^[a-z0-9][a-z0-9._-]{0,39}$/;
const slug = (v, d) => { const x = String(v || '').toLowerCase().slice(0, 40); return SLUG.test(x) ? x : d; };
const STATS_KEY = process.env.STATS_KEY;

// Upstash free plan: 500k commands a month (ran out 28 Dec 2026). Expiry renewals are sampled (5%, or 20% for 4-day keys):
// a long-lived counter only needs its TTL set now and then, and each EXPIRE costs a command like any write.
const { pipeRead, kvRead, overLimit, readOnly } = require('./_kvread');
async function kv(command) {
  const path = command.map((c) => encodeURIComponent(c)).join('/');
  const res = await fetch(`${KV_URL}/${path}`, { headers: { Authorization: `Bearer ${KV_TOKEN}` } });
  return res.json();
}

function istToday() {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

async function pipeline(commands) {
  if (readOnly(commands)) return pipeRead(commands);   // over the monthly limit a read is asked again, never shown as 0
  const r = await fetch(`${KV_URL}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${KV_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(commands) });
  return (await r.json()).map((x) => x.result);
}

function pairs(arr) { const o = {}; for (let i = 0; arr && i < arr.length; i += 2) o[arr[i]] = Number(arr[i + 1]) || 0; return o; }

// The last `days` days (IST), oldest first: the tallies above, daily actives in the app, and installs by platform. Installs
// come from device:firstseen, so they go back to the app's first launch, before the g:<date> tallies existed.
// end: a past IST date (YYYY-MM-DD) the period ends on, for a single day or any window back in time (2026-11-29)
const endAt = (end) => (/^\d{4}-\d{2}-\d{2}$/.test(end || '') ? Date.parse(end + 'T12:00:00Z') : Date.now() + 5.5 * 3600 * 1000);
async function report(days, end) {
  const dates = [];
  const now = endAt(end);
  for (let i = days - 1; i >= 0; i--) dates.push(new Date(now - i * 864e5).toISOString().slice(0, 10));
  const cmds = [];
  for (const d of dates) cmds.push(['HGETALL', `g:${d}`], ['SCARD', `active:${d}`],
    ['GET', `event:web_open_ios:${d}`], ['GET', `event:web_open_android:${d}`], ['GET', `event:web_open_desktop:${d}`],
    ['GET', `event:install_nudge_shown:${d}`], ['GET', `event:install_nudge_tap:${d}`],
    ['GET', `event:app_link_ios:${d}`], ['GET', `event:app_link_android:${d}`], ['GET', `event:app_link_desktop:${d}`]);
  cmds.push(['HGETALL', 'device:firstseen'], ['HGETALL', 'device:platform'], ['ZCARD', 'device:lastseen'],
    ['SCARD', 'push:tokens:ios'], ['SCARD', 'push:tokens:android']);
  const out = await pipeline(cmds);
  const per = 10;
  const first = pairs(out[dates.length * per]), plat = pairs(out[dates.length * per + 1]);
  const platOf = {};
  { const raw = out[dates.length * per + 1] || []; for (let i = 0; i < raw.length; i += 2) platOf[raw[i]] = raw[i + 1]; }
  const installs = {};
  { const raw = out[dates.length * per] || []; for (let i = 0; i < raw.length; i += 2) { const k = `${raw[i + 1]}|${platOf[raw[i]] || 'unknown'}`; installs[k] = (installs[k] || 0) + 1; } }
  const n = (x) => Number(x) || 0;
  const rows = dates.map((d, k) => {
    const o = out[k * per];
    const tally = {};
    for (let i = 0; o && i < o.length; i += 2) tally[o[i]] = Number(o[i + 1]) || 0;
    return {
      date: d, tally, active: n(out[k * per + 1]),
      web: { ios: n(out[k * per + 2]), android: n(out[k * per + 3]), desktop: n(out[k * per + 4]) },
      nudge: { shown: n(out[k * per + 5]), tap: n(out[k * per + 6]) },
      appLink: { ios: n(out[k * per + 7]), android: n(out[k * per + 8]), desktop: n(out[k * per + 9]) },
      installs: { ios: installs[`${d}|ios`] || 0, android: installs[`${d}|android`] || 0 },
    };
  });
  const tail = out.slice(dates.length * per + 2);
  return {
    generated: new Date().toISOString(), days: rows,
    totals: { devices: Object.keys(first).length, everSeen: n(tail[0]), pushIos: n(tail[1]), pushAndroid: n(tail[2]), platforms: Object.values(plat).length },
  };
}

// Over the monthly limit nothing new is counted. Say so on the dashboards (paused: true) instead of showing a day of zeros.
async function withPaused(stats) {
  const [out, seen] = await Promise.all([stats, pipeline([['SCARD', `active:${istToday()}`], ['EXISTS', `g:${istToday()}`]])]);
  if (!seen.some(Number) && await overLimit()) out.paused = true;
  return out;
}

// ---- The daily run (growth.html's "Daily run" board): did each automated job happen each day, and is each connection healthy ----
// Every job already leaves a once-a-day key (kept 8 days) or a file; this only reads them. Manual tasks come from plan:<date>.
const SITE = 'https://the-hour-brief.vercel.app';
const R2 = (process.env.R2_PUBLIC_URL || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev').replace(/\/$/, '');
const OPS_KEYS = [                     // [id, key prefix] — the key is `<prefix>:<date>`
  ['telegramChannel', 'digest:tg'], ['pushMorning', 'push:edition-sent'], ['pushInsight', 'push:insight-sent'], ['pushWeekly', 'push:reeng-sent'],
  ['review', 'kit:review'], ['ownerKit', 'kit:telegram'], ['ownerLinkedin', 'kit:telegramPost'], ['ownerShort', 'kit:telegramShort'],
  ['linkedinProfile', 'li:posted:member'], ['linkedinPage', 'li:posted:morning'], ['linkedinVoices', 'li:posted:leaders'],
  ['youtube', 'short:youtube'], ['instagram', 'short:instagram'],
  ['pushOpens', 'event:push_open'], ['pushStreak', 'push:streak-sent'],
  ['xThread', 'kit:x:thread'], ['xReplies', 'kit:x:replies'], ['xAfternoon', 'kit:x:afternoon'], ['xEvening', 'kit:x:evening'], ['xScore', 'kit:x:score'], ['xMorning', 'kit:telegramX'],
];
const head = (url) => fetch(url, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(6000) }).then((r) => r.ok).catch(() => null);
const getText = (url) => fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.text() : '')).catch(() => null);
async function ops(days) {
  const now = Date.now() + 5.5 * 3600 * 1000, dates = [];
  for (let i = 0; i < days; i++) dates.push(new Date(now - i * 864e5).toISOString().slice(0, 10));   // today first
  const cmds = [];
  for (const d of dates) { for (const [, k] of OPS_KEYS) cmds.push(['GET', `${k}:${d}`]); cmds.push(['HGETALL', `plan:${d}`]); }
  cmds.push(['GET', 'kit:telegram-chat'], ['SCARD', 'push:owner'], ['GET', 'ig:auth'], ['SCARD', 'push:tokens:ios'], ['SCARD', 'push:tokens:android'], ['GET', 'li:member-auth'], ['GET', 'li:auth']);
  const [out, editions, feed, socials, audio, shorts] = await Promise.all([
    pipeline(cmds),
    getText(`${SITE}/editions.json`),
    getText(`${SITE}/podcast.xml`),
    Promise.all(dates.map((d) => getText(`${SITE}/social/${d}.json`))),
    Promise.all(dates.map((d) => head(`${R2}/audio/${d}/manifest.json`))),
    Promise.all(dates.map((d) => head(`${R2}/shorts/${d}.json`))),
  ]);
  const per = OPS_KEYS.length + 1;
  const rows = dates.map((d, i) => {
    const got = {};
    OPS_KEYS.forEach(([id], k) => { const v = out[i * per + k]; got[id] = v == null ? null : id === 'pushOpens' ? Number(v) || 0 : (/^https?:/.test(v) ? v : true); });
    const plan = {}; const pr = out[i * per + OPS_KEYS.length] || []; for (let j = 0; j + 1 < pr.length; j += 2) plan[pr[j]] = pr[j + 1];
    let social = null; try { social = socials[i] ? JSON.parse(socials[i]) : null; } catch (e) { social = null; }
    return {
      date: d, sunday: new Date(d + 'T00:00:00Z').getUTCDay() === 0,
      edition: editions == null ? null : editions.includes(d), audio: audio[i], podcast: feed == null ? null : feed.includes(`hourbrief-${d}`),
      kit: !!social, xpack: !!(social && social.xpack), weekly: !!(social && social.weekly), voices: !!(social && social.leaders),
      short: shorts[i], ...got, plan,
    };
  });
  const tail = out.slice(dates.length * per);
  const json = (v) => { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const member = json(tail[5]), page = json(tail[6]), ig = json(tail[2]);
  const lastOf = (id) => { const r = rows.find((x) => x[id]); return r ? r.date : null; };
  return {
    generated: new Date().toISOString(), days: rows,
    connections: {
      telegram: { ok: !!tail[0] },
      ownerPhone: { ok: (Number(tail[1]) || 0) > 0 },
      pushDevices: { ios: Number(tail[3]) || 0, android: Number(tail[4]) || 0 },
      linkedinProfile: member ? { ok: (member.accessExp || member.expiresAt || 0) > Date.now(), expires: new Date(member.accessExp || member.expiresAt || 0).toISOString().slice(0, 10) } : { ok: false },
      linkedinPage: { ok: !!page, note: page ? '' : 'waiting for LinkedIn to approve the Community Management API' },
      instagram: { ok: !!ig, account: ig && ig.username, lastPost: lastOf('instagram') },
      youtube: { lastPost: lastOf('youtube') },
    },
  };
}

// ---- Podcast downloads (the feed's enclosures are /ep/<date>/<file>.mp3, rewritten here by vercel.json) ----
// Counts one download per listener (IP + app) per episode per day, the way podcast hosts do, then sends the app on to
// the audio on R2. Range probes after the first byte, HEAD requests and known bots are not counted.
function podApp(ua) {
  const u = String(ua || '');
  if (/bot|crawl|spider|curl|wget|python|node|undici|axios|go-http|java\/|podcastindex|feed|validator|check/i.test(u) && !/Podcasts\/|AppleCoreMedia/i.test(u)) return 'bot';
  if (/Spotify/i.test(u)) return 'spotify';
  if (/AppleCoreMedia|Podcasts\/|iTMS|Apple ?Podcasts|AirPods|watchOS/i.test(u)) return 'apple';
  if (/Amazon|Alexa|Echo|Kindle/i.test(u)) return 'amazon';
  if (/YouTube|Google-?Podcast|GoogleChirp|GSA\//i.test(u)) return 'google';
  if (/Overcast/i.test(u)) return 'overcast';
  if (/Pocket ?Casts/i.test(u)) return 'pocketcasts';
  if (/Castbox/i.test(u)) return 'castbox';
  if (/Saavn/i.test(u)) return 'jiosaavn';
  if (/Podcast ?Addict/i.test(u)) return 'podcastaddict';
  if (/Castro|Podverse|Fountain|AntennaPod|Podbean|Deezer|Audible|Goodpods/i.test(u)) return (u.match(/Castro|Podverse|Fountain|AntennaPod|Podbean|Deezer|Audible|Goodpods/i)[0]).toLowerCase();
  if (/Mozilla|Chrome|Safari|Firefox/i.test(u)) return 'browser';
  return 'other';
}
async function podcastDownload(req, res) {
  const ep = String(req.query.ep || ''), f = String(req.query.f || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ep) || !/^[a-z]+\.[0-9a-f]{8}\.mp3$/.test(f)) { res.status(404).end(); return; }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Location', `${R2}/audio/${ep}/${f}`);
  const range = String(req.headers.range || '');
  if (req.method === 'GET' && KV_URL && KV_TOKEN && (!range || /^bytes=0-/.test(range))) {
    const ua = String(req.headers['user-agent'] || ''), app = podApp(ua);
    if (app !== 'bot') {
      const fwd = req.headers['x-forwarded-for'], ip = (fwd ? String(fwd).split(',')[0].trim() : '') || 'unknown';
      const day = istToday(), who = crypto.createHash('sha256').update(`${ip}|${ua}|${ep}`).digest('hex').slice(0, 16);
      try {
        const add = await kv(['SADD', `pod:u:${day}`, who]);
        const keep = String(400 * 86400);
        if (add && add.result === 1) await pipeline([['HINCRBY', `pod:dl:${day}`, ep, '1'], ['HINCRBY', `pod:app:${day}`, app, '1'], ['EXPIRE', `pod:u:${day}`, '172800'], ['EXPIRE', `pod:dl:${day}`, keep], ['EXPIRE', `pod:app:${day}`, keep]]);
      } catch (e) { /* counting never blocks the audio */ }
    }
  }
  res.status(302).end();
}

// ---- Channels (growth.html's Channels tab): live Telegram / Instagram numbers, the daily snapshots (chan:<date>, written at
// 19:00 by post-digest via _kit.snapshotChannels, and YouTube's by .github/workflows/stats.yml), podcast downloads, and
// the numbers no API gives that the owner logs by hand (plan:<date> wafollowers, spotify). ----
// page (2026-12-23): optional URL-substring filter, e.g. '/events/' for Hour Brief Events' SEO dashboard.
async function searchConsole(days, page) {
  const o = JSON.parse(process.env.GSC_OAUTH || 'null');
  if (!o || !o.refresh_token) throw new Error('GSC_OAUTH not set');
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: o.client_id, client_secret: o.client_secret, refresh_token: o.refresh_token, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) throw new Error('sign-in refused: ' + (t.error || 'no token'));
  const end = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10), start = new Date(Date.now() + 5.5 * 3600e3 - (days - 1) * 864e5).toISOString().slice(0, 10);
  const q = async (dimensions, rowLimit) => {
    const r = await (await fetch('https://www.googleapis.com/webmasters/v3/sites/' + encodeURIComponent('sc-domain:thehourbrief.com') + '/searchAnalytics/query', {
      method: 'POST', headers: { authorization: 'Bearer ' + t.access_token, 'content-type': 'application/json' }, body: JSON.stringify({ startDate: start, endDate: end, dimensions, rowLimit, ...(page ? { dimensionFilterGroups: [{ filters: [{ dimension: 'page', operator: 'contains', expression: page }] }] } : {}) }) })).json();
    if (r.error) throw new Error(r.error.message);
    return (r.rows || []).map((x) => ({ key: x.keys[0], ...(x.keys[1] ? { page: x.keys[1] } : {}), imp: x.impressions, clk: x.clicks, pos: Math.round(x.position * 10) / 10 }));
  };
  // pairs (2026-12-18): which search lands on which page, for the SEO learning loop (tools/seo/signals.mjs)
  const [daily, queries, pages, pairs] = await Promise.all([q(['date'], 100), q(['query'], 50), q(['page'], 50), q(['query', 'page'], 300)]);
  return { start, end, daily, queries, pages, pairs, ...(page ? { filtered: page } : {}) };
}

// Indexing audit (2026-12-28): Search Console's URL Inspection for up to 20 of our own URLs per call (Google allows 2,000 a
// day). Read-only, same sign-in as searchConsole(). Says whether Google has the page indexed, and if not, why.
async function inspectUrls(urls) {
  const o = JSON.parse(process.env.GSC_OAUTH || 'null');
  if (!o || !o.refresh_token) throw new Error('GSC_OAUTH not set');
  const t = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: o.client_id, client_secret: o.client_secret, refresh_token: o.refresh_token, grant_type: 'refresh_token' }) })).json();
  if (!t.access_token) throw new Error('sign-in refused: ' + (t.error || 'no token'));
  return Promise.all(urls.map(async (u) => {
    try {
      const r = await (await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { method: 'POST',
        headers: { authorization: 'Bearer ' + t.access_token, 'content-type': 'application/json' },
        body: JSON.stringify({ inspectionUrl: u, siteUrl: 'sc-domain:thehourbrief.com' }) })).json();
      if (r.error) return { url: u, error: r.error.message };
      const x = (r.inspectionResult && r.inspectionResult.indexStatusResult) || {};
      return { url: u, verdict: x.verdict, coverage: x.coverageState, crawled: x.lastCrawlTime || null, canonical: x.googleCanonical || null, robots: x.robotsTxtState, fetch: x.pageFetchState };
    } catch (e) { return { url: u, error: e.message }; }
  }));
}

async function learnStats(days) {
  const dates = [];
  for (let i = 0; i < days; i++) dates.push(new Date(Date.now() + 5.5 * 3600 * 1000 - i * 864e5).toISOString().slice(0, 10));
  const rows = await pipeline(dates.map((d) => ['HGETALL', `learn:${d}`]));
  const daily = [], articles = {}, refs = {}, totals = { view: 0, read: 0, cta: 0, store: 0, brief: 0 };
  dates.forEach((d, i) => {
    const h = pairs(rows[i] || []);                   // pipeline() already returns each command's result
    daily.push({ date: d, view: h.view || 0, read: h.read || 0, cta: h.cta || 0, store: h.store || 0, brief: h.brief || 0 });
    for (const [k, n] of Object.entries(h)) {
      const [a, b] = k.split('|');
      if (!b) { if (a in totals) totals[a] += n; continue; }
      if (a === 'ref') { refs[b] = (refs[b] || 0) + n; continue; }
      const x = articles[b] || (articles[b] = { slug: b, view: 0, read: 0, cta: 0, store: 0, brief: 0 });
      if (a in x) x[a] += n;
    }
  });
  return { days, totals, daily: daily.reverse(), refs, articles: Object.values(articles).sort((x, y) => y.view - x.view).slice(0, 50) };
}

async function channels(days) {
  const { channelStats } = require('./_kit');
  const now = Date.now() + 5.5 * 3600 * 1000, dates = [];
  for (let i = days - 1; i >= 0; i--) dates.push(new Date(now - i * 864e5).toISOString().slice(0, 10));
  const cmds = [];
  for (const d of dates) cmds.push(['HGETALL', `chan:${d}`], ['HGETALL', `pod:dl:${d}`], ['HGETALL', `pod:app:${d}`], ['HGETALL', `plan:${d}`], ['HGETALL', `g:${d}`]);
  cmds.push(['GET', 'yt:stats']);
  const [out, live] = await Promise.all([pipeline(cmds), channelStats().catch((e) => ({ error: e.message }))]);
  const obj = (r) => { const o = {}; for (let i = 0; r && i + 1 < r.length; i += 2) o[r[i]] = r[i + 1]; return o; };
  // visits and "Get the app" taps that came from Substack posts (links tagged ?src=substack)
  const fromSubstack = (g) => { let v = 0, c = 0; for (const [k, n] of Object.entries(g)) { const p = k.split('|'); if (p[0] === 'v' && p[2] === 'substack') v += +n; else if (p[0] === 'c' && p[2] === 'substack') c += +n; } return { visits: v, taps: c }; };
  const rows = dates.map((d, i) => ({ date: d, chan: obj(out[i * 5]), dl: obj(out[i * 5 + 1]), apps: obj(out[i * 5 + 2]), plan: obj(out[i * 5 + 3]), ss: fromSubstack(obj(out[i * 5 + 4])) }));
  let yt = null; try { yt = JSON.parse(out[dates.length * 5] || 'null'); } catch (e) { yt = null; }
  return { generated: new Date().toISOString(), live, youtube: yt, days: rows, igStyle: await igStyle().catch(() => null) };
}

// The Instagram style test (tools/social/insta.mjs): the plan and each carousel's style and numbers.
async function igStyle() {
  // two image posts a day: the morning carousel and the evening quiz image (tools/social/insta.mjs)
  const [planRaw, cd, ed] = await pipeline([['GET', 'ig:style:plan'], ['SMEMBERS', 'ig:carousels'], ['SMEMBERS', 'ig:evenings']]);
  const items = (cd || []).map((d) => ['carousel', d, 'ig:carousel:', 'ig:cstats:']).concat((ed || []).map((d) => ['evening', d, 'ig:evening:', 'ig:estats:']))
    .sort((a, b) => (a[1] + a[0]).localeCompare(b[1] + b[0])).slice(-90);
  const r = items.length ? await pipeline(items.flatMap((x) => [['GET', x[2] + x[1]], ['GET', x[3] + x[1]]])) : [];
  const parse = (x) => { try { return JSON.parse(x || 'null'); } catch (e) { return null; } };
  return { plan: parse(planRaw), posts: items.map((x, i) => ({ date: x[1], kind: x[0], post: parse(r[i * 2]), stats: parse(r[i * 2 + 1]) })).filter((x) => x.post) };
}

const ACTIVITIES = [['quiz', 'quiz_done'], ['read', 'read_day'], ['voices', 'voices_read'], ['games', 'games_done']];
async function activityUsers() {
  const today = istToday(), dates = [];
  for (let t = Date.parse('2026-11-15T00:00:00Z'); ; t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); dates.push(d); if (d >= today) break; }
  const last = (n) => dates.slice(-n);
  const cmds = [];
  for (const [, ev] of ACTIVITIES) {
    const k = (ds) => ds.map((d) => `event:${ev}:devices:${d}`);
    cmds.push(['SUNION', ...k(dates)], ['SUNION', ...k(last(30))], ['SUNION', ...k(last(7))], ['SCARD', `event:${ev}:devices:${today}`]);
    for (const d of dates) cmds.push(['EXISTS', `event:${ev}:devices:${d}`]);
  }
  const r = await pipeline(cmds), out = {};
  let i = 0;
  for (const [id] of ACTIVITIES) {
    const all = r[i++] || [], d30 = r[i++] || [], d7 = r[i++] || [], now = Number(r[i++]) || 0;
    const ex = dates.map(() => r[i++]);
    out[id] = { all: all.length, d30: d30.length, d7: d7.length, today: now, since: dates[ex.findIndex((x) => Number(x) === 1)] || null };
  }
  return out;
}

async function appStats(n, end) {
  const dates = [], now = endAt(end);
  for (let i = n - 1; i >= 0; i--) dates.push(new Date(now - i * 864e5).toISOString().slice(0, 10));
  const cmds = [['HGETALL', 'device:firstseen'], ['HGETALL', 'device:platform']];
  for (const d of dates) cmds.push(['HGETALL', `f:${d}`], ['SMEMBERS', `active:${d}`], ['HGET', `g:${d}`, 'i|ios'], ['HGET', `g:${d}`, 'i|android']);
  const r = await pipeline(cmds);
  const first = {}, plat = {};
  for (let i = 0; r[0] && i < r[0].length; i += 2) first[r[0][i]] = r[0][i + 1];
  for (let i = 0; r[1] && i < r[1].length; i += 2) plat[r[1][i]] = r[1][i + 1];
  const active = dates.map((d, i) => new Set(r[2 + 4 * i + 1] || []));
  const byDay = {};
  for (const [dev, d] of Object.entries(first)) (byDay[d] = byDay[d] || []).push(dev);
  return {
    days: dates.map((d, i) => {
      const cohort = {};
      for (const pf of ['ios', 'android']) {
        const devs = (byDay[d] || []).filter((x) => plat[x] === pf);
        const d1 = i + 1 < dates.length ? devs.filter((x) => active[i + 1].has(x)).length : null;
        const d7 = i + 7 < dates.length ? devs.filter((x) => active.slice(i + 1, i + 8).some((s) => s.has(x))).length : null;
        cohort[pf] = { n: devs.length, d1, d7 };
      }
      return { date: d, f: pairs(r[2 + 4 * i]), appActive: active[i].size, installs: { ios: Number(r[2 + 4 * i + 2]) || 0, android: Number(r[2 + 4 * i + 3]) || 0 }, cohort };
    }),
  };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  // The visitor's country (Vercel's own IP lookup), for the regional editions (US, UK, EU; 2026-12-06). Country only,
  // nothing stored.
  if (req.method === 'GET' && req.query && req.query.action === 'geo') {
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json({ country: String(req.headers['x-vercel-ip-country'] || '').toUpperCase().slice(0, 2) });
    return;
  }
  if (req.method === 'GET' && req.query && req.query.action === 'report') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    try { res.status(200).json(await withPaused(report(Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 120), String(req.query.end || '')))); }
    catch (e) { res.status(500).json({ error: 'report failed', detail: e.message }); }
    return;
  }
  if ((req.method === 'GET' || req.method === 'HEAD') && req.query && req.query.ep) { await podcastDownload(req, res); return; }
  // App analytics (app-analytics.html): ?action=app&days=N -> the last N days (IST), oldest first, each with the feature counts
  // (f:<date>), the apps' active devices, installs by platform, and that day's install cohort: how many of the phones first
  // seen that day opened the app again the next day (d1) and within the next 7 days (d7); null until that window has passed.
  if (req.method === 'GET' && req.query && (req.query.action === 'app' || req.query.action === 'features')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    try { res.status(200).json(await withPaused(appStats(Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 180), String(req.query.end || '')))); }
    catch (e) { res.status(500).json({ error: 'app stats failed', detail: e.message }); }
    return;
  }
  // Learn (SEO) numbers for growth.html › SEO (owner, 2026-11-29: "analytics tracking for the SEO module")
  // Accounts for growth.html › Accounts (2026-12-06): counts only (total, phone vs Google/Apple, new per day). No numbers
  // or emails exist to show: phone numbers are stored only as a keyed hash and Google/Apple as their account id.
  if (req.method === 'GET' && req.query && req.query.action === 'accounts') {
    res.setHeader('Cache-Control', 'no-store');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    try {
      const keys = [];
      let cur = '0';
      do { const r = await kvRead(['SCAN', cur, 'MATCH', 'acct:*', 'COUNT', '1000']); cur = String((r.result || [])[0] || '0'); keys.push(...(((r.result || [])[1]) || [])); } while (cur !== '0' && keys.length < 100000);
      const uids = keys.filter((k) => k.split(':').length === 2);
      const fbKeys = keys.filter((k) => k.startsWith('acct:fb:'));
      const rows = await pipeline([...uids.map((k) => ['HGET', k, 'created']), ...fbKeys.map((k) => ['GET', k])]);
      const oauth = new Set(rows.slice(uids.length).map(String));
      const days = {};
      uids.forEach((k, i) => {
        const c = rows[i], t = /^\d+$/.test(String(c)) ? Number(c) : Date.parse(String(c || ''));
        const d = Number.isFinite(t) ? new Date(t + 5.5 * 3600 * 1000).toISOString().slice(0, 10) : 'unknown';
        const via = oauth.has(k.slice(5)) ? 'oauth' : 'phone';
        days[d] = days[d] || { phone: 0, oauth: 0 };
        days[d][via]++;
      });
      const oa = uids.filter((k) => oauth.has(k.slice(5))).length;
      res.status(200).json({ total: uids.length, phone: uids.length - oa, oauth: oa, days });
    } catch (e) { res.status(500).json({ error: 'accounts failed', detail: e.message }); }
    return;
  }
  if (req.method === 'GET' && req.query && req.query.action === 'push') {
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    const n = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 60);
    if (req.query.backup === '1') { res.status(200).json(await require('./_push').checkBackup()); return; }   // read-only: is the no-database push route working?
    const now = Date.now() + 5.5 * 3600 * 1000, dates = [];
    for (let i = 0; i < n; i++) dates.push(new Date(now - i * 864e5).toISOString().slice(0, 10));
    let rows;
    try { rows = await pipeline([...dates.map((d) => ['HGETALL', `pushstats:${d}`]), ...dates.map((d) => ['GET', `event:push_open:${d}`]), ['SCARD', 'push:tokens:ios'], ['SCARD', 'push:tokens:android']]); }
    catch (e) { res.status(500).json({ error: 'push stats failed', detail: e.message }); return; }
    const obj = (a) => pairs(a);                     // pipeline() already returns each command's result
    res.status(200).json({ generated: new Date().toISOString(), devices: { ios: Number(rows[2 * n]) || 0, android: Number(rows[2 * n + 1]) || 0 },
      days: dates.map((d, i) => ({ date: d, ...obj(rows[i]), opensAll: Number(rows[n + i]) || 0 })) });
    return;
  }
  if (req.method === 'GET' && req.query && req.query.action === 'learn') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    try { res.status(200).json(await learnStats(Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 120))); }
    catch (e) { res.status(500).json({ error: 'learn failed', detail: e.message }); }
    return;
  }
  // Google Search Console (2026-12-16): impressions, clicks and positions for sc-domain:thehourbrief.com, by day, search
  // and page. GSC_OAUTH = { client_id, client_secret, refresh_token } from the owner's one-time read-only sign-in.
  if (req.method === 'GET' && req.query && req.query.action === 'inspect') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    const urls = String(req.query.urls || '').split(',').filter((u) => /^https:\/\/www\.thehourbrief\.com\/[^\s]*$/.test(u)).slice(0, 20);
    try { res.status(200).json({ results: await inspectUrls(urls) }); } catch (e) { res.status(500).json({ error: 'inspect failed', detail: e.message }); }
    return;
  }
  if (req.method === 'GET' && req.query && req.query.action === 'search') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    try { res.status(200).json(await searchConsole(Math.min(Math.max(parseInt(req.query.days, 10) || 28, 1), 90), /^\/[a-z0-9/_-]{1,60}$/i.test(String(req.query.page || '')) ? String(req.query.page) : '')); }
    catch (e) { res.status(500).json({ error: 'search failed', detail: e.message }); }
    return;
  }
  // MCP connector + Telegram reader bot usage (2026-12-17; written by api/_usage.js): counters and unique visitors per day.
  if (req.method === 'GET' && req.query && req.query.action === 'usage') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    const n = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 120);
    const dates = [];
    for (let i = n - 1; i >= 0; i--) dates.push(new Date(Date.now() + 5.5 * 3600e3 - i * 86400e3).toISOString().slice(0, 10));
    const cmds = [];
    dates.forEach((d) => cmds.push(['HGETALL', `use:${d}`]));
    // PFCOUNT counts as a write (it is refused every time once the monthly limit is reached), so it is asked apart: null = not known
    let rows, uniq;
    try { [rows, uniq] = await Promise.all([pipeline(cmds), pipeRead(dates.flatMap((d) => [['PFCOUNT', `uu:mcp:${d}`], ['PFCOUNT', `uu:tg:${d}`]]), 4).catch(() => null)]); }
    catch (e) { res.status(500).json({ error: 'usage failed', detail: e.message }); return; }
    const days = dates.map((d, i) => ({ date: d, counts: pairs(rows[i]), mcpUsers: uniq ? Number(uniq[2 * i]) || 0 : null, tgUsers: uniq ? Number(uniq[2 * i + 1]) || 0 : null }));
    res.status(200).json({ days });
    return;
  }
  if (req.method === 'GET' && req.query && req.query.action === 'channels') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    try { res.status(200).json(await channels(Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 90))); }
    catch (e) { res.status(500).json({ error: 'channels failed', detail: e.message }); }
    return;
  }
  // Users by activity + the gift referral list (app-analytics.html, 2026-12-25): distinct phones/browsers that ever played the
  // quiz, read a brief, read Voices or played The Hour Word, from the event:<name>:devices:<date> sets (counted per device id)
  if (req.method === 'GET' && req.query && req.query.action === 'sprintfb') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    const r = await kvRead(['LRANGE', 'fb:sprint', '0', '199']).catch(() => null);
    res.status(200).json({ items: ((r && r.result) || []).map((x) => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean) });
    return;
  }
  if (req.method === 'GET' && req.query && req.query.action === 'users') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    try {
      const [users, gifts] = await Promise.all([activityUsers(), require('./_gift').list()]);
      res.status(200).json({ users, gifts });
    } catch (e) { res.status(500).json({ error: 'users failed', detail: e.message }); }
    return;
  }
  // The 9 AM sprint push, sent now to the owner's own paired phones only (push:owner), to try it (owner, 2026-12-25)
  if (req.method === 'POST' && req.query && req.query.action === 'sprint-test') {
    res.setHeader('Cache-Control', 'no-store');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    try {
      const K = require('./_kit');
      // ?pair=1: first pair the one phone that opened the app in the last 3 minutes as the owner's (_kit.pairOwnerPhone)
      const pair = req.query.pair === '1' ? await K.pairOwnerPhone({ dry: req.query.dry === '1', withinMs: (Math.min(10, Math.max(1, +req.query.mins || 3))) * 60 * 1000 }) : undefined;
      if (pair && !pair.ok) { res.status(200).json({ ok: false, pair }); return; }
      res.status(200).json({ ...(pair ? { pair } : {}), ...(await K.sendSprintPush({ owner: true, dry: req.query.dry === '1' })) });
    }
    catch (e) { res.status(500).json({ error: 'sprint test failed', detail: e.message }); }
    return;
  }
  if (req.method === 'GET' && req.query && req.query.action === 'gifts') {   // the Christmas gift links (api/_gift.js), growth.html › Gifts
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    try { res.status(200).json(await require('./_gift').list()); }
    catch (e) { res.status(500).json({ error: 'gifts failed', detail: e.message }); }
    return;
  }
  if (req.method === 'GET' && req.query && req.query.action === 'ops') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    try { res.status(200).json(await ops(Math.min(Math.max(parseInt(req.query.days, 10) || 7, 1), 8))); }
    catch (e) { res.status(500).json({ error: 'ops failed', detail: e.message }); }
    return;
  }
  // The growth plan's daily log (growth.html's Plan section): what the owner did each day and the X numbers they read off X.
  //   GET  ?action=plan&key=&days=N        -> { days: [{ date, plan: {field: value} }] }
  //   POST ?action=plan&key=  { date, field, value }   (fields below; checkboxes are '1' / '', numbers are digits)
  // Backlinks tracker (2026-12-18; growth.html › Backlinks): rows in five lists, one KV hash 'bl' (field <list>:<id> -> JSON).
  // Lists: dirs (directory submissions), queue (outreach targets), pitches (journalist requests), suppress (do-not-contact), links (earned).
  if (req.query && req.query.action === 'backlinks') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    if (req.method === 'GET') {
      let out;
      try { out = await pipeline([['HGETALL', 'bl']]); } catch (e) { res.status(500).json({ error: 'backlinks failed', detail: e.message }); return; }
      const r = out[0] || [], rows = {};
      for (let j = 0; j + 1 < r.length; j += 2) { const [list, id] = String(r[j]).split(':'); try { (rows[list] = rows[list] || {})[id] = JSON.parse(r[j + 1]); } catch (e) {} }
      res.status(200).json({ rows });
      return;
    }
    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
      b = b || {};
      const list = String(b.list || ''), id = String(b.id || '');
      if (!['dirs', 'queue', 'pitches', 'suppress', 'links'].includes(list) || !/^[a-z0-9-]{1,60}$/.test(id)) { res.status(400).json({ error: 'bad list or id' }); return; }
      if (b.delete) { await pipeline([['HDEL', 'bl', `${list}:${id}`]]); res.status(200).json({ ok: true }); return; }
      const row = {};
      for (const [k, v] of Object.entries(b.row || {})) { if (/^[a-z_]{1,24}$/.test(k)) row[k] = String(v == null ? '' : v).slice(0, 600); }
      row.updated = new Date().toISOString().slice(0, 10);
      await pipeline([['HSET', 'bl', `${list}:${id}`, JSON.stringify(row)]]);
      res.status(200).json({ ok: true, row });
      return;
    }
    res.status(405).end();
    return;
  }
  if (req.query && req.query.action === 'plan') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!STATS_KEY || String(req.query.key || '') !== STATS_KEY) { res.status(401).json({ error: 'wrong or missing key' }); return; }
    if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }
    if (req.method === 'GET') {
      const n = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 120);
      const now = Date.now() + 5.5 * 3600 * 1000, dates = [];
      for (let i = n - 1; i >= 0; i--) dates.push(new Date(now - i * 864e5).toISOString().slice(0, 10));
      let out;
      try { out = await pipeline(dates.map((d) => ['HGETALL', `plan:${d}`])); } catch (e) { res.status(500).json({ error: 'plan failed', detail: e.message }); return; }
      res.status(200).json({ days: dates.map((d, i) => ({ date: d, plan: (() => { const o = {}; const r = out[i] || []; for (let j = 0; j + 1 < r.length; j += 2) o[r[j]] = r[j + 1]; return o; })() })) });
      return;
    }
    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
      b = b || {};
      const CHECKS = ['x', 'thread', 'p1', 'p2', 'poll', 'status', 'reddit', 'quote', 'review', 'wachannel', 'substack', 'promo', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12', 'c13'], NUMS = ['replies', 'followers', 'impressions', 'visits', 'wafollowers', 'spotify', 'apple', 'substack_subs'];
      const date = String(b.date || ''), field = String(b.field || ''), value = String(b.value == null ? '' : b.value).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { res.status(400).json({ error: 'bad date' }); return; }
      let v;
      if (CHECKS.includes(field)) v = value === '1' ? '1' : '';
      else if (NUMS.includes(field)) { if (value !== '' && !/^\d{1,9}$/.test(value)) { res.status(400).json({ error: 'numbers only' }); return; } v = value; }
      else if (field === 'note') v = value.slice(0, 280);
      else { res.status(400).json({ error: 'unknown field' }); return; }
      await pipeline(v === '' ? [['HDEL', `plan:${date}`, field]] : [['HSET', `plan:${date}`, field, v], ['EXPIRE', `plan:${date}`, String(400 * 86400)]]);
      res.status(200).json({ ok: true, date, field, value: v });
      return;
    }
  }
  if (req.method !== 'POST') { res.status(405).json({ error: 'method not allowed' }); return; }
  if (!KV_URL || !KV_TOKEN) { res.status(500).json({ error: 'storage not configured' }); return; }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};

  // Feature use counts (mobile.js use()): { uses: [[feature, first], ...], pf: 'ios' | 'android' | 'web' }. No ID: "first" is
  // the device's own flag for its first use of that feature that day, so u|<feature>|<pf> counts people, <feature>|<pf> uses.
  //   f:<YYYY-MM-DD>  HASH  <feature>|<pf> uses   u|<feature>|<pf> people     (kept 400 days; growth.html › Features)
  if (Array.isArray(body.uses)) {
    const pf = ['ios', 'android', 'web'].includes(body.pf) ? body.pf : 'web';
    const f = `f:${istToday()}`, cmds = [];
    for (const u of body.uses.slice(0, 40)) {
      if (!Array.isArray(u) || !FEATURES.has(u[0])) continue;
      cmds.push(['HINCRBY', f, `${u[0]}|${pf}`, '1']);
      if (u[1] === 1) cmds.push(['HINCRBY', f, `u|${u[0]}|${pf}`, '1']);
    }
    if (cmds.length && KV_URL && KV_TOKEN) { if (Math.random() < 0.05) cmds.push(['EXPIRE', f, String(400 * 86400)]); await pipeline(cmds); }
    res.status(200).json({ ok: true });
    return;
  }

  // A Learn article's events (learn/*.html, tools/seo/learn.mjs): { learn: { slug, ev, ref } }. No ID, no cookie.
  //   learn:<YYYY-MM-DD>  HASH  <ev>|<slug>  count   <ev>  day total   ref|<ref>  views by where they came from   (400 days)
  if (body.learn && typeof body.learn === 'object') {
    const slug = String(body.learn.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 90);
    const ev = ['view', 'read', 'cta', 'store', 'brief'].includes(body.learn.ev) ? body.learn.ev : null;
    const ref = ['google', 'bing', 'chatgpt', 'perplexity', 'gemini', 'copilot', 'duckduckgo', 'social', 'site', 'other', 'direct'].includes(body.learn.ref) ? body.learn.ref : 'other';
    if (slug && ev) {
      const k = `learn:${istToday()}`, cmds = [['HINCRBY', k, `${ev}|${slug}`, '1'], ['HINCRBY', k, ev, '1']];
      if (ev === 'view') cmds.push(['HINCRBY', k, `ref|${ref}`, '1']);
      if (Math.random() < 0.05) cmds.push(['EXPIRE', k, String(400 * 86400)]);
      await pipeline(cmds);
    }
    res.status(200).json({ ok: true });
    return;
  }

  const deviceId = (body.deviceId || '').toString().trim().slice(0, 100) || null;
  const platform = (body.platform || '').toString().trim();
  const token = (body.token || '').toString().trim();
  const event = (body.event || '').toString().trim();
  const validPlatform = platform === 'ios' || platform === 'android';

  if (!deviceId && !token && !event) { res.status(400).json({ error: 'invalid request' }); return; }

  const jobs = [];
  const today = istToday();

  if (deviceId && validPlatform) {
    jobs.push(
      kv(['ZADD', 'device:lastseen', String(Date.now()), deviceId]),
      // a device's first launch is an install: tallied for the growth report
      kv(['HSETNX', 'device:firstseen', deviceId, today]).then((r) => (r && r.result === 1 ? kv(['HINCRBY', `g:${today}`, `i|${platform}`, '1']) : null)),
      kv(['HSET', 'device:platform', deviceId, platform]),
      ...(/^\d+(\.\d+){1,3}$/.test(String(body.version || '')) ? [kv(['HSET', 'device:version', deviceId, String(body.version).slice(0, 20)])] : []),
      kv(['SADD', `active:${today}`, deviceId]),
    );
  }

  if (token && validPlatform) {
    if (token.length > 400) { res.status(400).json({ error: 'invalid token' }); return; }
    jobs.push(
      kv(['SADD', `push:tokens:${platform}`, token]),
      kv(['ZADD', 'push:lastseen', String(Date.now()), token]),
    );
    // deviceId -> current token, so one specific device (the owner's, for the daily post kit) can be pushed to alone.
    if (deviceId) jobs.push(kv(['HSET', 'push:device-token', deviceId, token]));
  }

  if (event) {
    if (!ALLOWED_EVENTS.has(event)) { res.status(400).json({ error: 'unknown event' }); return; }
    // The quiz in the app: this phone's last played edition and its streak (for the 21:00 "keep your streak" push).
    // Whether this phone has the daily morning reminder on (capacitor-bridge.js setBell), for the reminder nudge push:
    // reminder:on HASH deviceId -> '1|<date>' or '0|<date>'
    if (event === 'reminder_state' && deviceId) jobs.push(kv(['HSET', 'reminder:on', deviceId, (body.on ? '1|' : '0|') + today]));
    // The 9 AM sprint (timer.js): who joined it (timer:on deviceId -> '1|<date>' / '0|<date>'), and the iPhone app's Live
    // Activity push-to-start token (timer:lat deviceId -> hex), which lets the 09:00 push start the lock-screen countdown
    // + the reader's own time and length (2026-12-26): '1|<date>|HH:MM|minutes' (_kit.sprintPrefs)
    if (event === 'timer_state' && deviceId) {
      const at = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.at || '')) ? String(body.at) : '', m = [3, 4, 5, 6, 7, 8, 10].includes(+body.m) ? String(+body.m) : '';
      jobs.push(kv(['HSET', 'timer:on', deviceId, (body.on ? '1|' : '0|') + today + (at || m ? `|${at}|${m}` : '')]));
    }
    // How the sprint went (timer.js finish screen): mood 1-3 and an optional line; one per phone a day, the last 500 kept
    // (app-analytics.html › Sprint feedback, ?action=sprintfb)
    if (event === 'sprint_fb' && deviceId && [1, 2, 3].includes(+body.mood)) {
      const once = await kv(['SET', `fb:sprint:${deviceId}:${today}`, '1', 'NX', 'EX', '90000']).catch(() => null);
      if (once && once.result === 'OK') {
        const row = { t: Date.now(), mood: +body.mood, text: String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 280), m: +body.m || 5, at: String(body.at || '').slice(0, 5), pf: ['ios', 'android', 'web'].includes(body.pf) ? body.pf : '', n: Math.min(3, Math.max(0, +body.n || 0)) };
        jobs.push(kv(['LPUSH', 'fb:sprint', JSON.stringify(row)]), kv(['LTRIM', 'fb:sprint', '0', '499']));
      }
    }
    if (event === 'timer_lat' && deviceId && /^[0-9a-f]{32,400}$/i.test(String(body.token || ''))) jobs.push(kv(['HSET', 'timer:lat', deviceId, String(body.token).toLowerCase()]));
    if (event === 'quiz_done' && deviceId) {
      const d = String(body.date || ''), n = parseInt(body.streak, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Math.abs(Date.parse(d + 'T00:00:00Z') - Date.now()) < 4 * 864e5 && n >= 0 && n < 5000) {
        jobs.push(kv(['HSET', 'quiz:last', deviceId, `${d}|${n}`]), kv(['SADD', `quiz:done:${d}`, deviceId]), ...(Math.random() < 0.2 ? [kv(['EXPIRE', `quiz:done:${d}`, String(4 * 86400)])] : []));
      }
    }
    // the reading streak (mobile.js markRead): this phone's last read edition and its run, for the 21:00 reading-streak push
    if (event === 'read_day' && deviceId) {
      const d = String(body.date || ''), n = parseInt(body.streak, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Math.abs(Date.parse(d + 'T00:00:00Z') - Date.now()) < 4 * 864e5 && n >= 0 && n < 5000) {
        jobs.push(kv(['HSET', 'read:last', deviceId, `${d}|${n}`]), kv(['SADD', `read:done:${d}`, deviceId]), ...(Math.random() < 0.2 ? [kv(['EXPIRE', `read:done:${d}`, String(4 * 86400)])] : []));
      }
    }
    if (event === 'games_done' && deviceId && /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || ''))) {
      jobs.push(kv(['SADD', `games:done:${body.date}`, deviceId]), ...(Math.random() < 0.2 ? [kv(['EXPIRE', `games:done:${body.date}`, String(4 * 86400)])] : []));
      // The Hour Word streak (2026-12-25), for the 21:00 "keep your word streak" push: the last solved date and the run
      const n = Math.max(0, Math.min(999, parseInt(body.streak, 10) || 0));
      if (body.won === true && n) jobs.push(kv(['HSET', 'games:last', deviceId, `${body.date}|${n}`]));
    }
    jobs.push(kv(['INCR', `event:${event}:${today}`]));
    if (event === 'push_open' && (body.platform === 'ios' || body.platform === 'android')) jobs.push(kv(['HINCRBY', `pushstats:${today}`, `open_${body.platform}`, '1']));
    if (event === 'push_open' && (body.platform === 'ios' || body.platform === 'android') && /^(morning|quiz|streak|readstreak|games|gift|timer|comeback|owner|reminder|update|id_(learned|pro|friends|office)_[gl]|nudge_(question|story))$/.test(String(body.kind || ''))) jobs.push(kv(['HINCRBY', `pushstats:${today}`, `${body.kind}|open_${body.platform}`, '1']));
    // shown on the phone (iPhone: the notification extension reports each push it receives, app 1.1.8+)
    if (event === 'push_recv' && (body.platform === 'ios' || body.platform === 'android')) jobs.push(kv(['HINCRBY', `pushstats:${today}`, `recv_${body.platform}`, '1']));
    if (deviceId) jobs.push(kv(['SADD', `event:${event}:devices:${today}`, deviceId]));
    // growth tallies, by source (and place); unknown values fall back to a bucket rather than being dropped
    const src = slug(body.src, 'unknown'), place = slug(body.place, 'none');
    const g = `g:${today}`;
    let field = null, field2 = null;
    const web = /^web_open_(ios|android|desktop)$/.exec(event), link = /^app_link_(ios|android|desktop)$/.exec(event);
    if (web) { field = `v|${web[1]}|${src}`; if (body.new === 1 || body.new === '1') field2 = `n|${web[1]}|${src}`; if (body.host === 'new' || body.host === 'old') jobs.push(kv(['HINCRBY', g, `h|${body.host}`, '1'])); }
    else if (link) field = `c|${link[1]}|${src}|${place}`;
    else if (event === 'podcast_out') field = `p|${place}|${src}`;
    else if (event === 'channel_out') field = `j|${place}|${src}`;
    else if (event === 'app_prompt_shown') field = `s|${place}`;
    else if (event === 'install_nudge_shown') field = `s|${place === 'getapp-card' ? 'getapp-card' : 'getapp-bar'}`;
    if (field) jobs.push(kv(['HINCRBY', g, field, '1']));
    if (field2) jobs.push(kv(['HINCRBY', g, field2, '1']));
    if (field && Math.random() < 0.05) jobs.push(kv(['EXPIRE', g, String(400 * 86400)]));
  }

  // The backup list for the morning push, kept by Firebase and not our database (_push.js joinTopic). The app asks for it when
  // this phone's token is new to it or a week old; independent of the database, so it also works while that is down.
  let topic;
  const join = token && validPlatform && body.topic === 1 ? require('./_push').joinTopic([token]).then((r) => { topic = r.ok === 1; }, (e) => { topic = false; console.error('topic join failed', e.code || e.message); }) : null;
  try { await Promise.all(jobs); } finally { if (join) await join; }
  res.status(200).json({ ok: true, ...(join ? { topic } : {}) });
};

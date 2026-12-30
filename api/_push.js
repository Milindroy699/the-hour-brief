// Shared Firebase Cloud Messaging + Redis token-set helpers for push-edition.js and
// push-reengagement.js. Tokens are FCM registration tokens for both platforms — on iOS this
// is the token AppDelegate.swift hands over after exchanging the raw APNs token with Firebase
// (see mobile/ios/App/App/AppDelegate.swift), not the raw APNs token itself.
// firebase-admin v14 dropped the admin.credential.cert() / admin.messaging() namespace object
// style in favor of modular subpath imports — require('firebase-admin') alone no longer exposes
// either.
const { initializeApp, cert } = require('firebase-admin/app');
const { getMessaging } = require('firebase-admin/messaging');

const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;

async function kv(command) {
  const path = command.map((c) => encodeURIComponent(c)).join('/');
  const r = await fetch(`${KV_URL}/${path}`, { headers: { Authorization: `Bearer ${KV_TOKEN}` } });
  return r.json();
}

// Over its monthly limit the database refuses most requests but not all (29 Dec 2026: about 1 in 3 got through). Where half an
// answer is worse than none (who to push to, was it sent), ask again a few times; throws when it really is down.
async function kvSure(command, tries = 10) {
  let why = '';
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, 40 * i));
    const r = await kv(command).catch((e) => ({ error: e.message }));
    if (r && !r.error && r.result !== undefined) return r;
    why = String((r && r.error) || 'no answer').slice(0, 60);
  }
  throw new Error('database down: ' + why);
}

let app;
function firebaseApp() {
  if (app) return app;
  app = initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    }),
  });
  return app;
}

async function allTokens() {
  const [ios, android] = await Promise.all([
    kvSure(['SMEMBERS', 'push:tokens:ios']).catch(() => ({})),
    kvSure(['SMEMBERS', 'push:tokens:android']).catch(() => ({})),
  ]);
  return Array.from(new Set([...(ios.result || []), ...(android.result || [])]));
}

// Tokens not seen (re-registered, which happens on every app launch) since the cutoff. A token
// that has never been recorded in push:lastseen at all (e.g. registered before this tracking
// existed) counts as lapsed too, which is the right default until it next re-registers.
async function lapsedTokens(days) {
  const cutoff = Date.now() - days * 86400 * 1000;
  const [all, recent] = await Promise.all([
    allTokens(),
    kv(['ZRANGEBYSCORE', 'push:lastseen', cutoff, '+inf']),
  ]);
  const recentSet = new Set(recent.result || []);
  return all.filter((t) => !recentSet.has(t));
}

// Brand on every push (owner, 2026-12-03: "users can't recall the brand"): the hourglass before the title, and a picture
// (api/og type=push: logo, wordmark, the headline in the house serif, and the story's own picture when the push opens a
// story, /s/<date>/<id>). Android shows it at once; iPhone from the app build with the notification extension
// (mutable-content asks iOS to hand the push to it).
const SITE = 'https://the-hour-brief.vercel.app';
const R2 = 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev';
const LANE_LABEL = { ai: 'AI & Tech', biz: 'Business', mkt: 'Markets' };
// No ⏳ emoji in front any more (owner, 2026-12-15): it showed as a generic yellow hourglass next to our own icon on Android.
function brandTitle(t) { return String(t || 'The Hour Brief').trim().replace(/^[\u231b\u23f3]\s*/, ''); }
function pushImage({ title, url, label }) {
  const q = new URLSearchParams({ type: 'push', t: String(title || '').replace(/^[\u231b\u23f3]\s*/, '') });
  const m = /\/s\/(\d{4}-\d{2}-\d{2})\/([a-z]{1,8})-(\d{1,3})/.exec(String(url || ''));
  if (m) { q.set('pic', `${R2}/social/art/${m[1]}/${m[2]}-${m[3]}.jpg`); if (LANE_LABEL[m[2]]) q.set('k', LANE_LABEL[m[2]]); }
  if (label) q.set('k', label);
  return `${SITE}/api/og?${q.toString()}`;
}
async function sendToTokens(tokens, { title, body, url, image, label, kind, tag }) {   // tag: a second push with the same tag replaces the first
  url = require('./_edition').toApp(url);   // a push must open the app: only the vercel.app address is claimed by the apps
  firebaseApp();
  const img = image === false ? null : image || pushImage({ title, url, label });
  title = brandTitle(title);
  const message = {
    notification: { title, body, ...(img ? { image: img } : {}) },
    // apns-priority 10 + interruption-level time-sensitive: without these, iOS can silently defer
    // delivery into Scheduled Summary (bundled, non-immediate) instead of showing the push right away.
    apns: {
      headers: { 'apns-priority': '10', 'apns-push-type': 'alert', ...(tag ? { 'apns-collapse-id': tag } : {}) },
      payload: { aps: { sound: 'default', 'interruption-level': 'time-sensitive', ...(img ? { 'mutable-content': 1 } : {}) } },
      ...(img ? { fcm_options: { image: img } } : {}),
    },
    android: { priority: 'high', notification: { sound: 'default', color: '#5b3e96', ...(tag ? { tag } : {}), ...(img ? { image: img } : {}) } },
  };
  // kind: which daily push this is (morning / quiz / streak / comeback / owner), for growth.html's per-push funnel; the
  // app sends it back with the open
  if (url || kind) message.data = { ...(url ? { url } : {}), ...(kind ? { kind } : {}) };

  let successCount = 0;
  let failureCount = 0;
  const invalid = [];
  // per platform, per IST day (growth.html › Push notifications): sent = handed to Firebase, ok = accepted for delivery,
  // fail = refused (expired token, unregistered app…), with the error kinds
  const iosSet = new Set(((await kvSure(['SMEMBERS', 'push:tokens:ios']).catch(() => null)) || {}).result || []);
  const statDay = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10), stat = {};
  const bump = (f, n = 1) => { stat[f] = (stat[f] || 0) + n; if (kind && !/^err_/.test(f)) stat[`${kind}|${f}`] = (stat[`${kind}|${f}`] || 0) + n; };

  for (let i = 0; i < tokens.length; i += 500) {
    const chunk = tokens.slice(i, i + 500);
    const resp = await getMessaging().sendEachForMulticast({ tokens: chunk, ...message });
    successCount += resp.successCount;
    failureCount += resp.failureCount;
    resp.responses.forEach((r, j) => {
      const pf = iosSet.has(chunk[j]) ? 'ios' : 'android';
      bump(`sent_${pf}`);
      if (r.success) { bump(`ok_${pf}`); return; }
      bump(`fail_${pf}`);
      bump(`err_${pf}_${String((r.error && r.error.code) || 'unknown').replace(/^messaging\//, '')}`);
      const code = r.error && r.error.code;
      const token = chunk[j];
      // tokenTail lets this be cross-referenced against a SMEMBERS push:tokens:ios/android dump
      // to identify which platform/registration actually failed, without logging the full token.
      console.error('push send failed', { code, message: r.error && r.error.message, tokenTail: token.slice(-16) });
      if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
        invalid.push(token);
      }
    });
  }

  try {
    const cmds = Object.entries(stat).map(([f, n]) => ['HINCRBY', `pushstats:${statDay}`, f, String(n)]);
    if (cmds.length) { await Promise.all(cmds.map((c) => kv(c))); await kv(['EXPIRE', `pushstats:${statDay}`, String(120 * 86400)]); }
  } catch (e) { /* stats only */ }

  if (invalid.length) {
    await Promise.all(invalid.flatMap((t) => [
      kv(['SREM', 'push:tokens:ios', t]),
      kv(['SREM', 'push:tokens:android', t]),
      kv(['ZREM', 'push:lastseen', t]),
    ]));
    // also forget the dead token per device (2026-12-19): owner kit, quiz, update and reminder pushes read
    // push:device-token, so a reinstalled phone's old token kept failing every day (owner alerts 9/9 on Android).
    // An owner device whose token died is unpaired too; re-pair from the new install.
    try {
      const dead = new Set(invalid);
      const all = ((await kv(['HGETALL', 'push:device-token'])) || {}).result || [];
      const gone = [];
      for (let i = 0; i < all.length; i += 2) if (dead.has(all[i + 1])) gone.push(all[i]);
      if (gone.length) await Promise.all([kv(['HDEL', 'push:device-token', ...gone]), kv(['SREM', 'push:owner', ...gone])]);
    } catch (e) { /* best effort */ }
  }

  return { total: tokens.length, successCount, failureCount, removed: invalid.length };
}

// Sends the "today's edition is ready" push, independently dedupe-keyed from post-digest.js's
// own Telegram dedupe so a Telegram failure never blocks the push, or vice versa. `d` is a
// buildDigest() result the caller already has (post-digest.js and push-edition.js both do).
// `payload` (from _kit.morningPushPayload): the day's sharpest-insight hook, opening its story (owner, 2026-11-21: installs
// were allowing notifications but not coming back to "Edition N is ready").
// ---- the backup for the morning push (owner, 2026-12-29: "do free backup for notifications so that they dont start failing") ----
// The list of phones lives only in the KV database; when that hit its monthly limit on 28 Dec 2026 nobody got a push. So every
// phone also joins a Firebase topic (Google keeps that list, free): on opening the app (api/track.js) and, for phones that
// don't open it, from the token list once a week while the database works. If the database doesn't answer, the morning push
// goes to the topic. Personal pushes (streaks, quiz by reader) need the database and are not covered.
const TOPIC = 'hb-morning';
async function joinTopic(tokens) {
  const out = { ok: 0, failed: 0, errors: {} };
  if (!process.env.FIREBASE_PROJECT_ID || !tokens.length) return out;
  firebaseApp();
  for (let i = 0; i < tokens.length; i += 1000) {
    const r = await getMessaging().subscribeToTopic(tokens.slice(i, i + 1000), TOPIC);
    out.ok += r.successCount; out.failed += r.failureCount;
    (r.errors || []).forEach((e) => { const c = String((e.error && e.error.code) || 'unknown').replace(/^messaging\//, ''); out.errors[c] = (out.errors[c] || 0) + 1; });
  }
  return out;
}
// With the database down nothing remembers "already sent today", and five cron slots can send the morning push. So the slot
// is worked out, not remembered: the first one at least 5 minutes after the edition was published (its commit on GitHub).
// Every slot reaches the same answer, so exactly one sends. Publish time unknown: the 07:30 slot only.
const MORNING_SLOTS = ['0 2 * * *', '30 2 * * *', '0 4 * * *', '30 4 * * *', '30 5 * * *', '30 12 * * *'];   // UTC, in order (post-digest.js)
function backupSlot(date, publishedAt, slots = MORNING_SLOTS) {
  const at = Date.parse(publishedAt || '');
  if (!at) return slots[0];
  return slots.find((s) => { const [m, h] = s.split(' ').map(Number); return Date.parse(`${date}T00:00:00Z`) + (h * 60 + m) * 60000 >= at + 5 * 60000; }) || null;
}
// When a day's file first reached GitHub: the edition ("Publish edition …") or, with kit, the post kit (social/<date>.json)
async function publishedAt(d, { kit = false } = {}) {
  const token = process.env.GH_COMMIT_TOKEN;
  const get = (auth) => fetch(`https://api.github.com/repos/Milindroy699/the-hour-brief/commits?path=${kit ? `social/${d.date}.json` : 'index.html'}&per_page=60&since=${new Date(Date.parse(d.date + 'T00:00:00Z') - 6 * 3600e3).toISOString()}`,
    { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'the-hour-brief', ...(auth ? { Authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const list = (token && await get(true)) || await get(false) || [];
  const c = (kit ? list : list.filter((x) => /^Publish edition/.test(x.commit.message) && x.commit.message.includes(d.date))).pop();   // the first one that day
  return c ? c.commit.committer.date : null;
}
// Over its limit the database refuses every write (nothing at all was saved on 29 Dec 2026) while many reads still work, so no
// job can note "already sent". post-digest.js asks this first and then lets only one slot do each job.
async function writesBlocked() {
  if (!KV_URL || !KV_TOKEN) return false;
  return kvSure(['SET', 'push:write-check', '1', 'EX', '60'], 8).then(() => false, () => true);
}
function morningMessage({ title, body, url, image, label }, date) {
  url = require('./_edition').toApp(url);
  const img = image === false ? null : image || pushImage({ title, url, label });
  return {
    topic: TOPIC,
    notification: { title: brandTitle(title), body, ...(img ? { image: img } : {}) },
    data: { url, kind: 'morning' },
    apns: {
      headers: { 'apns-priority': '10', 'apns-push-type': 'alert', 'apns-collapse-id': `morning-${date}` },
      payload: { aps: { sound: 'default', 'interruption-level': 'time-sensitive', ...(img ? { 'mutable-content': 1 } : {}) } },
      ...(img ? { fcm_options: { image: img } } : {}),
    },
    android: { priority: 'high', notification: { sound: 'default', color: '#5b3e96', tag: `morning-${date}`, ...(img ? { image: img } : {}) } },
  };
}
async function sendMorningBackup(d, payload, { slot, force, dry } = {}) {
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
  if (!force) {
    const mine = backupSlot(d.date, await publishedAt(d));
    if (!slot || slot !== mine) return { ok: true, backup: true, skipped: `database down: the morning push belongs to slot "${mine}"` };
  }
  firebaseApp();
  try {
    const id = await getMessaging().send(morningMessage(payload, d.date), !!dry);
    console.warn('morning push: database down, sent to the topic', id);
    if (!dry) await kvSure(['SET', `push:edition-sent:${d.date}`, '1', 'EX', '691200', 'NX']).catch(() => null);   // it may be only half down
    return { ok: true, backup: true, date: d.date, id };
  } catch (e) { return { ok: false, backup: true, error: 'topic send failed', detail: `${e.code || ''} ${e.message}`.trim() }; }
}
// Read-only: would the backup work right now? Firebase checks the message without delivering it.
async function checkBackup() {
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, error: 'firebase not configured' };
  firebaseApp();
  const date = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10), out = { ok: true, topic: TOPIC };
  try { await getMessaging().send(morningMessage({ title: 'check', body: 'check', url: 'https://the-hour-brief.vercel.app/' }, date), true); out.send = 'ok'; } catch (e) { out.ok = false; out.send = e.code || e.message; }
  // joining is allowed when Google answers about the (made-up) phone, rather than refusing us
  try { out.join = (await joinTopic(['check-not-a-phone'])).errors; } catch (e) { out.ok = false; out.join = e.code || e.message; }
  out.published = await publishedAt({ date }); out.slotToday = backupSlot(date, out.published);
  const first = await kv(['GET', `push:edition-sent:${date}`]).catch((e) => ({ error: e.message })), p = first.error ? await kvSure(['GET', `push:edition-sent:${date}`]).catch((e) => ({ error: e.message })) : first;
  out.database = p.error ? 'down' : first.error ? 'half down' : 'up';
  if (!p.error) { out.morningSent = !!p.result; out.lastJoin = JSON.parse(((await kvSure(['GET', 'push:topic-last']).catch(() => null)) || {}).result || 'null'); }
  return out;
}

// skipTokens: phones that got the morning sprint instead (_kit.sendSprintPush morning, app 1.2.1+)
// slot: the cron slot this runs in (post-digest.js), for the backup
async function sendEditionPush(d, { force, payload: custom, dry, skipTokens, slot } = {}) {
  const payload = custom || {
    title: `Edition ${d.edition} is ready`,
    body: 'AI & Tech, Product & Business, and the Markets — today’s brief is in.',
    url: d.editionUrl,
  };
  if (dry) return { ok: true, dry: true, payload };
  const skip = new Set(skipTokens || []), key = `push:edition-sent:${d.date}`;
  let tokens, unsaved = false;
  try {
    if (!force && (await kvSure(['GET', key])).result) return { ok: true, skipped: 'already pushed', date: d.date };
    const [ios, android] = await Promise.all([kvSure(['SMEMBERS', 'push:tokens:ios']), kvSure(['SMEMBERS', 'push:tokens:android'])]);
    tokens = [...new Set([...(ios.result || []), ...(android.result || [])])].filter((t) => !skip.has(t));
    if (!tokens.length) {
      if (skip.size) await kvSure(['SET', key, '1', 'EX', '691200', 'NX']).catch(() => null);   // so the 18:00 catch-up doesn't send it
      return { ok: true, skipped: skip.size ? 'every phone got the morning sprint' : 'no registered devices' };
    }
    if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };
    if (!force) {
      const c = await kvSure(['SET', key, '1', 'EX', '691200', 'NX']).catch(() => null);
      if (c && c.result === null) return { ok: true, skipped: 'already pushed', date: d.date };
      if (!c) {   // the list of phones can be read but "sent today" can't be saved: send to every phone, in the one slot that is ours
        const mine = backupSlot(d.date, await publishedAt(d));
        if (!slot || slot !== mine) return { ok: true, backup: true, skipped: `nothing can be saved: the morning push belongs to slot "${mine}"` };
        unsaved = true;
      }
    }
  } catch (e) { return sendMorningBackup(d, payload, { slot, force }); }
  try {
    const result = await sendToTokens(tokens, { ...payload, kind: 'morning', tag: `morning-${d.date}` });
    // once a week: every registered phone into the backup topic (never blocks or fails the push itself)
    try {
      const wk = unsaved ? null : await kvSure(['SET', 'push:topic-sync', d.date, 'NX', 'EX', String(6.5 * 86400)]);
      if (unsaved) {   // the database may stop answering altogether tomorrow: get everyone onto the backup list now
        result.backupJoined = await joinTopic([...new Set([...tokens, ...skip])]).catch((e) => ({ ok: 0, error: e.code || e.message }));
        console.warn('morning push: sent, nothing saved; backup list', JSON.stringify(result.backupJoined));
      } else if (wk.result === 'OK') {
        const j = result.backupJoined = await joinTopic([...new Set([...tokens, ...skip])]).catch((e) => ({ ok: 0, error: e.code || e.message }));
        if (!j.ok) await kvSure(['DEL', 'push:topic-sync']);   // nobody joined: try again tomorrow
        await kvSure(['SET', 'push:topic-last', JSON.stringify({ date: d.date, ...j })]);   // shown by checkBackup
      }
    } catch (e) { /* next morning */ }
    return { ok: true, date: d.date, ...(unsaved ? { unsaved } : {}), ...result };
  } catch (e) {
    if (!force && !unsaved) await kvSure(['DEL', key]).catch(() => null);   // let the retry window send it instead
    return { ok: false, error: 'push send failed', detail: e.message };
  }
}

// Sends the weekly win-back push to devices lapsed `days`+ (default 7). Independently dedupe-keyed
// by date, same pattern as sendEditionPush — safe to call from a cron gated to a specific day
// without worrying about the two daily retry windows double-sending it.
async function sendReengagementPush({ force, days = 7 } = {}) {
  const payload = {
    title: 'Your daily brief is waiting',
    body: 'Catch up on AI, business and markets — a fresh edition every morning.',
    url: 'https://the-hour-brief.vercel.app/',
  };
  const today = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const tokens = await lapsedTokens(days);
  if (!tokens.length) return { ok: true, skipped: 'no lapsed devices' };
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, skipped: 'firebase not configured' };

  const key = `push:reeng-sent:${today}`;
  if (!force) {
    const claimed = await kv(['SET', key, '1', 'EX', '691200', 'NX']);
    if (claimed.result === null) return { ok: true, skipped: 'already sent today', date: today };
  }
  try {
    const result = await sendToTokens(tokens, { ...payload, kind: 'comeback' });
    return { ok: true, date: today, days, ...result };
  } catch (e) {
    if (!force) await kv(['DEL', key]);
    return { ok: false, error: 'push send failed', detail: e.message };
  }
}

// Read-only health check: asks FCM to validate every registered token in dry-run mode (nothing is delivered), and
// reports per platform how many are valid and the error codes for the rest, plus which daily pushes were recorded
// as sent and how recently devices re-registered.
async function checkPushHealth() {
  if (!process.env.FIREBASE_PROJECT_ID) return { ok: false, error: 'firebase not configured' };
  firebaseApp();
  const out = { ok: true, platforms: {} };
  for (const platform of ['ios', 'android']) {
    const tokens = ((await kv(['SMEMBERS', `push:tokens:${platform}`])) || {}).result || [];
    const p = { tokens: tokens.length, valid: 0, errors: {} };
    for (let i = 0; i < tokens.length; i += 500) {
      const chunk = tokens.slice(i, i + 500);
      const resp = await getMessaging().sendEachForMulticast({ tokens: chunk, notification: { title: 'check', body: 'check' } }, true);
      p.valid += resp.successCount;
      resp.responses.forEach((r) => { if (!r.success) { const code = (r.error && r.error.code) || 'unknown'; p.errors[code] = (p.errors[code] || 0) + 1; } });
    }
    out.platforms[platform] = p;
  }
  const day = (n) => new Date(Date.now() + 5.5 * 3600 * 1000 - n * 86400000).toISOString().slice(0, 10);
  out.sent = {};
  for (const n of [0, 1, 2]) {
    const d = day(n);
    out.sent[d] = {
      edition: !!(((await kv(['EXISTS', `push:edition-sent:${d}`])) || {}).result),
      insight: !!(((await kv(['EXISTS', `push:insight-sent:${d}`])) || {}).result),
    };
  }
  const week = Date.now() - 7 * 86400000;
  out.tokensSeenLast7Days = ((await kv(['ZCOUNT', 'push:lastseen', String(week), '+inf'])) || {}).result || 0;
  return out;
}

// The 9 AM sprint (owner, 2026-12-25: "a 5 min countdown timer at 9 am", on both platforms, "with some nice banner").
// targets: [{ token, pf: 'ios'|'android', lat?: Live Activity push-to-start token, native?: app 1.2.1+ }]. Three ways:
//  - iPhone 1.2.1+ with a push-to-start token: the push STARTS the lock-screen / Dynamic Island countdown (SprintAttributes,
//    HourWidget.swift) with its own alert. If Apple refuses it, that phone gets the plain push instead.
//  - Android 1.2.1+: a data-only message; the app's TimerMessagingService draws a notification whose clock counts down to
//    p.end, with the banner as its big picture.
//  - everyone else (older apps): the usual push with the banner, through sendToTokens.
// p: { title, body, url, image, end (ms) }
async function sendSprint(targets, p) {
  firebaseApp();
  const statDay = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10), stat = {};
  const bump = (f) => { stat[f] = (stat[f] || 0) + 1; if (!/^err_/.test(f)) stat[`timer|${f}`] = (stat[`timer|${f}`] || 0) + 1; };
  const title = brandTitle(p.title), now = Date.now(), endS = Math.floor(p.end / 1000);
  const msgs = [], plain = [], out = { live: 0, countdown: 0, plain: 0, failed: 0 };
  for (const t of targets) {
    if (t.pf === 'ios' && t.lat) {
      msgs.push([t, { token: t.token, apns: { liveActivityToken: t.lat, headers: { 'apns-priority': '10' }, payload: { aps: {
        timestamp: Math.floor(now / 1000), event: 'start', 'content-state': { done: 0, total: 3 }, 'stale-date': endS,
        'attributes-type': 'SprintAttributes', attributes: { endEpoch: p.end / 1000, title: p.name || 'The 5-minute sprint' },
        alert: { title, body: p.body }, sound: 'default', 'interruption-level': 'time-sensitive',
      } } } }]);
    } else if (t.pf === 'android' && t.native) {
      const u = new URL(p.url); u.searchParams.set('src', 'push-timer-n');
      msgs.push([t, { token: t.token, data: { kind: 'timer', title, body: p.body, url: u.toString(), end: String(p.end), image: p.image || '' },
        android: { priority: 'high', ttl: Math.max(60, p.end - now) } }]);
    } else plain.push(t.token);
  }
  for (let i = 0; i < msgs.length; i += 500) {
    const chunk = msgs.slice(i, i + 500);
    const resp = await getMessaging().sendEach(chunk.map((m) => m[1]));
    resp.responses.forEach((r, j) => {
      const t = chunk[j][0];
      bump(`sent_${t.pf}`);
      if (r.success) { bump(`ok_${t.pf}`); out[t.pf === 'ios' ? 'live' : 'countdown']++; return; }
      bump(`err_${t.pf}_${String((r.error && r.error.code) || 'unknown').replace(/^messaging\//, '')}`);
      console.error('sprint send failed', { pf: t.pf, code: r.error && r.error.code, message: r.error && r.error.message, tokenTail: t.token.slice(-16) });
      plain.push(t.token);   // fall back to the plain push (it counts its own stats)
    });
  }
  try {
    const cmds = Object.entries(stat).map(([f, n]) => ['HINCRBY', `pushstats:${statDay}`, f, String(n)]);
    if (cmds.length) await Promise.all(cmds.map((c) => kv(c)));
  } catch (e) { /* stats only */ }
  if (plain.length) { const r = await sendToTokens(plain, { title: p.title, body: p.body, url: p.url, image: p.image, kind: 'timer' }); out.plain = r.successCount || 0; out.failed = r.failureCount || 0; }
  return out;
}

module.exports = { joinTopic, backupSlot, publishedAt, writesBlocked, checkBackup, sendSprint, pushImage, brandTitle, kv, kvSure, allTokens, lapsedTokens, sendToTokens, sendEditionPush, sendReengagementPush, checkPushHealth };

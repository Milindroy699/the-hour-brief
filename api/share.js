// Share landing pages: /e/<date> (edition), /s/<date>/<id> (story), /q/<date>/<score> (quiz challenge),
// /l/<code> (league invite), /g/<code> (a Christmas gift, its own page). Crawlers read the Open Graph tags; people are redirected straight on.
const { CANON, SITE_URL, DATE_RE, ID_RE, CODE_RE, LANE_LABEL, esc, clip, loadEdition, editionInfo, storyInfo } = require('./_edition');

function page({ title, description, image, alt, landing, dest, note = '', src = 'share-page', hold = false }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(SITE_URL + dest.split('#')[0].split('?')[0])}">
<meta property="og:site_name" content="The Hour Brief">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(landing)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
${hold ? '' : `<meta http-equiv="refresh" content="2;url=${esc(dest)}">`}
<meta name="theme-color" content="#0b0a1c">
<style>html{background:#0b0a1c;color-scheme:dark}body{font:16px/1.5 -apple-system,system-ui,sans-serif;color:#e9e5ff;padding:24px;max-width:420px;margin:0 auto;text-align:center;min-height:100vh;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center}a{color:#b4a2ff}.hb-l{width:64px;height:64px;border-radius:16px;margin-bottom:18px;animation:hbp 1.4s ease-in-out infinite}@keyframes hbp{50%{transform:scale(.94);opacity:.8}}</style>
</head><body>
<img class="hb-l" src="/brand/logo-256.png" alt="" width="64" height="64">
<p id="hb-land-msg">Opening <a href="${esc(dest)}">The Hour Brief</a>…</p>
${note ? `<p style="margin:12px 0 0;padding:12px 14px;border-radius:12px;background:#f1eefe;color:#2b2160">${note}</p>` : ''}
<p id="hb-land-store" hidden style="margin-top:14px">
<a id="hb-land-ios" href="/app?src=${esc(src)}&amp;to=ios" style="display:none">Get it on the App Store</a>
<a id="hb-land-android" href="/app?src=${esc(src)}&amp;to=android" style="display:none">Get it on Google Play</a>
${hold ? `<br><a id="hb-land-web" href="${esc(dest)}" style="display:inline-block;margin-top:14px">Continue on the website</a>` : ''}
</p>
<script>
(function () {
  var ua = navigator.userAgent || '';
  var ios = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  var android = /Android/.test(ua);
  var dest = ${JSON.stringify(dest)};
  // Pass on where this link was opened from (the referrer this page saw, or ?src= on the shared link), so the site can
  // credit the visit to LinkedIn, WhatsApp, Telegram... instead of to this page.
  try {
    var q = new URLSearchParams(location.search), add = [];
    var src = (q.get('src') || q.get('utm_source') || '').replace(/[^a-z0-9._-]/gi, '').slice(0, 40);
    var ref = document.referrer ? new URL(document.referrer).hostname : '';
    if (src) {
      // the channel this link was posted to beats the generic "share" tag the story link carries
      if (/[?&]utm_source=/.test(dest)) dest = dest.replace(/([?&]utm_source=)[^&#]*/, '$1' + encodeURIComponent(src));
      else add.push('utm_source=' + encodeURIComponent(src));
    }
    if (ref && ref !== location.hostname) add.push('ref=' + encodeURIComponent(ref));
    if (!src && !ref && !/[?&]utm_source=/.test(dest)) add.push('utm_source=shared-link');
    if (add.length) {
      var h = dest.indexOf('#'), base = h < 0 ? dest : dest.slice(0, h), hash = h < 0 ? '' : dest.slice(h);
      dest = base + (base.indexOf('?') < 0 ? '?' : '&') + add.join('&') + hash;
    }
  } catch (e) {}
  // A league invite on a phone waits for a choice (the code above has to be readable).
  if (${hold ? 'true' : 'false'} && (ios || android)) {
    document.getElementById('hb-land-store').hidden = false;
    document.getElementById(ios ? 'hb-land-ios' : 'hb-land-android').style.display = 'inline-block';
    document.getElementById('hb-land-msg').textContent = 'The Hour Brief has an app.';
    var w = document.getElementById('hb-land-web'); if (w) w.href = dest; return;
  }
  // Everything else moves on at once (owner 2026-12-13: phones sat 2.5 s on a white "has an app" page). Android with the
  // app installed opens it on this page (intent:// to the app address); without it, or when Chrome won't hand over, the
  // website follows. iPhones with the app already went straight into it (these paths are universal links on the app address).
  var realBrowser = /Chrome[/]|SamsungBrowser/.test(ua) && !/; wv[)]|FBAN|FBAV|FB_IAB|Instagram|Line[/]|LinkedInApp|Snapchat|Twitter/.test(ua);
  if (android && realBrowser && location.hostname !== 'the-hour-brief.vercel.app') {
    var u = new URL(dest, location.href);
    try { location.href = 'intent://the-hour-brief.vercel.app' + u.pathname + u.search + '#Intent;scheme=https;package=app.thehourbrief;S.browser_fallback_url=' + encodeURIComponent(u.href) + ';end'; } catch (e) {}
    setTimeout(function () { if (!document.hidden) location.replace(dest); }, 900);
    return;
  }
  location.replace(dest);
})();
</script>
</body></html>`;
}

const img = (params) => `${CANON}/api/og?${new URLSearchParams(params).toString()}`;

module.exports = async (req, res) => {
  const q = req.query || {};
  const t = String(q.t || '');
  if (t === 'mcp') return require('./_mcp')(req, res);
  if (t === 'tgbot') return require('./_tgbot')(req, res);
  const date = String(q.date || '');
  let meta = null;

  // a Christmas gift link (2026-12-25): its own page with the present to unwrap (api/_giftpage.js)
  if (t === 'g') {
    const code = String(q.code || '').toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(code)) { res.status(404).setHeader('Content-Type', 'text/plain; charset=utf-8').send('Not found'); return; }
    const g = await require('./_gift').info(code).catch(() => null);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=600');
    res.status(200).send(require('./_giftpage').giftPage(g, code));
    return;
  }

  if (t === 'e' && (DATE_RE.test(date) || date === 'latest')) {
    const info = editionInfo(await loadEdition(date));
    const d = info.d || (date === 'latest' ? '' : date);
    const params = { type: 'edition', n: info.n, d, ai: info.lanes.ai, biz: info.lanes.biz, mkt: info.lanes.mkt };
    const desc = ['ai', 'biz', 'mkt'].map((k) => info.lanes[k] && `${LANE_LABEL[k]}: ${info.lanes[k]}`).filter(Boolean).join(' ');
    meta = {
      title: `The Hour Brief${info.n ? ` · Edition ${info.n}` : ''}`,
      description: clip(desc || 'A free daily digest of AI & tech, product & business, and the Indian stock market.', 200),
      image: img(params),
      alt: 'The Hour Brief daily edition',
      landing: `${SITE_URL}/e/${date}`,
      dest: date === 'latest' ? '/' : `/archive/${date}.html`,
    };
  } else if (t === 's' && DATE_RE.test(date) && ID_RE.test(String(q.id || ''))) {
    const id = String(q.id);
    const s = storyInfo(await loadEdition(date), id) || { headline: '', takeaway: '' };
    const lane = id.split('-')[0];
    meta = {
      title: s.headline || 'A story from The Hour Brief',
      description: clip(s.takeaway ? `Takeaway: ${s.takeaway}` : 'Read the full story in The Hour Brief.', 200),
      image: img({ type: 'story', lane, d: date, h: s.headline, t: s.takeaway }),
      alt: s.headline || 'The Hour Brief story',
      landing: `${SITE_URL}/s/${date}/${id}`,
      dest: `/archive/${date}.html?utm_source=share&utm_medium=story#${id}`,
    };
  } else if (t === 'q' && DATE_RE.test(date) && /^\d{1,2}$/.test(String(q.score || ''))) {
    const score = String(q.score);
    const total = /^\d{1,2}$/.test(String(q.total || '')) ? String(q.total) : '5';
    const sq = /^[01]{1,10}$/.test(String(q.sq || '')) ? String(q.sq) : '';
    meta = {
      title: `Can you beat ${score}/${total} on today’s Hour Brief quiz?`,
      description: 'Five quick questions on the day’s news. Free, no sign-up.',
      image: img({ type: 'quiz', d: date, score, total, sq }),
      alt: `Quiz score ${score} out of ${total}`,
      landing: `${SITE_URL}/q/${date}/${score}`,
      dest: `/archive/${date}.html?utm_source=share&utm_medium=quiz&beat=${score}#quiz`,
    };
  } else if (t === 'l' && CODE_RE.test(String(q.code || '').toUpperCase())) {
    const code = String(q.code).toUpperCase();
    const name = String(q.n || '').slice(0, 60);
    meta = {
      title: name ? `Join “${name}” on The Hour Brief` : 'Join my Hour Brief league',
      description: 'Play the daily 5-question news quiz and compete with friends. Free, no sign-up.',
      image: img({ type: 'league', name }),
      alt: 'Join a friends league on The Hour Brief',
      landing: `${SITE_URL}/l/${code}`,
      dest: `/?join=${code}#quiz`,
      // Installing the app loses this link, so the code is spelled out for typing in.
      note: `League code <b style="letter-spacing:.12em">${esc(code)}</b>. In the app, open <b>Challenge</b> and enter it to join.`,
      src: 'league-invite',
      hold: true,
    };
  }

  if (!meta) {
    res.status(404).setHeader('Content-Type', 'text/plain; charset=utf-8').send('Not found');
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  res.status(200).send(page(meta));
};

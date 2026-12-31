/*
 * mobile.js — phone-only reading enhancements for The Hour Brief.
 *
 * Loaded on every edition page as <script defer src="/mobile.js">. Pure
 * progressive enhancement: with no JS the page still shows every story in full.
 * Everything here is independent of the page's own inline <script> (votes, comments, scrollspy). The reading skin
 * ("reader mode") runs on phones, in the apps at any width and on the desktop website; ?classic=1 opts out on desktop.
 *
 *  - Stories keep their natural order (headline, summary, takeaway) and show in full — no "Read more" clamp.
 *  - Each section leads with a numbered highlights list (jump links) and its
 *    takeaway; the long digest sentence sits behind a toggle.
 *  - Every story has a Share button (headline + link to that story), and long
 *    pages get a reading-progress bar and a back-to-top button.
 *  - The evergreen About paragraph gets a matching "More" toggle, and a "Contact us · About · Privacy" row leads the footer.
 *  - Save-for-later bookmarks and a text-size control (both stored on this device only).
 *  - "Your sections": readers pick which sections show (menu > Sections; the apps
 *    offer it once, as a small card, on the second day they are opened). Stored on this device only.
 *  - "Listen to today's brief" (listen.js, loaded on demand where the device can speak).
 *  - Swipe cards (cards.js, loaded on demand): the same stories one per screen. Cards is the default view on phones and
 *    in the apps; the List | Cards switch, the menu and the deck's List button change it. The scrolling feed stays the
 *    source of truth (and links that point into it, such as #quiz, ?join= and ?beat=, open the list).
 *
 * "Reader mode" = everywhere except the desktop site with ?classic=1: phones get /mobile.css from the page's own link,
 * wider screens get it injected (ensureReaderCss), and the wide-screen block in /app.css centres the column.
 */
(function () {
  var mq = window.matchMedia('(max-width: 640px)');
  var Cap0 = window.Capacitor;
  // The app's Voices frame (leaders.html?embed=1): iOS only gives the main page Capacitor, so the frame took itself for the
  // website (hb-web: sections menu, 'Get the app', no wordmark; owner 2026-12-14). Same origin: use the page around it.
  if (!Cap0 && window.top !== window) { try { Cap0 = window.parent.Capacitor; } catch (e) { /* not ours */ } }
  var NATIVE = !!(Cap0 && typeof Cap0.isNativePlatform === 'function' && Cap0.isNativePlatform());
  // Voices inside the main page, a TRIAL (voices-inline.js; owner 2026-12-01). VIN: this device has it on. EMBED: this is
  // the Voices page inside that frame: the other tabs and every other page's link go to the page around it.
  // A link turns it on or off for this phone: https://the-hour-brief.vercel.app/?vin=1 (or ?vin=0), opened in the app.
  try { var vq = /[?&]vin=([01])(&|$)/.exec(location.search); if (vq) { localStorage.setItem('hb-voices-inline', vq[1]); history.replaceState(history.state, '', location.pathname + location.search.replace(/([?&])vin=[01](&|$)/, function (m, p1, p2) { return p2 ? p1 : ''; }).replace(/[?&]$/, '') + location.hash); } } catch (e) { /* off */ }
  // On for everyone on phones and in the apps since 2026-12-01 (owner liked the trial); ?vin=0 turns it off for one phone.
  var VIN = !window.HB_NO_HOME && (NATIVE || !!(window.matchMedia && matchMedia('(max-width: 640px)').matches)); try { if (localStorage.getItem('hb-voices-inline') === '0') VIN = false; } catch (e) { /* on */ }
  var EMBED = window.top !== window && /[?&]embed=1(&|$)/.test(location.search);
  if (EMBED) {
    // The app shows no website footer (links, 'Get the app', podcasts): inside the app's Voices frame neither (owner, 2026-12-01)
    try { var es = document.createElement('style'); es.textContent = 'footer.colophon,.hb-get,.hb-app-foot,.tab-bar{display:none!important}html,body{overscroll-behavior-y:contain}body{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))!important}'; document.head.appendChild(es); } catch (e) { /* shown */ }
    window.addEventListener('click', function (e) {
      var tab = e.target.closest && e.target.closest('.tab[data-tab]');
      var a = e.target.closest && e.target.closest('a[href]');
      if (tab) {
        if (tab.getAttribute('data-tab') === 'leaders') { e.preventDefault(); e.stopImmediatePropagation(); return; }
        e.preventDefault(); e.stopImmediatePropagation();
        parent.postMessage({ hbTab: tab.getAttribute('data-tab') }, location.origin);
        return;
      }
      if (!a) return;
      var raw = a.getAttribute('href') || '';
      if (!raw || raw.charAt(0) === '#' || /^(mailto|tel|javascript):/i.test(raw)) return;
      var u; try { u = new URL(raw, location.href); } catch (err) { return; }
      if (u.origin === location.origin && /\/leaders\.html$/.test(u.pathname)) {        // stays in Voices
        if (u.hash) { e.preventDefault(); e.stopImmediatePropagation(); location.hash = u.hash; }
        return;
      }
      e.preventDefault(); e.stopImmediatePropagation();
      if (u.origin === location.origin && (u.pathname === '/' || u.pathname === '/index.html') && !u.search && !u.hash) parent.postMessage({ hbTab: 'home' }, location.origin);
      else parent.postMessage({ hbNav: u.href, ext: u.origin !== location.origin }, location.origin);
    }, true);
  } else if (VIN && document.querySelector('script[src="/quiz.js"]')) {      // today's page (index.html) only
    var vs = document.createElement('script'); vs.src = '/voices-inline.js'; vs.defer = true; document.head.appendChild(vs);
  }
  // The reading skin is everywhere now: phones, the apps at any width, and the desktop website (one centred column).
  // ?classic=1 shows the old wide layout (a safety valve; phones and the apps are unaffected).
  var CLASSIC = /[?&]classic=1(&|$)/.test(location.search);
  window.HB_CLASSIC = CLASSIC;
  if (NATIVE) document.documentElement.classList.add('hb-native');
  else { document.documentElement.classList.add('hb-web'); try { var vt = document.createElement('style'); vt.textContent = '@view-transition { navigation: auto; }'; document.head.appendChild(vt); } catch (e) { /* plain navigation */ } }

  // Google Analytics (GA4), website visitors only. The apps get their own Firebase Analytics
  // instrumentation instead — skipping it here keeps in-app WebView sessions from double-counting
  // into the website's traffic numbers.
  if (!NATIVE) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', 'G-X3GD72ENSN');
    // Microsoft Clarity (heatmaps and session recordings), website only like GA: the store privacy labels for the apps do
    // not declare session recording. Clarity masks typed input (email, comments) by default. Disclosed on privacy.html.
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    // Both load after the page has drawn (speed audit, 2026-12-13: 185 KB of GA + Clarity competed with the first screen on
    // phones). Calls made before then are queued (dataLayer / clarity.q) and sent when the scripts arrive.
    var loadTags = function () {
      var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=G-X3GD72ENSN'; document.head.appendChild(g);
      var c = document.createElement('script'); c.async = true; c.src = 'https://www.clarity.ms/tag/zgqdsavwa8?ref=bwt'; document.head.appendChild(c);
    };
    var later = function () { (window.requestIdleCallback || function (f) { setTimeout(f, 1500); })(loadTags, { timeout: 4000 }); };
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
  }

  // ---- Growth: where a visitor came from, the app store links, and the podcast links (website only) ----
  // source(): the visit's source, decided on the first page of a browser session and kept for the session, so a click on
  // "Get the app" three pages later is still credited to Google, LinkedIn, the podcast... Order: ?utm_source / ?src on the
  // landing URL, then ?ref (the share pages /e /s /q pass on the referrer they saw), then document.referrer, else "direct".
  // The first source ever seen on this browser is kept too (first touch), which also tells a new visitor from a returning one.
  // Read by app.html (store clicks), cards.js / listen.js / quiz.js (app prompts) and the growth report (growth.html).
  var REFS = [
    [/(^|\.)news\.google\./, 'google-news'], [/(^|\.)gemini\.google\./, 'gemini'], [/(^|\.)google\./, 'google'],
    [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)copilot\.microsoft\.com$/, 'copilot'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo'],
    [/(^|\.)yahoo\./, 'yahoo'], [/(^|\.)(chatgpt\.com|openai\.com)$/, 'chatgpt'], [/(^|\.)perplexity\.ai$/, 'perplexity'],
    [/(^|\.)claude\.ai$/, 'claude'], [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'], [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'x'],
    [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'facebook'], [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)threads\.net$/, 'threads'],
    [/(^|\.)reddit\.com$/, 'reddit'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)(t\.me|telegram\.org)$/, 'telegram'],
    [/(^|\.)whatsapp\.(com|net)$/, 'whatsapp'], [/(^|\.)spotify\.com$/, 'spotify'], [/(^|\.)podcasts\.apple\.com$/, 'apple-podcasts'],
    [/(^|\.)music\.amazon\./, 'amazon-music'], [/(^|\.)jiosaavn\.com$/, 'jiosaavn'], [/(^|\.)(mail\.google\.com|outlook\.|mail\.yahoo\.)/, 'email'],
    [/(^|\.)news\.ycombinator\.com$/, 'hacker-news'], [/(^|\.)notion\.(so|site)$/, 'notion']];
  function cleanSrc(v) { return String(v || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40); }
  function refSource(host) {
    host = String(host || '').toLowerCase().replace(/^www\./, '');
    if (!host || host === location.hostname.replace(/^www\./, '') || /(^|\.)(the-hour-brief\.vercel\.app|thehourbrief\.com)$/.test(host)) return '';   // our own pages, either address
    for (var i = 0; i < REFS.length; i++) if (REFS[i][0].test(host)) return REFS[i][1];
    return cleanSrc(host.split('.').slice(-2).join('.'));                         // any other site, by its domain
  }
  var GROWTH_SRC = (function () {
    if (NATIVE) return { src: 'app', first: 'app', isNew: false };
    var q = {};
    try { q = Object.fromEntries(new URLSearchParams(location.search)); } catch (e) {}
    var here = cleanSrc(q.utm_source || q.src);
    // AI assistants tag their links themselves (ChatGPT adds utm_source=chatgpt.com): count them under the assistant's name
    if (/\./.test(here)) { var named = refSource(here); if (/^(chatgpt|perplexity|gemini|claude|copilot|google|bing)$/.test(named)) here = named; }
    if ((!here || here === 'share') && q.ref) here = refSource(q.ref) || here;      // "share" is generic; the referrer says more
    if (!here) { try { here = refSource(document.referrer ? new URL(document.referrer).hostname : ''); } catch (e) { here = ''; } }
    var sess = '', first = null;
    try { sess = sessionStorage.getItem('hb-src-s') || ''; } catch (e) {}
    if (!sess) { sess = here || 'direct'; try { sessionStorage.setItem('hb-src-s', sess); } catch (e) {} }
    try { first = JSON.parse(localStorage.getItem('hb-src-first') || 'null'); } catch (e) {}
    var isNew = false;
    if (!first || !first.src) {
      first = { src: sess, day: localDay() }; isNew = true;
      try { localStorage.setItem('hb-src-first', JSON.stringify(first)); } catch (e) { isNew = false; }
    } else if (first.day === localDay()) isNew = true;                           // still the day they first came
    return { src: sess, first: first.src, isNew: isNew };
  })();
  var STORES = { ios: 'https://apps.apple.com/app/id6817195056', android: 'https://play.google.com/store/apps/details?id=app.thehourbrief' };
  // The show on each podcast app. Paste each link as it goes live; a platform with no link is simply not shown.
  var PODCASTS = [
    ['spotify', 'Spotify', 'https://open.spotify.com/show/1FjOE5ABaOEzUTxwJeaoYr'],
    ['apple', 'Apple Podcasts', 'https://podcasts.apple.com/us/podcast/the-hour-brief/id6837406304'],
    ['youtube', 'YouTube Music', ''],
    ['amazon', 'Amazon Music', 'https://music.amazon.com/podcasts/191ea61e-41ab-4d99-aa47-012a56027de9/the-hour-brief'],
    ['jiosaavn', 'JioSaavn', ''],           // YourCast podcast 624163: no public show page yet (21 Nov)
  ].filter(function (p) { return /^https:\/\//.test(p[2]); });
  // The daily channels (the same post every morning). Paste each invite link once the channel exists; empty ones are not shown.
  var CHANNELS = [
    ['whatsapp', 'WhatsApp', 'https://whatsapp.com/channel/0029Vb9RU0kCXC3F1pRY6q2L'],
    ['telegram', 'Telegram', 'https://t.me/thehourbrief'],
  ].filter(function (p) { return /^https:\/\//.test(p[2]); });
  // place = where on the site the link was tapped (footer, end-card, quiz, audio...); to = a specific store, else the
  // device's own (desktops see a QR page).
  function appLink(place, to) {
    return '/app?src=' + encodeURIComponent(cleanSrc(place) || 'web') + (to ? '&to=' + to : '');
  }
  // "Open in the app" (owner 2026-12-13: a reader with the app, tapping through from the website, should land in the app,
  // and one without it in the store). The apps claim only the-hour-brief.vercel.app (www from 1.2.0), so:
  //   Android: an intent:// link: the app opens on this page if installed, else Chrome falls back to /app (Play).
  //   iPhone on www: a link to the same page on the app address: a tap across domains is a universal link, so the app opens
  //   if installed; if not, that page loads with ?getapp= and sends the visitor on to the App Store (below).
  var APP_HOST = 'the-hour-brief.vercel.app';
  function openApp(place) {
    var ua = navigator.userAgent || '', ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1),
      // intent:// only in real Chrome / Samsung Internet: in-app browsers and WebViews can show an error page instead of falling back
      android = !ios && /Android/.test(ua) && /Chrome\/|SamsungBrowser/.test(ua) && !/; wv\)|FBAN|FBAV|FB_IAB|Instagram|Line\/|LinkedInApp|Snapchat|Twitter/.test(ua);
    var path = /^\/(index\.html)?$|^\/archive\/|^\/e\//.test(location.pathname) ? location.pathname : '/';
    var tag = encodeURIComponent(cleanSrc(place) || 'web');
    if (android) return 'intent://' + APP_HOST + path + '?src=' + tag + '#Intent;scheme=https;package=app.thehourbrief;S.browser_fallback_url=' + encodeURIComponent(location.origin + appLink(place, 'android')) + ';end';
    if (ios && location.hostname !== APP_HOST) return 'https://' + APP_HOST + path + '?getapp=' + tag + location.hash;
    return appLink(place);
  }
  try {
    var ga0 = /[?&]getapp=([a-z0-9._-]+)/i.exec(location.search);
    if (ga0 && !NATIVE) location.replace(appLink(ga0[1], 'ios'));      // no app on this iPhone: on to the App Store
  } catch (e) { /* stay */ }
  window.HBGrowth = {
    native: NATIVE, source: GROWTH_SRC, stores: STORES, podcasts: PODCASTS, appLink: appLink, openApp: openApp,
    track: function (event, extra) { track(event, extra); }
  };
  countWebVisit();                                   // every page with this script, not just editions: a visit from Google can land on Voices
  countUses();

  // "Get the app" + "Listen on" block at the foot of every page on the website (editions, past editions, Voices, About...):
  // the store badges go through /app (counted, tagged for the stores), the podcast links are counted as they leave.
  var WA_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M3.6 20.4l1.2-3.9A8.6 8.6 0 1 1 8 19.3z"/><path d="M9.2 8.1c-.3 2 2.4 5.6 5.6 6.4l1.4-1.3-1.9-1.1-.9.8c-1.1-.5-2.2-1.6-2.7-2.7l.8-.9-1.1-1.9z"/></svg>';
  var TG_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M21 4.5L2.8 11.4l5.6 2 2.2 6.1 3.2-3.6 4.6 3.4z"/><path d="M8.4 13.4L21 4.5 10.6 15.9"/></svg>';
  var STORE_ICON = {
    ios: 'M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.9-.8-3.1-.8C6.8 7.4 5.3 8.3 4.5 9.8c-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8s1.9.8 3.1.8c1.3 0 2.1-1.2 2.9-2.4.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.7-1-2.7-4.1zM14.2 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.1 1.8-1 2.9 1.1.1 2.1-.5 2.8-1.3z',
    android: 'M3.6 2.3c-.3.3-.4.7-.4 1.2v17c0 .5.1.9.4 1.2l9.6-9.7-9.6-9.7zm10.6 10.7l2.9 2.9-11.2 6.4c-.4.2-.8.3-1.1.2l9.4-9.5zm4-4l3 1.7c.9.5.9 1.3 0 1.8l-3 1.7-3.2-3.2 3.2-2zM5.1 1.9c.4-.1.7 0 1.1.2l11.2 6.4-2.9 2.9-9.4-9.5z'
  };
  function growthCss() {
    if (document.getElementById('hb-growth-css')) return;
    var st = document.createElement('style');
    st.id = 'hb-growth-css';
    st.textContent =
      '.hb-get{margin:28px 0 8px;padding:18px;border:1px solid var(--line,#e3e1f0);border-radius:14px;background:var(--paper-2,rgba(94,67,243,.04));display:flex;gap:18px;align-items:center;flex-wrap:wrap}' +
      '.hb-get-tx{flex:1 1 220px;min-width:0}.hb-get-tx strong{display:block;font-size:1rem;color:var(--ink,#14151f);margin-bottom:3px}' +
      '.hb-get-tx span{font-size:.86rem;color:var(--ink-soft,#5b5d72);line-height:1.45}' +
      '.hb-badges{display:flex;gap:8px;flex-wrap:wrap}' +
      '.hb-badge{display:inline-flex;align-items:center;gap:8px;padding:9px 14px;border-radius:10px;background:#14151f;color:#fff!important;text-decoration:none!important;font-size:.82rem;font-weight:600;line-height:1.1}' +
      '.hb-badge svg{width:18px;height:18px;fill:currentColor;flex:none}.hb-badge span,.hb-badge small{color:#fff!important}.hb-badge small{display:block;font-weight:400;font-size:.66rem;opacity:.8}' +
      '.hb-qr{width:84px;height:84px;background:#fff;padding:6px;border-radius:10px;border:1px solid var(--line,#e3e1f0);flex:none}' +
      '@media (max-width:640px){.hb-qr{display:none}}' +
      '.hb-pods{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:.84rem;color:var(--ink-soft,#5b5d72);border-top:1px solid var(--line,#e3e1f0);padding-top:12px}' +
      '.hb-pods a{color:var(--ink,#14151f);font-weight:600}' +
      '.hb-appcta{display:flex;gap:12px;align-items:center;margin-top:14px;padding:12px 14px;border-radius:12px;background:rgba(94,67,243,.08);text-decoration:none!important;color:var(--ink,#14151f)!important}' +
      '.hb-appcta img{width:36px;height:36px;border-radius:9px;flex:none}.hb-appcta b{display:block;font-size:.9rem}.hb-appcta span{font-size:.8rem;color:var(--ink-soft,#5b5d72)}' +
      '.hb-appcta i{margin-left:auto;font-style:normal;font-weight:700;color:#5e43f3;white-space:nowrap}';
    document.head.appendChild(st);
  }
  function badge(store, place) {
    var a = document.createElement('a');
    a.className = 'hb-badge';
    a.href = appLink(place, store);
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + STORE_ICON[store] + '"/></svg><span><small>' +
      (store === 'ios' ? 'Download on the' : 'Get it on') + '</small>' + (store === 'ios' ? 'App Store' : 'Google Play') + '</span>';
    return a;
  }
  function linkRow(label, list, event) {
    if (!list.length) return null;
    var row = document.createElement('div');
    row.className = 'hb-pods';
    row.appendChild(document.createTextNode(label));
    list.forEach(function (p) {
      var a = document.createElement('a');
      a.href = p[2]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = p[1];
      a.addEventListener('click', function () { track(event, { place: p[0] }); });
      row.appendChild(a);
    });
    return row;
  }
  function podcastLinks() { return linkRow('Listen to the daily episode on', PODCASTS, 'podcast_out'); }
  function channelLinks() { return linkRow('Get the brief every morning on', CHANNELS, 'channel_out'); }
  // A one-line app prompt for the moments a reader is most likely to want the app (end of the deck, quiz done, Audio).
  function appPrompt(place, title, sub) {
    if (NATIVE) return null;
    growthCss();
    var a = document.createElement('a');
    a.className = 'hb-appcta';
    a.href = appLink(place);
    a.innerHTML = '<img src="/brand/icon-192.png" alt=""><span><b></b><span></span></span><i>Get the app</i>';
    a.querySelector('b').textContent = title;
    a.querySelector('span span').textContent = sub;
    track('app_prompt_shown', { place: place });
    return a;
  }
  window.HBGrowth.appPrompt = appPrompt;
  window.HBGrowth.podcastLinks = podcastLinks;
  (function footerGetApp() {
    if (NATIVE) return;
    var foot = document.querySelector('footer.colophon');
    if (!foot || document.querySelector('.hb-get')) return;
    growthCss();
    var box = document.createElement('div');
    box.className = 'hb-get';
    var qr = document.createElement('img');
    qr.className = 'hb-qr'; qr.src = '/brand/app-qr.svg'; qr.alt = 'QR code: get the app on your phone'; qr.width = qr.height = 84;
    var tx = document.createElement('div');
    tx.className = 'hb-get-tx';
    tx.innerHTML = '<strong>Get The Hour Brief app</strong><span>Free. The brief on your phone at 8am, read aloud, offline, with the daily quiz and your streak.</span>';
    var b = document.createElement('div');
    b.className = 'hb-badges';
    b.appendChild(badge('ios', 'footer'));
    b.appendChild(badge('android', 'footer'));
    tx.appendChild(b);
    box.appendChild(qr);
    box.appendChild(tx);
    var chans = channelLinks();
    if (chans) box.appendChild(chans);
    var pods = podcastLinks();
    if (pods) box.appendChild(pods);
    foot.insertBefore(box, foot.firstChild);
  })();

  function reader() { return !CLASSIC || mq.matches || NATIVE; }
  function ensureReaderCss() {
    if (document.querySelector('link[data-reader-css]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = '/mobile.css';                      // imports reader.css and app.css; the page only links it for phone widths
    l.setAttribute('data-reader-css', '');
    l.onload = l.onerror = function () { l.setAttribute('data-ready', ''); revealPage(); };
    document.head.appendChild(l);
  }
  // No flash of the old layout (owner, 2026-12-13): the deploy step (tools/seo/build.mjs) hides edition pages with html.hb-pre
  // until the reading layout's stylesheet is in; this shows the page then (and the head script shows it after 1.5 s anyway).
  function revealPage() {
    var l = document.querySelector('link[data-reader-css]');
    if (l && !l.hasAttribute('data-ready')) return;
    document.documentElement.classList.remove('hb-pre');
  }

  // Every story shows in full, no "Read more" toggle — the .story-body wrapper stays (cards.js reads it to build
  // story cards), it just never gets the clamp class applied to it any more.
  function collapsibleStories() {
    document.querySelectorAll('.item').forEach(function (item) {
      var inner = item.querySelector(':scope > div');
      if (!inner || item.dataset.collapseReady) return;

      var bodyParas = Array.prototype.filter.call(inner.children, function (el) {
        return el.tagName === 'P' && !el.classList.contains('takeaway');
      });
      if (!bodyParas.length) { item.dataset.collapseReady = 'none'; return; }

      // Nothing is reordered, so desktop (which never loads mobile.css) is untouched.
      var wrap = document.createElement('div');
      wrap.className = 'story-body';
      wrap.id = 'sb-' + (item.dataset.storyId || Math.random().toString(36).slice(2));
      inner.insertBefore(wrap, bodyParas[0]);
      bodyParas.forEach(function (p) { wrap.appendChild(p); });
      item.dataset.collapseReady = 'yes';
    });
  }

  // ---- Default pictures in the list (preview build, owner 2026-11-21) ----
  // The stories carry no pictures of their own, so each section rotates through six of the brand's abstract ones
  // (brand/stories/, drawn by tools/brand/story-art.mjs): the first story of a section gets a wide banner, the rest a
  // small square beside the headline. The rotation starts at a different picture each day, so the list doesn't look
  // the same every morning. Decorative only (empty alt), and only in the app layout.
  var ART_SET = { ai: 'tech', biz: 'biz', mkt: 'mkt' }, ART_LANES = ['ai', 'biz', 'mkt'], ART_N = 6, ART_EXT = '.svg';
  // The picture for a story: its section's set, starting at a different picture each day. Also used by cards.js.
  // The day's real pictures (owner, 2026-11-29: brand and people pictures behind the story, as Audiline does): a free
  // Wikimedia photo of the person or brand, else a FLUX illustration, made per story when the edition is published
  // (tools/social/story-art.mjs, on R2 at social/art/<date>/). Kept on the phone per date, so a reopen draws them at once;
  // until they arrive (or if a day has none) the brand's abstract set below stands in.
  var ART_BASE = (window.HB_AUDIO_BASE || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev') + '/social/art/';
  var artMap = null, artAsked = false;
  function artKey() { return 'hb-art-' + (editionDate() || ''); }
  function loadArtMap() {
    var d = editionDate();
    if (!d) return;
    if (!artMap) { try { artMap = JSON.parse(localStorage.getItem(artKey()) || 'null'); } catch (e) { artMap = null; } }
    if (artAsked) return;                       // the saved copy draws at once, and is still re-checked once a visit (it can
    artAsked = true;                            // gain pictures later the same day: the word's photo, a restored story)
    fetch(ART_BASE + d + '/index.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      if (!m || !m.stories || m.date !== d) return;
      if (artMap && JSON.stringify(artMap) === JSON.stringify(m)) return;   // nothing new
      artMap = m;
      try {
        Object.keys(localStorage).forEach(function (k) { if (k.indexOf('hb-art-') === 0 && k !== artKey()) localStorage.removeItem(k); });   // one day kept
        localStorage.setItem(artKey(), JSON.stringify(m));
      } catch (e) { /* this visit only */ }
      // swap them in where the defaults already show
      document.querySelectorAll('img[data-art-for]').forEach(function (im) {
        var it = document.querySelector('.item[data-story-id="' + im.getAttribute('data-art-for') + '"]');
        var src = it && storyArtSrc(it), inf = it && storyArtInfo(it);
        if (src && im.getAttribute('src') !== src) im.src = src;
        if (inf && inf.kind === 'art' && (im.classList.contains('dk-art') || im.classList.contains('hm-art'))) im.classList.add('is-art');
      });
      if (window.HBHome && window.HBHome.redraw) window.HBHome.redraw();
      document.dispatchEvent(new CustomEvent('hb:art'));
    }).catch(function () { /* the defaults stay */ });
  }
  // { src, kind, credit } for a story's real picture, or null
  function storyArtInfo(item) {
    var id = item && item.getAttribute && item.getAttribute('data-story-id');
    if (!artMap) loadArtMap();
    var e = id && artMap && artMap.stories && artMap.stories[id];
    if (!e || !e.f) return null;
    return { src: ART_BASE + artMap.date + '/' + e.f, kind: e.kind, credit: e.credit || '', who: e.who || '' };
  }
  window.HBStoryArtInfo = storyArtInfo;
  // the picture for "Before the news"'s word (story-art.mjs index.word), or null
  window.HBWordArt = function () {
    if (!artMap) loadArtMap();
    var w = artMap && artMap.word;
    return w && w.f ? { src: ART_BASE + artMap.date + '/' + w.f, credit: (w.credit || '').replace(/^Photo: /, ''), word: w.word } : null;
  };
  function storyArtSrc(item) {
    var real = storyArtInfo(item);
    if (real) return real.src;
    var lane = item && item.closest && item.closest('section.lane');
    var key = lane && ART_LANES.filter(function (l) { return lane.classList.contains(l); })[0];
    if (!key) return '';
    var k = Array.prototype.indexOf.call(lane.querySelectorAll('.item[data-story-id]'), item);
    if (k < 0) return '';
    var d = editionDate() || '', day = d ? Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000) : 0;
    var n = ((day + ART_LANES.indexOf(key) * 2 + k) % ART_N + ART_N) % ART_N + 1;
    return '/brand/stories/' + ART_SET[key] + '-' + n + ART_EXT;
  }
  window.HBStoryArtSrc = storyArtSrc;
  function storyArt() {
    if (!reader()) return;
    ART_LANES.forEach(function (lane) {
      document.querySelectorAll('section.lane.' + lane + ' .item[data-story-id]').forEach(function (it, k) {
        var inner = it.querySelector(':scope > div');
        if (!inner || inner.querySelector(':scope > .story-art')) return;
        var img = mk('img', 'story-art ' + (k ? 'story-art-thumb' : 'story-art-lead'));
        img.src = storyArtSrc(it);
        img.setAttribute('data-art-for', it.getAttribute('data-story-id'));
        img.alt = '';
        img.decoding = 'async';
        if (k > 1) img.loading = 'lazy';
        img.width = k ? 72 : 800;
        img.height = k ? 72 : 450;
        inner.insertBefore(img, inner.firstChild);
      });
    });
  }

  // ---- The Sunday recap in the app (preview, owner 2026-11-22) ----
  // "What actually mattered this week" is written every Sunday into social/<date>.json (weekly) and lives at /week.html.
  // On a Sunday edition, Today opens with a card for it (the deck's cover gets a smaller one, cards.js); the Menu always
  // has "This week's recap".
  var weeklyP = null;
  function getWeekly() {
    if (weeklyP) return weeklyP;
    var d = editionDate();
    if (!d || new Date(d + 'T00:00:00Z').getUTCDay() !== 0) return (weeklyP = Promise.resolve(null));
    weeklyP = fetch('/social/' + d + '.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
      var w = s && s.weekly;
      if (!w || !w.items || !w.items.length) return null;
      var fmt = function (x, y) { return new Date(x + 'T00:00:00Z').toLocaleDateString('en-IN', y ? { day: 'numeric', month: 'short', timeZone: 'UTC' } : { day: 'numeric', timeZone: 'UTC' }); };
      var range = w.from ? (w.from.slice(5, 7) === d.slice(5, 7) ? fmt(w.from) : fmt(w.from, 1)) + '–' + fmt(d, 1) : fmt(d, 1);
      return (weeklyNow = { date: d, range: range, title: w.title || 'What actually mattered this week', intro: w.intro || '', items: w.items, url: '/week.html?d=' + d });
    }).catch(function () { return null; });
    return weeklyP;
  }
  window.HBWeekly = getWeekly;
  var weeklyNow = null;
  window.HBWeeklyNow = function () { return weeklyNow; };
  function openWeekly(url, src) { var u = url + (url.indexOf('?') < 0 ? '?' : '&') + 'src=' + src; if (typeof leaveTo === 'function') leaveTo(u); else location.href = u; }
  function weeklyCard() {
    if (!reader() || !isFeed() || document.querySelector('.hb-week')) return;
    var anchor = document.querySelector('.pause-band');
    if (!anchor) return;
    getWeekly().then(function (w) {
      if (!w || document.querySelector('.hb-week')) return;
      var a = mk('a', 'hb-week');
      a.href = w.url + '&src=app-today';
      a.addEventListener('click', function (e) { e.preventDefault(); openWeekly(w.url, 'app-today'); });
      a.appendChild(mk('span', 'hb-week-k', 'This week · ' + w.range));
      a.appendChild(mk('b', 'hb-week-t', w.title));
      if (w.intro) a.appendChild(mk('p', 'hb-week-i', w.intro));
      var ol = mk('ol', 'hb-week-list');
      w.items.slice(0, 3).forEach(function (it) { ol.appendChild(mk('li', '', it.headline || '')); });
      a.appendChild(ol);
      a.appendChild(mk('span', 'hb-week-go', 'Read all ' + w.items.length + ' stories'));
      anchor.parentNode.insertBefore(a, anchor);
    });
  }

  function laneToggles() {
    document.querySelectorAll('.lane-head').forEach(function (head) {
      var h2 = head.querySelector('h2');
      if (!h2) return;
      var btn = head.querySelector('.lane-more');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lane-more';
        btn.textContent = 'More';
        btn.setAttribute('aria-expanded', 'false');
        btn.addEventListener('click', function () {
          var expanded = head.classList.toggle('is-expanded');
          btn.setAttribute('aria-expanded', String(expanded));
          btn.textContent = expanded ? 'Less' : 'More';
        });
        h2.insertAdjacentElement('afterend', btn);
      }
      btn.hidden = !reader();
      if (!reader()) head.classList.remove('is-expanded');
    });
  }

  function aboutToggle() {
    var about = document.querySelector('.about');
    if (!about) return;
    var para = about.querySelector('p');
    if (!para) return;

    var btn = about.querySelector('.about-toggle');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'about-toggle';
      btn.textContent = 'More';
      btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', function () {
        var expanded = about.classList.toggle('is-expanded');
        btn.setAttribute('aria-expanded', String(expanded));
        btn.textContent = expanded ? 'Less' : 'More';
      });
      var freeLine = about.querySelector('.free-line');
      if (freeLine) about.insertBefore(btn, freeLine);
      else para.parentNode.appendChild(btn);
    }
    btn.hidden = !reader();
    if (!reader()) about.classList.remove('is-expanded');
  }

  // Show the section digest toggle only where its own clamp really hides something.
  function measureClamps() {
    if (!reader()) return;
    document.querySelectorAll('.lane-head:not(.is-expanded)').forEach(function (head) {
      var h2 = head.querySelector('h2');
      var btn = head.querySelector('.lane-more');
      if (h2 && btn) btn.hidden = !(h2.scrollHeight > h2.clientHeight + 1);
    });
  }

  var measureQueued = false;
  function queueMeasure() {
    if (measureQueued) return;
    measureQueued = true;
    requestAnimationFrame(function () { measureQueued = false; measureClamps(); });
  }

  // ---- Section header: numbered highlights (jump links) instead of a run-on title ----
  var SHARE_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/>' +
    '<path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

  function laneDigests() {
    document.querySelectorAll('section.lane').forEach(function (lane) {
      var head = lane.querySelector('.lane-head');
      var h2 = head && head.querySelector('h2');
      if (!head || !h2) return;
      var items = lane.querySelectorAll('.item[data-story-id]');
      items.forEach(function (it) { if (!it.id) it.id = it.dataset.storyId; });

      var box = head.querySelector('.lane-digest');
      if (!box && items.length) {
        box = document.createElement('div');
        box.className = 'lane-digest mob-only';
        var label = document.createElement('div');
        label.className = 'lane-digest-label';
        label.textContent = 'Today’s highlights';
        var ol = document.createElement('ol');
        ol.className = 'lane-digest-list';
        items.forEach(function (it) {
          var h3 = it.querySelector('h3');
          if (!h3) return;
          var li = document.createElement('li');
          var a = document.createElement('a');
          a.href = '#' + it.id;
          a.textContent = h3.textContent.trim();
          li.appendChild(a);
          ol.appendChild(li);
        });
        box.appendChild(label);
        box.appendChild(ol);
        // The takeaway (if any) comes first, reading like a summary of the section; the highlights are the pointers
        // underneath it, before each story runs one after another. The lane's own <h2> (a long run-on sentence meant
        // for RSS/search) is simply hidden by CSS whenever a .lane-tag is present — see reader.css — rather than
        // shown behind a toggle: nobody asked to read it, Takeaway + highlights already say what matters.
        (head.querySelector('.lane-takeaway') || head.querySelector('.lane-more') || h2).insertAdjacentElement('afterend', box);
        var tag = head.querySelector('.lane-tag');
        if (tag) lane.setAttribute('aria-label', tag.textContent.trim());
      }
      if (box) box.hidden = !reader();
    });
  }

  // ---- Reading time per section (~200 words a minute) ----
  function readTimes() {
    document.querySelectorAll('section.lane').forEach(function (lane) {
      var tag = lane.querySelector('.lane-tag');
      var items = lane.querySelectorAll('.item');
      if (!tag || !items.length) return;
      var t = tag.querySelector('.lane-time');
      if (!t) {
        var words = 0;
        items.forEach(function (it) {
          it.querySelectorAll('h3, p').forEach(function (n) { words += (n.textContent.match(/\S+/g) || []).length; });
        });
        t = document.createElement('span');
        t.className = 'lane-time';
        t.textContent = ' \u00B7 ' + Math.max(1, Math.round(words / 200)) + ' min read';
        tag.appendChild(t);
      }
      t.hidden = !reader();
    });
  }

  // ---- Share a single story, with attribution and a link to that story ----
  function editionDate() {
    var pageEl = document.querySelector('[data-edition-date]');
    return pageEl && pageEl.getAttribute('data-edition-date');
  }
  function storyUrl(it) {
    var d = editionDate();
    // Landing page with story-specific link-preview tags; it redirects people straight to the story.
    return d ? (/vercel\.app$/.test(location.hostname) ? 'https://www.thehourbrief.com' : location.origin) + '/s/' + d + '/' + it.id + '?utm_source=share&utm_medium=story'
             : location.origin + location.pathname + '#' + it.id;
  }
  function toast(msg, act) {                       // act: { label, fn } adds a button (saved stories' "Add to folder")
    var t = document.getElementById('mob-toast');
    if (!t) { t = document.createElement('div'); t.id = 'mob-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.toggle('has-act', !!act);
    if (act) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'mt-act'; b.textContent = act.label;
      b.addEventListener('click', function () { t.hidden = true; act.fn(); });
      t.appendChild(b);
    }
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, act ? 4200 : 2200);
  }
  window.HBToast = toast;                             // capacitor-bridge.js confirms the daily reminder with it
  function shareStory(it) {
    var h3 = it.querySelector('h3');
    var headline = h3 ? h3.textContent.trim() : document.title;
    var tk = it.querySelector('.takeaway');
    var take = tk ? tk.textContent.replace(/^\s*Takeaway\s*/i, '').trim() : '';
    if (take.length > 140) take = take.slice(0, 137).replace(/\s+\S*$/, '') + '\u2026';
    var payload = {
      title: headline,
      text: '\u201C' + headline + '\u201D' + (take ? '\n' + take : '') + '\n\u2014 via The Hour Brief #TheHourBrief',
      url: storyUrl(it),
      dialogTitle: 'Share this story'
    };
    var Cap = window.Capacitor;
    var P = (Cap && Cap.Plugins) || {};
    var native = Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform();
    var p;
    var plain = function () {
      var q;
      if (native && P.Share) q = P.Share.share(payload);
      else if (navigator.share) q = navigator.share(payload);
      else if (navigator.clipboard) q = navigator.clipboard.writeText(payload.text + ' ' + payload.url).then(function () { toast('Link copied'); });
      if (q && q.catch) q.catch(function () {});
    };
    // In the app: the story's picture card goes with the link (the same card a shared link previews), so a WhatsApp or
    // Instagram share shows the brand, not a bare link (2026-12-04). Plain link if the card takes over 4s or fails.
    var d = editionDate();
    if (native && P.Share && P.Filesystem && d && it.id) {
      // with the story's picture: a 9:16 status card with its illustration and the app QR code (owner, 2026-12-28)
      var art = storyArtInfo(it);
      var src = art && art.src.indexOf('r2.dev/') > 0
        ? location.origin + '/api/og?' + new URLSearchParams({ type: 'status', k: 'Today\u2019s story', lane: it.id.split('-')[0], d: d, i: headline, pic: art.src, cr: (art.credit || '').replace(/^Photo: /, '') }).toString()
        : location.origin + '/api/og?' + new URLSearchParams({ type: 'story', lane: it.id.split('-')[0], d: d, h: headline, t: take }).toString();
      var done = false;
      var late = setTimeout(function () { if (!done) { done = true; plain(); } }, 4000);
      toast('Preparing the picture\u2026');
      fetch(src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) {
        return new Promise(function (ok, no) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result).split(',')[1]); }; fr.onerror = no; fr.readAsDataURL(b); });
      }).then(function (b64) {
        return P.Filesystem.writeFile({ path: 'hour-brief-' + it.id + '.png', data: b64, directory: 'CACHE' });
      }).then(function (f) {
        if (done) return; done = true; clearTimeout(late);
        var q = P.Share.share({ title: headline, text: payload.text + '\n' + payload.url, files: [f.uri], dialogTitle: 'Share this story' });
        if (q && q.catch) q.catch(function () {});
      }).catch(function () { if (!done) { done = true; clearTimeout(late); plain(); } });
      return;
    }
    plain();
  }
  function storyButtons() {
    document.querySelectorAll('.item[data-story-id]').forEach(function (it) {
      if (!it.id) it.id = it.dataset.storyId;
      var row = it.querySelector('.vote-row');
      if (!row) return;
      var sv = row.querySelector('.story-save');
      if (!sv && editionDate()) {
        sv = mk('button', 'story-save mob-only');
        sv.type = 'button';
        sv.innerHTML = STAR_SVG;
        sv.addEventListener('click', function () { toggleSaved(it); });
        row.appendChild(sv);
      }
      var b = row.querySelector('.story-share');
      if (!b) {
        b = mk('button', 'story-share mob-only');
        b.type = 'button';
        b.setAttribute('aria-label', 'Share this story');
        b.innerHTML = SHARE_SVG;
        b.addEventListener('click', function () { shareStory(it); });
        row.appendChild(b);
      }
      if (sv) sv.hidden = !reader();
      b.hidden = !reader();
    });
    refreshSaved();
  }

  // ---- Reading progress + back to top ----
  function progressUi() {
    var bar = document.getElementById('mob-progress');
    var top = document.getElementById('mob-top');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'mob-progress';
      bar.className = 'mob-only';
      bar.setAttribute('aria-hidden', 'true');
      document.body.appendChild(bar);
      top = document.createElement('button');
      top.id = 'mob-top';
      top.type = 'button';
      top.className = 'mob-only';
      top.textContent = '↑ Top';
      top.setAttribute('aria-label', 'Back to top');
      top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
      document.body.appendChild(top);
      var ticking = false, lastY = window.scrollY;
      window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
          ticking = false;
          var y = window.scrollY;
          var max = document.documentElement.scrollHeight - window.innerHeight;
          bar.style.width = max > 0 ? Math.min(100, Math.max(0, y / max * 100)) + '%' : '0';
          // Only offer "Top" when scrolling back up, so it never covers text while reading down.
          if (Math.abs(y - lastY) > 6) top.classList.toggle('show', y < lastY && y > window.innerHeight * 1.5);
          if (y < window.innerHeight * 1.5) top.classList.remove('show');
          lastY = y;
        });
      }, { passive: true });
    }
    // Phones and the app never show the list (Home, the cards and the screens sit over it), so neither does its reading
    // bar or its Top button: they showed through on Challenge (owner, 2026-12-01).
    bar.hidden = top.hidden = !reader() || homeMode();
  }

  // ---- Small DOM helper ----
  function mk(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function prettyDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
    return m ? (+m[3]) + ' ' + MONTHS[+m[2] - 1] + ' ' + m[1] : (d || '');
  }

  // ---- Bottom sheet (used by text size and saved stories) ----
  var usedKeyboard = false;
  document.addEventListener('keydown', function () { usedKeyboard = true; var r = document.querySelector('.no-ring'); if (r) r.classList.remove('no-ring'); }, true);
  document.addEventListener('pointerdown', function () { usedKeyboard = false; }, true);
  var sheetEl = null, sheetPrev = null;
  function sheetKey(e) { if (e.key === 'Escape') closeSheet(); }
  function closeSheet() {
    if (!sheetEl) return;
    sheetEl.remove();
    sheetEl = null;
    document.removeEventListener('keydown', sheetKey);
    if (sheetPrev && sheetPrev.focus) sheetPrev.focus();
  }
  // Pull the drawer down to close it, like a native bottom sheet. Only starts when the sheet is scrolled to its top,
  // so scrolling a long menu still works; a short pull springs back.
  function dragToClose(box) {
    var y0 = null, dy = 0;
    box.addEventListener('touchstart', function (e) {
      if (box.scrollTop > 0 || e.touches.length !== 1 || window.innerWidth > 640) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0;
    }, { passive: true });
    box.addEventListener('touchmove', function (e) {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0) { box.style.transform = ''; return; }
      if (e.cancelable) e.preventDefault();
      box.classList.add('rd-drag'); box.classList.remove('rd-back');
      box.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: false });
    box.addEventListener('touchend', function () {
      if (y0 === null) return;
      y0 = null; box.classList.remove('rd-drag');
      if (dy > Math.min(120, box.offsetHeight * 0.3)) { closeSheet(); return; }
      box.classList.add('rd-back'); box.style.transform = '';
    });
  }
  function openSheet(title, build, returnTo, closeLabel) {
    closeSheet();
    sheetPrev = returnTo || document.activeElement;
    var bg = mk('div', 'rd-sheet-bg');
    var box = mk('div', 'rd-sheet');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', title);
    box.appendChild(mk('h2', '', title));
    var body = mk('div');
    box.appendChild(body);
    build(body);
    var close = mk('button', 'rd-btn rd-close' + (closeLabel ? ' primary' : ''), closeLabel || 'Close');
    close.type = 'button';
    close.addEventListener('click', closeSheet);
    box.appendChild(close);
    bg.appendChild(box);
    bg.addEventListener('click', function (e) { if (e.target === bg) closeSheet(); });
    dragToClose(box);
    document.addEventListener('keydown', sheetKey);
    document.body.appendChild(bg);
    sheetEl = bg;
    close.focus({ preventScroll: true });
    if (!usedKeyboard) close.classList.add('no-ring');       // focus moved in for screen readers, not because someone tabbed here
  }

  // ---- Text size (root font-size scale; kept on this device) ----
  var SIZES = [100, 112, 125, 140];
  var SIZE_NAMES = ['Default', 'Large', 'Larger', 'Largest'];
  function getSize() {
    try { var i = parseInt(localStorage.getItem('hb-textsize'), 10); return i >= 0 && i < SIZES.length ? i : 0; }
    catch (e) { return 0; }
  }
  function applyTextSize() {
    var i = reader() ? getSize() : 0;
    document.documentElement.style.fontSize = SIZES[i] === 100 ? '' : SIZES[i] + '%';
  }
  function setSize(i) {
    try { localStorage.setItem('hb-textsize', String(i)); } catch (e) { /* ignore */ }
    applyTextSize();
  }
  function openTextSize(returnTo) {
    openSheet('Text size', function (body) {
      var label = mk('p', 'rd-size-label');
      label.setAttribute('aria-live', 'polite');
      var row = mk('div', 'rd-row');
      var minus = mk('button', 'rd-btn', 'A−');
      minus.type = 'button';
      minus.setAttribute('aria-label', 'Smaller text');
      var plus = mk('button', 'rd-btn', 'A+');
      plus.type = 'button';
      plus.setAttribute('aria-label', 'Larger text');
      var reset = mk('button', 'rd-btn', 'Reset');
      reset.type = 'button';
      function upd() {
        var i = getSize();
        label.textContent = SIZE_NAMES[i] + ' (' + SIZES[i] + '%)';
        minus.disabled = i === 0;
        plus.disabled = i === SIZES.length - 1;
      }
      minus.addEventListener('click', function () { setSize(Math.max(0, getSize() - 1)); upd(); });
      plus.addEventListener('click', function () { setSize(Math.min(SIZES.length - 1, getSize() + 1)); upd(); });
      reset.addEventListener('click', function () { setSize(0); upd(); });
      row.appendChild(minus);
      row.appendChild(plus);
      row.appendChild(reset);
      body.appendChild(label);
      body.appendChild(row);
      body.appendChild(mk('p', 'rd-size-sample', 'Every item links back to its original source — read the take here, click through for the full story.'));
      upd();
    }, returnTo);
  }

  // ---- Save for later (bookmarks; a list on this device only) ----
  var SAVED_KEY = 'hb-saved-v1';
  var GIFT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9zM3 7h18v4H3zM12 7v14M12 7S10.5 3 8 3.6C5.6 4.2 7 7 9 7M12 7s1.5-4 4-3.4C18.4 4.2 17 7 15 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var STAR_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>';
  function loadSaved() {
    try { var a = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function storeSaved(a) { try { localStorage.setItem(SAVED_KEY, JSON.stringify(a.slice(0, 200))); } catch (e) { /* ignore */ } }
  function storyKey(it) { return editionDate() + ':' + it.dataset.storyId; }
  function refreshSaved() {
    var list = loadSaved(), keys = {};
    list.forEach(function (x) { keys[x.k] = true; });
    document.querySelectorAll('.item[data-story-id] .story-save').forEach(function (b) {
      var on = !!keys[storyKey(b.closest('.item'))];
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', on ? 'Remove from saved stories' : 'Save this story for later');
    });
    document.querySelectorAll('.reader-saved').forEach(function (btn) {        // Today's masthead, plus Audio/Challenge's own copy of it
      var count = btn.querySelector('.rd-count');
      if (count) count.textContent = list.length ? String(list.length) : '';
      btn.setAttribute('aria-label', 'Saved stories' + (list.length ? ', ' + list.length : ''));
    });
  }
  function toggleSaved(it) {
    var k = storyKey(it), list = loadSaved(), at = -1;
    list.forEach(function (x, n) { if (x.k === k) at = n; });
    var h3 = it.querySelector('h3');
    if (at >= 0) { list.splice(at, 1); toast('Removed from saved'); }
    else {
      list.unshift({ k: k, d: editionDate(), id: it.dataset.storyId, h: h3 ? h3.textContent.trim() : '', t: Date.now() });
      toast('Saved for later', { label: 'Add to folder', fn: function () { pickFolder(k); } });
    }
    storeSaved(list);
    refreshSaved();
    document.dispatchEvent(new CustomEvent('hb:saved'));   // account.js keeps the account in step
  }
  // ---- Folders for saved stories (owner, 2026-12-25: "give option to save articles under custom folders - just like X we
  // have folders"). A story sits in one folder or none (All saved shows everything). Folders: hb-saved-folders-v1, kept with
  // the account like the stories (account.js / api/_account.js).
  var FOLDERS_KEY = 'hb-saved-folders-v1';
  var FOLDER_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  function loadFolders() {
    try { var a = JSON.parse(localStorage.getItem(FOLDERS_KEY) || '[]'); return Array.isArray(a) ? a.filter(function (f) { return f && f.id && f.n && !f.x; }) : []; }
    catch (e) { return []; }
  }
  function allFolders() { try { var a = JSON.parse(localStorage.getItem(FOLDERS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function storeFolders(a) { try { localStorage.setItem(FOLDERS_KEY, JSON.stringify(a.slice(0, 60))); } catch (e) { /* ignore */ } document.dispatchEvent(new CustomEvent('hb:saved')); }
  function cleanFolderName(n) { return String(n || '').replace(/\s+/g, ' ').trim().slice(0, 32); }
  function makeFolder(name) {
    name = cleanFolderName(name);
    if (!name) return null;
    var all = allFolders(), same = loadFolders().filter(function (f) { return f.n.toLowerCase() === name.toLowerCase(); })[0];
    if (same) return same;
    var f = { id: 'f' + Date.now().toString(36), n: name, t: Date.now() };
    all.push(f); storeFolders(all); use('saved_folder_new');
    return f;
  }
  function setFolder(k, fid) {
    var list = loadSaved();
    list.forEach(function (x) { if (x.k === k) { if (fid) x.f = fid; else delete x.f; x.ft = Date.now(); } });
    storeSaved(list); refreshSaved(); document.dispatchEvent(new CustomEvent('hb:saved')); use('saved_folder_move');
  }
  function folderName(fid) { var f = loadFolders().filter(function (x) { return x.id === fid; })[0]; return f ? f.n : ''; }
  // a "new folder" row: a text box and Create
  function newFolderRow(onMade) {
    var row = mk('form', 'fd-new');
    var inp = mk('input'); inp.type = 'text'; inp.maxLength = 32; inp.placeholder = 'New folder name'; inp.setAttribute('aria-label', 'New folder name'); inp.enterKeyHint = 'done';
    var go = mk('button', 'rd-btn primary', 'Create'); go.type = 'submit';
    row.appendChild(inp); row.appendChild(go);
    row.addEventListener('submit', function (e) { e.preventDefault(); var f = makeFolder(inp.value); if (f) onMade(f); else inp.focus(); });
    return row;
  }
  // the folder picker for one saved story
  function pickFolder(k, returnTo, after) {
    var item = loadSaved().filter(function (x) { return x.k === k; })[0];
    if (!item) return;
    openSheet('Add to folder', function (body) {
      body.appendChild(mk('p', 'fd-head', item.h || 'This story'));
      var ul = mk('div', 'fd-pick'), saved = loadSaved();
      var choose = function (fid, name) {
        setFolder(k, fid); closeSheet();
        toast(fid ? 'Added to ' + name : 'Kept in All saved');
        if (after) after();
      };
      loadFolders().forEach(function (f) {
        var n = saved.filter(function (x) { return x.f === f.id; }).length;
        var b = mk('button', 'fd-opt' + (item.f === f.id ? ' on' : '')); b.type = 'button';
        b.innerHTML = FOLDER_SVG;
        var t = mk('span', 'fd-opt-t'); t.appendChild(mk('b', '', f.n)); t.appendChild(mk('small', '', n + (n === 1 ? ' story' : ' stories'))); b.appendChild(t);
        if (item.f === f.id) b.appendChild(mk('span', 'fd-tick', '\u2713'));
        b.addEventListener('click', function () { choose(f.id, f.n); });
        ul.appendChild(b);
      });
      if (item.f) { var none = mk('button', 'fd-opt fd-none', 'No folder (All saved only)'); none.type = 'button'; none.addEventListener('click', function () { choose(null); }); ul.appendChild(none); }
      body.appendChild(ul);
      body.appendChild(mk('p', 'fd-lbl', loadFolders().length ? 'Or make a new folder' : 'Make your first folder, like “To read later”, “Markets” or “Interview prep”'));
      body.appendChild(newFolderRow(function (f) { choose(f.id, f.n); }));
    }, returnTo);
  }
  function openSaved(returnTo, startIn) {
    var cur = startIn || '';                        // '' = All saved, else a folder id
    openSheet('Saved stories', function (body) {
      var empty = 'Nothing saved yet. Tap the bookmark on a story to keep it here.';
      function draw() {
        body.textContent = '';
        var list = loadSaved(), folders = loadFolders();
        if (cur && !folders.some(function (f) { return f.id === cur; })) cur = '';
        if (!list.length && !folders.length) { body.appendChild(mk('p', '', empty)); return; }
        // the folder chips: All, each folder with its count, and + New folder
        var chips = mk('div', 'fd-chips'); chips.setAttribute('role', 'tablist');
        var chip = function (id, label, n) {
          var c = mk('button', 'fd-chip' + (cur === id ? ' on' : '')); c.type = 'button'; c.setAttribute('role', 'tab'); c.setAttribute('aria-selected', String(cur === id));
          c.appendChild(document.createTextNode(label)); c.appendChild(mk('span', 'fd-n', String(n)));
          c.addEventListener('click', function () { cur = id; draw(); });
          return c;
        };
        chips.appendChild(chip('', 'All', list.length));
        folders.forEach(function (f) { chips.appendChild(chip(f.id, f.n, list.filter(function (x) { return x.f === f.id; }).length)); });
        var add = mk('button', 'fd-chip fd-add', '+ New folder'); add.type = 'button';
        add.addEventListener('click', function () {
          if (body.querySelector('.fd-new')) { body.querySelector('.fd-new input').focus(); return; }
          var row = newFolderRow(function (f) { cur = f.id; draw(); toast('Folder “' + f.n + '” made. Move stories into it with the folder button.'); });
          chips.parentNode.insertBefore(row, chips.nextSibling); row.querySelector('input').focus();
        });
        chips.appendChild(add);
        body.appendChild(chips);
        // a folder's own Rename and Delete
        if (cur) {
          var fa = mk('div', 'fd-acts');
          var rn = mk('button', 'fd-link', 'Rename'); rn.type = 'button';
          rn.addEventListener('click', function () {
            var row = mk('form', 'fd-new'), inp = mk('input'); inp.type = 'text'; inp.maxLength = 32; inp.value = folderName(cur); inp.setAttribute('aria-label', 'Folder name');
            var ok = mk('button', 'rd-btn primary', 'Save'); ok.type = 'submit'; row.appendChild(inp); row.appendChild(ok);
            row.addEventListener('submit', function (e) { e.preventDefault(); var n = cleanFolderName(inp.value); if (!n) return; var all = allFolders(); all.forEach(function (f) { if (f.id === cur) f.n = n; }); storeFolders(all); draw(); });
            fa.replaceWith(row); inp.focus(); inp.select();
          });
          var del = mk('button', 'fd-link fd-del', 'Delete folder'); del.type = 'button';
          del.addEventListener('click', function () {
            var q = mk('div', 'fd-confirm');
            q.appendChild(mk('p', '', 'Delete “' + folderName(cur) + '”? Its stories stay in All saved.'));
            var yes = mk('button', 'rd-btn primary', 'Delete'); yes.type = 'button';
            var no = mk('button', 'rd-btn', 'Cancel'); no.type = 'button';
            yes.addEventListener('click', function () {
              var all = allFolders(); all.forEach(function (f) { if (f.id === cur) { f.x = 1; f.t = Date.now(); } }); storeFolders(all);   // kept as deleted so the account doesn't bring it back
              var l = loadSaved(); l.forEach(function (x) { if (x.f === cur) { delete x.f; x.ft = Date.now(); } }); storeSaved(l); refreshSaved();
              cur = ''; draw();
            });
            no.addEventListener('click', draw);
            q.appendChild(yes); q.appendChild(no); fa.replaceWith(q);
          });
          fa.appendChild(rn); fa.appendChild(del);
          body.appendChild(fa);
        }
        var shown = cur ? list.filter(function (x) { return x.f === cur; }) : list;
        if (!shown.length) { body.appendChild(mk('p', 'fd-empty', cur ? 'No stories in this folder yet. In All, tap the folder button on a story to move it here.' : empty)); return; }
        var ul = mk('ul', 'rd-saved');
        shown.forEach(function (x) {
          var li = mk('li');
          var left = mk('div');
          var a = mk('a', '', x.h || x.id);
          a.href = '/archive/' + x.d + '.html#' + x.id;
          left.appendChild(a);
          left.appendChild(mk('small', '', prettyDate(x.d) + (!cur && x.f && folderName(x.f) ? ' \u00B7 ' + folderName(x.f) : '')));
          // Open, Move to a folder and Remove side by side, as icons (owner, 2026-11-29: "there should be both open and remove option")
          var acts = mk('div', 'rd-saved-acts');
          var op = mk('a', 'rd-btn rd-open');
          op.href = a.href;
          op.setAttribute('aria-label', 'Open ' + (x.h || 'story'));
          op.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg><span>Open</span>';
          acts.appendChild(op);
          var mv = mk('button', 'rd-btn rd-move' + (x.f ? ' in' : ''));
          mv.innerHTML = FOLDER_SVG; mv.type = 'button';
          mv.setAttribute('aria-label', (x.f ? 'Move ' : 'Add ') + (x.h || 'story') + ' to a folder');
          mv.addEventListener('click', function () { pickFolder(x.k, null, function () { setTimeout(function () { openSaved(returnTo, cur); }, 60); }); });
          acts.appendChild(mv);
          var rm = mk('button', 'rd-btn rd-remove');
          rm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
          rm.type = 'button';
          rm.setAttribute('aria-label', 'Remove ' + (x.h || 'story') + ' from saved');
          rm.addEventListener('click', function () {
            storeSaved(loadSaved().filter(function (y) { return y.k !== x.k; }));
            refreshSaved(); document.dispatchEvent(new CustomEvent('hb:saved'));
            draw();
          });
          acts.appendChild(rm);
          li.appendChild(left);
          li.appendChild(acts);
          ul.appendChild(li);
        });
        body.appendChild(ul);
      }
      draw();
    }, returnTo);
  }

  // ---- Your sections: which sections show, and in what order (kept on this device only) ----
  // Stored as { order: [section ids], off: [section ids] }. Sections are moved and hidden in place,
  // so every id, link and script keeps working; hidden ones carry data-pref-off (listen.js reads it).
  var PREF_KEY = 'hb-prefs-v1';
  var SLIDERS_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true"><path d="M4 6h9"/><path d="M17 6h3"/><circle cx="15" cy="6" r="2"/>' +
    '<path d="M4 12h3"/><path d="M11 12h9"/><circle cx="9" cy="12" r="2"/><path d="M4 18h9"/><path d="M17 18h3"/><circle cx="15" cy="18" r="2"/></svg>';
  var DOWNLOAD_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/></svg>';
  var CARDS_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="4" width="11" height="16" rx="2"/><path d="M3 8v8"/><path d="M21 8v8"/></svg>';
  var prefs = null, laneBase = null, prefSig = null, lastNavKey = '';

  function idList(a) { return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }) : []; }
  function loadPrefs() {
    try {
      var o = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
      // Sections can no longer be moved (owner, 2026-11-19): an order saved before then is dropped, not applied.
      if (o && typeof o === 'object') return { order: [], off: idList(o.off) };
    } catch (e) { /* none saved */ }
    return null;
  }
  function storePrefs() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); return true; } catch (e) { return false; }
  }
  function laneName(el) {
    var tag = el.querySelector('.lane-tag');
    if (!tag) return el.id;
    var c = tag.cloneNode(true), t = c.querySelector('.lane-time');
    if (t) t.remove();
    return c.textContent.trim() || el.id;
  }
  function orderedIds(canon) {
    var seen = {}, out = [];
    prefs.order.forEach(function (id) { if (canon.indexOf(id) >= 0 && !seen[id]) { seen[id] = true; out.push(id); } });
    canon.forEach(function (id) { if (!seen[id]) out.push(id); });
    return out;
  }
  // The sections a reader can choose between (a quiz with no questions today is not one of them).
  function choosable() {
    return laneBase ? orderedIds(laneBase.ids).filter(function (id) { var el = document.getElementById(id); return el && !el.hidden; }) : [];
  }

  function applyPrefs() {
    if (!prefs) prefs = loadPrefs() || { order: [], off: [] };
    var els = Array.prototype.slice.call(document.querySelectorAll('section.lane[id]'));
    if (!els.length) return;
    var parent = els[0].parentNode;
    if (els.some(function (e) { return e.parentNode !== parent; })) return;   // an unfamiliar page layout: leave it alone
    if (!laneBase) {
      laneBase = { ids: els.map(function (e) { return e.id; }), end: document.createComment('lanes-end') };
      parent.insertBefore(laneBase.end, els[els.length - 1].nextSibling);
    }
    var on = reader(), byId = {};
    els.forEach(function (e) { byId[e.id] = e; });
    var ids = on ? orderedIds(laneBase.ids) : laneBase.ids;
    ids.forEach(function (id) { parent.insertBefore(byId[id], laneBase.end); });

    var nav = document.querySelector('.nav'), pills = {};
    if (nav) {
      nav.querySelectorAll('a[href^="#"]').forEach(function (a) { pills[a.getAttribute('href').slice(1)] = a; });
      var after = nav.querySelector('a:not([href^="#"])');
      ids.forEach(function (id) { if (pills[id]) nav.insertBefore(pills[id], after); });
    }
    var shown = [];
    ids.forEach(function (id) {
      var off = on && prefs.off.indexOf(id) >= 0;
      byId[id].style.display = off ? 'none' : '';
      if (off) byId[id].setAttribute('data-pref-off', ''); else byId[id].removeAttribute('data-pref-off');
      if (pills[id]) pills[id].style.display = off ? 'none' : '';
      if (!off) shown.push(id);
    });
    document.body.classList.toggle('hb-quiz-off', on && prefs.off.indexOf('quiz') >= 0);
    // The pill row snaps to the pill it was on: when the sections shown change, start again from the first one.
    var navKey = shown.join(',') + '|' + ids.join(',');
    if (nav && navKey !== lastNavKey) { nav.scrollLeft = 0; lastNavKey = navKey; }

    var sig = on ? shown.join(',') : '';
    if (prefSig !== null && sig !== prefSig) document.dispatchEvent(new CustomEvent('hb:prefs'));
    prefSig = sig;
    if (on) laneList();                               // remembered for the Sections sheet on the other screens
  }
  function commitPrefs() { storePrefs(); applyPrefs(); syncSoon(); }

  // The sections a reader can switch, as [{ id, name }]: from this page when it is an edition, otherwise as last seen on
  // one, so the Menu offers Sections on every screen, not only on Today (owner, 2026-11-19: the menu must not change from
  // screen to screen). Changes made elsewhere apply when the reader is back on an edition.
  var LANES_KEY = 'hb-lanes-v1';
  function laneList() {
    if (laneBase) {
      var list = choosable().map(function (id) { return { id: id, name: laneName(document.getElementById(id)) }; });
      if (list.length) { try { localStorage.setItem(LANES_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ } }
      return list;
    }
    try {
      var c = JSON.parse(localStorage.getItem(LANES_KEY) || 'null');
      if (Array.isArray(c)) return c.filter(function (x) { return x && typeof x.id === 'string' && typeof x.name === 'string'; });
    } catch (e) { /* none seen yet */ }
    return [];
  }

  // Show or hide sections. Moving them up and down was taken out (owner, 2026-11-19): every reader gets the same order.
  function openPrefs(returnTo) {
    if (!laneList().length) return;
    if (!prefs) prefs = loadPrefs() || { order: [], off: [] };
    var msg = null;
    tipDone('sections');
    openSheet('Your sections', function (body) {
      body.appendChild(mk('p', '', laneBase ? 'Choose which sections you see. Changes apply straight away.'
        : 'Choose which sections you see in Today’s edition.'));
      var ul = mk('ul', 'rd-prefs');
      msg = mk('p', 'rd-prefs-msg');
      msg.setAttribute('role', 'status');
      var reset = mk('button', 'rd-btn rd-reset', 'Show all sections');
      reset.type = 'button';
      body.appendChild(ul);
      body.appendChild(msg);
      body.appendChild(reset);

      function draw(focus) {
        var lanes = laneList(), onCount = lanes.filter(function (l) { return prefs.off.indexOf(l.id) < 0; }).length;
        ul.textContent = '';
        lanes.forEach(function (l) {
          var id = l.id;
          var li = mk('li');
          li.setAttribute('data-id', id);
          var lab = mk('label', 'rd-sw');
          var cb = mk('input');
          cb.type = 'checkbox';
          cb.setAttribute('role', 'switch');
          cb.checked = prefs.off.indexOf(id) < 0;
          cb.addEventListener('change', function () {
            if (!cb.checked && onCount <= 1) { cb.checked = true; msg.textContent = 'Keep at least one section on.'; return; }
            msg.textContent = '';
            prefs.off = prefs.off.filter(function (x) { return x !== id; });
            if (!cb.checked) prefs.off.push(id);
            commitPrefs();
            draw('[data-id="' + id + '"] input');
          });
          lab.appendChild(cb);
          lab.appendChild(mk('span', 'rd-sw-name', l.name));
          li.appendChild(lab);
          ul.appendChild(li);
        });
        var f = focus && ul.querySelector(focus);
        if (f) f.focus({ preventScroll: true });
      }
      reset.addEventListener('click', function () {
        prefs = { order: [], off: [] };
        msg.textContent = 'All sections are on.';
        commitPrefs();
        draw();
      });
      draw();
    }, returnTo, 'Done');
  }

  // ---- Swipe cards: a second way to read the same stories (cards.js, loaded on demand) ----
  var VIEW_KEY = 'hb-view-v1', cardsLoad = 0, cardsQueue = [];
  function cardsOk() { return reader() && (NATIVE || mq.matches) && isFeed(); }
  // Cards only wherever Home exists (owner, 2026-11-29): the Brief is the deck, full screen; List stays on wide screens.
  function getView() { if (homeMode() && cardsOk()) return 'cards'; try { return sessionStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'cards'; } catch (e) { return 'cards'; } }   // Cards unless the reader chose List this visit (every fresh open starts on the cards, 2026-11-25)
  try { localStorage.removeItem(VIEW_KEY); } catch (e) { /* the old lasting choice */ }
  function deckOpen() { return !!(window.HBCards && window.HBCards.isOpen()); }
  function withCards(fn, fail) {
    if (window.HBCards) { fn(window.HBCards); return; }
    cardsQueue.push({ ok: fn, fail: fail });
    if (cardsLoad) return;
    cardsLoad = 1;
    var sc = document.createElement('script');
    sc.src = '/cards.js';
    sc.onload = function () { var q = cardsQueue; cardsQueue = []; q.forEach(function (e) { if (window.HBCards) e.ok(window.HBCards); else if (e.fail) e.fail(); }); };
    sc.onerror = function () {
      cardsLoad = 0;
      var q = cardsQueue; cardsQueue = [];
      var asked = false;
      q.forEach(function (e) { if (e.fail) e.fail(); else asked = true; });
      if (asked) toast('Cards could not load. Check your connection.');
    };
    document.head.appendChild(sc);
  }
  // after: runs once the deck is up (or couldn't open), in the same task, so whatever it closes never shows a frame on its own
  function openCards(opts, after) {
    // Whatever is on top (Home, Challenge) closes only once the deck has really been painted under it, two frames on: closing
    // in the same frame let a phone show what was underneath for an instant (owner, 2026-12-01: a flash between Home and Brief).
    withCards(function (c) { if (!c.open(opts)) toast('Nothing to show as cards yet.'); if (after) requestAnimationFrame(function () { requestAnimationFrame(after); }); }, after);
  }

  // What the page address asks for when Cards is the view: {} = just open, {id} = a shared story's card, null = stay on the list
  // (#quiz and other sections, a league invite ?join=, a friend's score ?beat=: all of those land on something in the list).
  function deckTarget() {
    if (/[?&](join|beat)=/.test(location.search)) return null;
    var h = '';
    try { h = decodeURIComponent((location.hash || '').slice(1)); } catch (e) { /* ignore */ }
    if (!h) {                                          // the card the reader was on before a reload (cards.js keeps it)
      try {
        var at = JSON.parse(sessionStorage.getItem('hb-deck-at') || 'null');
        if (at && at.d === location.pathname && at.id && document.getElementById(at.id)) return at.lane && document.getElementById(at.lane) ? { id: at.id, lane: at.lane } : { id: at.id };
      } catch (e) { /* from the start */ }
      return {};
    }
    var el = document.getElementById(h);
    return el && el.classList.contains('item') ? { id: h } : null;
  }
  // While the deck is on its way (cards.js is fetched on demand) the page is hidden, so the list never flashes first.
  var pendingT = 0;
  function pendingOn() { if (document.body) { document.body.style.visibility = 'hidden'; pendingT = setTimeout(pendingOff, 4000); } }
  function pendingOff() { clearTimeout(pendingT); if (document.body) document.body.style.visibility = ''; }
  function restoreView(done) {
    var t = laneBase && cardsOk() && getView() === 'cards' ? deckTarget() : null;
    function end() { pendingOff(); if (done) done(); }
    if (homeTarget()) { lastTab = 'home'; withHome(function (H) { H.open(); end(); }, end); return; }   // a plain open lands on Home
    if (!t) { end(); return; }
    withCards(function (c) { c.open(t.id ? t : undefined); end(); }, end);
  }
  // Customising is offered in passing, not at the door. The app counts the days it is opened; on the second day one small
  // card asks about sections (only for people with no saved sections). It sits above the first section, or under the top
  // bar of the deck when Cards is showing. It is shown through the day it first appears, never again on a later day.
  var TIP_KEY = 'hb-tip-v1';
  function tipState() {
    try {
      var o = JSON.parse(localStorage.getItem(TIP_KEY) || 'null');
      if (o && typeof o === 'object') return { n: +o.n || 0, last: String(o.last || ''), done: !!o.done, secOn: String(o.secOn || '') };
    } catch (e) { /* none saved */ }
    return { n: 0, last: '', done: false, secOn: '' };
  }
  function tipSave(st) { try { localStorage.setItem(TIP_KEY, JSON.stringify(st)); return true; } catch (e) { return false; } }
  // ---- Feature use counts, by platform (owner, 2026-11-22: "which features are doing well vs not") ----
  // Each use is a plain count for the day, split iOS / Android / web, plus "people": the first use of that feature on this
  // device that day (a day flag in localStorage, no ID is sent). Batched and sent a few seconds later, or when the page
  // is left. Read by growth.html › Features (api/track.js stores f:<date>).
  // (countUses() runs near the top of this file, before these lines: so no var initialisers here, they wouldn't have run yet.)
  var useQ, useT;
  function usePf() { return NATIVE ? (Cap0.getPlatform && Cap0.getPlatform() === 'android' ? 'android' : 'ios') : 'web'; }
  // ---- Reading streak (owner, 2026-12-23: "a streak for opening the app and reading ... on the home screen ... target
  // push notifications"): a day counts once the reader opens today's brief (the Brief, the cards, a story's buttons or
  // the audio). Kept on the device (hb-read-v1: edition dates read + best run); in the app the latest day and run go to
  // the server (read_day, api/track.js) for the 21:00 "keep your reading streak" push (api/_kit.js sendStreakReminder).
  var READ_KEY = 'hb-read-v1';   // (used before this line runs: use() can fire first, so markRead reads the key by name)
  function readStore() { try { return JSON.parse(localStorage.getItem('hb-read-v1') || '{}') || {}; } catch (e) { return {}; } }
  function dayBefore(d) { return new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10); }
  function readToday() {                                // the edition date of today's page, or null elsewhere
    var p = location.pathname, el = document.querySelector('[data-edition-date]');
    return (p === '/' || p === '/index.html') && el ? el.getAttribute('data-edition-date') : null;
  }
  function readStreak() {
    var st = readStore(), days = st.d || [], set = {}, today = readToday() || (days[days.length - 1] || '');
    days.forEach(function (d) { set[d] = 1; });
    var n = 0, d = set[today] ? today : dayBefore(today);
    while (set[d]) { n++; d = dayBefore(d); }
    return { n: n, today: !!set[today], best: Math.max(st.best || 0, n), days: days, date: today };
  }
  function markRead() {
    var d = readToday();
    if (!d) return;
    var st = readStore();
    st.d = st.d || [];
    if (st.d.indexOf(d) >= 0) return;
    st.d.push(d); st.d.sort(); st.d = st.d.slice(-90);
    try { localStorage.setItem('hb-read-v1', JSON.stringify(st)); } catch (e) { return; }
    var r = readStreak();
    if (r.n > (st.best || 0)) { st.best = r.n; try { localStorage.setItem('hb-read-v1', JSON.stringify(st)); } catch (e) { /* ignore */ } }
    document.dispatchEvent(new CustomEvent('hb:read', { detail: r }));
    if (r.n >= 2) setTimeout(function () { toast('\uD83D\uDCD6 ' + r.n + '-day reading streak. See you tomorrow!'); }, 900);
    // a reading-streak badge (3, 7, 30, 100, 365 days) pops once it's earned (quiz.js HBBadges, on today's edition)
    // Only reading badges are awarded here (owner, 2026-12-26: "I got the first word reward when I opened the daily cards view,
    // don't understand why"): a quiz or game badge waits for the quiz or the word, where it makes sense and gets its popup.
    setTimeout(function () { if (window.HBBadges) window.HBBadges.award(function (fresh) { if (fresh && fresh.length) window.HBBadges.pop(fresh); }, 'read'); }, 1800);
    var dev; try { dev = localStorage.getItem('hb-device-id-v1'); } catch (e) { dev = null; }
    if (dev && !/^(localhost|127\.)/.test(location.hostname)) {
      try { fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'read_day', deviceId: dev, date: d, streak: r.n }), keepalive: true }).catch(function () {}); } catch (e) { /* next day */ }
      // a friend who unwrapped a gift (gift.js / api/_giftpage.js) and has now read a brief: counted once for the sender
      try {
        var gf = JSON.parse(localStorage.getItem('hb-gift-from') || 'null');
        if (gf && gf.c && !gf.j && Date.now() - (gf.t || 0) < 30 * 864e5) {
          gf.j = 1; localStorage.setItem('hb-gift-from', JSON.stringify(gf));
          fetch('/api/league', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'gift', a: 'join', code: gf.c, dev: dev }), keepalive: true }).catch(function () {});
        }
      } catch (e) { /* none */ }
    }
  }
  window.HBRead = { streak: readStreak, mark: markRead };
  function use(f) {
    if (/^(cards_view|audio_play|story_save|story_share|story_vote|source_out)$/.test(f)) markRead();
    if (/^(localhost|127\.)/.test(location.hostname) && !window.HB_COUNT_TEST) return;     // not from test servers (unless a test asks)
    if (!useQ) useQ = [];
    var first = 0;
    try { var k = 'hb-use-' + f, day = localDay(); if (localStorage.getItem(k) !== day) { localStorage.setItem(k, day); first = 1; } } catch (e) { /* counted, not as a person */ }
    useQ.push([f, first]);
    clearTimeout(useT);
    useT = setTimeout(flushUses, 3000);
  }
  function flushUses() {
    clearTimeout(useT);
    if (!useQ || !useQ.length) return;
    var body = JSON.stringify({ uses: useQ.splice(0, 40), pf: usePf() });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }))) return;
      fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* not counted */ }
  }
  function voicesRead() {
    try {
      var d = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10), dev = localStorage.getItem('hb-device-id-v1');
      if (!dev || localStorage.getItem('hb-voices-rd') === d || /^(localhost|127\.)/.test(location.hostname)) return;
      localStorage.setItem('hb-voices-rd', d);
      fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'voices_read', deviceId: dev }), keepalive: true }).catch(function () {});
    } catch (e) { /* not counted */ }
  }
  function countUses() {
    window.HBUse = use;
    use('open');
    var p = location.pathname;
    if (p === '/' || p === '/index.html') { use('today'); setTimeout(function () { try { if (!homeMode() || /[?&]brief=1/.test(location.search)) markRead(); } catch (e) { /* not counted */ } }, 0); }   // the website, or a link straight to the Brief
    else if (/^\/archive\/(index\.html)?$/.test(p)) use('past_editions');
    else if (/^\/archive\//.test(p)) use('past_edition_read');
    else if (p === '/leaders.html' || p === '/voices') use('voices');
    else if (p === '/week.html') use('weekly');
    // a Voices reader, counted once a day per device (app-analytics.html › Users by activity, 2026-12-25)
    if (p === '/leaders.html' || p === '/voices') voicesRead();
    var art = function () { if (/^#a=/.test(location.hash) && (p === '/leaders.html' || p === '/voices')) use('voices_article'); };
    art();
    window.addEventListener('hashchange', art);
    // Screens that open over the page: the classes cards.js, listen.js and openQuizPage set on <html>
    var was = {};
    var SCREENS = { 'hb-deck-open': 'cards_view', 'hb-hub-open': 'audio_open', 'hb-quiz-page': 'challenge_open' };
    var look = function () {
      Object.keys(SCREENS).forEach(function (c) {
        var on = document.documentElement.classList.contains(c);
        if (on && !was[c]) use(SCREENS[c]);
        was[c] = on;
      });
    };
    if (window.MutationObserver) new MutationObserver(look).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    // Taps, by what was tapped (one listener for the whole page, so nothing else has to know about counting)
    var TAPS = [['.story-save', 'story_save'], ['.story-share', 'story_share'], ['.vote-btn', 'story_vote'], ['.src a, .dk-src a', 'source_out'],
      ['#cap-share', 'edition_share'], ['#cap-remind', 'reminder'], ['.ab-menu', 'menu'], ['.rd-item[data-act="sections"]', 'sections'],
      ['.rd-item[data-act="textsize"]', 'text_size'], ['.reader-saved', 'saved_list'], ['.hb-week', 'weekly_card'], ['.rd-item[data-act="week"]', 'weekly_menu']];
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      for (var i = 0; i < TAPS.length; i++) if (t.closest(TAPS[i][0])) { use(TAPS[i][1]); return; }
    }, true);
    window.addEventListener('pagehide', flushUses);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flushUses(); });
  }
  function localDay() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function tipDone(which) {
    var el = document.querySelector('.hb-tip[data-tip="' + which + '"]');
    if (el) el.remove();
    var st = tipState();
    if (!st.done) { st.done = true; tipSave(st); }
  }
  // Reading in Cards should never be interrupted by this — no floating card eating into the deck, no lost space.
  // Cards is the default view, so most people would otherwise see this on literally their first card; it now simply
  // waits and offers it in List instead, the next time the reader happens to be there (never "used up" silently
  // while hidden behind the deck — see the early return in maybeSuggest() below).
  function tipCard(which, icon, title, body, goText, go, onDismiss) {
    if (deckOpen()) return false;
    var first = document.querySelector('section.lane');
    if (!first || document.querySelector('.hb-tip')) return false;
    var card = mk('aside', 'hb-tip');
    card.setAttribute('data-tip', which);
    card.setAttribute('aria-label', title);
    var ico = mk('span', 'hb-tip-ico');
    ico.innerHTML = icon;
    var text = mk('div', 'hb-tip-text');
    text.appendChild(mk('strong', '', title));
    text.appendChild(mk('span', '', body));
    var acts = mk('div', 'hb-tip-acts');
    var yes = mk('button', 'hb-tip-go', goText);
    yes.type = 'button';
    yes.addEventListener('click', go);
    var no = mk('button', 'hb-tip-no', 'Not now');
    no.type = 'button';
    no.addEventListener('click', onDismiss || function () { tipDone(which); });
    acts.appendChild(yes);
    acts.appendChild(no);
    card.appendChild(ico);
    card.appendChild(text);
    card.appendChild(acts);
    first.parentNode.insertBefore(card, first);
    return true;
  }
  function maybeSuggest() {
    if (!NATIVE || !laneBase) return;
    var st = tipState(), today = localDay();
    if (st.last !== today) { st.n += 1; st.last = today; }
    if (!tipSave(st)) return;                      // cannot remember the answer: do not ask every time
    if (st.n < 2 || location.hash || /[?&]utm_/.test(location.search) || document.querySelector('.hb-tip')) return;
    if (!st.done && !loadPrefs() && choosable().length >= 2 && (!st.secOn || st.secOn === today)) {
      if (tipCard('sections', SLIDERS_SVG, 'Make it yours', 'Choose which sections you see.', 'Choose', function () { openPrefs(null); })) { st.secOn = today; tipSave(st); }
      return;
    }
  }

  // ---- Install nudge for browser visitors (never shown inside the app itself) ----
  // Phones get "Get the free app", desktop "Get the app on your phone"; both go through the smart link /app, which sends a
  // phone to its own store and shows a desktop a QR code. Shown from the first visit (but not to someone who arrived at
  // a specific story); "Not now" snoozes it for 14 days, "Get it" for 30.
  function mobileOS() {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Android/.test(ua)) return 'android';
    return null;
  }
  // Own key, deliberately separate from TIP_KEY/hb-tip-v1: sharing one "done" flag across two different
  // tips would mean dismissing one silently dismisses the other for good, which is wrong for either of them.
  var INSTALL_KEY = 'hb-install-v2';
  function installUntil() {
    try { return +JSON.parse(localStorage.getItem(INSTALL_KEY) || 'null').until || 0; } catch (e) { return 0; }
  }
  function installSnooze(days) {
    var el = document.querySelector('.hb-tip[data-tip="install"]') || document.querySelector('.hb-getapp');
    if (el) el.remove();
    try { localStorage.setItem(INSTALL_KEY, JSON.stringify({ until: Date.now() + days * 86400000 })); return true; } catch (e) { return false; }
  }
  // Phones on the website get a slim "Get the app" bar above the tab bar, on Today (cards or list) and Voices; before,
  // the nudge was a card in the list, which sat hidden under the cards (the default view), so phone visitors never saw
  // it (owner, 2026-11-19). Real Safari on iPhone shows Apple's own App Store banner instead (the apple-itunes-app meta
  // tag in the page head), so it is skipped there. Desktop keeps the card in the list ("Show QR code").
  function iosSafari() {
    var ua = navigator.userAgent || '';
    return mobileOS() === 'ios' && /Version\/[\d.]+.*Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
  }
  // A plain count (no identifier is sent): the once-a-day check below happens on the device.
  // Also carries the visit's source (see GROWTH_SRC) so each count can be split by where readers came from.
  function track(event, extra) {
    if (event === 'channel_out' || event === 'podcast_out') use(event);
    if (/^(localhost|127\.)/.test(location.hostname)) return;     // not from test servers
    var body = { event: event, src: GROWTH_SRC.src };
    if (extra) for (var k in extra) body[k] = extra[k];
    try { fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(function () {}); }
    catch (e) { /* not counted */ }
  }
  // One count a day per browser, by kind (web_open_ios / _android / _desktop), so web and app use can be compared.
  function countWebVisit() {
    if (NATIVE) return;
    try {
      var day = localDay();
      if (localStorage.getItem('hb-web-day') === day) return;
      localStorage.setItem('hb-web-day', day);
    } catch (e) { return; }
    track('web_open_' + (mobileOS() || 'desktop'), { new: GROWTH_SRC.isNew ? 1 : 0, host: /thehourbrief\.com$/.test(location.hostname) ? 'new' : 'old' });   // which address (2026-12-12: www.thehourbrief.com)
  }
  function maybeSuggestInstall() {
    if (EMBED) return;                                // Voices inside the app's own page: never 'Get the app'
    if (NATIVE) return;
    try { localStorage.setItem(INSTALL_KEY + '-probe', '1'); localStorage.removeItem(INSTALL_KEY + '-probe'); }
    catch (e) { return; }  // can't remember a "Not now" (e.g. Safari private mode): don't nag every visit
    if (Date.now() < installUntil() || location.hash) return;
    var os = mobileOS();
    // Android Chrome can tell when the Play app is already on the phone (manifest.webmanifest related_applications, and
    // the app's asset_statements from 1.1.8): then no "Get the app" (owner, 2026-11-30)
    if (os === 'android' && navigator.getInstalledRelatedApps) {
      if (!document.querySelector('link[rel="manifest"]')) { var ml = document.createElement('link'); ml.rel = 'manifest'; ml.href = '/manifest.webmanifest'; document.head.appendChild(ml); }
      navigator.getInstalledRelatedApps().then(function (apps) { if (!(apps && apps.length)) getAppBar(os); }).catch(function () { getAppBar(os); });
      return;
    }
    if (os) { getAppBar(os); return; }
    if (!laneBase || document.querySelector('.hb-tip')) return;
    track('install_nudge_shown', { place: 'getapp-card' });
    tipCard('install', DOWNLOAD_SVG, 'Get the app on your phone',
      'Scan a QR code for iPhone or Android: offline reading, audio and a morning reminder.', 'Show QR code',
      function () { installSnooze(30); location.href = appLink('getapp-card'); },
      function () { installSnooze(14); });
  }
  function getAppBar(os) {
    if (document.querySelector('.hb-getapp') || iosSafari() || (!laneBase && screenName() !== 'Voices')) return;
    setTimeout(function () {
      if (document.querySelector('.hb-getapp') || document.querySelector('.rd-sheet-bg') || Date.now() < installUntil()) return;
      var bar = mk('aside', 'hb-getapp');
      bar.setAttribute('aria-label', 'Get the app');
      var ic = mk('img', 'hb-getapp-ic');
      ic.src = '/brand/icon-192.png';
      ic.alt = '';
      ic.width = ic.height = 40;
      var tx = mk('div', 'hb-getapp-tx');
      tx.appendChild(mk('strong', '', 'The Hour Brief app'));
      tx.appendChild(mk('span', '', 'Free · offline, audio, a morning nudge'));
      var go = mk('a', 'hb-getapp-go', 'Get');
      go.href = appLink('getapp-bar');
      go.addEventListener('click', function () { track('install_nudge_tap'); installSnooze(30); });
      var x = mk('button', 'hb-getapp-x');
      x.type = 'button';
      x.setAttribute('aria-label', 'Not now');
      x.innerHTML = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      x.addEventListener('click', function () { installSnooze(14); });
      bar.appendChild(ic);
      bar.appendChild(tx);
      bar.appendChild(go);
      bar.appendChild(x);
      document.body.appendChild(bar);
      track('install_nudge_shown');
    }, 2500);
  }

  // ---- Tools row under the chips: hosts the quiz chip (and, in Listen, the listen card follows it) ----
  function readerTools() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    var host = document.querySelector('.reader-tools');
    if (!host) {
      host = mk('div', 'reader-tools');
      nav.insertAdjacentElement('afterend', host);
    }
    host.hidden = !reader();
    var chip = document.querySelector('.quiz-chip');
    if (chip) {
      if (reader() && chip.parentNode !== host) host.insertBefore(chip, host.firstChild);
      else if (!reader() && chip.parentNode === host) nav.insertAdjacentElement('afterend', chip);
    }
  }

  // ---- App chrome: app bar (logo, wordmark, screen name; text size, saved, menu), tab bar, section chips ----
  var ICON = {
    home: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5L12 4l8.5 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5A1.5 1.5 0 0 1 3.5 19z"/></svg>',
    week: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M12 12.2l1.1 2.2 2.4.35-1.75 1.7.42 2.4L12 17.7l-2.17 1.15.42-2.4-1.75-1.7 2.4-.35z"/></svg>',
    aa: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V6h9v2"/><path d="M7.5 6v12"/><path d="M5.5 18h4"/><path d="M13.5 12v-1.5H21V12"/><path d="M17.25 10.5V18"/><path d="M15.5 18h3.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    bell: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    today: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h12.5v13H6.5a2.5 2.5 0 0 1-2.5-2.5V5.5z"/><path d="M16.5 9H20v7a2.5 2.5 0 0 1-2.5 2.5"/><path d="M7.5 9h6M7.5 12h6M7.5 15h3.5"/></svg>',
    audio: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><path d="M4 15h3v5H5a1 1 0 0 1-1-1v-4z"/><path d="M20 15h-3v5h2a1 1 0 0 0 1-1v-4z"/></svg>',
    quiz: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4"/></svg>',
    archive: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.8c2.4-1 5.6-.8 9 .9 3.4-1.7 6.6-1.9 9-.9V19c-2.4-1-5.6-.8-9 .9-3.4-1.7-6.6-1.9-9-.9V5.8z"/><path d="M12 6.7v13.2"/></svg>',
    leaders: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 4.5h10a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2H9l-3.5 3v-3h-1a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><path d="M16.5 8.5h3a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2h-1v2.5L15 18h-3.5a2 2 0 0 1-1.9-1.4"/></svg>',
  };
  var LOGO_SRC = '/brand/logo-128.png?v=hourglass';

  // "Edition 039 · Thu, 24 Sep" from the masthead, for the Before-the-news card
  function editionText() {
    var ed = document.querySelector('.edition');
    if (!ed) return '';
    var parts = ed.innerHTML.split(/<br\s*\/?>/i).map(function (x) { return x.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    if (parts.length > 1) parts[1] = parts[1].replace(/\s+\d{4}$/, '');
    return parts.join(' · ');
  }
  function pauseCard() {
    var inner = document.querySelector('.pause-inner');
    if (!inner) return;
    var head = inner.querySelector('.pause-head');
    if (!head) {
      var label = inner.querySelector('.pause-label');
      if (!label) return;
      head = mk('div', 'pause-head');
      inner.insertBefore(head, inner.firstChild);
      head.appendChild(label);
      head.appendChild(mk('span', 'pause-edition', editionText()));
    }
    head.querySelector('.pause-edition').hidden = !reader();     // the desktop site keeps its own masthead line
  }

  function appBar() {
    var inner = document.querySelector('.masthead-inner');
    if (!inner) return;
    var bar = inner.querySelector('.ab-actions');
    if (!bar) {
      var h1 = inner.querySelector('.wordmark'), brand = null;
      if (h1) {
        brand = h1.parentElement;
        if (brand === inner) {                            // the info pages put the wordmark straight in the row
          brand = mk('div');
          inner.insertBefore(brand, h1);
          brand.appendChild(h1);
        }
        brand.classList.add('ab-brand');
      }
      // Sub-pages (Past editions, a past edition, About…) put a back arrow before the logo; the logo itself is on every
      // screen's header (owner, 2026-11-26: "the logo should update on all the menu page header sections").
      var bk = backTarget();
      var logo = mk('img', 'ab-logo');
      logo.src = LOGO_SRC;
      logo.alt = '';
      logo.width = logo.height = 34;
      inner.insertBefore(logo, inner.firstChild);
      if (bk) {
        var back = mk('button', 'ab-btn ab-back');
        back.type = 'button';
        back.setAttribute('aria-label', bk.label);
        back.innerHTML = ICON.back;
        back.addEventListener('click', bk.go);
        inner.insertBefore(back, logo);
      }

      bar = mk('div', 'ab-actions');
      var sv = mk('button', 'ab-btn reader-saved');
      sv.type = 'button';
      sv.innerHTML = STAR_SVG + '<span class="rd-count"></span>';
      sv.addEventListener('click', function () { openSaved(sv); });
      var mn = mk('button', 'ab-btn ab-menu');
      mn.type = 'button';
      mn.setAttribute('aria-label', 'Menu: past editions, sections, text size, reminder, share');
      mn.innerHTML = menuIcon();
      mn.addEventListener('click', function () { menuOrYou(mn); });
      // Text size lives in the Menu only (owner's call, 2026-11-18): the top bar keeps Saved and Menu.
      bar.appendChild(sv);
      bar.appendChild(mn);
      inner.appendChild(bar);
      refreshSaved();
    }
    // The tagline, as its own legible line on an edition — under the header now, not inside it, so the header itself is
    // exactly the same on every screen (owner, 2026-11-19); Past editions doesn't repeat it.
    var band = inner.parentElement;
    if (band && isFeed() && !document.querySelector('.masthead-tagline')) {
      var tg = document.querySelector('.tagline');
      if (tg) band.insertAdjacentElement('afterend', mk('p', 'masthead-tagline', tg.textContent.trim()));
    }
    // The site's sections menu on the website (owner, 2026-12-13: from today's brief, people should be able to explore Voices,
    // Learn and Topics too). Not in the apps, which have their own tab bar.
    if (!NATIVE && !EMBED && band && !document.querySelector('.ab-sections')) {   // EMBED: Voices inside the app frame, where Capacitor isn't there (2026-12-14)
      var secs = mk('nav', 'ab-sections');
      secs.setAttribute('aria-label', 'Sections');
      [['/index.html', 'Today’s brief', /^\/(index\.html)?$|^\/archive\//.test(location.pathname)], ['/voices/', 'Voices', false], ['/learn/', 'Learn', false], ['/topics/', 'Topics', false], ['/ai/', 'AI tracker', false], ['/?landing=1', 'About the app', false]]
        .forEach(function (x) { var a = mk('a', x[2] ? 'on' : '', x[1]); a.href = x[0]; if (x[2]) a.setAttribute('aria-current', 'page'); secs.appendChild(a); });
      inner.insertBefore(secs, bar);                  // inline on desktop, its own row on phones (app.css), like the other pages
      var ga = mk('a', 'ab-getapp', 'Get the app');
      ga.href = openApp('brief-top');
      bar.appendChild(ga);
    }
    var on = reader();
    [inner.querySelector('.ab-logo'), inner.querySelector('.ab-back'), bar].forEach(function (el) { if (el) el.hidden = !on; });
    var mtg = document.querySelector('.masthead-tagline');
    if (mtg) mtg.hidden = !on;
    if (band && !band._hbWatched) { band._hbWatched = true; watchHeadH(band); }
  }
  // The header stays at the top of every screen (sticky, like Audio's and Challenge's); the section chips stick just
  // under it, and jumps to a section or story clear it, via --hb-head-h.
  var headH = 0;
  function watchHeadH(band) {
    function set() {
      var h = reader() ? band.offsetHeight : 0;
      if (h === headH) return;
      headH = h;
      document.documentElement.style.setProperty('--hb-head-h', h + 'px');
    }
    set();
    if (window.ResizeObserver) new ResizeObserver(set).observe(band);
    window.addEventListener('load', set);
  }
  // Where a sub-page's back arrow goes: back where the reader came from when that was this site, else a sensible home.
  function pastEdition() { return /^\/archive\/\d{4}-\d{2}-\d{2}(\.html)?$/.test(location.pathname); }
  function backTarget() {
    var p = location.pathname, home = pastEdition() ? '/archive/' : '/';
    // a Voices piece opened from Home: a back arrow to Home beside the logo (owner, 2026-11-29), as stories from Home have
    var fromHome = false;
    try { fromHome = screenName() === 'Voices' && sessionStorage.getItem('hb-voices-from-home') === '1'; } catch (e) { /* none */ }
    if (fromHome) return { label: 'Back to Home', go: function () {
      try { sessionStorage.removeItem('hb-voices-from-home'); } catch (e) { /* ignore */ }
      var ref = '';
      try { ref = new URL(document.referrer).origin; } catch (e) { /* none */ }
      if (ref === location.origin && history.length > 1) { showLeaving(null); setTimeout(function () { history.back(); }, LEAVE_MS); }
      else leaveTo('/');
    } };
    if (!pastEdition() && screenName() !== 'Archive' && !INFO_TITLES[p]) return null;
    return { label: pastEdition() ? 'Back to past editions' : 'Back', go: function () {
      var ref = '';
      try { ref = new URL(document.referrer).origin; } catch (e) { /* none */ }
      if (ref === location.origin && history.length > 1) { showLeaving(null); setTimeout(function () { history.back(); }, LEAVE_MS); }
      else leaveTo(home);
    } };
  }

  function shareEdition() {
    var btn = document.getElementById('cap-share');       // the apps' own share button (app-only code) does the native share
    if (btn) { btn.click(); return; }
    var d = editionDate();
    var payload = { title: document.title, text: document.title, url: d ? (/vercel\.app$/.test(location.hostname) ? 'https://www.thehourbrief.com' : location.origin) + '/e/' + d : location.href };
    var p;
    if (navigator.share) p = navigator.share(payload);
    else if (navigator.clipboard) p = navigator.clipboard.writeText(payload.url).then(function () { toast('Link copied'); });
    if (p && p.catch) p.catch(function () {});
  }
  function openPodcasts(returnTo) {
    openSheet('Podcast apps', function (body) {
      body.appendChild(mk('p', 'rd-sheet-note', 'The same daily brief as Audio, as an episode every morning. Follow it in your podcast app.'));
      var ul = mk('ul', 'rd-menu');
      PODCASTS.filter(function (p) { return p[2]; }).forEach(function (p) {
        var li = mk('li');
        var a = mk('a', 'rd-item');
        a.href = p[2]; a.target = '_blank'; a.rel = 'noopener';
        a.setAttribute('data-act', 'pod-' + p[0]);
        a.innerHTML = ICON.audio;
        var t = mk('span', '', p[1]);
        t.appendChild(mk('small', '', 'Open The Hour Brief in ' + p[1]));
        a.appendChild(t);
        a.addEventListener('click', function () { track('podcast_out', { place: p[0] }); closeSheet(); });
        li.appendChild(a);
        ul.appendChild(li);
      });
      body.appendChild(ul);
    }, returnTo);
  }
  function openMenu(returnTo) {
    openSheet('Menu', function (body) {
      var ul = mk('ul', 'rd-menu');
      function item(act, icon, title, sub, fn) {
        var li = mk('li');
        var b = mk('button', 'rd-item');
        b.type = 'button';
        b.setAttribute('data-act', act);
        b.innerHTML = icon;
        var t = mk('span', '', title);
        if (sub) t.appendChild(mk('small', '', sub));
        b.appendChild(t);
        b.addEventListener('click', fn);
        li.appendChild(b);
        ul.appendChild(li);
      }
      // The same items, in the same order, on every screen (owner, 2026-11-19: on Past editions the menu used to lose
      // half its items). "Swipe cards" went (the List | Cards switch does that) and so did "Get it by email" (no
      // daily email is actually sent).
      item('week', ICON.week, 'This week’s recap', 'What actually mattered, every Sunday', function () { closeSheet(); openWeekly('/week.html', 'app-menu'); });
      item('archive', ICON.archive, 'Past editions', 'Every edition, newest first', function () {
        closeSheet();
        if (screenName() === 'Archive') window.scrollTo({ top: 0, behavior: 'smooth' }); else leaveTo('/archive/');
      });
      if (laneList().length) item('sections', SLIDERS_SVG, 'Sections', 'Show or hide sections', function () { openPrefs(returnTo); });
      item('textsize', ICON.aa, 'Text size', SIZE_NAMES[getSize()], function () { openTextSize(returnTo); });
      var bell = document.getElementById('cap-remind');
      if (bell) item('reminder', ICON.bell, 'Daily reminder', bell.getAttribute('data-summary') || 'A morning nudge on this device', function () { closeSheet(); bell.click(); });
      item('share', SHARE_SVG, 'Share', isFeed() ? 'Send this edition to a friend' : 'Send this page to a friend', function () { closeSheet(); shareEdition(); });
      // The daily channels, website and app alike. Opened as an ordinary outside link: a new tab on the website, the in-app
      // browser in the app (capacitor-bridge.js), whose WhatsApp / Telegram page has the Follow / Join button.
      CHANNELS.forEach(function (ch) {
        item(ch[0], ch[0] === 'telegram' ? TG_SVG : WA_SVG, 'Follow on ' + ch[1], 'The brief every morning, free', function () {
          closeSheet();
          track('channel_out', { place: ch[0] });
          var a = mk('a');
          a.href = ch[2]; a.target = '_blank'; a.rel = 'noopener';
          document.body.appendChild(a); a.click(); a.remove();
        });
      });
      // The daily episode in podcast apps (owner, 2026-11-22: it was only in the website's footer, which the app doesn't show).
      var pods = PODCASTS.filter(function (p) { return p[2]; });
      if (pods.length) item('podcasts', ICON.audio, 'Listen in a podcast app', pods.map(function (p) { return p[1]; }).join(' · '), function () { openPodcasts(returnTo); });
      body.appendChild(ul);
      var foot = mk('div', 'rd-menu-foot');
      [['Contact us', '/contact.html'], ['About', '/about.html'], ['Privacy', '/privacy.html']].forEach(function (l, i) {
        if (i) foot.appendChild(document.createTextNode(' · '));
        var a = mk('a', '', l[0]);
        a.href = l[1];
        foot.appendChild(a);
      });
      body.appendChild(foot);
    }, returnTo);
  }

  // ---- You (2026-11-25): on phones and in the apps the avatar in every header opens it, in place of the Menu. Your streak
  // and badges, the theme, and what the Menu held (reading, reminder, library, podcasts, share, channels). ----
  var YOU_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.4-3.6 4.2-5.5 7.5-5.5s6.1 1.9 7.5 5.5"/></svg>';
  var TRASH_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
  var LOCK_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var FLAME_SVG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"/></svg>';
  function menuOrYou(btn) { if (homeMode()) openYou(btn); else openMenu(btn); }
  function menuIcon() { return homeMode() ? YOU_SVG : SLIDERS_SVG; }
  function youButtons() {                              // the header buttons cards.js and listen.js build, too
    if (!homeMode()) return;
    document.querySelectorAll('.ab-menu:not(.ab-you)').forEach(function (b) {
      b.classList.add('ab-you');
      b.setAttribute('aria-label', 'You: your streak, badges, theme and settings');
      b.innerHTML = YOU_SVG;
    });
  }
  function isoDay(t) { var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // The streak and badges: from quiz.js on an edition (it knows the published dates), else from what it saved on this phone.
  function quizInfo() {
    if (window.HBQuizInfo) { try { return window.HBQuizInfo(); } catch (e) { /* fall through */ } }
    var o = quizStore(), r = o.r || {}, keys = Object.keys(r).sort(), streak = 0;
    var today = isoDay(Date.now()), last = keys[keys.length - 1];
    if (last === today || last === isoDay(Date.now() - 864e5)) { for (var d = last; r[d]; d = isoDay(Date.parse(d + 'T12:00:00') - 864e5)) streak++; }
    return { played: r[today] || null, streak: streak, best: Math.max(o.bs || 0, streak), badges: o.b || {}, badgeCount: Object.keys(o.b || {}).length, badgeTotal: 27, next: null };
  }
  window.HBQuizInfoAny = quizInfo;
  // The home-screen widget shows the streak and today's score (Android 1.1.9+: HBNative.setWidgetState). Sent at launch,
  // after a quiz, and when the app goes to the background; the widget redraws at once.
  function pushWidgetState() {
    try {
      if (!window.HBNative || !window.HBNative.setWidgetState) return;
      var q = quizInfo(), pl = q.played;
      window.HBNative.setWidgetState(JSON.stringify({ streak: q.streak || 0, playedDay: pl ? isoDay(Date.now()) : '', score: pl ? (pl.s || 0) : 0, total: pl ? (pl.t || 5) : 5 }));
    } catch (e) { /* the widget keeps what it had */ }
  }
  setTimeout(pushWidgetState, 1500);
  document.addEventListener('hb:quiz', function () { setTimeout(pushWidgetState, 300); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pushWidgetState(); });
  var youEl = null, youPrev = null, youScrim = null, youOutT = 0;
  function youKey(e) { if (e.key === 'Escape' && !sheetEl) closeYou(); }
  function closeYou() {
    if (!youEl || youEl.hidden) return;
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var el = youEl, sc = youScrim;
    function done() { el.hidden = true; el.classList.remove('you-out', 'you-drag', 'you-back-snap'); el.style.transform = ''; el.style.removeProperty('--you-x'); if (sc) { sc.hidden = true; sc.classList.remove('you-out'); } }
    clearTimeout(youOutT);
    if (calm) done();
    else { el.classList.add('you-out'); if (sc) sc.classList.add('you-out'); youOutT = setTimeout(done, 200); }
    document.documentElement.classList.remove('hb-you-open');
    document.removeEventListener('keydown', youKey);
    if (youPrev && youPrev.focus && document.contains(youPrev)) { try { youPrev.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  // open You and tap one of its rows (the What's new tips, home.js: owner, 2026-12-27)
  window.HBYouGo = function (act) {
    openYou();
    setTimeout(function () { var b = document.querySelector('.hb-you [data-act="' + act + '"]'); if (b) b.click(); }, 380);
    return !!document.querySelector('.hb-you');
  };
  function openYou(returnTo) {
    youPrev = returnTo || document.activeElement;
    if (!youEl) {
      youEl = mk('section', 'hb-you');
      youEl.setAttribute('role', 'dialog');
      youEl.setAttribute('aria-modal', 'true');
      youEl.setAttribute('aria-label', 'You');
      youEl.hidden = true;
      youScrim = mk('div', 'hb-you-scrim');
      youScrim.hidden = true;
      youScrim.setAttribute('aria-hidden', 'true');
      youScrim.addEventListener('click', closeYou);
      document.body.appendChild(youScrim);
      document.body.appendChild(youEl);
      swipeYou(youEl);
    }
    clearTimeout(youOutT);
    youEl.classList.remove('you-out', 'you-drag', 'you-back-snap'); youEl.style.transform = '';
    youScrim.classList.remove('you-out');
    drawYou();
    youScrim.hidden = false;
    youEl.hidden = false;
    document.documentElement.classList.add('hb-you-open');
    document.addEventListener('keydown', youKey);
    var b = youEl.querySelector('.you-back');
    if (b) { b.focus({ preventScroll: true }); if (!usedKeyboard) b.classList.add('no-ring'); }
    use('you');
    document.dispatchEvent(new CustomEvent('hb:you'));   // account.js: the dot on the avatar has done its job
  }
  // Swipe the drawer back to the right to close it; a mostly vertical move is a scroll and is left alone
  function swipeYou(el) {
    var x0 = null, y0 = 0, dx = 0, on = false;
    el.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { x0 = null; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; on = false;
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (x0 === null) return;
      var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!on) { if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { x0 = null; return; } if (mx < 12) return; on = true; }
      dx = Math.max(0, mx);
      if (e.cancelable) e.preventDefault();
      el.classList.add('you-drag'); el.classList.remove('you-back-snap');
      el.style.transform = 'translateX(' + dx + 'px)';
    }, { passive: false });
    el.addEventListener('touchend', function () {
      if (x0 === null || !on) { x0 = null; return; }
      x0 = null; el.classList.remove('you-drag');
      if (dx > Math.min(110, el.offsetWidth * 0.3)) { el.style.setProperty('--you-x', 'translateX(' + dx + 'px)'); el.style.transform = ''; closeYou(); return; }
      el.classList.add('you-back-snap'); el.style.transform = '';
    });
  }
  function openBadges() {
    closeYou();
    try { sessionStorage.setItem('hb-qz-tab', 'badges'); } catch (e) { /* ignore */ }
    if (isFeed() && !pastEdition() && document.getElementById('quiz')) { tabGo('quiz'); if (window.HBQuizTab) window.HBQuizTab('badges'); }
    else leaveTo('/?quiz=1');
  }
  function drawYou() {
    var q = quizInfo(), sc = youEl.querySelector('.you-scroll'), keep = sc ? sc.scrollTop : 0;
    youEl.textContent = '';
    var top = mk('header', 'hub-top you-top');
    var back = mk('button', 'ab-btn ab-back you-back');
    back.type = 'button';
    back.setAttribute('aria-label', 'Close You');
    back.innerHTML = ICON.back;
    back.addEventListener('click', closeYou);
    top.appendChild(back);
    var ylogo = mk('img', 'ab-logo');                  // the logo on every header, You's too
    ylogo.src = LOGO_SRC; ylogo.alt = ''; ylogo.width = ylogo.height = 34;
    top.appendChild(ylogo);
    top.appendChild(mk('h1', 'you-title', 'You'));
    youEl.appendChild(top);
    sc = mk('div', 'you-scroll');
    youEl.appendChild(sc);

    var pro = mk('div', 'you-pro');
    var av = mk('span', 'you-av');
    av.innerHTML = YOU_SVG;
    var pt = mk('div');
    var yn = window.HBAccount && window.HBAccount.name();
    pt.appendChild(mk('b', '', yn ? 'Hi, ' + yn : 'Your progress'));
    pt.appendChild(mk('span', '', window.HBAccount && window.HBAccount.signedIn && window.HBAccount.signedIn() ? 'Saved to your account, on every phone you sign in on.' : 'Saved on this phone. Sign in to keep it on every device.'));
    pro.appendChild(av);
    pro.appendChild(pt);
    var hero = mk('div', 'you-hero');
    hero.appendChild(pro);
    sc.appendChild(hero);

    var st = mk('div', 'you-stats');
    function stat(cls, num, label, icon, go) {
      var b = mk('button', 'you-stat ' + cls);
      b.type = 'button';
      if (icon) { var ic = mk('span', 'you-stat-ic'); ic.innerHTML = icon; b.appendChild(ic); }
      b.appendChild(mk('b', '', String(num)));
      b.appendChild(mk('span', '', label));
      b.addEventListener('click', go);
      st.appendChild(b);
    }
    stat('you-stat-flame', q.streak || 0, 'day streak', FLAME_SVG, openBadges);
    stat('', q.best || 0, 'best streak', null, openBadges);
    stat('', (q.badgeCount || 0) + '/' + (q.badgeTotal || 27), 'badges', null, openBadges);
    hero.appendChild(st);
    if (window.HBAccount) window.HBAccount.youHero(hero);

    // Notifications switched off (owner, 2026-12-05: many readers have them off without knowing): a line under the hero
    // with one tap to turn them on. Not asked yet: the phone's own question. Refused before: the phone's Settings on
    // iPhone (app-settings:), the steps on Android (no way to open them from here without a new build).
    if (NATIVE && window.HBPush) {
      var nh = mk('button', 'you-notif');
      nh.type = 'button';
      nh.hidden = true;
      nh.innerHTML = '<span class="you-notif-ic" aria-hidden="true">\uD83D\uDD14</span><span class="you-notif-t"><b>Notifications are off</b><span>Turn them on for the 7:30 AM brief and your streak reminder.</span></span><span class="you-notif-go">Turn on</span>';
      sc.appendChild(nh);
      window.HBPush.state().then(function (st) {
        if (st === 'granted') return;
        nh.hidden = false;
        use('notif_hint_seen');
        nh.addEventListener('click', function () {
          use('notif_hint_tap');
          if (st !== 'denied') { window.HBPush.ask().then(function () { setTimeout(drawYou, 400); }); return; }
          var ios = window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios';
          var back = function () { if (document.hidden) return; document.removeEventListener('visibilitychange', back); if (youEl && !youEl.hidden) drawYou(); };
          document.addEventListener('visibilitychange', back);      // back from Settings: hide the line if they turned it on
          if (ios) { try { location.href = 'app-settings:'; } catch (e) { /* the steps below */ } }
          openSheet('Turn on notifications', function (body) {
            body.appendChild(mk('p', 'you-notif-steps', ios
              ? 'Open your iPhone\u2019s Settings \u2192 The Hour Brief \u2192 Notifications \u2192 turn on Allow Notifications.'
              : 'Open your phone\u2019s Settings \u2192 Apps \u2192 The Hour Brief \u2192 Notifications \u2192 turn them on.'));
            body.appendChild(mk('p', 'you-notif-steps', 'Then come back here. You\u2019ll get the brief at 7:30 AM, today\u2019s quiz at 6 PM, and a reminder before your streak ends.'));
          });
        });
      }).catch(function () { /* no hint */ });
    }

    // Theme (owner, 2026-12-26: "this takes a lot of space"): one row in Look and reading that opens the five tiles in a sheet
    var cur = skinChoice(), best = q.best || 0;
    function themeTiles(body) {
      var th = mk('div', 'you-themes');
      SKINS.forEach(function (sk) {
        var open = skinUnlocked(sk), on = cur === sk.id;
        var b = mk('button', 'you-theme' + (on ? ' on' : '') + (open ? '' : ' locked'));
        b.type = 'button';
        b.setAttribute('aria-pressed', String(on));
        var sw = mk('span', 'you-sw you-sw-' + sk.id);
        if (!open) sw.innerHTML = LOCK_SVG;
        b.appendChild(sw);
        var tx = mk('span', 'you-th-t');
        tx.appendChild(mk('b', '', sk.name));
        tx.appendChild(mk('small', '', open ? sk.sub : 'Unlocks with ' + sk.badgeName + ': ' + Math.min(best, sk.goal) + ' of ' + sk.goal + ' days in a row'));
        if (!open) {
          var bar = mk('span', 'you-th-bar'), fill = mk('i');
          fill.style.width = Math.round(Math.min(1, best / sk.goal) * 100) + '%';
          bar.appendChild(fill);
          tx.appendChild(bar);
          b.setAttribute('aria-label', sk.name + ', locked. ' + tx.querySelector('small').textContent);
        }
        b.appendChild(tx);
        b.addEventListener('click', function () {
          if (!open) { toast('Play ' + sk.goal + ' days in a row to unlock ' + sk.name + '.'); return; }
          setSkin(sk.id);
          use('theme_set');
          closeSheet();
          drawYou();
        });
        th.appendChild(b);
      });
      body.appendChild(th);
    }
    var curSk = SKINS.filter(function (sk) { return sk.id === cur; })[0] || SKINS[0];
    var lockedN = SKINS.filter(function (sk) { return !skinUnlocked(sk); }).length;

    function group(title, items) {
      if (!items.length) return;
      sc.appendChild(mk('h2', 'you-h', title));
      var ul = mk('ul', 'rd-menu you-list');
      items.forEach(function (it) {
        var li = mk('li');
        var b = mk('button', 'rd-item');
        b.type = 'button';
        b.setAttribute('data-act', it[0]);
        b.innerHTML = it[1];
        var t = mk('span', '', it[2]);
        if (it[3]) t.appendChild(mk('small', '', it[3]));
        b.appendChild(t);
        b.addEventListener('click', function () { it[4](b); });
        li.appendChild(b);
        ul.appendChild(li);
      });
      sc.appendChild(ul);
    }
    var reading = [['theme', '<span class="you-sw you-sw-mini you-sw-' + curSk.id + '" aria-hidden="true"></span>', 'Theme', curSk.name + (lockedN ? ' · ' + lockedN + ' more to unlock' : ''), function (b) { openSheet('Theme', themeTiles, b); }],
      ['textsize', ICON.aa, 'Text size', SIZE_NAMES[getSize()], function (b) { openTextSize(b); }]];
    if (laneList().length) reading.push(['sections', SLIDERS_SVG, 'Sections', 'Show or hide sections', function (b) { openPrefs(b); }]);
    // Your edition (2026-12-06): which region's market and local stories show on Home, beside the global brief
    if (window.HBRegion) {
      var RN = { us: '🇺🇸 United States', eu: '🇪🇺 UK & Europe' }, rcur = window.HBRegion.get();
      reading.push(['region', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>', 'Your edition', RN[rcur] || 'The brief as it is', function (bk) {
        openSheet('Your edition', function (body) {
          body.appendChild(mk('p', 'rd-size-label', 'Adds a couple of local stories to Home, alongside the brief everyone gets.'));
          [['us', RN.us], ['eu', RN.eu], ['in', '🌏 The brief as it is']].forEach(function (o) {
            var b = mk('button', 'rd-btn' + ((cur || 'in') === o[0] || (o[0] === 'in' && !RN[cur]) ? ' on' : ''), o[1]);
            b.type = 'button';
            b.style.cssText = 'display:block;width:100%;text-align:left;margin:0 0 8px';
            b.addEventListener('click', function () { window.HBRegion.set(o[0]); toast('Your edition: ' + o[1].replace(/^\S+\s/, '')); closeSheet(); drawYou(); });
            body.appendChild(b);
          });
        }, bk);
      }]);
    }
    var bell = document.getElementById('cap-remind');
    var remind = [];
    if (bell) remind.push(['reminder', ICON.bell, 'Daily reminder', bell.getAttribute('data-summary') || 'A morning nudge on this device', function () { closeYou(); bell.click(); }]);
    // the sprint (timer.js): its screen has the on/off switch. App 1.2.1+ gets it automatically at 7:30 (on unless turned
    // off); older apps opt in to a 9 AM push (owner, 2026-12-26)
    var spV = '', spOpt = null; try { spV = localStorage.getItem('hb-app-ver') || ''; spOpt = localStorage.getItem('hb-sprint-opt'); } catch (e) { /* off */ }
    var spAuto = /^(\d+)\.(\d+)\.(\d+)/.test(spV) && (function (x) { return x[0] > 1 || (x[0] === 1 && (x[1] > 2 || (x[1] === 2 && x[2] >= 1))); })(spV.split('.').map(Number));
    var spOn = spAuto ? spOpt !== '0' : spOpt === '1', spAt = spAuto ? '7:30 AM' : '9 AM';
    if (/^\/(index\.html)?$/.test(location.pathname)) remind.push(['sprint', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2h5M12 2v3"/></svg>', 'The 5-minute sprint', spOn ? 'On: a push at ' + spAt + ' starts your five minutes' : 'Five minutes for the brief, the quiz and the word', function () { closeYou(); withSprint(function (S) { S.open(); }); }]);
    if (remind.length) group('Your morning', remind);
    var pods = PODCASTS.filter(function (p) { return p[2]; });
    var lib = [
      ['week', ICON.week, 'This week’s recap', 'What actually mattered, every Sunday', function () { closeYou(); openWeekly('/week.html', 'app-you'); }],
      ['archive', ICON.archive, 'Past editions', 'Every edition, newest first', function () { closeYou(); leaveTo('/archive/'); }]
    ];
    lib.unshift(['episodes', ICON.audio, 'Audio episodes', 'Today’s and every past episode', function () {
      closeYou();
      if (isFeed() && window.HBListen && window.HBListen.openHub) { window.HBListen.openHub({ episodes: true }); return; }
      try { sessionStorage.setItem('hb-open-eps', '1'); } catch (e) { /* the player opens at the top */ }
      leaveTo('/?audio=1');
    }]);
    lib.unshift(['saved', STAR_SVG, 'Saved stories', 'Stories you starred', function (b) { openSaved(b); }]);
    if (pods.length) lib.push(['podcasts', ICON.audio, 'Listen in a podcast app', pods.map(function (p) { return p[1]; }).join(' · '), function (b) { openPodcasts(b); }]);
    group('Library', lib);
    group('Look and reading', reading);
    var share = [['gift', GIFT_SVG, 'Gift The Hour Brief', giftSeason() ? 'Send a friend a New Year present to unwrap' : 'Send a friend a gift link', function (b) { closeYou(); withGift(function (G) { G.open(b); }); }],
      ['share', SHARE_SVG, 'Share The Hour Brief', isFeed() ? 'Send today’s edition to a friend' : 'Send this page to a friend', function () { shareEdition(); }]];
    CHANNELS.forEach(function (ch) {
      share.push([ch[0], ch[0] === 'telegram' ? TG_SVG : WA_SVG, 'Follow on ' + ch[1], 'The brief every morning, free', function () {
        track('channel_out', { place: ch[0] });
        var a = mk('a');
        a.href = ch[2]; a.target = '_blank'; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
      }]);
    });
    group('Share and follow', share);
    var acc = window.HBAccount ? window.HBAccount.youItems() : [];
    if (acc.length) group('Account', acc.map(function (a) { return [a[0], a[0] === 'delete' ? TRASH_SVG : a[0] === 'privacy' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>' : a[0] === 'tour' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>' : YOU_SVG, a[1], a[2], function () { if (a[0] !== 'name') closeYou(); a[3](); if (a[0] === 'name') drawYou(); }]; }));
    var foot = mk('div', 'rd-menu-foot you-foot');
    [['Contact us', '/contact.html'], ['About', '/about.html'], ['Corrections', '/corrections.html'], ['Privacy', '/privacy.html']].forEach(function (l, i) {
      if (i) foot.appendChild(document.createTextNode(' · '));
      var a = mk('a', '', l[0]);
      a.href = l[1];
      foot.appendChild(a);
    });
    // Five quick taps on the footer's empty space: the Voices trial on or off for this device (owner, 2026-12-01).
    var taps = [];
    foot.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      var now = Date.now(); taps = taps.filter(function (t) { return now - t < 2500; }); taps.push(now);
      if (taps.length < 5) return;
      taps = [];
      var on = VIN; try { localStorage.setItem('hb-voices-inline', on ? '0' : '1'); } catch (err) { return; }
      toast(on ? 'Voices trial off. Reopening…' : 'Voices trial on. Reopening…');
      setTimeout(function () { location.href = '/'; }, 900);
    });
    sc.appendChild(foot);
    sc.scrollTop = keep;
  }
  document.addEventListener('hb:skin', function () { if (youEl && !youEl.hidden) drawYou(); });
  document.addEventListener('hb:account', function () { if (youEl && !youEl.hidden) drawYou(); });

  // Bottom tabs: Today (the feed), Audio (the Listen hub), Voices (leaders.html: weekly roundups + Principles essays),
  // Challenge (the quiz). The tab key stays 'leaders' (page URL and tests); only the label is Voices.
  // Archive (past editions) is the first item in the top-right Menu instead — five tabs read as cramped, and the app
  // bar itself has no room for a fourth icon next to the wordmark.
  var TABS = [['today', 'Today'], ['audio', 'Audio'], ['leaders', 'Voices'], ['quiz', 'Challenge']];
  // Phones and the apps (2026-11-25): Home · Brief · Voices · Challenge. Home (home.js) is where the app opens; Brief is the
  // edition (Cards or List, key 'today' as before); Audio became the Listen bar on Home; the Menu became You (the avatar).
  // The desktop website keeps TABS above. HB_NO_HOME (tests) keeps the old layout everywhere.
  var HOME_TABS = [['home', 'Home'], ['today', 'Today'], ['leaders', 'Voices'], ['quiz', 'Challenge']];
  function homeMode() { return reader() && (NATIVE || mq.matches) && !window.HB_NO_HOME; }
  function homeHere() { return homeMode() && isFeed() && !pastEdition(); }
  function homeOpen() { return !!(window.HBHome && window.HBHome.isOpen()); }
  function homeTarget() { return homeHere() && !location.hash && !/[?&]((quiz|brief)=1|join=|beat=)/.test(location.search); }   // ?audio=1: Home, the player over it
  var homeQueue = [], homeLoad = 0;
  function withHome(fn, fail) {
    if (window.HBHome) { fn(window.HBHome); return; }
    homeQueue.push({ ok: fn, fail: fail });
    if (homeLoad) return;
    homeLoad = 1;
    var sc = document.createElement('script');
    sc.src = '/home.js';
    sc.onload = function () { var q = homeQueue; homeQueue = []; q.forEach(function (e) { if (window.HBHome) e.ok(window.HBHome); else if (e.fail) e.fail(); }); };
    sc.onerror = function () { homeLoad = 0; window.HB_HOME_FAILED = true; var q = homeQueue; homeQueue = []; q.forEach(function (e) { if (e.fail) e.fail(); }); };
    document.head.appendChild(sc);
  }
  // the Christmas loader (app.css html.hb-xmas): 24 Dec - 1 Jan, IST
  // Not mid-start: a page that began with the hourglass keeps it until it is shown (bootDone adds it after), so the loader
  // never changes in front of the reader.
  var XMAS = false;
  try { var xd = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10); XMAS = xd >= '2026-12-24' && xd <= '2027-01-01'; if (XMAS && !document.documentElement.classList.contains('hb-boot')) document.documentElement.classList.add('hb-xmas'); } catch (e) { /* plain loader */ }
  // Gift The Hour Brief (gift.js, 2026-12-25): loaded on today's edition over Christmas and New Year, and wherever a ?gift=
  // link lands; Home's festive card and the You row open its sheet
  var giftQueue = [], giftLoad = 0;
  function withGift(fn) {
    if (window.HBGift) { fn(window.HBGift); return; }
    if (fn) giftQueue.push(fn);
    if (giftLoad) return;
    giftLoad = 1;
    var sc = document.createElement('script');
    sc.src = '/gift.js'; sc.async = true;
    sc.onload = function () { var q = giftQueue; giftQueue = []; q.forEach(function (f) { if (window.HBGift) f(window.HBGift); }); document.dispatchEvent(new CustomEvent('hb:gift')); };
    sc.onerror = function () { giftLoad = 0; giftQueue = []; };
    document.head.appendChild(sc);
  }
  function giftSeason() { var d = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10); return d >= '2026-12-24' && d <= '2027-01-06'; }
  try { if (/[?&]gift=/.test(location.search) || (giftSeason() && /^\/(index\.html)?$/.test(location.pathname))) withGift(null); } catch (e) { /* none */ }
  // The 9 AM sprint (timer.js, 2026-12-25): five minutes for the brief, the quiz and the word. Loaded on today's edition (a
  // running sprint's clock floats over every screen of it), and wherever a ?timer= link lands; Home and You open it
  var sprintQueue = [], sprintLoad = 0;
  function withSprint(fn) {
    if (window.HBSprint) { if (fn) fn(window.HBSprint); return; }
    if (fn) sprintQueue.push(fn);
    if (sprintLoad) return;
    sprintLoad = 1;
    var sc = document.createElement('script');
    sc.src = '/timer.js'; sc.async = true;
    sc.onload = function () { var q = sprintQueue; sprintQueue = []; q.forEach(function (f) { if (window.HBSprint) f(window.HBSprint); }); document.dispatchEvent(new CustomEvent('hb:sprint')); };
    sc.onerror = function () { sprintLoad = 0; sprintQueue = []; };
    document.head.appendChild(sc);
  }
  window.HBWithSprint = withSprint;
  // Topic chips on Past editions (archive-topics.js, 2026-12-26)
  try { if (/^\/archive\/(index\.html)?$/.test(location.pathname)) { var ats = document.createElement('script'); ats.src = '/archive-topics.js'; ats.async = true; document.head.appendChild(ats); } } catch (e) { /* no chips */ }
  try { if (/[?&]timer=/.test(location.search) || /^\/(index\.html)?$/.test(location.pathname)) withSprint(null); } catch (e) { /* none */ }
  function openHome() { withHome(function (H) { H.open(); syncTabs(); }); }
  function closeHome() { if (window.HBHome) window.HBHome.close(); }

  // ---- Themes (owner, 2026-11-25): Dawn by day and Midnight from 8 PM to 6 AM, on their own; Newsprint and Markets are
  // locked until a streak badge earns them (Week warrior, 7 days; Month master, 30), then chosen in You. index.html's and
  // leaders.html's heads apply the same rules before the first paint; this keeps them current (dusk and dawn while open).
  // html[data-skin] picks the backgrounds, html[data-theme] (light/dark) the colours every screen already has.
  var SKIN_KEY = 'hb-skin-v1';
  // Owner, 2026-12-23: Day is the default for everyone; Night and Day-and-night are choices in You, and a prompt after
  // 8 PM offers Night (themeNudge below) until the reader picks a theme themselves.
  var SKINS = [
    { id: 'dawn', name: 'Day', sub: 'Light and warm, all day' },
    { id: 'midnight', name: 'Night', sub: 'Dark, easy on the eyes' },
    { id: 'auto', name: 'Day and night', sub: 'Day until 8 PM, then Night' },
    { id: 'newsprint', name: 'Newsprint', sub: 'Cream paper, ink and rules', badge: 'streak7', badgeName: 'Week warrior', goal: 7 },
    { id: 'markets', name: 'Markets', sub: 'Deep green with a chart grid', badge: 'streak30', badgeName: 'Month master', goal: 30 }
  ];
  function skinsOn() { return (NATIVE || mq.matches) && !window.HB_NO_HOME; }
  function quizStore() { try { return JSON.parse(localStorage.getItem('hb-quiz-v1') || '{}') || {}; } catch (e) { return {}; } }
  function skinUnlocked(sk) { return !sk.badge || !!(quizStore().b || {})[sk.badge]; }
  function skinChoice() {
    var s = 'dawn';
    try { s = localStorage.getItem(SKIN_KEY) || 'dawn'; } catch (e) { /* default */ }
    var sk = SKINS.filter(function (x) { return x.id === s; })[0];
    return sk && skinUnlocked(sk) ? s : 'dawn';
  }
  function applySkin() {
    var h = document.documentElement;
    if (!skinsOn()) { if (h.hasAttribute('data-skin')) { h.removeAttribute('data-skin'); h.removeAttribute('data-theme'); } return; }
    var s = skinChoice();
    if (s === 'auto') { var hr = new Date().getHours(); s = hr >= 6 && hr < 20 ? 'dawn' : 'midnight'; }
    var th = s === 'midnight' || s === 'markets' ? 'dark' : 'light';
    if (h.getAttribute('data-skin') === s && h.getAttribute('data-theme') === th) return;
    h.setAttribute('data-skin', s);
    h.setAttribute('data-theme', th);
    try { if (window.HBStatusBar) window.HBStatusBar(); } catch (e) { /* no status bar */ }
    document.dispatchEvent(new CustomEvent('hb:skin'));
  }
  function setSkin(id) { try { localStorage.setItem(SKIN_KEY, id); } catch (e) { /* this visit only */ } applySkin(); }
  function skinPicked() { try { return !!localStorage.getItem(SKIN_KEY); } catch (e) { return true; } }
  // The theme prompts: after 8 PM, a reader still on the default Day gets one bar offering Night (once a night, three
  // nights at most); by day, from the third open, one quiet tip that themes live in You. Either stops once they pick.
  var NUDGE_KEY = 'hb-theme-nudge-v1';
  function themeNudge() {
    if (!skinsOn() || skinPicked() || document.querySelector('.hb-thnudge')) return;
    var st = {}; try { st = JSON.parse(localStorage.getItem(NUDGE_KEY) || '{}') || {}; } catch (e) { return; }
    var now = new Date(), hr = now.getHours(), night = hr >= 20 || hr < 5;
    var day = new Date(now.getTime() - (hr < 5 ? 864e5 : 0)).toDateString();
    var save = function () { try { localStorage.setItem(NUDGE_KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } };
    if (st.opens !== day) { st.opens = day; st.n = (st.n || 0) + 1; save(); }
    // not straight after install or an update, and never over another screen (owner, 2026-12-27: "after app update, it
    // immediately asks me to change the theme … push theme change to later when user uses the app already for some time"):
    // from the reader's third day with the app, after a minute in it this visit, with nothing else open
    if ((st.n || 0) < 3) return;
    if (!themeNudge.waited) { themeNudge.waited = 1; var wt = 60000; try { if (/^(localhost|127\.)/.test(location.hostname) && localStorage.getItem('hb-test-nudge-wait')) wt = 0; } catch (e) { /* ignore */ } setTimeout(themeNudge, wt); return; }
    if (document.hidden || document.querySelector('.hb-onb, .sv, .md, .hb-you.open, .rd-sheet, [role=dialog]:not(.hb-thnudge)') || document.documentElement.classList.contains('hb-onb-open')) { setTimeout(themeNudge, 20000); return; }
    if (night && (st.nights || 0) < 3 && st.last !== day) {
      st.last = day; st.nights = (st.nights || 0) + 1; save();
      var bar = mk('div', 'hb-thnudge');
      bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'Switch to Night theme');
      bar.innerHTML = '<span class="hb-thn-ic" aria-hidden="true">\uD83C\uDF19</span><span class="hb-thn-t"><b>It\u2019s late. Switch to Night?</b><small>Easier on your eyes. Change it any time in You \u2192 Theme.</small></span>';
      var row = mk('span', 'hb-thn-row');
      var yes = mk('button', 'hb-thn-yes', 'Night'), auto = mk('button', 'hb-thn-auto', 'Every night'), no = mk('button', 'hb-thn-no', 'Keep Day');
      [yes, auto, no].forEach(function (b) { b.type = 'button'; row.appendChild(b); });
      bar.appendChild(row);
      var close = function () { bar.classList.add('out'); setTimeout(function () { bar.remove(); }, 260); };
      yes.addEventListener('click', function () { setSkin('midnight'); use('theme_nudge_night'); close(); toast('Night is on. You \u2192 Theme switches it back.'); });
      auto.addEventListener('click', function () { setSkin('auto'); use('theme_nudge_auto'); close(); toast('Night after 8 PM, Day in the morning.'); });
      no.addEventListener('click', function () { setSkin('dawn'); use('theme_nudge_day'); close(); toast('Staying on Day. You \u2192 Theme has Night any time.'); });
      document.body.appendChild(bar);
      use('theme_nudge_seen');
      return;
    }
    if (!night && st.n >= 3 && !st.tip) { st.tip = 1; save(); setTimeout(function () { toast('Tip: Night and Day-and-night themes are in You \u2192 Theme.'); }, 4000); }
  }
  window.HBSkin = { list: SKINS, unlocked: skinUnlocked, choice: skinChoice, set: setSkin, apply: applySkin };
  function isFeed() { return !!document.querySelector('section.lane'); }          // an edition page (today's or an archived one)
  var INFO_TITLES = { '/about.html': 'About', '/privacy.html': 'Privacy', '/contact.html': 'Contact us', '/week.html': 'This week', '/delete-account.html': 'Delete account' };
  function screenName() {
    var p = location.pathname;
    if (INFO_TITLES[p]) return INFO_TITLES[p];
    if (/^\/archive\/(index\.html)?$/.test(p)) return 'Archive';
    if (/^\/leaders\.html$/.test(p)) return 'Voices';
    return 'Feed';
  }
  // On pages that are not editions the tabs are plain links back to the right place.
  var TAB_HREF = { today: '/', audio: '/?audio=1', quiz: '/?quiz=1', leaders: '/leaders.html', home: '/' };
  function tabHref(name) { return name === 'today' && homeMode() ? '/?brief=1' : TAB_HREF[name]; }
  var lastTab = 'today';
  function tabGo(name) {
    try { sessionStorage.removeItem('hb-voices-from-home'); } catch (e) { /* ignore */ }   // a tab trip is not "from Home" any more
    var L = window.HBListen;
    if (name === 'home') {
      closeQuizPage();
      if (L && L.closeHub) L.closeHub();
      if (deckOpen()) window.HBCards.close({ keep: true });
      lastTab = 'home';
      openHome();
      setTimeout(syncTabs, 60);
      return;
    }
    // Home closes only once the next screen is up (in the same frame), so the list underneath never flashes between them
    if (name !== 'audio' && name !== 'today' && name !== 'quiz') closeHome();
    if (name === 'today' || name === 'quiz') lastTab = name;
    if (name === 'today') markRead();
    // Tapping the tab you are already on reopens/stays on it — it does not toggle closed (tried that after removing
    // the X close button; tapping Challenge twice closing back to the list read as a bug, not a feature). Today
    // remains the one way back to the list, same as any other tab bar.
    if (name === 'audio') { closeQuizPage(); if (L && L.openHub) L.openHub(); else toast('Audio is loading…'); return; }
    if (L && L.closeHub) L.closeHub();
    if (name === 'today') {
      if (deckOpen()) { window.HBCards.open({}); window.HBCards.goTo(0, true); closeQuizPage(); closeHome(); }   // the whole brief, also after one section
      else if (cardsOk() && getView() === 'cards') openCards({}, function () { closeQuizPage(); closeHome(); });   // back to the cards after a trip to the quiz
      else { closeQuizPage(); closeHome(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    }
    else if (name === 'quiz') {
      openQuizPage();
      closeHome();
      if (deckOpen()) window.HBCards.close({ keep: true });
    }
    setTimeout(syncTabs, 60);
  }
  // The logo (and the wordmark beside it) takes you Home, as in most apps (owner, 2026-12-26). Phones and the apps only;
  // on Home itself it scrolls back to the top. Voices inside the app frame asks the frame to switch tab.
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.ab-logo, .ab-brand');
    if (!t || e.target.closest('a[href], .rd-sheet-bg')) return;
    if (EMBED) { e.preventDefault(); parent.postMessage({ hbTab: 'home' }, location.origin); return; }
    if (!homeMode()) return;
    e.preventDefault();
    use('logo_home');
    if (youEl && !youEl.hidden) closeYou();
    if (homeHere()) tabGo('home');
    else leaveTo('/');
  });
  if (homeMode() || EMBED) document.documentElement.classList.add('hb-logo-home');

  // The dedicated quiz page: a real fixed overlay, built the same way the Audio hub is (same .hub-top/.hub-scroll
  // markup and classes, so it reads as the same kind of "screen" the reader already knows from Audio, not a filtered
  // view of the list with things hidden — an earlier version did exactly that (just toggling display:none on the
  // list's other sections) and it never stopped feeling like "the list page, scrolled", which was the whole
  // complaint. #quiz is moved into it (a real DOM reparent — quiz.js's own state, event listeners, everything, just
  // comes along) and moved back out to its original spot on close, marked by quizAnchor.
  var quizOv = null, quizScroll = null, quizAnchor = null, quizOvShown = false, quizPrevFocus = null;
  function buildQuizPage() {
    if (quizOv) return;
    var q = document.getElementById('quiz');
    if (!q) return;
    quizAnchor = document.createComment('quiz-anchor');
    q.parentNode.insertBefore(quizAnchor, q);
    quizOv = mk('section', 'hb-hub hb-quizpage');
    quizOv.hidden = true;
    quizOv.setAttribute('role', 'region');
    quizOv.setAttribute('aria-label', 'Challenge');
    var top = mk('header', 'hub-top');
    var logo = mk('img', 'ab-logo');
    logo.src = '/brand/logo-128.png?v=hourglass';
    logo.alt = '';
    logo.width = logo.height = 34;
    var brand = mk('div', 'ab-brand');
    var word = mk('div', 'wordmark');
    word.innerHTML = 'The Hour <span>Brief</span>';
    brand.appendChild(word);
    // Same header everywhere — Today, Audio, Challenge, Archive — rather than each screen showing its own
    // stripped-down version (this one used to just close itself; Audio's own close went the same way).
    var acts = mk('div', 'ab-actions');
    var sv = mk('button', 'ab-btn reader-saved');
    sv.type = 'button';
    sv.innerHTML = STAR_SVG + '<span class="rd-count"></span>';
    sv.addEventListener('click', function () { openSaved(sv); });
    var mn = mk('button', 'ab-btn ab-menu');
    mn.type = 'button';
    mn.setAttribute('aria-label', 'Menu: past editions, sections, text size, reminder, share');
    mn.innerHTML = menuIcon();
    mn.addEventListener('click', function () { menuOrYou(mn); });
    acts.appendChild(sv);
    acts.appendChild(mn);
    top.appendChild(logo);
    top.appendChild(brand);
    top.appendChild(acts);
    quizScroll = mk('div', 'hub-scroll');
    quizOv.appendChild(top);
    quizOv.appendChild(quizScroll);
    document.body.appendChild(quizOv);
    // Only now is the saved button actually in the document — calling this earlier, while top/acts was still a
    // detached subtree, left its just-built .rd-count permanently blank (querySelectorAll('.reader-saved') in
    // refreshSaved() searches the live document, which didn't contain it yet).
    refreshSaved();
  }
  function openQuizPage() {
    buildQuizPage();
    if (!quizOv || quizOvShown) return;
    quizPrevFocus = document.activeElement;
    quizScroll.appendChild(document.getElementById('quiz'));
    quizOv.hidden = false;
    quizOv.classList.add('hb-fade-in');
    requestAnimationFrame(function () { requestAnimationFrame(function () { quizOv.classList.remove('hb-fade-in'); }); });
    quizOvShown = true;
    document.documentElement.classList.add('hb-quiz-page');
    quizScroll.scrollTop = 0;
    document.dispatchEvent(new CustomEvent('hb:hub'));
  }
  function closeQuizPage() {
    if (!quizOv || !quizOvShown) return;
    if (quizAnchor && quizAnchor.parentNode) quizAnchor.parentNode.insertBefore(document.getElementById('quiz'), quizAnchor);
    quizOv.hidden = true;
    quizOvShown = false;
    document.documentElement.classList.remove('hb-quiz-page');
    document.dispatchEvent(new CustomEvent('hb:hub'));
    if (quizPrevFocus && quizPrevFocus.focus && document.contains(quizPrevFocus)) { try { quizPrevFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    quizPrevFocus = null;
  }
  window.HBQuizPage = { close: closeQuizPage, isOpen: function () { return quizOvShown; } };
  // Never the old list on a phone or in the app (owner, 2026-12-01: "once, I saw the list view"): whenever a screen closes
  // and nothing is left over the list (no Home, cards, Challenge, Audio), go to Home. Checked a moment later, so a screen
  // that opens right after another closes (Challenge -> a story's card) is not interrupted.
  var listGuardT = 0;
  function listGuard() {
    clearTimeout(listGuardT);
    listGuardT = setTimeout(function () {
      if (!homeMode() || !isFeed() || pastEdition()) return;
      var L = window.HBListen, hub = !!(L && L.hubOpen && L.hubOpen());
      if (deckOpen() || homeOpen() || quizOvShown || hub || document.documentElement.classList.contains('hb-boot')) return;
      openHome();
      setTimeout(syncTabs, 60);
    }, 450);
  }
  document.addEventListener('hb:hub', listGuard);
  document.addEventListener('hb:deck', listGuard);
  // A story asked for from elsewhere on the page (the quiz's "Read the story"): in Cards, the deck opens on that story's
  // card (it used to land on the first card: closing Challenge put the deck back at the start); in List, the caller scrolls.
  // The deck opens first and whatever was on top (Home, Challenge) closes in the same task, once it is up: closing first
  // showed the list for a moment (owner, 2026-11-25, on Android).
  window.HBOpenStory = function (id, opts) {
    if (!(cardsOk() && (deckOpen() || getView() === 'cards'))) { closeQuizPage(); closeHome(); return false; }
    openCards({ id: id, fromHome: !!(opts && opts.fromHome) }, function () { closeQuizPage(); closeHome(); syncTabs(); });
    return true;
  };
  // An Explore tile on Home: that section alone in Cards (cards.js laneOnly), over Home until it is up.
  function openLane(id) {
    if (!cardsOk()) return false;
    openCards({ lane: id }, function () { closeQuizPage(); closeHome(); syncTabs(); });
    return true;
  }
  // listen.js builds the same header row (see buildHub() there) — it is a separate file/closure, so the actions it
  // needs are handed across here rather than duplicated.
  window.HBChrome = { homeMode: function () { return homeMode(); }, openLane: openLane, warmCards: function () { if (cardsOk()) withCards(function () { /* ready for the first tap */ }, function () { /* tried */ }); }, textSize: openTextSize, saved: openSaved, menu: menuOrYou, refreshSaved: refreshSaved, back: backTarget, you: openYou, closeYou: closeYou, tab: function (n) { tabGo(n); }, leave: function (u) { leaveTo(u); }, openCards: function (o) { openCards(o); }, use: function (f) { use(f); }, sheet: function (t, b, r) { openSheet(t, b, r); }, cardsOk: function () { return cardsOk(); }, view: function () { return getView(); }, laneName: function (el) { return laneName(el); }, icons: { aa: ICON.aa, star: STAR_SVG, sliders: SLIDERS_SVG, back: ICON.back, you: YOU_SVG, flame: FLAME_SVG } };
  // The List | Cards switch: a floating pill, appended straight to body (see below) — centred just above the tab
  // bar in List, top-right of the deck in Cards. An earlier version nested it inside .tab-bar itself instead,
  // specifically to remove a recurring real-device bug (list content bleeding through a seam between two
  // independently-positioned fixed elements that had to agree on a pixel-perfect height). Floating is safe from
  // that same bug because it anchors to --hb-tab-h, which watchTabBarH() below keeps continuously correct via a
  // ResizeObserver, not a one-off measurement — so it can't drift stale the way the old --hb-switch-h did.
  function tabBar() {
    var bar = document.querySelector('.tab-bar:not([data-early])');
    if (!bar) {
      bar = mk('nav', 'tab-bar');
      bar.setAttribute('aria-label', 'App sections');
      var feed = isFeed();
      var sw = mk('div', 'tab-switch');
      sw.hidden = true;                      // cardsOk() decides, in syncTabs() below
      sw.setAttribute('role', 'group');
      sw.setAttribute('aria-label', 'Reading view');
      var list = mk('button', '', 'List'), cardsBtn = mk('button', '', 'Cards');
      list.type = cardsBtn.type = 'button';
      list.addEventListener('click', function () { if (deckOpen()) window.HBCards.close(); });
      cardsBtn.addEventListener('click', function () { openCards(); });
      sw.appendChild(list);
      sw.appendChild(cardsBtn);
      // A floating pill, not a row inside the bar: above the tab bar in List, top-right of the deck in Cards (see
      // html.hb-deck-open .tab-switch in app.css). Appended to body, not .tab-bar, so it is never affected by the
      // desktop/iPad tab bar's own centring transform.
      document.body.appendChild(sw);
      var row = mk('div', 'tab-row');
      (homeMode() ? HOME_TABS : TABS).forEach(function (t) {
        var link = t[0] === 'leaders' || !feed || pastEdition();     // a past edition's Today/Audio/Challenge are today's
        var el = link ? mk('a', 'tab') : mk('button', 'tab');
        el.setAttribute('data-tab', t[0]);
        el.innerHTML = '<span class="tab-ic">' + ICON[t[0]] + '</span><span class="tab-lb">' + t[1] + '</span>';
        if (link) { el.href = tabHref(t[0]); el.addEventListener('click', showLeaving); }
        else { el.type = 'button'; el.addEventListener('click', function () { tabGo(t[0]); }); }
        row.appendChild(el);
      });
      bar.appendChild(row);
      document.body.appendChild(bar);
      var early = document.querySelector('.tab-bar[data-early]');   // the head's first-frame copy (index.html, leaders.html)
      if (early) early.remove();
      window.addEventListener('scroll', syncSoon, { passive: true });
      document.addEventListener('hb:hub', syncTabs);
      document.addEventListener('hb:deck', syncTabs);
      watchTabBarH(bar);
    }
    bar.hidden = !reader();
    syncTabs();
  }
  // A tab that is a real page load (Voices, or Today/Audio/Challenge from Voices): cover the screen at once with the
  // hourglass loader (html.hb-leaving in app.css), and tell the next page to carry it on (hb-loader-at), so the change
  // reads as one deliberate moment instead of a freeze, a blank and a pop (owner, 2026-11-18). The arriving page starts
  // its loader at the same point of the turn (its --hb-spin-delay counts from the tap) and keeps it up until its screen
  // is really ready (bootDone), so it never blinks: loader, then the page (owner, 2026-11-19).
  // The page only leaves once the cover is fully in (LEAVE_MS): the website waits here, the apps in capacitor-bridge go().
  var leavingT = 0, LEAVE_MS = 140;
  function showLeaving(e) {
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0)) return;   // opening in a new tab
    var h = document.documentElement, tab = e && e.currentTarget;
    if (tab && tab.parentNode) Array.prototype.forEach.call(tab.parentNode.querySelectorAll('.tab'), function (t) { if (t === tab) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    if (!h.classList.contains('hb-leaving')) {
      h.style.setProperty('--hb-spin-delay', '0ms');
      h.classList.add('hb-leaving');
      try { sessionStorage.setItem('hb-loader-at', String(Date.now())); } catch (err) { /* the next page just fades in */ }
    }
    if (e && !NATIVE && tab && tab.href && !e.defaultPrevented) {
      e.preventDefault();
      setTimeout(function () { location.href = tab.href; }, LEAVE_MS);
    }
    clearTimeout(leavingT);
    leavingT = setTimeout(function () { h.classList.remove('hb-leaving'); }, 10000);   // never stuck if the trip fails
  }
  function leaveTo(href) {                            // the same, for a page change that isn't a tab (Menu, back arrow)
    showLeaving(null);
    setTimeout(function () { location.href = href; }, LEAVE_MS);
  }
  window.addEventListener('pageshow', function (e) { if (e.persisted) document.documentElement.classList.remove('hb-leaving'); });
  // The pages also cross-fade on their own (@view-transition in app.css). With the loader up on both sides that blended
  // a frozen picture of the old hourglass with the turning new one, a ghosted double logo: skip it for these trips.
  window.addEventListener('pageswap', function (e) {
    if (!e.viewTransition || !document.documentElement.classList.contains('hb-leaving')) return;
    try { e.viewTransition.skipTransition(); } catch (err) { /* already finished */ }
  });
  // --hb-tab-h, kept exactly in sync with .tab-bar's own real rendered height, continuously, for as long as the
  // page lives — not measured once and hoped to stay right. Fires immediately on observe() with the current size,
  // then again on every future change (the tab row's label wrapping, a safe-area change, a late web font).
  // Phones: the floating tab bar shrinks to icons while the reader scrolls down, and comes back once scrolling stops
  // (owner, 2026-11-22). Any scroller counts: the list (the window), Audio and Challenge (.hub-scroll), a card's own
  // scroll; sideways swipes through the deck don't (only vertical movement is read).
  var tabsMoving = false;
  // Android (owner, 2026-11-25: "the app is hanging a bit"): the live backdrop blurs are off there (app.css html.hb-android,
  // near-solid glass instead), which was the cost of the shrinking bar too; it shrinks again as on iPhone (owner, 2026-11-26).
  var ANDROID = /Android/i.test(navigator.userAgent) || !!(window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform() === 'android');
  if (ANDROID) document.documentElement.classList.add('hb-android');
  function tabsMini(remeasure) {
    if (tabsMini.on || !window.matchMedia || !window.matchMedia('(max-width: 640px)').matches) return;
    tabsMini.on = true;
    var root = document.documentElement, last = new WeakMap(), idle = 0, settle = 0;
    function mini(on) {
      if (root.classList.contains('hb-tabs-mini') === on) return;
      tabsMoving = true;
      clearTimeout(settle);
      root.classList.toggle('hb-tabs-mini', on);
      if (!on) settle = setTimeout(function () { tabsMoving = false; remeasure(); }, 360);
    }
    document.addEventListener('scroll', function (e) {
      var t = e.target, win = t === document || t === document.documentElement;
      var y = win ? window.scrollY : t.scrollTop, prev = last.get(t);
      last.set(t, y);
      if (prev === undefined || y === prev) return;
      if (y - prev > 3 && y > 40) mini(true);
      else if (y - prev < -6) mini(false);
      clearTimeout(idle);
      idle = setTimeout(function () { mini(false); }, 420);
    }, { capture: true, passive: true });
  }
  function watchTabBarH(bar) {
    // The distance from the bar's own top edge to the bottom of the viewport, not just the bar's own height — on
    // the desktop layout .tab-bar floats with its own bottom:16px gap below it, which also needs reserving; on
    // phones it's flush (bottom:0), so this is simply the bar's height there, same result either way.
    // Not while the phone's floating bar is shrunk for scrolling, or easing back: --hb-tab-h keeps its full-size value
    // so nothing anchored to it moves (tabsMini below).
    var set = function () {
      if (tabsMoving) return;
      // a hidden bar (Voices inside the app hides its own; the app's bar stays on top) measures as the whole screen and
      // left ~a screen of empty space under Voices (owner's Nova, 2026-12-05): then the real bar's height, 0 here
      var r = bar.getBoundingClientRect();
      if (EMBED || !r.height) { document.documentElement.style.setProperty('--hb-tab-h', '0px'); return; }
      var h = window.innerHeight - r.top; if (h > 0) document.documentElement.style.setProperty('--hb-tab-h', Math.ceil(h) + 'px');
    };
    tabsMini(set);
    // The phone bar floats (2026-11-22): when iOS reports the home-indicator space a moment after launch, the bar MOVES up
    // rather than growing, which the ResizeObserver below never sees, and --hb-tab-h stayed 18px short (the List | Cards
    // switch then sat over the bar; found in the Simulator). A marker the height of that space tells us when it changes.
    var safe = document.createElement('div');
    safe.setAttribute('aria-hidden', 'true');
    safe.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none';
    document.body.appendChild(safe);
    if (window.ResizeObserver) { try { new ResizeObserver(function () { set(); setTimeout(set, 400); }).observe(safe); } catch (e) { /* the timers below still run */ } }
    bar.addEventListener('transitionend', function (e) { if (e.target === bar) set(); });
    // border-box, not the default content-box: the bar's bottom padding is the phone's safe area, which iOS can report
    // a moment after launch. That grew the bar by ~34px without changing its content box, so nothing re-measured and
    // the cards' pager sat behind the tab bar on a cold start (owner, 2026-11-18).
    if (window.ResizeObserver) { try { new ResizeObserver(set).observe(bar, { box: 'border-box' }); } catch (e) { new ResizeObserver(set).observe(bar); } }
    set();
    window.addEventListener('resize', set);   // viewport height can change (a mobile URL bar collapsing) without the bar's own size changing
    window.addEventListener('load', set);
    window.addEventListener('pageshow', set);
    window.addEventListener('orientationchange', function () { setTimeout(set, 300); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', set);
    [300, 1000, 2500].forEach(function (ms) { setTimeout(set, ms); });   // belt and braces for a late safe-area inset
  }
  // Typing on a phone (owner, 2026-11-21): with the keyboard up, iOS parks the focused field just above the keyboard,
  // which is exactly where the fixed tab bar sits, so the field (and its button) were hidden behind it. While a text field
  // has focus the tab bar and the List | Cards switch step aside (visibility, so --hb-tab-h keeps its measurement), and
  // the field is brought to the middle of what is left of the screen once the keyboard is up.
  (function typingMode() {
    if (!window.matchMedia || !window.matchMedia('(pointer: coarse)').matches) return;
    var root = document.documentElement, t = null;
    function isField(el) {
      if (!el || !el.tagName) return false;
      if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
      return el.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|file|color|image|hidden)$/i.test(el.type || 'text');
    }
    document.addEventListener('focusin', function (e) {
      if (!isField(e.target)) return;
      clearTimeout(t);
      root.classList.add('hb-typing');
      var el = e.target;
      setTimeout(function () { if (document.activeElement === el) { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { el.scrollIntoView(); } } }, 380);
    });
    document.addEventListener('focusout', function () {
      clearTimeout(t);
      t = setTimeout(function () { if (!isField(document.activeElement)) root.classList.remove('hb-typing'); }, 200);   // moving between fields keeps it
    });
  })();
  function syncTabs() {
    youButtons();
    var bar = document.querySelector('.tab-bar');
    if (!bar || bar.hidden) return;
    if (!isFeed()) {                                           // About, Privacy, Contact, the archive list (no tab lit)
      var here = screenName();
      bar.querySelectorAll('.tab').forEach(function (t) {
        if (t.getAttribute('data-tab') === 'leaders' && here === 'Voices') t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
        if (t.getAttribute('data-tab') === 'quiz') t.hidden = false;
      });
      return;
    }
    var q = document.getElementById('quiz'), qOk = !!(q && !q.hidden && !q.hasAttribute('data-pref-off'));
    var L = window.HBListen, hub = !!(L && L.hubOpen && L.hubOpen());
    var quizPage = !!(window.HBQuizPage && window.HBQuizPage.isOpen && window.HBQuizPage.isOpen());
    var r = qOk && !quizPage ? q.getBoundingClientRect() : null;    // scrolled to the inline quiz chip's target in the normal list, not the dedicated page
    var home = homeOpen();
    // With Home the player is a sheet over the screen you were on (that tab stays lit); without, Audio is its own tab
    var cur = bootScreen() || (hub && !homeMode() ? 'audio' : quizPage ? 'quiz' : home ? 'home' : deckOpen() ? 'today' : (r && r.top < window.innerHeight * 0.5 && r.bottom > headH + 90) ? 'quiz' : 'today');
    var past = pastEdition();                                  // a past edition is a page of Past editions: no tab is lit
    bar.querySelectorAll('.tab').forEach(function (t) {
      var n = t.getAttribute('data-tab');
      if (n === cur && !past) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
      if (n === 'quiz') t.hidden = !qOk && !past;
    });
    var sw = document.querySelector('.tab-switch');   // floating now, no longer a child of .tab-bar — see tabBar()
    if (sw) {
      sw.hidden = !cardsOk() || cur !== 'today';   // not a reading-mode decision while on Audio or Challenge
      if (!sw.hidden) {
        var on = deckOpen(), btns = sw.querySelectorAll('button');
        btns[0].setAttribute('aria-pressed', String(!on));
        btns[1].setAttribute('aria-pressed', String(on));
      }
    }
  }
  // Section chips: an "All" chip, and the one for the section in view is filled (replaces the page's own three-section spy)
  function syncChips() {
    var nav = document.querySelector('.nav');
    if (!nav || !reader()) return;
    var cur = 'all';
    document.querySelectorAll('section.lane[id]').forEach(function (l) {
      if (l.style.display !== 'none' && !l.hidden && l.getBoundingClientRect().top <= headH + 110) cur = l.id;
    });
    var on = null;
    nav.querySelectorAll('a').forEach(function (a) {
      var h = a.getAttribute('href') || '';
      var is = h.charAt(0) === '#' && h.slice(1) === cur;
      a.classList.toggle('is-current', is);
      if (is) on = a;
    });
    if (on && on !== nav._cur) {                     // keep the current chip in view in the scrolling row
      nav._cur = on;
      var l = on.offsetLeft - 16, r = on.offsetLeft + on.offsetWidth - nav.clientWidth + 16;
      if (l < nav.scrollLeft) nav.scrollTo({ left: Math.max(0, l), behavior: 'smooth' });
      else if (r > nav.scrollLeft) nav.scrollTo({ left: r, behavior: 'smooth' });
    }
  }
  var syncQueued = false;
  function syncSoon() {
    if (syncQueued) return;
    syncQueued = true;
    requestAnimationFrame(function () { syncQueued = false; syncChips(); syncTabs(); });
  }
  function navChips() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    var all = nav.querySelector('.nav-all');
    if (!all) {
      all = mk('a', 'nav-all', 'All');
      all.href = '#all';
      all.addEventListener('click', function (e) {
        e.preventDefault();
        var first = document.querySelector('section.lane[id]:not([data-pref-off])');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(syncSoon, 80);
      });
      nav.insertBefore(all, nav.firstChild);
    }
    all.hidden = !reader();
    window.addEventListener('scroll', syncSoon, { passive: true });
    syncChips();
  }

  // "6 stories" at the right of each section badge
  function laneCounts() {
    document.querySelectorAll('section.lane').forEach(function (lane) {
      var head = lane.querySelector('.lane-head'), n = lane.querySelectorAll('.item[data-story-id]').length;
      if (!head || !n) return;
      var c = head.querySelector('.lane-count');
      if (!c) { c = mk('span', 'lane-count', n + (n === 1 ? ' story' : ' stories')); head.appendChild(c); }
      c.hidden = !reader();
    });
  }

  // ---- Open a shared story link: expand it, scroll to it, flash it ----
  function openFromHash() {
    var id = decodeURIComponent((location.hash || '').slice(1));
    if (!id || !reader()) return;
    var it = document.getElementById(id);
    if (!it || !it.classList.contains('item')) return;
    var lane = it.closest('section.lane');      // someone sent this story: show it even if its section is switched off here
    if (lane && lane.hasAttribute('data-pref-off')) { lane.style.display = ''; lane.removeAttribute('data-pref-off'); }
    it.scrollIntoView({ block: 'start' });
    it.classList.add('deeplinked');
  }

  function apply() {
    if (reader() && !mq.matches) ensureReaderCss();
    applyTextSize();
    applyPrefs();
    collapsibleStories();
    storyArt();
    weeklyCard();
    laneToggles();
    laneDigests();
    readTimes();
    aboutToggle();
    storyButtons();
    siteLinks();
    appFooter();
    readerTools();
    pauseCard();
    appBar();
    revealPage();
    navChips();
    laneCounts();
    tabBar();
    progressUi();
    measureClamps();
  }

  // ---- Contact / About / Privacy: one row at the top of the footer (above the pills only if a page has no footer) ----
  // In the apps (owner, 2026-11-22) the page footers go: the tab bar and the Menu already do their navigating (Past editions,
  // Today, Contact / About / Privacy), and RSS and "Get the app" mean nothing inside the app. app.css hides footer.colophon
  // and the Contact row under html.hb-native. An edition keeps one quiet line: it is financial news, so the disclaimer stays.
  // The website keeps its full footer (search, trust, and the cross-sell to the app).
  function appFooter() {
    if (!NATIVE || !isFeed() || document.querySelector('.hb-app-foot')) return;
    var foot = document.querySelector('footer.colophon');
    if (!foot) return;
    var p = mk('p', 'hb-app-foot');
    p.appendChild(document.createTextNode('Not investment advice · Every story links to its source · '));
    [['How this is made', '/about.html'], ['Corrections', '/corrections.html']].forEach(function (l, i) {
      if (i) p.appendChild(document.createTextNode(' · '));
      var a = mk('a', '', l[0]);
      a.href = l[1];
      p.appendChild(a);
    });
    foot.parentNode.insertBefore(p, foot);
  }

  function siteLinks() {
    var nav = document.querySelector('.nav');
    var footer = document.querySelector('footer.colophon');
    if (!nav && !footer) return;
    var row = document.querySelector('.site-links');
    if (!row) {
      row = mk('div', 'site-links');
      [['Contact us', '/contact.html'], ['About', '/about.html'], ['Privacy', '/privacy.html']].forEach(function (l, i) {
        if (i) row.appendChild(document.createTextNode(' · '));
        var a = mk('a', i ? '' : 'site-contact', l[0]);
        a.href = l[1];
        row.appendChild(a);
      });
      if (footer) { footer.insertBefore(row, footer.firstChild); row.classList.add('in-footer'); }
      else nav.insertAdjacentElement('beforebegin', row);
    }
    row.hidden = !reader();
  }

  // ---- Listen mode: the player lives in listen.js, fetched only where speech is available ----
  var listenLoaded = false;
  function loadListen() {
    if (listenLoaded || !reader()) return;     // listen.js decides what can play: a recording, or the device voice
    listenLoaded = true;
    var s = document.createElement('script');
    s.src = '/listen.js';
    s.defer = true;
    document.head.appendChild(s);
  }

  function openAudioFromUrl() {                       // /?audio=1 from another page's Audio tab
    if (!reader() || !/[?&]audio=1(&|$)/.test(location.search)) return false;
    var tries = 0;
    (function wait() {
      if (window.HBListen && window.HBListen.openHub) { window.HBListen.openHub(); bootDone(); return; }
      if (++tries < 40) setTimeout(wait, 100);
      else bootDone();
    })();
    return true;
  }
  // index.html's head hides the page (html.hb-boot) when it is arriving on Cards, Audio or Challenge; this shows it once
  // that screen is up, so the reader sees one change of screen instead of the list, then cards, then the screen asked for.
  // It waits for the screen to settle first (whenSettled): lifting the loader the moment the screen's markup existed
  // showed it half-drawn, then the fonts and pictures popping in, which read as a flicker (owner, 2026-11-19).
  // Voices (leaders.html) calls it too, once its roundups are drawn (window.HBReveal).
  var revealing = false, bootWait = 0;
  // Voices opens from a saved copy of its articles (leaders.html, localStorage hb-voices-v1). A reader who has never opened
  // it would wait for the network on the first tap; so, a few seconds after any other screen settles, fetch that copy
  // quietly (once a session, only if there is none yet or it is over 6 hours old), and warm the page itself.
  (function warmVoices() {
    if (/\/leaders\.html$/.test(location.pathname)) return;
    var run = function () {
      try {
        if (sessionStorage.getItem('hb-voices-warm')) return;
        sessionStorage.setItem('hb-voices-warm', '1');
        var have = localStorage.getItem('hb-voices-v1'), at = +localStorage.getItem('hb-voices-warm-at') || 0;
        if (have && Date.now() - at < 6 * 3600 * 1000) return;
        fetch('/leaders-data.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
          if (!d || !d.briefs || !d.briefs.length) return;
          var old = null; try { old = JSON.parse(have || 'null'); } catch (e) { old = null; }
          localStorage.setItem('hb-voices-v1', JSON.stringify({ briefs: d.briefs, stats: (old && old.stats) || {} }));
          localStorage.setItem('hb-voices-warm-at', String(Date.now()));
        }).catch(function () { /* the page just loads it itself */ });
        var l = document.createElement('link'); l.rel = 'prefetch'; l.href = '/leaders.html'; document.head.appendChild(l);
      } catch (e) { /* storage blocked: nothing to warm */ }
    };
    var later = function () { setTimeout(function () { (window.requestIdleCallback || function (f) { f(); })(run); }, 3500); };
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
  })();

  function bootDone() {
    var h = document.documentElement;
    if (!h.classList.contains('hb-boot') || h.classList.contains('hb-reveal') || revealing) return;
    // In the apps the page under a late Home is the old list: the loader stays until Home is up, at most 8 s (index.html's
    // head keeps the same limit; owner, 2027-01-01: "it temporarily loaded an old view")
    if (NATIVE && homeTarget() && !window.HB_HOME_FAILED && !h.classList.contains('hb-home-open') && performance.now() < 8000) { clearTimeout(bootWait); bootWait = setTimeout(bootDone, 150); return; }
    revealing = true;
    whenSettled(function () {
      // the Christmas loader (html.hb-xmas) dissolves a little slower; if it never faded in (a quick start), it just goes
      var xm = h.classList.contains('hb-xmas');
      if (xm && !h.classList.contains('hb-from-loader') && window.performance && performance.now() < 600) h.classList.add('hb-xskip');   // it fades in from 0.25 s: gone this soon, it never showed
      h.classList.add('hb-reveal');                     // page shows; the loader completes and fades off it (app.css)
      setTimeout(function () { h.classList.remove('hb-boot', 'hb-reveal', 'hb-from-loader', 'hb-xskip'); syncTabs(); if (XMAS) h.classList.add('hb-xmas'); }, xm ? 440 : 280);
      syncTabs();
    });
  }
  window.HBReveal = bootDone;
  // Ready = the web fonts are in and the pictures on screen are decoded (each wait capped), and after a tab trip the
  // loader has been up long enough to turn once (LOADER_MIN from the tap), so a quick trip doesn't flash it.
  var LOADER_MIN = 650, SETTLE_MAX = 2000, IMAGE_MAX = 350;
  function whenSettled(done) {
    var at = +document.documentElement.getAttribute('data-hb-loader-at') || 0, fired = false;
    function finish() {
      if (fired) return;
      fired = true;
      setTimeout(done, at ? Math.max(0, LOADER_MIN - (Date.now() - at)) : 0);
    }
    // Pictures get at most IMAGE_MAX: past that the page shows and each late picture fades in when it lands (img.hb-img-wait
    // in app.css), as a native app does, instead of holding the whole screen behind the loader (owner, 2026-11-21).
    var waits = [], pics = [];
    if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
    Array.prototype.forEach.call(document.images, function (im) {
      if (im.complete || im.loading === 'lazy') return;
      var r = im.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return;
      pics.push(new Promise(function (res) {
        var land = function () { im.classList.remove('hb-img-wait'); res(); };
        im.addEventListener('load', land); im.addEventListener('error', land);
        setTimeout(function () { if (!im.complete) im.classList.add('hb-img-wait'); res(); }, IMAGE_MAX);
      }));
    });
    Promise.all(waits.concat(pics)).then(finish, finish);
    setTimeout(finish, SETTLE_MAX);
  }
  function bootScreen() {                             // the tab to light while hidden, so the bar doesn't flick across
    var cl = document.documentElement.classList;
    if (!cl.contains('hb-boot') || cl.contains('hb-reveal')) return '';
    return homeTarget() ? 'home' : /[?&]audio=1(&|$)/.test(location.search) && !homeMode() ? 'audio' : /[?&]quiz=1(&|$)/.test(location.search) ? 'quiz' : '';
  }
  // /?quiz=1 from another page's Challenge tab (Archive, About, Privacy, Contact — all non-feed pages, where the tab
  // is a plain link instead of tabGo()). Used to be a plain #quiz anchor, which the browser's own hash-scroll just
  // landed on the inline quiz section in the list — not the dedicated Challenge page tapping the tab everywhere else
  // opens, so arriving this way looked like a completely different, broken screen. #quiz itself still means exactly
  // that elsewhere (shared story links, the quiz chip, archive edition links) — only this one tab link changed.
  function openQuizFromUrl() {
    if (!reader() || !/[?&]quiz=1(&|$)/.test(location.search)) return false;
    openQuizPage();
    bootDone();
    return true;
  }
  // Keep the address in step with the Audio and Challenge screens (both overlays on the feed), so a refresh, or a link
  // copied from the address bar, reopens the same screen instead of dropping back to Today. replaceState, so no extra
  // history entries. Started only after an incoming ?audio=1 / ?quiz=1 has been handled (see start()).
  function syncScreenUrl() {
    if (!reader() || !window.history || !history.replaceState) return;
    var cls = document.documentElement.classList;
    // With Home, the edition itself is the Brief tab: ?brief=1, so a refresh (or the app coming back) stays on it.
    var want = cls.contains('hb-hub-open') ? 'audio' : cls.contains('hb-quiz-page') ? 'quiz' : cls.contains('hb-home-open') ? '' : homeHere() ? 'brief' : '';
    var params = new URLSearchParams(location.search);
    var had = params.get('audio') === '1' ? 'audio' : params.get('quiz') === '1' ? 'quiz' : params.get('brief') === '1' ? 'brief' : '';
    if (want === had) return;
    params.delete('audio'); params.delete('quiz'); params.delete('brief');
    if (want) params.set(want, '1');
    var qs = params.toString();
    try { history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } catch (e) { /* ignore */ }
  }
  // Accounts and the first-run welcome (account.js): in the apps and on phones
  function loadAccount() {
    if (window.HBAccount || window.HB_NO_ACCOUNT || !(NATIVE || mq.matches)) return;
    var sc = document.createElement('script');
    sc.src = '/account.js';
    sc.async = true;
    sc.onload = function () { if (youEl && !youEl.hidden) drawYou(); if (window.HBHome) window.HBHome.redraw(); };
    document.head.appendChild(sc);
  }
  function start() {
    loadAccount();
    applySkin();
    setTimeout(themeNudge, 2500);                     // after the first screen has settled
    setInterval(applySkin, 60000);                    // dusk and dawn arrive while the app is open
    document.addEventListener('visibilitychange', function () { if (!document.hidden) applySkin(); });
    document.addEventListener('hb:quiz', applySkin);  // a streak badge may have just unlocked a theme
    if ((cardsOk() && getView() === 'cards' && deckTarget()) || homeTarget()) pendingOn();
    setTimeout(bootDone, 2500);                       // never leave the page hidden for long, whatever goes wrong below
    apply(); openFromHash(); loadListen();
    restoreView(function () {
      maybeSuggest();
      maybeSuggestInstall();
      // Cards is the default view, so the very first call above almost always finds the deck open and defers (see
      // tipCard()) — give it another look the moment the reader actually reaches List, in the same visit, rather
      // than only on a later day that happens to start there.
      document.addEventListener('hb:deck', function () { if (!deckOpen()) { maybeSuggest(); maybeSuggestInstall(); } });
      var audio = openAudioFromUrl(), quiz = openQuizFromUrl();
      if (!audio && !quiz) bootDone();                // Today: the cards (or the list) are already up
      if (window.MutationObserver) new MutationObserver(syncScreenUrl).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
  window.addEventListener('load', queueMeasure);
  window.addEventListener('resize', queueMeasure);
  mq.addEventListener('change', function () { apply(); loadListen(); });
})();

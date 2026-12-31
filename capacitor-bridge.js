/*
 * Native-app glue for The Hour Brief.
 *
 * The iOS / Android apps (see /mobile) are thin Capacitor shells that load this
 * same site inside a native WebView. This script adds the native touches:
 * in-app navigation, system-browser links, share sheet, haptics, pull-to-
 * refresh, a "new edition" prompt, an offline notice, an optional daily
 * reminder (local notification), and (gated) push.
 *
 * It is a no-op in a normal browser: everything is gated on window.Capacitor.
 */
(function () {
  var Cap = window.Capacitor;
  if (!Cap || typeof Cap.isNativePlatform !== 'function' || !Cap.isNativePlatform()) return;

  var P = Cap.Plugins || {};
  var SITE_HOST = location.host;

  // Dismiss the native splash as soon as the page has painted. The plugin also
  // auto-hides after launchShowDuration (2s) as a safety net if this never runs.
  if (P.SplashScreen) {
    try { P.SplashScreen.hide(); } catch (e) {}
  }

  // ---- App-level engagement ping (2026-10-29) ----
  // A persistent anonymous ID, independent of push (most readers never grant notification
  // permission, so push:tokens alone massively undercounts real usage). Sent to /api/track on
  // every native launch so device:lastseen/firstseen and active:<date> in Redis can answer
  // DAU/WAU/MAU and retention — none of that existed before today, only push-registered devices did.
  var platform = '';
  try { platform = Cap.getPlatform(); } catch (e) {}
  var deviceId;
  try {
    deviceId = localStorage.getItem('hb-device-id-v1');
    if (!deviceId) {
      deviceId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('d' + Date.now() + Math.random().toString(36).slice(2));
      localStorage.setItem('hb-device-id-v1', deviceId);
    }
  } catch (e) {}
  if (deviceId && platform) {
    // with the app's version (2026-12-06), so "update the app" pushes go only to phones on an older one
    var ping = function (info) {
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: deviceId, platform: platform, version: (info && info.version) || '', build: (info && info.build) || '' })
      }).catch(function () {});
    };
    var Pl = (Cap && Cap.Plugins) || {};
    if (Pl.App && Pl.App.getInfo) Pl.App.getInfo().then(ping, function () { ping(null); }); else ping(null);
  }

  // ---- One-time fresh start on the 1.1.2 app-store release ----
  // Clears saved stories and quiz/streak progress once per device, the first time it reports
  // running 1.1.2, so upgraders get a clean slate on the new app rather than old local state.
  // Reloads once afterward so mobile.js/quiz.js (which load after this script) start from empty.
  (function freshStartOnRelease() {
    var RESET_VERSION = '1.1.2', DONE_KEY = 'hb-fresh-' + RESET_VERSION;
    if (!P.App || !P.App.getInfo || localStorage.getItem(DONE_KEY)) return;
    P.App.getInfo().then(function (info) {
      if (!info || info.version !== RESET_VERSION) return;
      try {
        localStorage.removeItem('hb-saved-v1');
        localStorage.removeItem('hb-quiz-v1');
        localStorage.setItem(DONE_KEY, '1');
      } catch (e) { return; }
      location.reload();
    }).catch(function () {});
  })();

  // ---- No zooming in the apps (owner, 2026-11-26): a double tap on the header zoomed the page. WKWebView and Android's
  // WebView honour user-scalable=no (Safari ignores it, which is fine: the website keeps pinch zoom). ----
  (function noZoom() {
    var m = document.querySelector('meta[name=viewport]');
    if (!m) { m = document.createElement('meta'); m.name = 'viewport'; document.head.appendChild(m); }
    m.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
  })();

  // ---- Shared injected stylesheet for the bits this script builds ----
  (function injectStyle() {
    var css =
      '.masthead-band{padding-top:calc(10px + env(safe-area-inset-top,0px)) !important;}' +   /* = .hub-top's */
      'body{padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px);}' +
      // Store UGC policies (Play, App Store 1.2) require in-app reporting/blocking for comments; the app omits them.
      '.comments-section{display:none !important;}' +
      '#cap-ptr{position:fixed;left:0;right:0;top:0;z-index:9998;display:flex;justify-content:center;' +
        'pointer-events:none;opacity:0;transform:translateY(-44px);transition:opacity .15s ease;' +
        'padding-top:calc(env(safe-area-inset-top,0px) + 8px);}' +
      '#cap-ptr .cap-ptr-spin{width:22px;height:22px;border-radius:50%;' +
        'border:2px solid rgba(128,128,128,.35);border-top-color:var(--brand,#5b3e96);}' +
      '#cap-ptr.spinning .cap-ptr-spin{animation:cap-ptr-rot .7s linear infinite;}' +
      '@keyframes cap-ptr-rot{to{transform:rotate(360deg)}}' +
      '@media (prefers-reduced-motion:reduce){#cap-ptr.spinning .cap-ptr-spin{animation:none}}' +
      '#cap-newedition{position:fixed;left:0;right:0;top:0;z-index:9997;display:flex;align-items:stretch;' +
        'background:var(--brand,#5b3e96);color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.25);' +
        'padding-top:env(safe-area-inset-top,0px);}' +
      '#cap-newedition .cap-ne-go{flex:1;background:none;border:0;color:#fff;font:inherit;' +
        'font-size:.9rem;font-weight:600;text-align:left;padding:12px 14px;cursor:pointer;}' +
      '#cap-newedition .cap-ne-go small{display:block;font-weight:400;font-size:.78rem;opacity:.85;margin-top:1px;}' +
      '#cap-newedition .cap-ne-x{flex:0 0 auto;background:none;border:0;color:#fff;font-size:1.3rem;' +
        'line-height:1;min-width:44px;min-height:44px;cursor:pointer;}' +
      '#cap-offline{position:fixed;left:0;right:0;bottom:0;z-index:9996;display:flex;align-items:center;' +
        'justify-content:center;gap:6px;background:#17191c;color:#f2f3ee;' +
        'font:14px -apple-system,system-ui,sans-serif;' +
        'padding:10px 10px calc(10px + env(safe-area-inset-bottom,0px));}' +
      '#cap-offline .cap-off-x{background:none;border:0;color:inherit;font-size:1.1rem;' +
        'min-width:40px;min-height:40px;cursor:pointer;}';
    var s = document.createElement('style');
    s.id = 'cap-style';
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  })();

  // ---- Status bar: track the (theme-aware) app bar ----
  // The app's theme (html[data-theme], set by the day/night themes: index.html's head, mobile.js applySkin) wins over the
  // phone's own setting; mobile.js calls window.HBStatusBar again when the theme changes (dusk, dawn, a theme picked in You).
  // A full-screen layer with its own colours (the quiz, the welcome) sets them while it is open: HBScreenColor(name, {top,
  // back, dark}) and HBScreenColor(name, null) on close; the last one opened wins (owner, 2026-11-26: the header's navy
  // above the black quiz, and a violet band under it).
  var screenColors = [];
  window.HBScreenColor = function (name, c) {
    screenColors = screenColors.filter(function (x) { return x.name !== name; });
    if (c) screenColors.push({ name: name, c: c });
    window.HBStatusBar();
  };
  (window.HBStatusBar = function statusBar() {
    if (!P.StatusBar && !(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hbTheme)) return;
    var over = screenColors.length ? screenColors[screenColors.length - 1].c : null;
    var th = document.documentElement.getAttribute('data-theme');
    var prefersDark = over ? over.dark !== false : th ? th === 'dark' : !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    try {
      // The app bar is white in light mode and near-black in dark mode: match it (DARK = light icons, LIGHT = dark icons).
      if (P.StatusBar) P.StatusBar.setStyle({ style: prefersDark ? 'DARK' : 'LIGHT' });
      // The strip above the header is the header's own colour (it was a fixed near-black, a dark band over the navy Midnight
      // header; owner, 2026-11-26), and the app's own background behind the page is the page's (1.1.5 build 5+: hbTheme).
      var top = over ? over.top : themeColor('--paper', prefersDark ? '#17152d' : '#ffffff'), back = over ? over.back : themeColor('--bg', prefersDark ? '#0e0c20' : '#faf7f4');
      if (P.StatusBar && P.StatusBar.setBackgroundColor) P.StatusBar.setBackgroundColor({ color: top });
      var mh = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hbTheme;
      if (mh) mh.postMessage({ top: top, back: back });
    } catch (e) {}
  });
  function themeColor(name, fallback) {
    var v = (getComputedStyle(document.documentElement).getPropertyValue(name) || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) return v;
    if (/^#[0-9a-f]{3}$/i.test(v)) return '#' + v.slice(1).split('').map(function (c) { return c + c; }).join('');
    var m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(v);
    return m ? '#' + [m[1], m[2], m[3]].map(function (n) { return ('0' + (+n).toString(16)).slice(-2); }).join('') : fallback;
  }
  // once the page's own styles are in (the theme's colours come from app.css), and again when anything sets the theme
  if (document.readyState === 'complete') window.HBStatusBar(); else window.addEventListener('load', window.HBStatusBar);
  window.HBStatusBar();

  // ---- Link handling ----
  // Same-host pages navigate in place (Android hardware back then works);
  // feeds and every off-site source link open in the system browser.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var raw = a.getAttribute('href');
    if (!raw || raw.charAt(0) === '#') return;
    var url;
    try { url = new URL(raw, location.href); } catch (_) { return; }
    if (url.protocol === 'mailto:' || url.protocol === 'tel:') return;

    if (url.host === SITE_HOST) {
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      if (/\.xml($|\?)/.test(url.pathname)) {          // feed.xml renders as raw markup in a WebView
        e.preventDefault();
        openExternal(url.href);
        return;
      }
      e.preventDefault();
      go(url.href, a);
      return;
    }

    e.preventDefault();
    // "Send on WhatsApp" (wa.me/?text=…): straight into the WhatsApp app with the message filled in. In the in-app browser
    // wa.me only showed WhatsApp's web page (owner, 2026-12-25). Not installed: the web page after all.
    if (/^(wa\.me|api\.whatsapp\.com)$/.test(url.host) && url.searchParams.get('text')) {
      var wa = 'whatsapp://send?text=' + encodeURIComponent(url.searchParams.get('text'));
      var gone = false, onHide = function () { if (document.hidden) gone = true; };
      document.addEventListener('visibilitychange', onHide);
      try { window.location.href = wa; } catch (_) { gone = false; }
      setTimeout(function () { document.removeEventListener('visibilitychange', onHide); if (!gone && !document.hidden) openExternal(url.href); }, 1500);
      return;
    }
    openExternal(url.href);
  }, true);

  // The iOS shell shows its "We couldn't load today's brief" page for ANY failed navigation, including one that was only
  // cancelled: tapping a tab twice (the second navigation cancels the first), or leaving a page that is still loading
  // (its unfinished load is cancelled). Both looked like a broken Voices tab (owner, 2026-11-18). App 1.1.4 ignores
  // cancellations natively; for 1.1.3 and older: one navigation at a time, and wait for this page to finish loading.
  // Each trip is also noted (hb-nav-try), and the next page checks it arrived: if the reader ends up anywhere else, the
  // trip failed, and that is counted (nav_fail_loaded: this page had finished loading when they tapped, so it was not a
  // cancelled load; nav_fail_loading: it had not). The error page itself is part of the app and can't report anything.
  var navAt = 0, NAV_KEY = 'hb-nav-try';
  window.addEventListener('pageshow', function () { navAt = 0; });
  function go(href, a) {
    var u = new URL(href);
    if (u.hash && u.pathname === location.pathname && u.search === location.search) { location.assign(href); return; }   // same page: no load to cancel
    if (navAt && Date.now() - navAt < 8000) return;              // already on our way somewhere
    navAt = Date.now();
    if (a && a.classList && a.classList.contains('tab')) {       // show the tap landed straight away, even if we wait below
      var bar = a.parentNode;
      if (bar) Array.prototype.forEach.call(bar.querySelectorAll('.tab'), function (t) { if (t === a) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    }
    var leave = function () {
      if (leave.done) return;
      leave.done = true;
      try { localStorage.setItem(NAV_KEY, JSON.stringify({ to: u.pathname, at: Date.now(), rs: document.readyState })); } catch (e) {}
      location.assign(href);
    };
    // A tab trip covers the screen with the loader first (mobile.js showLeaving): leave once it is fully in, so the
    // old page never shows through it.
    var wait = a && a.classList && a.classList.contains('tab') ? 140 : 0;
    if (document.readyState === 'complete') { setTimeout(leave, wait); return; }
    window.addEventListener('load', function () { setTimeout(leave, wait); });
    setTimeout(leave, 6000);                                     // a stuck image must not trap the reader here for long
  }
  (function checkArrival() {
    var t = null;
    try { t = JSON.parse(localStorage.getItem(NAV_KEY) || 'null'); localStorage.removeItem(NAV_KEY); } catch (e) { return; }
    if (!t || !deviceId || Date.now() - t.at > 120000) return;
    if (location.pathname === t.to || location.pathname.replace(/index\.html$/, '') === t.to) return;   // arrived
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: t.rs === 'complete' ? 'nav_fail_loaded' : 'nav_fail_loading', deviceId: deviceId }) }).catch(function () {});
  })();

  function openExternal(href) {
    if (P.Browser) { P.Browser.open({ url: href, presentationStyle: 'popover' }).catch(function () {}); }
    else { window.open(href, '_system'); }
  }

  // ---- Haptics on the interactive controls ----
  document.addEventListener('click', function (e) {
    if (!P.Haptics) return;
    var hit = e.target.closest &&
      e.target.closest('.vote-btn, .comment-form button, .nav a, .story-more, .about-toggle, #cap-share, #cap-remind');
    if (hit) { try { P.Haptics.impact({ style: 'LIGHT' }); } catch (e) {} }
  }, true);

  // ---- Share button in the masthead ----
  (function addShareButton() {
    var host = document.querySelector('.masthead-inner');
    if (!host || document.getElementById('cap-share')) return;
    var btn = document.createElement('button');
    btn.id = 'cap-share';
    btn.type = 'button';
    btn.textContent = 'Share';
    btn.setAttribute('aria-label', 'Share this edition');
    btn.style.cssText = 'align-self:center;margin:0;font:inherit;font-size:.8rem;line-height:1;' +
      'padding:7px 12px;border-radius:8px;cursor:pointer;color:currentColor;' +
      'background:color-mix(in srgb, currentColor 14%, transparent);' +
      'border:1px solid color-mix(in srgb, currentColor 32%, transparent);';
    btn.addEventListener('click', function () {
      var ed = document.querySelector('[data-edition-date]');
      var d = ed && ed.getAttribute('data-edition-date');
      // The edition landing page carries a preview card built from the day's takeaways.
      var payload = { title: document.title, text: document.title, url: d ? (/vercel\.app$/.test(location.hostname) ? 'https://www.thehourbrief.com' : location.origin) + '/e/' + d : location.href,
        dialogTitle: 'Share The Hour Brief' };
      if (P.Share) { P.Share.share(payload).catch(function () {}); }
      else if (navigator.share) { navigator.share(payload).catch(function () {}); }
    });
    host.appendChild(btn);
  })();

  // ---- Daily reminder (on-device local notification; no server, no push) ----
  // Shown only in app builds that include @capacitor/local-notifications, so
  // older installs without the plugin are unaffected.
  (function dailyReminder() {
    var LN = P.LocalNotifications;
    var host = document.querySelector('.masthead-inner');
    if (!LN || !host || document.getElementById('cap-remind')) return;

    var NOTIF_ID = 8301, CHANNEL = 'daily-edition', DEFAULT_TIME = '07:15';
    var noop = function () {};
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };

    var st = document.createElement('style');
    st.id = 'cap-remind-style';
    st.textContent =
      '.cap-actions{display:flex;gap:8px;align-items:center;align-self:center;margin-left:auto;flex-shrink:0}' +
      '#cap-remind{display:inline-flex;align-items:center;justify-content:center;' +
        'width:34px;height:31px;padding:0;margin:0;border-radius:8px;cursor:pointer;color:currentColor;' +
        'background:color-mix(in srgb, currentColor 14%, transparent);' +
        'border:1px solid color-mix(in srgb, currentColor 32%, transparent);}' +
      '#cap-share.cap-icon{display:inline-flex;align-items:center;justify-content:center;width:34px;height:31px;padding:0 !important}' +
      '#cap-remind svg,#cap-share.cap-icon svg{width:18px;height:18px;fill:none}#cap-remind.on svg{fill:currentColor}' +
      '#cap-sheet-bg{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;' +
        'align-items:flex-end;justify-content:center}' +
      '#cap-sheet{width:100%;max-width:520px;box-sizing:border-box;background:var(--paper,#f2f3ee);' +
        'color:var(--ink,#17191c);border-radius:16px 16px 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.25);' +
        'padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));font:15px/1.5 -apple-system,system-ui,sans-serif}' +
      '#cap-sheet h2{margin:0 0 6px;font-size:1.15rem}' +
      '#cap-sheet p{margin:0 0 14px;color:var(--ink-soft,#52585a)}' +
      '#cap-sheet label{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;font-weight:600}' +
      '#cap-sheet input[type=time]{font:inherit;font-size:16px;padding:8px 10px;border:1px solid var(--line,#d7dad2);' +
        'border-radius:8px;background:var(--paper-2,#fff);color:inherit}' +
      '#cap-sheet .cap-status{min-height:1.5em;margin:0 0 12px;font-size:.9rem}#cap-sheet .cap-hint{margin:6px 0 4px;font-size:.82rem;opacity:.7}' +
      '#cap-sheet .cap-row{display:flex;gap:10px;margin-top:10px}' +
      '#cap-sheet button{flex:1;font:inherit;font-weight:600;min-height:46px;border-radius:10px;cursor:pointer;' +
        'border:1px solid var(--line,#d7dad2);background:transparent;color:inherit}' +
      '#cap-sheet button.cap-primary{background:var(--brand,#5b3e96);border-color:var(--brand,#5b3e96);color:#fff}';
    document.head.appendChild(st);

    function fmt(hhmm) {
      var p = hhmm.split(':');
      return new Date(2000, 0, 1, +p[0], +p[1]).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }

    // The scheduled notification itself is the source of truth for on/off and time.
    function getState() {
      return LN.getPending().then(function (r) {
        var n = (r.notifications || []).filter(function (x) { return x.id === NOTIF_ID; })[0];
        if (!n) return { on: false, time: DEFAULT_TIME };
        var on = n.schedule && n.schedule.on;
        var t = (n.extra && n.extra.time) || (on ? pad(on.hour) + ':' + pad(on.minute) : DEFAULT_TIME);
        return { on: true, time: t };
      }).catch(function () { return { on: false, time: DEFAULT_TIME }; });
    }

    function ensurePermission() {
      return LN.checkPermissions().then(function (p) {
        if (p.display === 'granted') return true;
        if (p.display === 'denied') return false;
        return LN.requestPermissions().then(function (r) { return r.display === 'granted'; });
      }).catch(function () { return false; });
    }

    function enable(h, m, hhmm) {
      return ensurePermission().then(function (ok) {
        if (!ok) return 'denied';
        var channel = LN.createChannel
          ? LN.createChannel({ id: CHANNEL, name: 'Daily edition', importance: 3,
              description: "A morning nudge when the day's edition is ready" }).catch(noop)
          : Promise.resolve();
        return channel
          .then(function () { return LN.cancel({ notifications: [{ id: NOTIF_ID }] }).catch(noop); })
          .then(function () {
            return LN.schedule({ notifications: [{
              id: NOTIF_ID,
              title: 'The Hour Brief',
              body: "Today's edition and quiz are ready — about an hour of reading.",
              channelId: CHANNEL,
              isExactNotification: false,   // default is exact, which sends Android 12+ users to a settings screen
              schedule: { on: { hour: h, minute: m, second: 0 }, allowWhileIdle: true },
              extra: { time: hhmm }
            }] });
          })
          .then(function () { return 'ok'; });
      });
    }

    // 8302 is the sprint at the reader's own time (timer.js opens it), not this reminder
    LN.addListener('localNotificationActionPerformed', function (a) { if (a && a.notification && a.notification.id === 8302) return; location.assign('/'); });

    var btn = document.createElement('button');
    btn.id = 'cap-remind';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Daily reminder');
    btn.innerHTML = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>' +
      '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
    // Bell + Share sit together on the right as compact icon buttons so the masthead stays one row.
    var share = document.getElementById('cap-share');
    var actions = document.createElement('div');
    actions.className = 'cap-actions';
    host.insertBefore(actions, share);
    actions.appendChild(btn);
    if (share) {
      share.classList.add('cap-icon');
      share.innerHTML = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
        'stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/>' +
        '<path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
      actions.appendChild(share);
    }
    // The bell's state, and a one-line summary the Menu shows under "Daily reminder" (mobile.js reads data-summary).
    // the server learns whether this phone has the reminder on, so the "set your morning reminder" push only goes to
    // phones without one (2026-12-06); sent when it changes, and once a day
    var told = null;
    function tellServer(on) {
      var key = (on ? '1' : '0') + new Date().toISOString().slice(0, 10);
      if (told === key) return; told = key;
      try { if (localStorage.getItem('hb-remind-told') === key) return; localStorage.setItem('hb-remind-told', key); } catch (e) { /* send anyway */ }
      var id = ''; try { id = localStorage.getItem('hb-device-id-v1') || ''; } catch (e) { /* none */ }
      if (!id) return;
      fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'reminder_state', deviceId: id, on: !!on }) }).catch(function () { try { localStorage.removeItem('hb-remind-told'); } catch (e) { /* retry next time */ } });
    }
    function setBell(on, time) {
      tellServer(on);
      btn.classList.toggle('on', !!on);
      btn.setAttribute('data-summary', on && time ? 'On, every day at ' + fmt(time) : 'Off · a morning nudge on this device');
    }
    // Saving gives clear feedback (owner, 2026-11-19: "Save time" did nothing visible): the sheet closes and a toast
    // confirms. mobile.js's toast where it is loaded, else a small one of our own.
    function notify(msg) {
      if (window.HBToast) { window.HBToast(msg); return; }
      var t = document.getElementById('cap-toast');
      if (!t) {
        t = document.createElement('div');
        t.id = 'cap-toast';
        t.setAttribute('role', 'status');
        t.style.cssText = 'position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);' +
          'z-index:10000;max-width:calc(100% - 40px);padding:11px 18px;border-radius:999px;background:#17191c;color:#fff;' +
          'font:600 14px/1.3 -apple-system,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)';
        document.body.appendChild(t);
      }
      t.textContent = msg;
      t.hidden = false;
      clearTimeout(notify._t);
      notify._t = setTimeout(function () { t.hidden = true; }, 2600);
    }

    var sheet = null;
    function close() { if (sheet) { sheet.remove(); sheet = null; } }
    function open() {
      if (sheet) return;
      sheet = document.createElement('div');
      sheet.id = 'cap-sheet-bg';
      sheet.innerHTML =
        '<div id="cap-sheet" role="dialog" aria-modal="true" aria-labelledby="cap-sheet-title">' +
        '<h2 id="cap-sheet-title">Daily reminder</h2>' +
        "<p>A quiet nudge each morning when the day's edition is ready. It is set on this device; nothing is sent to our servers.</p>" +
        '<label>Remind me at <input type="time" id="cap-remind-time" min="07:00" value="' + DEFAULT_TIME + '"></label>' +
        '<p class="cap-hint">The brief is ready by 7:00 AM, so pick 7:00 or later.</p>' +
        '<p class="cap-status" id="cap-remind-status" role="status" aria-live="polite"></p>' +
        '<div class="cap-row"><button type="button" id="cap-remind-off" hidden>Turn off</button>' +
        '<button type="button" class="cap-primary" id="cap-remind-on">Turn on</button></div>' +
        '<div class="cap-row"><button type="button" id="cap-remind-close">Close</button></div></div>';
      document.body.appendChild(sheet);
      var timeEl = sheet.querySelector('#cap-remind-time');
      var status = sheet.querySelector('#cap-remind-status');
      var onBtn = sheet.querySelector('#cap-remind-on');
      var offBtn = sheet.querySelector('#cap-remind-off');

      function refresh(msg) {
        return getState().then(function (s) {
          if (!sheet) return;
          timeEl.value = s.time;
          offBtn.hidden = !s.on;
          onBtn.textContent = s.on ? 'Save time' : 'Turn on';
          status.textContent = msg || (s.on ? 'On: every day at ' + fmt(s.time) + '.' : '');
          setBell(s.on, s.time);
        });
      }

      sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
      sheet.querySelector('#cap-remind-close').addEventListener('click', close);
      offBtn.addEventListener('click', function () {
        LN.cancel({ notifications: [{ id: NOTIF_ID }] }).catch(noop).then(function () {
          setBell(false);
          close();
          notify('Daily reminder turned off');
        });
      });
      onBtn.addEventListener('click', function () {
        var v = timeEl.value || DEFAULT_TIME;
        // before 07:00 the day's brief isn't out yet (it publishes by ~07:00 IST), so a reminder then would open yesterday's
        if (v < '07:00') { status.textContent = 'The brief is ready by 7:00 AM. Pick 7:00 or later.'; timeEl.value = '07:00'; return; }
        var p = v.split(':');
        status.textContent = 'Setting up…';
        enable(parseInt(p[0], 10), parseInt(p[1], 10), v).then(function (res) {
          if (res === 'ok') {
            setBell(true, v);
            close();
            notify('✓ Reminder set for ' + fmt(v) + ', every day');
            return;
          }
          status.textContent = 'Notifications are turned off for The Hour Brief. Turn them on in your device settings, then try again.';
        }).catch(function () { status.textContent = 'Could not set the reminder. Please try again.'; });
      });
      refresh();
    }

    btn.addEventListener('click', open);
    // ?remind=1 (the "set your morning reminder" push): straight to the reminder setup
    if (/[?&]remind=1(&|$)/.test(location.search)) {
      try { history.replaceState(history.state, '', location.pathname + location.search.replace(/([?&])remind=1(&|$)/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) { /* fine */ }
      setTimeout(open, 900);
    }
    // Re-arm on every launch: Android drops alarms on force-stop, which would leave a reminder that looks on but never fires.
    getState().then(function (s) {
      setBell(s.on, s.time);
      if (!s.on) return;
      var p = s.time.split(':');
      LN.checkPermissions().then(function (r) {
        if (r.display === 'granted') return enable(parseInt(p[0], 10), parseInt(p[1], 10), s.time);
      }).catch(noop);
    });
  })();

  // ---- Pull to refresh ----
  (function pullToRefresh() {
    var el = document.createElement('div');
    el.id = 'cap-ptr';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="cap-ptr-spin"></span>';
    (document.body ? Promise.resolve() : new Promise(function (r) {
      document.addEventListener('DOMContentLoaded', r);
    })).then(function () { document.body.appendChild(el); });

    var startY = 0, tracking = false, armed = false;
    var THRESH = 64, DAMP = 0.5, MAX = 96;

    // Only when what is under the finger is really at its top. Home, Cards, Challenge, You and the player are layers over
    // the page, whose own scroll stays at 0 underneath them: without this, dragging down to scroll back up on Home reloaded
    // the whole app (owner, 2026-11-25, Android: "a transient screen, then Home or the wrong page").
    // never over sign-in / the welcome or Before the news (owner, 2026-11-29: a pull there reloaded the page mid sign-up -> "No connection")
    var NO_PULL = /(^|\s)(hb-deck-open|qz-playing|hb-you-open|hb-hub-open|hb-onb-open|hb-bn-open)(\s|$)/;
    function canPull(t) {
      if (window.scrollY > 0 || NO_PULL.test(document.documentElement.className)) return false;
      if (document.querySelector('.qz-sheet-bg, .rd-sheet-bg, .hb-sheet:not([hidden])')) return false;
      for (var n = t && t.nodeType === 1 ? t : t && t.parentElement; n && n !== document.body; n = n.parentElement) {
        if (n.scrollTop > 0) return false;
        var oy = getComputedStyle(n).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) return n.scrollTop <= 0;
      }
      return true;
    }
    window.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || !canPull(e.target)) { tracking = false; return; }
      startY = e.touches[0].clientY;
      tracking = true;
      armed = false;
    }, { passive: true });

    window.addEventListener('touchmove', function (e) {
      if (!tracking) return;
      var dy = e.touches[0].clientY - startY;
      if (dy <= 0 || !canPull(e.target)) { reset(); return; }
      var pull = Math.min(dy * DAMP, MAX);
      el.style.opacity = String(Math.min(pull / THRESH, 1));
      el.style.transform = 'translateY(' + (pull - 44) + 'px)';
      armed = pull >= THRESH;
      el.classList.toggle('armed', armed);
    }, { passive: true });

    window.addEventListener('touchend', function () {
      if (!tracking) return;
      tracking = false;
      if (armed && navigator.onLine) {
        el.classList.add('spinning');
        el.style.opacity = '1';
        el.style.transform = 'translateY(8px)';
        location.reload();
      } else {
        reset();
      }
    }, { passive: true });

    function reset() {
      tracking = false; armed = false;
      el.classList.remove('armed');
      el.style.opacity = '0';
      el.style.transform = 'translateY(-44px)';
    }
  })();

  // ---- The app's copy of itself (sw.js; owner, 2026-11-25: "bundle the app code inside the app") ----
  // The pages, code and fonts live on the phone, so screens open with no network wait and work offline; new versions download
  // in the background. New code is switched to the next time the app comes back to the front while on Home (never in the
  // middle of a story, the quiz or audio); a new edition is handled by newEditionWatch below, which asks for it first.
  var appCopy = (function () {
    var sw = navigator.serviceWorker, pending = false, waiters = [];
    if (!sw || window.HB_NO_SW) return { ready: function (cb) { cb(); } };
    sw.register('/sw.js').catch(function () { /* the network as before */ });
    sw.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type === 'hb-off') { location.reload(); return; }
      if (d.type !== 'hb-updated' && d.type !== 'hb-checked') return;
      if (d.type === 'hb-updated' && !d.first) pending = true;
      var w = waiters; waiters = []; w.forEach(function (f) { f(); });
    });
    function idle() {
      var cl = document.documentElement.classList, L = window.HBListen, st = L && L.state && L.state();
      return cl.contains('hb-home-open') && !cl.contains('qz-playing') && !cl.contains('hb-you-open') && !cl.contains('hb-onb-open') && !cl.contains('hb-bn-open') && st !== 'playing' && st !== 'paused';
    }
    if (P.App) P.App.addListener('appStateChange', function (s) {
      if (!s || !s.isActive) return;
      if (sw.controller) sw.controller.postMessage({ type: 'hb-check' });
      if (pending && idle()) {                        // the loader covers the old version while the new one opens (owner, 2027-01-01)
        pending = false;
        document.documentElement.classList.add('hb-leaving');
        try { sessionStorage.setItem('hb-loader-at', String(Date.now())); } catch (e) { /* the new page just fades in */ }
        setTimeout(function () { location.reload(); }, 60);
        setTimeout(function () { document.documentElement.classList.remove('hb-leaving'); }, 10000);
      }
    });
    return {
      // cb once the phone's copy has caught up with the server (or after 5 s, whichever is first)
      ready: function (cb) {
        if (!sw.controller) { cb(); return; }
        var done = false, go = function () { if (!done) { done = true; cb(); } };
        waiters.push(go);
        setTimeout(go, 5000);
        sw.controller.postMessage({ type: 'hb-check' });
      }
    };
  })();

  // ---- New edition: opened automatically, but never mid-something ----
  // The app checks for a newer edition on resume and every 10 minutes. The moment it is safe to do so without pulling
  // the reader away from what they are doing, it switches to it on its own — no tap needed. "Safe" means: at rest near
  // the top of the page, the swipe-card deck (if open) still on its cover, no audio playing or paused, and the quiz (if
  // any questions are answered) not left half-finished. Otherwise it keeps checking quietly and switches once idle.
  // Dismissing the notice (the ×) cancels this for that edition, same as before.
  (function newEditionWatch() {
    var path = location.pathname.replace(/index\.html$/, '');
    if (path !== '/') return;
    if (document.querySelector('.archive-banner')) return;
    var pageEl = document.querySelector('[data-edition-date]');
    var current = pageEl && (pageEl.getAttribute('data-edition-date') || '');
    if (!current) return;

    var dismissKey = function (d) { return 'hb-newedition-dismissed-' + d; };
    var banner = null, pending = null, applying = false, retryTimer = 0;
    var RETRY_MS = window.HB_RETRY_MS || 20000;

    // Would switching editions right now pull the reader away from something? Checked fresh each time, since it changes
    // as they scroll, finish the quiz, or stop listening.
    function busy() {
      var y = (document.scrollingElement || document.documentElement).scrollTop;
      if (y > 40) return true;
      if (document.documentElement.classList.contains('hb-deck-open')) {
        var C = window.HBCards;
        if (!C || typeof C.index !== 'function' || C.index() > 0) return true;
      }
      var L = window.HBListen, st = L && L.state && L.state();
      if (st === 'playing' || st === 'paused') return true;
      var dots = document.querySelectorAll('.quiz-dot').length;
      var done = document.querySelectorAll('.quiz-dot.ok, .quiz-dot.no').length;
      if (dots && done > 0 && done < dots) return true;
      return false;
    }

    function apply() {
      if (applying) return;
      applying = true;
      clearTimeout(retryTimer);
      if (banner) { banner.remove(); banner = null; }
      appCopy.ready(function () { location.href = '/'; });     // the phone's copy fetches the new edition first
    }

    function attempt() {
      clearTimeout(retryTimer);
      if (!pending || applying) return;
      if (!busy()) { apply(); return; }
      retryTimer = setTimeout(attempt, RETRY_MS);
    }

    function show(latest) {
      if (banner) return;
      banner = document.createElement('div');
      banner.id = 'cap-newedition';
      banner.setAttribute('role', 'status');
      var go = document.createElement('button');
      go.type = 'button';
      go.className = 'cap-ne-go';
      go.textContent = 'New edition ready';
      go.appendChild(document.createElement('small')).textContent = 'Opens automatically — tap to switch now';
      go.addEventListener('click', apply);
      var x = document.createElement('button');
      x.type = 'button';
      x.className = 'cap-ne-x';
      x.setAttribute('aria-label', 'Dismiss');
      x.innerHTML = '&times;';
      x.addEventListener('click', function () {
        try { localStorage.setItem(dismissKey(latest.date), '1'); } catch (e) {}
        clearTimeout(retryTimer);
        pending = null;
        if (banner) { banner.remove(); banner = null; }
      });
      banner.appendChild(go);
      banner.appendChild(x);
      document.body.appendChild(banner);
    }

    function check() {
      if (applying) return;
      fetch('/editions.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          var eds = data && data.editions;
          if (!eds || !eds.length) return;
          var latest = eds[eds.length - 1];
          if (!latest || !latest.date || latest.date <= current) return;
          try { if (localStorage.getItem(dismissKey(latest.date))) return; } catch (e) {}
          pending = latest;
          if (!busy()) { apply(); return; }      // the common case: nothing in the way, so switch straight away
          show(latest);
          attempt();
        })
        .catch(function () {});
    }

    check();
    if (P.App) {
      P.App.addListener('appStateChange', function (s) { if (s && s.isActive) check(); });
    }
    setInterval(check, 10 * 60 * 1000);
  })();

  // ---- Offline notice ----
  (function offline() {
    var banner = null;
    var dismissed = false;
    function reflect(online) {
      if (online) {
        dismissed = false;
        if (banner) { banner.remove(); banner = null; }
        return;
      }
      if (banner || dismissed) return;
      banner = document.createElement('div');
      banner.id = 'cap-offline';
      banner.setAttribute('role', 'status');
      var msg = document.createElement('span');
      msg.textContent = 'Offline — showing the last loaded edition';
      var x = document.createElement('button');
      x.className = 'cap-off-x';
      x.setAttribute('aria-label', 'Dismiss');
      x.innerHTML = '&times;';
      x.addEventListener('click', function () {
        dismissed = true;
        if (banner) { banner.remove(); banner = null; }
      });
      banner.appendChild(msg);
      banner.appendChild(x);
      document.body.appendChild(banner);
    }
    window.addEventListener('online', function () { reflect(true); });
    window.addEventListener('offline', function () { reflect(false); });
    if (!navigator.onLine) reflect(false);
  })();

  // ---- Push notifications ----
  // @capacitor/push-notifications + Firebase (google-services.json / GoogleService-Info.plist, plus the
  // APNs key uploaded in the Firebase console) wired in 2026-10-28. The sender jobs are
  // sendEditionPush (daily) and sendReengagementPush (weekly), both reading the token sets this
  // block populates below via /api/track.js. No separate site-wide kill switch is needed: this
  // whole file already no-ops outside Capacitor, and P.PushNotifications only exists when the
  // plugin is actually compiled into a native build.
  if (P.PushNotifications) {
    P.PushNotifications.addListener('registration', function (token) {
      // also join the backup list for the morning push (Firebase topic, api/_push.js): once per token, again after a week
      var TK = 'hb-push-topic-v1', mark = String(token.value).slice(-24), had = null;
      try { had = JSON.parse(localStorage.getItem(TK) || 'null'); } catch (e) { /* join again */ }
      var join = !(had && had.t === mark && Date.now() - had.at < 7 * 864e5);
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.value, platform: platform, deviceId: deviceId, topic: join ? 1 : 0 })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (join && j && j.topic === true) try { localStorage.setItem(TK, JSON.stringify({ t: mark, at: Date.now() })); } catch (e) { /* next launch */ }
      }).catch(function () {});
    });
    // Diagnostics (2026-11-18): report the permission state and any registration error once per launch, so a phone
    // that never gets a token can be told apart (notifications switched off vs. the APNs/FCM token step failing).
    var pushEvent = function (name, kind) {
      if (!deviceId) return;
      fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: name, deviceId: deviceId, kind: kind || '', platform: (window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform()) || '' }) }).catch(function () {});
    };
    if (P.PushNotifications.addListener) {
      P.PushNotifications.addListener('registrationError', function () { pushEvent('push_reg_error'); });
    }
    P.PushNotifications.addListener('pushNotificationActionPerformed', function (action) {
      var data = action && action.notification && action.notification.data;
      pushEvent('push_open', data && data.kind);  // growth.html › Push notifications, per daily push (morning / quiz / streak)
      if (data && data.url) {
        // a store or outside link (the "update the app" push): the system opens it (App Store / Play Store), not this page
        var ext = false; try { ext = new URL(data.url).origin !== location.origin; } catch (e) { ext = false; }
        if (ext) { if (P.Browser && P.Browser.open) P.Browser.open({ url: data.url }).catch(function () { window.open(data.url, '_system'); }); else window.open(data.url, '_system'); }
        else location.assign(destFor(data.url));
      }
    });
    // Not at the very first launch (owner, 2026-12-04: people left rather than face sign-in and permission screens before
    // reading anything). Already allowed: register now. Otherwise ask once they're reading: the second launch, 40 seconds
    // in, after the welcome, or when they turn on the morning reminder (hb:engaged).
    var asked = false;
    var askNow = function () {
      if (asked) return Promise.resolve(); asked = true;
      return P.PushNotifications.checkPermissions()
      .then(function (res) {
        if (res.receive === 'prompt' || res.receive === 'prompt-with-rationale') {
          return P.PushNotifications.requestPermissions();
        }
        return res;
      })
      .then(function (res) {
        var state = res && res.receive;
        pushEvent(state === 'granted' ? 'push_perm_granted' : state === 'denied' ? 'push_perm_denied' : 'push_perm_other');
        if (state === 'granted') {
          // Android builds before 1.1.5 (11) carry no Firebase config: register() there kills the app at launch
          // (seen on a phone still on 1.1.4, 2026-11-30). Those builds simply don't register; an update does.
          var oldAndroid = (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android' && P.App && P.App.getInfo)
            ? P.App.getInfo().then(function (i) { return Number(i && i.build) < 11; }).catch(function () { return true; }) : Promise.resolve(false);
          return oldAndroid.then(function (skip) {
            if (skip) { pushEvent('push_skip_old_build'); return; }
            try { P.PushNotifications.register().catch(function () { pushEvent('push_reg_error'); }); } catch (e) { pushEvent('push_reg_error'); }
          });
        }
      })
      .catch(function () {});
    };
    // For You's "Notifications are off" hint (mobile.js): the current state, and asking again from a tap
    window.HBPush = {
      state: function () { return P.PushNotifications.checkPermissions().then(function (r) { return r && r.receive; }); },
      ask: function () { asked = false; return askNow(); }
    };
    var launches = 0;
    try { launches = Number(localStorage.getItem('hb-launches') || 0) + 1; localStorage.setItem('hb-launches', String(launches)); } catch (e) { launches = 2; }
    P.PushNotifications.checkPermissions().then(function (res) {
      if (res.receive === 'granted' || res.receive === 'denied' || launches >= 2) askNow();
      else {
        document.addEventListener('hb:engaged', askNow);
        setTimeout(askNow, 40000);
      }
    }).catch(function () { askNow(); });
  }

  // ---- Android hardware back button ----
  if (P.App) {
    // Back steps out of whatever is open first, then to Home, and only then leaves the page / closes the app (owner,
    // 2026-11-30: "back closes the app instead of taking me to the previous step"). Brief, Challenge, Audio, You and the
    // sheets all live inside one page, so the WebView had no history to go back through.
    var appBack = function () {
      if (window.HBVoicesInline && window.HBVoicesInline.isOpen()) { window.HBVoicesInline.close(); return true; }   // the Voices trial
      var c = document.documentElement.classList, HC = window.HBChrome, L = window.HBListen;
      var shown = function (el) { return !!(el && el.getClientRects().length); };
      if (c.contains('hb-onb-open')) {                       // the welcome stays; a sign-in panel on its own closes
        var x = document.querySelector('.hb-onb.acc-only .onb-x');
        if (x) x.click();
        return true;
      }
      var modal = Array.prototype.filter.call(document.querySelectorAll('[aria-modal="true"]'), function (el) {
        return shown(el) && !el.classList.contains('hb-onb') && !(el.closest && el.closest('.hb-you'));
      });
      if (modal.length) {                                    // a sheet, the quiz player, Before the news: Escape closes each
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return true;
      }
      if (c.contains('hb-you-open') && HC && HC.closeYou) { HC.closeYou(); return true; }
      if (c.contains('hb-hub-open') && L && L.closeHub) { L.closeHub(); return true; }
      var onEdition = /^\/(index\.html)?$/.test(location.pathname);
      if (onEdition && HC && HC.homeMode && HC.homeMode() && !c.contains('hb-home-open')) { HC.tab('home'); return true; }
      return false;
    };
    P.App.addListener('backButton', function (info) {
      var done = false;
      try { done = appBack(); } catch (e) { /* fall through to the page history */ }
      if (done) return;
      if (info && info.canGoBack) { window.history.back(); }
      else if (!/^\/(index\.html)?$/.test(location.pathname)) { location.assign('/'); }   // a page opened on its own: Home
      else if (P.App.exitApp) { P.App.exitApp(); }
    });
  }

  // ---- Universal Links (iOS) / App Links (Android), and push notification taps: resolve straight to
  // an in-app destination ---- The WebView already shares this app's own origin (server.url), so compute
  // the destination directly — the same transform api/share.js's `dest` makes for /e, /s, /q, /l —
  // instead of bouncing through /api/share again, which would show a visible "Opening…" flash first (or,
  // for a push tap, make no sense at all — there's no "not installed" case to land on). Keep in sync with
  // api/share.js's own dest logic if either changes.
  // www.thehourbrief.com links (claimed by the apps from 1.2.0) are the same pages: read them as this address, so the app
  // never leaves its own origin (sign-in, streaks and onboarding live in this origin's storage).
  function ownUrl(raw) {
    try { var u = new URL(raw, location.origin); if (/^(www\.)?thehourbrief\.com$/i.test(u.hostname)) return location.origin + u.pathname + u.search + u.hash; } catch (e) { /* as is */ }
    return raw;
  }
  function destFor(rawUrl) {
    var url;
    rawUrl = ownUrl(rawUrl);
    try { url = new URL(rawUrl, location.origin); } catch (e) { return rawUrl; }
    if (url.origin !== location.origin) return rawUrl;
    var seg = url.pathname.split('/').filter(Boolean);
    var dest = null;
    if (seg[0] === 'e' && seg[1]) { dest = seg[1] === 'latest' ? '/' : '/archive/' + seg[1] + '.html'; }
    else if (seg[0] === 's' && seg[1] && seg[2]) { dest = '/archive/' + seg[1] + '.html?utm_source=share&utm_medium=story#' + seg[2]; }
    else if (seg[0] === 'q' && seg[1] && seg[2]) { dest = '/archive/' + seg[1] + '.html?utm_source=share&utm_medium=quiz&beat=' + seg[2] + '#quiz'; }
    else if (seg[0] === 'l' && seg[1]) { dest = '/?join=' + seg[1] + '#quiz'; }
    return current(dest || (url.pathname + url.search + url.hash));
  }
  // Today's edition lives at "/" in the app (Home · Brief · Voices · Challenge). Its archive copy is the old list layout, so
  // a quiz push (/archive/<today>.html#quiz) landed on the list with the quiz at the bottom (owner, 2026-12-14). Today's
  // quiz → the full-screen Challenge (/?quiz=1, like the widget); today's story or edition → the Brief tab. Older dates
  // keep their archive page.
  function editionDay() {   // the date of the newest edition: today in IST from 07:00, yesterday before
    var ist = new Date(Date.now() + 5.5 * 3600e3 - 7 * 3600e3);
    return ist.toISOString().slice(0, 10);
  }
  function current(dest) {
    var m = /^\/archive\/(\d{4}-\d{2}-\d{2})\.html(\?[^#]*)?(#.*)?$/.exec(dest);
    if (!m || m[1] !== editionDay()) return dest;
    var qs = new URLSearchParams((m[2] || '').slice(1)), hash = m[3] || '';
    if (hash === '#quiz') { qs.set('quiz', '1'); hash = ''; } else qs.set('brief', '1');
    return '/?' + qs.toString() + hash;
  }

  if (P.App) {
    P.App.addListener('appUrlOpen', function (data) {
      if (!data || !data.url) return;
      var url;
      try { url = new URL(ownUrl(data.url)); } catch (e) { return; }
      if (url.origin !== location.origin) return;
      // the hourglass straight away, and the next page keeps it up until its screen has settled (index.html's head reads
      // hb-loader-at): one clean change instead of this page, then that page building up (owner, 2026-12-06)
      var h = document.documentElement;
      h.style.setProperty('--hb-spin-delay', '0ms');
      h.classList.add('hb-leaving');
      try { sessionStorage.setItem('hb-loader-at', String(Date.now())); } catch (e) { /* that page just fades in */ }
      location.assign(destFor(data.url));
    });
  }
})();

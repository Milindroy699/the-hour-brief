// Voices inside the main page — a TRIAL, on only where localStorage 'hb-voices-inline' is '1' (owner, 2026-12-01: test
// on one phone, then keep or roll back). Turned on/off with five quick taps on the You panel's footer (mobile.js).
// The Voices page (leaders.html?embed=1) is loaded once, quietly, in a full-screen frame over today's page, and shown or
// hidden when its tab is tapped: no page load between Home and Voices, so no blank (white on iPhone at night) between
// them. Inside the frame, mobile.js sends the other tabs and any other page's link back here (postMessage).
(function () {
  'use strict';
  if (window.HBVoicesInline) return;
  var frame = null, shown = false;
  // While Voices shows, the page behind it must not move: scrolling past the end of Voices was carrying on into the
  // 15,000px edition page underneath ("I can scroll the Voices section infinitely", owner 2026-12-03).
  try { var st = document.createElement('style'); st.textContent = 'html.hb-vin-open,html.hb-vin-open body{overflow:hidden!important;overscroll-behavior:none!important;touch-action:none}#hb-vin{touch-action:auto}html.hb-vin-open body>*:not(#hb-vin):not(.tab-bar):not(.hb-tabbar){visibility:hidden}'; document.head.appendChild(st); } catch (e) { /* unlocked */ }
  // Android's web view still let a hard scroll at the end of Voices run on into the page behind despite overflow:hidden
  // (owner, 2026-12-05): the page behind is now pinned in place (position:fixed at its own offset) while Voices shows,
  // and put back exactly where it was when Voices closes.
  var pinnedAt = 0, paused = [];
  // Android only: on iPhone, pinning the body shrank the page to its content, so a white strip showed under Voices and the
  // tab bar rode up (owner's iPhone, 2026-12-06); the overflow lock alone is enough there.
  var ANDROID = /Android/i.test(navigator.userAgent);
  function pin(on) {
    var b = document.body;
    if (!b || !ANDROID) return;
    if (on) {
      // the page underneath doesn't show: stop its videos (they kept decoding behind Voices) and don't paint it
      paused = [];
      Array.prototype.forEach.call(document.querySelectorAll('video'), function (v) { if (!v.paused) { paused.push(v); v.pause(); } });
      pinnedAt = window.scrollY || 0;
      b.style.position = 'fixed'; b.style.top = (-pinnedAt) + 'px'; b.style.left = '0'; b.style.right = '0'; b.style.width = '100%';
    } else {
      b.style.position = ''; b.style.top = ''; b.style.left = ''; b.style.right = ''; b.style.width = '';
      window.scrollTo(0, pinnedAt);
      paused.forEach(function (v) { var p = v.play(); if (p && p.catch) p.catch(function () { /* the still stays */ }); });
      paused = [];
    }
  }
  function make() {
    if (frame) return frame;
    frame = document.createElement('iframe');
    frame.id = 'hb-vin';
    frame.title = 'Voices';
    frame.src = '/leaders.html?embed=1';
    frame.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;top:env(safe-area-inset-top,0px);width:100%;height:calc(100% - env(safe-area-inset-top,0px));border:0;z-index:9984;visibility:hidden;background:var(--bg)');
    document.body.appendChild(frame);
    return frame;
  }
  function open() {
    make();
    if (shown) return;
    shown = true;
    frame.style.visibility = 'visible';
    document.documentElement.classList.add('hb-vin-open');
    pin(true);
    lightTab();
    try { history.pushState({ hbVin: 1 }, ''); } catch (e) { /* back just leaves */ }
    try { frame.contentWindow.postMessage({ hbVinShown: 1 }, location.origin); } catch (e) { /* not ready */ }
  }
  function close(viaPop) {
    if (!shown) return;
    shown = false;
    frame.style.visibility = 'hidden';
    document.documentElement.classList.remove('hb-vin-open');
    pin(false);
    // no history.back() here: it ran after the next screen had added its own history entry and closed that instead
    if (!viaPop && history.state && history.state.hbVin) { try { history.replaceState(null, ''); } catch (e) { /* fine */ } }
  }
  function lightTab() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab-bar .tab'), function (t) { if (t.getAttribute('data-tab') === 'leaders') t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
  }
  // the page re-lights its tabs on its own events: keep Voices lit while the frame shows
  new MutationObserver(function () { if (shown) { var v = document.querySelector('.tab-bar .tab[data-tab="leaders"]'); if (v && !v.hasAttribute('aria-current')) lightTab(); } })
    .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  window.addEventListener('popstate', function () { if (shown) close(true); });
  // The Voices tab: before the page's own handlers (capacitor-bridge's link catcher, mobile.js showLeaving).
  // The page's own tab bar stays on top of the frame (the frame's is hidden), so it never moves between screens
  // (owner, 2026-12-01): another tab closes the frame and then does what it always does.
  window.addEventListener('click', function (e) {
    var other = e.target.closest && e.target.closest('.tab-bar .tab[data-tab]:not([data-tab="leaders"])');
    if (other && shown) { close(); return; }
    var t = e.target.closest && e.target.closest('.tab[data-tab="leaders"], .hm-t-voices');
    if (!t) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    open();
  }, true);
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    var d = e.data;
    if (d.hbTab) {
      close();
      if (window.HBChrome && window.HBChrome.tab) window.HBChrome.tab(d.hbTab === 'today' ? 'today' : d.hbTab);
    } else if (d.hbNav) {
      // another page, or a site outside: a real link here, so the app's own handling (system browser etc.) applies
      var a = document.createElement('a');
      a.href = d.hbNav;
      if (d.ext) a.target = '_blank';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  });
  // Load it quietly once today's page has settled, so the first tap is instant too.
  // Not during startup: on a budget Android phone the hidden Voices page loading at 2.5s held up Home (2026-12-04).
  // Wait a few seconds, then for the phone to be idle.
  var warm = function () {
    var go = function () { if (window.requestIdleCallback) requestIdleCallback(make, { timeout: 4000 }); else make(); };
    setTimeout(go, 6000);
  };
  if (document.readyState === 'complete') warm(); else window.addEventListener('load', warm);
  window.HBVoicesInline = { open: open, close: close, isOpen: function () { return shown; } };
})();

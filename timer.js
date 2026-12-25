/* timer.js — the 9 AM sprint (owner, 2026-12-25: "can you do a morning 15 min timer push notification" → "do a 5 min
 * countdown timer at 9 am" → "we should have some nice banner for the push timer notifications" → "build it with app build").
 * Five minutes for today's three things: swipe the brief, take the quiz, play The Hour Word.
 *   HBSprint.open()    the sprint screen (start, or see the clock if one is running)
 *   HBSprint.card()    Home's card inviting app readers to join the daily 9 AM push (null once they've chosen)
 *   ?timer=1[&end=ms]  starts a sprint (the 09:00 push, the Android countdown notification, the iPhone Live Activity)
 * While a sprint runs, a small clock pill floats at the top of every screen of today's edition; the phone shows the same
 * countdown natively in app 1.2.1+ (Android: an ongoing notification with a counting-down clock, HBNative.sprint*;
 * iPhone: a Live Activity on the lock screen and Dynamic Island, webkit.messageHandlers.hbSprint).
 * Joining the 9 AM push: hb-sprint-opt '1'/'0' here, timer:on on the server (event timer_state). iPhone 1.2.1+ also hands
 * over its Live Activity push-to-start token (event timer_lat) so the push can start the lock-screen clock by itself.
 * Kept on the device: hb-sprint-v1 { start, end, date, fin, best }.
 */
(function () {
  'use strict';
  if (window.HBSprint) return;
  var KEY = 'hb-sprint-v1', OPT = 'hb-sprint-opt', LAT = 'hb-sprint-lat', LEN = 5 * 60 * 1000, R = 92, CIRC = 2 * Math.PI * R;
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function use(f) { if (window.HBUse) window.HBUse(f); }
  function tap() { try { var H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics; if (H) H.impact({ style: 'LIGHT' }); } catch (e) { /* no haptics */ } }
  function native() { return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); }
  function platform() { try { return Capacitor.getPlatform(); } catch (e) { return ''; } }
  function dev() { try { return localStorage.getItem('hb-device-id-v1') || ''; } catch (e) { return ''; } }
  // App 1.2.1+ (owner, 2026-12-26: "make the morning notification itself the countdown ... at 7:30"): the 07:30 push IS the
  // sprint, on by default; the switch turns it off (then that phone gets the usual headline push). Older apps and the website
  // keep the opt-in 9 AM push. The app's version comes from Capacitor App.getInfo, kept in hb-app-ver.
  function appVer() { try { return localStorage.getItem('hb-app-ver') || ''; } catch (e) { return ''; } }
  function vge(a, b) { var x = String(a || '').split('.').map(Number), y = b.split('.').map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== y[i]) return (x[i] || 0) > y[i]; } return true; }
  function auto() { return native() && !!appVer() && vge(appVer(), '1.2.1'); }
  function when() { return auto() ? '7:30 AM' : '9 AM'; }
  function post(body) { try { fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(function () {}); } catch (e) { /* offline */ } }
  function ed() { var el = document.querySelector('[data-edition-date]'); return el ? el.getAttribute('data-edition-date') : ''; }
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  // ---------- today's three steps ----------
  function readDone() { var st = get('hb-read-v1') || {}, d = ed(); return !!(d && (st.d || []).indexOf(d) >= 0); }
  function quizDone() { var q = get('hb-quiz-v1') || {}, d = ed(); return !!(d && (q.r || {})[d]); }
  function wordDone() { try { return !!(window.HBGames && HBGames.left && HBGames.left().length === 0); } catch (e) { return false; } }
  var STEPS = [
    { id: 'read', icon: '\uD83D\uDCD6', name: 'Swipe today\u2019s brief', est: 'about 3 min', done: readDone, go: function () { var it = document.querySelector('.item[data-story-id]'); if (it && window.HBOpenStory && HBOpenStory(it.dataset.storyId, { fromHome: true })) return; if (window.HBChrome && HBChrome.openCards) HBChrome.openCards({}); } },
    { id: 'quiz', icon: '\u26A1', name: 'Take the quiz', est: '5 questions, 1 min', done: quizDone, go: function () { if (window.HBQuizPlay && HBQuizPlay()) return; if (window.HBChrome && HBChrome.tab) HBChrome.tab('quiz'); } },
    { id: 'word', icon: '\uD83D\uDFE9', name: 'Play The Hour Word', est: 'one word, 1 min', done: wordDone, go: function () { if (window.HBChrome && HBChrome.tab) HBChrome.tab('quiz'); setTimeout(function () { if (window.HBQuizTab) HBQuizTab('games'); if (window.HBGames && HBGames.word) setTimeout(HBGames.word, 260); }, 260); } },
  ];
  function doneCount() { return STEPS.filter(function (s) { return s.done(); }).length; }

  // ---------- the look ----------
  var CSS = [
    '.sp-ov{position:fixed;inset:0;z-index:10060;display:flex;flex-direction:column;align-items:center;overflow-y:auto;color:#fff;',
    'padding:calc(env(safe-area-inset-top,0px) + 18px) 20px calc(env(safe-area-inset-bottom,0px) + 22px);box-sizing:border-box;',
    'background:radial-gradient(90% 60% at 50% 22%,#3f2c8f 0%,#1d1650 50%,#0d0b22 100%);animation:sp-in .32s ease both;font-family:var(--hb-sans,system-ui)}',
    '@keyframes sp-in{from{opacity:0;transform:translateY(14px)}}',
    '.sp-x{position:absolute;top:calc(env(safe-area-inset-top,0px) + 12px);right:14px;width:40px;height:40px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font:600 20px/1 var(--hb-sans,system-ui);cursor:pointer}',
    '.sp-k{margin:14px 0 0;font:700 .78rem/1 var(--hb-label,var(--hb-sans,system-ui));letter-spacing:.16em;color:#f2c94c}',
    '.sp-h{margin:8px 0 0;font:500 1.7rem/1.15 var(--hb-serif,Georgia,serif);text-align:center;max-width:22rem}',
    '.sp-clock{position:relative;width:216px;height:216px;margin:22px 0 6px;flex:none}',
    '.sp-clock svg{width:100%;height:100%;transform:rotate(-90deg)}',
    '.sp-clock .bg{stroke:rgba(255,255,255,.12)}.sp-clock .fg{stroke:url(#spG);stroke-linecap:round;transition:stroke-dashoffset .9s linear}',
    '.sp-clock b{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font:700 3.3rem/1 var(--hb-label,var(--hb-sans,system-ui));letter-spacing:-.03em;font-variant-numeric:tabular-nums}',
    '.sp-clock b small{margin-top:8px;font:600 .8rem/1 var(--hb-sans,system-ui);letter-spacing:.12em;color:#c9bfff}',
    '.sp-clock.end b{color:#f7d878}',
    '.sp-steps{width:100%;max-width:24rem;margin:14px 0 0;display:flex;flex-direction:column;gap:10px}',
    '.sp-step{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border:1px solid rgba(255,255,255,.12);border-radius:16px;background:rgba(255,255,255,.06);color:#fff;text-align:left;font:inherit;cursor:pointer}',
    '.sp-step i{flex:none;width:40px;height:40px;border-radius:12px;background:rgba(255,255,255,.1);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:20px}',
    '.sp-step span{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}',
    '.sp-step strong{font:600 1rem/1.2 var(--hb-sans,system-ui)}.sp-step em{font-style:normal;font-size:.8rem;color:#c9bfff}',
    '.sp-step u{flex:none;text-decoration:none;padding:7px 12px;border-radius:999px;background:#f2c94c;color:#2b1d00;font:700 .8rem/1 var(--hb-sans,system-ui)}',
    '.sp-step.ok{border-color:rgba(127,220,191,.45);background:rgba(127,220,191,.1)}.sp-step.ok u{background:#7fdcbf;color:#053b2c}',
    '.sp-go{display:flex;align-items:center;justify-content:center;width:100%;max-width:24rem;min-height:52px;margin:18px 0 0;border:0;border-radius:16px;background:linear-gradient(180deg,#f7d878,#e8b93a);color:#2b1d00;font:700 1.05rem/1 var(--hb-sans,system-ui);cursor:pointer}',
    '.sp-sub{margin:10px 0 0;font-size:.86rem;line-height:1.45;color:#c9bfff;text-align:center;max-width:22rem}',
    '.sp-opt{display:flex;align-items:center;gap:12px;width:100%;max-width:24rem;margin:18px 0 0;padding:14px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);box-sizing:border-box;text-align:left;color:#fff;font:inherit;cursor:pointer}',
    '.sp-opt span{flex:1;display:flex;flex-direction:column;gap:3px}.sp-opt strong{font:600 .95rem/1.2 var(--hb-sans,system-ui)}.sp-opt em{font-style:normal;font-size:.8rem;color:#c9bfff;line-height:1.35}',
    '.sp-sw{flex:none;position:relative;width:48px;height:28px;border-radius:14px;background:rgba(255,255,255,.22);transition:background .2s}',
    '.sp-sw:after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:transform .2s}',
    '.sp-opt.on .sp-sw{background:#7fdcbf}.sp-opt.on .sp-sw:after{transform:translateX(20px)}',
    '.sp-end{margin:12px 0 0;padding:8px;border:0;background:none;color:#c9bfff;font:600 .85rem/1 var(--hb-sans,system-ui);text-decoration:underline;cursor:pointer}',
    '.sp-burst{position:absolute;inset:0;pointer-events:none;overflow:hidden}',
    '.sp-burst i{position:absolute;top:30%;left:50%;width:8px;height:12px;border-radius:2px;animation:sp-cf 1.6s cubic-bezier(.2,.7,.4,1) forwards}',
    '@keyframes sp-cf{from{transform:translate(0,0) rotate(0)}to{transform:translate(var(--x),var(--y)) rotate(540deg);opacity:0}}',
    // the floating clock while a sprint runs
    '.sp-pill{position:fixed;left:50%;top:calc(var(--hb-head-h,env(safe-area-inset-top,0px)) + 10px);z-index:10055;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:7px 14px 7px 8px;border:0;border-radius:999px;',
    'background:#1a1440;color:#fff;box-shadow:0 8px 22px rgba(20,14,50,.4),0 0 0 2px rgba(242,201,76,.65);font:700 .9rem/1 var(--hb-label,var(--hb-sans,system-ui));font-variant-numeric:tabular-nums;cursor:pointer;animation:sp-pin .4s cubic-bezier(.2,1.4,.4,1) both;-webkit-tap-highlight-color:transparent}',
    '.sp-pill svg{width:26px;height:26px;transform:rotate(-90deg)}.sp-pill em{font-style:normal;font-weight:600;font-size:.78rem;color:#c9bfff}',
    '.sp-pill.low{box-shadow:0 8px 22px rgba(20,14,50,.4),0 0 0 2px #ff8a7a}',
    '@keyframes sp-pin{from{transform:translate(-50%,-30px);opacity:0}}',
    'html.hb-deck-open .sp-pill{top:calc(env(safe-area-inset-top,0px) + 10px)}',
    // over the quiz and the word game: top right, clear of their close buttons and the question (owner, 2026-12-25)
    'html.qz-playing .sp-pill,body:has(.hbg-ov) .sp-pill{left:auto;right:14px;top:calc(env(safe-area-inset-top,0px) + 14px);transform:none;animation:none}',
    'body:has(.hbg-ov) .sp-pill{right:70px;z-index:2147483200}',
    'body:has(.sp-ov) .sp-pill,body:has(.rd-sheet-bg) .sp-pill{display:none}',
    // Home's invite card
    '.hm-card.hm-sprint{background:radial-gradient(120% 100% at 85% 0%,#3f2c8f 0%,#1d1650 55%,#0d0b22 100%)!important;color:#fff;border-color:transparent;gap:10px;padding:18px;position:relative;overflow:hidden}',
    '.hm-sprint .hm-card-t{color:#fff}.hm-sprint .hm-go{color:#f7d878}.hm-sprint .hm-sp-s{display:block;font-size:.88rem;line-height:1.45;color:#d6d0f5}',
    '.hm-sprint .sp-mini{align-self:center;position:relative;width:118px;height:118px;flex:none;margin:4px 0}',
    '.hm-sprint .sp-mini svg{width:100%;height:100%;transform:rotate(-90deg)}',
    '.hm-sprint .sp-mini b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 1.9rem/1 var(--hb-label,var(--hb-sans,system-ui));color:#fff}',
    '.hm-sprint .sp-mini .bg{stroke:rgba(255,255,255,.14)}.hm-sprint .sp-mini .fg{animation:sp-spin 5s linear infinite}',
    '@keyframes sp-spin{from{stroke-dashoffset:0}to{stroke-dashoffset:' + (2 * Math.PI * 50).toFixed(1) + '}}',
    '.hm-sprint .sp-row{display:flex;gap:8px;flex-wrap:wrap}',
    '.hm-sprint .sp-row span{padding:9px 14px;border-radius:999px;font:700 .85rem/1 var(--hb-sans,system-ui)}',
    '.hm-sprint .sp-later{position:absolute;top:12px;right:12px;padding:6px 10px;border:0;border-radius:999px;background:rgba(255,255,255,.1);color:#d6d0f5;font:600 .75rem/1 var(--hb-sans,system-ui);cursor:pointer}',
    '.hm-sprint .sp-row .a{background:#f2c94c;color:#2b1d00}.hm-sprint .sp-row .b{background:rgba(255,255,255,.12);color:#fff}',
    '@media (prefers-reduced-motion:reduce){.sp-ov,.sp-pill,.sp-burst i,.hm-sprint .sp-mini .fg{animation:none}}',
  ].join('');
  function css() { if (document.getElementById('sp-css')) return; var s = mk('style'); s.id = 'sp-css'; s.textContent = CSS; document.head.appendChild(s); }
  function ring(r, w, grad) {
    var c = 2 * Math.PI * r;
    return '<svg viewBox="0 0 ' + (2 * r + w) + ' ' + (2 * r + w) + '" aria-hidden="true">' +
      (grad ? '<defs><linearGradient id="spG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe28a"/><stop offset="1" stop-color="#f2a93c"/></linearGradient></defs>' : '') +
      '<circle class="bg" cx="' + (r + w / 2) + '" cy="' + (r + w / 2) + '" r="' + r + '" fill="none" stroke-width="' + w + '"/>' +
      '<circle class="fg" cx="' + (r + w / 2) + '" cy="' + (r + w / 2) + '" r="' + r + '" fill="none" stroke-width="' + w + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="0"/></svg>';
  }

  // ---------- the phone's own countdown (app 1.2.1+) ----------
  function nativeClock(op, s) {
    var label = s ? doneCount() + ' of 3 done' : '';
    try {
      var A = window.HBNative;
      if (A && typeof A.sprintStart === 'function') {
        if (op === 'start') A.sprintStart(s.end, label); else if (op === 'update') A.sprintUpdate(label); else A.sprintEnd();
      }
    } catch (e) { /* older app */ }
    try {
      var mh = window.webkit && webkit.messageHandlers && webkit.messageHandlers.hbSprint;
      if (mh) mh.postMessage({ op: op, end: s ? s.end : 0, done: s ? doneCount() : 0, total: 3 });
    } catch (e) { /* older app */ }
  }

  // ---------- the sprint ----------
  function state() { return get(KEY) || {}; }
  function running() { var s = state(); return s.end && !s.fin && Date.now() < s.end + 1500 ? s : null; }
  function start(end) {
    if (doneCount() === 3) return state();   // nothing left to race for today
    var now = Date.now(), e = +end;
    if (!(e - now > 20000 && e - now < LEN + 30000)) e = now + LEN;   // a push's own five minutes if they're still running
    var s = state(); s.start = now; s.end = e; s.date = ed(); s.fin = 0; s.at = 0; s.n0 = doneCount();
    put(KEY, s);
    use('timer_start');
    nativeClock('start', s);
    tick();
    return s;
  }
  function finish(why) {
    var s = state(); if (!s.end || s.fin) return;
    var n = doneCount(), took = Math.min(LEN, Date.now() - s.start);
    s.fin = Date.now(); s.n = n; s.took = took;
    if (n === 3 && !s.n0 && (!s.best || took < s.best)) { s.best = took; s.newBest = 1; } else s.newBest = 0;   // a best time only from a clean start
    put(KEY, s);
    nativeClock('end');
    use('timer_done');
    if (pill) { pill.remove(); pill = null; }
    if (why !== 'quit') openFinish(s);
  }
  var timerId = 0, lastDone = -1, pill = null;
  function tick() {
    clearTimeout(timerId);
    var s = running();
    if (!s) { if (pill) { pill.remove(); pill = null; } var st = state(); if (st.end && !st.fin) finish('time'); return; }
    var left = s.end - Date.now(), n = doneCount();
    if (n !== lastDone) { if (lastDone >= 0 && n > lastDone) { use('timer_step'); nativeClock('update', s); } lastDone = n; }
    if (n === 3) { finish('all'); return; }
    if (left <= 0) { finish('time'); return; }
    drawPill(s, left, n);
    if (ov && ov.upd) ov.upd(s, left, n);
    timerId = setTimeout(tick, 1000 - (Date.now() % 1000) + 20);
  }
  function drawPill(s, left, n) {
    if (ov) { if (pill) { pill.remove(); pill = null; } return; }
    css();
    if (!pill) {
      pill = mk('button', 'sp-pill'); pill.type = 'button';
      pill.innerHTML = ring(10, 4, false) + '<span></span><em></em>';
      pill.querySelector('.bg').setAttribute('stroke', 'rgba(255,255,255,.18)');
      pill.querySelector('.fg').setAttribute('stroke', '#f2c94c');
      pill.addEventListener('click', function () { tap(); open(); });
      document.body.appendChild(pill);
    }
    var c = 2 * Math.PI * 10;
    pill.querySelector('.fg').setAttribute('stroke-dashoffset', (c * (1 - left / (s.end - s.start))).toFixed(1));
    pill.querySelector('span').textContent = mmss(left);
    pill.querySelector('em').textContent = n + '/3';
    pill.setAttribute('aria-label', 'Sprint: ' + mmss(left) + ' left, ' + n + ' of 3 done. Open the sprint.');
    pill.classList.toggle('low', left < 60000);
  }

  // ---------- joining the 9 AM push ----------
  function joined() { try { var v = localStorage.getItem(OPT); return auto() ? v !== '0' : v === '1'; } catch (e) { return false; } }
  function setJoined(on) {
    try { localStorage.setItem(OPT, on ? '1' : '0'); } catch (e) { /* ignore */ }
    use(on ? 'timer_join' : 'timer_leave');
    if (dev()) post({ event: 'timer_state', deviceId: dev(), on: !!on });
    if (on) { document.dispatchEvent(new CustomEvent('hb:engaged')); sendToken(); }
    document.dispatchEvent(new CustomEvent('hb:sprint'));
  }
  // iPhone 1.2.1+: the Live Activity push-to-start token, so the 09:00 push can start the lock-screen clock by itself
  function sendToken() {
    try {
      var mh = window.webkit && webkit.messageHandlers && webkit.messageHandlers.hbSprint;
      if (!mh || !joined() || !dev()) return;
      var p = mh.postMessage({ op: 'token' });
      if (p && p.then) p.then(function (t) {
        if (!t || typeof t !== 'string') return;
        var had; try { had = localStorage.getItem(LAT); } catch (e) { had = ''; }
        if (had === t) return;
        post({ event: 'timer_lat', deviceId: dev(), token: t });
        try { localStorage.setItem(LAT, t); } catch (e) { /* retry next launch */ }
      }).catch(function () {});
    } catch (e) { /* older app */ }
  }
  function optRow() {
    var b = mk('button', 'sp-opt' + (joined() ? ' on' : '')); b.type = 'button';
    var t = mk('span');
    t.appendChild(mk('strong', '', 'Every day at ' + when()));
    t.appendChild(mk('em', '', native() ? 'A push starts your five minutes, with the clock counting down on your lock screen.' : 'Get the app and a morning push starts your five minutes.'));
    b.appendChild(t); b.appendChild(mk('i', 'sp-sw'));
    b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', joined() ? 'true' : 'false');
    b.addEventListener('click', function () {
      tap();
      if (!native()) { location.href = '/app?src=sprint'; return; }
      var on = !joined(); setJoined(on); b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
      if (window.HBToast) HBToast(on ? '\u23F1 See you at ' + when() + ' tomorrow' : 'The morning sprint is off');
    });
    return b;
  }

  // ---------- the screen ----------
  var ov = null, prev = null;
  function close() { if (!ov) return; ov.remove(); ov = null; document.removeEventListener('keydown', esc); if (prev && prev.focus) try { prev.focus(); } catch (e) { /* gone */ } tick(); }
  function esc(e) { if (e.key === 'Escape') close(); }
  function shell(label) {
    css(); if (ov) ov.remove();
    prev = document.activeElement;
    ov = mk('div', 'sp-ov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', label);
    var x = mk('button', 'sp-x', '\u00D7'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', close);
    ov.appendChild(x);
    document.addEventListener('keydown', esc);
    document.body.appendChild(ov);
    if (pill) { pill.remove(); pill = null; }
    return ov;
  }
  function open() {
    use('timer_open');
    var s = running();
    shell('The 5-minute sprint');
    ov.appendChild(mk('p', 'sp-k', 'THE 5-MINUTE SPRINT'));
    var h = mk('h2', 'sp-h', s ? 'Keep going' : 'Five minutes for today');
    ov.appendChild(h);
    var clock = mk('div', 'sp-clock'); clock.innerHTML = ring(R, 14, true) + '<b><span>5:00</span><small>MINUTES</small></b>';
    ov.appendChild(clock);
    var list = mk('div', 'sp-steps');
    STEPS.forEach(function (st) {
      var b = mk('button', 'sp-step'); b.type = 'button'; b.dataset.step = st.id;
      var i = mk('i', '', st.icon), t = mk('span'); t.appendChild(mk('strong', '', st.name)); t.appendChild(mk('em', '', st.est));
      b.appendChild(i); b.appendChild(t); b.appendChild(mk('u', '', 'Go'));
      b.addEventListener('click', function () { tap(); if (!running()) start(); close(); st.go(); });
      list.appendChild(b);
    });
    ov.appendChild(list);
    var go = mk('button', 'sp-go'); go.type = 'button';
    ov.appendChild(go);
    var sub = mk('p', 'sp-sub');
    ov.appendChild(sub);
    if (native() || !s) ov.appendChild(optRow());
    var quit = mk('button', 'sp-end', 'End the sprint'); quit.type = 'button';
    quit.addEventListener('click', function () { finish('quit'); close(); });
    ov.appendChild(quit);
    function paint(s2, left, n) {
      var fg = clock.querySelector('.fg');
      var frac = s2 ? left / (s2.end - s2.start) : 1;
      fg.setAttribute('stroke-dashoffset', (CIRC * (1 - frac)).toFixed(1));
      clock.querySelector('span').textContent = mmss(s2 ? left : LEN);
      clock.classList.toggle('end', !!s2 && left < 60000);
      [].forEach.call(list.children, function (b, k) {
        var ok = STEPS[k].done(); b.classList.toggle('ok', ok); b.querySelector('u').textContent = ok ? '\u2713 Done' : 'Go';
      });
      if (s2) {
        var nx = STEPS.filter(function (x) { return !x.done(); })[0];
        go.textContent = nx ? 'Next: ' + nx.name.replace('Swipe today\u2019s brief', 'the brief').replace('Take the quiz', 'the quiz').replace('Play The Hour Word', 'The Hour Word') + ' \u2192' : 'All done!';
        go.onclick = function () { tap(); close(); if (nx) nx.go(); };
        sub.textContent = n + ' of 3 done. The clock keeps running while you read.';
        quit.style.display = '';
      } else if (n === 3) {
        go.textContent = 'Back to today';
        go.onclick = function () { tap(); close(); };
        sub.textContent = 'You\u2019ve done all three today. ' + (state().best ? 'Your best: ' + mmss(state().best) + '. ' : '') + 'Beat it tomorrow at 9.';
        quit.style.display = 'none';
      } else {
        go.textContent = 'Start the 5 minutes';
        go.onclick = function () { tap(); var s3 = start(); h.textContent = 'Go!'; paint(s3, s3.end - Date.now(), doneCount()); };
        var st0 = state();
        sub.textContent = (st0.best ? 'Your best: all three in ' + mmss(st0.best) + '.' : 'The brief, the quiz and the word. Can you do all three before the clock runs out?');
        quit.style.display = 'none';
      }
    }
    ov.upd = paint;
    paint(s, s ? s.end - Date.now() : LEN, doneCount());
    if (s) tick();
    try { go.focus({ preventScroll: true }); } catch (e) { /* ok */ }
  }
  function openFinish(s) {
    shell('Sprint finished');
    var all = s.n === 3;
    ov.appendChild(mk('p', 'sp-k', all ? 'SPRINT DONE' : 'TIME\u2019S UP'));
    ov.appendChild(mk('h2', 'sp-h', all ? (s.newBest ? 'A new best: ' + mmss(s.took) + '!' : 'All three in ' + mmss(s.took)) : s.n + ' of 3 done'));
    var clock = mk('div', 'sp-clock end'); clock.innerHTML = ring(R, 14, true) + '<b><span>' + (all ? '\u2713' : mmss(0)) + '</span><small>' + (all ? 'DONE' : 'TIME') + '</small></b>';
    clock.querySelector('.fg').setAttribute('stroke-dashoffset', all ? '0' : CIRC.toFixed(1));
    ov.appendChild(clock);
    if (all) {
      var burst = mk('div', 'sp-burst'), cols = ['#f2c94c', '#7fdcbf', '#b9acff', '#ff8fc4', '#ffffff'];
      for (var i = 0; i < 36; i++) { var c = mk('i'); var a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 220; c.style.cssText = '--x:' + Math.cos(a) * d + 'px;--y:' + (Math.sin(a) * d + 160) + 'px;background:' + cols[i % cols.length] + ';animation-delay:' + (Math.random() * .2) + 's'; burst.appendChild(c); }
      ov.appendChild(burst);
    }
    var list = mk('div', 'sp-steps');
    STEPS.forEach(function (st) {
      var ok = st.done(), b = mk('button', 'sp-step' + (ok ? ' ok' : '')); b.type = 'button';
      var t = mk('span'); t.appendChild(mk('strong', '', st.name)); t.appendChild(mk('em', '', ok ? 'Done' : 'Still waiting for you'));
      b.appendChild(mk('i', '', st.icon)); b.appendChild(t); b.appendChild(mk('u', '', ok ? '\u2713' : 'Go'));
      b.addEventListener('click', function () { tap(); close(); if (!ok) st.go(); });
      list.appendChild(b);
    });
    ov.appendChild(list);
    var go = mk('button', 'sp-go', all ? 'Back to today' : 'Finish them off'); go.type = 'button';
    go.addEventListener('click', function () { tap(); close(); if (!all) { var nx = STEPS.filter(function (x) { return !x.done(); })[0]; if (nx) nx.go(); } });
    ov.appendChild(go);
    if (native() && !joined()) { ov.appendChild(mk('p', 'sp-sub', 'Make it a habit: a push at ' + when() + ' starts the clock for you.')); ov.appendChild(optRow()); }
    else ov.appendChild(mk('p', 'sp-sub', joined() ? 'See you at ' + when() + ' tomorrow.' : 'Same time tomorrow?'));
  }

  // ---------- Home's invite (apps only, until they choose) ----------
  function card() {
    var chose; try { chose = localStorage.getItem(OPT) !== null; } catch (e) { chose = true; }
    var wait = get('hb-sprint-later');
    if (!native() || auto() || chose || (wait && Date.now() - wait < 3 * 864e5)) return startCard();   // 1.2.1+: already on, no invite
    css();
    var b = mk('div', 'hm-card hm-sprint');
    b.appendChild(mk('span', 'hm-tag hm-tag-gold', 'New · The 9 AM sprint'));
    b.appendChild(mk('span', 'hm-card-t', 'Five minutes at 9 AM'));
    b.appendChild(mk('span', 'hm-sp-s', 'A push starts the clock: swipe the brief, take the quiz, play the word. Beat your best time.'));
    var m = mk('span', 'sp-mini'); m.innerHTML = ring(50, 9, true) + '<b>5:00</b>';
    m.querySelector('.fg').setAttribute('stroke-dasharray', (2 * Math.PI * 50 * 0.25).toFixed(1) + ' ' + (2 * Math.PI * 50 * 0.75).toFixed(1));
    m.querySelector('.fg').setAttribute('stroke', 'url(#spG)');
    b.appendChild(m);
    var row = mk('span', 'sp-row'), a = mk('span', 'a', 'Join at 9 AM'), c = mk('span', 'b', 'Try it now');
    a.setAttribute('role', 'button'); a.tabIndex = 0; c.setAttribute('role', 'button'); c.tabIndex = 0;
    a.addEventListener('click', function (e) { e.stopPropagation(); tap(); setJoined(true); if (window.HBToast) HBToast('\u23F1 You\u2019re in. See you at 9 AM.'); });
    c.addEventListener('click', function (e) { e.stopPropagation(); tap(); open(); });
    row.appendChild(a); row.appendChild(c); b.appendChild(row);
    var later = mk('button', 'sp-later', 'Not now'); later.type = 'button';
    later.addEventListener('click', function (e) { e.stopPropagation(); put('hb-sprint-later', Date.now()); use('timer_card_later'); b.remove(); });
    b.appendChild(later);
    return b;
  }

  // Everyone else (joined already, on the website, or "not now"): the sprint as a card in Today's mix, in its place after
  // The Hour Word (owner, 2026-12-25). It shows the time left while one runs, and steps aside once all three are done.
  function startCard() {
    var s = running(), n = doneCount();
    if (!s && n === 3) return null;
    css();
    var b = mk('button', 'hm-card hm-sprint'); b.type = 'button';
    b.appendChild(mk('span', 'hm-tag hm-tag-gold', s ? 'Sprint running' : 'The 5-minute sprint'));
    b.appendChild(mk('span', 'hm-card-t', s ? mmss(s.end - Date.now()) + ' left' : 'Five minutes for today'));
    var best = state().best;
    b.appendChild(mk('span', 'hm-sp-s', s ? n + ' of 3 done. Keep going.' : 'Swipe the brief, take the quiz, play the word before the clock runs out.' + (best ? ' Your best: ' + mmss(best) + '.' : '')));
    var m = mk('span', 'sp-mini'); m.innerHTML = ring(50, 9, true) + '<b>' + (s ? mmss(s.end - Date.now()) : '5:00') + '</b>';
    m.querySelector('.fg').setAttribute('stroke-dasharray', (2 * Math.PI * 50 * 0.25).toFixed(1) + ' ' + (2 * Math.PI * 50 * 0.75).toFixed(1));
    m.querySelector('.fg').setAttribute('stroke', 'url(#spG)');
    b.appendChild(m);
    b.appendChild(mk('span', 'hm-go', s ? 'Back to your sprint' : 'Start the 5 minutes'));
    b.addEventListener('click', function () { tap(); open(); });
    return b;
  }

  window.HBSprint = { open: open, card: card, joined: joined, setJoined: setJoined, running: function () { return !!running(); } };

  // ?timer=1 (the push, the countdown notification, the Live Activity): start the clock and show it
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('timer')) {
      var src = q.get('src') || '';
      if (src === 'push-timer-n') post({ event: 'push_open', deviceId: dev(), kind: 'timer', platform: 'android' });
      if (src === 'live-activity') post({ event: 'push_open', deviceId: dev(), kind: 'timer', platform: 'ios' });
      q.delete('timer'); q.delete('end'); q.delete('src');
      var e = new URLSearchParams(location.search).get('end');
      history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + location.hash);
      setTimeout(function () { if (!running()) start(e); open(); }, 700);
    } else {
      var st = state();
      if (running()) setTimeout(tick, 400);
      else if (st.end && !st.fin && Date.now() - st.end < 30 * 60000) setTimeout(function () { finish('time'); }, 900);
      else if (st.end && !st.fin) { st.fin = Date.now(); put(KEY, st); nativeClock('end'); }
    }
  } catch (e) { /* no sprint */ }
  if (native()) {
    try {
      var A = Capacitor.Plugins && Capacitor.Plugins.App;
      if (A && A.getInfo) A.getInfo().then(function (i) {
        var v = i && i.version ? String(i.version) : '';
        if (v && v !== appVer()) { try { localStorage.setItem('hb-app-ver', v); } catch (e) { /* ignore */ } document.dispatchEvent(new CustomEvent('hb:sprint')); }
      }).catch(function () {});
    } catch (e) { /* older shell */ }
    setTimeout(sendToken, 2500);
  }
  document.addEventListener('hb:read', function () { if (running()) tick(); });
  document.addEventListener('hb:games', function () { if (running()) tick(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && state().end && !state().fin) tick(); });
})();

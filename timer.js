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
  var KEY = 'hb-sprint-v1', OPT = 'hb-sprint-opt', LAT = 'hb-sprint-lat', R = 92, CIRC = 2 * Math.PI * R;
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
  // ---------- the reader's own sprint (owner, 2026-12-26: "customisation ... 5 min timer increase or decrease and set a time
  // for the sprint") ----------
  // Length 3-10 minutes (hb-sprint-len), time of day (hb-sprint-at, 'HH:MM'), and whether a finished step moves on to the next
  // one by itself (hb-sprint-auto, on unless '0'). The server knows the time and length (timer_state): the 07:30 / 09:00 push
  // keeps starting the sprint at its own time; another time comes from a local notification on the phone (id 8302).
  var LEN_KEY = 'hb-sprint-len', AT_KEY = 'hb-sprint-at', AUTO_KEY = 'hb-sprint-auto', MINS = [3, 4, 5, 6, 7, 8, 10], LOCAL_ID = 8302;
  var DEF = 10;   // minutes unless the reader picks another (owner, 2026-12-30: "load by default with a 10 min timer"; it was 5); same in api/_kit.js SPRINT_DEF
  function mins() { var m = 0; try { m = parseInt(localStorage.getItem(LEN_KEY), 10); } catch (e) { /* default */ } return MINS.indexOf(m) >= 0 ? m : DEF; }
  function len() { return mins() * 60000; }
  function name() { return 'The ' + mins() + '-minute sprint'; }
  function defAt() { return auto() ? '07:30' : '09:00'; }
  function at() { var t = ''; try { t = localStorage.getItem(AT_KEY) || ''; } catch (e) { /* default */ } return /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : defAt(); }
  function custom() { return at() !== defAt(); }
  function hm12(t) { var p = t.split(':'), h = +p[0]; return (h % 12 || 12) + (p[1] === '00' ? '' : ':' + p[1]) + (h < 12 ? ' AM' : ' PM'); }
  function when() { return hm12(at()); }
  function words() { return ['', '', '', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', '', 'Ten'][mins()] + ' minutes'; }
  function autoNext() { try { return localStorage.getItem(AUTO_KEY) !== '0'; } catch (e) { return true; } }
  function LNP() { try { return (native() && Capacitor.Plugins && Capacitor.Plugins.LocalNotifications) || null; } catch (e) { return null; } }
  function toast(m) { if (window.HBToast) HBToast(m); }
  function post(body) { try { fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(function () {}); } catch (e) { /* offline */ } }
  function ed() { var el = document.querySelector('[data-edition-date]'); return el ? el.getAttribute('data-edition-date') : ''; }
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  // ---------- today's three steps ----------
  function readBase() { var st = get('hb-read-v1') || {}, d = ed(); return !!(d && (st.d || []).indexOf(d) >= 0); }
  // Opening the cards marks the day read (mobile.js), but in a sprint the brief counts once the last card is reached
  // (hb:deck-end, kept as .re), unless it was already read before the sprint began (owner: "daily cards finished").
  function readDone() {
    if (!readBase()) return false;
    var s = get(KEY) || {}, d = ed();
    if (s.re === d) return true;
    if (s.end && !s.fin && s.date === d && !s.r0) return false;
    return true;
  }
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
    // settings under the daily switch (Customise)
    '.sp-set{width:100%;max-width:24rem;display:flex;flex-direction:column;align-items:center}',
    '.sp-cust{margin:8px 0 0;padding:8px 12px;border:0;background:none;color:#c9bfff;font:600 .85rem/1.2 var(--hb-sans,system-ui);cursor:pointer}',
    '.sp-cust:after{content:"";display:inline-block;width:6px;height:6px;margin:0 0 2px 8px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .2s}',
    '.sp-cust.open:after{transform:rotate(-135deg);margin-bottom:-2px}',
    '.sp-panel{width:100%;margin:4px 0 0;padding:4px 14px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);box-sizing:border-box;animation:sp-in .22s ease both}',
    '.sp-panel[hidden]{display:none}',
    '.sp-prow{display:flex;align-items:center;gap:12px;width:100%;padding:12px 0;border:0;border-top:1px solid rgba(255,255,255,.08);background:none;color:#fff;font:inherit;text-align:left;box-sizing:border-box}',
    '.sp-prow:first-child{border-top:0}.sp-prow>span:first-child{flex:1;display:flex;flex-direction:column;gap:3px}',
    '.sp-prow strong{font:600 .95rem/1.2 var(--hb-sans,system-ui)}.sp-prow em{font-style:normal;font-size:.78rem;color:#c9bfff;line-height:1.35}',
    '.sp-step-n{flex:none;display:flex;align-items:center;gap:4px}',
    '.sp-step-n button{width:34px;height:34px;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;font:600 1.15rem/1 var(--hb-sans,system-ui);cursor:pointer}',
    '.sp-step-n button:disabled{opacity:.35}.sp-step-n b{min-width:56px;text-align:center;font:700 .95rem/1 var(--hb-label,var(--hb-sans,system-ui));font-variant-numeric:tabular-nums}',
    '.sp-time{flex:none;padding:8px 10px;border:1px solid rgba(255,255,255,.2);border-radius:10px;background:rgba(255,255,255,.08);color:#fff;font:600 1rem/1.2 var(--hb-sans,system-ui);color-scheme:dark}',
    '.sp-tog{cursor:pointer}.sp-tog.on .sp-sw{background:#7fdcbf}.sp-tog.on .sp-sw:after{transform:translateX(20px)}',
    '.sp-reset{display:block;margin:2px auto 8px;padding:8px;border:0;background:none;color:#c9bfff;font:600 .8rem/1 var(--hb-sans,system-ui);text-decoration:underline;cursor:pointer}',
    // the bar that moves on to the next step
    '.sp-hand{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);z-index:2147483300;display:flex;align-items:center;gap:10px;max-width:30rem;margin:0 auto;padding:12px 12px 14px 16px;border-radius:18px;overflow:hidden;',
    'background:#1a1440;color:#fff;box-shadow:0 14px 36px rgba(20,14,50,.45),0 0 0 1.5px rgba(242,201,76,.55);font-family:var(--hb-sans,system-ui);animation:sp-up .32s cubic-bezier(.2,.9,.3,1.1) both}',
    '@keyframes sp-up{from{transform:translateY(130%)}}',
    '.sp-hand-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.sp-hand-t strong{font:700 .95rem/1.2 var(--hb-sans,system-ui);color:#7fdcbf}.sp-hand-t em{font-style:normal;font-size:.84rem;color:#d6d0f5}',
    '.sp-hand button{flex:none;min-height:40px;padding:0 16px;border:0;border-radius:999px;font:700 .9rem/1 var(--hb-sans,system-ui);cursor:pointer}',
    '.sp-hand-s{background:rgba(255,255,255,.1);color:#fff}.sp-hand-g{background:#f2c94c;color:#2b1d00}',
    '.sp-hand-bar{position:absolute;left:0;bottom:0;height:3px;width:100%;background:#f2c94c;transform-origin:left;transform:scaleX(0)}',
    '.sp-hand.auto .sp-hand-bar{animation:sp-fill linear forwards}@keyframes sp-fill{to{transform:scaleX(1)}}',
    // rating and feedback on the finish screen
    '.sp-rate{display:flex;align-items:center;gap:12px;width:100%;max-width:24rem;margin:16px 0 0;padding:12px 14px;border:1px solid rgba(242,201,76,.35);border-radius:16px;background:rgba(242,201,76,.08);color:#fff;text-align:left;font:inherit;cursor:pointer;box-sizing:border-box}',
    '.sp-rate i{font-style:normal;font-size:22px}.sp-rate span{flex:1;display:flex;flex-direction:column;gap:2px}.sp-rate strong{font:600 .95rem/1.2 var(--hb-sans,system-ui)}.sp-rate em{font-style:normal;font-size:.78rem;color:#c9bfff}',
    '.sp-rate u{text-decoration:none;padding:7px 14px;border-radius:999px;background:#f2c94c;color:#2b1d00;font:700 .8rem/1 var(--hb-sans,system-ui)}',
    '.sp-fb{width:100%;max-width:24rem;margin:16px 0 0;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);box-sizing:border-box;text-align:center}',
    '.sp-fb-q{margin:2px 0 10px;font:600 .92rem/1.3 var(--hb-sans,system-ui);color:#fff}',
    '.sp-fb-row{display:flex;justify-content:center;gap:10px}',
    '.sp-fb-m{flex:1;max-width:6.5rem;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;border:1px solid rgba(255,255,255,.12);border-radius:14px;background:rgba(255,255,255,.04);color:#fff;font:inherit;cursor:pointer}',
    '.sp-fb-m span{font-size:26px;line-height:1}.sp-fb-m small{font-size:.74rem;color:#c9bfff}.sp-fb-m.on{border-color:#f2c94c;background:rgba(242,201,76,.14)}',
    '.sp-fb-more{display:flex;gap:8px;margin:10px 0 2px}.sp-fb-more[hidden]{display:none}',
    '.sp-fb-in{flex:1;min-width:0;padding:10px 12px;border:1px solid rgba(255,255,255,.2);border-radius:12px;background:rgba(255,255,255,.08);color:#fff;font:16px/1.2 var(--hb-sans,system-ui)}',
    '.sp-fb-in::placeholder{color:#a89fd6}',
    '.sp-fb-send{flex:none;padding:0 16px;border:0;border-radius:12px;background:#f2c94c;color:#2b1d00;font:700 .9rem/1 var(--hb-sans,system-ui);cursor:pointer}',
    '@media (prefers-reduced-motion:reduce){.sp-ov,.sp-pill,.sp-burst i,.hm-sprint .sp-mini .fg,.sp-hand,.sp-panel{animation:none}}',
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
    if (!(e - now > 20000 && e - now < 10 * 60000 + 30000)) e = now + len();   // a push's own minutes if they're still running
    var s = state(); s.start = now; s.end = e; s.date = ed(); s.fin = 0; s.at = 0; s.r0 = readBase() ? 1 : 0;   // read before the sprint: that step is already done
    s.n0 = 0; put(KEY, s); s.n0 = doneCount();
    seen = {}; STEPS.forEach(function (x) { if (x.done()) seen[x.id] = 1; });
    put(KEY, s);
    use('timer_start');
    nativeClock('start', s);
    tick();
    return s;
  }
  function finish(why) {
    var s = state(); if (!s.end || s.fin) return;
    var n = doneCount(), took = Math.min(s.end - s.start, Date.now() - s.start);
    s.fin = Date.now(); s.n = n; s.took = took;
    if (n === 3 && !s.n0 && (!s.best || took < s.best)) { s.best = took; s.newBest = 1; } else s.newBest = 0;   // a best time only from a clean start
    put(KEY, s);
    nativeClock('end');
    use('timer_done');
    if (pill) { pill.remove(); pill = null; }
    dropHand();
    if (why === 'all') afterBusy(3200, function () { clearStage(); setTimeout(function () { openFinish(state()); }, 250); });   // the word's own win first, then the sprint's
    else if (why !== 'quit') openFinish(s);
  }
  // Something of the step's own still on screen (a badge, a streak, a sheet): wait for it to go
  function busy() { return !!document.querySelector('.qz-cele, .rd-sheet-bg, .hb-you:not([hidden]), .sp-ov'); }
  function afterBusy(ms, f) {
    var t0 = Date.now();
    (function wait() { if (Date.now() - t0 < ms || (busy() && Date.now() - t0 < 20000)) setTimeout(wait, 300); else f(); })();
  }
  // ---------- moving on (owner, 2026-12-26: "automatically track completion of an activity ... so either it pops open or
  // takes the user to the next activity") ----------
  // A step done mid-sprint: once its own ending has been seen (the last card, the score), a small bar at the bottom names
  // the next step and goes there by itself after 4 seconds (or on Go). "Stay" keeps the reader where they are; the pill's
  // clock carries on. With auto-advance off (Customise), the bar just waits for Go.
  var hand = null, handT = 0, seen = null;
  function dropHand() { clearTimeout(handT); if (hand) { hand.remove(); hand = null; } }
  function clearStage() {
    try { if (window.HBCards && HBCards.isOpen && HBCards.isOpen()) HBCards.close({ keep: true }); } catch (e) { /* ignore */ }
    try { if (document.documentElement.classList.contains('qz-playing') && window.HBQuizClose) HBQuizClose(); } catch (e) { /* ignore */ }
    var gx = document.querySelector('.hbg-ov:not(.out) .hbg-x'); if (gx) gx.click();
  }
  function short(n) { return { read: 'the brief', quiz: 'the quiz', word: 'The Hour Word' }[n] || n; }
  function handoff() {
    var just = null, nx = STEPS.filter(function (x) { return !x.done(); })[0];
    if (!seen) { seen = {}; }
    STEPS.forEach(function (x) { if (x.done() && !seen[x.id]) { just = x; seen[x.id] = 1; } });
    if (!nx) return;
    dropHand();
    afterBusy(just && just.id === 'read' ? 1200 : 2600, function () {
      var s = running(); if (!s || nx.done()) return;
      css(); use('timer_auto');
      hand = mk('div', 'sp-hand'); hand.setAttribute('role', 'status');
      var t = mk('span', 'sp-hand-t');
      t.appendChild(mk('strong', '', '\u2713 ' + (just ? short(just.id).replace(/^t/, 'T') : 'Step') + ' done'));
      t.appendChild(mk('em', '', 'Next: ' + short(nx.id) + ' \u00B7 ' + mmss(s.end - Date.now()) + ' left'));
      var stay = mk('button', 'sp-hand-s', 'Stay'), go = mk('button', 'sp-hand-g', 'Go'); stay.type = go.type = 'button';
      var bar = mk('i', 'sp-hand-bar');
      hand.appendChild(t); hand.appendChild(stay); hand.appendChild(go); hand.appendChild(bar);
      function move() { dropHand(); clearStage(); setTimeout(function () { if (running()) nx.go(); }, 280); }
      go.addEventListener('click', function () { tap(); move(); });
      stay.addEventListener('click', function () { tap(); dropHand(); });
      document.body.appendChild(hand);
      if (autoNext()) { bar.style.animationDuration = '4s'; hand.classList.add('auto'); handT = setTimeout(function () { if (hand && !busy()) move(); else if (hand) hand.classList.remove('auto'); }, 4000); }
    });
  }
  var timerId = 0, lastDone = -1, pill = null;
  function tick() {
    clearTimeout(timerId);
    var s = running();
    if (!s) { if (pill) { pill.remove(); pill = null; } var st = state(); if (st.end && !st.fin) finish('time'); return; }
    var left = s.end - Date.now(), n = doneCount();
    if (n !== lastDone) { if (lastDone >= 0 && n > lastDone) { use('timer_step'); nativeClock('update', s); if (n < 3) handoff(); } lastDone = n; }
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
    tellServer();
    syncLocal();
    if (on) { document.dispatchEvent(new CustomEvent('hb:engaged')); sendToken(); }
    document.dispatchEvent(new CustomEvent('hb:sprint'));
  }
  function tellServer() { if (dev()) post({ event: 'timer_state', deviceId: dev(), on: joined(), at: custom() ? at() : '', m: mins() === DEF ? '' : mins() }); }
  // Another time than the push's own: a daily local notification on the phone at that time; tapping it starts the sprint
  function syncLocal() {
    var L = LNP(); if (!L) return;
    var want = joined() && custom(), t = at().split(':');
    var p = Promise.resolve(L.cancel({ notifications: [{ id: LOCAL_ID }] })).catch(function () {});
    if (!want) return;
    p.then(function () { return L.checkPermissions(); }).then(function (r) {
      if (r && r.display === 'granted') return true;
      if (r && r.display === 'denied') return false;
      return L.requestPermissions().then(function (x) { return x && x.display === 'granted'; });
    }).then(function (ok) {
      if (!ok) { toast('Allow notifications for The Hour Brief to get your sprint at ' + when()); return; }
      var ch = L.createChannel ? Promise.resolve(L.createChannel({ id: 'sprint-time', name: 'Your sprint time', importance: 4, description: 'Starts your sprint at the time you chose' })).catch(function () {}) : Promise.resolve();
      return ch.then(function () {
        return L.schedule({ notifications: [{ id: LOCAL_ID, title: 'Your ' + mins() + '-minute sprint \u23F1', body: 'Tap to start the clock: the brief, the quiz and The Hour Word.',
          channelId: 'sprint-time', isExactNotification: false, schedule: { on: { hour: +t[0], minute: +t[1], second: 0 }, allowWhileIdle: true }, extra: { url: '/?timer=1&src=local-timer', time: at() } }] });
      });
    }).catch(function () {});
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
  // Under the daily switch, a quiet "Customise" link opens the length, the time and auto-advance in place (apps only)
  function settings() {
    var wrap = mk('div', 'sp-set');
    wrap.appendChild(optRow());
    if (!native()) return wrap;
    var link = mk('button', 'sp-cust', 'Customise: ' + mins() + ' min \u00B7 ' + when()); link.type = 'button';
    var box = mk('div', 'sp-panel'); box.hidden = true;
    link.addEventListener('click', function () { tap(); box.hidden = !box.hidden; link.classList.toggle('open', !box.hidden); if (!box.hidden) { use('timer_custom'); draw(); } });
    function save(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
    function changed() {
      link.textContent = 'Customise: ' + mins() + ' min \u00B7 ' + when();
      var r = wrap.querySelector('.sp-opt'); if (r) wrap.replaceChild(optRow(), r);
      tellServer(); syncLocal();
      if (ov && ov.upd && !running() && ov.dataset.kind === 'start') {
        var k = ov.querySelector('.sp-k'), hh = ov.querySelector('.sp-h');
        if (k) k.textContent = name().toUpperCase(); if (hh) hh.textContent = words() + ' for today';
        ov.upd(null, len(), doneCount());
      }
      document.dispatchEvent(new CustomEvent('hb:sprint'));
    }
    function draw() {
      box.textContent = '';
      // length
      var r1 = mk('div', 'sp-prow'), l1 = mk('span'); l1.appendChild(mk('strong', '', 'Length')); l1.appendChild(mk('em', '', 'How long the clock runs'));
      var st = mk('span', 'sp-step-n'), minus = mk('button', '', '\u2212'), val = mk('b', '', mins() + ' min'), plus = mk('button', '', '+');
      minus.type = plus.type = 'button'; minus.setAttribute('aria-label', 'Shorter'); plus.setAttribute('aria-label', 'Longer');
      function bump(d) { var i = MINS.indexOf(mins()) + d; if (i < 0 || i >= MINS.length) return; tap(); save(LEN_KEY, MINS[i] === DEF ? null : String(MINS[i])); val.textContent = mins() + ' min'; minus.disabled = mins() === MINS[0]; plus.disabled = mins() === MINS[MINS.length - 1]; changed(); }
      minus.addEventListener('click', function () { bump(-1); }); plus.addEventListener('click', function () { bump(1); });
      minus.disabled = mins() === MINS[0]; plus.disabled = mins() === MINS[MINS.length - 1];
      st.appendChild(minus); st.appendChild(val); st.appendChild(plus);
      r1.appendChild(l1); r1.appendChild(st); box.appendChild(r1);
      // time (needs the phone's own notifications for any time but the push's)
      if (LNP()) {
        var r2 = mk('label', 'sp-prow'), l2 = mk('span'); l2.appendChild(mk('strong', '', 'Time')); l2.appendChild(mk('em', '', 'When your daily sprint starts'));
        var tin = mk('input'); tin.type = 'time'; tin.value = at(); tin.className = 'sp-time';
        tin.addEventListener('change', function () { if (!/^\d\d:\d\d$/.test(tin.value)) return; save(AT_KEY, tin.value === defAt() ? null : tin.value); if (!joined()) setJoined(true); changed(); toast('\u23F1 Your sprint is set for ' + when()); });
        r2.appendChild(l2); r2.appendChild(tin); box.appendChild(r2);
      }
      // moving on by itself
      var r3 = mk('button', 'sp-prow sp-tog' + (autoNext() ? ' on' : '')), l3 = mk('span'); r3.type = 'button';
      l3.appendChild(mk('strong', '', 'Go to the next one by itself')); l3.appendChild(mk('em', '', 'When you finish a step, the next opens in a few seconds'));
      r3.appendChild(l3); r3.appendChild(mk('i', 'sp-sw'));
      r3.setAttribute('role', 'switch'); r3.setAttribute('aria-checked', autoNext() ? 'true' : 'false');
      r3.addEventListener('click', function () { tap(); var on = !autoNext(); save(AUTO_KEY, on ? null : '0'); r3.classList.toggle('on', on); r3.setAttribute('aria-checked', on ? 'true' : 'false'); });
      box.appendChild(r3);
      if (custom() || mins() !== DEF) {
        var rs = mk('button', 'sp-reset', 'Back to ' + hm12(defAt()) + ', ' + DEF + ' minutes'); rs.type = 'button';
        rs.addEventListener('click', function () { tap(); save(AT_KEY, null); save(LEN_KEY, null); changed(); draw(); });
        box.appendChild(rs);
      }
    }
    wrap.appendChild(link); wrap.appendChild(box);
    return wrap;
  }
  function optRow() {
    var b = mk('button', 'sp-opt' + (joined() ? ' on' : '')); b.type = 'button';
    var t = mk('span');
    t.appendChild(mk('strong', '', 'Every day at ' + when()));
    t.appendChild(mk('em', '', native() ? (custom() ? 'A notification at that time starts your ' : 'A push starts your ') + words().toLowerCase() + ', with the clock counting down on your lock screen.' : 'Get the app and a morning push starts your ' + words().toLowerCase() + '.'));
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
    shell(name());
    ov.appendChild(mk('p', 'sp-k', name().toUpperCase()));
    var h = mk('h2', 'sp-h', s ? 'Keep going' : words() + ' for today');
    ov.appendChild(h);
    var clock = mk('div', 'sp-clock'); clock.innerHTML = ring(R, 14, true) + '<b><span>' + mmss(len()) + '</span><small>MINUTES</small></b>';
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
    ov.dataset.kind = 'start';
    if (native() || !s) ov.appendChild(settings());
    var quit = mk('button', 'sp-end', 'End the sprint'); quit.type = 'button';
    quit.addEventListener('click', function () { finish('quit'); close(); });
    ov.appendChild(quit);
    function paint(s2, left, n) {
      var fg = clock.querySelector('.fg');
      var frac = s2 ? left / (s2.end - s2.start) : 1;
      fg.setAttribute('stroke-dashoffset', (CIRC * (1 - frac)).toFixed(1));
      clock.querySelector('span').textContent = mmss(s2 ? left : len());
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
        sub.textContent = 'You\u2019ve done all three today. ' + (state().best ? 'Your best: ' + mmss(state().best) + '. ' : '') + 'Beat it tomorrow at ' + when() + '.';
        quit.style.display = 'none';
      } else {
        go.textContent = 'Start the ' + mins() + ' minutes';
        go.onclick = function () { tap(); var s3 = start(); h.textContent = 'Go!'; paint(s3, s3.end - Date.now(), doneCount()); };
        var st0 = state();
        sub.textContent = (st0.best ? 'Your best: all three in ' + mmss(st0.best) + '.' : 'The brief, the quiz and the word. Can you do all three before the clock runs out?');
        quit.style.display = 'none';
      }
    }
    ov.upd = paint;
    paint(s, s ? s.end - Date.now() : len(), doneCount());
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
    // repeat it (owner: "after completing it, it should ask for repeat setup and customisation primarily")
    if (native()) { ov.appendChild(mk('p', 'sp-sub', joined() ? 'Same time tomorrow? Your sprint repeats every day at ' + when() + '.' : 'Make it a habit: ' + (custom() ? 'a notification' : 'a push') + ' at ' + when() + ' starts the clock for you.')); ov.appendChild(settings()); }
    else ov.appendChild(mk('p', 'sp-sub', 'Same time tomorrow?'));
    // then, now and then, one of: rate the app, or how was it (never both, never the first thing)
    var ask = rateDue(all) ? rateRow() : fbDue() ? fbRow(s) : null;
    if (ask) ov.appendChild(ask);
  }
  // ---------- feedback and rating ----------
  // Feedback: after the 1st finished sprint, then every 4th, at most once a day, and never again after 3 answers.
  // Rating: in the apps, after a sprint with all three done, from the 2nd finish on, only while Home's rating ask (hb-rate-v1,
  // home.js) hasn't been answered and hasn't asked in 3 weeks. It's its own row, not tied to the feedback answer (store rules).
  var FB = 'hb-sprint-fb';
  function fbState() { return get(FB) || { fin: 0, ans: 0, last: '' }; }
  function countFinish() { var f = fbState(), d = new Date().toISOString().slice(0, 10); if (f.cnt !== d) { f.fin = (f.fin || 0) + 1; f.cnt = d; put(FB, f); } return f; }
  function fbDue() { var f = countFinish(), d = new Date().toISOString().slice(0, 10); return (f.ans || 0) < 3 && f.last !== d && f.shown !== d && (f.fin === 1 || f.fin % 4 === 0); }
  function rateDue(all) {
    if (!all || !native()) return false;
    try { if (!(Capacitor.Plugins && Capacitor.Plugins.InAppReview)) return false; } catch (e) { return false; }
    var f = countFinish(), r = get('hb-rate-v1') || {};
    return f.fin >= 2 && !r.done && !f.rated && Date.now() - (r.t || 0) > 21 * 864e5;
  }
  function rateRow() {
    var r = get('hb-rate-v1') || {}; r.t = Date.now(); r.n = (r.n || 0) + 1; put('hb-rate-v1', r);
    var f = fbState(); f.rated = 1; put(FB, f);
    var b = mk('button', 'sp-rate'); b.type = 'button';
    var t = mk('span'); t.appendChild(mk('strong', '', 'Enjoying your mornings?')); t.appendChild(mk('em', '', 'A rating helps other readers find The Hour Brief.'));
    b.appendChild(mk('i', '', '\u2B50')); b.appendChild(t); b.appendChild(mk('u', '', 'Rate'));
    b.addEventListener('click', function () {
      tap(); use('timer_rate');
      var x = get('hb-rate-v1') || {}; x.done = true; put('hb-rate-v1', x);
      try { var p = Capacitor.Plugins.InAppReview.requestReview(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* the store decides */ }
      b.remove();
    });
    return b;
  }
  function fbRow(s) {
    var f = fbState(); f.shown = new Date().toISOString().slice(0, 10); put(FB, f);
    var box = mk('div', 'sp-fb');
    box.appendChild(mk('p', 'sp-fb-q', 'How was today\u2019s sprint?'));
    var row = mk('div', 'sp-fb-row'), mood = 0;
    [['\uD83D\uDE15', 'Not great'], ['\uD83D\uDE42', 'Good'], ['\uD83E\uDD29', 'Loved it']].forEach(function (m, i) {
      var b = mk('button', 'sp-fb-m'); b.type = 'button'; b.setAttribute('aria-label', m[1]);
      b.appendChild(mk('span', '', m[0])); b.appendChild(mk('small', '', m[1]));
      b.addEventListener('click', function () {
        tap(); mood = i + 1;
        [].forEach.call(row.children, function (c, k) { c.classList.toggle('on', k === i); });
        more.hidden = false; inp.placeholder = mood === 3 ? 'What did you like? (optional)' : 'What would make it better? (optional)';
      });
      row.appendChild(b);
    });
    box.appendChild(row);
    var more = mk('div', 'sp-fb-more'); more.hidden = true;
    var inp = mk('input'); inp.type = 'text'; inp.maxLength = 280; inp.className = 'sp-fb-in';
    var send = mk('button', 'sp-fb-send', 'Send'); send.type = 'button';
    send.addEventListener('click', function () {
      if (!mood) return;
      tap(); use('timer_fb');
      if (dev()) post({ event: 'sprint_fb', deviceId: dev(), mood: mood, text: inp.value || '', m: mins(), at: at(), n: s && s.n || 0, pf: native() ? platform() : 'web' });
      var x = fbState(); x.ans = (x.ans || 0) + 1; x.last = new Date().toISOString().slice(0, 10); put(FB, x);
      box.textContent = ''; box.appendChild(mk('p', 'sp-fb-q', 'Thank you! We read every one.'));
    });
    more.appendChild(inp); more.appendChild(send);
    box.appendChild(more);
    return box;
  }

  // ---------- Home's invite (apps only, until they choose) ----------
  function card() {
    var chose; try { chose = localStorage.getItem(OPT) !== null; } catch (e) { chose = true; }
    var wait = get('hb-sprint-later');
    if (!native() || auto() || chose || (wait && Date.now() - wait < 3 * 864e5)) return startCard();   // 1.2.1+: already on, no invite
    css();
    var b = mk('div', 'hm-card hm-sprint');
    b.appendChild(mk('span', 'hm-tag hm-tag-gold', 'New · The 9 AM sprint'));
    b.appendChild(mk('span', 'hm-card-t', words() + ' at 9 AM'));
    b.appendChild(mk('span', 'hm-sp-s', 'A push starts the clock: swipe the brief, take the quiz, play the word. Beat your best time.'));
    var m = mk('span', 'sp-mini'); m.innerHTML = ring(50, 9, true) + '<b>' + mins() + ':00</b>';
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
    b.appendChild(mk('span', 'hm-tag hm-tag-gold', s ? 'Sprint running' : name()));
    b.appendChild(mk('span', 'hm-card-t', s ? mmss(s.end - Date.now()) + ' left' : words() + ' for today'));
    var best = state().best;
    b.appendChild(mk('span', 'hm-sp-s', s ? n + ' of 3 done. Keep going.' : 'Swipe the brief, take the quiz, play the word before the clock runs out.' + (best ? ' Your best: ' + mmss(best) + '.' : '')));
    var m = mk('span', 'sp-mini'); m.innerHTML = ring(50, 9, true) + '<b>' + (s ? mmss(s.end - Date.now()) : mmss(len())) + '</b>';
    m.querySelector('.fg').setAttribute('stroke-dasharray', (2 * Math.PI * 50 * 0.25).toFixed(1) + ' ' + (2 * Math.PI * 50 * 0.75).toFixed(1));
    m.querySelector('.fg').setAttribute('stroke', 'url(#spG)');
    b.appendChild(m);
    b.appendChild(mk('span', 'hm-go', s ? 'Back to your sprint' : 'Start the ' + mins() + ' minutes'));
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
  document.addEventListener('hb:deck-end', function () { var s = state(), d = ed(); if (d && s.re !== d) { s.re = d; put(KEY, s); } if (running()) tick(); });
  // the phone's own sprint-time notification (syncLocal) opens the sprint
  try { var L0 = LNP(); if (L0 && L0.addListener) L0.addListener('localNotificationActionPerformed', function (a) { if (a && a.notification && a.notification.id === LOCAL_ID) location.assign('/?timer=1&src=local-timer'); }); } catch (e) { /* older app */ }
  document.addEventListener('hb:games', function () { if (running()) tick(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && state().end && !state().fin) tick(); });
})();

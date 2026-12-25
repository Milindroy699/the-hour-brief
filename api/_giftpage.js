// The Christmas gift page (/g/<code>, 2026-12-25): "<Name> sent you a gift". A wrapped present under falling snow; a tap
// unwraps it (the lid flies off, confetti) into what the gift is: the 7-minute morning brief, the audio, the quiz and
// The Hour Word. Then: open today's brief, get the app, and send a gift on to someone else.
// The unwrap tap (not the page view, so link previews and bots never count) tells api/_gift.js, which counts the friend
// and pushes the sender once.
const { SITE_URL, CANON, esc } = require('./_edition');

function giftPage(g, code) {
  const name = (g && g.name) || '';
  const who = name || 'A friend';
  const title = `${who} sent you a gift 🎁`;
  const desc = 'Tap to unwrap: a free 7-minute morning brief on AI, business and markets, a daily quiz and a word game.';
  const image = `${CANON}/api/og?${new URLSearchParams({ type: 'gift', name }).toString()}`;
  const land = `${SITE_URL}/g/${code}`;
  const q = `gift=${code}&src=gift`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="${esc(desc)}">
<meta property="og:site_name" content="The Hour Brief">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(land)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
<meta name="theme-color" content="#0b0a1c">
<link rel="icon" href="/brand/logo-256.png">
<style>
*{box-sizing:border-box}
html{background:#0b0a1c;color-scheme:dark}
body{margin:0;min-height:100vh;min-height:100dvh;font:16px/1.5 -apple-system,system-ui,"Segoe UI",sans-serif;color:#f3f0ff;overflow-x:hidden;
  background:radial-gradient(120% 70% at 50% 0%,#2a1f5c 0%,#140f33 45%,#0b0a1c 100%)}
.sky{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:0}
.fl{position:absolute;top:-12px;border-radius:50%;background:#fff;opacity:.8;animation:fall linear infinite}
@keyframes fall{to{transform:translate3d(var(--dx),110vh,0)}}
.hill{position:fixed;left:-10%;right:-10%;bottom:-60px;height:140px;border-radius:50% 50% 0 0;background:linear-gradient(#e9e6f7,#cfc9ea);opacity:.10;z-index:0}
main{position:relative;z-index:1;max-width:440px;margin:0 auto;padding:calc(18px + env(safe-area-inset-top)) 22px calc(28px + env(safe-area-inset-bottom));text-align:center}
.brand{display:inline-flex;align-items:center;gap:8px;font-weight:700;font-size:14px;letter-spacing:.02em;color:#cfc6ff;text-decoration:none}
.brand img{width:26px;height:26px;border-radius:7px}
.kick{margin:26px 0 6px;font-size:12px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#f2c94c}
h1{margin:0;font:600 clamp(30px,8.6vw,40px)/1.1 Georgia,"Times New Roman",serif;letter-spacing:-.01em}
.sub{margin:10px auto 0;max-width:330px;color:#c9c2ee;font-size:15px}
/* the present */
.stage{position:relative;height:270px;margin:22px auto 6px;width:240px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.gift{position:absolute;left:20px;right:20px;bottom:16px;height:230px;animation:bob 2.4s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(-8px) rotate(-1.2deg)}}
.box{position:absolute;left:12px;right:12px;bottom:0;height:140px;border-radius:0 0 14px 14px;background:linear-gradient(135deg,#c2332c,#8f221d);box-shadow:0 22px 40px rgba(0,0,0,.45),inset 0 -10px 0 rgba(0,0,0,.12)}
.box:before,.lid:before{content:"";position:absolute;top:0;bottom:0;left:50%;width:34px;margin-left:-17px;background:linear-gradient(90deg,#e8b93a,#f7d878 50%,#e8b93a)}
.box:after{content:"";position:absolute;left:0;right:0;top:46px;height:0}
.lid{position:absolute;left:0;right:0;bottom:134px;height:52px;border-radius:12px;background:linear-gradient(135deg,#e04a41,#b02c25);box-shadow:0 6px 0 rgba(0,0,0,.18);transform-origin:50% 100%}
.bow{position:absolute;left:50%;bottom:44px;width:0;height:0}
.bow i{position:absolute;bottom:0;width:58px;height:44px;border:12px solid #f2c94c;border-radius:50% 50% 50% 50%/60% 60% 40% 40%}
.bow i:nth-child(1){right:-2px;transform:rotate(-28deg);transform-origin:100% 100%}
.bow i:nth-child(2){left:-2px;transform:rotate(28deg);transform-origin:0 100%}
.bow b{position:absolute;left:-13px;bottom:-6px;width:26px;height:22px;border-radius:9px;background:#f7d878}
.tag{position:absolute;right:-6px;bottom:70px;padding:5px 10px 5px 14px;border-radius:6px 10px 10px 6px;background:#fdf8e8;color:#5b3e96;font:700 13px/1.2 -apple-system,system-ui,sans-serif;transform:rotate(9deg);box-shadow:0 6px 14px rgba(0,0,0,.3)}
.tag:before{content:"";position:absolute;left:5px;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:#c9c2ee}
.glow{position:absolute;left:50%;bottom:0;width:260px;height:60px;margin-left:-130px;border-radius:50%;background:radial-gradient(closest-side,rgba(242,201,76,.35),transparent);filter:blur(4px)}
.stage.shake .gift{animation:shake .5s ease-in-out}
@keyframes shake{20%{transform:rotate(-5deg)}40%{transform:rotate(5deg)}60%{transform:rotate(-4deg)}80%{transform:rotate(3deg)}}
.stage.open .lid{animation:lidoff .9s cubic-bezier(.2,.7,.3,1) forwards}
@keyframes lidoff{to{transform:translate(90px,-220px) rotate(38deg);opacity:0}}
.stage.open .gift{animation:none}
.stage.open .box{animation:boxgo .7s .45s ease-in forwards}
@keyframes boxgo{to{transform:scale(.6) translateY(40px);opacity:0}}
.burst{position:absolute;left:50%;top:50%;width:0;height:0}
.burst i{position:absolute;width:9px;height:14px;border-radius:2px;opacity:0}
.stage.open .burst i{animation:pop 1.3s cubic-bezier(.15,.7,.3,1) forwards}
@keyframes pop{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--r))}}
.btn{display:block;width:100%;margin:12px 0 0;padding:15px 18px;border:0;border-radius:14px;font:700 17px/1.2 -apple-system,system-ui,sans-serif;text-decoration:none;text-align:center;cursor:pointer}
.btn.gold{background:linear-gradient(180deg,#f7d878,#e8b93a);color:#2b1d00;box-shadow:0 10px 26px rgba(232,185,58,.28)}
.btn.vio{background:#7c5cff;color:#fff}
.btn.ghost{background:rgba(255,255,255,.07);color:#efeaff;border:1px solid rgba(255,255,255,.14)}
.hint{margin:10px 0 0;color:#a99fd8;font-size:13px}
/* inside */
#in{display:none}
body.opened #out{display:none}
body.opened #in{display:block;animation:rise .6s ease-out both}
@keyframes rise{from{opacity:0;transform:translateY(18px)}}
.big{font-size:54px;line-height:1;margin-top:20px}
.cards{display:grid;gap:10px;margin:20px 0 4px;text-align:left}
.c{display:flex;gap:12px;align-items:center;padding:13px 14px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09);animation:rise .5s ease-out both}
.c:nth-child(1){animation-delay:.15s}.c:nth-child(2){animation-delay:.3s}.c:nth-child(3){animation-delay:.45s}.c:nth-child(4){animation-delay:.6s}
.c span{flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;font-size:22px;background:rgba(124,92,255,.22)}
.c b{display:block;font-size:15.5px}
.c small{display:block;color:#c9c2ee;font-size:13.5px;line-height:1.35}
.free{margin:12px 0 4px;color:#f2c94c;font-weight:700;font-size:14px}
.count{margin:18px 0 0;padding:10px 12px;border-radius:12px;background:rgba(242,201,76,.10);color:#f7e3a1;font-size:14px}
.fwd{margin-top:26px;padding:18px 16px;border-radius:18px;background:linear-gradient(160deg,rgba(124,92,255,.22),rgba(194,51,44,.16));border:1px solid rgba(255,255,255,.1)}
.fwd h2{margin:0;font:600 21px/1.2 Georgia,serif}
.fwd p{margin:6px 0 2px;color:#c9c2ee;font-size:14px}
.alt{margin:12px 0 0;color:#c9c2ee;font-size:14px;line-height:1.6}.alt a{color:#d9cfff;text-decoration:underline}
.foot{margin-top:22px;color:#8d84bd;font-size:12px}
.foot a{color:#b4a2ff}
@media (prefers-reduced-motion:reduce){.fl,.gift{animation:none!important}}
</style>
</head><body>
<div class="sky" id="sky" aria-hidden="true"></div><div class="hill" aria-hidden="true"></div>
<main>
  <a class="brand" href="/?${q}"><img src="/brand/logo-256.png" alt="" width="26" height="26">The Hour Brief</a>
  <section id="out">
    <p class="kick">A Christmas gift for you</p>
    <h1>${esc(who)} sent you a gift</h1>
    <p class="sub">Something for your mornings. Tap the present to unwrap it.</p>
    <div class="stage" id="stage" role="button" tabindex="0" aria-label="Unwrap your gift">
      <div class="glow"></div>
      <div class="gift">
        <div class="box"></div>
        <div class="lid"><div class="bow"><i></i><i></i><b></b></div></div>
        <div class="tag">To: you${name ? ` · From: ${esc(name)}` : ''}</div>
      </div>
      <div class="burst" id="burst"></div>
    </div>
    <button class="btn gold" id="unwrap" type="button">🎁 Unwrap my gift</button>
    <p class="hint">A free app for iPhone and Android. No sign-up.</p>
  </section>
  <section id="in" aria-live="polite">
    <div class="big" aria-hidden="true">✨</div>
    <p class="kick">Your gift from ${esc(who)}</p>
    <h1>The Hour Brief app, free for you</h1>
    <p class="sub">A smarter 7 minutes every morning: what moved in AI, business and markets, on your phone by 7 AM.</p>
    <a class="btn gold" id="go-app" href="/app?src=gift">📲 Get the free app</a>
    <p class="free">Free · no ads · no login · iPhone &amp; Android</p>
    <div class="cards">
      <div class="c"><span>📰</span><div><b>Ready by 7 AM</b><small>The day's stories in AI &amp; tech, business and markets, with a one-line takeaway each and a reminder at your time.</small></div></div>
      <div class="c"><span>🎧</span><div><b>Listen on the go</b><small>The whole brief as a short audio for your commute.</small></div></div>
      <div class="c"><span>🧠</span><div><b>The daily quiz</b><small>Five quick questions on the day's news. Build a streak.</small></div></div>
      <div class="c"><span>🔤</span><div><b>The Hour Word</b><small>The daily five-letter word game. Six tries.</small></div></div>
    </div>
    <p class="alt">Not on your phone? <a id="go-brief" href="/?${q}">Read today's brief on the web</a> · <a id="go-word" href="/?quiz=1&amp;g=word&amp;${q}">play The Hour Word</a></p>
    <p class="count" id="count" hidden></p>
    <div class="fwd">
      <h2>Pass the gift on 🎄</h2>
      <p>Send a gift to a friend who'd like a smarter morning.</p>
      <a class="btn ghost" id="go-fwd" href="/?gift=new&amp;src=gift-page">Send a gift to a friend</a>
    </div>
  </section>
  <p class="foot">The Hour Brief · <a href="/?${q}">thehourbrief.com</a></p>
</main>
<script>
(function () {
  var CODE = ${JSON.stringify(code)}, NAME = ${JSON.stringify(name)}, OPENS = ${JSON.stringify((g && g.opens) || 0)};
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // snow
  var sky = document.getElementById('sky');
  if (!reduce) for (var i = 0; i < 46; i++) {
    var f = document.createElement('i'), s = 2 + Math.random() * 4;
    f.className = 'fl';
    f.style.cssText = 'left:' + (Math.random() * 100) + '%;width:' + s + 'px;height:' + s + 'px;opacity:' + (.35 + Math.random() * .55) + ';animation-duration:' + (7 + Math.random() * 9) + 's;animation-delay:-' + (Math.random() * 14) + 's;--dx:' + (Math.random() * 60 - 30) + 'px';
    sky.appendChild(f);
  }
  function dev() {
    try {
      var d = localStorage.getItem('hb-device-id-v1');
      if (!d) { d = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('d' + Date.now() + Math.random().toString(36).slice(2)); localStorage.setItem('hb-device-id-v1', d); }
      return d;
    } catch (e) { return ''; }
  }
  var stage = document.getElementById('stage'), done = false;
  function unwrap() {
    if (done) return; done = true;
    var burst = document.getElementById('burst'), cols = ['#f2c94c', '#7c5cff', '#e04a41', '#ffffff', '#4fd1c5', '#ff9ad5'];
    for (var i = 0; i < 44; i++) {
      var p = document.createElement('i'), a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 170;
      p.style.cssText = 'background:' + cols[i % cols.length] + ';--x:' + Math.round(Math.cos(a) * r) + 'px;--y:' + Math.round(Math.sin(a) * r - 60) + 'px;--r:' + Math.round(Math.random() * 720 - 360) + 'deg;animation-delay:' + (.35 + Math.random() * .2) + 's';
      burst.appendChild(p);
    }
    stage.classList.add('shake');
    setTimeout(function () { stage.classList.remove('shake'); stage.classList.add('open'); }, reduce ? 0 : 480);
    setTimeout(function () { document.body.classList.add('opened'); window.scrollTo(0, 0); }, reduce ? 50 : 1550);
    try { localStorage.setItem('hb-gift-from', JSON.stringify({ c: CODE, t: Date.now() })); } catch (e) {}
    var d = dev();
    if (!d || !CODE) return;
    fetch('/api/league', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'gift', a: 'open', code: CODE, dev: d }) })
      .then(function (r) { return r.json(); }).then(function (j) {
        var n = OPENS + (j && j.fresh ? 1 : 0);
        if (j && !j.own && n >= 2 && NAME) {
          var c = document.getElementById('count');
          c.textContent = '🎁 ' + n + ' friends have unwrapped ' + NAME + '\u2019s gift. You\u2019re one of them.';
          c.hidden = false;
        }
      }).catch(function () {});
  }
  // The gift is the app (owner, 25 Dec): name the right store, and count the tap for this gift (growth / app-analytics).
  var ga = document.getElementById('go-app'), uaS = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(uaS)) ga.textContent = 'Download on the App Store';
  else if (/Android/.test(uaS)) ga.textContent = '▶ Get it on Google Play';
  ga.addEventListener('click', function () {
    var d = dev();
    if (!d || !CODE) return;
    try { fetch('/api/league', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'gift', a: 'app', code: CODE, dev: d }) }); } catch (e) {}
  });
  stage.addEventListener('click', unwrap);
  stage.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); unwrap(); } });
  document.getElementById('unwrap').addEventListener('click', unwrap);
  // on a phone with the app, the brief and the word open in the app (these links are claimed on the app's address)
  var ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod/.test(ua)) {
    ['go-brief', 'go-word', 'go-fwd'].forEach(function (id) {
      var a = document.getElementById(id); a.href = 'https://the-hour-brief.vercel.app' + a.getAttribute('href');
    });
  }
})();
</script>
</body></html>`;
}

module.exports = { giftPage };

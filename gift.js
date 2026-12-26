/* gift.js — "Gift The Hour Brief" (owner, 2026-12-25: "a campaign to refer or share hour brief with a friend …
 * christmas present as referral"). A reader wraps a gift link (/g/<code>) with their first name and sends it on
 * WhatsApp or anywhere. The friend gets a present to unwrap (api/_giftpage.js); every friend who unwraps it shows up
 * here as a present under the reader's tree, and the reader gets a push for a new one (api/_gift.js).
 *   HBGift.open()      the gift sheet: wrap a link, send it, see the presents under your tree
 *   HBGift.card()      Home's festive card in Today's mix (24 Dec – 6 Jan), or null outside the season
 *   ?gift=new / ?gift=me opens the sheet; ?gift=<CODE> (a friend's gift) is remembered so their first read counts
 * Kept on the device: hb-gift-v1 { code, name, url }; the server also maps the device to its code (gift:dev).
 */
(function () {
  'use strict';
  var KEY = 'hb-gift-v1', FROM = 'hb-gift-from', SITE = 'https://www.thehourbrief.com';
  var CODE_RE = /^[A-Z2-9]{6}$/;
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function use(f) { if (window.HBUse) window.HBUse(f); }
  function toast(m) { if (window.HBToast) window.HBToast(m); }
  function dev() {
    try {
      var d = localStorage.getItem('hb-device-id-v1');
      if (!d) { d = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('d' + Date.now() + Math.random().toString(36).slice(2)); localStorage.setItem('hb-device-id-v1', d); }
      return d;
    } catch (e) { return ''; }
  }
  function myName() { try { return (localStorage.getItem('hb-name-v1') || '').replace(/^"|"$/g, '').split(' ')[0]; } catch (e) { return ''; } }
  function istDate() { return new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10); }
  function season() { var d = istDate(); return d >= '2026-12-24' && d <= '2027-01-06'; }
  function api(body) {
    body.op = 'gift'; body.dev = dev();
    return fetch('/api/league', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && j.error) || 'Something went wrong.'); return j; }); });
  }
  function shareText(g) {
    return '\uD83C\uDF81 I\u2019m gifting you The Hour Brief app this Christmas: a free 7-minute morning brief on AI, business and markets on your phone, plus a daily quiz and a word game. Unwrap it and get the app here: ' + g.url;
  }

  // ---------- the look (kept here so the feature is one file) ----------
  var CSS = [
    '.gf-hero{position:relative;margin:-4px 0 14px;padding:18px 16px 16px;border-radius:20px;overflow:hidden;color:#fff;text-align:center;',
    'background:radial-gradient(120% 90% at 50% 0%,#3a2a7a 0%,#1a1440 60%,#0f0c26 100%)}',
    '.gf-hero h3{margin:8px 0 4px;font:600 1.3rem/1.2 var(--hb-serif,Georgia,serif)}',
    '.gf-hero p{margin:0;font-size:.9rem;line-height:1.45;color:#d6d0f5}',
    '.gf-snow{position:absolute;inset:0;pointer-events:none}',
    '.gf-snow i{position:absolute;top:-6px;width:4px;height:4px;border-radius:50%;background:#fff;opacity:.7;animation:gf-fall linear infinite}',
    '@keyframes gf-fall{to{transform:translateY(240px)}}',
    '.gf-box{position:relative;display:inline-block;width:64px;height:58px;margin-top:4px;animation:gf-bob 2.2s ease-in-out infinite}',
    '@keyframes gf-bob{50%{transform:translateY(-4px) rotate(-2deg)}}',
    '.gf-box b{position:absolute;left:5px;right:5px;bottom:0;height:36px;border-radius:0 0 6px 6px;background:linear-gradient(135deg,#c2332c,#8f221d)}',
    '.gf-box s{position:absolute;left:0;right:0;bottom:33px;height:14px;border-radius:4px;background:#e04a41}',
    '.gf-box b:after,.gf-box s:after{content:"";position:absolute;top:0;bottom:0;left:50%;width:10px;margin-left:-5px;background:#f2c94c}',
    '.gf-box u{position:absolute;bottom:45px;width:18px;height:13px;border:4px solid #f2c94c;border-radius:50%}',
    '.gf-box u:first-of-type{left:13px;transform:rotate(-24deg)}.gf-box u:last-of-type{right:13px;transform:rotate(24deg)}',
    // the tree scene (owner, 2026-12-25: "improve the messaging or imagery around the christmas tree … more beautiful")
    '.gf-scene{position:relative;margin:-4px 0 14px;border-radius:22px;overflow:hidden;color:#fff;text-align:center;',
    'background:radial-gradient(90% 70% at 50% 18%,#4a3797 0%,#241a58 45%,#100c2a 100%)}',
    '.gf-scene svg{display:block;width:100%;height:auto;max-height:260px}',
    '.gf-scene .gf-cap{position:relative;padding:0 16px 16px;margin-top:-6px}',
    '.gf-scene h3{margin:0 0 4px;font:600 1.32rem/1.2 var(--hb-serif,Georgia,serif)}',
    '.gf-scene p{margin:0;font-size:.9rem;line-height:1.45;color:#dcd6fb}',
    '.gf-fill{display:flex;align-items:center;gap:10px;justify-content:center;margin-top:10px;font-size:.8rem;color:#f7e3a1;font-weight:600}',
    '.gf-fill i{display:block;width:120px;height:6px;border-radius:6px;background:rgba(255,255,255,.14);overflow:hidden}',
    '.gf-fill i b{display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,#f2c94c,#ffe28a);transition:width .8s ease}',
    '.gf-brag{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;margin-top:12px;padding:0 20px;border:0;border-radius:999px;cursor:pointer;',
    'background:linear-gradient(180deg,#f7d878,#e8b93a);color:#2b1d00;font:700 .95rem/1 var(--hb-sans,system-ui);box-shadow:0 6px 18px rgba(242,201,76,.35)}',
    '.gf-brag[disabled]{opacity:.7}',
    // Top gifters board
    '.gf-lb{margin:20px 0 4px;padding:14px 14px 10px;border-radius:18px;border:1px solid var(--line);background:var(--paper)}',
    '.gf-lb h4{display:flex;align-items:center;gap:8px;margin:0;font:600 1.08rem/1.25 var(--hb-serif,Georgia,serif);color:var(--ink)}',
    '.gf-rk{display:table;margin:10px auto 0;padding:6px 12px;border:1px solid rgba(247,216,120,.45);border-radius:999px;background:rgba(247,216,120,.1);color:#f7d878;font:700 .8rem/1.2 var(--hb-sans,system-ui);cursor:pointer}',
    '.gf-lb h4 small{white-space:nowrap;margin-left:auto;font:600 .75rem/1 var(--hb-sans,system-ui);color:var(--ink-soft)}',
    '.gf-lb ol{list-style:none;margin:10px 0 0;padding:0}',
    '.gf-lb li{display:flex;align-items:center;gap:10px;min-height:40px;padding:0 10px;border-radius:12px;font:500 .95rem/1.2 var(--hb-sans,system-ui);color:var(--ink)}',
    '.gf-lb li+li{margin-top:2px}',
    '.gf-lb li.me{background:linear-gradient(90deg,rgba(242,201,76,.22),rgba(242,201,76,.06));font-weight:700}',
    '.gf-lb li.gap{min-height:18px;justify-content:center;color:var(--ink-soft);font-size:.8rem;letter-spacing:2px}',
    '.gf-lb .pl{width:26px;text-align:center;font:700 .9rem/1 var(--hb-sans,system-ui);color:var(--ink-soft)}',
    '.gf-lb .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.gf-lb .ct{display:inline-flex;align-items:center;gap:5px;font:700 .95rem/1 var(--hb-sans,system-ui)}',
    '.gf-lb .ct img{width:20px;height:auto}',
    '.gf-lb .nx{margin:8px 2px 2px;font-size:.85rem;line-height:1.4;color:var(--ink-soft)}',
    '.gf-lb .nx b{color:var(--ink)}',
    '.gf-lb.ld ol{opacity:.4}',
    '.gf-lb .pz{margin:10px 0 2px;padding:10px 12px;border-radius:12px;background:linear-gradient(90deg,rgba(242,201,76,.2),rgba(242,201,76,.06));font-size:.85rem;line-height:1.4;color:var(--ink)}',
    '.gf-tw{animation:gf-tw 1.8s ease-in-out infinite}',
    '@keyframes gf-tw{50%{opacity:.25}}',
    '.gf-ct{transform-box:fill-box;transform-origin:50% 100%;animation:gf-sway 4s ease-in-out infinite}',
    '@keyframes gf-sway{50%{transform:rotate(1.2deg)}}',
    '.gf-halo{animation:gf-halo 2.6s ease-in-out infinite}',
    '@keyframes gf-halo{50%{opacity:.35}}',
    '.gf-pr{transform-box:fill-box;transform-origin:50% 100%;animation:gf-prin .6s cubic-bezier(.2,1.5,.4,1) both}',
    '@keyframes gf-prin{from{transform:scale(0) translateY(-30px);opacity:0}}',
    '.gf-sf{animation:gf-sf linear infinite}',
    '@keyframes gf-sf{from{transform:translateY(-20px)}to{transform:translateY(240px)}}',
    '@media (prefers-reduced-motion:reduce){.gf-tw,.gf-ct,.gf-halo,.gf-sf,.gf-pr{animation:none}}',
    '.gf-lbl{display:block;margin:0 0 6px;font-size:.85rem;font-weight:600;color:var(--ink-soft)}',
    '.gf-in{width:100%;box-sizing:border-box;min-height:48px;padding:0 14px;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink);font:500 1rem/1 var(--hb-sans,system-ui)}',
    '.gf-err{margin:8px 0 0;color:#c2332c;font-size:.85rem}',
    '.gf-go{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;margin-top:12px;border:0;border-radius:14px;',
    'background:linear-gradient(180deg,#f7d878,#e8b93a);color:#2b1d00;font:700 1rem/1 var(--hb-sans,system-ui);text-decoration:none;cursor:pointer}',
    '.gf-go.wa{background:#25d366;color:#05371b}',
    '.gf-row{display:flex;gap:8px;margin-top:8px}',
    '.gf-row .rd-btn{flex:1;min-height:46px;display:inline-flex;align-items:center;justify-content:center}',
    '.gf-url{display:block;margin:2px 0 0;padding:11px 12px;border-radius:12px;background:var(--wash,rgba(124,92,255,.08));font:600 .92rem/1.2 var(--hb-sans,system-ui);color:var(--brand,#5b3e96);word-break:break-all}',
    '.gf-tree{margin:18px 0 4px;padding:14px;border-radius:16px;border:1px solid var(--line)}',
    '.gf-tree h4{margin:0 0 2px;font:600 1rem/1.3 var(--hb-sans,system-ui)}',
    '.gf-tree p{margin:0;font-size:.88rem;color:var(--ink-soft);line-height:1.45}',
    '.gf-gifts{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;font-size:26px;line-height:1}',
    '.gf-gifts span{display:inline-block;animation:gf-in .5s cubic-bezier(.2,1.4,.4,1) both}',
    '@keyframes gf-in{from{transform:scale(.2) translateY(10px);opacity:0}}',
    '.gf-gifts em{font-style:normal;font-size:.9rem;font-weight:700;color:var(--ink-soft);align-self:center}',
    '.gf-edit{margin-top:10px;padding:0;border:0;background:none;color:var(--brand,#5b3e96);font:600 .85rem/1.2 var(--hb-sans,system-ui);cursor:pointer;text-decoration:underline}',
    // Home's card in Today's mix
    '.hm-card.hm-gift{background:radial-gradient(120% 100% at 80% 0%,#3a2a7a 0%,#1a1440 55%,#0f0c26 100%)!important;color:#fff;position:relative;overflow:hidden}',
    '.hm-gift .hm-card-t{color:#fff}',
    '.hm-card.hm-gift{gap:10px;padding:18px;border-color:transparent}',
    '.hm-gift .gf-stage{flex:1;align-self:stretch;width:100%;display:flex;align-items:center;justify-content:center;min-height:110px}',
    '.hm-gift .gf-stage{gap:6px;align-items:flex-end;position:relative}',
    '.hm-gift .gf-stage:before{content:"";position:absolute;left:12%;right:12%;bottom:-4px;height:18px;border-radius:50%;background:rgba(244,241,255,.9);box-shadow:0 0 18px rgba(244,241,255,.35)}',
    '.gf-ht{position:relative;height:132px;width:auto;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35));transform-origin:50% 100%;animation:gf-sway2 4s ease-in-out infinite}',
    '.gf-hs{position:relative;height:96px;width:auto;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35));transform-origin:50% 100%;animation:gf-bob 2.6s ease-in-out infinite}',
    '@keyframes gf-sway2{50%{transform:rotate(1.5deg)}}',
    '.hm-gift .hm-gift-s{display:block;font-size:.88rem;line-height:1.45;color:#d6d0f5}',
    '.hm-gift .hm-go{color:#f7d878}',
    '.hm-gift .gf-snow i{opacity:.5}',
    // the floating gift (owner, 2026-12-25: "the gift box as a floating icon for the next couple of days")
    '.gf-fab{position:fixed;left:14px;bottom:calc(var(--hb-tab-h,0px) + 14px);z-index:9985;width:62px;height:62px;padding:0;border:0;border-radius:50%;cursor:pointer;',
    'background:radial-gradient(circle at 50% 30%,#3a2a7a,#14102e);box-shadow:0 10px 26px rgba(20,14,50,.38),0 0 0 3px rgba(242,201,76,.55);-webkit-tap-highlight-color:transparent;animation:gf-fabin .5s cubic-bezier(.2,1.4,.4,1) both}',
    '.gf-fg{position:absolute;left:50%;top:50%;width:40px;height:auto;margin:-19px 0 0 -20px;pointer-events:none;filter:drop-shadow(0 3px 4px rgba(0,0,0,.35));animation:gf-wig 3.2s ease-in-out infinite}',
    '.gf-fab:before{content:"";position:absolute;inset:-3px;border-radius:50%;border:3px solid rgba(242,201,76,.7);animation:gf-ring 2.4s ease-out infinite}',
    '.gf-fab{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}',
    '.gf-fab.drag{animation:none;transition:none;transform:scale(1.08);box-shadow:0 18px 36px rgba(20,14,50,.45),0 0 0 3px rgba(242,201,76,.8)}',
    '.gf-fab.snap{transition:left .28s cubic-bezier(.2,.9,.3,1.2),top .28s ease}',
    '.gf-fab.r .gf-fab-tip{left:auto;right:70px}.gf-fab.r .gf-fab-tip:before{left:auto;right:-5px;border-right:0;border-left:5px solid #1a1440}',
    '.gf-fab.r .gf-fab-x{right:auto;left:-6px}',
    '.gf-fab-x{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:2px solid var(--bg,#fff);background:#5b5670;color:#fff;font:700 12px/18px var(--hb-sans,system-ui);text-align:center}',
    '.gf-fab-tip{position:absolute;left:70px;top:50%;transform:translateY(-50%);white-space:nowrap;padding:8px 12px;border-radius:12px;background:#1a1440;color:#fff;font:600 .85rem/1.2 var(--hb-sans,system-ui);box-shadow:0 8px 20px rgba(20,14,50,.3);animation:gf-tip 5s ease both;pointer-events:none}',
    '.gf-fab-tip:before{content:"";position:absolute;left:-5px;top:50%;margin-top:-5px;border:5px solid transparent;border-left:0;border-right-color:#1a1440}',
    '@keyframes gf-fabin{from{transform:scale(0) rotate(-30deg)}}',
    '@keyframes gf-wig{0%,70%,100%{transform:rotate(0)}75%{transform:rotate(-12deg)}80%{transform:rotate(10deg)}85%{transform:rotate(-6deg)}90%{transform:rotate(3deg)}}',
    '@keyframes gf-ring{from{transform:scale(1);opacity:.9}to{transform:scale(1.45);opacity:0}}',
    '@keyframes gf-tip{0%{opacity:0;transform:translate(-6px,-50%)}8%,85%{opacity:1;transform:translate(0,-50%)}100%{opacity:0}}',
    'html.hb-deck-open .gf-fab,html.hb-quiz-page .gf-fab,html.hb-hub-open .gf-fab,html.hb-lock .gf-fab,html.hbg-lock .gf-fab,body:has(.rd-sheet-bg) .gf-fab,body:has(> .hb-getapp) .gf-fab,body:has(.hb-thnudge) .gf-fab,body:has(.hb-you) .gf-fab{display:none}',
    '@media (prefers-reduced-motion:reduce){.gf-snow i,.gf-box,.gf-fg,.gf-ht,.gf-hs,.gf-fab:before{animation:none}}',
  ].join('');
  function css() { if (document.getElementById('gf-css')) return; var s = mk('style'); s.id = 'gf-css'; s.textContent = CSS; document.head.appendChild(s); }
  function snow(host, n) {
    var w = mk('span', 'gf-snow'); w.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < n; i++) { var f = mk('i'); f.style.cssText = 'left:' + (Math.random() * 100) + '%;animation-duration:' + (5 + Math.random() * 6) + 's;animation-delay:-' + (Math.random() * 8) + 's;transform:scale(' + (.5 + Math.random()) + ')'; w.appendChild(f); }
    host.insertBefore(w, host.firstChild);
  }
  function clay(name, cls) { var i = mk('img', cls); i.src = '/brand/xmas/' + name + '.webp'; i.alt = ''; i.setAttribute('aria-hidden', 'true'); i.draggable = false; i.decoding = 'async'; return i; }
  function boxEl() { var b = mk('span', 'gf-box'); b.setAttribute('aria-hidden', 'true'); b.innerHTML = '<u></u><u></u><s></s><b></b>'; return b; }

  // ---------- the sheet ----------
  var bg = null, prev = null;
  function close() { if (!bg) return; bg.remove(); bg = null; document.removeEventListener('keydown', esc); if (prev && prev.focus) prev.focus(); }
  function esc(e) { if (e.key === 'Escape') close(); }
  function open(returnTo) {
    css(); close();
    prev = returnTo || document.activeElement;
    use('gift_open');
    bg = mk('div', 'rd-sheet-bg');
    var box = mk('div', 'rd-sheet gf-sheet');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Gift The Hour Brief');
    var body = mk('div');
    box.appendChild(body);
    var x = mk('button', 'rd-btn rd-close', 'Close'); x.type = 'button'; x.addEventListener('click', close);
    box.appendChild(x);
    bg.appendChild(box);
    bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(bg);
    draw(body);
  }
  // The tree scene: a night sky, snowy ground and falling snow in SVG around clay cut-outs (tools/social/xmas-art.mjs →
  // brand/xmas/*.webp; owner, 2026-12-25: "cut out the christmas tree pic just like the clay news images"). n clay presents
  // land on the snow, one per friend who unwrapped the gift (up to 9 drawn).
  var ART = '/brand/xmas/';
  var GIFTS = [['gift-red', 1.175], ['gift-green', 1.06], ['gift-gold', 0.94]];
  // [centre x, bottom y, width]; back row first so the front row overlaps it
  var SLOTS = [[112, 219, 40], [190, 219, 38], [84, 224, 32], [218, 224, 34], [150, 229, 30], [58, 228, 28], [244, 228, 28], [124, 233, 24], [178, 233, 24]];
  function treeSVG(n) {
    var o = ['<svg viewBox="0 0 300 240" role="img" aria-label="A Christmas tree with ' + n + (n === 1 ? ' present' : ' presents') + ' under it" xmlns="http://www.w3.org/2000/svg">',
      '<defs><radialGradient id="gfG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".85"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>',
      '<radialGradient id="gfW" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#ffd98a" stop-opacity=".28"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>',
      '<radialGradient id="gfS" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1a1440" stop-opacity=".45"/><stop offset="1" stop-color="#1a1440" stop-opacity="0"/></radialGradient></defs>'];
    // far stars
    for (var i = 0; i < 18; i++) o.push('<circle class="gf-tw" cx="' + (8 + (i * 53) % 290) + '" cy="' + (6 + (i * 37) % 90) + '" r="' + (i % 3 ? 0.8 : 1.3) + '" fill="#fff" style="animation-delay:-' + (i * 0.37).toFixed(2) + 's"/>');
    // warm glow behind the tree, snowy ground
    o.push('<ellipse cx="150" cy="130" rx="120" ry="104" fill="url(#gfW)"/>');
    o.push('<ellipse cx="150" cy="222" rx="150" ry="24" fill="#e9e6f7" opacity=".14"/><ellipse cx="150" cy="218" rx="128" ry="17" fill="#f4f1ff" opacity=".94"/>');
    o.push('<ellipse cx="150" cy="216" rx="46" ry="7" fill="url(#gfS)"/>');
    // the clay tree (194x300 art) with a halo on its star
    o.push('<circle class="gf-halo" cx="150" cy="38" r="24" fill="url(#gfG)"/>');
    o.push('<image class="gf-ct" href="' + ART + 'tree-bare.webp" x="85" y="18" width="130" height="201"/>');
    // clay presents
    for (var p = 0; p < Math.min(n, SLOTS.length); p++) {
      var sl = SLOTS[p], g = GIFTS[p % GIFTS.length], w = sl[2], h = Math.round(w / g[1]);
      o.push('<g class="gf-pr" style="animation-delay:' + (0.25 + p * 0.12).toFixed(2) + 's"><ellipse cx="' + sl[0] + '" cy="' + (sl[1] - 1) + '" rx="' + (w * 0.5) + '" ry="3" fill="url(#gfS)"/>' +
        '<image href="' + ART + g[0] + '.webp" x="' + (sl[0] - w / 2) + '" y="' + (sl[1] - h) + '" width="' + w + '" height="' + h + '"/></g>');
    }
    // falling snow in front
    for (var f = 0; f < 22; f++) o.push('<circle class="gf-sf" cx="' + ((f * 41 + 7) % 296) + '" cy="0" r="' + (f % 3 ? 1.4 : 2.2) + '" fill="#fff" opacity="' + (f % 2 ? .75 : .5) + '" style="animation-duration:' + (6 + (f % 5)) + 's;animation-delay:-' + ((f * 0.83) % 9).toFixed(2) + 's"/>');
    o.push('</svg>');
    return o.join('');
  }
  function scene(body, n, title, sub, fill) {
    var w = mk('div', 'gf-scene');
    w.innerHTML = treeSVG(n);
    var cap = mk('div', 'gf-cap');
    cap.appendChild(mk('h3', '', title));
    var p = mk('p', '', sub); cap.appendChild(p);
    if (fill) {
      var row = mk('div', 'gf-fill'), bar = mk('i'), b = mk('b');
      b.style.width = Math.min(100, Math.round(100 * n / 5)) + '%';
      bar.appendChild(b); row.appendChild(bar); row.appendChild(mk('span', '', n >= 5 ? 'Your tree is full! \uD83C\uDF89' : n + ' of 5 presents'));
      cap.appendChild(row);
    }
    w.appendChild(cap);
    body.insertBefore(w, body.firstChild);
    return { el: w, p: p };
  }
  function hero(body, title, sub) {
    var h = mk('div', 'gf-hero');
    h.appendChild(boxEl());
    h.appendChild(mk('h3', '', title));
    h.appendChild(mk('p', '', sub));
    snow(h, 18);
    body.appendChild(h);
  }
  function draw(body) {
    body.innerHTML = '';
    var g = get(KEY);
    if (!g || !g.code) return wrapForm(body, '');
    var last = +(get('hb-gift-last') || 0);
    var sc = scene(body, last, '\uD83C\uDF84 Your Christmas tree', 'Every friend who unwraps your gift puts a present under it.', true);
    bragBtn(sc, last, g);
    body.appendChild(mk('span', 'gf-lbl', 'Your gift link (from ' + g.name + ')'));
    body.appendChild(mk('span', 'gf-url', g.url.replace(/^https:\/\//, '')));
    var wa = mk('a', 'gf-go wa', 'Send on WhatsApp');
    wa.href = 'https://wa.me/?text=' + encodeURIComponent(shareText(g)); wa.target = '_blank'; wa.rel = 'noopener';
    wa.addEventListener('click', function () { use('gift_send_wa'); sent(); });
    body.appendChild(wa);
    var row = mk('div', 'gf-row');
    var sh = mk('button', 'rd-btn', 'Share\u2026'); sh.type = 'button';
    sh.addEventListener('click', function () { use('gift_send_share'); sent(); shareOut(g); });
    var cp = mk('button', 'rd-btn', 'Copy link'); cp.type = 'button';
    cp.addEventListener('click', function () { use('gift_send_copy'); sent(); copy(shareText(g)); });
    row.appendChild(sh); row.appendChild(cp);
    body.appendChild(row);
    var ed = mk('button', 'gf-edit', 'Change the name on the tag'); ed.type = 'button';
    ed.addEventListener('click', function () { body.innerHTML = ''; wrapForm(body, g.name); });
    body.appendChild(ed);
    board(body, g.code);
    api({ a: 'mine', code: g.code }).then(function (s) {
      var n = s.opens || 0, j = s.joined || 0;
      var sub = n ? (n === 1 ? 'A friend unwrapped your gift' : n + ' friends unwrapped your gift') + (j ? ', and ' + (j === 1 ? 'one now reads' : j + ' now read') + ' the brief' : '') + '. Thank you for sharing! \u2728'
        : 'Your tree is waiting for its first present. Send your gift to a friend who\u2019d love a smarter morning.';
      if (n !== last) { put('hb-gift-last', n); var fresh = scene(body, n, n ? '\uD83C\uDF84 ' + n + (n === 1 ? ' present' : ' presents') + ' under your tree' : '\uD83C\uDF84 Your Christmas tree', sub, true); sc.el.remove(); sc = fresh; }
      else { sc.el.querySelector('h3').textContent = n ? '\uD83C\uDF84 ' + n + (n === 1 ? ' present' : ' presents') + ' under your tree' : '\uD83C\uDF84 Your Christmas tree'; sc.p.textContent = sub; }
      if (s.name && s.name !== g.name) { g.name = s.name; put(KEY, g); }
      bragBtn(sc, n, g);
      rankPill(body);
    }).catch(function () { sc.p.textContent = 'Couldn\u2019t check right now. Your link still works.'; });
  }
  // ---------- share my full tree (owner, 2026-12-25: "when my tree is full, share my full christmas tree as status (X presents)
  // … gamification and social proof") ----------
  // A 1080x1920 status picture drawn here from the same clay art: the tree, a present per friend, the count, and the
  // reader's own gift link, so whoever sees the status can unwrap one and add another present.
  var FULL = 5;
  function bragBtn(sc, n, g) {
    if (n < FULL || !sc || !sc.el || sc.el.querySelector('.gf-brag')) return;
    var b = mk('button', 'gf-brag', '\uD83C\uDF84 Share my full tree'); b.type = 'button';
    b.addEventListener('click', function () {
      use('gift_tree_share');
      b.disabled = true; b.textContent = 'Preparing the picture\u2026';
      shareTree(n, g).then(function () { b.disabled = false; b.textContent = '\uD83C\uDF84 Share my full tree'; });
    });
    sc.el.querySelector('.gf-cap').appendChild(b);
  }
  function loadImg(src) {
    return new Promise(function (ok) {
      var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src;
      setTimeout(function () { ok(null); }, 3000);
    });
  }
  function treeAssets() {
    var fonts = (document.fonts && document.fonts.load)
      ? Promise.all([document.fonts.load('500 100px Newsreader'), document.fonts.load('700 40px "Space Grotesk"'), document.fonts.load('600 36px Inter')]).catch(function () { /* system fonts */ })
      : Promise.resolve();
    return Promise.all([fonts, loadImg('/brand/logo-256.png?v=hourglass'), loadImg(ART + 'tree-bare.webp')].concat(GIFTS.map(function (x) { return loadImg(ART + x[0] + '.webp'); })))
      .then(function (a) { return { logo: a[1], tree: a[2], gifts: a.slice(3) }; });
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function treeCard(n, g, A) {
    var W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var SANS = 'Inter, -apple-system, "Segoe UI", Roboto, sans-serif', LABEL = '"Space Grotesk", Inter, -apple-system, sans-serif', SERIF = 'Newsreader, Georgia, serif';
    // night sky
    var bg = x.createRadialGradient(W / 2, 520, 0, W / 2, 520, 1500);
    bg.addColorStop(0, '#4a3797'); bg.addColorStop(0.45, '#241a58'); bg.addColorStop(1, '#100c2a');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (var i = 0; i < 70; i++) { x.globalAlpha = i % 3 ? 0.5 : 0.85; x.fillStyle = '#fff'; x.beginPath(); x.arc(rnd() * W, 30 + rnd() * 1860, i % 3 ? 2 : 3.4, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    // brand row (WhatsApp covers roughly the top and bottom 220px)
    var by = 250, bx = 84;
    if (A.logo) { x.save(); rr(x, bx, by, 76, 76, 19); x.clip(); x.drawImage(A.logo, bx, by, 76, 76); x.restore(); bx += 100; }
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.font = '700 42px ' + LABEL; x.fillStyle = '#fff'; x.fillText('THE HOUR', bx, by + 54);
    x.fillStyle = '#b9acff'; x.fillText('BRIEF', bx + x.measureText('THE HOUR ').width, by + 54);
    // headline
    x.textAlign = 'center';
    x.font = '700 30px ' + LABEL; var tag = myRank && myRank <= 10 ? 'TOP GIFTER  #' + myRank : 'MY CHRISTMAS TREE', tw = x.measureText(tag).width + 56;
    x.fillStyle = 'rgba(242,201,76,0.18)'; rr(x, (W - tw) / 2, 410, tw, 58, 29); x.fill();
    x.fillStyle = '#f7d878'; x.fillText(tag, W / 2, 450);
    x.font = '500 104px ' + SERIF; x.fillStyle = '#fff'; x.fillText('My tree is full!', W / 2, 580);
    x.font = '500 96px ' + SERIF; x.fillStyle = '#f7d878'; x.fillText(n + ' presents', W / 2, 700);
    x.font = '500 40px ' + SANS; x.fillStyle = '#dcd6fb'; x.fillText('friends unwrapped The Hour Brief from me', W / 2, 766);
    // the tree: SVG scene coordinates (300x240 viewBox) scaled up, so presents sit where they do in the app
    var s = 3.2, top = 850, X = function (v) { return W / 2 + (v - 150) * s; }, Y = function (v) { return top + (v - 18) * s; };
    var glow = x.createRadialGradient(W / 2, Y(130), 0, W / 2, Y(130), 120 * s);
    glow.addColorStop(0, 'rgba(255,217,138,0.30)'); glow.addColorStop(1, 'rgba(255,217,138,0)');
    x.fillStyle = glow; x.fillRect(0, top - 100, W, 820);
    x.fillStyle = 'rgba(244,241,255,0.94)'; x.beginPath(); x.ellipse(W / 2, Y(218), 128 * s, 17 * s, 0, 0, 7); x.fill();
    var halo = x.createRadialGradient(W / 2, Y(38), 0, W / 2, Y(38), 24 * s);
    halo.addColorStop(0, 'rgba(255,233,168,0.85)'); halo.addColorStop(1, 'rgba(255,233,168,0)');
    x.fillStyle = halo; x.fillRect(W / 2 - 24 * s, Y(38) - 24 * s, 48 * s, 48 * s);
    if (A.tree) x.drawImage(A.tree, X(85), Y(18), 130 * s, 201 * s);
    for (var p = 0; p < Math.min(n, SLOTS.length); p++) {
      var sl = SLOTS[p], gi = A.gifts[p % GIFTS.length]; if (!gi) continue;
      var w = sl[2] * s, h = w / GIFTS[p % GIFTS.length][1];
      x.fillStyle = 'rgba(26,20,64,0.3)'; x.beginPath(); x.ellipse(X(sl[0]), Y(sl[1]) - 2, w / 2, 9, 0, 0, 7); x.fill();
      x.drawImage(gi, X(sl[0]) - w / 2, Y(sl[1]) - h, w, h);
    }
    // snow in front of the tree (kept out of the text)
    for (var f = 0; f < 34; f++) { x.globalAlpha = f % 2 ? 0.75 : 0.45; x.fillStyle = '#fff'; x.beginPath(); x.arc(rnd() * W, 820 + rnd() * 660, f % 3 ? 4 : 6.5, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    // the ask, with their own gift link
    x.font = '700 40px ' + LABEL; x.fillStyle = '#fff'; x.fillText('Unwrap one from me', W / 2, 1598);
    x.font = '700 38px ' + SANS; x.fillStyle = '#7fdcbf'; x.fillText(String(g.url || SITE).replace(/^https:\/\/(www\.)?/, ''), W / 2, 1656);
    x.font = '400 30px ' + SANS; x.fillStyle = '#a6a8c4'; x.fillText('Free app: AI, business and markets in 7 minutes', W / 2, 1704);
    return c;
  }
  function treeText(n, g) {
    return '\uD83C\uDF84 My Christmas tree is full: ' + n + ' friends unwrapped The Hour Brief from me. Get yours, the free 7-minute morning brief app: ' + g.url;
  }
  function shareTree(n, g) {
    var Cap = window.Capacitor, P = (Cap && Cap.Plugins) || {}, native = Cap && Cap.isNativePlatform && Cap.isNativePlatform();
    var text = treeText(n, g);
    function plain() {
      var q;
      try { if (native && P.Share) q = P.Share.share({ title: 'My Christmas tree', text: text, dialogTitle: 'Share your tree' }); else if (navigator.share) q = navigator.share({ title: 'My Christmas tree', text: text }); else copy(text); }
      catch (e) { copy(text); }
      if (q && q.catch) q.catch(function () { /* cancelled */ });
    }
    return treeAssets().then(function (A) {
      var cv = null;
      try { cv = treeCard(n, g, A); } catch (e) { /* text only */ }
      if (!cv) return plain();
      if (native && P.Filesystem && P.Share) {
        return P.Filesystem.writeFile({ path: 'hour-brief-tree.png', data: cv.toDataURL('image/png').split(',')[1], directory: 'CACHE' })
          .then(function (r) {
            var q = P.Share.share({ title: 'My Christmas tree', text: text, files: [r.uri], dialogTitle: 'Share your tree' });
            if (q && q.catch) q.catch(function () { /* cancelled */ });
          }, plain);
      }
      return new Promise(function (ok) {
        if (!(navigator.canShare && navigator.share && cv.toBlob)) { plain(); return ok(); }
        cv.toBlob(function (blob) {
          var file = null;
          try { file = blob && new File([blob], 'hour-brief-tree.png', { type: 'image/png' }); } catch (e) { /* old browser */ }
          if (file && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'My Christmas tree', text: text }).catch(function () { /* cancelled */ });
          else plain();
          ok();
        }, 'image/png');
      });
    }).catch(plain);
  }
  window.HBGiftTreeCard = function (n, g) { return treeAssets().then(function (A) { return treeCard(n, g || { url: SITE + '/g/ABCDEF' }, A); }); };

  // ---------- Top gifters (owner, 2026-12-25: "a leaderboard of how many christmas gifts they were able to get by sharing") ----------
  // The 10 readers whose gift the most friends unwrapped (first names only), the reader's own place, and how many more
  // presents to pass the next name up. The count is the same one their tree shows.
  var myRank = 0, myGifters = 0;
  // under the tree: "#2 of 37 gifters", tapping scrolls to the board
  function rankPill(body) {
    var cap = body.querySelector('.gf-scene .gf-cap');
    if (!myRank || !cap || cap.querySelector('.gf-rk')) return;
    var b = mk('button', 'gf-rk', '\uD83C\uDFC6 #' + myRank + ' of ' + myGifters + ' gifters'); b.type = 'button';
    b.addEventListener('click', function () { var lb = body.querySelector('.gf-lb'); if (lb) lb.scrollIntoView({ behavior: 'smooth', block: 'start' }); use('gift_board_jump'); });
    var brag = cap.querySelector('.gf-brag');
    cap.insertBefore(b, brag || null);
  }
  function board(body, code) {
    var w = mk('section', 'gf-lb ld'); w.setAttribute('aria-label', 'Top gifters');
    var h = mk('h4', '', '\uD83C\uDFC6 Top gifters'); w.appendChild(h);
    // the contest (owner, 2026-12-25): "winners will be announced the day the competition ends"
    var pz = mk('p', 'pz'); pz.appendChild(mk('b', '', '\uD83C\uDF81 Christmas contest: ')); pz.appendChild(document.createTextNode('the top 3 gifters on 6 Jan win a surprise gift. If presents are level, whoever got there first ranks higher. Winners announced on 6 Jan.')); w.appendChild(pz);
    var ol = mk('ol'); w.appendChild(ol);
    var nx = mk('p', 'nx', 'Loading the board\u2026'); w.appendChild(nx);
    body.appendChild(w);
    function row(place, name, n, me) {
      var li = mk('li', me ? 'me' : '');
      li.appendChild(mk('span', 'pl', place === 1 ? '\uD83E\uDD47' : place === 2 ? '\uD83E\uDD48' : place === 3 ? '\uD83E\uDD49' : String(place)));
      li.appendChild(mk('span', 'nm', me ? name + ' (you)' : name));
      var ct = mk('span', 'ct'); ct.appendChild(clay('gift-red', '')); ct.appendChild(document.createTextNode(String(n)));
      ct.setAttribute('aria-label', n + (n === 1 ? ' present' : ' presents'));
      li.appendChild(ct);
      ol.appendChild(li);
    }
    api({ a: 'board', code: code || '' }).then(function (b) {
      w.classList.remove('ld');
      var top = b.top || [], me = b.me;
      if (b.gifters > top.length) h.appendChild(mk('small', '', b.gifters + ' gifting'));
      top.forEach(function (r) { row(r.place, r.name, r.n, r.me); });
      var mine = get(KEY), inTop = top.some(function (r) { return r.me; });
      if (me && me.rank && !inTop) { ol.appendChild(mk('li', 'gap', '\u2022\u2022\u2022')); row(me.rank, (mine && mine.name) || 'You', me.n, true); }
      myRank = me && me.rank || 0; myGifters = b.gifters || 0;
      rankPill(body);
      // the nudge: who's next to pass
      nx.innerHTML = '';
      if (!top.length) { nx.textContent = 'No presents yet. The first friend who unwraps your gift puts you at the top.'; return; }
      if (!me || !me.n) { nx.textContent = code ? 'Send your gift: one friend unwrapping it puts you on the board.' : 'Wrap a gift and send it: each friend who unwraps it is a present on the board.'; return; }
      if (me.rank === 1) { nx.textContent = top.length > 1 && top[1].n === me.n ? 'You\u2019re level for first and got there first. One more present keeps you clear on top!' : 'You\u2019re the top gifter! \uD83C\uDF89 Keep sending to stay ahead.'; return; }
      var level = me.rank > 1 && me.rank <= top.length + 1 ? top[me.rank - 2] : null;   // just above with the same count: they got there first (tie-break, 26 Dec)
      if (level && level.n === me.n && !level.me) { nx.appendChild(mk('b', '', '1 more present')); nx.appendChild(document.createTextNode(' to pass ' + level.name + ', who reached ' + me.n + ' first.')); return; }
      var ahead = null;
      for (var i = top.length - 1; i >= 0; i--) if (top[i].n > me.n && !top[i].me) { ahead = top[i]; break; }
      if (!ahead) { nx.textContent = 'Keep sending your gift to climb the board.'; return; }
      var need = ahead.n - me.n + 1;
      if (!inTop && top.length >= 10) { nx.appendChild(mk('b', '', need + (need === 1 ? ' more present' : ' more presents'))); nx.appendChild(document.createTextNode(' gets you into the top 10.')); return; }
      nx.appendChild(mk('b', '', need + (need === 1 ? ' more present' : ' more presents')));
      nx.appendChild(document.createTextNode(' to pass ' + ahead.name + '.'));
    }).catch(function () { w.remove(); });
  }

  function wrapForm(body, name) {
    scene(body, 0, 'Give The Hour Brief this Christmas', 'Gift a friend the app: the free 7-minute morning brief on their phone, the daily quiz and The Hour Word. Each friend who unwraps it puts a present under your tree.', false);
    var l = mk('label', 'gf-lbl', 'Your first name, for the gift tag');
    l.setAttribute('for', 'gf-name');
    body.appendChild(l);
    var inp = mk('input', 'gf-in'); inp.id = 'gf-name'; inp.maxLength = 24; inp.autocomplete = 'given-name'; inp.placeholder = 'e.g. Priya';
    inp.value = name || myName();
    body.appendChild(inp);
    var err = mk('p', 'gf-err'); err.hidden = true; err.setAttribute('role', 'alert');
    body.appendChild(err);
    var go = mk('button', 'gf-go', '\uD83C\uDF81 Wrap my gift'); go.type = 'button';
    body.appendChild(go);
    body.appendChild(mk('p', 'rd-sheet-note', 'Only your first name goes on the gift. Friends see \u201C' + (inp.value || 'Your name') + ' sent you a gift\u201D.'));
    var note = body.lastChild;
    board(body, '');
    inp.addEventListener('input', function () { note.textContent = 'Only your first name goes on the gift. Friends see \u201C' + (inp.value.trim().split(' ')[0] || 'Your name') + ' sent you a gift\u201D.'; });
    function submit() {
      var v = inp.value.trim();
      if (!v) { err.textContent = 'Type your first name.'; err.hidden = false; inp.focus(); return; }
      go.disabled = true; go.textContent = 'Wrapping\u2026'; err.hidden = true;
      api({ a: 'new', name: v }).then(function (s) {
        put(KEY, { code: s.code, name: s.name, url: s.url });
        use('gift_made');
        draw(body);
      }).catch(function (e) { err.textContent = e.message; err.hidden = false; go.disabled = false; go.textContent = '\uD83C\uDF81 Wrap my gift'; });
    }
    go.addEventListener('click', submit);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    setTimeout(function () { if (!inp.value) inp.focus({ preventScroll: true }); }, 80);
  }
  function copy(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('Gift link copied'); }, function () { /* blocked */ });
  }
  function shareOut(g) {
    var Cap = window.Capacitor, P = (Cap && Cap.Plugins) || {}, native = Cap && Cap.isNativePlatform && Cap.isNativePlatform();
    var text = shareText(g).replace(' ' + g.url, ''), payload = { title: 'A gift for you', text: text, url: g.url, dialogTitle: 'Send your gift' };
    var p;
    try { if (native && P.Share) p = P.Share.share(payload); else if (navigator.share) p = navigator.share(payload); else copy(shareText(g)); }
    catch (e) { copy(shareText(g)); }
    if (p && p.catch) p.catch(function () { /* cancelled */ });
  }

  // Sent or forwarded at least once (WhatsApp, Share or Copy link): Home's card has done its job (owner, 2026-12-25)
  function sent() { if (!get('hb-gift-sent')) { put('hb-gift-sent', Date.now()); setTimeout(function () { document.dispatchEvent(new CustomEvent('hb:gift')); }, 0); } }
  function wasSent() { return !!get('hb-gift-sent') || +(get('hb-gift-last') || 0) > 0; }

  // ---------- Home's card ----------
  function card() {
    if (!season() || wasSent()) return null;
    css();
    var g = get(KEY);
    var b = mk('button', 'hm-card hm-gift'); b.type = 'button';
    snow(b, 12);
    var t = mk('span', 'hm-tag hm-tag-gold', 'Christmas gift');
    b.appendChild(t);
    b.appendChild(mk('span', 'hm-card-t', g && g.code ? 'Send your gift to another friend' : 'Gift a friend the app'));
    b.appendChild(mk('span', 'hm-gift-s', g && g.code ? 'See who unwrapped it under your tree. Top 3 gifters on 6 Jan win a surprise gift.' : 'They unwrap a present and get the free app. Top 3 gifters on 6 Jan win a surprise gift.'));
    var st = mk('span', 'gf-stage'); st.appendChild(clay('santa', 'gf-hs')); st.appendChild(clay('tree-a', 'gf-ht')); b.appendChild(st);
    b.appendChild(mk('span', 'hm-go', g && g.code ? 'Open your gift' : 'Wrap a gift \uD83C\uDF81'));
    b.addEventListener('click', function () { use('gift_home'); open(b); });
    return b;
  }

  // ---------- the floating gift (25-27 Dec) ----------
  var FAB_X = 'hb-gift-fab-x';
  function fabDays() { var d = istDate(); return d >= '2026-12-25' && d <= '2026-12-27'; }
  function fab() {
    if (!fabDays() || document.querySelector('.gf-fab')) return;
    try { if (localStorage.getItem(FAB_X)) return; } catch (e) { /* show */ }
    css();
    var b = mk('button', 'gf-fab'); b.type = 'button';
    b.setAttribute('aria-label', 'Gift The Hour Brief to a friend');
    b.appendChild(clay('gift-red', 'gf-fg'));
    var x = mk('span', 'gf-fab-x', '\u00D7'); x.setAttribute('role', 'button'); x.setAttribute('aria-label', 'Hide the gift button');
    b.appendChild(x);
    var seen; try { seen = sessionStorage.getItem('hb-gift-fab-tip'); sessionStorage.setItem('hb-gift-fab-tip', '1'); } catch (e) { seen = 1; }
    if (!seen) { var tip = mk('span', 'gf-fab-tip', '\uD83C\uDF84 Gift a friend'); b.appendChild(tip); setTimeout(function () { tip.remove(); }, 5200); }
    // drag it anywhere (owner, 2026-12-25: "allow users to move around the floating gift button"); let go and it snaps to
    // the nearer side, kept between the header and the tab bar, and remembered on this device (hb-gift-fab-pos)
    var POS = 'hb-gift-fab-pos', S = 62, M = 14, moved = false, drag = null;
    function bounds() {
      var tabH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hb-tab-h')) || 0;
      return { minY: 96, maxY: window.innerHeight - tabH - S - 10, maxX: window.innerWidth - S - M };
    }
    function place(side, y) {
      var B = bounds(); y = Math.max(B.minY, Math.min(B.maxY, y));
      b.style.bottom = 'auto'; b.style.top = y + 'px'; b.style.left = (side === 'r' ? B.maxX : M) + 'px';
      b.classList.toggle('r', side === 'r');
    }
    try { var sp = JSON.parse(localStorage.getItem(POS) || 'null'); if (sp && sp.s) setTimeout(function () { place(sp.s, sp.f * window.innerHeight); }, 0); } catch (e) { /* default spot */ }
    b.addEventListener('pointerdown', function (e) {
      if (e.target === x || (e.button && e.button !== 0)) return;
      var r = b.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top };
      moved = false;
    });
    b.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!moved && Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) < 8) return;
      if (!moved) { moved = true; try { b.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } b.classList.add('drag'); b.classList.remove('snap'); var t0 = b.querySelector('.gf-fab-tip'); if (t0) t0.remove(); }
      e.preventDefault();
      b.style.bottom = 'auto';
      b.style.left = Math.max(0, Math.min(window.innerWidth - S, e.clientX - drag.dx)) + 'px';
      b.style.top = Math.max(0, Math.min(window.innerHeight - S, e.clientY - drag.dy)) + 'px';
    });
    function drop(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      drag = null;
      if (!moved) return;
      b.classList.remove('drag'); b.classList.add('snap');
      var r = b.getBoundingClientRect(), side = r.left + S / 2 > window.innerWidth / 2 ? 'r' : 'l';
      place(side, r.top);
      try { localStorage.setItem(POS, JSON.stringify({ s: side, f: parseFloat(b.style.top) / window.innerHeight })); } catch (er) { /* this visit */ }
      use('gift_fab_move');
    }
    b.addEventListener('pointerup', drop);
    b.addEventListener('pointercancel', drop);
    window.addEventListener('resize', function () { if (!b.isConnected || !b.style.top || b.style.top === 'auto') return; place(b.classList.contains('r') ? 'r' : 'l', parseFloat(b.style.top)); });
    b.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; }
      if (e.target === x) { e.stopPropagation(); try { localStorage.setItem(FAB_X, '1'); } catch (er) { /* this visit */ } b.remove(); use('gift_fab_hide'); return; }
      use('gift_fab'); open(b);
    });
    document.body.appendChild(b);
  }
  if (document.body) fab(); else document.addEventListener('DOMContentLoaded', fab);

  // ---------- links in ----------
  try {
    var q = new URLSearchParams(location.search), v = (q.get('gift') || '').toUpperCase();
    if (v === 'NEW' || v === 'ME') {
      setTimeout(function () { open(); }, 700);
    } else if (CODE_RE.test(v)) {
      var mine = get(KEY);
      if (!(mine && mine.code === v)) { var f = get(FROM); if (!f || f.c !== v) put(FROM, { c: v, t: Date.now() }); }
    }
    if (v) {
      q.delete('gift');
      var qs = q.toString();
      history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }
  } catch (e) { /* old browser */ }

  window.HBGift = { open: open, card: card, season: season, fab: fab };
})();

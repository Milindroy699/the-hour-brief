/* Home (owner, 2026-11-25): where the app opens on phones and in the apps, the first of four tabs (Home · Brief · Voices ·
 * Challenge). It shows the edition at a glance and leads into each part of the app:
 *   a greeting; the streak strip (only when it matters: a streak to keep, a badge close or just earned); Today's mix (the
 *   lead story, a Voices piece from this week (a different one each day), the quiz; the week's recap first on Sundays); nudges (what's left to do today);
 *   Explore (the edition's sections, Voices, This week, Past editions); Top stories; Most read in Voices (by real views);
 *   the quiz card; and a Listen bar above the tab bar (the Audio tab's old job).
 * A full-screen layer over the edition page, like Audio and Challenge (.hb-hub). mobile.js loads it (withHome), opens it on a
 * plain open of today's edition and from the Home tab, and owns the header's You button, the themes and the tabs.
 * Everything here is read from the page and from this phone; nothing is invented or stored except Voices' cached copy. */
(function () {
  'use strict';
  if (window.HBHome) return;
  var HC = window.HBChrome || {};
  var shown = false, el = null, scroller = null, listenBtn = null, accTried = false, accCard = null, rateTried = false, rateEl = null;

  function mk(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function svg(path, w) {
    return '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">' + path + '</svg>';
  }
  var IC = {
    cards: svg('<rect x="6" y="3" width="12" height="16" rx="2"/><path d="M3 7v12a2 2 0 0 0 2 2h10"/>'),
    listen: svg('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><path d="M4 15h3v5H5a1 1 0 0 1-1-1v-4z"/><path d="M20 15h-3v5h2a1 1 0 0 0 1-1v-4z"/>'),
    week: svg('<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>'),
    quiz: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.1-2.4 3.6M12 17h.01"/>'),
    league: svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
    ai: svg('<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'),
    biz: svg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'),
    mkt: svg('<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>'),
    voices: svg('<path d="M4.5 4.5h10a2 2 0 0 1 2 2v5.5a2 2 0 0 1-2 2H9l-3.5 3v-3h-1a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><path d="M16.5 8.5h3a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2h-1v2.5L15 18h-3.5a2 2 0 0 1-1.9-1.4"/>', 1.8),
    archive: svg('<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>'),
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    quote: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 7h4v4H8c0 2 1 3 3 3v2c-3 0-5-2-5-5V7zm8 0h4v4h-3c0 2 1 3 3 3v2c-3 0-5-2-5-5V7z"/></svg>',
    flame: (HC.icons && HC.icons.flame) || '',
    you: (HC.icons && HC.icons.you) || ''
  };
  var VOICE_CATS = { 'tech-ai': 'Tech & AI', tech: 'Tech & AI', ai: 'Tech & AI', product: 'Product', business: 'Business', finance: 'Finance', principles: 'Principles' };

  function tap(name) { if (HC.use) HC.use('home_tap'); return name; }
  function q() { return (window.HBQuizInfoAny ? window.HBQuizInfoAny() : null) || { streak: 0, best: 0, played: null, badges: {} }; }
  function quizHere() { var s = document.getElementById('quiz'); return !!(s && !s.hidden && !s.hasAttribute('data-pref-off') && document.getElementById('quiz-data')); }

  // ---- the edition, read from the page ----
  function lanes() {
    return Array.prototype.filter.call(document.querySelectorAll('section.lane'), function (l) {
      return !l.hidden && !l.hasAttribute('data-pref-off') && l.style.display !== 'none' && l.querySelector('.item[data-story-id]');
    });
  }
  function laneKey(l) { return ['ai', 'biz', 'mkt'].filter(function (k) { return l.classList.contains(k); })[0] || 'ai'; }
  function laneName(l) { return HC.laneName ? HC.laneName(l) : l.id; }
  function storiesOf(l) { return Array.prototype.slice.call(l.querySelectorAll('.item[data-story-id]')); }
  function headline(it) { var h = it.querySelector('h3'); return h ? h.textContent.trim() : ''; }
  function editionLine() {
    var e = document.querySelector('.masthead .edition, .edition');      // "Edition 098<br>Tue, 24 Nov 2026"
    if (!e) return '';
    var parts = [];
    Array.prototype.forEach.call(e.childNodes, function (n) { var t = (n.textContent || '').replace(/\s+/g, ' ').trim(); if (t) parts.push(t); });
    return parts.join(' · ');
  }
  function minutes(all) {
    var words = 0;
    all.forEach(function (it) { words += (it.textContent || '').split(/\s+/).length; });
    return Math.max(1, Math.round(words / 200));
  }

  // ---- going places ----
  // In Cards the deck opens over Home and Home closes in the same frame (mobile.js HBOpenStory), so nothing flashes between
  // them (owner, 2026-11-25: the list showed for a moment on Android).
  function openStory(id) {
    tap();
    if (window.HBOpenStory && window.HBOpenStory(id, { fromHome: true })) return;   // its header gets a back arrow to Home
    close();
    // List: closing Home is enough to be on Brief (mobile.js relights the tab on hb:hub); its tab action would scroll to the top
    var it = document.querySelector('.item[data-story-id="' + id + '"]');
    if (it) setTimeout(function () { it.scrollIntoView({ block: 'start' }); it.classList.add('deeplinked'); }, 60);
  }
  // An Explore tile: that section on its own in Cards (owner, 2026-11-25: "it should not show the other sections"), ending on
  // a card with the other sections and the way back to Home. Without Cards (wide screens), the list at that section.
  function openLane(l) {
    if (HC.openLane && HC.openLane(l.id)) { tap(); return; }
    tap();
    close();
    setTimeout(function () { l.scrollIntoView({ block: 'start' }); }, 60);
  }
  function go(url) { tap(); if (HC.leave) HC.leave(url); else location.href = url; }
  // Play: the full-screen quiz opens over Home (quiz.js HBQuizPlay); Challenge if it can't (or today's is done)
  function playQuiz() { tap(); if (window.HBQuizPlay && window.HBQuizPlay()) return; if (HC.tab) HC.tab('quiz'); }
  function tab(name) { tap(); if (HC.tab) HC.tab(name); }
  // Listen: today's episode starts and the player expands from the bottom (listen.js); it minimises to the bar above the tabs
  function listen(opts) {
    tap();
    var L = window.HBListen;
    if (!L || !L.openHub) { if (HC.tab) HC.tab('audio'); return; }
    if (!(opts && opts.episodes) && L.state && L.state() === 'idle' && L.start) L.start();
    L.openHub(opts);
  }

  function listenTalk() {                                // the conversation; the reading if today's isn't out yet (listen.js begin)
    tap();
    var L = window.HBListen;
    if (!L || !L.openHub) { if (HC.tab) HC.tab('audio'); return; }
    if (L.start) L.start('talk');
    L.openHub();
  }

  // ---- pieces ----
  function section(title, more, moreGo) {
    var s = mk('section', 'hm-sec');
    var h = mk('div', 'hm-sec-h');
    h.appendChild(mk('h2', 'hm-label', title));
    if (more) {
      var b = mk('button', 'hm-more', more);
      b.type = 'button';
      b.addEventListener('click', moreGo);
      h.appendChild(b);
    }
    s.appendChild(h);
    return s;
  }
  function rail(cls) { var r = mk('div', 'hm-rail' + (cls ? ' ' + cls : '')); if (cls !== 'hm-nudges' && (cls !== 'hm-mix' || LITE)) easySwipe(r); return r; }
  // Rows of cards: the row follows the finger and every swipe is one card on, however short, and however soon after the last
  // one (owner, 2026-12-29: "unable to slide from one to another easily", "not able to swipe from second card to the third").
  // Moved here rather than by the browser, whose snapping went back to the same card and fought a second quick swipe.
  var railTouch = 0;                                 // a finger is on a row, or it was a moment ago: no redraw under it
  function railLeft(r, i) { return Math.min(r.children[i].offsetLeft - r.children[0].offsetLeft, r.scrollWidth - r.clientWidth); }
  function railAt(r) { var best = 0, d = 1e9; for (var i = 0; i < r.children.length; i++) { var v = Math.abs(railLeft(r, i) - r.scrollLeft); if (v < d) { d = v; best = i; } } return best; }
  function easySwipe(r) {
    r.classList.add('hm-easy');                      // app.css: up and down stays with the browser, sideways comes here
    var x0 = null, y0 = 0, dx = 0, base = 0, from = 0, on = false, goal = -1, raf = 0, swiped = 0;
    function glide(i) {
      var a = r.scrollLeft, z = railLeft(r, i), t0 = 0, ms = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 280;
      goal = i;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function step(t) {
        t0 = t0 || t;
        var k = Math.min(1, (t - t0) / ms);
        r.scrollLeft = a + (z - a) * (1 - Math.pow(1 - k, 3));
        if (k < 1) raf = requestAnimationFrame(step); else goal = -1;
      });
    }
    r.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || r.children.length < 2 || r.scrollWidth <= r.clientWidth + 1) { if (on) end(); x0 = null; return; }
      railTouch = Date.now() + 60000;
      from = goal >= 0 && r.children[goal] ? goal : railAt(r);   // still gliding: count from the card it was going to
      cancelAnimationFrame(raf);
      r.style.scrollSnapType = 'none';
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; on = false; base = r.scrollLeft;
    }, { passive: true });
    r.addEventListener('touchmove', function (e) {
      if (x0 === null) return;
      var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!on) {
        if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
        if (Math.abs(mx) < Math.abs(my)) { end(); return; }       // up or down: the page scrolls
        on = true;
      }
      dx = mx;
      if (e.cancelable) e.preventDefault();
      r.scrollLeft = base - dx;
    }, { passive: false });
    function end() {
      if (x0 === null) return;
      x0 = null;
      railTouch = Date.now() + 700;
      var to = from + (on && Math.abs(dx) >= 20 ? (dx < 0 ? 1 : -1) : 0);
      if (on) swiped = Date.now();
      on = false;
      glide(Math.max(0, Math.min(r.children.length - 1, to)));
    }
    r.addEventListener('touchend', end, { passive: true });
    r.addEventListener('touchcancel', end, { passive: true });
    r.addEventListener('click', function (e) { if (Date.now() - swiped < 350) { e.preventDefault(); e.stopPropagation(); } }, true);   // a swipe never opens a card
  }
  // Today's mix as a carousel (owner, 2026-12-30: shorter cards, slides by itself, very smooth): one card at a time with the
  // next one's edge showing, on to the next every 5 seconds, round and round. Moved with transforms (the graphics chip), not
  // scrolling. A finger stops it at once and it waits 10 seconds after; it also rests while it is off screen, under a story or
  // a card, or in the background, and never moves by itself for people who ask their phone for less motion.
  var MIX_MS = 5000, MIX_REST = 10000, mixKey = '';
  function carousel(r) {
    var k = [].slice.call(r.children), n = k.length, loop = n > 2, pos = 0, goal = 0, raf = 0, timer = 0, rest = 0, swiped = 0;
    var dots = mk('div', 'hm-dots'); dots.setAttribute('aria-hidden', 'true');
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    r.classList.add('hm-caro');
    r.setAttribute('role', 'group'); r.setAttribute('aria-roledescription', 'carousel'); r.setAttribute('aria-label', 'Today’s mix');
    k.forEach(function () { dots.appendChild(mk('i')); });
    function wrap(i) { return ((i % n) + n) % n; }
    function paint() {
      k.forEach(function (c, i) {
        var d = i - pos;
        if (loop) d = (((d + n / 2) % n) + n) % n - n / 2;
        c.style.transform = 'translate3d(calc(' + (d * 100).toFixed(3) + '% + ' + (d * 10).toFixed(2) + 'px),0,0)';
        c.style.visibility = Math.abs(d) < 1.6 ? '' : 'hidden';
      });
    }
    function mark(moved) { var at = wrap(goal); if (moved) mixKey = cardKey(k[at]); [].forEach.call(dots.children, function (d, i) { d.className = i === at ? 'on' : ''; }); }
    function glide(to, ms, soft) {
      var a = pos, t0 = 0;
      cancelAnimationFrame(raf);
      goal = to; mark(true);
      if (calm) ms = 1;
      railTouch = Math.max(railTouch, Date.now() + ms + 80);      // no redraw half way
      raf = requestAnimationFrame(function step(t) {
        t0 = t0 || t;
        var u = Math.min(1, (t - t0) / ms);
        pos = a + (to - a) * (soft ? (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2) : 1 - Math.pow(1 - u, 3));
        if (u >= 1) pos = goal = loop ? wrap(to) : to;
        paint();
        if (u < 1) raf = requestAnimationFrame(step);
      });
    }
    function inView() {                                              // really in front of the reader, not under a story or sheet
      if (document.hidden) return false;
      var b = r.getBoundingClientRect(), y = b.top + b.height / 2;
      if (!b.width || y < 0 || y > window.innerHeight) return false;
      var e = document.elementFromPoint(b.left + b.width / 2, y);
      return !!e && r.contains(e);
    }
    function tick() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!r.isConnected) return;                                  // Home was redrawn: the new row has its own clock
        if (Date.now() >= rest && x0 === null && !r.contains(document.activeElement) && inView()) glide(loop ? goal + 1 : (goal + 1) % n, 700, true);
        tick();
      }, Math.max(MIX_MS, rest - Date.now()));
    }
    var x0 = null, y0 = 0, dx = 0, from = 0, base = 0, on = false, w = 1;
    r.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || n < 2) { if (x0 !== null) end(); return; }
      railTouch = Date.now() + 60000; rest = Date.now() + 60000;
      cancelAnimationFrame(raf);
      from = goal; base = pos; w = k[0].offsetWidth + 10;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; on = false;
    }, { passive: true });
    r.addEventListener('touchmove', function (e) {
      if (x0 === null) return;
      var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
      if (!on) {
        if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
        if (Math.abs(mx) < Math.abs(my)) { end(); return; }         // up or down: the page scrolls
        on = true;
      }
      dx = mx;
      if (e.cancelable) e.preventDefault();
      pos = base - dx / w;
      if (!loop) pos = Math.max(-0.2, Math.min(n - 0.8, pos));
      paint();
    }, { passive: false });
    function end() {
      if (x0 === null) return;
      x0 = null;
      railTouch = Date.now() + 700; rest = Date.now() + MIX_REST;
      var to = from + (on && Math.abs(dx) >= 20 ? (dx < 0 ? 1 : -1) : 0);
      if (on) swiped = Date.now();
      on = false;
      glide(loop ? to : Math.max(0, Math.min(n - 1, to)), 340);
      tick();
    }
    r.addEventListener('touchend', end, { passive: true });
    r.addEventListener('touchcancel', end, { passive: true });
    r.addEventListener('click', function (e) { if (Date.now() - swiped < 350) { e.preventDefault(); e.stopPropagation(); } }, true);   // a swipe never opens a card
    r.addEventListener('focusin', function (e) {                     // keyboard and screen readers: the card in focus comes to the front
      r.scrollLeft = 0;
      var i = k.findIndex(function (c) { return c.contains(e.target); });
      if (x0 === null && i >= 0 && i !== wrap(goal)) glide(i, 340);
    });
    k.forEach(function (c, i) { if (mixKey && cardKey(c) === mixKey) goal = pos = i; });   // a redraw stays on its card
    r.hbGo = function (i, now) { rest = Date.now() + MIX_REST; if (now) { cancelAnimationFrame(raf); pos = goal = i; paint(); mark(true); } else glide(i, 340); };
    r.hbAt = function () { return { i: wrap(goal), pos: pos, n: n }; };
    paint(); mark();
    if (n > 1 && !calm) tick();
    return dots;
  }
  // Home redraws itself when something new arrives (a result saved, the gift card, fresh Voices): each row stays on its card.
  function cardKey(c) { var t = c.querySelector('.hm-card-t'); return c.className + '|' + (c.getAttribute('data-story-id') || (t || c).textContent.slice(0, 60)); }
  function railSpots() {
    var o = {};
    [].forEach.call(scroller.querySelectorAll('.hm-rail'), function (r) { if (r.scrollLeft > 4 && r.children.length) { var i = railAt(r); o[railName(r)] = { key: cardKey(r.children[i]), kind: r.children[i].className, i: i, left: r.scrollLeft }; } });
    return o;
  }
  function railName(r) { var s = r.closest('.hm-sec'), l = s && s.querySelector('.hm-label'); return r.className + '|' + (l ? l.textContent : ''); }
  function railBack(o) {
    [].forEach.call(scroller.querySelectorAll('.hm-rail'), function (r) {
      var was = o[railName(r)], k = [].slice.call(r.children);
      if (!was || !k.length) return;
      var c = k.filter(function (x) { return cardKey(x) === was.key; })[0] || k.filter(function (x) { return x.className === was.kind; })[0];
      r.scrollLeft = c ? c.offsetLeft - k[0].offsetLeft : was.left;
    });
  }
  function tag(text, cls) { return mk('span', 'hm-tag' + (cls ? ' ' + cls : ''), text); }
  function art(it, cls) {
    var src = window.HBStoryArtSrc ? window.HBStoryArtSrc(it) : '';
    if (!src) return null;
    var im = mk('img', cls || 'hm-art');
    im.src = src;
    im.alt = '';
    im.decoding = 'async';
    if (it.getAttribute) im.setAttribute('data-art-for', it.getAttribute('data-story-id'));
    return im;
  }
  function storyCard(it, l, big) {
    var b = mk('button', big ? 'hm-card hm-lead' : 'hm-card hm-story');
    b.type = 'button';
    var im = art(it);
    if (im) b.appendChild(im);
    var info = im && window.HBStoryArtInfo && window.HBStoryArtInfo(it);
    if (info && info.kind !== 'art' && info.credit) b.appendChild(mk('span', 'hm-art-credit', info.credit.replace(/^Photo: /, '')));   // the licence asks for it
    if (info && info.kind === 'art') im.classList.add('is-art');
    var body = mk('span', 'hm-card-b');
    body.appendChild(tag(laneName(l), 'hm-tag-' + laneKey(l)));
    body.appendChild(mk('span', 'hm-card-t', headline(it)));
    if (big) body.appendChild(mk('span', 'hm-go', 'Read it in Today'));
    b.appendChild(body);
    b.addEventListener('click', function () { openStory(it.dataset.storyId); });
    return b;
  }

  // ---- Today's stories as rings (owner, 2026-12-27: "the top stories of the day at the top, like Instagram stories") ----
  // A row of round pictures right under the greeting: the lead, then the first two of each section. A tap opens the card deck
  // at that story (the same full-screen deck as everywhere); a ring turns grey once its card has been seen, today only.
  var RING_KEY = 'hb-rings';
  function ringDate() { var e = document.querySelector('[data-edition-date]'); return (e && e.getAttribute('data-edition-date')) || editionLine(); }
  function ringSeen() {
    try { var v = JSON.parse(localStorage.getItem(RING_KEY) || 'null'); return v && v.d === ringDate() ? v.ids : []; } catch (e) { return []; }
  }
  function ringMark(id) {
    if (!id) return;
    var ids = ringSeen();
    if (ids.indexOf(id) >= 0) return;
    ids.push(id);
    try { localStorage.setItem(RING_KEY, JSON.stringify({ d: ringDate(), ids: ids.slice(-60) })); } catch (e) { /* this visit only */ }
    var b = el && el.querySelector('.hm-ring[data-id="' + id + '"]');
    if (b) b.classList.add('seen');
  }
  document.addEventListener('hb:card', function (e) { ringMark(e.detail && e.detail.id); });
  // The stories are the day's Instagram carousel (owner, 2026-12-27: "the ones which we are putting up on instagram"), made at
  // 09:45 IST by tools/social/insta.mjs on R2 at social/ig/<date>/ (1 cover, 2-6 the five stories, 7 the quiz, 8 the app).
  // A ring opens those slides full screen, story by story. Before they exist (7:00-9:45), or on a day they fail, the viewer
  // draws the same highlight itself from the edition: picture, headline, takeaway (owner, 2026-12-29: a ring must show the
  // highlight, never jump to the cards).
  var IG_BASE = (window.HB_AUDIO_BASE || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev') + '/social/ig/';
  var igMeta = null, igAsked = false;
  function edDate() { var e = document.querySelector('[data-edition-date]'); return (e && e.getAttribute('data-edition-date')) || ''; }
  function loadIG() {
    var d = edDate();
    if (!d) return null;
    if (!igMeta) { try { var c = JSON.parse(localStorage.getItem('hb-ig') || 'null'); if (c && c.date === d) igMeta = c; } catch (e) { /* none */ } }
    if (!igAsked && !igMeta) {
      igAsked = true;
      fetch(IG_BASE + d + '/meta.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
        if (!m || m.date !== d || !m.stories || !m.slides) return;
        igMeta = { date: m.date, slides: m.slides, stories: m.stories.map(function (x) { return { id: x.id }; }), quiz: !!m.quizQ };
        try { localStorage.setItem('hb-ig', JSON.stringify(igMeta)); } catch (e) { /* this visit only */ }
        if (window.HBHome && window.HBHome.redraw) window.HBHome.redraw(true);
      }).catch(function () { /* the edition's picks stay */ });
    }
    return igMeta;
  }
  // ---- Explained: the day's biggest story as a 20-second illustrated video (owner, 2026-12-29: "show it in the app story
  // video highlights"). The same video as the day's Reel, in a smaller copy (shorts/<date>-app.mp4). Ready about 07:20 IST; no
  // ring until it is, or on a day that fell back to the older Reel.
  var EX_BASE = (window.HB_AUDIO_BASE || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev') + '/', exMeta = null, exAsked = 0;
  function loadEx() {
    var d = edDate();
    if (!d) return null;
    if (exMeta && exMeta.date === d) return exMeta;
    exMeta = null;
    try { var c = JSON.parse(localStorage.getItem('hb-ex') || 'null'); if (c && c.date === d) exMeta = c; } catch (e) { /* none */ }
    if (!exMeta && Date.now() - exAsked > 600000) {
      exAsked = Date.now();
      fetch(EX_BASE + 'shorts/' + d + '.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
        if (!m || m.date !== d || m.style !== 'explainer' || !m.app || !m.story) return;
        exMeta = { date: d, title: m.title, story: m.story, app: m.app, cover: m.cover, dur: m.duration };
        try { localStorage.setItem('hb-ex', JSON.stringify(exMeta)); } catch (e) { /* this visit only */ }
        if (window.HBHome && window.HBHome.redraw) window.HBHome.redraw(true);
      }).catch(function () { /* no video today */ });
    }
    return exMeta;
  }
  function exItem() { var m = exMeta; return m && { video: EX_BASE + m.app, src: EX_BASE + m.cover, id: 'explained', story: m.story, head: m.title, lane: 'Explained', dur: m.dur }; }

  // ---- Finance: a narrated film about money, its own ring beside Explained (owner, 2026-12-30: "add a separate finance
  // explainer series story … keep the normal explainer untouched"). social/finance/films.json, one a day; no film, no ring.
  var finMeta = null, finAsked = 0;
  function loadFin() {
    var d = edDate();
    if (!d) return null;
    if (finMeta && finMeta.date === d) return finMeta;
    finMeta = null;
    try { var c = JSON.parse(localStorage.getItem('hb-fin') || 'null'); if (c && c.date === d) finMeta = c; } catch (e) { /* none */ }
    if (!finMeta && Date.now() - finAsked > 600000) {
      finAsked = Date.now();
      fetch(EX_BASE + 'finance/' + d + '.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
        if (!m || m.date !== d || !m.app || !m.cover) return;
        finMeta = { date: d, title: m.title, app: m.app, cover: m.cover };
        try { localStorage.setItem('hb-fin', JSON.stringify(finMeta)); } catch (e) { /* this visit only */ }
        if (window.HBHome && window.HBHome.redraw) window.HBHome.redraw(true);
      }).catch(function () { /* no film today */ });
    }
    return finMeta;
  }
  function finItem() { var m = finMeta; return m && { video: EX_BASE + m.app, src: EX_BASE + m.cover, id: 'finance', film: true, head: m.title, lane: 'Finance Explained' }; }

  // ---- each highlight story as a short film (owner, 2026-12-30: "make all the highlight stories as videos … app can have them
  // as separate pieces"): cut from the day's highlights film (tools/video/highlights, R2 highlights/<date>.json). A story without
  // one keeps its picture, and so does a phone that asks to save data.
  var RING_PLAY = '<span class="hm-ring-pl" aria-hidden="true"><svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor"><path d="M7 4.5v15l12-7.5z"/></svg></span>';
  var hiMeta = null, hiAsked = 0;
  function loadHi() {
    var d = edDate(), net = navigator.connection;
    if (!d || (net && net.saveData)) return null;
    if (hiMeta && hiMeta.date === d) return hiMeta;
    hiMeta = null;
    try { var c = JSON.parse(localStorage.getItem('hb-hi') || 'null'); if (c && c.date === d) hiMeta = c; } catch (e) { /* none */ }
    if (!hiMeta && Date.now() - hiAsked > 600000) {
      hiAsked = Date.now();
      fetch(EX_BASE + 'highlights/' + d + '.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
        if (!m || m.date !== d || !m.stories) return;
        hiMeta = { date: d, by: {} };
        m.stories.forEach(function (z) { if (z.id && z.app && z.cover) hiMeta.by[z.id] = { app: z.app, cover: z.cover }; });
        try { localStorage.setItem('hb-hi', JSON.stringify(hiMeta)); } catch (e) { /* this visit only */ }
        if (window.HBHome && window.HBHome.redraw) window.HBHome.redraw(true);
      }).catch(function () { /* pictures today */ });
    }
    return hiMeta;
  }

  function storyRings(L, lead) {
    var picks = [], ig = loadIG();
    function byId(id) { return document.querySelector('.item[data-story-id="' + id + '"]'); }
    if (ig) {
      ig.stories.forEach(function (x, k) {
        var it = byId(x.id), l = it && it.closest('section.lane');
        if (it && l) picks.push([it, l, k]);
      });
    }
    if (picks.length < 3) {
      picks = [];
      // the same five the slides will use (insta.mjs topFive): each section's lead, then each section's second
      for (var rd = 0; picks.length < 5 && rd < 6; rd++) L.forEach(function (l) { var it = storiesOf(l)[rd]; if (it && picks.length < 5) picks.push([it, l, -1]); });
    }
    if (picks.length < 3) return null;
    var seen = ringSeen();
    var hi = loadHi(), bf = beforeItem(), ex = loadEx() && exItem(), fin = loadFin() && finItem();
    var row = mk('div', 'hm-rings');
    row.setAttribute('role', 'list');
    row.setAttribute('aria-label', 'Today’s top stories');
    function videoRing(v, id, name, use) {
      var eb = mk('button', 'hm-ring hm-ring-ex' + (seen.indexOf(id) >= 0 ? ' seen' : ''));
      eb.type = 'button';
      eb.dataset.id = id;
      eb.setAttribute('role', 'listitem');
      eb.setAttribute('aria-label', name + ', a short video: ' + v.head);
      var eo = mk('span', 'hm-ring-o'), ei = mk('img', 'hm-ring-img'); ei.src = v.src; ei.alt = ''; ei.decoding = 'async';
      eo.appendChild(ei);
      eo.insertAdjacentHTML('beforeend', RING_PLAY);
      eb.appendChild(eo);
      eb.appendChild(mk('span', 'hm-ring-n', name));
      eb.hbSet = function () { return { use: use, slides: [v] }; };
      eb.addEventListener('click', function () { storyFlow(id); });
      row.appendChild(eb);
    }
    if (ex) videoRing(ex, 'explained', 'Explained', 'ring_video');
    if (fin) videoRing(fin, 'finance', 'Finance', 'ring_finance');
    // "Before the news" as a story too (owner, 2026-12-27), first in the row: the word's picture, its reflection in full
    if (bf) {
      var bb = mk('button', 'hm-ring hm-ring-before' + (seen.indexOf('before') >= 0 ? ' seen' : ''));
      bb.type = 'button';
      bb.dataset.id = 'before';
      bb.setAttribute('role', 'listitem');
      bb.setAttribute('aria-label', 'Before the news: ' + bf.word);
      var bo = mk('span', 'hm-ring-o');
      if (bf.img) { var bi = mk('img', 'hm-ring-img'); bi.src = bf.img; bi.alt = ''; bi.decoding = 'async'; bo.appendChild(bi); }
      else bo.appendChild(mk('span', 'hm-ring-img hm-ring-word', (bf.word || 'B').charAt(0).toUpperCase()));
      bb.appendChild(bo);
      bb.appendChild(mk('span', 'hm-ring-n', bf.word || 'Before'));
      bb.hbSet = function () { return { use: 'home_before', slides: [bf] }; };
      bb.addEventListener('click', function () { storyFlow('before'); });
      row.appendChild(bb);
    }
    // New in AI as a ring too (owner, 2026-12-27: "add a story for the AI models as well"): the newest model's picture,
    // opens the model cards; first in the row
    var aiRing = null;
    knowAI();
    var ams = aiData && aiData.models && aiData.models.length ? aiData.models.slice().sort(function (a, b) { return a.released < b.released ? 1 : -1; }) : null;
    if (ams) {
      aiRing = mk('button', 'hm-ring hm-ring-newai' + (seen.indexOf('ai') >= 0 ? ' seen' : ''));
      aiRing.type = 'button';
      aiRing.dataset.id = 'ai';
      aiRing.setAttribute('role', 'listitem');
      aiRing.setAttribute('aria-label', 'New in AI: the latest AI models');
      var ao = mk('span', 'hm-ring-o');
      var ai = mk('img', 'hm-ring-img'); ai.src = AI_ART + ams[0].id + '-' + ams[0].released + '.jpg'; ai.alt = ''; ai.decoding = 'async';
      ao.appendChild(ai);
      aiRing.appendChild(ao);
      aiRing.appendChild(mk('span', 'hm-ring-n', 'New in AI'));
      aiRing.hbSet = function () { return { ai: true, use: 'home_stories', enter: function () { ringMark('ai'); }, slides: [{ ai: true, id: 'ai', src: ai.src, head: 'New in AI', lane: 'New in AI' }] }; };
      aiRing.addEventListener('click', function () { storyFlow('ai'); });
    }
    picks.forEach(function (p) {
      var it = p[0], id = it.dataset.storyId;
      var info = window.HBStoryArtInfo && window.HBStoryArtInfo(it);
      var name = (info && info.who) || laneName(p[1]);
      var b = mk('button', 'hm-ring hm-ring-' + laneKey(p[1]) + (seen.indexOf(id) >= 0 ? ' seen' : ''));
      b.type = 'button';
      b.dataset.id = id;
      b.setAttribute('role', 'listitem');
      b.setAttribute('aria-label', headline(it));
      var o = mk('span', 'hm-ring-o');
      var im = art(it, 'hm-ring-img');
      if (im) o.appendChild(im);
      if (hi && hi.by[id]) o.insertAdjacentHTML('beforeend', RING_PLAY);
      b.appendChild(o);
      b.appendChild(mk('span', 'hm-ring-n', name));
      b.hbSet = function () { return { use: 'home_stories', slides: [storySlide(p)] }; };
      b.addEventListener('click', function () { storyFlow(id); });
      row.appendChild(b);
    });
    if (aiRing) row.insertBefore(aiRing, row.firstChild);
    // today's quiz and The Hour Word as stories too (owner, 2026-12-27: "two more stories, one for the quiz and one for the game");
    // seen once played today
    function playRing(id, label, aria, icon, done, fn, slide) {
      var r = mk('button', 'hm-ring hm-ring-play hm-ring-p' + id + (done ? ' seen' : ''));
      r.type = 'button'; r.dataset.id = id; r.setAttribute('role', 'listitem'); r.setAttribute('aria-label', aria);
      var o = mk('span', 'hm-ring-o'); o.innerHTML = '<span class="hm-ring-playic" aria-hidden="true">' + icon + '</span>';
      r.appendChild(o); r.appendChild(mk('span', 'hm-ring-n', label));
      r.hbSet = function () { return { slides: [slide] }; };   // a tap plays at once; on the way through the stories it is a slide
      r.addEventListener('click', function () { if (HC.use) HC.use('ring_' + id); fn(); });
      row.appendChild(r);
    }
    if (quizHere()) playRing('quiz', 'Quiz', 'Today\u2019s quiz', '<b>?</b>', !!q().played, playQuiz,
      igMeta && igMeta.date === edDate() && igMeta.quiz && igMeta.slides[6] ? { quiz: true, src: IG_BASE + igMeta.date + '/' + igMeta.slides[6], lane: 'Today\u2019s quiz', head: 'Today\u2019s quiz question' }
        : { tip: true, play: 'quiz', icon: '<b>?</b>', id: 'quiz', k: 'Daily quiz', title: 'How much of today stuck?', text: 'A few quick questions on today\u2019s stories. It takes about a minute.', cta: 'Play today\u2019s quiz', go: playQuiz, lane: 'Today\u2019s quiz' });
    if (window.HBGames) playRing('word', 'Word', 'The Hour Word', '<i>H</i><i>O</i><i>U</i><i>R</i>', !gamesLeft().word, function () { openGames('word'); },
      { tip: true, play: 'word', icon: '<i>H</i><i>O</i><i>U</i><i>R</i>', id: 'word', k: 'Daily game', title: 'The Hour Word', text: 'One word from today\u2019s news, six tries. Can you get it?', cta: 'Play today\u2019s word', go: function () { openGames('word'); }, lane: 'The Hour Word' });
    var tr = tipsRing();
    if (tr) { if (tr.fresh) row.insertBefore(tr.el, row.firstChild); else row.appendChild(tr.el); }   // AI models first (owner, 2026-12-27: "a separate set of stories at the top. Lets prioritise that")
    var gr = giftRing(seen);
    if (gr) row.insertBefore(gr, row.firstChild);
    // unread first (owner, 2026-12-27: "if some story is not viewed and rest are, show the unread ones first"); the default
    // order holds inside each group. Only when the row is drawn, so a ring never jumps while the reader is looking at it.
    Array.prototype.filter.call(row.children, function (r) { return r.classList.contains('seen'); }).forEach(function (r) { row.appendChild(r); });
    warmStories([ex, bf].filter(Boolean).concat(picks.map(storySlide)), ams);
    return row;
  }
  // load the stories' pictures in the background once Home is drawn (owner, 2026-12-27: "the images appear loaded already"):
  // the story slides, the AI cards' art, the What's new shots. The browser keeps them, so the viewer opens on a loaded picture.
  var warmed = {};
  function warmStories(list, ams) {
    var urls = list.map(function (s) { return s.src || s.img; });
    if (ams) {
      ams.slice(0, 6).forEach(function (m) { urls.push(AI_ART + m.id + '-' + m.released + '.jpg'); });
      try { aiTop().forEach(function (x) { var m = x.kind === 'model' ? modelFor(x) : (aiData.models || []).filter(function (q) { return q.maker === x.maker; })[0]; if (m) urls.push(AI_ART + m.id + '-' + m.released + '.jpg'); }); } catch (e) { /* ignore */ }
    }
    try { tipsList().forEach(function (t) { urls.push(t.shot || '/brand/tips/' + t.id + '.jpg'); }); } catch (e) { /* ignore */ }
    urls = urls.filter(function (u, k) { return u && !warmed[u] && urls.indexOf(u) === k; });
    if (!urls.length) return;
    var go = function () {
      var k = 0;
      (function next() {   // two at a time, so Home's own pictures are not held up
        if (k >= urls.length) return;
        var u = urls[k++]; warmed[u] = 1;
        var im = new Image(); im.decoding = 'async';
        im.onload = im.onerror = next;
        im.src = u;
      })();
      setTimeout(function () { (function n2() { if (k >= urls.length) return; var u = urls[k++]; warmed[u] = 1; var im = new Image(); im.onload = im.onerror = n2; im.src = u; })(); }, 50);
    };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 600);
  }

  // ---- the story viewer: the Instagram slides, full screen, with a bar per story ----
  var STORY_MS = 7000;
  function beforeItem() {
    var pt = document.querySelector('.pause-text');
    var text = pt && pt.textContent.replace(/\s+/g, ' ').trim();
    if (!text) return null;
    var pw = pt.querySelector('.pause-word'), wa = window.HBWordArt && window.HBWordArt();
    return { before: true, id: 'before', word: pw ? pw.textContent.trim() : '', text: text, img: wa ? wa.src : '', lane: 'Before the news', head: 'Before the news' };
  }
  // ---- What's new: how to get more from the app (owner, 2026-12-27: "a story for what's new … sections, how to use the app
  // better, AI updates, save stories under folders, set reminders, events like the current event, themes … use it for
  // onboarding and to improve cross-sell and learning"). Text slides in the story viewer; each one's button opens the
  // feature itself. Only tips this device can use are shown. A new reader sees the ring first; once seen, it moves last.
  var TIPS_SEEN = 'hb-tips-seen-v1';
  // a nudge leaves the moment its job is done (owner, 2026-12-28: "after signing in the nudge is still there"): signed in →
  // every sign-in ask on the page goes, without waiting for the next visit
  document.addEventListener('hb:account', function () {
    if (!(window.HBAccount && window.HBAccount.signedIn())) return;
    accCard = null;
    document.querySelectorAll('.acc-nudge').forEach(function (n) { n.style.transition = 'opacity .25s, max-height .3s'; n.style.opacity = '0'; setTimeout(function () { n.remove(); }, 300); });
  });
  // the new things as short films (owner, 2027-01-01: "video animations ... to show what's new"), made by tools/video/whatsnew/
  var WN_BASE = EX_BASE + 'whatsnew/2027-01/';
  function firstRing(list) { for (var n = 0; n < list.length; n++) { var r = document.querySelector('.hm-rings .hm-ring[data-id="' + list[n] + '"]'); if (r) { storyFlow(list[n]); return true; } } return false; }
  function tipsList() {
    var t = [], you = function (act) { return function () { if (window.HBYouGo) window.HBYouGo(act); }; };
    var nat = native();
    if (nat && !appBuild) knowBuild();
    // a new version, quietly (owner, 2026-12-28: "silently nudge users that a new version is live"): the first tip in What's
    // new. Its id carries the version, so the ring turns unread and moves first once per release; no popup.
    if (nat && appBuild) knowLatest();
    if (nat && appBuild && latest && latest.version && appBuild.v && newer(latest.version, appBuild.v)) {
      var ios = appBuild.pf === 'ios', url = ios ? 'https://apps.apple.com/app/id6817195056' : 'https://play.google.com/store/apps/details?id=app.thehourbrief';
      t.push({ id: 'update-' + latest.version, shot: '/brand/logo-256.png', where: ios ? 'App Store \u203a The Hour Brief' : 'Google Play \u203a The Hour Brief', k: 'New version',
        title: 'Version ' + latest.version + ' is live', text: (latest.news ? latest.news + ' ' : '') + 'You have ' + appBuild.v + '. Updating takes a minute; your streak and saved stories stay.',
        cta: ios ? 'Update on the App Store' : 'Update on Google Play',
        go: function () { if (HC.use) HC.use('update_tap'); var P = (window.Capacitor && window.Capacitor.Plugins) || {}; if (P.Browser) P.Browser.open({ url: url }).catch(function () { window.open(url, '_system'); }); else window.open(url, '_system'); } });
    }
    // the gift programme has its own ring in the row (giftRing), so it is not here as well
    var today = Array.prototype.map.call(document.querySelectorAll('section.lane .item[data-story-id]'), function (e) { return e.dataset.storyId; });
    t.push({ id: 'films', film: 'films', where: 'Home \u203a the story rings', k: 'New', title: 'The top stories, as short films', text: 'Tap a story ring and watch the day\u2019s top news in 3D, about 15 seconds each.', cta: 'Watch today\u2019s stories', go: function () { if (!firstRing(today)) tab('today'); } });
    t.push({ id: 'talk', film: 'talk', where: 'The player \u203a Conversation', k: 'New', title: 'The podcast is a conversation', text: 'Asha and Arjun, our two AI voices, talk through the day\u2019s big stories: what happened, why it matters and what comes next.', cta: 'Listen to the conversation', go: function () { listenTalk(); } });
    if (aiData && aiData.items && aiData.items.length)
      t.push({ id: 'ai', film: 'ai', where: 'Home \u203a the New in AI ring', k: 'New', title: 'AI, without the overload', text: 'Each morning we pick the top AI launches: what each is, and what you can use it for. Everything else and every model sits one swipe away.', cta: 'See today\u2019s AI', go: function () { openAI(); } });
    t.push({ id: 'explained', film: 'explained', where: 'Home \u203a the Explained ring', k: 'New', title: 'One big story, explained', text: 'Every day one story gets a short film of its own. Money ideas get theirs too, in Finance Explained.', cta: 'Watch Explained', go: function () { if (!firstRing(['explained', 'finance'].concat(today))) tab('today'); } });
    t.push({ id: 'word', film: 'word', where: 'Challenge \u203a The Hour Word', k: 'Daily game', title: 'The Hour Word', text: 'One word from today\u2019s news, six tries. Keep a streak and collect badges.', cta: 'Play today\u2019s word', go: function () { if (window.HBQuizTab) window.HBQuizTab('games'); setTimeout(function () { if (window.HBGames) window.HBGames.word(); }, 400); } });
    t.push({ id: 'saved', where: 'You \u203a Saved stories', k: 'Tip', title: 'Save stories into folders', text: 'Tap the bookmark on any story to save it. Then file it into your own folders, like Interview prep or Ideas.', cta: 'Open saved stories', go: you('saved') });
    if (nat) t.push({ id: 'reminder', where: 'You \u203a Your morning \u203a Daily reminder', k: 'Tip', title: 'Get it every morning', text: 'Set a daily reminder for the time that suits you. The brief is ready by 7 AM.', cta: 'Set my reminder', go: you('reminder') });
    // the home-screen widget (owner, 2026-12-27: "doesn't need to be extra screen … keep it in the what's new")
    var wb = appBuild && WIDGET_BUILD[appBuild.pf], pinned = false;
    try { pinned = !!(window.HBNative && window.HBNative.widgetCount && window.HBNative.widgetCount() > 0); } catch (e) { pinned = false; }
    if (nat && wb && appBuild.n >= wb && !pinned) {
      var ios = appBuild.pf === 'ios', pin = !ios && canPin();
      t.push({ id: 'widget', where: ios ? 'Home screen \u203a hold \u203a + \u203a Hour Brief' : 'Home screen \u203a hold \u203a Widgets \u203a The Hour Brief', k: 'Tip', title: 'The brief on your home screen',
        text: pin ? 'Add the widget: the top story in AI, business and markets every morning, one tap from your home screen.' : ios ? 'Touch and hold an empty spot on your home screen, tap +, search for \u201cHour Brief\u201d and add the widget.' : 'Touch and hold an empty spot on your home screen, tap Widgets, find The Hour Brief and drag it on.',
        cta: pin ? 'Add the widget' : 'Got it', go: function () { if (pin) { try { window.HBNative.pinWidget(); } catch (e) { /* the steps are on the slide */ } } } });
    }
    t.push({ id: 'sections', where: 'You \u203a Sections', k: 'Tip', title: 'Only the sections you want', text: 'Hide what you don\u2019t read: AI & Tech, Business or Stock Market. Show them again any time.', cta: 'Choose sections', go: you('sections') });
    t.push({ id: 'theme', where: 'You \u203a Theme', k: 'Tip', title: 'Make it yours', text: 'Pick a theme. Night is easy on your eyes after dark, and a streak unlocks more.', cta: 'Pick a theme', go: you('theme') });
    return t;
  }
  // ---- the gift programme as a story (owner, 2026-12-31: "show the referral thing in the story section and keep it there until
  // the referral program is live. every morning surface the referral once"): first in the row each day until it is seen, then
  // last with the other seen ones; gone when gift.js's season ends.
  function giftOn() { return !!(window.HBGift && window.HBGift.season && window.HBGift.season()); }
  function giftRing(seen) {
    if (!giftOn()) return null;
    var mine = null, n = 0;
    try { mine = JSON.parse(localStorage.getItem('hb-gift-v1') || 'null'); n = Number(JSON.parse(localStorage.getItem('hb-gift-last') || '0')) || 0; } catch (e) { /* no gift yet */ }
    var has = !!(mine && mine.code), b = mk('button', 'hm-ring hm-ring-gift' + (seen.indexOf('gift') >= 0 ? ' seen' : ''));
    b.type = 'button'; b.dataset.id = 'gift';
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', 'Gift The Hour Brief to a friend');
    var o = mk('span', 'hm-ring-o'), ic = mk('span', 'hm-ring-giftic'), im = mk('img');
    im.src = '/brand/xmas/gift-red.webp'; im.alt = ''; im.decoding = 'async';
    ic.appendChild(im); o.appendChild(ic); b.appendChild(o);
    b.appendChild(mk('span', 'hm-ring-n', 'Gift it'));
    b.hbSet = function () {
      return { use: 'ring_gift', enter: function () { ringMark('gift'); }, slides: [{ tip: true, id: 'gift', tipId: 'gift', src: '/brand/xmas/' + (has ? 'tree-a' : 'gift-red') + '.webp', art: true, lane: 'Gift The Hour Brief', k: 'Until 6 January',
        title: n ? n + (n === 1 ? ' friend has' : ' friends have') + ' opened your gift' : has ? 'Your New Year gift is ready to send' : 'Give a friend a smarter 2027',
        text: (has ? 'Send your link to one more friend. Each one who unwraps it puts a present under your tree.' : 'Wrap a free gift link with your name on it. When a friend unwraps it, a present lands under your tree.') + ' The top 3 gifters on 6 January win a surprise gift.',
        cta: has ? 'Send my gift' : 'Wrap a gift', go: function () { window.HBGift.open(); } }] };
    };
    b.addEventListener('click', function () { storyFlow('gift'); });
    return b;
  }
  function tipsRing() {
    var list = tipsList();
    if (!list.length) return null;
    // a new or changed tip makes it unseen again, so it moves back to first like a fresh story (owner, 2026-12-27)
    var sig = list.map(function (x) { return x.id; }).join(','), seen = false;
    try { seen = (localStorage.getItem(TIPS_SEEN) || '').split(',').filter(function (z) { return z !== 'gift'; }).join(',') === sig; } catch (e) { /* ignore */ }
    var b = mk('button', 'hm-ring hm-ring-tips' + (seen ? ' seen' : ''));
    b.type = 'button';
    b.dataset.id = 'tips';
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', 'What\u2019s new: tips for the app');
    var o = mk('span', 'hm-ring-o');
    o.innerHTML = '<span class="hm-ring-tipsic" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg></span>';
    b.appendChild(o);
    b.appendChild(mk('span', 'hm-ring-n', 'What\u2019s new'));
    b.hbSet = function () {
      return { use: 'tips_open', enter: function () { try { localStorage.setItem(TIPS_SEEN, sig); } catch (e) { /* ignore */ } b.classList.add('seen'); },
        slides: tipsList().map(function (x) {
          var note = { tip: true, id: 'tip-' + x.id, k: x.k, title: x.title, text: x.text, where: x.where, src: x.shot || '/brand/tips/' + x.id + '.jpg', cta: x.cta, go: x.go, lane: 'What\u2019s new', tipId: x.id };
          if (!x.film) return note;
          note.src = WN_BASE + x.film + '.jpg';           // the film won't play: the same thing in words, with its picture
          return { tip: true, id: note.id, tipId: x.id, head: x.title, video: WN_BASE + x.film + '.mp4', src: note.src, cta: x.cta, go: x.go, lane: note.lane, still: note };
        }) };
    };
    b.addEventListener('click', function () { storyFlow('tips'); });
    return { el: b, fresh: !seen };
  }

  // a story's slide: its film when there is one, else the picture
  function storySlide(p) {
    var pic = pictureSlide(p), f = hiMeta && hiMeta.date === edDate() && hiMeta.by[pic.id];
    return f ? { id: pic.id, story: pic.id, video: EX_BASE + f.app, src: EX_BASE + f.cover, lane: pic.lane, head: pic.head, still: pic } : pic;
  }
  // the day's Instagram picture, or (until it exists) drawn from the edition
  function pictureSlide(p) {
    var made = igMeta && igMeta.date === edDate() && p[2] >= 0;
    return { id: p[0].dataset.storyId, item: p[0], own: !made, src: made ? IG_BASE + igMeta.date + '/' + igMeta.slides[p[2] + 1] : (window.HBStoryArtSrc && window.HBStoryArtSrc(p[0])) || '', lane: laneName(p[1]), head: headline(p[0]) };
  }
  // ---- the story viewer (owner, 2026-12-29: "let the users slide from one set of stories to another easily without closing …
  // follow whatever Instagram does"). Every ring is a set of slides with its own bars. A tap on the right (or the timer) goes to
  // the next slide and, after a set's last one, turns the cube to the next ring; a tap on the left goes back; a sideways swipe
  // goes straight to the next or previous ring and follows the finger; hold pauses; swipe down closes. Opened on an unread
  // ring it runs through the unread ones and then closes to Home; opened on a read one it runs to the end of the row.
  // sets: [{ id, seen, slides, use, enter, ai }]; ai: the model cards (their own full-screen deck), one stop in the same row.
  function storyFlow(id) {
    var sets = [], at = 0;
    Array.prototype.forEach.call(document.querySelectorAll('.hm-rings .hm-ring'), function (r) {
      var s = r.hbSet && r.hbSet();
      if (!s || !s.slides.length) return;
      s.id = r.dataset.id; s.seen = r.classList.contains('seen');
      if (s.id === id) at = sets.length;
      sets.push(s);
    });
    if (sets.length) enterSet({ sets: sets, unread: !sets[at].seen, used: {} }, at);
  }
  function canEnter(flow, k, dir) { return !!flow.sets[k] && !(dir > 0 && flow.unread && flow.sets[k].seen); }
  function arrive(flow, k) {
    var s = flow.sets[k];
    if (s.use && !flow.used[s.use]) { flow.used[s.use] = 1; if (HC.use) HC.use(s.use); }
    if (s.enter) s.enter();
  }
  function enterSet(flow, k) {
    if (!flow.sets[k].ai) { storyViewer(flow, k); return; }
    arrive(flow, k);
    openAI(null, null, null, false, {
      next: function () { if (!canEnter(flow, k + 1, 1)) return false; storyViewer(flow, k + 1); return true; },
      prev: function () { if (!canEnter(flow, k - 1, -1)) return false; storyViewer(flow, k - 1); return true; }
    });
  }
  var SV_X = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  // one side of the cube: bars, name, picture or text, button
  function svFace(set) {
    var f = { el: mk('div', 'sv-face'), bars: mk('div', 'sv-bars'), top: mk('div', 'sv-top'), who: mk('span', 'sv-who'), stage: mk('div', 'sv-stage'), img: mk('img', 'sv-img'), txt: mk('div', 'sv-text'), cta: mk('button', 'sv-cta') };
    f.img.alt = ''; f.cta.type = 'button';
    f.top.appendChild(f.who);
    f.stage.appendChild(f.img); f.stage.appendChild(f.txt);
    [f.bars, f.top, f.stage, f.cta].forEach(function (e) { f.el.appendChild(e); });
    svBars(f, set);
    return f;
  }
  function svBars(f, set) { f.bars.textContent = ''; set.slides.forEach(function () { var s = mk('span', 'sv-bar'); s.appendChild(mk('i')); f.bars.appendChild(s); }); }
  function svPaint(f, s, last) {
    var el = f.el, img = f.img, txt = f.txt;
    txt.textContent = ''; txt.style.backgroundImage = ''; txt.scrollTop = 0;
    el.classList.toggle('sv-is-video', !!s.video);
    var note = s.tip && !s.video;                    // a What's new slide in words; with a film it is painted like any film
    el.classList.toggle('sv-is-text', !!(s.before || note || s.own));
    el.classList.toggle('sv-is-story', !!s.own);
    el.classList.toggle('sv-is-tip', !!note);
    if (note) {
      img.removeAttribute('src');
      if (s.icon) { var ic = mk('div', 'sv-play-ic hm-ring-p' + s.play); ic.innerHTML = '<span class="hm-ring-playic" aria-hidden="true">' + s.icon + '</span>'; txt.appendChild(ic); }
      if (s.src) {
        var shot = mk('img', 'sv-tip-shot' + (s.art ? ' sv-tip-art' : '')); shot.src = s.src; shot.alt = ''; shot.decoding = 'async';
        shot.onerror = function () { shot.remove(); };
        txt.appendChild(shot);
      }
      txt.appendChild(mk('span', 'sv-text-k', s.k));
      txt.appendChild(mk('b', 'sv-text-w', s.title));
      txt.appendChild(mk('p', 'sv-text-p', s.text));
      if (s.where) txt.appendChild(mk('span', 'sv-tip-where', 'Where: ' + s.where));
    } else if (s.before) {
      img.removeAttribute('src');
      txt.style.backgroundImage = s.img ? 'linear-gradient(180deg, rgba(11,10,20,0.35), rgba(11,10,20,0.92) 55%), url(' + s.img + ')' : '';
      // the heading on a light card (owner, 2026-12-28: the photo's top is busy, so the gold label and the word got lost)
      var hd = mk('div', 'sv-before-hd');
      hd.appendChild(mk('span', 'sv-text-k', 'Before the news'));
      if (s.word) hd.appendChild(mk('b', 'sv-text-w', s.word));
      txt.appendChild(hd);
      txt.appendChild(mk('p', 'sv-text-p', s.text));
    } else if (s.own) {
      img.removeAttribute('src');
      var info = s.src && window.HBStoryArtInfo && window.HBStoryArtInfo(s.item), tk = s.item.querySelector('p.takeaway'), take = '';
      if (tk) { tk = tk.cloneNode(true); var lb = tk.querySelector('.takeaway-label'); if (lb) lb.remove(); take = tk.textContent.replace(/\s+/g, ' ').trim(); }
      if (s.src) {
        var pic = mk('div', 'sv-story-pic'), pi = mk('img'); pi.src = s.src; pi.alt = ''; pi.decoding = 'async'; pi.onerror = function () { pic.remove(); };
        pic.appendChild(pi);
        if (info && info.kind !== 'art' && info.credit) pic.appendChild(mk('span', 'sv-story-credit', info.credit));   // the licence asks for it
        txt.appendChild(pic);
      }
      var body = mk('div', 'sv-story-b');
      body.appendChild(mk('b', 'sv-story-h', s.head));
      if (take) { body.appendChild(mk('span', 'sv-text-k', 'Takeaway')); body.appendChild(mk('p', 'sv-text-p', take)); }
      txt.appendChild(body);
    } else { img.src = s.src; img.alt = s.head || ''; }
    f.who.textContent = s.lane;
    f.cta.textContent = s.tip ? s.cta : s.film ? (last ? 'Read today’s brief' : 'Next story') : s.quiz ? 'Play today’s quiz' : s.before ? (last ? 'Read today’s brief' : 'Next: today’s stories') : s.ai ? 'See the AI cards' : 'Read the story';
  }
  function storyViewer(flow, k) {
    if (document.querySelector('.sv:not(.sv-out)')) return;
    var sets = flow.sets, list = sets[k].slides, i = 0, t0 = 0, left = STORY_MS, dur = STORY_MS, timer = 0, raf = 0, held = false, gone = false, learnt = function () {};
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sv = mk('div', 'sv');
    sv.setAttribute('role', 'dialog');
    sv.setAttribute('aria-modal', 'true');
    sv.setAttribute('aria-label', 'Today’s stories');
    var F = svFace(sets[k]), stage = F.stage, img = F.img, txt = F.txt, cta = F.cta, bars = F.bars, top = F.top;
    var x = mk('button', 'sv-x');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.innerHTML = SV_X;
    top.appendChild(x);
    img.onerror = function () { var s = list[i]; if (s && s.item && !s.own) { s.own = true; s.src = (window.HBStoryArtSrc && window.HBStoryArtSrc(s.item)) || ''; if (!gone) show(); } };   // the slide's picture didn't load
    // the Explained video: one <video>, made only when a set has one
    var vid = null, sound = null, isVid = function () { return !!(list[i] && list[i].video); };
    var SND = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>';
    if (sets.some(function (z) { return z.slides.some(function (q) { return q.video; }); })) {
      vid = mk('video', 'sv-img sv-vid');
      vid.playsInline = true; vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', ''); vid.preload = 'none'; vid.disableRemotePlayback = true;
      stage.insertBefore(vid, txt);
      sound = mk('button', 'sv-x sv-snd'); sound.type = 'button';
      top.insertBefore(sound, x);
      sound.addEventListener('click', function () { vid.muted = !vid.muted; sayMute(); });
      vid.addEventListener('ended', function () { if (isVid()) next(); });
      vid.addEventListener('error', function () { if (!isVid() || !vid.getAttribute('src')) return; if (list[i].still) { list[i] = list[i].still; vid.removeAttribute('src'); if (!gone) show(); } else next(); });   // a story's film that won't play: its picture
    }
    function sayMute() { sound.innerHTML = SND + (vid.muted ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>' : '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>'); sound.setAttribute('aria-label', vid.muted ? 'Sound on' : 'Sound off'); sound.classList.toggle('off', vid.muted); }
    function play() {   // phones may refuse sound without a tap: then it plays silently, with the speaker lit to turn it on
      var p = vid.play();
      if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError' && !vid.muted && isVid() && !held && !gone) { vid.muted = true; sayMute(); play(); } });
    }
    var prevZ = mk('button', 'sv-tap sv-prev'); prevZ.type = 'button'; prevZ.setAttribute('aria-label', 'Previous story');
    var nextZ = mk('button', 'sv-tap sv-next'); nextZ.type = 'button'; nextZ.setAttribute('aria-label', 'Next story');
    stage.appendChild(prevZ);
    stage.appendChild(nextZ);
    sv.appendChild(F.el);
    document.body.appendChild(sv);
    document.documentElement.classList.add('sv-on');
    // the next slide's picture, ahead of time (also the first of the next ring)
    function warm(s) { if (s && s.src) { var w = new Image(); w.src = s.src; } }
    function fill(n, f) { var b = bars.children[n]; if (b) b.firstChild.style.transform = 'scaleX(' + f + ')'; }
    function show() {
      var s = list[i];
      stop();
      for (var n = 0; n < list.length; n++) fill(n, n < i ? 1 : 0);
      svPaint(F, s, !canEnter(flow, k + 1, 1));
      if (vid) {
        if (s.video) {
          if (window.HBListen && window.HBListen.state && window.HBListen.state() === 'playing' && window.HBListen.stop) window.HBListen.stop();   // two voices at once
          vid.poster = s.src; if (vid.getAttribute('src') !== s.video) vid.src = s.video;   // Explained, then Finance: each its own film
          try { vid.currentTime = 0; } catch (e) { /* not loaded yet */ }
          sayMute();
        } else vid.pause();
      }
      if (!s.quiz && !s.tip) ringMark(s.id);
      warm(list[i + 1] || (sets[k + 1] && sets[k + 1].slides[0]));
      // a reflection gets time to be read: about 4 words a second, 10-30 seconds
      left = s.before ? Math.min(30000, Math.max(10000, s.text.split(' ').length * 250)) : s.tip && !s.video ? Math.max(6000, s.text.split(' ').length * 260) : s.own ? Math.min(20000, Math.max(STORY_MS, txt.textContent.split(' ').length * 250)) : STORY_MS;
      dur = left;
      run();
    }
    function stop() { cancelAnimationFrame(raf); clearTimeout(timer); }
    function run() {
      stop();
      if (held || gone) return;
      if (isVid()) { play(); (function bar() { fill(i, vid.duration ? Math.min(1, vid.currentTime / vid.duration) : 0); raf = requestAnimationFrame(bar); })(); return; }
      t0 = Date.now();
      timer = setTimeout(next, left);
      (function step() { fill(i, 1 - Math.max(0, left - (Date.now() - t0)) / dur); raf = requestAnimationFrame(step); })();
    }
    function pause() { if (held) return; held = true; stop(); if (isVid()) vid.pause(); else left = Math.max(0, left - (Date.now() - t0)); }
    function resume() { if (!held) return; held = false; run(); }
    // ---- between rings: a cube, as on Instagram ----
    var side = null, sideDir = 0, turning = false;   // side: the face coming in
    function pose(p) {   // p: 0 = here, 1 = the next ring in front, -1 = the previous one
      var h = sv.clientWidth / 2, at = function (deg) { return 'translateZ(' + -h + 'px) rotateY(' + deg + 'deg) translateZ(' + h + 'px)'; };
      F.el.style.transform = at(-90 * p);
      F.el.style.filter = 'brightness(' + (1 - 0.45 * Math.abs(p)) + ')';
      if (side) { side.el.style.transform = at(90 * sideDir - 90 * p); side.el.style.filter = 'brightness(' + (0.55 + 0.45 * Math.abs(p)) + ')'; }
    }
    function bring(dir) {   // the neighbour's face, drawn before it turns in
      if (side && sideDir === dir) return true;
      drop();
      if (!canEnter(flow, k + dir, dir)) return false;
      var z = sets[k + dir];
      side = svFace(z); sideDir = dir;
      side.el.setAttribute('aria-hidden', 'true');
      var sx = mk('span', 'sv-x'); sx.innerHTML = SV_X; side.top.appendChild(sx);
      svPaint(side, z.slides[0], !canEnter(flow, k + dir + 1, 1));
      if (z.slides[0].video) { side.el.classList.remove('sv-is-video'); }   // its cover, until it plays
      sv.appendChild(side.el);
      sv.classList.add('sv-cube');
      return true;
    }
    function drop() { if (side && side.el.parentNode) side.el.parentNode.removeChild(side.el); side = null; sideDir = 0; sv.classList.remove('sv-cube'); F.el.style.transform = F.el.style.filter = ''; }
    function turn(from, to, done) {
      var t1 = performance.now(), ms = calm ? 0 : 90 + 260 * Math.abs(to - from);
      turning = true;
      (function step(now) {
        if (gone) return;
        var u = ms ? Math.min(1, Math.max(0, (now - t1) / ms)) : 1;
        pose(from + (to - from) * (1 - Math.pow(1 - u, 3)));
        if (u < 1) requestAnimationFrame(step); else { turning = false; done(); }
      })(t1);
    }
    // to the ring beside this one; nothing further on: everything is finished, back to Home
    function goSet(dir, from) {
      if (turning) return;
      stop();
      if (vid) vid.pause();
      if (!bring(dir)) {
        if (dir > 0) { close(); return; }
        if (from) turn(from, 0, function () { drop(); held = false; run(); }); else { i = 0; show(); }
        return;
      }
      held = true;
      turn(from || 0, dir, function () {
        k += dir; held = false;
        if (sets[k].ai) { gone = true; enterSet(flow, k); leave(true); return; }
        list = sets[k].slides; i = 0;
        svBars(F, sets[k]);
        arrive(flow, k);
        show();
        var old = side; side = null; sideDir = 0;      // the new face is in place underneath: take the drawn one away
        F.el.style.transform = F.el.style.filter = '';
        requestAnimationFrame(function () { if (old.el.parentNode) old.el.parentNode.removeChild(old.el); if (!side) sv.classList.remove('sv-cube'); });
      });
    }
    function next() { if (turning) return; if (i < list.length - 1) { i++; show(); } else goSet(1); }
    function prev() { if (turning) return; if (i > 0) { i--; show(); } else goSet(-1); }
    function leave(over) {   // over: something else has opened on top (the AI cards)
      gone = true; stop();
      if (vid) { vid.pause(); vid.removeAttribute('src'); try { vid.load(); } catch (e) { /* ignore */ } }
      document.removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', vis);
      if (!over) document.documentElement.classList.remove('sv-on');
      sv.classList.add('sv-out');
      setTimeout(function () { if (sv.parentNode) sv.parentNode.removeChild(sv); }, 200);
    }
    function close() { if (!gone) leave(false); }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') prev(); }
    function vis() { if (document.hidden) pause(); else if (!downAt && !turning) resume(); }
    document.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', vis);
    x.addEventListener('click', close);
    // press and hold pauses; a quick tap moves on; sideways turns to the next ring with the finger; a swipe down closes
    var downAt = 0, y0 = 0, x0 = 0, way = '', noTap = 0, hold = 0, p = 0;
    function down(e) {
      if (turning || e.touches.length > 1) return;
      var q = e.touches[0]; downAt = Date.now(); way = ''; p = 0; y0 = q.clientY; x0 = q.clientX;
      clearTimeout(hold); hold = setTimeout(function () { if (downAt && !way) pause(); }, 220);
    }
    function move(e) {
      if (!downAt) return;
      var q = e.touches[0], dx = q.clientX - x0, dy = q.clientY - y0;
      if (!way && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) { way = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (way === 'x') pause(); }
      if (way !== 'x') return;
      p = Math.max(-1, Math.min(1, -dx / sv.clientWidth));
      if (!p) return;
      if (!bring(p > 0 ? 1 : -1)) p *= 0.25;      // nothing there: it gives a little
      if (!calm) pose(p);
    }
    function up(e) {
      if (!downAt) return;
      var q = e.changedTouches[0], dx = q.clientX - x0, dy = q.clientY - y0, ms = Date.now() - downAt, long = ms > 220;
      downAt = 0; clearTimeout(hold);
      if (way) noTap = Date.now() + 400;
      if (way === 'y' && dy > 90 && txt.scrollTop <= 0) { close(); return; }
      if (way === 'x') {
        var go = Math.abs(dx) > sv.clientWidth * 0.28 || (Math.abs(dx) > 30 && Math.abs(dx) / ms > 0.35), dir = dx < 0 ? 1 : -1;
        if (go && e.type !== 'touchcancel') { learnt(); goSet(dir, p); }
        else turn(p, 0, function () { drop(); resume(); });
        return;
      }
      if (long) noTap = Date.now() + 400;
      resume();
    }
    F.el.addEventListener('touchstart', down, { passive: true });
    F.el.addEventListener('touchmove', move, { passive: true });
    F.el.addEventListener('touchend', up);
    F.el.addEventListener('touchcancel', up);
    function tapGo(f) { return function () { if (Date.now() < noTap) return; f(); }; }
    prevZ.addEventListener('click', tapGo(function () { learnt(); prev(); }));
    nextZ.addEventListener('click', tapGo(function () { learnt(); next(); }));
    cta.addEventListener('click', function () {
      if (turning || Date.now() < noTap) return;
      var s = list[i];
      if (s.tip) { if (HC.use) HC.use(s.play ? 'ring_' + s.play : 'tip_' + s.tipId); close(); setTimeout(s.go, 220); return; }
      if (s.before || s.film) { if (canEnter(flow, k + 1, 1)) { next(); return; } close(); var f0 = document.querySelector('section.lane .item[data-story-id]'); if (f0) openStory(f0.dataset.storyId); else tab('today'); return; }
      close();
      if (s.quiz) playQuiz(); else if (s.video) { if (HC.use) HC.use('video_story'); openStory(s.story); } else openStory(s.id);
    });
    arrive(flow, k);
    show();
    // teach the moves (owner, 2026-12-27: "a slight nudge that they can slide right or left … stop it after you see they have
    // learnt it"): a hint and a small sideways nudge each time the stories open, until the reader has moved between stories
    // by hand twice (a tap on the side or a swipe; the timer moving on doesn't count)
    var SV_LEARN = 'hb-sv-learnt-v1', moves = 0, hint = null;
    try { moves = Number(localStorage.getItem(SV_LEARN)) || 0; } catch (e) { moves = 2; }
    if (moves < 2 && sets.length > 1) {
      hint = mk('div', 'sv-hint');
      hint.innerHTML = '<span class="sv-hint-hand" aria-hidden="true"></span><span>Swipe for the next story</span>';
      sv.appendChild(hint);
      setTimeout(function () { stage.classList.add('sv-nudge'); }, 500);
      setTimeout(function () { stage.classList.remove('sv-nudge'); }, 1900);
    }
    learnt = function () {
      if (moves >= 2) return;
      moves += 1;
      try { localStorage.setItem(SV_LEARN, String(moves)); } catch (e) { /* ignore */ }
      if (hint) { hint.classList.add('gone'); var h = hint; hint = null; setTimeout(function () { h.remove(); }, 300); }
      if (moves >= 2 && HC.use) HC.use('stories_learnt');
    };
    try { sv.setAttribute('tabindex', '-1'); sv.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  // the badge strip: only when today's quiz earned a new badge. One streak on Home (owner, 2026-12-25: "keeping two streaks
  // makes the ux heavy"): the reading streak has the card; the quiz streak lives in the header's flame pill, the quiz card
  // in Today's mix and the quiz nudge.
  function streakStrip(info) {
    if (!quizHere()) return null;
    var earnedToday = Object.keys(info.badges || {}).filter(function (k) { return info.badges[k] === info.date; });
    if (!(info.played && earnedToday.length)) return null;
    var title = 'New badge', text = 'You earned a badge today. See it in your trophy case.', pct = -1, play = false, cls = ' hm-ach-new', plain = false;
    var box = mk('button', 'hm-ach hm-ach-top' + cls);
    if (plain) box.dataset.plain = '1';                 // not an "ask": the rating/widget cards may still show
    box.type = 'button';
    var ic = mk('span', 'hm-ach-ic');
    if (info.flame && info.streak) { var im = mk('img'); im.src = info.flame; im.alt = ''; ic.appendChild(im); } else ic.innerHTML = IC.flame;
    box.appendChild(ic);
    var tx = mk('span', 'hm-ach-tx');
    tx.appendChild(mk('b', '', title));
    tx.appendChild(mk('span', '', text));
    if (pct >= 0) { var bar = mk('span', 'hm-ach-bar'), f = mk('i'); f.style.width = Math.round(Math.min(1, pct) * 100) + '%'; bar.appendChild(f); tx.appendChild(bar); }
    box.appendChild(tx);
    if (play) box.appendChild(mk('span', 'hm-ach-go', 'Play'));
    box.addEventListener('click', function () {
      if (cls) { tap(); try { sessionStorage.setItem('hb-qz-tab', 'badges'); } catch (e) { /* ignore */ } if (HC.tab) HC.tab('quiz'); if (window.HBQuizTab) window.HBQuizTab('badges'); }
      else if (info.played) { tap(); if (HC.tab) HC.tab('quiz'); }
      else playQuiz();
    });
    return box;
  }

  // ---- the reading streak (mobile.js HBRead): this week's days as dots, the run, and what keeps it ----
  function readStrip() {
    if (!window.HBRead) return null;
    var r = window.HBRead.streak();
    if (!r.date) return null;
    var set = {}; r.days.forEach(function (d) { set[d] = 1; });
    // folds to the week's days a moment after the app opens; a tap brings the words and Share / Read back (owner, 2026-12-31)
    var b = mk('section', 'hm-read' + (r.today ? ' done' : '')), shut = folded && !readOpen;
    b.setAttribute('aria-label', 'Reading streak');
    var fold = mk('div', 'hm-fold' + (shut ? ' shut' : '')), top = mk('div', 'hm-read-top');
    fold.id = 'hm-read-more';
    var ric = mk('span', 'hm-read-ic'); ric.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'; top.appendChild(ric);
    var tx = mk('span', 'hm-read-t');
    tx.appendChild(mk('b', '', r.n ? r.n + '-day reading streak' : 'Start a reading streak'));
    tx.appendChild(mk('small', '', r.today ? (r.n >= r.best && r.n > 1 ? 'Your best yet. Read again tomorrow.' : 'Done for today. Come back tomorrow.') : r.n ? 'Read today\u2019s brief to keep it going.' : 'Read today\u2019s brief to start.'));
    top.appendChild(tx);
    var act = null;
    if (!r.today) { act = mk('button', 'hm-read-go', 'Read'); act.addEventListener('click', function () { tab('today'); }); }
    // a live streak can be shared as a picture with its badge (owner, 2026-12-26); quiz.js draws it
    else if (r.n >= 2 && window.HBShareStreak) {
      act = mk('button', 'hm-read-go hm-read-sh', 'Share'); act.setAttribute('aria-label', 'Share your ' + r.n + '-day reading streak');
      act.addEventListener('click', function () { tap(); window.HBShareStreak('read', r.n); });
    }
    if (act) { act.type = 'button'; top.appendChild(act); }
    fold.appendChild(top);
    b.appendChild(fold);
    var wk = mk('button', 'hm-read-week');
    wk.type = 'button';
    wk.setAttribute('aria-controls', 'hm-read-more');
    var names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], got = 0;
    for (var k = 6; k >= 0; k--) {
      var d = new Date(Date.parse(r.date + 'T00:00:00Z') - k * 864e5), iso = d.toISOString().slice(0, 10);
      var dot = mk('span', 'hm-read-d' + (set[iso] ? ' on' : '') + (k === 0 ? ' today' : ''));
      if (set[iso]) got++;
      dot.appendChild(mk('i', '', set[iso] ? '\u2713' : ''));
      dot.appendChild(mk('small', '', names[d.getUTCDay()]));
      wk.appendChild(dot);
    }
    var chev = mk('span', 'hm-read-chev'); chev.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    wk.appendChild(chev);
    b.appendChild(wk);
    function say(open) { wk.setAttribute('aria-expanded', open ? 'true' : 'false'); wk.setAttribute('aria-label', 'Reading streak: ' + got + ' of the last 7 days. ' + (open ? 'Hide' : 'Show') + ' details'); }
    say(!shut);
    b.hbSay = say;
    wk.addEventListener('click', function () {
      tap();
      readOpen = fold.classList.contains('shut');
      if (!readOpen) folded = true;               // closed by hand before it folded by itself
      foldTo(fold, !readOpen); say(readOpen);
    });
    return b;
  }

  // ---- Home settles (owner, 2026-12-31: the greeting and the streak's words "hide after the app is opened after the assets are
  // loaded with a smooth animation"): once the pictures at the top are in and there was time to read it, the greeting and the
  // streak's header slide away together. Once per opening of the app; never under a finger, and not while the page is scrolled
  // (it would move what is being read).
  var folded = false, readOpen = false, foldBusy = 0, foldAsked = false, FOLD_MS = 520;
  function foldTo(f, shut) {
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (f.classList.contains('shut') === shut) return;
    if (calm) { f.classList.toggle('shut', shut); return; }
    foldBusy = Date.now() + FOLD_MS + 60;
    f.style.height = f.offsetHeight + 'px';
    f.classList.add('moving');
    void f.offsetHeight;                          // from here, so there is something to move from
    f.classList.toggle('shut', shut);
    f.style.height = shut ? '0px' : f.firstElementChild.offsetHeight + 'px';
    setTimeout(function () { f.classList.remove('moving'); f.style.height = ''; }, FOLD_MS + 30);
  }
  function settle() {
    if (foldAsked) return;
    foldAsked = true;
    var t0 = Date.now(), ready = 0, asked = false;
    (function wait() {
      if (folded) return;
      var H = document.documentElement.classList, boot = H.contains('hb-boot') || H.contains('hb-onb-open') || !shown || document.hidden;
      var pics = [].slice.call(scroller.querySelectorAll('.hm-ring-img')).slice(0, 5);
      var inn = pics.every(function (i) { return i.tagName !== 'IMG' || i.complete; });
      if (boot) { t0 = Date.now(); ready = 0; asked = false; } else if (!ready && !asked && (inn || Date.now() - t0 > 5000)) {
        asked = true;                              // the time to read starts when it is really on the screen (a slow phone draws late)
        requestAnimationFrame(function () { requestAnimationFrame(function () { ready = Date.now(); }); });
      }
      var busy = Date.now() < railTouch || scroller.scrollTop > 4 || document.querySelector('.sv,.md,.rd-sheet-bg');
      if (!ready || Date.now() - ready < 2600 || busy) { setTimeout(wait, 200); return; }
      folded = true;
      var h = scroller.querySelector('.hm-hello-fold'), c = scroller.querySelector('.hm-read');
      if (h) foldTo(h, true);
      if (c && !readOpen) { foldTo(c.querySelector('.hm-fold'), true); c.hbSay(false); }
    })();
  }

  // ---- the daily games (games.js): what's left today, read from the device so it works before games.js has loaded ----
  function gamesLeft() {
    var d = (document.querySelector('[data-edition-date]') || { getAttribute: function () { return ''; } }).getAttribute('data-edition-date');
    var g = {}; try { g = JSON.parse(localStorage.getItem('hb-games-v1') || '{}') || {}; } catch (e) { /* none played */ }
    var w = (g.word || {})[d];                       // one game since 2026-12-25 (Headline Shuffle removed)
    return { word: !(w && w.done), won: !!(w && w.won), wordTries: w && w.g ? w.g.length : 0 };
  }
  function inLeague() { try { return ((JSON.parse(localStorage.getItem('hb-league-v1') || '{}') || {}).leagues || []).length > 0; } catch (e) { return false; } }
  function openGames(which) {
    tap();
    try { sessionStorage.setItem('hb-qz-tab', 'games'); } catch (e) { /* ignore */ }
    if (HC.tab) HC.tab('quiz');
    if (window.HBQuizTab) window.HBQuizTab('games');
    if (which && window.HBGames && window.HBGames[which]) setTimeout(window.HBGames[which], 260);
  }
  function gamesCard() {
    var L = gamesLeft(), info = (window.HBGames && window.HBGames.info) ? window.HBGames.info() : null;
    var b = mk('button', 'hm-card hm-games' + (L.word ? '' : ' done'));
    b.type = 'button';
    var ic = mk('span', 'hm-games-ic');
    ic.innerHTML = '<i class="s2">H</i><i class="s1">O</i><i>U</i><i class="s2">R</i>';
    b.appendChild(ic);
    var t = mk('span', 'hm-games-t');
    t.appendChild(mk('b', '', 'The Hour Word'));
    t.appendChild(mk('small', '', L.word ? (L.wordTries ? (6 - L.wordTries) + ' tries left on today\u2019s word.' : 'Today\u2019s five-letter money word. Six tries. Share your squares.') : (L.won ? 'Solved today. Share your squares. New word at 7 AM.' : 'Missed today. New word at 7 AM.')));
    b.appendChild(t);
    var li = mk('span', 'hm-games-list');
    var rows = [['\uD83D\uDD24', 'Today\u2019s word', L.word ? (L.wordTries ? (6 - L.wordTries) + ' tries left' : 'New') : 'Done']];
    if (info && info.streak) rows.push(['\uD83D\uDD25', 'Word streak', info.streak + (info.streak === 1 ? ' day' : ' days')]);
    if (info && info.next) rows.push(['\uD83C\uDFC5', 'Next badge: ' + info.next.name, info.next.goal > 1 ? info.next.have + ' / ' + info.next.goal : 'Up next']);
    rows.slice(0, 3).forEach(function (g) {
      var row = mk('span'); row.appendChild(document.createTextNode(g[0] + '  ' + g[1])); row.appendChild(mk('em', g[2] === 'Done' ? 'ok' : '', g[2] === 'Done' ? '\u2713 Done' : g[2])); li.appendChild(row);
    });
    b.appendChild(li);
    b.appendChild(mk('span', 'hm-games-go', L.word ? (L.wordTries ? 'Resume' : 'Play') : 'See your record'));
    b.addEventListener('click', function () { if (window.HBUse) window.HBUse('games_open'); openGames(L.word ? 'word' : null); });
    return b;
  }

  function quizCard(info, small) {
    var b = mk('button', small ? 'hm-card hm-qz hm-qz-sm' : 'hm-qzbig');
    b.type = 'button';
    var done = info.played;
    b.appendChild(tag(done ? 'Today’s challenge · done' : 'Today’s challenge', 'hm-tag-on'));
    var gl = gamesLeft(), gN = gl.word ? 1 : 0, toLeague = done && inLeague() && !gN;
    b.appendChild(mk('span', 'hm-qz-t', done ? 'You scored ' + done.s + ' of ' + done.t + '. ' + (gN ? 'Now try today\u2019s word game.' : toLeague ? 'See how your league did.' : 'Share it with a friend.') : (info.n || 5) + ' questions on today’s edition. Can you get them all?'));
    var sub = done ? (info.streak >= 2 ? '\uD83D\uDD25 ' + info.streak + '-day quiz streak.' : 'Come back tomorrow to start a quiz streak.') : (info.streak >= 1 ? '\uD83D\uDD25 Keeps your ' + info.streak + '-day quiz streak going.' : 'Play daily to build a quiz streak.');
    // the lighter Home has no separate streak card: the next badge goes here
    if (info.next && info.next.goal > info.streak && info.streak >= 1) sub += ' ' + (info.next.goal - info.streak) + ' more ' + (info.next.goal - info.streak === 1 ? 'day' : 'days') + ' to ' + info.next.name + '.';
    b.appendChild(mk('span', 'hm-qz-s', sub));
    b.appendChild(mk('span', 'hm-qz-go', done ? (gN ? 'Play the word' : toLeague ? 'See the league' : 'See games') : 'Play'));
    if (window.HBQuizBg) window.HBQuizBg(b); else b.classList.add('qz-vid', 'qz-still');   // the Veo quiz loop behind it (quiz.js)
    b.addEventListener('click', function () {
      if (done) openGames();
      else playQuiz();
    });
    return b;
  }

  // ---- Voices: the cached copy leaders.html keeps (hb-voices-v1: briefs + real view/like counts), refreshed here too ----
  var VKEY = 'hb-voices-v1', voicesAsked = false;
  function voices() {
    try { var c = JSON.parse(localStorage.getItem(VKEY) || 'null'); if (c && c.briefs && c.briefs.length) return c; } catch (e) { /* none */ }
    return null;
  }
  function refreshVoices() {
    if (voicesAsked) return;
    voicesAsked = true;
    var old = voices();
    fetch('/leaders-data.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.briefs || !d.briefs.length) return null;
      var ids = d.briefs.map(function (b) { return b.id; }), chunks = [];
      for (var i = 0; i < ids.length; i += 60) chunks.push(ids.slice(i, i + 60));
      return Promise.all(chunks.map(function (c) {
        return fetch('/api/interactions?action=leader-stats&ids=' + encodeURIComponent(c.join(','))).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
      })).then(function (parts) {
        var stats = Object.assign.apply(Object, [{}, old && old.stats].concat(parts));
        return { briefs: d.briefs, stats: stats };
      });
    }).then(function (fresh) {
      if (!fresh) return;
      var sig = JSON.stringify(fresh);
      if (old && JSON.stringify(old) === sig) return;
      try { localStorage.setItem(VKEY, sig); } catch (e) { /* draw anyway */ }
      if (shown) draw(true);
    }).catch(function () { /* the cached copy stays */ });
  }
  function newest(c) { return c.briefs.slice().sort(function (a, b) { return (b.generatedAt || '').localeCompare(a.generatedAt || ''); }); }
  // Today's mix: a different piece from this week's Voices each day, the ones not opened from Home first (owner,
  // 2026-12-05: it showed the same newest piece all week). This week's set = everything from the newest publishing day.
  var VREAD = 'hb-vread-v1';
  function voiceRead(id) {
    try { var r = JSON.parse(localStorage.getItem(VREAD) || '[]'); if (r.indexOf(id) < 0) { r.push(id); localStorage.setItem(VREAD, JSON.stringify(r.slice(-60))); } } catch (e) { /* fine */ }
  }
  function todaysVoice(c) {
    var all = newest(c);
    if (!all.length) return null;
    var week = (all[0].generatedAt || '').slice(0, 10);
    var pool = all.filter(function (b) { return (b.generatedAt || '').slice(0, 10) === week; });
    var read = []; try { read = JSON.parse(localStorage.getItem(VREAD) || '[]'); } catch (e) { /* none */ }
    var unread = pool.filter(function (b) { return read.indexOf(b.id) < 0; });
    var list = unread.length ? unread : pool;
    var day = Math.floor((Date.now() + 5.5 * 3600000) / 86400000);   // the IST day number: the same piece all day
    return list[day % list.length];
  }
  function byViews(c) {
    var st = c.stats || {};
    var v = function (b) { var s = st[b.id] || {}; return (s.views || 0) + 3 * (s.likes || 0); };
    return newest(c).sort(function (a, b) { return v(b) - v(a); });
  }
  function bySource(b) {
    var seen = [];
    (b.sources || []).forEach(function (s) { if (s && s.creator && seen.indexOf(s.creator) < 0) seen.push(s.creator); });
    return seen.slice(0, 2).join(' · ');
  }
  function voiceCard(b, big) {
    var a = mk('button', big ? 'hm-card hm-voice' : 'hm-card hm-vcard');
    a.type = 'button';
    // the small cards: a very light wash of the pillar's own picture (owner, 2026-11-29: "very light but nice backgrounds")
    if (!big && VOICE_CATS[b.category]) a.style.setProperty('--hm-vbg', 'url(/brand/leaders/sm/' + (b.category === 'tech' || b.category === 'ai' ? 'tech-ai' : b.category) + '.jpg)');
    a.appendChild(tag('Voices · ' + (VOICE_CATS[b.category] || b.category), big ? 'hm-tag-dark' : 'hm-tag-voices'));
    if (big) {
      // the pillar's own picture behind it (the Voices tiles' art), under a deep scrim (owner, 2026-11-29: "many of the cards
      // in Today's mix don't have any backgrounds")
      var key = b.category === 'tech' || b.category === 'ai' ? 'tech-ai' : b.category;
      if (VOICE_CATS[b.category]) { a.classList.add('hm-bg'); a.style.setProperty('--hm-bg', 'url(/brand/leaders/sm/' + key + '.jpg)'); }
      var qd = mk('span', 'hm-quote'); qd.innerHTML = IC.quote; a.appendChild(qd);
    }
    a.appendChild(mk('span', 'hm-card-t', b.title));
    if (big && b.why) a.appendChild(mk('span', 'hm-card-m hm-why', b.why));       // why it matters to you (Voices writer, 2026-11-29)
    var who = bySource(b);
    if (who) a.appendChild(mk('span', 'hm-card-m', b.kind === 'essay' ? 'Essay · ' + who : who));
    if (big) a.appendChild(mk('span', 'hm-go', 'Read the summary'));
    a.addEventListener('click', function () { voiceRead(b.id); try { sessionStorage.setItem('hb-voices-from-home', '1'); } catch (e) { /* no arrow then */ } go('/leaders.html#a=' + encodeURIComponent(b.id)); });
    return a;
  }

  // ---- Asking for a rating (owner, 2026-11-29: "ask them to rate and review the app if they have not ... bring an emotional
  // angle and make sure we don't overdo it") ----
  // In the apps only. Shown on Home from the 4th day someone opened the app; at most three times ever, three weeks apart,
  // never on a day the account card or a streak/badge strip is already asking for attention. Tapping Rate (or "don't ask
  // again") ends it for good. Rate opens the native review sheet where the store allows one, else the store's review page.
  // Not gated on mood: both buttons are always offered (store rules).
  var RKEY = 'hb-rate-v1';
  function rateState() {
    var st = { days: [], n: 0, t: 0, done: false };
    try { st = Object.assign(st, JSON.parse(localStorage.getItem(RKEY) || '{}')); } catch (e) { /* fresh */ }
    return st;
  }
  function rateSave(st) { try { localStorage.setItem(RKEY, JSON.stringify(st)); } catch (e) { /* this visit only */ } }
  function rateSeen() {                                    // one mark per day the app is opened (kept short)
    var st = rateState(), d = new Date().toISOString().slice(0, 10);
    if (st.days.indexOf(d) < 0) { st.days.push(d); st.days = st.days.slice(-10); rateSave(st); }
    return st;
  }
  function native() { var C = window.Capacitor; return !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform()); }
  // ---- "Add the widget" (2026-12-05): once 1.1.8 is on the phone (it brings the home-screen widget), a card on Home
  // telling people it exists. At most three visits, a day apart, until they add it or say "Got it"; never alongside another
  // ask. Android builds with the one-tap pin (MainActivity HBNative.pinWidget, 1.1.9+) get "Add to home screen";
  // everyone else gets the steps for their phone.
  // Held back until the redesigned widget ships (owner, 2026-12-06): Android from 1.1.9 (versionCode 18); iPhone off until
  // its widget gets the same design (set the build number here then).
  var WKEY = 'hb-widget-tip-v1', WIDGET_BUILD = { android: 18, ios: 10 };   // iPhone on from 1.1.9 build 10 (2026-12-13)
  // ?widget=1 (the "new widget is live" push): show the card this visit whatever the spacing, unless it's already added
  var WFORCE = false;
  try { if (/[?&]widget=1(&|$)/.test(location.search)) { WFORCE = true; sessionStorage.setItem('hb-widget-force', '1'); } else WFORCE = sessionStorage.getItem('hb-widget-force') === '1'; } catch (e) { /* this page only */ }
  var appBuild = null;
  try { appBuild = JSON.parse(sessionStorage.getItem('hb-app-build') || 'null'); } catch (e) { /* ask */ }
  // The cached copy can outlive an app update (owner 2026-12-14: 1.1.9 installed, still told to update), so every launch asks
  // the phone once; the update card waits for that answer (buildFresh).
  var buildAsked = false, buildFresh = false;
  function knowBuild() {
    var C = window.Capacitor, P = (C && C.Plugins) || {};
    if (buildAsked || !native() || !P.App || !P.App.getInfo) return;
    buildAsked = true;
    P.App.getInfo().then(function (i) {
      buildFresh = true;
      appBuild = { pf: C.getPlatform(), n: Number(i && i.build) || 0, v: String((i && i.version) || '') };
      try { sessionStorage.setItem('hb-app-build', JSON.stringify(appBuild)); } catch (e) { /* this page only */ }
      if (window.HBHome && window.HBHome.redraw) window.HBHome.redraw();
    }).catch(function () { /* no card */ });
  }
  // ---- "Update the app" (2026-12-06): when the store has a newer version than this phone runs. iPhone: the App Store's
  // own listing (itunes lookup, open to the page); Android: /app-version.json, switched on (live) once Play has approved
  // the release. A card on Home, never alongside another ask; "Later" hides it for 3 days.
  var UKEY = 'hb-update-v1', latest = null, latestAsked = false;
  function newer(a, b) {                                   // is version a newer than b? "1.1.10" > "1.1.9"
    var x = String(a || '').split('.'), y = String(b || '').split('.');
    for (var k = 0; k < Math.max(x.length, y.length); k++) { var p = +x[k] || 0, q = +y[k] || 0; if (p !== q) return p > q; }
    return false;
  }
  function knowLatest() {
    if (latestAsked || !appBuild) return;
    latestAsked = true;
    try { var c = JSON.parse(sessionStorage.getItem('hb-latest') || 'null'); if (c && Date.now() - c.at < 6 * 3600000) { latest = c; return; } } catch (e) { /* ask */ }
    var cfg = fetch('/app-version.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    var apple = appBuild.pf === 'ios'
      ? fetch('https://itunes.apple.com/lookup?bundleId=app.thehourbrief&country=in').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { return d && d.results && d.results[0] && d.results[0].version; }).catch(function () { return null; })
      : Promise.resolve(null);
    Promise.all([cfg, apple]).then(function (a) {
      var c = a[0] || {}, mine = c[appBuild.pf] || {};
      latest = { at: Date.now(), version: a[1] || (mine.live ? mine.version : ''), news: c.news || '' };
      try { sessionStorage.setItem('hb-latest', JSON.stringify(latest)); } catch (e) { /* this page only */ }
      if (latest.version && newer(latest.version, appBuild.v) && window.HBHome && window.HBHome.redraw) window.HBHome.redraw();
    });
  }
  var updateShownThisVisit = null;
  function updateCard(busy) {
    if (!native() || !appBuild || !buildFresh) { knowBuild(); return null; }
    knowLatest();
    if (!latest || !latest.version || !appBuild.v || !newer(latest.version, appBuild.v)) return null;
    if (updateShownThisVisit !== null) return updateShownThisVisit || null;
    updateShownThisVisit = false;
    var st = {}; try { st = JSON.parse(localStorage.getItem(UKEY) || '{}'); } catch (e) { /* fresh */ }
    if (busy || (st.v === latest.version && Date.now() - (st.t || 0) < 3 * 86400000)) return null;
    if (HC.use) HC.use('update_seen');
    var ios = appBuild.pf === 'ios';
    var box = mk('section', 'hm-rate hm-update');
    box.appendChild(mk('span', 'hm-rate-k', 'Update available'));
    box.appendChild(mk('h2', 'hm-rate-t', 'A new version of The Hour Brief is here'));
    box.appendChild(mk('p', 'hm-rate-s', (latest.news ? latest.news + ' ' : '') + 'Version ' + latest.version + ', you have ' + appBuild.v + '.'));
    var row = mk('div', 'hm-rate-row');
    var yes = mk('button', 'hm-rate-yes', ios ? 'Update on the App Store' : 'Update on Google Play');
    yes.type = 'button';
    var later = mk('button', 'hm-rate-no', 'Later');
    later.type = 'button';
    row.appendChild(yes); row.appendChild(later);
    box.appendChild(row);
    var gone = function () { try { localStorage.setItem(UKEY, JSON.stringify({ v: latest.version, t: Date.now() })); } catch (e) { /* ok */ } box.classList.add('out'); setTimeout(function () { box.remove(); }, 280); };
    yes.addEventListener('click', function () {
      if (HC.use) HC.use('update_tap');
      var url = ios ? 'https://apps.apple.com/app/id6817195056' : 'https://play.google.com/store/apps/details?id=app.thehourbrief';
      var P = (window.Capacitor && window.Capacitor.Plugins) || {};
      if (P.Browser) P.Browser.open({ url: url }).catch(function () { window.open(url, '_system'); }); else window.open(url, '_system');
      gone();
    });
    later.addEventListener('click', function () { if (HC.use) HC.use('update_later'); gone(); });
    updateShownThisVisit = box;
    return box;
  }
  // ---- Regional editions (2026-12-06): US, UK and the EU get their own pack (the local market and a few local business
  // and tech stories, regions/<date>/<r>.json, written by the "Regional packs" routine) on Home, beside the global brief.
  // The region comes from the visit's country (/api/track?action=geo) unless the reader chose one in You (hb-region-v1).
  // Two packs (owner, 2026-12-06): the US, and the UK with the EU together; India and everywhere else get the edition as is.
  // 1-2 extra local stories each, no separate market section (the edition already covers the US market).
  var REGIONS = { us: { name: 'the US', flag: '🇺🇸' }, eu: { name: 'the UK & Europe', flag: '🇪🇺' } };
  var EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ');
  var RKEY2 = 'hb-region-v1', regionPack = null, regionAsked = false;
  function regionOf(country) { return country === 'US' ? 'us' : (country === 'GB' || EU.indexOf(country) >= 0) ? 'eu' : country === 'IN' ? 'in' : 'other'; }
  function myRegion() { try { var o = JSON.parse(localStorage.getItem(RKEY2) || 'null'); return o && (o.r === 'uk' ? 'eu' : o.r); } catch (e) { return null; } }
  window.HBRegion = {
    get: myRegion,
    set: function (r) { try { localStorage.setItem(RKEY2, JSON.stringify({ r: r, src: 'user', at: Date.now() })); sessionStorage.removeItem('hb-region-pack'); } catch (e) { /* this visit */ } regionPack = null; regionAsked = false; if (HC.use) HC.use('region_set'); if (window.HBHome && window.HBHome.redraw) window.HBHome.redraw(); },
    names: REGIONS
  };
  function istDay(back) { return new Date(Date.now() + 5.5 * 3600000 - (back || 0) * 86400000).toISOString().slice(0, 10); }
  function knowRegion() {
    if (regionAsked) return;
    regionAsked = true;
    var r = myRegion();
    var withRegion = function (rr) {
      if (!REGIONS[rr]) return;
      try { var c = JSON.parse(sessionStorage.getItem('hb-region-pack') || 'null'); if (c && c.region === rr && Date.now() - c.at < 2 * 3600000) { regionPack = c; return; } } catch (e) { /* fetch */ }
      // today's pack, else yesterday's (the US pack lands in the Indian afternoon)
      var get = function (back) { return fetch('/regions/' + istDay(back) + '/' + rr + '.json', { cache: 'no-store' }).then(function (x) { return x.ok ? x.json() : null; }).catch(function () { return null; }); };
      get(0).then(function (p) { return p || get(1); }).then(function (p) {
        if (!p) return;
        p.region = rr; p.at = Date.now();
        regionPack = p;
        try { sessionStorage.setItem('hb-region-pack', JSON.stringify(p)); } catch (e) { /* this page */ }
        if (window.HBHome && window.HBHome.redraw) window.HBHome.redraw();
      });
    };
    if (r) { withRegion(r); return; }
    fetch('/api/track?action=geo', { cache: 'no-store' }).then(function (x) { return x.ok ? x.json() : {}; }).then(function (g) {
      var rr = regionOf(String((g && g.country) || ''));
      try { localStorage.setItem(RKEY2, JSON.stringify({ r: rr, src: 'auto', at: Date.now() })); } catch (e) { /* ask again next time */ }
      if (REGIONS[rr] && HC.use) HC.use('region_auto');
      withRegion(rr);
    }).catch(function () { /* no regional pack */ });
  }
  function regionSection() {
    knowRegion();
    var p = regionPack, R = p && REGIONS[p.region];
    if (!R || !p.stories) return null;
    var s = section(R.flag + '  For you in ' + R.name, (p.stories || []).length > 1 ? 'See all' : '', function () { if (HC.use) HC.use('region_open'); go('/region.html?r=' + p.region + '&d=' + p.date); });
    var rl = rail('hm-region');
    var m = p.market;
    if (m) {
      var mc = mk('button', 'hm-card hm-vcard hm-regmkt');
      mc.type = 'button';
      var mb = mc;
      mb.appendChild(tag('Markets', 'hm-tag-mkt'));
      (m.indices || []).slice(0, 3).forEach(function (ix) {
        var line = mk('span', 'hm-regix');
        line.appendChild(mk('b', '', ix.name));
        line.appendChild(mk('span', /^-|^−/.test(String(ix.change)) ? 'dn' : 'up', ' ' + (ix.close || '') + '  ' + (ix.change || '')));
        mb.appendChild(line);
      });
      mb.appendChild(mk('span', 'hm-card-t hm-regsum', m.headline || ''));
      mc.addEventListener('click', function () { if (HC.use) HC.use('region_open'); go('/region.html?r=' + p.region + '&d=' + p.date + '#market'); });
      rl.appendChild(mc);
    }
    p.stories.slice(0, 5).forEach(function (st, k) {
      var b = mk('button', 'hm-card hm-vcard');
      b.type = 'button';
      b.appendChild(tag(st.lane === 'tech' ? 'AI & Tech' : 'Business', st.lane === 'tech' ? 'hm-tag-ai' : 'hm-tag-biz'));
      b.appendChild(mk('span', 'hm-card-t', st.title));
      b.addEventListener('click', function () { if (HC.use) HC.use('region_open'); go('/region.html?r=' + p.region + '&d=' + p.date + '#s' + (k + 1)); });
      rl.appendChild(b);
    });
    s.appendChild(rl);
    return s;
  }
  // New in AI (owner, 2026-12-27: "the latest ai models, how these models can be of use to them, what new tools are getting
  // launched"): ai/launches.json + ai/models.json, kept current by the morning edition run (ai/README.md). A rail on Home only
  // when something launched in the last two weeks; its sheet has the launches and the latest model of every family. The same
  // data builds the search pages /ai/ (tools/seo/ai.mjs).
  var aiData = null, aiTried = false;
  function knowAI() {
    if (aiTried) return;
    aiTried = true;
    Promise.all(['launches', 'models'].map(function (f) { return fetch('/ai/' + f + '.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }))
      .then(function (r) { aiData = { items: (r[0] && r[0].items) || [], models: (r[1] && r[1].models) || [] }; if (shown && (aiRecent().length || aiData.models.length)) draw(true); });
  }
  function aiRecent() { var from = istDay(14); return aiData ? aiData.items.filter(function (x) { return x && x.date >= from; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }) : []; }
  var AI_KIND = { model: 'New model', tool: 'New tool', feature: 'New feature' };
  function aiDay(d) { try { return new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); } catch (e) { return d; } }
  function aiSection() {
    knowAI();
    var rec = aiTop();   // the day's top events only (owner, 2026-12-27); the rest is one tap away in the cards
    if (!rec.length) return null;
    var s = section('New in AI', 'See everything', function () { openAI(); });
    var rl = rail('hm-ai');
    rec.slice(0, 6).forEach(function (x) {
      var b = mk('button', 'hm-card hm-vcard hm-aicard');
      b.type = 'button';
      b.appendChild(tag((AI_KIND[x.kind] || 'New') + ' · ' + x.maker, 'hm-tag-ai'));
      b.appendChild(mk('span', 'hm-card-t', x.name));
      b.appendChild(mk('span', 'hm-ai-use', x.use));
      b.addEventListener('click', function () { openAI(x); });
      rl.appendChild(b);
    });
    s.appendChild(rl);
    return s;
  }
  // ---- New in AI as cards (owner, 2026-12-27: "separate story pages for each model … key benefits, fallbacks … use cases",
  // "a card view", "nice background imagery"): a full-screen deck that opens on the tapped item and swipes sideways to the
  // rest. One card per launch in the row (a model launch shows the full model card), then the other models, then one card
  // with everything that launched. Each model has its own picture (tools/social/ai-art.mjs). Text scrolls inside a card.
  var AI_ART = (window.HB_AUDIO_BASE || 'https://pub-1dafea4a948540db8413a044895e083c.r2.dev') + '/social/ai-art/';
  function modelFor(x) {
    var ms = aiData && aiData.models || [], n = (x.name || '').toLowerCase();
    for (var i = 0; i < ms.length; i++) { var m = (ms[i].name || '').toLowerCase(); if (m && (n === m || n.indexOf(m) === 0 || m.indexOf(n) === 0)) return ms[i]; }
    return null;
  }
  // The day's top AI events only (owner, 2026-12-27: "synthesise … show the top events only daily, otherwise information
  // overload … ensure nothing is missed"): the edition run marks at most 3 launches a day "top" (ai/README.md); the deck
  // shows those as full cards, then ONE card with everything else from the week and every tracked model, so nothing is lost.
  function aiTop() {
    var rec = aiRecent(), from = istDay(3);
    var top = rec.filter(function (x) { return x.top && x.date >= from; });
    if (!top.length) top = rec.filter(function (x) { return x.top; });
    if (!top.length) top = rec;
    return top.slice(0, 3);
  }
  function aiCards() {
    var cards = [], used = [];
    var top = aiTop();
    top.forEach(function (x) {
      var m = x.kind === 'model' ? modelFor(x) : null;
      if (m && used.indexOf(m) >= 0) return;
      if (m) used.push(m);
      cards.push({ x: x, m: m });
    });
    if (aiData && ((aiData.items || []).length || (aiData.models || []).length)) cards.push({ all: true, shown: top });
    if (cards.length && storyRingNext()) cards.push({ next: true });   // owner, 2026-12-27: after the AI cards, offer the top stories
    return cards;
  }
  function aiList(title, arr, cls) {
    if (!arr || !arr.length) return null;
    var w = mk('section', 'md-sec' + (cls ? ' ' + cls : ''));
    w.appendChild(mk('h3', 'md-h', title));
    var ul = mk('ul', 'md-ul');
    arr.forEach(function (t) { ul.appendChild(mk('li', '', t)); });
    w.appendChild(ul);
    return w;
  }
  function aiSrcs(arr) {
    var p = mk('p', 'md-src');
    arr = arr.filter(function (o) { return o && o.url; });
    p.appendChild(document.createTextNode(arr.length > 1 ? 'Sources: ' : 'Source: '));
    arr.forEach(function (o, k) {
      if (!o || !o.url) return;
      if (k) p.appendChild(document.createTextNode(' · '));
      var a = mk('a', '', o.name); a.href = o.url; a.target = '_blank'; a.rel = 'noopener'; p.appendChild(a);
    });
    return p;
  }
  function storyRingNext() { return document.querySelector('.hm-rings .hm-ring:not(.hm-ring-newai):not(.hm-ring-before)'); }
  function aiCard(c) {
    var card = mk('article', 'md-card');
    var sc = mk('div', 'md-scroll');
    card.appendChild(sc);
    var hero = mk('div', 'md-hero');
    var m = c.m, x = c.x;
    if (c.next) {
      card.classList.add('md-card-next');
      var nx = mk('div', 'md-next');
      nx.appendChild(mk('span', 'md-chip', 'You\u2019re up to date on AI'));
      nx.appendChild(mk('h2', 'md-name', 'Next: today\u2019s top stories'));
      nx.appendChild(mk('p', 'md-what', 'The five stories that mattered most today, one tap each.'));
      var go1 = mk('button', 'md-next-go', 'Watch the top stories');
      go1.type = 'button';
      go1.addEventListener('click', function () { if (HC.use) HC.use('ai_next'); var r = storyRingNext(); closeDeck(); if (r) setTimeout(function () { r.click(); }, 200); });
      var go2 = mk('button', 'md-next-home', 'Back to Home');
      go2.type = 'button';
      go2.addEventListener('click', function () { closeDeck(); });
      nx.appendChild(go1);
      nx.appendChild(go2);
      sc.appendChild(nx);
      return card;
    }
    if (c.all) {
      hero.classList.add('md-hero-all');
      hero.appendChild(mk('span', 'md-chip', 'Nothing missed'));
      hero.appendChild(mk('h2', 'md-name', 'Everything else in AI'));
      sc.appendChild(hero);
      var b = mk('div', 'md-body');
      var shown = c.shown || [], from7 = istDay(14);
      var rest = (aiData.items || []).filter(function (it) { return it.date >= from7 && shown.indexOf(it) < 0; }).sort(function (p, q) { return p.date < q.date ? 1 : -1; });
      if (rest.length) {
        b.appendChild(mk('h3', 'md-h', 'Also launched in the last two weeks'));
        rest.forEach(function (it) {
          // every row opens its own card on top (owner, 2026-12-27: "conjectures and other stories have a detailed sub story")
          var row = mk('button', 'md-row md-row-m');
          row.type = 'button';
          row.appendChild(mk('span', 'md-meta', (AI_KIND[it.kind] || 'New') + ' · ' + it.maker + ' · ' + aiDay(it.date)));
          row.appendChild(mk('b', 'md-row-t', it.name));
          row.appendChild(mk('p', '', it.use));
          row.appendChild(mk('span', 'md-row-go', 'What it is, how to try it'));
          row.addEventListener('click', function () { if (HC.use) HC.use('ai_launch_row'); var mm = it.kind === 'model' ? modelFor(it) : null; openAI(null, [{ x: it, m: mm }], null, true); });
          b.appendChild(row);
        });
      }
      var ms = (aiData.models || []).slice().sort(function (p, q) { return p.released < q.released ? 1 : -1; });
      if (ms.length) {
        b.appendChild(mk('h3', 'md-h', 'The latest model from each family'));
        ms.forEach(function (m) {
          var row = mk('button', 'md-row md-row-m');
          row.type = 'button';
          row.appendChild(mk('span', 'md-meta', m.maker + ' · ' + aiDay(m.released)));
          row.appendChild(mk('b', 'md-row-t', m.name));
          row.appendChild(mk('span', 'md-row-go', 'Use cases, benefits, limits'));
          row.addEventListener('click', function () { if (HC.use) HC.use('ai_model_row'); openAI(null, [{ m: m }], null, true); });   // on top of the deck: closing it shows this card again (owner, 2026-12-27)
          b.appendChild(row);
        });
      }
      b.appendChild(mk('p', 'md-note', 'Only things you can use today, from each maker\u2019s announcement or a named news report. Nothing here is a ranking.'));
      sc.appendChild(b);
      return card;
    }
    // a launch that isn't a tracked model (a tool, a feature) borrows its maker's model picture
    var pic = m || (x && (aiData.models || []).filter(function (q) { return q.maker === x.maker; })[0]);
    if (pic) hero.style.backgroundImage = 'linear-gradient(180deg, rgba(11,10,20,0) 30%, rgba(11,10,20,0.92) 100%), url(' + AI_ART + pic.id + '-' + pic.released + '.jpg)';
    hero.appendChild(mk('span', 'md-chip', x ? (AI_KIND[x.kind] || 'New') + ' · ' + aiDay(x.date) : (m.type + (m.open ? ' · Open weights' : ''))));
    hero.appendChild(mk('h2', 'md-name', m ? m.name : x.name));
    hero.appendChild(mk('span', 'md-maker', (m ? m.maker : x.maker) + (m ? ' · released ' + aiDay(m.released) : '')));
    sc.appendChild(hero);
    var body = mk('div', 'md-body');
    body.appendChild(mk('p', 'md-what', m ? m.what : x.what));
    var uses = m ? (m.use_cases || (m.good_for || []).map(function (g) { return g; })) : [x.use];
    var useTo = uses.length && uses.every(function (t) { return /^Use it to /.test(t); });
    var u = aiList(useTo ? 'Use it to…' : 'Good for', useTo ? uses.map(function (t) { return t.replace(/^Use it to /, ''); }) : uses, 'md-use');
    if (u) body.appendChild(u);
    if (m) { var bn = aiList('Why people pick it', m.benefits, 'md-good'); if (bn) body.appendChild(bn); }
    if (m) { var lm = aiList('Watch out for', m.limits, 'md-bad'); if (lm) body.appendChild(lm); }
    var tr = mk('section', 'md-sec');
    tr.appendChild(mk('h3', 'md-h', 'How to try it'));
    tr.appendChild(mk('p', '', m ? m.access : x.access));
    body.appendChild(tr);
    body.appendChild(aiSrcs(m ? [m.source].concat(m.sources || []) : [x.source]));
    // the creator video that explains it (ai/README.md: explained_by is never the source)
    var ex = x && x.explained_by;
    if (ex && ex.url) {
      var ep = mk('p', 'md-src md-explained');
      ep.appendChild(document.createTextNode('Explained by '));
      var ea = mk('a', '', ex.name + ' \u25b6'); ea.href = ex.url; ea.target = '_blank'; ea.rel = 'noopener';
      ea.addEventListener('click', function () { if (HC.use) HC.use('ai_creator'); });
      ep.appendChild(ea);
      body.appendChild(ep);
    }
    if (m) {
      var more = mk('a', 'md-page', 'Full page on the web');
      more.href = '/ai/models/' + m.id + '.html';
      more.addEventListener('click', function (e) { e.preventDefault(); closeDeck(true); go('/ai/models/' + m.id + '.html'); });
      body.appendChild(more);
    }
    sc.appendChild(body);
    return card;
  }
  var closeDeck = function () {};
  function openAI(focus, only, onClose, stacked, flow) {
    tap();
    if (HC.use) HC.use('ai_open');
    if (!aiData) { go('/ai/'); return; }
    if (document.querySelector('.md') && !stacked) return;
    var cards = only || aiCards();
    if (flow) cards = cards.filter(function (c) { return !c.next; });   // the row itself goes on to the next ring
    if (!cards.length) { go('/ai/'); return; }
    var start = 0;
    if (focus) cards.forEach(function (c, k) { if (c.x === focus || (c.m && modelFor(focus) === c.m)) start = start || k; });
    if (focus === 'all') { cards.forEach(function (c, k) { if (c.all) start = k; }); focus = null; }
    if (focus && !start && cards[0].x !== focus && !(cards[0].m && modelFor(focus) === cards[0].m)) start = cards.length - 1;
    var md = mk('div', 'md');
    md.setAttribute('role', 'dialog');
    md.setAttribute('aria-modal', 'true');
    md.setAttribute('aria-label', 'New in AI');
    var top = mk('div', 'md-top');
    var cnt = mk('span', 'md-count');
    top.appendChild(cnt);
    if (cards.length < 2) cnt.style.visibility = 'hidden';
    var x = mk('button', 'md-x');
    x.type = 'button';
    x.setAttribute('aria-label', 'Close');
    x.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    top.appendChild(x);
    var track = mk('div', 'md-track');
    cards.forEach(function (c) { track.appendChild(aiCard(c)); });
    var dots = mk('div', 'md-dots');
    if (cards.length > 1) cards.forEach(function () { dots.appendChild(mk('i')); });   // one card: no progress bar (it showed as a white line)
    md.appendChild(track);
    md.appendChild(top);
    md.appendChild(dots);
    // teaching the swipe (owner, 2026-12-27: "give UI or nudge to teach how to swipe through cards"): until this reader has
    // swiped once, a hint stays up and the deck peeks at the next card on opening; arrows on the edges always (tap works too)
    var learnt = false;
    try { learnt = !!localStorage.getItem('hb-md-swiped'); } catch (e) { /* teach */ }
    var hint = null;
    if (!learnt && cards.length > 1) {
      hint = mk('span', 'md-hint');
      hint.appendChild(mk('i', 'md-hint-hand'));
      hint.appendChild(document.createTextNode('Swipe for more models'));
      md.appendChild(hint);
    }
    function arrow(dir) {
      var a = mk('button', 'md-arrow md-arrow-' + (dir > 0 ? 'next' : 'prev'));
      a.type = 'button';
      a.setAttribute('aria-label', dir > 0 ? 'Next model' : 'Previous model');
      a.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + (dir > 0 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7') + '"/></svg>';
      a.addEventListener('click', function () { if (flow && dir > 0 && cur >= cards.length - 1) { beyond(1); return; } track.scrollTo({ left: (cur + dir) * track.clientWidth, behavior: 'smooth' }); });
      md.appendChild(a);
      return a;
    }
    // opened from the story row: a swipe past the last card goes on to the next ring (or Home when all is read), before the
    // first one back to the previous ring
    function beyond(dir) { if (dir < 0) { if (flow.prev()) closeDeck(); } else { flow.next(); closeDeck(); } if (document.querySelector('.sv:not(.sv-out)')) document.documentElement.classList.add('sv-on'); }
    if (flow) {
      var bx = 0, by = 0, bc = -1;
      track.addEventListener('touchstart', function (e) { bx = e.touches[0].clientX; by = e.touches[0].clientY; bc = Math.abs(track.scrollLeft - cur * track.clientWidth) < 4 ? cur : -1; }, { passive: true });
      track.addEventListener('touchend', function (e) {
        var dx = e.changedTouches[0].clientX - bx, dy = e.changedTouches[0].clientY - by;
        if (bc < 0 || Math.abs(dx) < 60 || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
        if (dx < 0 && bc === cards.length - 1) beyond(1); else if (dx > 0 && bc === 0) beyond(-1);
      });
    }
    var nextA = cards.length > 1 || flow ? arrow(1) : null, prevA = cards.length > 1 ? arrow(-1) : null;
    document.body.appendChild(md);
    document.documentElement.classList.add('sv-on');
    var cur = -1, swiped = false;
    function mark(i) {
      if (i === cur) return;
      if (cur >= 0 && !swiped) { swiped = true; if (HC.use) HC.use('ai_swipe'); if (hint) hint.classList.add('gone'); try { localStorage.setItem('hb-md-swiped', '1'); } catch (e) { /* fine */ } }
      cur = i;
      cnt.textContent = (i + 1) + ' / ' + cards.length;
      if (nextA) { nextA.hidden = !flow && i >= cards.length - 1; if (flow) nextA.setAttribute('aria-label', i >= cards.length - 1 ? 'Next story' : 'Next model'); }
      if (prevA) prevA.hidden = i <= 0;
      Array.prototype.forEach.call(dots.children, function (d, k) { d.classList.toggle('on', k === i); });
    }
    var raf = 0;
    track.addEventListener('scroll', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { mark(Math.round(track.scrollLeft / Math.max(1, track.clientWidth))); }); }, { passive: true });
    requestAnimationFrame(function () {
      track.scrollLeft = start * track.clientWidth; mark(start);
      // the peek: slide a fifth of the way to the next card and back, so the next one shows itself
      if (!learnt && start < cards.length - 1 && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        setTimeout(function () {
          if (swiped || !md.parentNode) return;
          var w = track.clientWidth, base = start * w;
          track.style.scrollSnapType = 'none';
          track.scrollTo({ left: base + w * 0.2, behavior: 'smooth' });
          setTimeout(function () { track.scrollTo({ left: base, behavior: 'smooth' }); setTimeout(function () { track.style.scrollSnapType = ''; }, 450); }, 520);
        }, 700);
      }
    });
    var under = stacked ? closeDeck : null;   // the deck below, back in charge when this one closes
    if (stacked) md.classList.add('md-stacked');
    function key(e) {
      if (md !== [].slice.call(document.querySelectorAll('.md:not(.md-out)')).pop()) return;   // only the top deck answers keys
      if (e.key === 'Escape') closeDeck();
      else if (e.key === 'ArrowRight' && flow && cur >= cards.length - 1) beyond(1);
      else if (e.key === 'ArrowRight') track.scrollBy({ left: track.clientWidth, behavior: 'smooth' });
      else if (e.key === 'ArrowLeft') track.scrollBy({ left: -track.clientWidth, behavior: 'smooth' });
    }
    closeDeck = function (leaving) {
      document.removeEventListener('keydown', key);
      if (!under) document.documentElement.classList.remove('sv-on');
      md.classList.add('md-out');
      setTimeout(function () { if (md.parentNode) md.parentNode.removeChild(md); }, 180);
      closeDeck = under || function () {};
      if (under && leaving) under(true);
      if (onClose && !leaving) setTimeout(onClose, 200);   // a model opened from the catch-all card returns there (owner, 2026-12-27)
    };
    document.addEventListener('keydown', key);
    x.addEventListener('click', function () { closeDeck(); });
    try { md.setAttribute('tabindex', '-1'); md.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  window.HBAIOpen = function () { if (!aiData) { knowAI(); return false; } openAI(); return true; };
  function canPin() { try { return !!(window.HBNative && window.HBNative.canPinWidget && window.HBNative.canPinWidget()); } catch (e) { return false; } }
  var widgetShownThisVisit = null;
  function widgetCard(busy) {
    if (!native()) return null;
    if (!appBuild) { knowBuild(); return null; }
    if (widgetShownThisVisit !== null) return widgetShownThisVisit || null;
    widgetShownThisVisit = false;
    var min = WIDGET_BUILD[appBuild.pf];
    if (!min || appBuild.n < min || (busy && !WFORCE)) return null;
    // only after the welcome (owner, 2026-12-06: a new reader tapping the widget went through the welcome's screens)
    var onb = ''; try { onb = localStorage.getItem('hb-onb-v1') || ''; } catch (e) { /* none */ }
    if (!/^(done|existing|widget):/.test(onb)) return null;
    var st = { n: 0, t: 0, done: false };
    try { st = Object.assign(st, JSON.parse(localStorage.getItem(WKEY) || '{}')); } catch (e) { /* fresh */ }
    // already on the home screen (Android 1.1.9+ can tell): never ask
    try { if (window.HBNative && window.HBNative.widgetCount && window.HBNative.widgetCount() > 0) { if (!st.done) { st.done = true; try { localStorage.setItem(WKEY, JSON.stringify(st)); } catch (e) { /* ok */ } if (HC.use) HC.use('widget_pinned'); } return null; } } catch (e) { /* ask */ }
    if (!WFORCE && (st.done || st.n >= 3 || Date.now() - st.t < 20 * 3600000)) return null;
    if (WFORCE) { WFORCE = false; try { sessionStorage.removeItem('hb-widget-force'); } catch (e) { /* ok */ } }
    st.n += 1; st.t = Date.now();
    var save = function () { try { localStorage.setItem(WKEY, JSON.stringify(st)); } catch (e) { /* ok */ } };
    save();
    if (HC.use) HC.use('widget_tip_seen');
    var ios = appBuild.pf === 'ios';
    var box = mk('section', 'hm-rate hm-wtip');
    box.appendChild(mk('span', 'hm-rate-k', 'New · the widget is live'));
    box.appendChild(mk('h2', 'hm-rate-t', 'Today’s brief, right on your home screen'));
    box.appendChild(mk('p', 'hm-rate-s', 'Add The Hour Brief widget: the top story in AI, business and markets every morning, and one tap to the daily quiz.'));
    var steps = mk('ol', 'hm-wtip-steps');
    (ios
      ? ['Touch and hold an empty spot on your home screen', 'Tap the + (or Edit, then Add Widget) at the top', 'Search for “Hour Brief”, pick a size, tap Add Widget']
      : ['Touch and hold an empty spot on your home screen', 'Tap Widgets', 'Find The Hour Brief and drag it onto your screen']
    ).forEach(function (t) { steps.appendChild(mk('li', '', t)); });
    var pin = !ios && canPin();
    steps.hidden = pin;
    box.appendChild(steps);
    var row = mk('div', 'hm-rate-row');
    var yes = mk('button', 'hm-rate-yes', pin ? 'Add to home screen' : 'Got it, I’ll add it');
    yes.type = 'button';
    var later = mk('button', 'hm-rate-no', 'Not now');
    later.type = 'button';
    row.appendChild(yes); row.appendChild(later);
    box.appendChild(row);
    function gone(done) { if (done) { st.done = true; save(); } box.classList.add('out'); setTimeout(function () { box.remove(); }, 280); }
    yes.addEventListener('click', function () {
      if (pin) {
        if (HC.use) HC.use('widget_pin_ask');
        var ok = false; try { ok = window.HBNative.pinWidget(); } catch (e) { ok = false; }
        if (ok) { gone(true); return; }
        steps.hidden = false; yes.textContent = 'Got it, I’ll add it'; pin = false;   // the launcher can't pin: the steps
        return;
      }
      if (HC.use) HC.use('widget_tip_ok');
      gone(true);
    });
    later.addEventListener('click', function () { if (HC.use) HC.use('widget_tip_later'); gone(false); });
    widgetShownThisVisit = box;
    return box;
  }
  function rateCard(busy) {
    if (!native()) return null;
    var st = rateSeen();
    if (busy || st.done || st.n >= 3 || st.days.length < 4 || Date.now() - st.t < 21 * 86400000) return null;
    st.n += 1; st.t = Date.now(); rateSave(st);
    if (HC.use) HC.use('rate_ask');
    var box = mk('section', 'hm-rate');
    box.appendChild(mk('span', 'hm-rate-k', 'A small favour'));
    box.appendChild(mk('h2', 'hm-rate-t', st.days.length >= 7 ? 'You’ve made this a habit. That means a lot.' : 'Has your morning got a little sharper?'));
    box.appendChild(mk('p', 'hm-rate-s', 'The Hour Brief is made by a tiny team that reads the noise so you don’t have to. A rating is how the next curious reader finds us. It takes ten seconds.'));
    var row = mk('div', 'hm-rate-row');
    var yes = mk('button', 'hm-rate-yes', 'Rate The Hour Brief');
    yes.type = 'button';
    var later = mk('button', 'hm-rate-no', 'Not now');
    later.type = 'button';
    row.appendChild(yes); row.appendChild(later);
    box.appendChild(row);
    var never = mk('button', 'hm-rate-never', 'Don’t ask again');
    never.type = 'button';
    box.appendChild(never);
    function gone(done) { var s2 = rateState(); if (done) s2.done = true; rateSave(s2); box.classList.add('out'); setTimeout(function () { box.remove(); }, 280); }
    yes.addEventListener('click', function () {
      if (HC.use) HC.use('rate_yes');
      gone(true);
      var C = window.Capacitor, P = (C && C.Plugins) || {}, ios = C && C.getPlatform && C.getPlatform() === 'ios';
      var url = ios ? 'https://apps.apple.com/app/id6817195056?action=write-review' : 'https://play.google.com/store/apps/details?id=app.thehourbrief&showAllReviews=true';
      // the native sheet first; the store page is the sure way (iOS may decide not to show the sheet)
      var shown = false;
      try { if (P.InAppReview) { var p = P.InAppReview.requestReview(); shown = true; if (p && p.catch) p.catch(function () { open(); }); } } catch (e) { shown = false; }
      function open() { if (P.Browser) P.Browser.open({ url: url }).catch(function () { window.open(url, '_system'); }); else window.open(url, '_system'); }
      if (!shown || ios) setTimeout(open, shown ? 1200 : 0);
    });
    later.addEventListener('click', function () { if (HC.use) HC.use('rate_later'); gone(false); });
    never.addEventListener('click', function () { if (HC.use) HC.use('rate_never'); gone(true); });
    return box;
  }

  // A looping, muted sky behind a card, in its own layer box (iOS paints a <video> over its siblings otherwise; see quiz.js
  // quizBg). Just the still when motion is reduced or data is being saved.
  function skyVideo(card, src, poster) {
    var still = false;
    try { still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || !!(navigator.connection && navigator.connection.saveData); } catch (e) { /* play it */ }
    if (still) return;
    var wrap = mk('span', 'hm-vidwrap');
    wrap.setAttribute('aria-hidden', 'true');
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.poster = poster;
    wrap.appendChild(v);
    card.classList.add('hm-hasvid');
    card.insertBefore(wrap, card.firstChild);
    card.insertBefore(mk('span', 'hm-vidscrim'), wrap.nextSibling);
    var refused = function () {                 // iOS refused (Low Power Mode): the card's still, no play button
      v.style.visibility = 'hidden';
      var retry = function () { document.removeEventListener('touchstart', retry, true); var p2 = v.play(); if (p2 && p2.then) p2.then(function () { v.style.visibility = ''; }).catch(function () { /* the still stays */ }); };
      document.addEventListener('touchstart', retry, true);
    };
    // only while on screen (quiz.js HBOnScreen; 2026-12-04, budget Android phones)
    if (window.HBOnScreen) window.HBOnScreen(v, src, refused);
    else { v.src = src; var p = v.play(); if (p && p.catch) p.catch(refused); }
  }

  // "Before the news", opened (owner, 2026-11-29: "expanded as a card on click ... with a nice aesthetic background and from
  // there allow them to go back or read today's cards"): full screen over Home, the day's sky moving behind, the word large,
  // the whole reflection, then Back or Read today's cards. Closes on Back, the ×, Escape or the phone's back gesture.
  // the sky follows the theme (owner, 2026-12-23: Day is the default at any hour; Night shows the night sky)
  function skyNow() { var t = document.documentElement.getAttribute('data-theme'); return t ? (t === 'dark' ? 'night' : 'morning') : (new Date().getHours() >= 6 && new Date().getHours() < 20 ? 'morning' : 'night'); }
  function openBefore(word, text, all) {
    if (document.querySelector('.hm-bn')) return;
    var sky = skyNow();
    var sh = mk('section', 'hm-bn hm-bn-' + sky);
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-label', 'Before the news');
    sh.style.setProperty('--hm-bg', 'url(/brand/motion/' + sky + '.jpg)');
    var box = mk('div', 'hm-bn-box');
    var x = mk('button', 'hm-bn-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.innerHTML = svg('<path d="M6 6l12 12M18 6L6 18"/>', 2.2);
    box.appendChild(x);
    var wa = window.HBWordArt && window.HBWordArt();
    if (wa) {                                         // the word's free photo, fading into the panel, with its credit
      var fig = mk('div', 'hm-bn-img');
      var im = mk('img'); im.src = wa.src; im.alt = word ? 'Picture of ' + word : ''; im.decoding = 'async';
      fig.appendChild(im);
      if (wa.credit) fig.appendChild(mk('span', 'hm-bn-credit', wa.credit));
      box.appendChild(fig);
      box.classList.add('has-img');
    }
    var body = mk('div', 'hm-bn-body');
    body.appendChild(mk('p', 'hm-bn-k', 'Before the news'));
    if (word) body.appendChild(mk('h2', 'hm-bn-w', word));
    body.appendChild(mk('p', 'hm-bn-t', text));
    box.appendChild(body);
    var acts = mk('div', 'hm-bn-acts');
    var read = mk('button', 'hm-bn-go', 'Read today’s cards'); read.type = 'button';
    var back = mk('button', 'hm-bn-back', 'Back'); back.type = 'button';
    acts.appendChild(read); acts.appendChild(back);
    box.appendChild(acts);
    sh.appendChild(box);
    skyVideo(sh, '/brand/motion/' + sky + '.mp4', '/brand/motion/' + sky + '.jpg');
    document.body.appendChild(sh);
    document.documentElement.classList.add('hb-bn-open');
    // the strips above and below take the sky's own edge colours under its scrim (no white band at the top)
    if (window.HBScreenColor) window.HBScreenColor('before', sky === 'morning' ? { top: '#ab9ca7', back: '#3c3340', dark: false } : { top: '#13132b', back: '#141530', dark: true });
    requestAnimationFrame(function () { sh.classList.add('in'); });
    function close() {
      sh.classList.remove('in');
      document.documentElement.classList.remove('hb-bn-open');
      if (window.HBScreenColor) window.HBScreenColor('before', null);
      document.removeEventListener('keydown', key);
      setTimeout(function () { sh.remove(); }, 260);
    }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    x.addEventListener('click', close);
    back.addEventListener('click', close);
    read.addEventListener('click', function () { close(); if (all && all.length) openStory(all[0].dataset.storyId); else tab('today'); });
    try { sh.setAttribute('tabindex', '-1'); sh.focus({ preventScroll: true }); } catch (e) { /* ignore */ }   // focus the sheet, not the × (no ring on open)
  }

  // the Home block a tap landed in, for the per-block counters (api/track.js FEATURES hm_*)
  var HM_LABELS = { 'Today’s mix': 'mix', 'New in AI': 'ai', 'Explore': 'explore', 'More stories': 'more', 'Top stories': 'more', 'Most read in Voices': 'voices' };
  function homePart(t) {
    var blk = t; while (blk && blk.parentNode !== scroller) blk = blk.parentNode;
    if (!blk) return null;
    var c = blk.classList;
    if (c.contains('hm-rings')) return 'rings';
    if (c.contains('hm-read')) return 'streak';
    if (c.contains('hm-ach')) return 'badge';
    if (c.contains('hm-before')) return 'before';
    if (c.contains('hm-nudges')) return 'nudges';
    if (c.contains('hm-qzbig')) return 'quiz';
    if (c.contains('hm-more-links')) return 'links';
    if (c.contains('hm-sec')) {
      var lb = blk.querySelector('.hm-label'), name = lb ? lb.textContent.trim() : '';
      var key = HM_LABELS[name] || (/For you in/.test(name) ? 'region' : 'section');
      if (key === 'mix') {
        var card = t.closest('.hm-mix > *');
        if (!card) return 'mix';
        var cc = card.classList;
        return 'mix_' + (cc.contains('hm-gift') ? 'gift' : cc.contains('hm-weekcard') ? 'week' : cc.contains('hm-lead') ? 'lead' : cc.contains('hm-games') ? 'games' : cc.contains('hm-sprint') ? 'sprint' : cc.contains('hm-voice') ? 'voice' : cc.contains('hm-qz') ? 'quiz' : 'other');
      }
      return key;
    }
    return 'asks';                                     // the sign-in, update, widget and rating cards
  }

  // ---- drawing ----
  function greeting(hour) { return hour < 5 ? 'Good evening.' : hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : 'Good evening.'; }
  // The lighter Home (owner, 2026-12-06: feedback that Home was crowded): one job per section, the quiz in one place, no
  // repeat shortcuts. A trial on the owner's phone first: ?home2=1 turns it on for this phone, ?home2=0 back off.
  var LITE = (function () {
    try { var m = /[?&]home2=(0|1)/.exec(location.search); if (m) localStorage.setItem('hb-home-v2', m[1]); return localStorage.getItem('hb-home-v2') === '1'; } catch (e) { return false; }
  })();
  var drawLater = 0;
  function draw(keepScroll) {
    if (!el) return;
    if (keepScroll && Date.now() < Math.max(railTouch, foldBusy)) {       // mid-swipe or folding: draw once it has settled
      clearTimeout(drawLater);
      drawLater = setTimeout(function () { if (shown) draw(true); }, 400);
      return;
    }
    var top = keepScroll && scroller ? scroller.scrollTop : 0, spots = keepScroll && scroller ? railSpots() : null;
    var hour = new Date().getHours(), info = q(), L = lanes(), all = [];
    L.forEach(function (l) { all = all.concat(storiesOf(l)); });
    scroller.textContent = '';
    el.classList.toggle('hm-lite', LITE);           // the lighter Home: rows stack vertically (app.css .hm-lite)
    var deco = mk('div', 'hm-deco');
    deco.appendChild(mk('span', 'hm-shoot'));
    for (var k = 1; k <= 6; k++) deco.appendChild(mk('span', 'hm-star hm-star-' + k));   // Midnight: stars that twinkle one by one
    var sun = mk('span', 'hm-sun');                  // Dawn's smiling sun (app.css): rays, a face that blinks
    sun.setAttribute('aria-hidden', 'true');
    sun.appendChild(mk('i', 'hm-sun-rays'));
    var face = mk('i', 'hm-sun-face');
    face.appendChild(mk('b'));
    sun.appendChild(face);
    deco.appendChild(sun);
    scroller.appendChild(deco);

    var hello = mk('section', 'hm-hello');
    var ed = editionLine();
    if (ed) hello.appendChild(mk('p', 'hm-kick', ed));
    var h1 = mk('h1', 'hm-greet');
    var nm = window.HBAccount && window.HBAccount.name();                 // "Good morning, Milind."
    h1.appendChild(document.createTextNode((nm ? greeting(hour).replace('.', ', ' + nm + '.') : greeting(hour)) + ' '));
    h1.appendChild(mk('b', '', all.length + (all.length === 1 ? ' story, ' : ' stories, ') + minutes(all) + ' minutes.'));
    hello.appendChild(h1);
    var hf = mk('div', 'hm-fold hm-hello-fold' + (folded ? ' shut' : ''));
    hf.appendChild(hello);
    scroller.appendChild(hf);
    // today's top stories as rings, first thing under the greeting
    var rings = storyRings(L, L[0] && storiesOf(L[0])[0]);
    if (rings) scroller.appendChild(rings);
    // Challenge right under the greeting (owner, 2026-12-19), the streak first thing on opening
    var rs = readStrip();
    if (rs) scroller.appendChild(rs);
    var strip = streakStrip(info);
    if (strip) scroller.appendChild(strip);
    // the daily games, right under the Challenge (owner, 2026-12-23: games replaced the Leagues tab and get a nudge here)

    // "Before the news" (owner, 2026-11-29: moved here from the Brief's first card): the day's reflection, its key word as the
    // title, three lines, tap for the rest
    var pt = document.querySelector('.pause-text');
    // not when it is already the first story ring (owner, 2026-12-27: "we can save the space")
    if (pt && pt.textContent.trim() && !(rings && rings.querySelector('.hm-ring-before'))) {
      var bn = mk('button', 'hm-before' + (LITE ? ' hm-before-sm' : ''));
      bn.type = 'button';
      bn.setAttribute('aria-expanded', 'false');
      bn.appendChild(mk('span', 'hm-before-k', 'Before the news'));
      var pw = pt.querySelector('.pause-word');
      if (pw) bn.appendChild(mk('span', 'hm-before-w', pw.textContent.trim()));
      var wa = window.HBWordArt && window.HBWordArt();
      if (wa && !LITE) { var th = mk('img', 'hm-before-img'); th.src = wa.src; th.alt = ''; th.decoding = 'async'; bn.appendChild(th); bn.classList.add('has-img'); }
      bn.appendChild(mk('span', 'hm-before-t', pt.textContent.replace(/\s+/g, ' ').trim()));
      bn.appendChild(mk('span', 'hm-before-more', 'Read more'));
      bn.addEventListener('click', function () { tap(); if (HC.use) HC.use('home_before'); openBefore(pw ? pw.textContent.trim() : '', pt.textContent.replace(/\s+/g, ' ').trim(), all); });
      scroller.appendChild(bn);
    }
    // a quiet sign-in reminder for someone anonymous with something worth keeping (account.js decides; once per visit)
    if (!accTried && window.HBAccount) { accTried = true; accCard = window.HBAccount.homeNudge(null); }
    if (accCard && !(window.HBAccount && window.HBAccount.signedIn())) scroller.appendChild(accCard);
    // the rating ask, decided once per visit, never alongside another ask
    // the widget tip first (new in 1.1.8), and then the rating ask never on the same visit
    var otherAsk = !!(strip && !strip.dataset.plain) || !!(accCard && !(window.HBAccount && window.HBAccount.signedIn()));
    if (!appBuild) knowBuild();
    var upd = updateCard(otherAsk);                       // a newer app version comes first
    if (upd) scroller.appendChild(upd);
    var wtip = null;   // the widget lives in What's new now, not as a card on Home (owner, 2026-12-27: less information overload)
    if (wtip) scroller.appendChild(wtip);
    if (!rateTried && !wtip && !upd) { rateTried = true; rateEl = rateCard(otherAsk); }
    if (rateEl && rateEl.isConnected !== false) scroller.appendChild(rateEl);

    // Today's mix: lead story, newest Voices piece, the quiz (the recap first on Sundays)
    var mixS = section('Today’s mix');
    var mix = rail('hm-mix');
    var wk = window.HBWeeklyNow && window.HBWeeklyNow();
    if (wk) {
      var w = mk('button', 'hm-card hm-weekcard hm-bg');
      w.type = 'button';
      // the owner's Veo sky: morning by day, night after 8 PM (the same hours as the themes)
      // the sky moving, like the Reels (owner, 2026-11-29: "make the cloud moving just like you did for instagram")
      var sky = skyNow();
      w.style.setProperty('--hm-bg', 'url(/brand/motion/' + sky + '.jpg)');
      skyVideo(w, '/brand/motion/' + sky + '.mp4', '/brand/motion/' + sky + '.jpg');
      w.appendChild(tag('This week · ' + wk.range, 'hm-tag-gold'));
      w.appendChild(mk('span', 'hm-card-t', wk.title));
      w.appendChild(mk('span', 'hm-go', 'Read all ' + wk.items.length + ' stories'));
      w.addEventListener('click', function () { go(wk.url + '&src=app-home'); });
      mix.appendChild(w);
    }
    // the order (owner, 2026-12-25): the gift, today's cards (the lead story), The Hour Word, the 9 AM sprint, Voices, the quiz
    // (on a Sunday the week's recap, added above, comes first after the gift)
    var lead = L[0] && storiesOf(L[0])[0];
    if (lead) mix.appendChild(storyCard(lead, L[0], true));
    if (quizHere()) mix.appendChild(gamesCard());
    var sc = window.HBSprint && window.HBSprint.card();
    if (sc) mix.appendChild(sc);
    var V = voices();
    var fresh = V ? todaysVoice(V) : null;
    if (fresh) mix.appendChild(voiceCard(fresh, true));
    if (quizHere() && !LITE) mix.appendChild(quizCard(info, true));
    // Christmas and New Year (2026-12-25): "Gift The Hour Brief to a friend", first in line (gift.js)
    // owner, 2026-12-27: once a reader has tapped anything on it, it stays off their Home (the floating gift button still opens it)
    var giftDone = false;
    try { giftDone = localStorage.getItem('hb-gift-card-done') === '1'; } catch (e) { /* ignore */ }
    var gc = !giftDone && window.HBGift && window.HBGift.card();
    if (gc) {
      gc.addEventListener('click', function () { try { localStorage.setItem('hb-gift-card-done', '1'); } catch (e) { /* ignore */ } }, true);
      mix.insertBefore(gc, mix.firstChild);
    }
    mixS.appendChild(mix);
    if (!LITE && mix.children.length) { var dots = carousel(mix); if (mix.children.length > 1) mixS.appendChild(dots); }
    scroller.appendChild(mixS);
    // the reader's own region (US, UK, EU): its market and local stories, right after the global mix
    var regS = regionSection();
    if (regS) scroller.appendChild(regS);
    // New in AI: right after the mix, only when something launched in the last two weeks
    var aiS = LITE ? null : aiSection();
    if (aiS) scroller.appendChild(aiS);

    // nudges: only what is still worth doing today
    var nud = rail('hm-nudges');
    function nudge(icon, text, fn, hot) {
      var b = mk('button', 'hm-nudge' + (hot ? ' hot' : ''));
      b.type = 'button';
      b.innerHTML = icon;
      b.appendChild(document.createTextNode(text));
      b.addEventListener('click', fn);
      nud.appendChild(b);
    }
    if (all.length) nudge(IC.cards, 'Swipe today’s ' + all.length + ' cards', function () { openStory(all[0].dataset.storyId); });
    if (quizHere()) {
      if (!info.played) nudge(IC.quiz, info.streak >= 1 ? (hour >= 17 ? 'Keep your ' + info.streak + '-day quiz streak tonight' : 'Keep your ' + info.streak + '-day quiz streak') : 'Your quiz is waiting', playQuiz, true);
      else if (gamesLeft().word) nudge(IC.league, 'Play today\u2019s Hour Word', function () { openGames('word'); }, true);
      else if (inLeague()) nudge(IC.league, 'See your league', function () { openGames(); });
    }
    nudge(IC.listen, 'Listen to today’s brief', function () { listen(); });
    nudge(IC.week, 'This week in one read', function () { go('/week.html?src=app-home'); });
    if (!LITE) scroller.appendChild(nud);

    // Explore
    var exS = section('Explore');
    var grid = mk('div', 'hm-tiles');
    function tile(cls, icon, name, sub, fn) {
      var b = mk('button', 'hm-tile ' + cls);
      b.type = 'button';
      var t = mk('span', 'hm-tile-t');
      t.appendChild(mk('b', '', name));
      t.appendChild(mk('small', '', sub));
      b.appendChild(t);
      var ic = mk('span', 'hm-tile-ic');
      ic.innerHTML = icon;
      b.appendChild(ic);
      b.addEventListener('click', fn);
      grid.appendChild(b);
    }
    L.forEach(function (l) {
      var n = storiesOf(l).length, k = laneKey(l);
      tile('hm-t-' + k, IC[k] || IC.ai, laneName(l), n + (n === 1 ? ' story today' : ' stories today'), function () { openLane(l); });
    });
    tile('hm-t-voices', IC.voices, 'Voices', 'The week’s best thinking', function () { go('/leaders.html'); });
    tile('hm-t-week', IC.week, 'This week', 'The Sunday recap', function () { go('/week.html?src=app-home'); });
    tile('hm-t-past', IC.archive, 'Past editions', 'Every edition so far', function () { go('/archive/'); });
    tile('hm-t-listen hm-tile-wide', IC.listen, 'Listen', 'Today’s episode and every past one', function () { listen({ episodes: true }); });
    exS.appendChild(grid);
    if (!LITE) scroller.appendChild(exS);

    // Top stories: the first two of each section, after the lead
    // the rings at the top already hold the top stories (owner, 2026-12-27: "is top stories and the stories at the top both
    // same"), so this row is the rest: "More stories", every story not in a ring, in section order
    var inRings = rings ? Array.prototype.map.call(rings.querySelectorAll('.hm-ring'), function (b) { return b.dataset.id; }) : [];
    var tops = [];
    if (inRings.length) L.forEach(function (l) { storiesOf(l).forEach(function (it) { if (it !== lead && inRings.indexOf(it.dataset.storyId) < 0) tops.push([it, l]); }); });
    else L.forEach(function (l) { storiesOf(l).slice(0, 2).forEach(function (it) { if (it !== lead) tops.push([it, l]); }); });
    tops = tops.slice(0, 10);
    if (tops.length) {
      var tsS = section(inRings.length ? 'More stories' : 'Top stories', 'All ' + all.length, function () { tab('today'); });
      var tr = rail();
      tops.forEach(function (p) { tr.appendChild(storyCard(p[0], p[1], false)); });
      tsS.appendChild(tr);
      scroller.appendChild(tsS);
    }

    // Most read in Voices (real view counts; the newest piece is already in Today's mix)
    if (V && !LITE) {
      var ranked = byViews(V).filter(function (b) { return !fresh || b.id !== fresh.id; }).slice(0, 6);
      if (ranked.length) {
        var vs = section('Most read in Voices', 'All', function () { go('/leaders.html'); });
        var vr = rail();
        ranked.forEach(function (b) { vr.appendChild(voiceCard(b, false)); });
        vs.appendChild(vr);
        scroller.appendChild(vs);
      }
    }

    if (quizHere()) scroller.appendChild(quizCard(info, false));
    if (LITE) {
      var more = mk('p', 'hm-more-links');
      [['This week in one read', function () { go('/week.html?src=app-home'); }], ['Past editions', function () { go('/archive/'); }], ['Listen to past episodes', function () { listen({ episodes: true }); }]].forEach(function (o, k) {
        if (k) more.appendChild(document.createTextNode(' · '));
        var a = mk('button', 'hm-more-link', o[0]); a.type = 'button'; a.addEventListener('click', o[1]); more.appendChild(a);
      });
      scroller.appendChild(more);
    }
    scroller.appendChild(mk('p', 'hm-end', 'That’s today. The next edition lands tomorrow morning.'));
    if (top) scroller.scrollTop = top;
    if (spots) railBack(spots);
  }

  function build() {
    if (el) return;
    el = mk('section', 'hb-hub hb-home');
    el.hidden = true;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Home');
    var top = mk('header', 'hub-top hm-top');
    var logo = mk('img', 'ab-logo');
    logo.src = '/brand/logo-128.png?v=hourglass';
    logo.alt = '';
    logo.width = logo.height = 34;
    var brand = mk('div', 'ab-brand');
    var word = mk('div', 'wordmark');
    word.innerHTML = 'The Hour <span>Brief</span>';
    brand.appendChild(word);
    var acts = mk('div', 'ab-actions');
    var chip = mk('button', 'hm-chip');
    chip.type = 'button';
    chip.addEventListener('click', function () { tab('quiz'); });
    var you = mk('button', 'ab-btn ab-menu ab-you');
    you.type = 'button';
    you.setAttribute('aria-label', 'You: your streak, badges, theme and settings');
    you.innerHTML = IC.you;
    you.addEventListener('click', function () { if (HC.you) HC.you(you); });
    acts.appendChild(chip);
    acts.appendChild(you);
    top.appendChild(logo);
    top.appendChild(brand);
    top.appendChild(acts);
    scroller = mk('div', 'hub-scroll hm-scroll');
    // which part of Home gets the tap (owner, 2026-12-27: "engagement breakdown for the home page"): one counter per block,
    // read in growth.html › Analytics › Home. Counted before the block's own handler runs (it may close Home).
    scroller.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null;
      if (!t || !t.closest('button, a')) return;
      var k = homePart(t);
      if (k && HC.use) HC.use('hm_' + k);
    }, true);
    el.appendChild(top);
    el.appendChild(scroller);
    listenBtn = mk('button', 'hm-listen');
    listenBtn.type = 'button';
    listenBtn.setAttribute('aria-label', 'Listen to today’s brief');
    listenBtn.innerHTML = '<span class="hm-listen-p">' + IC.play + '</span>';   // the play button alone (owner, 2026-12-30)
    listenBtn.addEventListener('click', function () { listen(); });
    el.appendChild(listenBtn);
    document.body.appendChild(el);
    document.addEventListener('hb:quiz', function () { if (shown) { chipSync(); draw(true); } });
    document.addEventListener('hb:read', function () { if (shown) draw(true); });
    document.addEventListener('hb:games', function () { if (shown) draw(true); });
    document.addEventListener('hb:gift', function () { if (shown) draw(true); });   // gift.js loaded: its festive card   // games.js loaded or a result saved: the word card's streak and badge rows
    document.addEventListener('hb:sprint', function () { if (shown) draw(true); });   // timer.js loaded, or the reader joined the 9 AM sprint
  }
  function chipSync() {
    var chip = el && el.querySelector('.hm-chip');
    if (!chip) return;
    var info = q(), n = info.streak || 0;
    chip.innerHTML = IC.flame + '<span>' + n + '</span>';
    chip.setAttribute('aria-label', n ? n + '-day quiz streak. Open Challenge' : 'No streak yet. Open Challenge');
    chip.classList.toggle('on', n > 0);
    chip.hidden = !quizHere() && !n;
  }

  function open() {
    build();
    var first = !shown;
    if (first) {
      draw(false);
      chipSync();
      el.hidden = false;
      shown = true;
      document.documentElement.classList.add('hb-home-open');
      if (HC.use) HC.use('home');
      document.dispatchEvent(new CustomEvent('hb:hub'));
    } else scroller.scrollTo({ top: 0, behavior: 'smooth' });
    settle();
    refreshVoices();
    if (first && HC.warmCards) setTimeout(HC.warmCards, 900);   // cards.js parsed while Home is read, so a story card opens at once
    if (window.HBWeekly && !(window.HBWeeklyNow && window.HBWeeklyNow())) window.HBWeekly().then(function (w) { if (w && shown) draw(true); });
  }
  function close() {
    if (!shown) return;
    el.hidden = true;
    shown = false;
    document.documentElement.classList.remove('hb-home-open');
    document.dispatchEvent(new CustomEvent('hb:hub'));
  }
  window.HBHome = { open: open, close: close, isOpen: function () { return shown; }, redraw: function () { if (shown) draw(true); } };
})();

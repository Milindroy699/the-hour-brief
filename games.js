/* games.js — the daily games on the Challenge screen, beside the quiz (owner, 2026-12-23: "add more games which can
 * improve engagement and retention ... fun, simple and easy to share so that social competition also draws more crowd").
 *
 *   The Hour Word     guess the day's five-letter money/tech word in six tries. The word comes from a fixed list, and a
 *                     word that appears in today's headlines wins, so the hint ("it's in today's story on …") sends
 *                     players into the brief.
 *   Headline Shuffle  one of today's headlines, its words shuffled; tap them back into order. Time and slips are the score.
 *
 * Both are the same for everyone on a given edition (seeded by the edition date), kept on the device (hb-games-v1),
 * and end with a spoiler-free share text (coloured squares + a link back to the Challenge). Loaded by quiz.js on today's
 * page only; the section sits inside #quiz so it moves with it onto mobile.js's Challenge screen.
 */
(function () {
  'use strict';
  if (window.HBGames) return;
  var quiz = document.getElementById('quiz');
  var pageEl = document.querySelector('[data-edition-date]');
  var DATE = pageEl && pageEl.getAttribute('data-edition-date');
  if (!quiz || !DATE) return;

  var KEY = 'hb-games-v1';
  var SITE = 'https://www.thehourbrief.com';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- helpers ----------
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* this visit only */ } }
  function use(f) { try { if (window.HBUse) window.HBUse(f); } catch (e) { /* not counted */ } }
  function toast(m) { if (window.HBToast) window.HBToast(m); }
  function haptic(ok) { try { var H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics; if (H) H.impact({ style: ok ? 'LIGHT' : 'MEDIUM' }); else if (navigator.vibrate) navigator.vibrate(ok ? 8 : [20, 40, 20]); } catch (e) { /* none */ } }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function pretty(d) { return new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function prevDay(d) { return new Date(Date.parse(d + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10); }
  function streak(game) {
    var g = load()[game] || {}, n = 0, d = DATE;
    if (!(g[d] && g[d].won)) d = prevDay(d);                         // today not solved yet: yesterday's run still counts
    while (g[d] && g[d].won) { n++; d = prevDay(d); }
    return n;
  }
  function nextIn() {                                                // the next edition lands at 7 AM IST (01:30 UTC)
    var now = Date.now(), t = new Date(); t.setUTCHours(1, 30, 0, 0);
    if (t.getTime() <= now) t = new Date(t.getTime() + 864e5);
    var m = Math.max(1, Math.round((t.getTime() - now) / 6e4));
    return (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + (m % 60) + 'm';
  }
  function share(text, url) {
    var Cap = window.Capacitor, P = (Cap && Cap.Plugins) || {};
    var native = Cap && Cap.isNativePlatform && Cap.isNativePlatform();
    var payload = { title: 'The Hour Brief games', text: text, url: url, dialogTitle: 'Share your result' };
    var done = function () { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text + '\n' + url).then(function () { toast('Copied. Paste it in your group chat.'); }); };
    var p;
    try { if (native && P.Share) p = P.Share.share(payload); else if (navigator.share) p = navigator.share(payload); else p = done(); }
    catch (e) { p = done(); }
    if (p && p.catch) p.catch(function () { /* cancelled */ });
  }
  function link(game) { return SITE + '/?quiz=1&g=' + game + '&utm_source=share&utm_medium=' + game; }

  // ---------- today's headlines (the brief on this page) ----------
  var HEADS = [].slice.call(document.querySelectorAll('section.lane:not(.quiz) .item[data-story-id] h3'))
    .map(function (h) { var a = h.closest('.item'); return { t: h.textContent.replace(/\s+/g, ' ').trim(), id: a && a.getAttribute('data-story-id') }; })
    .filter(function (h, i, all) { return h.t && all.findIndex(function (x) { return x.t === h.t; }) === i; });

  function storyEl(id) { return document.querySelector('.item[data-story-id="' + id + '"]'); }

  // ---------- the result screen both games end on (owner, 2026-12-24: the plain text end "looks so substandard") ----------
  var SHARE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function result(o) {
    var box = mk('div', 'hbg-res');
    var hero = mk('div', 'hbg-hero' + (o.win ? ' win' : ' lose'));
    if (o.win && !reduce) { var cf = mk('span', 'hbg-confetti'); for (var i = 0; i < 18; i++) { var p = mk('i'); p.style.left = (4 + i * 5.3) + '%'; p.style.animationDelay = (i % 6) * 0.07 + 's'; p.style.background = ['#e3b341', '#fff', '#b9a5ff', '#ff8a65'][i % 4]; cf.appendChild(p); } hero.appendChild(cf); }
    hero.appendChild(mk('span', 'hbg-kick', o.game + ' · ' + pretty(DATE)));
    hero.appendChild(mk('p', 'hbg-verdict', o.verdict));
    hero.appendChild(mk('p', 'hbg-score', o.score));
    var chips = mk('div', 'hbg-chips');
    o.chips.forEach(function (c) { if (c) chips.appendChild(mk('span', 'hbg-chip2', c)); });
    hero.appendChild(chips);
    if (o.squares) { var sq = mk('div', 'hbg-sq'); sq.setAttribute('aria-hidden', 'true'); o.squares.forEach(function (r) { sq.appendChild(mk('span', '', r)); }); hero.appendChild(sq); }
    box.appendChild(hero);
    var sb = mk('button', 'hbg-share'); sb.type = 'button'; sb.innerHTML = SHARE_SVG; sb.appendChild(document.createTextNode(o.shareLabel || 'Share your result'));
    sb.addEventListener('click', o.onShare);
    box.appendChild(sb);
    box.appendChild(mk('p', 'hbg-shnote', 'Your friends see the squares, not the answer.'));
    if (o.head) {
      var st = mk('button', 'hbg-story'); st.type = 'button';
      st.appendChild(mk('small', '', 'From today’s brief'));
      st.appendChild(mk('b', '', o.head.t));
      st.appendChild(mk('span', '', 'Read the story →'));
      st.addEventListener('click', o.onStory);
      box.appendChild(st);
    }
    box.appendChild(o.next);
    box.appendChild(mk('p', 'hbg-countdown', 'New games in ' + nextIn()));
    return box;
  }
  function goStory(id, close) { close(); if (window.HBQuizPage && HBQuizPage.close) HBQuizPage.close(); var t = id && storyEl(id); if (t) setTimeout(function () { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 160); }

  // ---------- The Hour Word ----------
  // Five-letter words a reader of a money/tech brief knows. Plain English only, no names, no plurals that end in a
  // lazy S unless the word is common that way. Order matters: the date picks by index, so add new words at the END.
  var WORDS = ('STOCK BONDS YIELD RALLY TRADE PRICE SHARE ASSET BOARD BRAND CHIPS CLOUD CRASH DEBTS DRONE '
    + 'EQUITY FUNDS GAINS GRANT HEDGE INDEX LEASE LOANS MARGIN MERGE MONEY OFFER PANIC PLANT POWER PROFIT '
    + 'QUOTA RATES REPOS RISKS SALES SCALE SHIFT SLUMP SPEND STAKE STEEL SURGE TARIFF TOKEN TREND VALUE WAGES '
    + 'BOOST BUYER CAPEX CARRY CYCLE DEALS DEPOT FIRMS FLOAT GROSS GROWTH HIKES ISSUE LEDGER LIMIT '
    + 'MODEL NERVE OWNER PATCH PEAKS PILOT QUANT RATIO RIVAL ROBOT RUPEE SAVER SHOCK SKILL SOLAR '
    + 'SPACE SPLIT STORE SWING TAXES THEME TOTAL TRUST UNION VAULT VOTER WORTH AUDIT BASIS BLOCK BUDGET CHAIN '
    + 'CODER CREDIT CROWN DEMAND DRAFT EXPORT FIBER FIELD FINAL FORCE GLOBE GUARD HOUSE INPUT LABOR '
    + 'LAYER LEVER LOCAL MEDIA METAL MINER NOTES ORDER PANEL PATENT PHONE PIVOT PRIME RAISE RANGE '
    + 'REIGN RETAIL SCORE SHORT SIGNAL SLICE SMART SPARK STACK STATE SUPPLY SWAPS TABLE TIGER TRACK '
    + 'TRIAL UNITS USAGE VALVE VENUE VIRAL WATER WHALE ZONES').split(/\s+/).filter(function (w) { return /^[A-Z]{5}$/.test(w); });
  var WORD_SEED = hash('word:' + DATE);
  function wordOfDay() {
    var text = HEADS.map(function (h) { return h.t.toUpperCase(); }).join(' | ');
    var hits = WORDS.filter(function (w) { return new RegExp('\\b' + w + '\\b').test(text); });
    var pool = hits.length ? hits : WORDS;
    var w = pool[WORD_SEED % pool.length];
    var head = null;
    if (hits.length) HEADS.some(function (h) { if (new RegExp('\\b' + w + '\\b', 'i').test(h.t)) { head = h; return true; } return false; });
    return { w: w, head: head };
  }
  var WORD = wordOfDay();
  var ROWS = 6;
  function score(guess, ans) {                                     // 2 = right spot, 1 = in the word, 0 = not in it
    var r = [0, 0, 0, 0, 0], left = {};
    for (var i = 0; i < 5; i++) { if (guess[i] === ans[i]) r[i] = 2; else left[ans[i]] = (left[ans[i]] || 0) + 1; }
    for (var j = 0; j < 5; j++) if (r[j] !== 2 && left[guess[j]]) { r[j] = 1; left[guess[j]]--; }
    return r;
  }
  var SQ = ['⬜', '🟨', '🟪'];             // ⬜ 🟨 🟪 (brand violet for "right spot")
  function wordState() { var g = load().word || {}; return g[DATE] || { g: [] }; }
  function wordSave(st) { var all = load(); all.word = all.word || {}; all.word[DATE] = st; save(all); }
  function wordShareText(st) {
    var lines = ['The Hour Word · ' + pretty(DATE) + ' · ' + (st.won ? st.g.length : 'X') + '/' + ROWS];
    st.g.forEach(function (g) { lines.push(score(g, WORD.w).map(function (x) { return SQ[x]; }).join('')); });
    var s = streak('word'); if (s >= 2) lines.push('🔥 ' + s + '-day streak');
    lines.push(st.won ? 'Can you do it in fewer?' : 'Beat me to it?');
    return lines.join('\n');
  }

  function openWord() {
    var st = wordState(), cur = '', busy = false;
    if (!st.g.length && !st.done) use('word_start');
    var sh = sheet('The Hour Word', 'hbg-word');
    var sub = mk('p', 'hbg-sub', 'Guess today’s five-letter word in six tries. It’s about money, markets or tech.');
    sh.body.appendChild(sub);
    // what the colours mean, always on screen (owner, 2026-12-25: "tell people ... what yellow means and what pink or violet means")
    var legend = mk('div', 'hbg-legend'); legend.setAttribute('aria-label', 'What the colours mean');
    [['s2', 'A', 'Right spot'], ['s1', 'B', 'In word, wrong spot'], ['s0', 'C', 'Not in word']].forEach(function (x) {
      var it = mk('span', 'hbg-lg'); it.appendChild(mk('span', 'hbg-cell full mini ' + x[0], x[1])); it.appendChild(document.createTextNode(x[2])); legend.appendChild(it);
    });
    sh.body.appendChild(legend);
    var grid = mk('div', 'hbg-grid'); grid.setAttribute('role', 'grid'); grid.setAttribute('aria-label', 'Guesses');
    var rows = [];
    for (var r = 0; r < ROWS; r++) {
      var row = mk('div', 'hbg-row'); row.setAttribute('role', 'row'); var cells = [];
      for (var c = 0; c < 5; c++) { var cell = mk('span', 'hbg-cell'); cell.setAttribute('role', 'gridcell'); row.appendChild(cell); cells.push(cell); }
      grid.appendChild(row); rows.push({ el: row, cells: cells });
    }
    sh.body.appendChild(grid);
    var hint = mk('p', 'hbg-hint'); hint.hidden = true; sh.body.appendChild(hint);
    var msg = mk('p', 'hbg-msg'); msg.setAttribute('role', 'status'); sh.body.appendChild(msg);   // shown in the sheet: a page toast sits behind it
    var msgT = 0;
    function say(t) { msg.textContent = t; msg.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(function () { msg.classList.remove('on'); }, 1800); }
    var kb = mk('div', 'hbg-kb'), keys = {};
    ['QWERTYUIOP', 'ASDFGHJKL', '↵ZXCVBNM⌫'].forEach(function (line) {
      var kr = mk('div', 'hbg-kr');
      line.split('').forEach(function (ch) {
        var k = mk('button', 'hbg-key' + (ch === '↵' || ch === '⌫' ? ' wide' : ''), ch === '↵' ? 'Enter' : ch);
        k.type = 'button';
        if (ch === '⌫') k.setAttribute('aria-label', 'Delete');
        k.addEventListener('click', function () { press(ch === '↵' ? 'ENTER' : ch === '⌫' ? 'BACK' : ch); });
        kr.appendChild(k); if (/[A-Z]/.test(ch)) keys[ch] = k;
      });
      kb.appendChild(kr);
    });
    var check = mk('button', 'hbg-check', 'Check word'); check.type = 'button'; check.disabled = true;
    check.addEventListener('click', function () { press('ENTER'); });
    kb.insertBefore(check, kb.firstChild);
    function paintCheck() { check.disabled = cur.length < 5; check.textContent = !cur.length ? 'Type a five-letter word' : cur.length < 5 ? (5 - cur.length) + ' more letter' + (cur.length === 4 ? '' : 's') : 'Check ' + cur + ' \u2192'; var ent = kb.querySelector('.hbg-key.wide'); if (ent) ent.classList.toggle('ready', cur.length === 5); }
    paintCheck();
    sh.body.appendChild(kb);
    var end = mk('div', 'hbg-end'); end.hidden = true; sh.body.appendChild(end);

    function paintKeys() {
      var best = {};
      st.g.forEach(function (g) { score(g, WORD.w).forEach(function (x, i) { best[g[i]] = Math.max(best[g[i]] == null ? -1 : best[g[i]], x); }); });
      Object.keys(keys).forEach(function (ch) { keys[ch].className = keys[ch].className.replace(/ s[012]/g, '') + (best[ch] != null ? ' s' + best[ch] : ''); });
    }
    function paintRow(i, word, res, animate) {
      rows[i].cells.forEach(function (cell, j) {
        cell.textContent = word[j] || '';
        cell.classList.toggle('full', !!word[j]);
        if (res) {
          var set = function () { cell.className = 'hbg-cell full s' + res[j]; cell.setAttribute('aria-label', word[j] + ', ' + ['not in the word', 'in the word, wrong spot', 'right spot'][res[j]]); };
          if (animate && !reduce) { cell.style.animationDelay = (j * 120) + 'ms'; cell.classList.add('flip'); setTimeout(set, j * 120 + 160); } else set();
        }
      });
    }
    // after the first two guesses, the line under the title reads that guess back in plain words
    var SUB = sub.textContent;
    function explain() {
      var n = st.g.length;
      if (st.done || !n || n > 2) { sub.textContent = SUB; sub.classList.remove('read'); return; }
      var g = st.g[n - 1], res = score(g, WORD.w), right = [], near = [], miss = 0;
      res.forEach(function (x, j) { if (x === 2) right.push(g[j]); else if (x === 1) { if (near.indexOf(g[j]) < 0 && right.indexOf(g[j]) < 0) near.push(g[j]); } else miss++; });
      var and = function (a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; };
      var parts = [];
      if (right.length) parts.push('\uD83D\uDFEA ' + and(right) + (right.length > 1 ? ' are' : ' is') + ' in the right spot.');
      if (near.length) parts.push('\uD83D\uDFE8 ' + and(near) + (near.length > 1 ? ' are' : ' is') + ' in the word, in another spot.');
      if (!right.length && !near.length) parts.push('None of these letters are in the word. Try new ones.');
      else if (miss) parts.push('Grey letters aren\u2019t in it.');
      sub.textContent = parts.join(' '); sub.classList.add('read');
    }
    function paintHint() {
      explain();
      var n = st.g.length;
      if (st.done || n < 3) { hint.hidden = true; return; }
      hint.hidden = false; hint.textContent = '';
      if (WORD.head && n >= 3) {
        hint.appendChild(document.createTextNode('Hint: it’s in one of today’s headlines. '));
        if (n >= 4) {
          var a = mk('a', '', 'Read the story →'); a.href = '#' + (WORD.head.id || '');
          a.addEventListener('click', function (e) { e.preventDefault(); close(); var t = WORD.head.id && storyEl(WORD.head.id); if (window.HBQuizPage && HBQuizPage.close) HBQuizPage.close(); if (t) setTimeout(function () { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120); });
          hint.appendChild(a);
        }
      } else hint.textContent = 'Hint: it starts with ' + WORD.w[0] + '.';
    }
    function paintEnd() {
      if (!st.done) { end.hidden = true; kb.hidden = false; return; }
      kb.hidden = true; grid.hidden = true; sub.hidden = true; legend.hidden = true; hint.hidden = true; end.hidden = false; end.textContent = '';
      var s = streak('word');
      end.appendChild(result({
        game: 'The Hour Word', win: st.won,
        verdict: st.won ? ['Genius!', 'Brilliant!', 'Sharp!', 'Nice one!', 'Solid.', 'Phew!'][st.g.length - 1] : 'So close',
        score: st.won ? WORD.w : 'It was ' + WORD.w,
        chips: [st.won ? '\u2705 ' + st.g.length + '/6 tries' : '\u274C 6/6 tries', s ? '\uD83D\uDD25 ' + s + '-day streak' : null],
        squares: st.g.map(function (g) { return score(g, WORD.w).map(function (x) { return SQ[x]; }).join(''); }),
        head: WORD.head, onStory: function () { goStory(WORD.head && WORD.head.id, close); },
        onShare: function () { use('word_share'); share(wordShareText(st), link('word')); },
        next: nextGame('word')
      }));
    }
    function shake() { var el = rows[st.g.length].el; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); haptic(false); }
    function press(k) {
      if (st.done || busy) return;
      if (k === 'BACK') cur = cur.slice(0, -1);
      else if (k === 'ENTER') {
        if (cur.length < 5) { shake(); say(cur.length ? 'Five letters, please (' + cur.length + ' so far)' : 'Type a five-letter word'); return; }
        if (st.g.indexOf(cur) >= 0) { shake(); say('You tried ' + cur + ' already'); return; }
        var res = score(cur, WORD.w), i = st.g.length;
        st.g.push(cur); cur = ''; paintCheck();
        if (res.every(function (x) { return x === 2; })) { st.won = true; st.done = true; use('word_win'); }
        else if (st.g.length >= ROWS) st.done = true;
        if (st.done) use('word_done');
        wordSave(st);
        busy = true;
        paintRow(i, st.g[i], res, true);
        setTimeout(function () { busy = false; paintKeys(); paintHint(); paintEnd(); haptic(true); if (st.won) rows[i].el.classList.add('win'); drawCards(); }, reduce ? 0 : 760);
        return;
      } else if (/^[A-Z]$/.test(k) && cur.length < 5) cur += k;
      paintRow(st.g.length, cur);
      paintCheck();
    }
    st.g.forEach(function (g, i) { paintRow(i, g, score(g, WORD.w)); });
    paintKeys(); paintHint(); paintEnd();
    function onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') { e.preventDefault(); press('ENTER'); }
      else if (e.key === 'Backspace') { e.preventDefault(); press('BACK'); }
      else if (/^[a-z]$/i.test(e.key)) press(e.key.toUpperCase());
    }
    document.addEventListener('keydown', onKey);
    var close = sh.onClose(function () { document.removeEventListener('keydown', onKey); });
  }

  // ---------- Headline Shuffle ----------
  function shuffleOfDay() {
    var ok = HEADS.filter(function (h) { var n = h.t.split(' ').length; return n >= 6 && n <= 12; });
    if (!ok.length) return null;
    var h = ok[hash('shuffle:' + DATE) % ok.length];
    var words = h.t.split(' '), r = rng(hash('order:' + DATE)), order = words.map(function (_, i) { return i; });
    for (var tries = 0; tries < 8; tries++) {
      for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
      if (order.some(function (x, k) { return x !== k; }) && order[0] !== 0) break;
    }
    return { head: h, words: words, order: order };
  }
  var SHUF = shuffleOfDay();
  function shufState() { var g = load().shuffle || {}; return g[DATE] || { n: 0, slips: 0, marks: [] }; }
  function shufSave(st) { var all = load(); all.shuffle = all.shuffle || {}; all.shuffle[DATE] = st; save(all); }
  function clock(ms) { var s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function shufShareText(st) {
    var lines = ['Headline Shuffle · ' + pretty(DATE), (st.slips ? '✅ ' : '⭐ ') + clock(st.ms) + ' · ' + (st.slips ? st.slips + ' slip' + (st.slips > 1 ? 's' : '') : 'no slips')];
    lines.push(st.marks.map(function (m) { return m ? '🟥' : '🟪'; }).join(''));
    var s = streak('shuffle'); if (s >= 2) lines.push('🔥 ' + s + '-day streak');
    lines.push('Can you beat my time?');
    return lines.join('\n');
  }
  function openShuffle() {
    if (!SHUF) return;
    var st = shufState();
    var sh = sheet('Headline Shuffle', 'hbg-shuf');
    var intro = mk('p', 'hbg-sub', 'One of today’s headlines, scrambled. Tap the words in the right order. The clock starts on your first tap.'); sh.body.appendChild(intro);
    var line = mk('div', 'hbg-line'); line.setAttribute('aria-live', 'polite');
    var slots = SHUF.words.map(function () { var s = mk('span', 'hbg-slot'); line.appendChild(s); return s; });
    sh.body.appendChild(line);
    var stat = mk('div', 'hbg-chips hbg-clock'); sh.body.appendChild(stat);
    var pool = mk('div', 'hbg-pool'); sh.body.appendChild(pool);
    var end = mk('div', 'hbg-end'); end.hidden = true; sh.body.appendChild(end);
    var t0 = 0, tick = 0, chips = [];
    SHUF.order.forEach(function (wi) {
      var b = mk('button', 'hbg-chip', SHUF.words[wi]); b.type = 'button'; b.dataset.i = wi;
      b.addEventListener('click', function () { tap(b, wi); });
      pool.appendChild(b); chips.push(b);
    });
    function fill() {
      slots.forEach(function (s, i) { s.textContent = i < st.n ? SHUF.words[i] : ''; s.classList.toggle('on', i < st.n); s.classList.toggle('next', i === st.n && !st.done); });
      chips.forEach(function (b) { b.disabled = +b.dataset.i < st.n || !!st.done; b.classList.toggle('used', +b.dataset.i < st.n); });
      stat.textContent = '';
      if (!st.done) [['⏱', st.n ? clock(Date.now() - t0) : '0:00'], ['📰', st.n + '/' + SHUF.words.length], ['✋', st.slips + ' slip' + (st.slips === 1 ? '' : 's')]].forEach(function (x) { stat.appendChild(mk('span', 'hbg-chip2', x[0] + ' ' + x[1])); });
    }
    function tap(b, wi) {
      if (st.done) return;
      if (!t0) { t0 = Date.now() - (st.ms || 0); if (!st.n) use('shuffle_start'); tick = setInterval(fill, 500); }
      var want = SHUF.words[st.n];
      if (wi === st.n || SHUF.words[wi] === want) {                 // the same word twice in a headline: either copy works
        if (wi !== st.n) { var other = chips.filter(function (c) { return +c.dataset.i === st.n; })[0]; if (other) { other.dataset.i = wi; } b.dataset.i = st.n; }
        st.marks.push(st.lastSlip ? 1 : 0); st.lastSlip = 0; st.n++; haptic(true);
        if (st.n >= SHUF.words.length) { st.done = true; st.ms = Date.now() - t0; clearInterval(tick); use('shuffle_done'); }
      } else { st.slips++; st.lastSlip = 1; b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); haptic(false); }
      st.ms = Date.now() - t0;
      shufSave(st); fill(); if (st.done) { paintEnd(); drawCards(); }
    }
    function paintEnd() {
      if (!st.done) return;
      pool.hidden = true; line.hidden = true; stat.hidden = true; intro.hidden = true; end.hidden = false; end.textContent = '';
      var s = streak('shuffle'), sl = st.slips;
      end.appendChild(result({
        game: 'Headline Shuffle', win: true,
        verdict: !sl ? 'Flawless!' : sl <= 2 ? 'Sharp!' : sl <= 6 ? 'Nice work' : 'Got there',
        score: clock(st.ms),
        chips: [(sl ? '\u270B ' + sl + ' slip' + (sl === 1 ? '' : 's') : '\u2B50 No slips'), '\uD83D\uDCF0 ' + SHUF.words.length + ' words', s ? '\uD83D\uDD25 ' + s + '-day streak' : null],
        squares: [st.marks.map(function (m) { return m ? '\uD83D\uDFE5' : '\uD83D\uDFEA'; }).join('')],
        head: SHUF.head, onStory: function () { goStory(SHUF.head.id, close); },
        onShare: function () { use('shuffle_share'); share(shufShareText(st), link('shuffle')); },
        next: nextGame('shuffle')
      }));
    }
    fill(); paintEnd();
    var close = sh.onClose(function () { clearInterval(tick); if (!st.done && t0) { st.ms = Date.now() - t0; shufSave(st); } });
  }

  // ---------- the full-screen sheet both games use ----------
  function sheet(title, cls) {
    var ov = mk('div', 'hbg-ov ' + cls); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', title);
    var top = mk('div', 'hbg-top');
    var x = mk('button', 'hbg-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>';
    top.appendChild(mk('h2', 'hbg-title', title)); top.appendChild(x);
    var body = mk('div', 'hbg-body');
    ov.appendChild(top); ov.appendChild(body);
    document.body.appendChild(ov);
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) { /* ignore */ }
    document.documentElement.classList.add('hbg-lock');
    var after = null, shut = false;
    function close() {
      if (shut) return; shut = true;
      ov.classList.add('out'); document.documentElement.classList.remove('hbg-lock');
      document.removeEventListener('keydown', esc); window.removeEventListener('popstate', pop);
      if (after) after();
      setTimeout(function () { ov.remove(); }, 220);
      if (history.state && history.state.hbg) { try { history.back(); } catch (e) { /* ignore */ } }
    }
    function esc(e) { if (e.key === 'Escape') close(); }
    function pop() { if (!shut) { shut = true; ov.remove(); document.documentElement.classList.remove('hbg-lock'); document.removeEventListener('keydown', esc); if (after) after(); } }
    x.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    try { history.pushState({ hbg: 1 }, ''); window.addEventListener('popstate', pop); } catch (e) { /* no back gesture */ }
    return { body: body, onClose: function (f) { after = f; return close; } };
  }
  function ghost(icon, title, line) {
    var b = mk('button', 'hbg-ghost'); b.type = 'button';
    b.appendChild(mk('span', 'hbg-ghost-ic', icon));
    var t = mk('span', 'hbg-ghost-t'); t.appendChild(mk('b', '', title)); t.appendChild(mk('small', '', line)); b.appendChild(t);
    b.appendChild(mk('span', 'hbg-ghost-go', '\u2192'));
    return b;
  }
  function nextGame(from) {
    var box = mk('div', 'hbg-next');
    var other = from === 'word' ? (SHUF && !shufState().done ? ['Headline Shuffle', openShuffle] : null) : (!wordState().done ? ['The Hour Word', openWord] : null);
    var quizDone = !!((function () { try { return (JSON.parse(localStorage.getItem('hb-quiz-v1') || '{}').r || {})[DATE]; } catch (e) { return null; } })());
    if (other) {
      var b = ghost(other[0] === 'The Hour Word' ? '\uD83D\uDD24' : '\uD83D\uDCF0', 'Play next: ' + other[0], other[0] === 'The Hour Word' ? 'Guess today\u2019s money word in six tries' : 'Rebuild one of today\u2019s headlines');
      b.addEventListener('click', function () { var ov = document.querySelector('.hbg-ov'); if (ov) ov.querySelector('.hbg-x').click(); setTimeout(other[1], 240); });
      box.appendChild(b);
    } else if (!quizDone) {
      var q = ghost('\uD83E\uDDE0', 'Play today\u2019s quiz', 'Five questions, one minute. Keeps your streak.');
      q.addEventListener('click', function () { var ov = document.querySelector('.hbg-ov'); if (ov) ov.querySelector('.hbg-x').click(); setTimeout(function () { if (window.HBQuizTab) window.HBQuizTab('quiz'); if (window.HBQuizPlay) window.HBQuizPlay(); }, 240); });
      box.appendChild(q);
    }
    else box.appendChild(mk('p', 'hbg-meta', 'All of today’s games done. See you tomorrow at 7 AM.'));
    return box;
  }

  // ---------- the section on the Challenge screen ----------
  var sec = mk('div', 'hbg'); sec.id = 'hb-games';
  var cardsEl = mk('div', 'hbg-cards');
  sec.appendChild(mk('h3', 'hbg-h', 'Today\u2019s games'));
  sec.appendChild(cardsEl);
  function card(name, blurb, st, onOpen, extra) {
    var b = mk('button', 'hbg-card'); b.type = 'button';
    var ic = mk('span', 'hbg-ic'); ic.innerHTML = extra.icon; b.appendChild(ic);
    var tx = mk('span', 'hbg-ct'); tx.appendChild(mk('b', '', name)); tx.appendChild(mk('small', '', st || blurb)); b.appendChild(tx);
    b.appendChild(mk('span', 'hbg-go', extra.go));
    b.addEventListener('click', function () { use('games_open'); onOpen(); });
    return b;
  }
  function reportDone() {          // both games done today: tell the server so the evening push doesn't nudge this phone
    if (wordState().done !== true || !(SHUF ? shufState().done : true)) return;
    var dev; try { dev = localStorage.getItem('hb-device-id-v1'); if (!dev || localStorage.getItem('hb-games-rep') === DATE) return; } catch (e) { return; }
    if (/^(localhost|127\.)/.test(location.hostname)) return;
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'games_done', deviceId: dev, date: DATE }), keepalive: true })
      .then(function (r) { if (r.ok) { try { localStorage.setItem('hb-games-rep', DATE); } catch (e) { /* again later */ } } }).catch(function () { /* next time */ });
  }
  function drawCards() {
    reportDone();
    cardsEl.textContent = '';
    var w = wordState(), ws = streak('word');
    cardsEl.appendChild(card('The Hour Word', 'Guess today’s money word in 6 tries', w.done ? (w.won ? 'Solved in ' + w.g.length + '/6' : 'The word was ' + WORD.w) + (ws ? ' · 🔥 ' + ws : '') : (w.g.length ? w.g.length + ' of 6 tries used' : null),
      openWord, { icon: '<i class="t s2">H</i><i class="t s1">O</i><i class="t">U</i>', go: w.done ? 'Share' : w.g.length ? 'Resume' : 'Play' }));
    if (SHUF) {
      var s = shufState(), ss = streak('shuffle');
      cardsEl.appendChild(card('Headline Shuffle', 'Put today’s headline back in order', s.done ? 'Done in ' + clock(s.ms) + ' · ' + s.slips + ' slip' + (s.slips === 1 ? '' : 's') + (ss ? ' · 🔥 ' + ss : '') : null,
        openShuffle, { icon: '<i class="c">AI</i><i class="c">chip</i>', go: s.done ? 'Share' : 'Play' }));
    }
  }
  drawCards();
  var pane = document.getElementById('qz-pane-games'), root = document.getElementById('quiz-root');
  if (pane) { sec.classList.add('hbg-tab'); pane.insertBefore(sec, pane.firstChild); }          // the Games tab (phones and the app)
  else if (root && root.parentNode) root.parentNode.insertBefore(sec, root.nextSibling); else quiz.appendChild(sec);   // the website: after the quiz
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/games.css'; document.head.appendChild(css);

  window.HBGames = { word: openWord, shuffle: openShuffle, redraw: drawCards };
  if (/^(localhost|127\.)/.test(location.hostname)) window.HBGames._test = { word: WORD.w, shuffle: SHUF && SHUF.head.t };   // browser tests only
  // a shared link (?g=word / ?g=shuffle) opens that game straight away, once the Challenge screen is up
  var g = (location.search.match(/[?&]g=(word|shuffle)\b/) || [])[1];
  if (g) setTimeout(function () { if (window.HBQuizTab) window.HBQuizTab('games'); (g === 'word' ? openWord : openShuffle)(); }, 900);
  // for Home's nudge: what is left to play today
  window.HBGames.left = function () { var n = []; if (!wordState().done) n.push('word'); if (SHUF && !shufState().done) n.push('shuffle'); return n; };
})();

/* games.js — the daily games on the Challenge screen, beside the quiz (owner, 2026-12-23: "add more games which can
 * improve engagement and retention ... fun, simple and easy to share so that social competition also draws more crowd").
 *
 *   The Hour Word     guess the day's five-letter money/tech word in six tries. The word comes from a fixed list, and a
 *                     word that appears in today's headlines wins, so the hint ("it's in today's story on …") sends
 *                     players into the brief.
 *   (Headline Shuffle ran 23-25 Dec 2026 and was removed at the owner's request: one primary game, shown big.)
 *
 *   Past results (the record: played, win %, streaks, tries per win, the last 7 days), the game badges (quiz.js BADGES,
 *   awarded through window.HBBadges) and the win celebration were added 2026-12-25.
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
    var hero = mk('div', 'hbg-hero' + (o.win ? ' win' : ' lose') + (o.fresh ? ' fresh' : ''));
    if (o.win && !reduce) { var cf = mk('span', 'hbg-confetti'); for (var i = 0; i < 18; i++) { var p = mk('i'); p.style.left = (4 + i * 5.3) + '%'; p.style.animationDelay = (i % 6) * 0.07 + 's'; p.style.background = ['#e3b341', '#fff', '#b9a5ff', '#ff8a65'][i % 4]; cf.appendChild(p); } hero.appendChild(cf); }
    hero.appendChild(mk('span', 'hbg-kick', o.game + ' · ' + pretty(DATE)));
    hero.appendChild(mk('p', 'hbg-verdict', o.verdict));
    if (o.tiles) {                                                  // the word as tiles that flip in
      var wt = mk('div', 'hbg-wtiles'); wt.setAttribute('aria-label', o.score);
      o.tiles.split('').forEach(function (ch, k) { var t = mk('span', 'hbg-wt' + (o.win ? '' : ' lose'), ch); t.style.animationDelay = (0.25 + k * 0.09) + 's'; wt.appendChild(t); });
      if (!o.win) hero.appendChild(mk('p', 'hbg-was', 'The word was'));
      hero.appendChild(wt);
    } else hero.appendChild(mk('p', 'hbg-score', o.score));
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
    var nb = badgeNudge(); if (nb) box.appendChild(nb);
    box.appendChild(recordEl());
    box.appendChild(o.next);
    box.appendChild(mk('p', 'hbg-countdown', 'New word in ' + nextIn()));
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
    var read = mk('p', 'hbg-read'); read.setAttribute('role', 'status'); read.hidden = true; sh.body.appendChild(read);   // what the last guess told you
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
    // Under the tiles, after every guess: that guess in plain words. The line under the title never changes, so what the
    // word is about stays on screen all game (owner, 2026-12-31: "can we keep it permanent and below ... show the text").
    function explain() {
      var n = st.g.length;
      if (st.done || !n) { read.hidden = true; return; }
      var g = st.g[n - 1], res = score(g, WORD.w), right = [], near = [], miss = 0;
      res.forEach(function (x, j) { if (x === 2) right.push(g[j]); else if (x === 1) { if (near.indexOf(g[j]) < 0 && right.indexOf(g[j]) < 0) near.push(g[j]); } else miss++; });
      var and = function (a) { return a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; };
      var parts = [];
      if (right.length) parts.push('\uD83D\uDFEA ' + and(right) + (right.length > 1 ? ' are' : ' is') + ' in the right spot.');
      if (near.length) parts.push('\uD83D\uDFE8 ' + and(near) + (near.length > 1 ? ' are' : ' is') + ' in the word, in another spot.');
      if (!right.length && !near.length) parts.push('None of these letters are in the word. Try new ones.');
      else if (miss) parts.push('Grey letters aren\u2019t in it.');
      read.textContent = parts.join(' '); read.hidden = false;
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
    function paintEnd(fresh) {
      if (!st.done) { end.hidden = true; kb.hidden = false; return; }
      kb.hidden = true; grid.hidden = true; sub.hidden = true; legend.hidden = true; hint.hidden = true; end.hidden = false; end.textContent = '';
      var s = streak('word');
      end.appendChild(result({
        game: 'The Hour Word', win: st.won,
        verdict: st.won ? VERDICTS[st.g.length - 1] : 'So close',
        score: WORD.w, tiles: WORD.w, fresh: fresh,
        chips: [st.won ? '\u2705 ' + st.g.length + '/6 tries' : '\u274C 6/6 tries', s ? '\uD83D\uDD25 ' + s + '-day streak' : null,
          fresh && st.won && s >= 2 && s >= wordRecord().best ? '\uD83C\uDFC6 Best streak yet' : null],
        squares: st.g.map(function (g) { return score(g, WORD.w).map(function (x) { return SQ[x]; }).join(''); }),
        head: WORD.head, onStory: function () { goStory(WORD.head && WORD.head.id, close); },
        onShare: function () { use('word_share'); share(wordShareText(st), link('word')); },
        next: nextGame('word')
      }));
    }
    function finish(won) {
      reportDone();
      var go = function (fresh) {
        try { document.dispatchEvent(new CustomEvent('hb:games')); } catch (e) { /* old browser */ }
        paintEnd(true);
        if (won && window.HBBadges) HBBadges.confetti(sh.ov);
        if (fresh && fresh.length && window.HBBadges) setTimeout(function () { HBBadges.pop(fresh, function () { paintEnd(false); drawCards(); }); }, reduce ? 200 : 1300);
      };
      if (window.HBBadges) HBBadges.award(go); else go([]);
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
        setTimeout(function () {
          busy = false; paintKeys(); paintHint(); haptic(true); drawCards();
          if (!st.done) return paintEnd();
          // the end: the winning row hops and a line cheers first, then the result opens with the celebration and any new badge
          if (st.won) { rows[i].el.classList.add('win'); say(VERDICTS[st.g.length - 1] + ' Solved in ' + st.g.length + ' \uD83C\uDF89'); }
          else say('The word was ' + WORD.w);
          setTimeout(function () { finish(st.won); }, reduce ? 0 : st.won ? 1250 : 900);
        }, reduce ? 0 : 760);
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
    return { ov: ov, body: body, onClose: function (f) { after = f; return close; } };
  }
  function ghost(icon, title, line) {
    var b = mk('button', 'hbg-ghost'); b.type = 'button';
    b.appendChild(mk('span', 'hbg-ghost-ic', icon));
    var t = mk('span', 'hbg-ghost-t'); t.appendChild(mk('b', '', title)); t.appendChild(mk('small', '', line)); b.appendChild(t);
    b.appendChild(mk('span', 'hbg-ghost-go', '\u2192'));
    return b;
  }
  function nextGame() {
    var box = mk('div', 'hbg-next');
    var quizDone = !!((function () { try { return (JSON.parse(localStorage.getItem('hb-quiz-v1') || '{}').r || {})[DATE]; } catch (e) { return null; } })());
    if (!quizDone) {
      var q = ghost('\uD83E\uDDE0', 'Play today\u2019s quiz', 'Five questions, one minute. Keeps your streak.');
      q.addEventListener('click', function () { var ov = document.querySelector('.hbg-ov'); if (ov) ov.querySelector('.hbg-x').click(); setTimeout(function () { if (window.HBQuizTab) window.HBQuizTab('quiz'); if (window.HBQuizPlay) window.HBQuizPlay(); }, 240); });
      box.appendChild(q);
    } else box.appendChild(mk('p', 'hbg-meta', 'Quiz and word done for today. See you tomorrow at 7 AM.'));
    return box;
  }

  // ---------- past results (owner, 2026-12-25: "show me past performances") ----------
  var LADDER = [3, 5, 10, 25, 50, 100, 365];       // the word streak badges in quiz.js (word3 … word365)
  var VERDICTS = ['Genius!', 'Brilliant!', 'Sharp!', 'Nice one!', 'Solid.', 'Phew!'];
  function wordRecord() {
    var all = load().word || {}, days = Object.keys(all).filter(function (d) { return all[d] && all[d].done; }).sort();
    var wins = days.filter(function (d) { return all[d].won; }), dist = [0, 0, 0, 0, 0, 0], best = 0, run = 0, prev = null;
    wins.forEach(function (d) { var n = (all[d].g || []).length; if (n >= 1 && n <= 6) dist[n - 1]++; run = prev && prevDay(d) === prev ? run + 1 : 1; prev = d; if (run > best) best = run; });
    return { all: all, played: days.length, wins: wins.length, pct: days.length ? Math.round(wins.length / days.length * 100) : 0, cur: streak('word'), best: best, dist: dist };
  }
  function recordEl() {
    var R = wordRecord(), box = mk('div', 'hbg-rec');
    var top = mk('div', 'hbg-rec-top');
    top.appendChild(mk('h4', 'hbg-rec-h', 'Your record'));
    top.appendChild(mk('span', 'hbg-rec-fl' + (R.cur ? '' : ' cold'), R.cur ? '\uD83D\uDD25 ' + R.cur + '-day streak' : 'No streak yet'));
    box.appendChild(top);
    var grid = mk('div', 'hbg-rec-stats');
    [[R.played, 'Played'], [R.pct + '%', 'Win rate'], [R.cur, 'Streak'], [R.best, 'Best streak']].forEach(function (x) {
      var c = mk('div', 'hbg-rec-st' + (x[1] === 'Best streak' && x[0] ? ' gold' : '')); c.appendChild(mk('b', '', String(x[0]))); c.appendChild(mk('small', '', x[1])); grid.appendChild(c);
    });
    box.appendChild(grid);
    // the streak ladder (owner, 2026-12-25: "keep going up and up 1,2,3... 10,25,50,100,365"): each step is a badge
    var nextM = LADDER.filter(function (m) { return m > R.best; })[0];
    var mk2 = mk('p', 'hbg-rec-k', 'Streak milestones \u00B7 ');
    mk2.appendChild(mk('b', '', nextM ? 'next at ' + nextM + ' days' : 'all reached'));
    box.appendChild(mk2);
    var lad = mk('div', 'hbg-ladder'), lit = LADDER.filter(function (m) { return R.best >= m; }).length;
    lad.style.setProperty('--p', lit ? (lit - 1) / (LADDER.length - 1) : 0);
    LADDER.forEach(function (m) { var x = mk('span', R.best >= m ? 'on' : m === nextM ? 'next' : '', String(m)); x.title = m + ' days in a row'; lad.appendChild(x); });
    box.appendChild(lad);
    // the last seven days: tries when solved, a cross when missed, a dot when not played
    var wk = mk('div', 'hbg-rec-week'), d = DATE, cells = [];
    for (var k = 0; k < 7; k++) { cells.unshift(d); d = prevDay(d); }
    cells.forEach(function (day) {
      var x = R.all[day], c = mk('span', 'hbg-rec-day' + (day === DATE ? ' today' : ''));
      var v = mk('i', x && x.done ? (x.won ? 'won' : 'lost') : x && x.g && x.g.length ? 'part' : '', x && x.done ? (x.won ? String(x.g.length) : '\u2715') : '');
      c.appendChild(v);
      c.appendChild(mk('small', '', new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'narrow', timeZone: 'UTC' })));
      c.title = pretty(day) + (x && x.done ? (x.won ? ': solved in ' + x.g.length : ': missed') : ': not played');
      wk.appendChild(c);
    });
    box.appendChild(mk('p', 'hbg-rec-k', 'Last 7 days'));
    box.appendChild(wk);
    if (R.wins) {
      box.appendChild(mk('p', 'hbg-rec-k', 'Tries per win'));
      var mx = Math.max.apply(null, R.dist), today = wordState(), mine = today.won ? today.g.length : 0, dl = mk('div', 'hbg-rec-dist');
      R.dist.forEach(function (n, k) {
        var row = mk('div', 'hbg-rec-row' + (mine === k + 1 ? ' now' : '') + (n ? '' : ' zero'));
        row.appendChild(mk('span', 'hbg-rec-n', String(k + 1)));
        var bar = mk('span', 'hbg-rec-bar'); var fill = mk('i', '', String(n)); fill.style.width = (n ? Math.max(12, n / mx * 100) : 0) + '%'; fill.style.animationDelay = (k * 60) + 'ms'; bar.appendChild(fill); row.appendChild(bar);
        dl.appendChild(row);
      });
      box.appendChild(dl);
    } else if (!R.played) box.appendChild(mk('p', 'hbg-rec-empty', 'Solve today\u2019s word to start your record.'));
    return box;
  }
  // the next badge to aim for, with a progress bar; a tap opens the trophy case
  function badgeNudge(compact) {
    if (!window.HBBadges) return null;
    var p = HBBadges.next('word');
    var b = mk('button', 'hbg-nb' + (compact ? ' compact' : '')); b.type = 'button';
    if (!p) { b.appendChild(mk('span', 'hbg-nb-t', '\uD83C\uDFC6 Every word badge earned. Legend.')); }
    else {
      b.appendChild(HBBadges.img(p, 'hbg-nb-img'));
      var t = mk('span', 'hbg-nb-t');
      t.appendChild(mk('small', '', 'Next badge'));
      t.appendChild(mk('b', '', p.name));
      t.appendChild(mk('span', 'hbg-nb-d', p.desc + (p.goal > 1 ? ' \u00B7 ' + p.have + ' of ' + p.goal : '')));
      var bar = mk('span', 'hbg-nb-bar'); var f = mk('i'); f.style.width = Math.round(p.have / p.goal * 100) + '%'; bar.appendChild(f); t.appendChild(bar);
      b.appendChild(t);
    }
    b.addEventListener('click', function () { use('games_badges'); var ov = document.querySelector('.hbg-ov'); if (ov) ov.querySelector('.hbg-x').click(); setTimeout(function () { if (window.HBQuizTab) window.HBQuizTab('badges'); }, ov ? 240 : 0); });
    return b;
  }
  function openRecord() {
    use('games_record');
    var sh = sheet('Your Hour Word record', 'hbg-recsheet');
    sh.body.appendChild(recordEl());
    if (window.HBBadges) {
      sh.body.appendChild(mk('h4', 'hbg-rec-h', 'Word badges'));
      var ul = mk('ul', 'hbg-bdg');
      HBBadges.progress('word').forEach(function (p) {
        var li = mk('li', p.on ? 'on' : 'locked');
        li.appendChild(HBBadges.img(p, 'hbg-bdg-img'));
        li.appendChild(mk('b', '', p.name));
        li.appendChild(mk('small', '', p.on ? 'Earned ' + pretty(p.date) : p.have + ' / ' + p.goal));
        li.title = p.desc;
        ul.appendChild(li);
      });
      sh.body.appendChild(ul);
    }
    sh.onClose(function () {});
  }

  // ---------- the section on the Challenge screen ----------
  var sec = mk('div', 'hbg'); sec.id = 'hb-games';
  var cardsEl = mk('div', 'hbg-cards');
  sec.appendChild(mk('h3', 'hbg-h', 'Today\u2019s word game'));
  sec.appendChild(cardsEl);
  function reportDone() {          // today's word done: tell the server (the evening push skips this phone; a win keeps the streak push)
    if (wordState().done !== true) return;
    var dev; try { dev = localStorage.getItem('hb-device-id-v1'); if (!dev || localStorage.getItem('hb-games-rep') === DATE) return; } catch (e) { return; }
    if (/^(localhost|127\.)/.test(location.hostname)) return;
    var w = wordState();
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'games_done', deviceId: dev, date: DATE, won: !!w.won, tries: (w.g || []).length, streak: streak('word') }), keepalive: true })
      .then(function (r) { if (r.ok) { try { localStorage.setItem('hb-games-rep', DATE); } catch (e) { /* again later */ } } }).catch(function () { /* next time */ });
  }
  // The Hour Word as one big tile with a banner (owner, 2026-12-25: "make the primary game show as bigger tile with some nice
  // background/ or banner")
  function feature() {
    var w = wordState(), R = wordRecord();
    var t = mk('div', 'hbg-feat' + (w.done ? ' done' : ''));
    var art = mk('div', 'hbg-feat-art'); art.setAttribute('aria-hidden', 'true');
    var shown = w.done ? WORD.w.split('') : 'HOUR?'.split(''), cls = w.done ? (w.won ? [2, 2, 2, 2, 2] : [0, 0, 0, 0, 0]) : [2, 1, 0, 2, 3];
    shown.forEach(function (ch, k) { var x = mk('i', 'hbg-ft s' + cls[k], ch); x.style.animationDelay = (k * 0.12) + 's'; art.appendChild(x); });
    t.appendChild(art);
    var tx = mk('div', 'hbg-feat-tx');
    tx.appendChild(mk('span', 'hbg-feat-k', 'Daily word game \u00B7 ' + pretty(DATE)));
    tx.appendChild(mk('h3', 'hbg-feat-h', 'The Hour Word'));
    tx.appendChild(mk('p', 'hbg-feat-p', w.done ? (w.won ? 'Solved in ' + w.g.length + '/6. ' + VERDICTS[w.g.length - 1] + ' New word at 7 AM.' : 'So close. The word was ' + WORD.w + '. New word at 7 AM.')
      : w.g.length ? w.g.length + ' of 6 tries used. Pick up where you left off.' : 'Guess today\u2019s five-letter word about money, markets or tech in six tries.'));
    if (R.played) {
      var ch = mk('div', 'hbg-feat-chips');
      // one chip (owner, 2026-12-26: "reduce clutter"): the streak. The next milestone is the "Next badge" card below, and
      // win rate and games played are in Your record.
      [R.cur ? '\uD83D\uDD25 ' + R.cur + '-day streak' : null].forEach(function (c) { if (c) ch.appendChild(mk('span', '', c)); });
      tx.appendChild(ch);
    }
    t.appendChild(tx);
    var row = mk('div', 'hbg-feat-btns');
    var go = mk('button', 'hbg-feat-go', w.done ? 'Share your result' : w.g.length ? 'Resume' : 'Play now'); go.type = 'button';
    go.addEventListener('click', function () { use('games_open'); if (w.done) { use('word_share'); share(wordShareText(wordState()), link('word')); } else openWord(); });
    row.appendChild(go);
    var rec = mk('button', 'hbg-feat-rec', w.done ? 'See your board' : 'Your record'); rec.type = 'button';
    rec.addEventListener('click', function () { if (w.done) { use('games_open'); openWord(); } else openRecord(); });
    row.appendChild(rec);
    t.appendChild(row);
    return t;
  }
  function drawCards() {
    reportDone();
    cardsEl.textContent = '';
    cardsEl.appendChild(feature());
    var nb = badgeNudge(true); if (nb) cardsEl.appendChild(nb);
    if (wordState().done) { var r = mk('button', 'hbg-reclink', '\uD83D\uDCCA Your record and badges'); r.type = 'button'; r.addEventListener('click', openRecord); cardsEl.appendChild(r); }
  }
  drawCards();
  var pane = document.getElementById('qz-pane-games'), root = document.getElementById('quiz-root');
  if (pane) { sec.classList.add('hbg-tab'); pane.insertBefore(sec, pane.firstChild); }          // the Games tab (phones and the app)
  else if (root && root.parentNode) root.parentNode.insertBefore(sec, root.nextSibling); else quiz.appendChild(sec);   // the website: after the quiz
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/games.css'; document.head.appendChild(css);

  window.HBGames = { word: openWord, record: openRecord, redraw: drawCards };
  if (/^(localhost|127\.)/.test(location.hostname)) window.HBGames._test = { word: WORD.w };   // browser tests only
  // a shared link (?g=word, and the retired ?g=shuffle) opens The Hour Word straight away, once the Challenge screen is up
  if (/[?&]g=(word|shuffle)\b/.test(location.search)) setTimeout(function () { if (window.HBQuizTab) window.HBQuizTab('games'); openWord(); }, 900);
  // for Home: what is left to play today, and the record line
  window.HBGames.left = function () { return wordState().done ? [] : ['word']; };
  window.HBGames.info = function () { var R = wordRecord(), p = window.HBBadges && HBBadges.next('word'); return { streak: R.cur, best: R.best, played: R.played, pct: R.pct, next: p ? { name: p.name, have: p.have, goal: p.goal } : null }; };
  // a badge earned elsewhere (finishing the quiz can complete Double play) redraws the tile
  document.addEventListener('visibilitychange', function () { if (!document.hidden) drawCards(); });
  try { document.dispatchEvent(new CustomEvent('hb:games')); } catch (e) { /* old browser */ }
})();

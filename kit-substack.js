// The Substack drafts (2026-11-22): the week's recap and Voices long reads, and any daily edition, as posts ready to paste into
// Substack (no publishing API): Copy title / subtitle / post (formatted) / tags, and a cover image. Mounted by the post kit's
// Substack tab (share-kit.html#substack). Every link back to the site is tagged ?src=substack.
(function () {
  'use strict';
  var CSS = ".ssk { --card: var(--paper); --page: var(--bg); --faint: var(--soft); --accent: var(--brand); --ok: var(--up); }\n@font-face { font-family: \"Newsreader\"; src: url(\"/webfonts/newsreader-latin-wght-normal.woff2\") format(\"woff2\"); font-weight: 200 800; font-display: swap; }\n@font-face { font-family: \"Space Grotesk\"; src: url(\"/webfonts/space-grotesk-latin-wght-normal.woff2\") format(\"woff2\"); font-weight: 300 700; font-display: swap; }\n.ssk .sub { margin: 4px 0 0; color: var(--soft); font-size: 0.92rem; }\n.ssk .bar { display: flex; flex-wrap: wrap; gap: 10px 14px; align-items: center; margin: 18px 0; padding: 14px 16px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; }\n.ssk .bar label { font-size: 0.82rem; color: var(--soft); display: flex; gap: 8px; align-items: center; }\n.ssk .bar input { padding: 8px 10px; border-radius: 9px; border: 1px solid var(--line); background: var(--page); color: var(--ink); font: inherit; }\n.ssk .bar input[type=url] { width: 260px; max-width: 100%; }\n.ssk .steps { margin: 0 0 18px; padding: 14px 18px 14px 34px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; font-size: 0.9rem; color: var(--soft); }\n.ssk .steps li { margin: 3px 0; }\n.ssk .steps b { color: var(--ink); }\n.ssk section.post { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 18px; margin-bottom: 16px; }\n.ssk .kind { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--accent); }\n.ssk .ttl { margin: 4px 0 2px; font-size: 1.25rem; font-weight: 700; letter-spacing: -0.01em; }\n.ssk .stl { margin: 0 0 12px; color: var(--soft); font-size: 0.92rem; }\n.ssk .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }\n.ssk .actions button, .ssk .actions a { display: inline-flex; align-items: center; min-height: 38px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--line); background: var(--page); color: var(--ink); font: inherit; font-size: 0.86rem; font-weight: 600; cursor: pointer; text-decoration: none; }\n.ssk .actions .main { background: var(--accent); border-color: var(--accent); color: #fff; }\n.ssk .actions .done { border-color: var(--ok); color: var(--ok); }\n.ssk details summary { cursor: pointer; font-size: 0.86rem; color: var(--accent); }\n.ssk .preview { margin-top: 10px; padding: 18px 20px; border: 1px solid var(--line); border-radius: 12px; background: #fff; color: #1a1a1a; font: 17px/1.6 Georgia, \"Newsreader\", serif; max-height: 520px; overflow: auto; }\n.ssk .preview h2 { font-size: 1.3rem; margin: 1.2em 0 .4em; }\n.ssk .preview h3 { font-size: 1.08rem; margin: 1.1em 0 .3em; }\n.ssk .preview a { color: #5e43f3; }\n.ssk .preview hr { border: 0; border-top: 1px solid #ddd; margin: 1.4em 0; }\n.ssk .muted { color: var(--faint); font-size: 0.88rem; }\n.ssk .tags { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 0 0 12px; }\n.ssk .tags span.l { font-size: 0.78rem; color: var(--faint); margin-right: 2px; }\n.ssk .tags button { border: 1px solid var(--line); background: var(--page); color: var(--ink); border-radius: 999px; padding: 4px 11px; font: inherit; font-size: 0.8rem; cursor: pointer; }\n.ssk .tags button.done { border-color: var(--ok); color: var(--ok); }\n.ssk h2.group { margin: 28px 0 10px; font-size: 1.05rem; }\n.ssk canvas { display: none; }";
  var HTML = "<div class=\"ssk-in\">\n  <p class=\"sub\">This week\u2019s posts, ready to paste into Substack. Copy the title, the subtitle and the post, add the cover, publish.</p>\n  <div class=\"bar\">\n    <label>Week ending <input type=\"date\" id=\"ss-week\"></label>\n    <label>Daily edition <input type=\"date\" id=\"ss-day\"></label>\n    <label>Your Substack <input type=\"url\" id=\"ss-pub\" placeholder=\"https://yourname.substack.com\"></label>\n  </div>\n  <ol class=\"steps\">\n    <li>On Substack, start a <b>new post</b> (the button below opens the editor once your address is filled in).</li>\n    <li><b>Copy title</b> \u2192 paste in the title, <b>Copy subtitle</b> \u2192 paste in the subtitle.</li>\n    <li><b>Copy post</b> \u2192 click into the body and paste: headings, links and lists come along.</li>\n    <li><b>Cover image</b> \u2192 download it and add it in the post\u2019s settings as the social preview image.</li>\n    <li><b>Tags</b> \u2192 in the post\u2019s settings, add each tag (tap a tag here to copy it, paste, press Enter).</li>\n    <li>Publish, send to email, and share it to Notes. One post a day at most; Sunday\u2019s recap is the one to never miss.</li>\n  </ol>\n  <h2 class=\"group\">Weekly recap</h2>\n  <div id=\"ss-weekly\"><p class=\"muted\">Loading\u2026</p></div>\n  <h2 class=\"group\">Voices long reads</h2>\n  <div id=\"ss-voices\"><p class=\"muted\">Loading\u2026</p></div>\n  <h2 class=\"group\">Daily edition (optional)</h2>\n  <div id=\"ss-daily\"><p class=\"muted\">Pick a date above to make a post of that day\u2019s edition.</p></div>\n</div>\n<canvas id=\"ss-cv\" width=\"1456\" height=\"1048\"></canvas>";
  function mount(root) {
    if (root.dataset.mounted) return;
    root.dataset.mounted = '1';
    if (!document.getElementById('ssk-css')) { var st = document.createElement('style'); st.id = 'ssk-css'; st.textContent = CSS; document.head.appendChild(st); }
    root.classList.add('ssk');
    root.innerHTML = HTML;

  'use strict';
  var SITE = 'https://the-hour-brief.vercel.app';
  var APP = SITE + '/app?src=substack', WA = 'https://whatsapp.com/channel/0029Vb9RU0kCXC3F1pRY6q2L', TG = 'https://t.me/thehourbrief';
  var SPOTIFY = 'https://open.spotify.com/show/1FjOE5ABaOEzUTxwJeaoYr', APPLE = 'https://podcasts.apple.com/us/podcast/the-hour-brief/id6837406304';
  var LANE = { ai: 'AI & Tech', biz: 'Product & Business', mkt: 'Stock Market' };
  var CAT = { 'tech-ai': 'Tech & AI', product: 'Product', business: 'Business', finance: 'Finance', principles: 'Principles' };
  // Substack tags (post settings › Tags): a fixed core so every post is findable as The Hour Brief, plus the topics it covers.
  var LANE_TAGS = { ai: ['AI', 'Technology'], biz: ['Business', 'Startups'], mkt: ['Stock Market', 'Investing', 'India'] };
  var CAT_TAGS = { 'tech-ai': ['AI', 'Technology'], product: ['Product Management', 'Startups'], business: ['Business', 'Strategy'], finance: ['Finance', 'Investing'], principles: ['Mental Models', 'Leadership'] };
  function tagsFor(base, lanes) { var out = []; base.concat(lanes).forEach(function (t) { if (out.indexOf(t) < 0) out.push(t); }); return out.slice(0, 8); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var dt = function (d) { return new Date(d + 'T00:00:00Z'); };
  var nice = function (d, dow) { var x = dt(d); return (dow ? DOW[x.getUTCDay()] + ' ' : '') + x.getUTCDate() + ' ' + MON[x.getUTCMonth()]; };
  var ist = function (back) { return new Date(Date.now() + 5.5 * 3600e3 - (back || 0) * 864e5).toISOString().slice(0, 10); };
  var tag = function (url) { var h = url.indexOf('#'), base = h < 0 ? url : url.slice(0, h), hash = h < 0 ? '' : url.slice(h); return base + (base.indexOf('?') < 0 ? '?' : '&') + 'src=substack' + hash; };
  function el(tagName, cls, text) { var e = document.createElement(tagName); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // The closing block every post ends with: where to get the brief every day.
  function footer(extra) {
    return '<hr><p><strong>The Hour Brief</strong> is a free daily brief on AI, business and the Indian stock market: a 7-minute read or a 6-minute listen every morning, plus a 1-minute quiz.</p>' +
      (extra || '') +
      '<ul><li><a href="' + APP + '">Get the free app</a> (iPhone and Android): the brief at 8 am, read aloud, with the daily quiz and leagues</li>' +
      '<li>Listen on <a href="' + SPOTIFY + '">Spotify</a> or <a href="' + APPLE + '">Apple Podcasts</a></li>' +
      '<li>Follow on <a href="' + WA + '">WhatsApp</a> or <a href="' + TG + '">Telegram</a></li>' +
      '<li>Read today’s edition at <a href="' + SITE + '/?src=substack">the-hour-brief.vercel.app</a></li></ul>';
  }

  // ---- copy as formatted text (Substack keeps headings, links and lists), with a plain-text fallback ----
  function copyRich(html, btn) {
    var plain = html.replace(/<\/(p|h2|h3|li)>/g, '\n\n').replace(/<hr>/g, '\n———\n\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim();
    var ok = function () { flash(btn, 'Copied ✓'); };
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
      navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]).then(ok, function () { fallback(html, btn); });
    } else fallback(html, btn);
  }
  function fallback(html, btn) {          // select a rendered copy and use the browser's own copy, which keeps formatting
    var box = el('div'); box.innerHTML = html; box.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(box);
    var r = document.createRange(); r.selectNodeContents(box); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    try { document.execCommand('copy'); flash(btn, 'Copied ✓'); } catch (e) { flash(btn, 'Copy failed'); }
    sel.removeAllRanges(); box.remove();
  }
  function copyText(text, btn) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { flash(btn, 'Copied ✓'); }, function () {
      var t = el('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); flash(btn, 'Copied ✓'); } catch (e) {} t.remove();
    });
  }
  function flash(btn, text) { var was = btn.dataset.label || btn.textContent; btn.dataset.label = was; btn.textContent = text; btn.classList.add('done'); setTimeout(function () { btn.textContent = was; btn.classList.remove('done'); }, 1800); }

  // ---- cover image: 1456 x 1048, the brand's night violet, kicker in gold, the title in Newsreader ----
  var logo = new Image(); logo.src = '/brand/logo-256.png';
  function cover(kicker, title, file, btn) {
    var c = document.getElementById('ss-cv'), g = c.getContext('2d'), W = c.width, H = c.height;
    Promise.all([document.fonts.load('500 80px Newsreader'), document.fonts.load('700 30px "Space Grotesk"')]).catch(function () {}).then(function () {
      var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#2a1f78'); bg.addColorStop(0.65, '#14122b'); bg.addColorStop(1, '#0d0c1f');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      var glow = g.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, W * 0.6); glow.addColorStop(0, 'rgba(232,176,75,0.28)'); glow.addColorStop(1, 'rgba(232,176,75,0)');
      g.fillStyle = glow; g.fillRect(0, 0, W, H);
      if (logo.complete && logo.naturalWidth) g.drawImage(logo, 110, 110, 96, 96);
      g.fillStyle = '#fff'; g.font = '700 34px "Space Grotesk", system-ui'; g.fillText('THE HOUR BRIEF', 230, 172);
      g.fillStyle = '#e8b04b'; g.font = '700 32px "Space Grotesk", system-ui'; g.fillText(kicker.toUpperCase(), 110, 360);
      g.fillStyle = '#fff'; var size = title.length > 70 ? 76 : 92; g.font = '500 ' + size + 'px Newsreader, Georgia, serif';
      var words = title.split(/\s+/), lines = [], line = '';
      words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (g.measureText(t).width > W - 220 && line) { lines.push(line); line = w; } else line = t; });
      if (line) lines.push(line);
      lines.slice(0, 5).forEach(function (l, i) { g.fillText(l, 110, 470 + i * size * 1.18); });
      g.fillStyle = 'rgba(255,255,255,0.65)'; g.font = '500 30px system-ui'; g.fillText('the-hour-brief.vercel.app', 110, H - 110);
      c.toBlob(function (b) { var a = el('a'); a.href = URL.createObjectURL(b); a.download = file + '.png'; document.body.appendChild(a); a.click(); a.remove(); flash(btn, 'Downloaded ✓'); }, 'image/png');
    });
  }

  // ---- one post card ----
  function card(box, p) {
    var s = el('section', 'post');
    s.appendChild(el('div', 'kind', p.kind));
    s.appendChild(el('div', 'ttl', p.title));
    s.appendChild(el('p', 'stl', p.subtitle));
    var a = el('div', 'actions');
    var b1 = el('button', 'main', 'Copy post'); b1.type = 'button'; b1.onclick = function () { copyRich(p.html, b1); };
    var b2 = el('button', '', 'Copy title'); b2.type = 'button'; b2.onclick = function () { copyText(p.title, b2); };
    var b3 = el('button', '', 'Copy subtitle'); b3.type = 'button'; b3.onclick = function () { copyText(p.subtitle, b3); };
    var b4 = el('button', '', 'Cover image'); b4.type = 'button'; b4.onclick = function () { cover(p.cover[0], p.cover[1], p.file, b4); };
    [b2, b3, b1, b4].forEach(function (b) { a.appendChild(b); });
    var pub = (document.getElementById('ss-pub').value || '').trim().replace(/\/+$/, '');
    if (/^https:\/\/[\w.-]+$/.test(pub)) { var o = el('a', '', 'Open Substack editor ↗'); o.href = pub + '/publish/post?type=newsletter'; o.target = '_blank'; o.rel = 'noopener'; a.appendChild(o); }
    s.appendChild(a);
    if (p.tags && p.tags.length) {
      var tg = el('div', 'tags');
      tg.appendChild(el('span', 'l', 'Tags'));
      p.tags.forEach(function (t) { var b = el('button', '', t); b.type = 'button'; b.title = 'Copy this tag'; b.onclick = function () { copyText(t, b); }; tg.appendChild(b); });
      var all = el('button', '', 'Copy all tags'); all.type = 'button'; all.onclick = function () { copyText(p.tags.join(', '), all); }; tg.appendChild(all);
      s.appendChild(tg);
    }
    var d = el('details'); d.appendChild(el('summary', '', 'Preview the post'));
    var pv = el('div', 'preview'); pv.innerHTML = p.html; d.appendChild(pv);
    s.appendChild(d);
    box.appendChild(s);
  }

  // ---- the weekly recap ----
  function weekly(date) {
    var box = document.getElementById('ss-weekly');
    box.innerHTML = '<p class="muted">Loading…</p>';
    fetch('/social/' + date + '.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
      box.textContent = '';
      var w = s && s.weekly;
      if (!w || !w.items || !w.items.length) { box.appendChild(el('p', 'muted', 'No weekly recap for ' + nice(date, true) + '. It is written on Sundays.')); return; }
      var sameMonth = w.from && w.from.slice(0, 7) === date.slice(0, 7);
      var range = (w.from ? (sameMonth ? String(dt(w.from).getUTCDate()) : nice(w.from)) + '–' : '') + nice(date);
      var html = '<p>Every morning The Hour Brief covers AI, business and the Indian stock market in about seven minutes. Out of this week’s editions, these are the ' + w.items.length + ' stories worth remembering, and why each one matters.</p>';
      w.items.forEach(function (it, i) {
        var link = it.date && it.storyId ? SITE + '/archive/' + it.date + '.html?src=substack#' + it.storyId : '';
        html += '<h3>' + (i + 1) + '. ' + esc(it.headline) + '</h3>' +
          '<p><em>' + esc((LANE[it.lane] || '') + (it.date ? ' · ' + nice(it.date, true) : '')) + '</em></p>' +
          '<p>' + esc(it.why || '') + '</p>' + (link ? '<p><a href="' + link + '">Read the full story →</a></p>' : '');
      });
      html += footer('<p>The full recap is also <a href="' + SITE + '/week.html?d=' + date + '&src=substack">on the site</a>.</p>');
      card(box, { kind: 'Weekly recap · ' + range, title: (w.title || 'What actually mattered this week') + ' (' + range + ')', subtitle: w.intro || 'The five stories from this week that will still matter next month.', html: html, cover: ['This week · ' + range, w.title || 'What actually mattered this week'], file: 'hour-brief-week-' + date,
        tags: tagsFor(['The Hour Brief', 'Weekly Recap'], w.items.reduce(function (a, it) { return a.concat(LANE_TAGS[it.lane] || []); }, [])) });
    }).catch(function () { box.textContent = 'Could not load the recap.'; });
  }

  // ---- Voices long reads: the ones published in the 7 days up to the chosen Sunday ----
  // By default the NEWEST batch (Voices publish on Mondays, so "the week ending last Sunday" showed the previous week's
  // posts all week; owner, 2026-12-08). Picking a week in the date box shows that week's instead.
  function voices(date, picked) {
    var box = document.getElementById('ss-voices');
    box.innerHTML = '<p class="muted">Loading…</p>';
    fetch('/leaders-data.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      box.textContent = '';
      var list;
      if (picked) {
        var end = dt(date).getTime() + 864e5, start = end - 7 * 864e5;
        list = (d.briefs || []).filter(function (b) { var t = Date.parse(b.generatedAt || ''); return t >= start && t < end; });
      } else {
        var newest = (d.briefs || []).map(function (b) { return String(b.generatedAt || '').slice(0, 10); }).sort().pop() || '';
        list = (d.briefs || []).filter(function (b) { return String(b.generatedAt || '').slice(0, 10) === newest; });
        if (list.length) box.appendChild(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'This week’s Voices, published ' + new Date(newest + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + '.' }));
      }
      if (!list.length) list = (d.briefs || []).slice().sort(function (a, b) { return Date.parse(b.generatedAt) - Date.parse(a.generatedAt); }).slice(0, 6);
      list.forEach(function (b) {
        var paras = String(b.body || '').split(/\n\n+/).filter(function (p) { return p.trim(); });
        var cat = CAT[b.category] || b.category, essay = b.kind === 'essay';
        var sub = (b.highlight || paras.filter(function (p) { return !/^##\s/.test(p); })[0] || '').split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
        if (sub.length > 240) sub = sub.slice(0, 237).replace(/\s+\S*$/, '') + '…';
        var html = '<p><em>Voices · ' + esc(cat) + ' · ' + (essay ? 'an essay' : 'the weekly roundup') + ' from The Hour Brief</em></p>';
        paras.forEach(function (p) { html += /^##\s/.test(p) ? '<h2>' + esc(p.replace(/^##\s+/, '')) + '</h2>' : '<p>' + esc(p) + '</p>'; });
        var src = (b.sources || []).filter(function (x) { return x && (x.title || x.creator); });
        if (src.length) {
          html += '<h3>Sources</h3><ul>' + src.map(function (x) { var t = esc((x.creator ? x.creator + ': ' : '') + (x.title || '')); return '<li>' + (x.url ? '<a href="' + esc(x.url) + '">' + t + '</a>' : t) + '</li>'; }).join('') + '</ul>';
        }
        html += footer('<p>Voices reads what the best minds in tech, product, business and finance said this week and distils it into one long read per pillar. <a href="' + SITE + '/leaders.html?src=substack#a=' + encodeURIComponent(b.id) + '">Read it in the app or on the site</a>.</p>');
        card(box, { kind: 'Voices · ' + cat + (essay ? ' · essay' : ''), title: b.title, subtitle: sub, html: html, cover: ['Voices · ' + cat, b.title], file: 'hour-brief-voices-' + b.id,
          tags: tagsFor(['The Hour Brief', 'Voices', essay ? 'Essay' : 'Long Read'], CAT_TAGS[b.category] || []) });
      });
    }).catch(function () { box.textContent = 'Could not load Voices.'; });
  }

  // ---- a daily edition (optional), read from the archived page ----
  function daily(date) {
    var box = document.getElementById('ss-daily');
    if (!date) return;
    box.innerHTML = '<p class="muted">Loading…</p>';
    fetch('/archive/' + date + '.html', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
      box.textContent = '';
      if (!t) { box.appendChild(el('p', 'muted', 'No edition for ' + nice(date, true) + '.')); return; }
      var doc = new DOMParser().parseFromString(t, 'text/html');
      var ed = ((doc.querySelector('.edition') || {}).textContent || '').match(/Edition\s*(\d+)/);
      var txt = function (n, drop) { if (!n) return ''; var c = n.cloneNode(true); if (drop) c.querySelectorAll(drop).forEach(function (x) { x.remove(); }); return c.textContent.replace(/\s+/g, ' ').trim(); };
      var html = '';
      var pause = doc.querySelector('.pause-text');
      if (pause) html += '<blockquote><p>' + esc(txt(pause)) + '</p></blockquote>';
      var heads = [];
      doc.querySelectorAll('section.lane').forEach(function (lane) {
        if (lane.id === 'quiz') return;
        var items = lane.querySelectorAll('.item[data-story-id]');
        if (!items.length) return;
        html += '<h2>' + esc(txt(lane.querySelector('.lane-tag'))) + '</h2>';
        var tk = lane.querySelector('.lane-takeaway');
        if (tk) html += '<p><em>' + esc(txt(tk, '.takeaway-label')) + '</em></p>';
        items.forEach(function (it) {
          var h = txt(it.querySelector('h3')); heads.push(h);
          var body = Array.prototype.filter.call(it.querySelectorAll('p'), function (p) { return !p.classList.contains('takeaway'); })[0];
          var take = it.querySelector('.takeaway'), src = it.querySelector('.src a');
          html += '<h3>' + esc(h) + '</h3><p>' + esc(txt(body)) + '</p>' + (take ? '<p><strong>Takeaway:</strong> ' + esc(txt(take, '.takeaway-label')) + '</p>' : '') +
            '<p>' + (src ? 'Source: <a href="' + esc(src.getAttribute('href')) + '">' + esc(txt(src).replace(/\s*→$/, '')) + '</a> · ' : '') + '<a href="' + SITE + '/archive/' + date + '.html?src=substack#' + it.getAttribute('data-story-id') + '">On The Hour Brief</a></p>';
        });
      });
      html += footer('<p>Every summary links back to its original source. Nothing here is investment advice.</p>');
      var title = 'The Hour Brief · ' + nice(date, true) + (ed ? ' · Edition ' + ed[1] : '');
      card(box, { kind: 'Daily edition · ' + nice(date, true), title: title, subtitle: heads.slice(0, 3).join(' · '), html: html, cover: ['Edition ' + (ed ? ed[1] : '') + ' · ' + nice(date, true), heads[0] || 'Today’s brief'], file: 'hour-brief-' + date,
        tags: tagsFor(['The Hour Brief', 'Daily Brief', 'News'], ['AI', 'Business', 'Stock Market', 'India']) });
    }).catch(function () { box.textContent = 'Could not load that edition.'; });
  }

  // ---- controls ----
  var q = new URLSearchParams(location.search);
  var lastSunday = function () { for (var i = 0; i < 7; i++) { var d = ist(i); if (dt(d).getUTCDay() === 0) return d; } return ist(0); };
  var weekIn = document.getElementById('ss-week'), dayIn = document.getElementById('ss-day'), pubIn = document.getElementById('ss-pub');
  weekIn.value = /^\d{4}-\d{2}-\d{2}$/.test(q.get('d') || '') ? q.get('d') : lastSunday();
  try { pubIn.value = localStorage.getItem('hb-substack-url') || 'https://thehourbrief.substack.com'; } catch (e) { pubIn.value = 'https://thehourbrief.substack.com'; }
  var weekPicked = /^\d{4}-\d{2}-\d{2}$/.test(q.get('d') || '');
  function all() { weekly(weekIn.value); voices(weekIn.value, weekPicked); daily(dayIn.value); }
  weekIn.addEventListener('change', function () { weekPicked = true; weekly(weekIn.value); voices(weekIn.value, true); });
  dayIn.addEventListener('change', function () { daily(dayIn.value); });
  pubIn.addEventListener('change', function () { try { localStorage.setItem('hb-substack-url', pubIn.value.trim()); } catch (e) {} all(); });
  all();

  }
  window.HBSubstack = { mount: mount };
})();

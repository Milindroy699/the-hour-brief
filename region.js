// region.html: the reader's regional pack (regions/<date>/<us|uk|eu>.json, written by the morning routine; 2026-12-06).
(function () {
  var R = { us: ['🇺🇸', 'the US'], eu: ['🇪🇺', 'the UK & Europe'] };
  var q = new URLSearchParams(location.search);
  var mine = ''; try { mine = (JSON.parse(localStorage.getItem('hb-region-v1') || 'null') || {}).r || ''; } catch (e) { /* none */ }
  if (mine === 'uk') mine = 'eu';
  var r = R[q.get('r')] ? q.get('r') : q.get('r') === 'uk' ? 'eu' : R[mine] ? mine : 'us';
  var day = function (back) { return new Date(Date.now() + 5.5 * 3600000 - back * 86400000).toISOString().slice(0, 10); };
  var d = /^\d{4}-\d{2}-\d{2}$/.test(q.get('d') || '') ? q.get('d') : day(0);
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var safe = function (u) { return /^https?:\/\//.test(u || '') ? u : '#'; };
  var src = function (s) { return s && s.url ? '<p class="src"><a href="' + esc(safe(s.url)) + '" target="_blank" rel="noopener">' + esc(s.name || 'Source') + ' →</a></p>' : ''; };
  document.getElementById('pick').innerHTML = Object.keys(R).map(function (k) { return '<a href="?r=' + k + '"' + (k === r ? ' aria-current="page"' : '') + '>' + R[k][0] + ' ' + R[k][1] + '</a>'; }).join('');
  document.getElementById('kick').textContent = R[r][0] + '  For you in ' + R[r][1];
  var get = function (dd) { return fetch('/regions/' + dd + '/' + r + '.json', { cache: 'no-store' }).then(function (x) { return x.ok ? x.json() : null; }).catch(function () { return null; }); };
  get(d).then(function (p) { return p || get(day(1)); }).then(function (p) {
    var body = document.getElementById('body');
    if (!p) { body.innerHTML = '<p class="note">Today’s stories for ' + R[r][1] + ' aren’t out yet. They arrive with each morning’s edition.</p>'; return; }
    document.getElementById('title').textContent = 'For you in ' + R[r][1];
    var when = new Date(p.date + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    document.getElementById('lede').textContent = when + '. A couple of local stories, alongside the brief everyone gets.';
    var h = '';
    var m = p.market;
    if (m) {
      h += '<article class="card" id="market"><span class="lane">Markets</span><h2>' + esc(m.headline) + '</h2>';
      if (m.indices && m.indices.length) h += '<table>' + m.indices.map(function (ix) { return '<tr><td>' + esc(ix.name) + '</td><td>' + esc(ix.close) + '</td><td class="' + (/^[-−]/.test(String(ix.change)) ? 'dn' : 'up') + '">' + esc(ix.change) + '</td></tr>'; }).join('') + '</table>';
      if (m.summary) h += '<p>' + esc(m.summary) + '</p>';
      h += src(m.source) + '</article>';
    }
    (p.stories || []).forEach(function (s, k) {
      h += '<article class="card" id="s' + (k + 1) + '"><span class="lane">' + (s.lane === 'tech' ? 'AI & Tech' : 'Business') + '</span><h2>' + esc(s.title) + '</h2><p>' + esc(s.summary) + '</p>' +
        (s.takeaway ? '<p class="take">' + esc(s.takeaway) + '</p>' : '') + src(s.source) + '</article>';
    });
    body.innerHTML = h;
    if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(function () { t.scrollIntoView({ block: 'start' }); }, 60); }
  });
})();

/* Topic chips on Past editions (owner, 2026-12-26: "topic chips for voices and past editions makes sense … make sure the
 * user experience is not ruined or cluttered").
 * One quiet row of chips under the page title. "All editions" is the page as it always was. A chip swaps the edition
 * list for that topic's stories across every edition, newest first, each linking to the story in its edition.
 * Themes and regulators only (tools/seo/topics.mjs ARCHIVE_THEMES): no people, no companies, no typing, no suggestions.
 * Data: /archive/topics.json, built on every deploy. Nothing is sent anywhere; only an anonymous "a topic was tapped" count.
 * Loaded by mobile.js on the Past editions page only. If the data doesn't load, the page simply has no chips.
 */
(function () {
  'use strict';
  if (window.HBArchiveTopics) return;
  window.HBArchiveTopics = true;
  var head = document.querySelector('.archive-head');
  if (!head) return;
  var PAGE = 20;
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function nice(d) {
    try { return new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return d; }
  }

  fetch('/archive/topics.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
    if (!data || !data.themes || !data.themes.length) return;
    var row = mk('div', 'at-row');
    row.setAttribute('role', 'toolbar');
    row.setAttribute('aria-label', 'Browse past editions by topic');
    var list = mk('section', 'at-list');
    list.hidden = true;
    list.setAttribute('aria-live', 'polite');
    var cards = function () { return document.querySelectorAll('.page > .edition-card'); };
    var on = '';

    function chip(key, label) {
      var b = mk('button', 'at-chip', label);
      b.type = 'button';
      b.setAttribute('data-k', key);
      b.setAttribute('aria-pressed', String(key === on));
      b.addEventListener('click', function () { pick(key === on ? '' : key, b); });
      row.appendChild(b);
      return b;
    }
    chip('', 'All editions');
    data.themes.forEach(function (t) { chip(t.k, t.n); });

    function pick(key, btn) {
      on = key;
      [].forEach.call(row.querySelectorAll('.at-chip'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === key)); });
      var showAll = !key;
      [].forEach.call(cards(), function (c) { c.hidden = !showAll; });
      list.hidden = showAll;
      if (btn && btn.scrollIntoView) { try { btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) { /* fine */ } }
      if (showAll) { list.textContent = ''; return; }
      var t = data.themes.filter(function (x) { return x.k === key; })[0];
      if (!t) return;
      if (window.HBUse) window.HBUse('archive_topic');
      draw(t, PAGE);
    }

    function draw(t, n) {
      list.textContent = '';
      var shown = t.s.slice(0, n);
      list.appendChild(mk('p', 'at-count', t.total + (t.total === 1 ? ' story' : ' stories') + ' on ' + t.n + ', newest first'));
      var ul = mk('ul', 'at-stories');
      shown.forEach(function (s) {
        var li = mk('li', 'at-s');
        var a = mk('a');
        a.href = '/archive/' + s[0] + '.html#' + encodeURIComponent(s[1]);
        a.appendChild(mk('span', 'at-meta', nice(s[0]) + (s[3] ? ' · ' + s[3] : '')));
        a.appendChild(mk('span', 'at-h', s[2]));
        li.appendChild(a);
        ul.appendChild(li);
      });
      list.appendChild(ul);
      if (t.s.length > n) {
        var more = mk('button', 'at-more', 'Show more');
        more.type = 'button';
        more.addEventListener('click', function () { draw(t, n + PAGE); });
        list.appendChild(more);
      } else if (t.total > t.s.length) {
        list.appendChild(mk('p', 'at-count', 'These are the latest ' + t.s.length + '. Every day is under All editions.'));
      }
    }

    head.insertAdjacentElement('afterend', row);
    row.insertAdjacentElement('afterend', list);
  }).catch(function () { /* no chips */ });
})();

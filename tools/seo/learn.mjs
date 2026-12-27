// "Learn": The Hour Brief's long-form articles for search and AI answers (owner, 2026-11-29: an SEO and AEO content pipeline
// so people find The Hour Brief organically: trending explainers, evergreen product / tech / AI / finance guides, India
// finance news explained, Voices deep-dives). The "SEO writer" routine writes one article a day as JSON in learn/src/
// (format: learn/README.md) and runs this script, which renders:
//   learn/<slug>.html   the article: its own title, description, canonical, Open Graph, Article + FAQPage + BreadcrumbList
//                       JSON-LD, a short answer first (what AI assistants quote), the sections, an FAQ, sources, links into
//                       the day's brief, Voices and the app
//   learn/index.html    the hub, newest first, by topic
//   learn/index.json    the list tools/seo/build.mjs adds to sitemap.xml and llms.txt
// Both the JSON and the HTML are committed (Vercel only serves files that exist in git, see build.mjs).
//   node tools/seo/learn.mjs            render everything in learn/src/
//   node tools/seo/learn.mjs --check    validate the sources only (exit 1 on a problem)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SRC = path.join(ROOT, 'learn/src'), OUT = path.join(ROOT, 'learn');
const CANON = 'https://www.thehourbrief.com';   // search-facing address (api/_edition.js SITE_URL)
const APP = { ios: 'https://apps.apple.com/app/id6817195056', android: 'https://play.google.com/store/apps/details?id=app.thehourbrief' };
export const TOPICS = {
  explainer: 'News explained', interview: 'Interview & exam prep', markets: 'Markets & money', finance: 'Personal finance', ai: 'AI & technology',
  product: 'Product & business', voices: 'Big ideas', weekly: 'The week in review',
};
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// light inline markup in paragraphs: **bold** and [text](url) only
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\)/g, (m, t, u) => `<a href="${u}"${u.startsWith('/') || u.startsWith(CANON) ? '' : ' target="_blank" rel="noopener"'}>${t}</a>`);
const words = (a) => [a.answer, ...(a.sections || []).flatMap((s) => [s.h, ...(s.paras || []), ...(s.list || [])]), ...(a.faq || []).flatMap((f) => [f.q, f.a])].join(' ').split(/\s+/).filter(Boolean).length;
const fmt = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function check(a, file = '') {
  const bad = [];
  const need = (k, ok, why) => { if (!ok) bad.push(`${file}: ${k} ${why}`); };
  need('slug', /^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug || ''), 'must be lowercase-words-with-hyphens');
  need('slug', !file || path.basename(file, '.json') === a.slug, 'must match the file name');
  need('type', TOPICS[a.type], `must be one of ${Object.keys(TOPICS).join(', ')}`);
  need('title', a.title && a.title.length >= 20 && a.title.length <= 70, 'must be 20-70 characters');
  need('description', a.description && a.description.length >= 70 && a.description.length <= 160, 'must be 70-160 characters');
  need('audience', !a.audience || CTAS[a.audience], `must be one of ${Object.keys(CTAS).join(', ')}`);
  need('keyword', a.keyword && a.keyword.length <= 80, 'is required');
  need('date', /^\d{4}-\d{2}-\d{2}$/.test(a.date || ''), 'must be YYYY-MM-DD');
  need('answer', a.answer && a.answer.length >= 120 && a.answer.length <= 600, 'must be 120-600 characters (the direct answer)');
  need('sections', Array.isArray(a.sections) && a.sections.length >= 3, 'needs at least 3');
  need('faq', Array.isArray(a.faq) && a.faq.length >= 3 && a.faq.length <= 8, 'needs 3-8 questions');
  need('sources', Array.isArray(a.sources) && a.sources.length >= 2 && a.sources.every((s) => /^https?:\/\//.test(s.url || '')), 'needs 2+ sources with http(s) urls');
  need('length', words(a) >= 700, `is ${words(a)} words; write at least 700`);
  if ((a.date || '') >= '2026-12-14') {                       // written to be quoted by AI assistants (learn/README.md)
    need('sections', (a.sections || []).filter((s) => /\?\s*$/.test(s.h || '')).length >= 2, 'need at least 2 headings phrased as questions');
    need('answer', /\d/.test(a.answer || ''), 'must contain at least one figure or date');
  }
  return bad;
}

function page(a, all, hubs = []) {
  const hb = hubOf(a, hubs);
  const url = `${CANON}/learn/${a.slug}.html`, updated = a.updated || a.date, mins = Math.max(3, Math.round(words(a) / 220));
  const related = all.filter((x) => x.slug !== a.slug && x.type === a.type).slice(0, 3)
    .concat(all.filter((x) => x.slug !== a.slug && x.type !== a.type).slice(0, 3)).slice(0, 4);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: a.date, dateModified: updated,
      mainEntityOfPage: url, image: `${CANON}/og-image.png`, keywords: [a.keyword, ...(a.tags || [])].join(', '), audience: a.audience ? { '@type': 'Audience', audienceType: { mba: 'MBA aspirants', gmat: 'GMAT and GRE applicants', jobs: 'job seekers and students', pro: 'working professionals', investor: 'retail investors' }[a.audience] } : undefined, articleSection: TOPICS[a.type],
      author: { '@type': 'Organization', name: 'The Hour Brief', url: CANON }, publisher: { '@type': 'Organization', name: 'The Hour Brief', logo: { '@type': 'ImageObject', url: `${CANON}/brand/logo-256.png` } },
      citation: (a.sources || []).map((s) => s.url), publishingPrinciples: `${CANON}/about.html`, speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.ln-answer'] } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: (a.faq || []).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'The Hour Brief', item: `${CANON}/` },
      { '@type': 'ListItem', position: 2, name: 'Learn', item: `${CANON}/learn/` },
      ...(hb ? [{ '@type': 'ListItem', position: 3, name: hb.title, item: `${CANON}/learn/${hb.slug}.html` }] : []),
      { '@type': 'ListItem', position: hb ? 4 : 3, name: a.title, item: url }] },
  ];
  const body = (a.sections || []).map((s) => `<h2>${esc(s.h)}</h2>\n${(s.paras || []).map((p) => `<p>${inline(p)}</p>`).join('\n')}${s.list && s.list.length ? `\n<ul>${s.list.map((li) => `<li>${inline(li)}</li>`).join('')}</ul>` : ''}`).join('\n');
  const brief = (a.brief || []).map((b) => `<li><a href="${esc(b.url)}">${esc(b.title)}</a></li>`).join('');
  return shell({
    title: a.title.length + 17 <= 65 ? `${a.title} | The Hour Brief` : a.title, description: a.description, url, ld, type: 'article',
    main: `<nav class="ln-crumbs"><a href="/?landing=1">The Hour Brief</a> › <a href="/learn/">Learn</a> › ${hb ? `<a href="/learn/${hb.slug}.html">${esc(hb.title)}</a>` : `<a href="/learn/#${a.type}">${esc(TOPICS[a.type])}</a>`}</nav>
<article>
<p class="ln-kick"><a href="/learn/#${a.type}">${esc(TOPICS[a.type])}</a></p>
<h1>${esc(a.title)}</h1>
<p class="ln-meta">${fmt(a.date)}${updated !== a.date ? ` · updated ${fmt(updated)}` : ''} · ${mins} min read</p>
<div class="ln-answer"><b>The short answer</b><p>${inline(a.answer)}</p></div>
${a.why ? `<p class="ln-why"><b>Why it matters to you:</b> ${inline(a.why)}</p>` : ''}
${body}
${brief ? `<aside class="ln-box"><b>In The Hour Brief</b><ul>${brief}</ul></aside>` : ''}
<h2>Frequently asked questions</h2>
<div class="ln-faq">${(a.faq || []).map((f) => `<details><summary>${esc(f.q)}</summary><p>${inline(f.a)}</p></details>`).join('\n')}</div>
<h2>Sources</h2>
<ol class="ln-src">${(a.sources || []).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>${s.publisher ? ` · ${esc(s.publisher)}` : ''}</li>`).join('')}</ol>
<p class="ln-note">Written by The Hour Brief's AI editor from the sources above and checked against them; not investment advice. <a href="/about.html">How this is made</a>. Spotted an error? <a href="/contact.html">Tell us</a>.</p>
</article>
${hb ? `<aside class="ln-box"><b>Part of the guide: <a href="/learn/${hb.slug}.html">${esc(hb.title)}</a></b><ul>${(hb.articles || []).filter((x) => x !== a.slug).map((x) => all.find((y) => y.slug === x)).filter(Boolean).slice(0, 5).map((y) => `<li><a href="/learn/${y.slug}.html">${esc(y.title)}</a></li>`).join('')}</ul></aside>` : ''}
${cta(a.audience)}
${related.length ? `<section class="ln-more"><h2>Keep learning</h2><div class="grid">${related.map((r) => card(r)).join('')}</div></section>` : ''}`,
  });
}

// The call to action, written for the article's reader (owner, 2026-11-29: MBA and exam aspirants, interview prep, working
// professionals; "content promoting the hour brief would be a strong segue")
const CTAS = {
  mba: ['Walk into your GD and interview with today’s news in your head', 'MBA panels ask about what happened this week. The Hour Brief gives you the business, economy and tech stories that matter, each with the takeaway to quote, in ten minutes every morning by 7 AM. Then five quiz questions to make it stick.'],
  gmat: ['Sound like you read the FT, in ten minutes a day', 'Admissions interviews expect a view on global business and tech. The Hour Brief gives you the stories and the implication of each, every morning by 7 AM, plus a quick quiz.'],
  jobs: ['Bring real, current examples to your interviews', 'Interviewers love candidates who know what’s happening. The Hour Brief: the AI, product, business and market stories that mattered, every morning by 7 AM, with a 5-question quiz to keep you sharp.'],
  pro: ['Build product sense, ten minutes at a time', 'The Hour Brief: the news that mattered with the “so what” spelled out, plus the best long-form thinking from top voices, every morning by 7 AM. Read it or listen on the way to work.'],
  investor: ['Know why the market moved, before your coffee', 'The Hour Brief: what moved Sensex and Nifty and why, plus the AI and business stories behind it, in plain words every morning by 7 AM. Not advice, just clarity.'],
};
export function cta(audience) {
  const c = CTAS[audience] || ['Get smarter in ten minutes a day', 'The Hour Brief: the AI, business and Indian market news that actually mattered, every morning by 7 AM. Read it, listen to it, then take the 5-question quiz.'];
  return `<section class="ln-cta"><b>${esc(c[0])}</b><p>${esc(c[1])}</p>
<div class="ln-cta-row"><a class="ln-btn" href="/">Read today’s brief</a><a class="ln-btn ln-alt" href="${APP.ios}" target="_blank" rel="noopener">iPhone app</a><a class="ln-btn ln-alt" href="${APP.android}" target="_blank" rel="noopener">Android app</a></div></section>`;
}

const TCOL = { explainer: '#7c5cff', interview: '#e0902a', markets: '#12a38a', finance: '#26a65b', ai: '#a14bd8', product: '#3d7bfd', voices: '#d9577b', weekly: '#b9822e' };
const card = (a, lead) => `<a class="hcard${lead ? ' lead' : ''}" data-cat="${a.type}" data-d="${a.date}" href="/learn/${a.slug}.html" style="--c:${TCOL[a.type] || '#7c5cff'}"><span class="tag">${esc(TOPICS[a.type] || 'Learn')}</span><h3>${esc(a.title)}</h3>${a.description ? `<p>${esc(a.description)}</p>` : ''}<small>${fmt(a.date)}</small></a>`;
function hub(all, hubs = []) {
  const url = `${CANON}/learn/`;
  const used = Object.keys(TOPICS).filter((k) => all.some((a) => a.type === k));
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Learn · The Hour Brief', url, hasPart: all.slice(0, 50).map((a) => ({ '@type': 'Article', headline: a.title, url: `${CANON}/learn/${a.slug}.html`, datePublished: a.date })) }];
  return shell({
    title: 'Learn: news explained, AI, business and money guides',
    description: 'Clear explainers on the news that matters in India and the world, plus guides to AI, product management, business and personal finance. From The Hour Brief.',
    url, ld, type: 'website', section: 'learn', chips: true, search: true,
    main: `<nav class="ln-crumbs"><a href="/?landing=1">The Hour Brief</a> › <span>Learn</span></nav>
<p class="ln-kick">Learn</p>
<h1>The news, explained.</h1>
<p class="ln-lede">AI and technology, product and business, markets and your money. A new explainer every day, each with a short answer first.</p>
<section class="wk" id="wk" hidden><div class="wk-head"><h2 id="wk-h">New this week</h2><div class="wk-nav"><button type="button" class="wk-b" data-dir="-1" aria-label="Previous">‹</button><button type="button" class="wk-b" data-dir="1" aria-label="Next">›</button></div></div><div class="wk-rail" id="wk-rail"></div></section>
${hubs.length ? `<section class="ln-guides"><h2>Guides</h2><ul>${hubs.map((h) => `<li><a href="/learn/${h.slug}.html"><b>${esc(h.title)}</b></a> · ${all.filter((a) => hubOf(a, hubs) === h).length} articles</li>`).join('')}</ul></section>` : ''}
<div class="find"><input id="q" type="search" placeholder="Search ${all.length} explainers…" aria-label="Search Learn"></div>
<div class="chips" role="toolbar" aria-label="Filter by topic"><button class="chip" data-f="all" aria-pressed="true">All<i>${all.length}</i></button><button class="chip" data-f="week" aria-pressed="false" hidden>✦ This week<i></i></button>${used.map((k) => `<button class="chip" data-f="${k}" aria-pressed="false">${esc(TOPICS[k])}<i>${all.filter((a) => a.type === k).length}</i></button>`).join('')}</div>
${all.length ? `<h2 class="sr">All explainers</h2><div class="grid hub">${all.map((a, n) => card(a, n === 0)).join('')}</div><p class="empty">Nothing matches that yet. Try another word or topic.</p>` : '<p>The first articles are on their way.</p>'}
${cta()}`,
  });
}

// The articles' analytics script. String.raw: in a plain template string every backslash in its regexes was dropped,
// so /\/learn\/.../ became // (a comment) and the script never ran — Learn showed zero views from launch to 2026-12-12.
const TRACK = String.raw`/* Learn analytics (api/track.js learn:<date>): a view (with where the reader came from), reading to the end, and taps on
   the app and brief links. No cookie, no ID. */
(function () {
  var v = (location.pathname.match(/\/voices\/([a-z0-9-]+)\.html/) || [])[1];   // Voices pages share this script (2026-12-12): counted as voices-<id>
  var slug = v ? 'voices-' + v : /\/voices\/?$/.test(location.pathname) ? 'voices-hub' : (location.pathname.match(/\/learn\/([a-z0-9-]+)\.html/) || [])[1] || (/\/learn\/?$/.test(location.pathname) ? 'hub' : '');
  if (!slug) return;
  function ref() {
    var q = (location.search.match(/[?&]utm_source=([^&]+)/) || [])[1], r = (q || document.referrer || '').toLowerCase();
    if (!r) return 'direct';
    if (/google\./.test(r)) return 'google'; if (/bing\./.test(r)) return 'bing'; if (/chatgpt|openai/.test(r)) return 'chatgpt';
    if (/perplexity/.test(r)) return 'perplexity'; if (/gemini/.test(r)) return 'gemini'; if (/copilot/.test(r)) return 'copilot';
    if (/duckduckgo/.test(r)) return 'duckduckgo'; if (/the-hour-brief|thehourbrief\.com/.test(r)) return 'site';
    if (/t\.co|twitter|x\.com|^x$|linkedin|facebook|instagram|reddit|whatsapp|telegram|t\.me|youtube|substack|threads/.test(r)) return 'social';
    return 'other';
  }
  function send(ev) {
    var body = JSON.stringify({ learn: { slug: slug, ev: ev, ref: ev === 'view' ? ref() : undefined } });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }))) return; } catch (e) {}
    try { fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }); } catch (e) {}
  }
  send('view');
  var read = false;
  window.addEventListener('scroll', function () {
    if (read) return;
    var faq = document.querySelector('.ln-faq') || document.querySelector('.ln-cta');
    if (faq && faq.getBoundingClientRect().top < window.innerHeight) { read = true; send('read'); }
  }, { passive: true });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/apps\.apple\.com|play\.google\.com|\/app\.html/.test(h)) send('store');
    else if (a.closest('.ln-cta')) send('cta');
    else if (/^\/(archive|leaders|$)|^\/$/.test(h) || a.closest('.ln-box')) send('brief');
  });
})();`;

// The page shell for Learn and Voices (2026-12-13 redesign: the landing page's night theme, one top menu across the site's
// reading sections, category chips that filter instantly, a search box on hubs, card grids, a reading-progress bar).
//   section: 'learn' | 'voices' (highlights the menu)   chips: [[key, label]] category filters (hub pages)
export function shell({ title, description, url, ld, type, main, section = 'learn', chips = null, search = false, noindex = false, image = '' }) {
  const nav = [['/index.html?src=' + section + '-nav', 'Today’s brief', ''], ['/voices/', 'Voices', 'voices'], ['/learn/', 'Learn', 'learn'], ['/topics/', 'Topics', 'topics'], ['/ai/', 'AI tracker', 'ai'], ['/?landing=1', 'About the app', '']];
  return `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#0b0a1a">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="The Hour Brief"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image ? esc(image) : CANON + '/og-image.png?v=5'}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="@Thehourbrief">
<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'}">
<link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="The Hour Brief" href="/feed.xml">
<link rel="preload" href="/fonts/newsreader-latin-500-normal.woff" as="font" type="font/woff" crossorigin>
${ld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
<style>
@font-face { font-family: "Newsreader"; src: url("/fonts/newsreader-latin-500-normal.woff") format("woff"); font-weight: 500 700; font-display: swap; }
@font-face { font-family: "Newsreader"; src: url("/fonts/newsreader-latin-400-normal.woff") format("woff"); font-weight: 400; font-display: swap; }
@font-face { font-family: "Inter"; src: url("/fonts/inter-latin-400-normal.woff") format("woff"); font-weight: 400; font-display: swap; }
@font-face { font-family: "Inter"; src: url("/fonts/inter-latin-700-normal.woff") format("woff"); font-weight: 600 700; font-display: swap; }
@font-face { font-family: "Space Grotesk"; src: url("/fonts/space-grotesk-latin-700-normal.woff") format("woff"); font-weight: 700; font-display: swap; }
:root { --bg: #07061a; --ink: #f2efff; --soft: #c3bde6; --faint: #a49dcc; --line: rgba(190,175,255,0.16); --glass: rgba(255,255,255,0.045); --brand: #b4a2ff; --violet: #7c5cff; --gold: #f2b84b;
  --serif: "Newsreader", Georgia, serif; --sans: "Inter", -apple-system, system-ui, sans-serif; --label: "Space Grotesk", "Inter", system-ui, sans-serif; }
@view-transition { navigation: auto; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
body { margin: 0; color: var(--ink); font: 400 17px/1.75 var(--sans); -webkit-font-smoothing: antialiased; overflow-x: hidden;
  background: radial-gradient(900px 520px at 85% -10%, rgba(124,92,255,0.32), transparent 60%), radial-gradient(700px 420px at -10% 30%, rgba(161,75,216,0.18), transparent 60%), var(--bg); background-attachment: fixed; }
a { color: var(--brand); }
.top { position: sticky; top: 0; z-index: 20; background: rgba(9,8,28,0.78); backdrop-filter: blur(16px) saturate(140%); -webkit-backdrop-filter: blur(16px) saturate(140%); border-bottom: 1px solid var(--line); }
.top .in { max-width: 1120px; margin: 0 auto; display: flex; align-items: center; gap: 18px; padding: 12px 16px; padding-top: max(12px, env(safe-area-inset-top)); }
.brand { display: flex; align-items: center; gap: 9px; color: var(--ink); text-decoration: none; font: 700 0.95rem/1 var(--label); letter-spacing: 0.02em; white-space: nowrap; }
.brand img { width: 30px; height: 30px; border-radius: 9px; box-shadow: 0 4px 16px rgba(124,92,255,0.45); }
.brand b { color: var(--brand); }
.menu { display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; }
.menu::-webkit-scrollbar { display: none; }
.menu a { color: var(--soft); text-decoration: none; font-size: 0.9rem; padding: 7px 12px; border-radius: 999px; white-space: nowrap; }
.menu a:hover { color: #fff; background: var(--glass); }
.menu a.on { color: #fff; background: rgba(124,92,255,0.28); }
.getapp { margin-left: auto; color: #fff; text-decoration: none; font: 600 0.86rem/1 var(--sans); padding: 10px 16px; border-radius: 999px; background: linear-gradient(135deg,#8b6bff,#5b3ee6); box-shadow: 0 8px 24px rgba(124,92,255,0.45); white-space: nowrap; }
.prog { position: fixed; top: 0; left: 0; height: 3px; width: 100%; z-index: 30; transform-origin: left; transform: scaleX(0); background: linear-gradient(90deg, var(--violet), var(--gold)); }
main { max-width: 760px; margin: 0 auto; padding: 22px 16px 60px; }
main.wide { max-width: 1120px; }
.ln-crumbs { font-size: 13px; color: var(--faint); }
.ln-crumbs a { color: var(--soft); text-decoration: none; }
.ln-kick { margin: 20px 0 4px; font: 700 0.72rem/1.3 var(--label); letter-spacing: 0.14em; text-transform: uppercase; color: var(--brand); }
.ln-kick a { color: inherit; text-decoration: none; }
h1 { font-family: var(--serif); font-weight: 500; font-size: clamp(2rem, 5.5vw, 3.1rem); line-height: 1.08; letter-spacing: -0.015em; margin: 6px 0 12px; text-wrap: balance; }
h2 { font-family: var(--serif); font-weight: 500; font-size: 1.6rem; line-height: 1.25; margin: 40px 0 10px; }
.ln-meta, .ln-lede { color: var(--soft); font-size: 15px; }
.ln-path { padding-left: 22px; } .ln-path li { margin: 0 0 14px; } .ln-path span { color: var(--soft); font-size: 14px; }
.ln-guides { margin: 18px 0; } .ln-guides ul { list-style: none; padding: 0; display: grid; gap: 8px; } .ln-guides li { padding: 10px 12px; border: 1px solid var(--line, rgba(127,127,127,.25)); border-radius: 10px; }
.ln-lede { font-size: 1.08rem; max-width: 62ch; }
article p, article li { color: #e6e1fb; }
.ai-hero { min-height: 260px; display: flex; flex-direction: column; justify-content: flex-end; padding: 22px; border-radius: 22px; background: #1a1636 center / cover no-repeat; margin: 14px 0 8px; }
.ai-hero h1 { margin: 6px 0 0; color: #fff; }
.ai-hero .lane { color: #f3d48a; }
.ln-answer { margin: 22px 0; padding: 18px 20px; border-radius: 18px; background: linear-gradient(135deg, rgba(124,92,255,0.22), rgba(124,92,255,0.06)); border: 1px solid rgba(180,162,255,0.3); }
.ln-answer b { font: 700 0.72rem/1 var(--label); letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold); }
.ln-answer p { margin: 8px 0 0; font-size: 1.05rem; }
.ln-why { padding-left: 14px; border-left: 3px solid var(--gold); }
.ln-box, .ln-cta { margin: 32px 0; padding: 20px 22px; border-radius: 20px; background: var(--glass); border: 1px solid var(--line); }
.ln-cta { background: radial-gradient(500px 200px at 100% 0%, rgba(124,92,255,0.35), transparent 70%), rgba(255,255,255,0.04); }
.ln-faq details { padding: 14px 0; border-bottom: 1px solid var(--line); }
.ln-faq summary { cursor: pointer; font-weight: 600; }
.ln-faq p { margin: 8px 0 0; color: var(--soft); }
.ln-src, .ln-note { font-size: 14px; color: var(--soft); }
.ln-cta b { font-family: var(--serif); font-size: 1.35rem; font-weight: 500; }
.ln-cta p { margin: 6px 0 14px; color: var(--soft); font-size: 15px; }
.ln-cta-row { display: flex; flex-wrap: wrap; gap: 10px; }
.ln-btn { display: inline-flex; align-items: center; min-height: 46px; padding: 0 20px; border-radius: 999px; background: linear-gradient(135deg,#8b6bff,#5b3ee6); color: #fff; text-decoration: none; font-weight: 600; font-size: 15px; }
.ln-alt { background: var(--glass); color: var(--ink); border: 1px solid var(--line); }
main ul { padding-left: 20px; }
/* hub: search, category chips, card grid */
.find { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin: 22px 0 6px; }
.find input { flex: 1 1 240px; min-height: 46px; border-radius: 14px; border: 1px solid var(--line); background: rgba(255,255,255,0.05); color: var(--ink); font: inherit; font-size: 15px; padding: 0 16px; }
.find input::placeholder { color: var(--faint); }
.chips { display: flex; gap: 8px; overflow-x: auto; padding: 10px 0 4px; scrollbar-width: none; }
.chips::-webkit-scrollbar { display: none; }
.chip { flex: none; border: 1px solid var(--line); background: var(--glass); color: var(--soft); font: 600 0.85rem/1 var(--sans); padding: 10px 14px; border-radius: 999px; cursor: pointer; white-space: nowrap; }
.chip[aria-pressed="true"] { color: #fff; background: linear-gradient(135deg,#7c5cff,#5b3ee6); border-color: transparent; }
.chip i { font-style: normal; opacity: 0.7; margin-left: 6px; font-weight: 400; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; margin-top: 18px; }
.hcard { position: relative; display: flex; flex-direction: column; min-height: 210px; padding: 20px; border-radius: 22px; overflow: hidden; text-decoration: none; color: var(--ink); border: 1px solid var(--line); background: linear-gradient(160deg, color-mix(in srgb, var(--c, #7c5cff) 26%, transparent), rgba(255,255,255,0.02) 60%); transition: transform .3s, border-color .3s; isolation: isolate; }
.hcard:hover { transform: translateY(-4px); border-color: rgba(190,175,255,0.4); }
.hcard[hidden] { display: none; }
.wk { margin: 26px 0 6px; }
.wk-head { display: flex; align-items: end; justify-content: space-between; gap: 12px; }
.wk-head h2 { margin: 0; font-size: 1.5rem; }
.wk-nav { display: flex; gap: 8px; }
.wk-b { width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--line); background: var(--glass); color: var(--ink); font-size: 1.3rem; line-height: 1; cursor: pointer; }
.wk-b:hover { background: rgba(124,92,255,0.25); }
.wk-rail { display: flex; gap: 14px; overflow-x: auto; scroll-snap-type: x mandatory; padding: 14px 2px 10px; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.wk-rail::-webkit-scrollbar { display: none; }
.wk-rail .hcard { flex: 0 0 min(300px, 82vw); min-height: 240px; scroll-snap-align: start; }
.wk-rail .hcard .new { position: absolute; top: 18px; right: 18px; font: 700 0.62rem/1 var(--label); letter-spacing: 0.12em; padding: 5px 8px; border-radius: 999px; background: var(--gold); color: #1a1230; }
.chip[hidden] { display: none; }
@media (pointer: coarse) { .wk-nav { display: none; } }
.meta { color: var(--soft); font-size: 15px; }
nav.meta a { color: var(--soft); text-decoration: none; }
h2.day { font: 700 0.72rem/1.3 var(--label); letter-spacing: 0.14em; text-transform: uppercase; color: var(--brand); margin: 34px 0 0; }
.td-answer { margin: 22px 0; padding: 18px 20px; border-radius: 18px; background: linear-gradient(135deg, rgba(124,92,255,0.22), rgba(124,92,255,0.06)); border: 1px solid rgba(180,162,255,0.3); }
.td-answer b { font: 700 0.72rem/1 var(--label); letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold); } .td-answer p { margin: 8px 0 0; }
ol, ul.s { padding: 0; list-style: none; }
li.s { margin: 12px 0; padding: 18px 20px; border-radius: 18px; border: 1px solid var(--line); background: var(--glass); }
li.s h3 { font: 500 1.25rem/1.3 var(--serif); margin: 6px 0 6px; } li.s h3 a { color: var(--ink); text-decoration: none; } li.s h3 a:hover { color: #fff; text-decoration: underline; }
li.s .lane { font: 700 0.68rem/1 var(--label); letter-spacing: 0.12em; text-transform: uppercase; color: var(--brand); }
li.s p { margin: 6px 0; color: var(--soft); font-size: 15px; } li.s .take { color: #e6e1fb; } li.s .src { font-size: 13px; }
.more a { display: inline-block; padding: 8px 14px; margin: 4px 6px 0 0; border: 1px solid var(--line); border-radius: 999px; text-decoration: none; background: var(--glass); color: var(--ink); font-size: 14px; }
.more a:hover { background: rgba(124,92,255,0.25); }
.gd li { margin: 10px 0; color: #e6e1fb; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; margin: 0; }
.hcard.img::before { content: ""; position: absolute; inset: 0; z-index: -2; background: var(--bg-img) center/cover; opacity: 0.55; transition: transform .8s; }
.hcard.img:hover::before { transform: scale(1.06); }
.hcard.img::after { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(7,6,26,0.15), rgba(7,6,26,0.92) 70%); }
.hcard .tag { align-self: flex-start; font: 700 0.66rem/1 var(--label); letter-spacing: 0.12em; text-transform: uppercase; padding: 6px 9px; border-radius: 8px; background: color-mix(in srgb, var(--c, #7c5cff) 80%, #000); color: #fff; }
.hcard h3 { font: 500 1.28rem/1.25 var(--serif); margin: auto 0 8px; padding-top: 22px; }
.hcard p { margin: 0 0 10px; color: var(--soft); font-size: 0.92rem; line-height: 1.5; }
.hcard small { color: var(--faint); font-size: 0.8rem; }
.hcard.lead { grid-column: 1 / -1; min-height: 280px; }
.hcard.lead h3 { font-size: clamp(1.6rem, 3.4vw, 2.3rem); max-width: 26ch; }
.empty { color: var(--faint); padding: 30px 0; display: none; }
.ln-more .grid { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
.ln-more .hcard { min-height: 160px; }
footer { border-top: 1px solid var(--line); margin-top: 30px; padding: 30px 16px calc(30px + env(safe-area-inset-bottom)); text-align: center; color: var(--faint); font-size: 14px; }
footer a { color: var(--soft); margin: 0 8px; text-decoration: none; }
@media (max-width: 640px) { .top .in { gap: 10px; flex-wrap: wrap; } .menu { order: 3; width: 100%; } .getapp { padding: 9px 13px; } }
@media (prefers-reduced-motion: reduce) { *, *::before { transition: none !important; } }
</style>
</head>
<body>
<div class="prog" id="prog" aria-hidden="true"></div>
<header class="top"><div class="in">
<a class="brand" href="/?landing=1"><img src="/brand/logo-128.png?v=hourglass" alt="" width="30" height="30">THE HOUR <b>BRIEF</b></a>
<nav class="menu" aria-label="Sections">${nav.map(([h, t, k]) => `<a href="${h}"${k === section ? ' class="on" aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
<a class="getapp" href="/app?src=${section}-top">Get the app</a>
</div></header>
<main${chips || search ? ' class="wide"' : ''}>
${main}
</main>
<footer><a href="/?landing=1">About the app</a><a href="/index.html?src=${section}-footer">Today’s brief</a><a href="/voices/">Voices</a><a href="/learn/">Learn</a><a href="/topics/">Topics</a><a href="/archive/">Past editions</a></footer>
<script>
${TRACK}
</script>
<script>
(function () {
  var prog = document.getElementById('prog'), art = document.querySelector('article');
  if (art) addEventListener('scroll', function () { var r = art.getBoundingClientRect(), h = r.height - innerHeight; prog.style.transform = 'scaleX(' + Math.max(0, Math.min(1, -r.top / (h > 0 ? h : 1))) + ')'; }, { passive: true });
  var chips = document.querySelectorAll('.chip'), cards = document.querySelectorAll('.grid.hub .hcard'), box = document.getElementById('q'), empty = document.querySelector('.empty');
  if (!cards.length) return;
  // "This week": published in the last 7 days (the reader's own date), as a carousel up top and a chip filter
  var weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  var fresh = [].filter.call(cards, function (c) { return (c.dataset.d || '') >= weekAgo; });
  var wk = document.getElementById('wk'), rail = document.getElementById('wk-rail'), wchip = document.querySelector('.chip[data-f="week"]');
  var pick = fresh.length ? fresh : [].slice.call(cards, 0, 6);
  if (wk && rail && pick.length) {
    document.getElementById('wk-h').textContent = fresh.length ? 'New this week · ' + fresh.length : 'Latest';
    pick.forEach(function (c) { var k = c.cloneNode(true); k.classList.remove('lead'); k.removeAttribute('hidden'); if (fresh.length) { var n = document.createElement('span'); n.className = 'new'; n.textContent = 'NEW'; k.appendChild(n); } rail.appendChild(k); });
    wk.hidden = false;
    wk.querySelectorAll('.wk-b').forEach(function (b) { b.addEventListener('click', function () { rail.scrollBy({ left: +b.dataset.dir * rail.clientWidth * 0.85, behavior: 'smooth' }); }); });
  }
  if (wchip && fresh.length) { wchip.hidden = false; wchip.querySelector('i').textContent = fresh.length; }
  var cat = (new URLSearchParams(location.search).get('f') || location.hash.slice(1) || 'all');
  function apply() {
    var q = (box && box.value || '').trim().toLowerCase(), shown = 0;
    cards.forEach(function (c) { var ok = (cat === 'all' || (cat === 'week' ? (c.dataset.d || '') >= weekAgo : c.dataset.cat === cat)) && (!q || c.textContent.toLowerCase().indexOf(q) >= 0); c.hidden = !ok; if (ok) shown++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === cat)); });
    if (empty) empty.style.display = shown ? 'none' : 'block';
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { cat = b.dataset.f; try { history.replaceState(null, '', cat === 'all' ? location.pathname : '#' + cat); } catch (e) {} apply(); }); });
  if (box) box.addEventListener('input', apply);
  if (![].some.call(chips, function (b) { return b.dataset.f === cat; })) cat = 'all';
  apply();
})();
</script>
<script defer src="/_vercel/insights/script.js"></script>
</body>
</html>
`;
}

export function loadHubs() {
  const f = path.join(OUT, 'hubs.json');
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')).hubs || []) : [];
}
// The hub an article belongs to: its own `hub` field, else the hub that lists it.
export const hubOf = (a, hubs) => hubs.find((h) => h.slug === a.hub) || hubs.find((h) => (h.articles || []).includes(a.slug)) || null;

// A guide hub page (topical map, 2026-12-23): intro, then its articles in reading order, then the newest others in it.
function hubPage(h, all, hubs) {
  const url = `${CANON}/learn/${h.slug}.html`;
  const mine = all.filter((a) => hubOf(a, hubs) === h);
  const order = (h.articles || []).map((s) => mine.find((a) => a.slug === s)).filter(Boolean).concat(mine.filter((a) => !(h.articles || []).includes(a.slug)));
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h.title, url, description: h.intro[0], isPartOf: { '@type': 'WebSite', name: 'The Hour Brief', url: `${CANON}/` },
      hasPart: order.map((a) => ({ '@type': 'Article', headline: a.title, url: `${CANON}/learn/${a.slug}.html`, datePublished: a.date })) },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: order.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: `${CANON}/learn/${a.slug}.html`, name: a.title })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'The Hour Brief', item: `${CANON}/` },
      { '@type': 'ListItem', position: 2, name: 'Learn', item: `${CANON}/learn/` },
      { '@type': 'ListItem', position: 3, name: h.title, item: url }] },
  ];
  const others = hubs.filter((x) => x !== h);
  return shell({
    title: h.title.length + 17 <= 65 ? `${h.title} | The Hour Brief` : h.title, description: h.intro[0].slice(0, 158), url, ld, type: 'website',
    main: `<nav class="ln-crumbs"><a href="/?landing=1">The Hour Brief</a> › <a href="/learn/">Learn</a> › <span>Guide</span></nav>
<p class="ln-kick">Guide · ${order.length} articles</p>
<h1>${esc(h.title)}</h1>
${h.intro.map((p) => `<p class="ln-lede">${inline(p)}</p>`).join('\n')}
<h2>Read in this order</h2>
<ol class="ln-path">${order.map((a) => `<li><a href="/learn/${a.slug}.html"><b>${esc(a.title)}</b></a>${a.description ? `<br><span>${esc(a.description)}</span>` : ''}</li>`).join('')}</ol>
${cta(h.audience)}
<section class="ln-more"><h2>More guides</h2><ul>${others.map((x) => `<li><a href="/learn/${x.slug}.html">${esc(x.title)}</a></li>`).join('')}</ul></section>`,
  });
}

export function loadAll() {
  if (!fs.existsSync(SRC)) return [];
  return fs.readdirSync(SRC).filter((f) => f.endsWith('.json')).map((f) => ({ ...JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8')), _file: f }))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.slug.localeCompare(b.slug));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = loadAll();
  const bad = all.flatMap((a) => check(a, a._file));
  const slugs = all.map((a) => a.slug);
  slugs.forEach((s, i) => { if (slugs.indexOf(s) !== i) bad.push(`duplicate slug ${s}`); });
  if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
  if (process.argv.includes('--check')) { console.log(`learn: ${all.length} articles OK`); process.exit(0); }
  const hubs = loadHubs();
  for (const a of all) fs.writeFileSync(path.join(OUT, `${a.slug}.html`), page(a, all, hubs));
  for (const h of hubs) fs.writeFileSync(path.join(OUT, `${h.slug}.html`), hubPage(h, all, hubs));
  fs.writeFileSync(path.join(OUT, 'index.html'), hub(all, hubs));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(all.map((a) => ({ slug: a.slug, type: a.type, title: a.title, description: a.description, keyword: a.keyword, date: a.date, updated: a.updated || a.date })), null, 1) + '\n');
  console.log(`learn: rendered ${all.length} articles, ${hubs.length} guides + the hub`);
}

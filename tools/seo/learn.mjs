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

function page(a, all) {
  const url = `${CANON}/learn/${a.slug}.html`, updated = a.updated || a.date, mins = Math.max(3, Math.round(words(a) / 220));
  const related = all.filter((x) => x.slug !== a.slug && x.type === a.type).slice(0, 3)
    .concat(all.filter((x) => x.slug !== a.slug && x.type !== a.type).slice(0, 3)).slice(0, 4);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: a.date, dateModified: updated,
      mainEntityOfPage: url, image: `${CANON}/og-image.png`, keywords: [a.keyword, ...(a.tags || [])].join(', '), audience: a.audience ? { '@type': 'Audience', audienceType: { mba: 'MBA aspirants', gmat: 'GMAT and GRE applicants', jobs: 'job seekers and students', pro: 'working professionals', investor: 'retail investors' }[a.audience] } : undefined, articleSection: TOPICS[a.type],
      author: { '@type': 'Organization', name: 'The Hour Brief', url: CANON }, publisher: { '@type': 'Organization', name: 'The Hour Brief', logo: { '@type': 'ImageObject', url: `${CANON}/brand/logo-256.png` } },
      citation: (a.sources || []).map((s) => s.url), speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.ln-answer'] } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: (a.faq || []).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'The Hour Brief', item: `${CANON}/` },
      { '@type': 'ListItem', position: 2, name: 'Learn', item: `${CANON}/learn/` },
      { '@type': 'ListItem', position: 3, name: a.title, item: url }] },
  ];
  const body = (a.sections || []).map((s) => `<h2>${esc(s.h)}</h2>\n${(s.paras || []).map((p) => `<p>${inline(p)}</p>`).join('\n')}${s.list && s.list.length ? `\n<ul>${s.list.map((li) => `<li>${inline(li)}</li>`).join('')}</ul>` : ''}`).join('\n');
  const brief = (a.brief || []).map((b) => `<li><a href="${esc(b.url)}">${esc(b.title)}</a></li>`).join('');
  return shell({
    title: a.title.length + 17 <= 65 ? `${a.title} | The Hour Brief` : a.title, description: a.description, url, ld, type: 'article',
    main: `<nav class="ln-crumbs"><a href="/">The Hour Brief</a> › <a href="/learn/">Learn</a> › <span>${esc(TOPICS[a.type])}</span></nav>
<article>
<p class="ln-kick">${esc(TOPICS[a.type])}</p>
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
<p class="ln-note">Written by The Hour Brief's AI editor from the sources above and checked against them; not investment advice. Spotted an error? <a href="/contact.html">Tell us</a>.</p>
</article>
${cta(a.audience)}
${related.length ? `<section class="ln-more"><h2>Keep learning</h2><ul>${related.map((r) => `<li><a href="/learn/${r.slug}.html">${esc(r.title)}</a><span>${esc(TOPICS[r.type])}</span></li>`).join('')}</ul></section>` : ''}`,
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

function hub(all) {
  const url = `${CANON}/learn/`;
  const groups = Object.entries(TOPICS).map(([k, name]) => [name, all.filter((a) => a.type === k)]).filter(([, l]) => l.length);
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Learn · The Hour Brief', url, hasPart: all.slice(0, 50).map((a) => ({ '@type': 'Article', headline: a.title, url: `${CANON}/learn/${a.slug}.html`, datePublished: a.date })) }];
  return shell({
    title: 'Learn: news explained, AI, business and money guides',
    description: 'Clear explainers on the news that matters in India and the world, plus guides to AI, product management, business and personal finance. From The Hour Brief.',
    url, ld, type: 'website',
    main: `<nav class="ln-crumbs"><a href="/">The Hour Brief</a> › <span>Learn</span></nav>
<h1>Learn</h1>
<p class="ln-lede">The news, explained, and the ideas behind it: AI and technology, product and business, markets and your money. New every day.</p>
${all.length ? `<section class="ln-latest"><h2>Latest</h2><ul>${all.slice(0, 6).map((a) => `<li><a href="/learn/${a.slug}.html">${esc(a.title)}</a><span>${esc(TOPICS[a.type])} · ${fmt(a.date)}</span></li>`).join('')}</ul></section>` : '<p>The first articles are on their way.</p>'}
${groups.map(([name, l]) => `<section><h2>${esc(name)}</h2><ul>${l.map((a) => `<li><a href="/learn/${a.slug}.html">${esc(a.title)}</a><span>${fmt(a.date)}</span></li>`).join('')}</ul></section>`).join('\n')}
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

export function shell({ title, description, url, ld, type, main }) {
  return `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="The Hour Brief"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${CANON}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="The Hour Brief" href="/feed.xml">
${ld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
<style>
:root { --bg: #f6f5f1; --paper: #fff; --ink: #17191c; --soft: #52585a; --faint: #838a8a; --line: #dedbd2; --brand: #5e43f3; --brand-soft: #efeaff; }
@media (prefers-color-scheme: dark) { :root { --bg: #121317; --paper: #1b1d21; --ink: #edeeec; --soft: #a9adaf; --faint: #7b8082; --line: #2c2f34; --brand: #b1a5ff; --brand-soft: #241f3a; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.7 -apple-system, "Inter", "Segoe UI", system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
.ln-top { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid var(--line); background: var(--paper); }
.ln-top img { width: 30px; height: 30px; border-radius: 8px; }
.ln-top a { color: var(--ink); text-decoration: none; font-weight: 700; letter-spacing: -0.01em; }
.ln-top a span { color: var(--brand); }
.ln-top .ln-app { margin-left: auto; font-size: 14px; font-weight: 600; color: var(--brand); }
main { max-width: 720px; margin: 0 auto; padding: 18px 16px 48px; }
.ln-crumbs { font-size: 13px; color: var(--faint); }
.ln-crumbs a { color: var(--soft); }
.ln-kick { margin: 18px 0 4px; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--brand); }
h1 { font-family: Georgia, "Newsreader", serif; font-weight: 500; font-size: clamp(1.9rem, 6vw, 2.6rem); line-height: 1.15; letter-spacing: -0.015em; margin: 6px 0 10px; text-wrap: balance; }
h2 { font-family: Georgia, "Newsreader", serif; font-weight: 600; font-size: 1.45rem; line-height: 1.3; margin: 34px 0 8px; }
.ln-meta, .ln-lede { color: var(--soft); font-size: 15px; }
a { color: var(--brand); }
.ln-answer { margin: 18px 0; padding: 16px 18px; border-radius: 16px; background: var(--brand-soft); border: 1px solid var(--line); }
.ln-answer b { font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--brand); }
.ln-answer p { margin: 6px 0 0; }
.ln-why { padding-left: 14px; border-left: 3px solid var(--brand); }
.ln-box, .ln-cta { margin: 28px 0; padding: 16px 18px; border-radius: 16px; background: var(--paper); border: 1px solid var(--line); }
.ln-faq details { padding: 12px 0; border-bottom: 1px solid var(--line); }
.ln-faq summary { cursor: pointer; font-weight: 600; }
.ln-faq p { margin: 8px 0 0; color: var(--soft); }
.ln-src { font-size: 14px; color: var(--soft); }
.ln-note { font-size: 13px; color: var(--faint); }
.ln-cta b { font-size: 1.1rem; }
.ln-cta p { margin: 6px 0 12px; color: var(--soft); font-size: 15px; }
.ln-cta-row { display: flex; flex-wrap: wrap; gap: 8px; }
.ln-btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border-radius: 999px; background: var(--brand); color: #fff; text-decoration: none; font-weight: 600; font-size: 15px; }
.ln-alt { background: transparent; color: var(--brand); border: 1px solid var(--line); }
main ul { padding-left: 20px; }
.ln-more ul, .ln-latest ul, main > section > ul { list-style: none; padding: 0; }
.ln-more li, .ln-latest li, main > section > ul > li { padding: 10px 0; border-bottom: 1px solid var(--line); display: flex; flex-direction: column; }
.ln-more li span, .ln-latest li span, main > section > ul > li span { font-size: 13px; color: var(--faint); }
</style>
</head>
<body>
<header class="ln-top"><img src="/brand/logo-128.png?v=hourglass" alt="" width="30" height="30"><a href="/">The Hour <span>Brief</span></a><a class="ln-app" href="/app.html">Get the app</a></header>
<main>
${main}
</main>
<script>
${TRACK}
</script>
<script defer src="/_vercel/insights/script.js"></script>
</body>
</html>
`;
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
  for (const a of all) fs.writeFileSync(path.join(OUT, `${a.slug}.html`), page(a, all));
  fs.writeFileSync(path.join(OUT, 'index.html'), hub(all));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(all.map((a) => ({ slug: a.slug, type: a.type, title: a.title, description: a.description, keyword: a.keyword, date: a.date, updated: a.updated || a.date })), null, 1) + '\n');
  console.log(`learn: rendered ${all.length} articles + the hub`);
}

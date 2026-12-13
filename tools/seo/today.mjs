// "Today" pages: fixed addresses for the biggest daily searches (owner, 2026-11-29: "act as a very strong SEO guy"), rebuilt
// from the latest edition on every deploy by tools/seo/build.mjs. One URL per query keeps its ranking and stays fresh, which
// is what "sensex today", "share market news today", "AI news today" searchers and AI answer engines want.
//   today/sensex-nifty-today.html, today/ai-news-today.html, today/business-news-india-today.html, today/news-today-india.html
// The files also exist in git (a stub until the first deploy writes them): Vercel serves only files it listed before the build.
const CANON = 'https://www.thehourbrief.com';   // search-facing address (api/_edition.js SITE_URL)
const APP = { ios: 'https://apps.apple.com/app/id6817195056', android: 'https://play.google.com/store/apps/details?id=app.thehourbrief' };
export const TODAY = [
  { slug: 'sensex-nifty-today', lanes: ['mkt'], name: 'Sensex & Nifty today',
    title: (d) => `Sensex & Nifty today, ${d}: why the market moved`,
    desc: (d) => `Why Sensex and Nifty moved on ${d}, in plain words: the market story, the stocks and data behind it, and what to watch next. Updated every morning.`,
    kw: 'sensex today, nifty today, share market news today, stock market news india, sensex nifty news' },
  { slug: 'ai-news-today', lanes: ['ai'], name: 'AI news today',
    title: (d) => `AI news today, ${d}: what mattered`,
    desc: (d) => `Today's most important AI and technology news (${d}), each explained in two lines with why it matters and a link to the source. Updated every morning.`,
    kw: 'ai news today, artificial intelligence news, tech news today, latest ai news, openai news, nvidia news' },
  { slug: 'business-news-india-today', lanes: ['biz'], name: 'Business news India today',
    title: (d) => `Business news India today, ${d}`,
    desc: (d) => `Today's key India business and startup news (${d}): acquisitions, results and product moves, each with why it matters. Updated every morning.`,
    kw: 'business news india today, startup news india, company results today, indian business news' },
  { slug: 'news-today-india', lanes: ['ai', 'biz', 'mkt'], name: 'Top news today',
    title: (d) => `Top news today, ${d}: AI, business, markets`,
    desc: (d) => `The news that actually mattered on ${d}: AI and tech, India business and the stock market, each story in two lines with why it matters. Current affairs for interviews and GDs.`,
    kw: 'news today, current affairs today, today news india, daily news summary, current affairs for interview' },
];
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&rsquo;|&lsquo;/g, '’').replace(/&ldquo;|&rdquo;/g, '"').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
// Search results show ~60 characters of a title and ~155 of a description (audit, 2026-12-13): the brand only when it fits.
const fitTitle = (t) => (t.length + 17 <= 65 ? `${t} | The Hour Brief` : t);
const fitDesc = (s) => (s.length <= 158 ? s : s.slice(0, 155).replace(/\s+\S*$/, '') + '…');
const pretty = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// each story's first paragraph and its takeaway, read from the edition page itself
export function storyText(html, id) {
  const i = html.indexOf(`data-story-id="${id}"`);
  if (i < 0) return { summary: '', take: '' };
  const chunk = html.slice(i, html.indexOf('data-story-id="', i + 20) > 0 ? html.indexOf('data-story-id="', i + 20) : i + 12000);
  const paras = [...chunk.matchAll(/<p(?![^>]*class="takeaway")[^>]*>([\s\S]*?)<\/p>/g)].map((m) => strip(m[1])).filter((t) => t.length > 60);
  const take = strip((/<p class="takeaway">([\s\S]*?)<\/p>/.exec(chunk) || [])[1]).replace(/^(Takeaway|Why it matters)[:.]?\s*/i, '');
  return { summary: (paras[0] || '').slice(0, 420), take };
}

export function todayPage(p, ed, html, recent) {
  const d = pretty(ed.date), url = `${CANON}/today/${p.slug}.html`;
  const lanes = ed.lanes.filter((l, i) => p.lanes.includes(['ai', 'biz', 'mkt'][i]));
  const answer = lanes.map((l) => l.takeaway).filter(Boolean).join(' ');
  const items = [];
  lanes.forEach((l, li) => l.stories.forEach((s) => items.push({ ...s, lane: l.label, ...storyText(html, s.id) })));
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: p.title(d), description: p.desc(d), url, dateModified: ed.date, inLanguage: 'en-IN', keywords: p.kw,
      isPartOf: { '@type': 'WebSite', name: 'The Hour Brief', url: CANON + '/' },
      mainEntity: { '@type': 'ItemList', itemListElement: items.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.headline, url: `${CANON}/archive/${ed.date}.html#${s.id}` })) },
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.td-answer'] } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'The Hour Brief', item: CANON + '/' },
      { '@type': 'ListItem', position: 2, name: p.name, item: url }] },
  ];
  const others = TODAY.filter((x) => x.slug !== p.slug);
  return `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(fitTitle(p.title(d)))}</title>
<meta name="description" content="${esc(fitDesc(p.desc(d)))}">
<meta name="keywords" content="${esc(p.kw)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta property="og:type" content="website"><meta property="og:site_name" content="The Hour Brief"><meta property="og:title" content="${esc(p.title(d))}">
<meta property="og:description" content="${esc(p.desc(d))}"><meta property="og:url" content="${url}"><meta property="og:image" content="${CANON}/api/og?d=${ed.date}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<link rel="alternate" type="application/rss+xml" title="The Hour Brief" href="/feed.xml">
${ld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
<style>
:root { --bg: #f6f5f1; --paper: #fff; --ink: #17191c; --soft: #52585a; --faint: #838a8a; --line: #dedbd2; --brand: #5e43f3; --brand-soft: #efeaff; }
@media (prefers-color-scheme: dark) { :root { --bg: #121317; --paper: #1b1d21; --ink: #edeeec; --soft: #a9adaf; --faint: #7b8082; --line: #2c2f34; --brand: #b1a5ff; --brand-soft: #241f3a; } }
* { box-sizing: border-box; } body { margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.65 -apple-system, "Inter", "Segoe UI", system-ui, sans-serif; }
header { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid var(--line); background: var(--paper); }
header img { width: 30px; height: 30px; border-radius: 8px; } header a { color: var(--ink); text-decoration: none; font-weight: 700; } header a span { color: var(--brand); } header .app { margin-left: auto; color: var(--brand); font-size: 14px; }
main { max-width: 760px; margin: 0 auto; padding: 18px 16px 48px; } a { color: var(--brand); }
h1 { font-family: Georgia, "Newsreader", serif; font-weight: 500; font-size: clamp(1.8rem, 6vw, 2.5rem); line-height: 1.15; margin: 10px 0 6px; }
.meta { color: var(--soft); font-size: 15px; margin: 0 0 16px; }
.td-answer { padding: 16px 18px; border-radius: 16px; background: var(--brand-soft); border: 1px solid var(--line); }
.td-answer b { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--brand); } .td-answer p { margin: 6px 0 0; }
ol { padding: 0; list-style: none; counter-reset: s; } li { counter-increment: s; padding: 18px 0; border-bottom: 1px solid var(--line); }
li h2 { font-family: Georgia, serif; font-size: 1.25rem; line-height: 1.3; margin: 4px 0 6px; } li h2::before { content: counter(s) ". "; color: var(--brand); }
li .lane { font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--faint); }
li p { margin: 6px 0; color: var(--soft); } li .take { color: var(--ink); } li .src { font-size: 14px; }
.box { margin: 26px 0; padding: 16px 18px; border-radius: 16px; background: var(--paper); border: 1px solid var(--line); }
.btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; } .btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border-radius: 999px; background: var(--brand); color: #fff; text-decoration: none; font-weight: 600; } .btn.alt { background: transparent; color: var(--brand); border: 1px solid var(--line); }
.more a { display: block; padding: 6px 0; }
</style>
</head>
<body>
<header><img src="/brand/logo-128.png?v=hourglass" alt="" width="30" height="30"><a href="/">The Hour <span>Brief</span></a><a class="app" href="/app.html">Get the app</a></header>
<main>
<nav class="meta"><a href="/">The Hour Brief</a> › ${esc(p.name)}</nav>
<h1>${esc(p.title(d))}</h1>
<p class="meta">Updated ${esc(d)} · Edition ${ed.number || ''} · ${items.length} stories · every story links to its source</p>
${answer ? `<div class="td-answer"><b>The short answer</b><p>${esc(answer)}</p></div>` : ''}
<ol>
${items.map((s) => `<li><span class="lane">${esc(s.lane)}</span><h2><a href="/archive/${ed.date}.html#${esc(s.id)}">${esc(s.headline)}</a></h2>${s.summary ? `<p>${esc(s.summary)}</p>` : ''}${s.take ? `<p class="take"><b>Why it matters:</b> ${esc(s.take)}</p>` : ''}${s.source ? `<p class="src">Source: <a href="${esc(s.source)}" target="_blank" rel="noopener">${esc(s.sourceName || 'original report')}</a></p>` : ''}</li>`).join('\n')}
</ol>
<section class="box"><b>Get this every morning by 7 AM</b><p>The Hour Brief: AI, business and the Indian markets in ten minutes, read or listened to, with a 5-question quiz to make it stick. Free.</p>
<div class="btns"><a class="btn" href="/">Read today’s full brief</a><a class="btn alt" href="${APP.android}" target="_blank" rel="noopener">Android app</a><a class="btn alt" href="${APP.ios}" target="_blank" rel="noopener">iPhone app</a></div></section>
${recent.length ? `<section class="more"><h2>Earlier days</h2>${recent.map((r) => `<a href="/archive/${r.date}.html">${esc(pretty(r.date))}: ${esc(r.lead)}</a>`).join('')}</section>` : ''}
<section class="more"><h2>More every morning</h2>${others.map((o) => `<a href="/today/${o.slug}.html">${esc(o.name)}</a>`).join('')}<a href="/learn/">Learn: news explained and guides</a><a href="/leaders.html">Voices: the week’s best thinking</a></section>
<p class="meta">Not investment advice. Written by The Hour Brief’s AI editor from the linked sources; Milind reviews the Stock Market section after it publishes.</p>
</main>
</body>
</html>
`;
}

// a small block of links into the evergreen pages, added to each deployed edition page's footer (crawl paths; owner 2026-11-29)
export const FOOTER_MARK = '<!-- seo:links -->';
export function footerLinks() {
  return `${FOOTER_MARK}<div class="disclaimer seo-links">Every morning: ${TODAY.map((t) => `<a href="/today/${t.slug}.html">${esc(t.name)}</a>`).join(' · ')} · <a href="/today/current-affairs-this-week.html">Current affairs this week</a> · <a href="/topics/">Topics</a> · <a href="/learn/">Learn</a> · <a href="/voices/">Voices</a> · <a href="/?landing=1&src=brief-footer"><b>Get The Hour Brief app</b></a></div>`;
}

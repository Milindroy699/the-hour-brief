// "Today" pages: fixed addresses for the biggest daily searches (owner, 2026-11-29: "act as a very strong SEO guy"), rebuilt
// from the latest edition on every deploy by tools/seo/build.mjs. One URL per query keeps its ranking and stays fresh, which
// is what "sensex today", "share market news today", "AI news today" searchers and AI answer engines want.
//   today/sensex-nifty-today.html, today/ai-news-today.html, today/business-news-india-today.html, today/news-today-india.html
// The files also exist in git (a stub until the first deploy writes them): Vercel serves only files it listed before the build.
import { shell as learnShell } from './learn.mjs';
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
  return learnShell({ title: fitTitle(p.title(d)), description: fitDesc(p.desc(d)), url, ld, type: 'website', section: 'topics',
    main: `<nav class="ln-crumbs"><a href="/?landing=1">The Hour Brief</a> › <span>${esc(p.name)}</span></nav>
<p class="ln-kick">Every morning</p>
<h1>${esc(p.title(d))}</h1>
<p class="meta">Updated ${esc(d)} · Edition ${ed.number || ''} · ${items.length} stories · every story links to its source</p>
${answer ? `<div class="td-answer"><b>The short answer</b><p>${esc(answer)}</p></div>` : ''}
<ol>
${items.map((s) => `<li class="s"><span class="lane">${esc(s.lane)}</span><h3><a href="/archive/${ed.date}.html#${esc(s.id)}">${esc(s.headline)}</a></h3>${s.summary ? `<p>${esc(s.summary)}</p>` : ''}${s.take ? `<p class="take"><b>Why it matters:</b> ${esc(s.take)}</p>` : ''}${s.source ? `<p class="src">Source: <a href="${esc(s.source)}" target="_blank" rel="noopener">${esc(s.sourceName || 'original report')}</a></p>` : ''}</li>`).join('\n')}
</ol>
<section class="ln-cta"><b>Get this every morning by 7 AM</b><p>AI, business and the Indian markets in ten minutes, read or listened to, with a 5-question quiz to make it stick. Free.</p>
<div class="ln-cta-row"><a class="ln-btn" href="/index.html?src=today-page">Read today’s full brief</a><a class="ln-btn ln-alt" href="/app?src=today-page">Get the app</a></div></section>
${recent.length ? `<section class="more"><h2>Earlier days</h2>${recent.map((r) => `<a href="/archive/${r.date}.html">${esc(pretty(r.date))}: ${esc(r.lead)}</a>`).join('')}</section>` : ''}
<section class="more"><h2>More every morning</h2>${others.map((o) => `<a href="/today/${o.slug}.html">${esc(o.name)}</a>`).join('')}<a href="/learn/">Learn: news explained and guides</a><a href="/voices/">Voices: the week’s best thinking</a></section>
<p class="ln-note">Not investment advice. Written by The Hour Brief’s AI editor from the linked sources; Milind reviews the Stock Market section after it publishes.</p>` });
}

// a small block of links into the evergreen pages, added to each deployed edition page's footer (crawl paths; owner 2026-11-29)
export const FOOTER_MARK = '<!-- seo:links -->';
export function footerLinks() {
  return `${FOOTER_MARK}<div class="disclaimer seo-links">Every morning: ${TODAY.map((t) => `<a href="/today/${t.slug}.html">${esc(t.name)}</a>`).join(' · ')} · <a href="/today/current-affairs-this-week.html">Current affairs this week</a> · <a href="/ai/latest-ai-models.html">Latest AI models</a> · <a href="/ai/new-ai-tools.html">New AI tools</a> · <a href="/topics/">Topics</a> · <a href="/learn/">Learn</a> · <a href="/voices/">Voices</a> · <a href="/?landing=1&src=brief-footer"><b>Get The Hour Brief app</b></a></div>`;
}

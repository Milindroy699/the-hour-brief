// Voices as search pages (2026-12-12, "optimise for SEO"): every Voices piece in leaders-data.json gets its own indexable
// page, voices/<id>.html, plus a hub, voices/index.html. Until now they only existed behind leaders.html#a=<id>, which a
// search engine sees as one page, so ~30 long, original syntheses of top podcasts and newsletters were invisible to search.
// The pages are static and committed (Vercel only serves files that exist in git, see build.mjs); .github/workflows/
// voices-pages.yml re-runs this when leaders-data.json changes. The Voices reader in the app (leaders.html) is unchanged,
// and each page links to it.
//   node tools/seo/voices.mjs
import fs from 'node:fs';
import path from 'node:path';
import { shell, cta } from './learn.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'voices');
const CANON = 'https://www.thehourbrief.com';   // search-facing address (api/_edition.js SITE_URL)
const CAT = { 'tech-ai': 'AI & technology', product: 'Product', business: 'Business & strategy', finance: 'Markets & money', principles: 'Principles & thinking' };
const AUD = { 'tech-ai': 'pro', product: 'pro', business: 'pro', finance: 'investor', principles: 'pro' };
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const day = (d) => new Date(d).toISOString().slice(0, 10);

function sources(b) {
  let s = b.sources;
  if (typeof s === 'string') { try { s = JSON.parse(s); } catch (e) { try { s = JSON.parse(s.replace(/'/g, '"')); } catch (e2) { s = []; } } }
  return (Array.isArray(s) ? s : []).filter((x) => x && /^https?:\/\//.test(x.url || ''));
}
function paras(body) {
  return String(body || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
}
function describe(b) {
  const first = paras(b.body)[0] || b.title;
  const s = first.replace(/\s+/g, ' ');
  return s.length <= 155 ? s : s.slice(0, 152).replace(/\s+\S*$/, '') + '…';
}
const words = (b) => String(b.body || '').split(/\s+/).filter(Boolean).length;

function page(b, all) {
  const url = `${CANON}/voices/${b.id}.html`, src = sources(b), cat = CAT[b.category] || 'Voices';
  const desc = b.inshort && b.inshort.length <= 160 ? b.inshort : describe(b), date = day(b.generatedAt || Date.now()), mins = Math.max(3, Math.round(words(b) / 220));
  const by = [...new Set(src.map((s) => s.creator).filter(Boolean))];
  const related = all.filter((x) => x.id !== b.id && x.category === b.category).slice(0, 3)
    .concat(all.filter((x) => x.id !== b.id && x.category !== b.category).slice(0, 2)).slice(0, 4);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: b.title.slice(0, 110), description: desc, datePublished: b.generatedAt, dateModified: b.generatedAt,
      mainEntityOfPage: url, image: `${CANON}/brand/leaders/${b.category}.jpg`, articleSection: cat, wordCount: words(b), inLanguage: 'en-IN',
      author: { '@type': 'Organization', name: 'The Hour Brief', url: CANON + '/' }, publisher: { '@type': 'Organization', name: 'The Hour Brief', logo: { '@type': 'ImageObject', url: `${CANON}/brand/logo-256.png` } },
      citation: src.map((s) => s.url), ...(b.inshort ? { abstract: b.inshort, speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.ln-answer'] } } : {}), about: by.map((n) => ({ '@type': 'Thing', name: n })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'The Hour Brief', item: `${CANON}/` },
      { '@type': 'ListItem', position: 2, name: 'Voices', item: `${CANON}/voices/` },
      { '@type': 'ListItem', position: 3, name: b.title, item: url }] },
  ];
  const text = paras(b.body).map((p) => /^#{1,3}\s/.test(p) ? `<h2>${inline(p.replace(/^#+\s*/, ''))}</h2>` : `<p>${inline(p).replace(/\n/g, '<br>')}</p>`).join('\n');
  return shell({
    title: b.title.length <= 56 ? `${b.title} | Voices` : b.title.length <= 66 ? b.title : b.title.slice(0, 63).replace(/\s+\S*$/, '') + '…', description: desc, url, ld, type: 'article', section: 'voices',
    main: `<nav class="ln-crumbs"><a href="/?landing=1">The Hour Brief</a> › <a href="/voices/">Voices</a> › <a href="/voices/#${b.category}">${esc(cat)}</a></nav>
<article>
<p class="ln-kick"><a href="/voices/#${b.category}">Voices · ${esc(cat)}</a></p>
<h1>${esc(b.title)}</h1>
<p class="ln-meta">${fmt(b.generatedAt)} · ${mins} min read${by.length ? ` · from ${esc(by.join(', '))}` : ''}</p>
${b.inshort ? `<div class="ln-answer"><b>In short</b><p>${inline(b.inshort)}</p></div>` : ''}
${text}
${src.length ? `<h2>Sources</h2>\n<ol class="ln-src">${src.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>${s.creator ? ` · ${esc(s.creator)}` : ''}</li>`).join('')}</ol>` : ''}
<p class="ln-note">A synthesis by The Hour Brief's AI editor of the sources above; quotes and claims are theirs. <a href="/leaders.html#a=${encodeURIComponent(b.id)}">Read it in Voices</a> · <a href="/contact.html">Report an error</a>.</p>
</article>
${cta(AUD[b.category] || 'pro')}
${related.length ? `<section class="ln-more"><h2>More from Voices</h2><div class="grid">${related.map((r) => card(r)).join('')}</div></section>` : ''}`,
  });
}

const COL = { 'tech-ai': '#a14bd8', product: '#3d7bfd', business: '#12a38a', finance: '#e0902a', principles: '#d9577b' };
const card = (b, lead) => `<a class="hcard img${lead ? ' lead' : ''}" data-cat="${b.category}" data-d="${day(b.generatedAt)}" href="/voices/${b.id}.html" style="--c:${COL[b.category] || '#7c5cff'};--bg-img:url(/brand/leaders/${COL[b.category] ? b.category : 'principles'}.jpg)"><span class="tag">${esc(CAT[b.category] || 'Voices')}</span><h3>${esc(b.title)}</h3>${b.why ? `<p>${esc(b.why)}</p>` : ''}<small>${fmt(b.generatedAt)}</small></a>`;
function hub(all) {
  const url = `${CANON}/voices/`;
  const used = Object.keys(CAT).filter((k) => all.some((b) => b.category === k));
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Voices · The Hour Brief', url,
    hasPart: all.slice(0, 50).map((b) => ({ '@type': 'Article', headline: b.title.slice(0, 110), url: `${CANON}/voices/${b.id}.html`, datePublished: b.generatedAt })) }];
  return shell({
    title: 'Voices: the best ideas from top podcasts and newsletters',
    description: 'Long-form thinking from leading podcasts, newsletters and creators on AI, product, business, markets and principles, distilled into one clear read each.',
    url, ld, type: 'website', section: 'voices', chips: true, search: true,
    main: `<nav class="ln-crumbs"><a href="/?landing=1">The Hour Brief</a> › <span>Voices</span></nav>
<p class="ln-kick">Voices</p>
<h1>The best minds, every week.</h1>
<p class="ln-lede">What the sharpest podcasters, founders and investors said this week, synthesised into one clear read, with why it matters to you.</p>
<section class="wk" id="wk" hidden><div class="wk-head"><h2 id="wk-h">New this week</h2><div class="wk-nav"><button type="button" class="wk-b" data-dir="-1" aria-label="Previous">‹</button><button type="button" class="wk-b" data-dir="1" aria-label="Next">›</button></div></div><div class="wk-rail" id="wk-rail"></div></section>
<div class="find"><input id="q" type="search" placeholder="Search ${all.length} pieces or a name, like Lenny or Groww…" aria-label="Search Voices"></div>
<div class="chips" role="toolbar" aria-label="Filter by theme"><button class="chip" data-f="all" aria-pressed="true">All<i>${all.length}</i></button><button class="chip" data-f="week" aria-pressed="false" hidden>✦ This week<i></i></button>${used.map((k) => `<button class="chip" data-f="${k}" aria-pressed="false">${esc(CAT[k])}<i>${all.filter((b) => b.category === k).length}</i></button>`).join('')}</div>
<h2 class="sr">All Voices pieces</h2><div class="grid hub">${all.map((b, n) => card(b, n === 0)).join('')}</div><p class="empty">Nothing matches that yet. Try another word or theme.</p>
${cta('pro')}`,
  });
}

export function loadVoices() {
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'leaders-data.json'), 'utf8'));
  return (d.briefs || []).filter((b) => b && /^[a-z0-9-]+$/.test(b.id || '') && b.title && words(b) >= 250)
    .sort((a, b) => String(b.generatedAt).localeCompare(String(a.generatedAt)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const all = loadVoices();
  fs.mkdirSync(OUT, { recursive: true });
  const keep = new Set(['index.html', 'index.json']);
  for (const b of all) { fs.writeFileSync(path.join(OUT, `${b.id}.html`), page(b, all)); keep.add(`${b.id}.html`); }
  fs.writeFileSync(path.join(OUT, 'index.html'), hub(all));
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(all.map((b) => ({ id: b.id, title: b.title, date: day(b.generatedAt) })), null, 1));
  for (const f of fs.readdirSync(OUT)) if (!keep.has(f)) fs.unlinkSync(path.join(OUT, f));   // a piece removed from Voices
  console.log(`voices: rendered ${all.length} pages + the hub`);
}

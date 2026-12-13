// Topic pages (companies, people, institutions, themes) and the weekly current-affairs / GD page (owner 2026-11-30:
// "do all of it and automate the plan"). Built on every deploy by tools/seo/build.mjs from every edition in archive/:
//   topics/<slug>.html   every story that mentioned it, newest first ("Nvidia news", "RBI news", "Ola Electric news")
//   topics/index.html    the hub
//   today/current-affairs-this-week.html   the week's stories by day + GD / interview discussion prompts
// The list lives in tools/seo/topics.json; tools/seo/discover.mjs (weekly workflow topics.yml) adds names the editions
// keep mentioning, with a stub file, because Vercel serves only files that exist in git before the build.
import fs from 'node:fs';
import path from 'node:path';
import { storyText } from './today.mjs';

const CANON = 'https://www.thehourbrief.com';   // search-facing address (api/_edition.js SITE_URL)
const APP = { ios: 'https://apps.apple.com/app/id6817195056', android: 'https://play.google.com/store/apps/details?id=app.thehourbrief' };
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Search results show ~60 characters of a title and ~155 of a description (audit, 2026-12-13): the brand only when it fits.
const fitTitle = (t) => (t.length + 17 <= 65 ? `${t} | The Hour Brief` : t);
const fitDesc = (s) => (s.length <= 158 ? s : s.slice(0, 155).replace(/\s+\S*$/, '') + '…');
const short = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const pretty = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const MIN_INDEX = 2;   // fewer mentions than this: the page exists but asks not to be indexed (thin content)

export function loadTopics(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'tools/seo/topics.json'), 'utf8')); } catch { return []; }
}

// every story of every edition, with its text: [{date, lane, id, headline, source, sourceName, summary, take}]
export function allStories(eds) {
  const out = [];
  for (const { ed, html } of eds) for (const l of ed.lanes) for (const s of l.stories) out.push({ date: ed.date, lane: l.label, ...s, ...storyText(html, s.id) });
  return out;
}
export function mentions(topic, stories) {
  const re = new RegExp(topic.match, 'i');
  return stories.filter((s) => re.test(`${s.headline} ${s.summary} ${s.take}`)).sort((a, b) => (a.date < b.date ? 1 : -1));
}

function shell({ title, desc, url, ld, body, noindex }) {
  return `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(fitTitle(title))}</title>
<meta name="description" content="${esc(fitDesc(desc))}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'}">
<meta property="og:type" content="website"><meta property="og:site_name" content="The Hour Brief"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${CANON}/brand/apple-touch-icon.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
${ld.map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n')}
<style>
:root { --bg: #f6f5f1; --paper: #fff; --ink: #17191c; --soft: #52585a; --faint: #838a8a; --line: #dedbd2; --brand: #5e43f3; --brand-soft: #efeaff; }
@media (prefers-color-scheme: dark) { :root { --bg: #121317; --paper: #1b1d21; --ink: #edeeec; --soft: #a9adaf; --faint: #7b8082; --line: #2c2f34; --brand: #b1a5ff; --brand-soft: #241f3a; } }
* { box-sizing: border-box; } body { margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.65 -apple-system, "Inter", "Segoe UI", system-ui, sans-serif; }
header { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid var(--line); background: var(--paper); }
header img { width: 30px; height: 30px; border-radius: 8px; } header a { color: var(--ink); text-decoration: none; font-weight: 700; } header a span { color: var(--brand); } header .app { margin-left: auto; color: var(--brand); font-size: 14px; }
main { max-width: 760px; margin: 0 auto; padding: 18px 16px 48px; } a { color: var(--brand); }
h1 { font-family: Georgia, "Newsreader", serif; font-weight: 500; font-size: clamp(1.8rem, 6vw, 2.5rem); line-height: 1.15; margin: 10px 0 6px; }
h2.day { font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: var(--faint); margin: 28px 0 0; }
.meta { color: var(--soft); font-size: 15px; margin: 0 0 16px; }
.td-answer { padding: 16px 18px; border-radius: 16px; background: var(--brand-soft); border: 1px solid var(--line); }
.td-answer b { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--brand); } .td-answer p { margin: 6px 0 0; }
ol, ul.s { padding: 0; list-style: none; } li.s { padding: 16px 0; border-bottom: 1px solid var(--line); }
li.s h3 { font-family: Georgia, serif; font-size: 1.2rem; line-height: 1.3; margin: 4px 0 6px; }
li.s .lane { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--faint); }
li.s p { margin: 6px 0; color: var(--soft); } li.s .take { color: var(--ink); } li.s .src { font-size: 14px; }
.box { margin: 26px 0; padding: 16px 18px; border-radius: 16px; background: var(--paper); border: 1px solid var(--line); }
.btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; } .btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border-radius: 999px; background: var(--brand); color: #fff; text-decoration: none; font-weight: 600; } .btn.alt { background: transparent; color: var(--brand); border: 1px solid var(--line); }
.more a, .grid a { display: inline-block; padding: 6px 12px; margin: 4px 4px 0 0; border: 1px solid var(--line); border-radius: 999px; text-decoration: none; background: var(--paper); font-size: 15px; }
.gd li { margin: 10px 0; }
</style>
</head>
<body>
<header><img src="/brand/logo-128.png?v=hourglass" alt="" width="30" height="30"><a href="/">The Hour <span>Brief</span></a><a class="app" href="/app.html">Get the app</a></header>
<main>
${body}
<section class="box"><b>Get the brief every morning by 7 AM</b><p>AI, business and the Indian markets in ten minutes, read or listened to, with a 5-question quiz. Free.</p>
<div class="btns"><a class="btn" href="/">Read today’s brief</a><a class="btn alt" href="${APP.android}" target="_blank" rel="noopener">Android app</a><a class="btn alt" href="${APP.ios}" target="_blank" rel="noopener">iPhone app</a></div></section>
<p class="meta">Written by The Hour Brief’s AI editor from the linked sources. Not investment advice.</p>
</main>
</body>
</html>
`;
}
const storyLi = (s, withDate) => `<li class="s"><span class="lane">${withDate ? esc(pretty(s.date)) + ' · ' : ''}${esc(s.lane)}</span><h3><a href="/archive/${s.date}.html#${esc(s.id)}">${esc(s.headline)}</a></h3>${s.summary ? `<p>${esc(s.summary)}</p>` : ''}${s.take ? `<p class="take"><b>Why it matters:</b> ${esc(s.take)}</p>` : ''}${s.source ? `<p class="src">Source: <a href="${esc(s.source)}" target="_blank" rel="noopener">${esc(s.sourceName || 'original report')}</a></p>` : ''}</li>`;
const crumbs = (name, url, mid) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
  { '@type': 'ListItem', position: 1, name: 'The Hour Brief', item: CANON + '/' },
  ...(mid ? [{ '@type': 'ListItem', position: 2, name: mid[0], item: CANON + mid[1] }] : []),
  { '@type': 'ListItem', position: mid ? 3 : 2, name, item: url }] });

export function topicPage(t, list, related) {
  const url = `${CANON}/topics/${t.slug}.html`, latest = list[0] ? pretty(list[0].date) : '';
  const title = `${t.name} news today${list[0] ? ` (${short(list[0].date)})` : ''}: latest, explained`;
  const desc = list.length
    ? `${t.name}: the latest news and what it means, in plain words. ${list.length} stories from The Hour Brief, newest first${latest ? `, last updated ${latest}` : ''}, each with why it matters and its source.`
    : `${t.name} news, explained in plain words by The Hour Brief. Updated whenever ${t.name} is in the news.`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, url, inLanguage: 'en-IN', dateModified: list[0] ? list[0].date : undefined,
    about: { '@type': t.kind === 'company' ? 'Organization' : t.kind === 'institution' ? 'GovernmentOrganization' : 'Thing', name: t.name },
    mainEntity: { '@type': 'ItemList', itemListElement: list.slice(0, 30).map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.headline, url: `${CANON}/archive/${s.date}.html#${s.id}` })) },
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.td-answer'] } }, crumbs(t.name, url, ['Topics', '/topics/'])];
  const top = list[0];
  const body = `<nav class="meta"><a href="/">The Hour Brief</a> › <a href="/topics/">Topics</a> › ${esc(t.name)}</nav>
<h1>${esc(t.name)} news: latest updates explained</h1>
<p class="meta">${list.length} ${list.length === 1 ? 'story' : 'stories'}${latest ? ` · last in the news ${esc(latest)}` : ''} · every story links to its source</p>
${top ? `<div class="td-answer"><b>Latest on ${esc(t.name)}</b><p>${esc(top.headline)}.${top.take ? ' ' + esc(top.take) : ''}</p></div>` : ''}
<ul class="s">${list.slice(0, 40).map((s) => storyLi(s, true)).join('\n')}</ul>
${related.length ? `<section class="more"><h2>Related</h2>${related.map((r) => `<a href="/topics/${r.slug}.html">${esc(r.name)}</a>`).join('')}</section>` : ''}
<section class="more"><h2>Every morning</h2><a href="/today/news-today-india.html">Top news today</a><a href="/today/current-affairs-this-week.html">Current affairs this week</a><a href="/today/sensex-nifty-today.html">Sensex &amp; Nifty today</a><a href="/learn/">Learn</a></section>`;
  return shell({ title, desc, url, ld, body, noindex: list.length < MIN_INDEX });
}

export function topicsHub(rows) {
  const url = `${CANON}/topics/`, title = 'Topics: companies, people and themes in the news';
  const desc = 'Follow the companies, institutions and themes The Hour Brief covers: Nvidia, OpenAI, Reliance, RBI, SEBI, IPOs, the rupee and more, each with every story explained.';
  const groups = [['company', 'Companies'], ['institution', 'Regulators and central banks'], ['topic', 'Themes'], ['person', 'People']];
  const body = `<nav class="meta"><a href="/">The Hour Brief</a> › Topics</nav><h1>Topics in the news</h1>
<p class="meta">Every company, institution and theme we cover, with all its stories in one place.</p>
${groups.map(([k, n]) => { const g = rows.filter((r) => (r.t.kind || 'topic') === k && r.n > 0); return g.length ? `<h2 class="day">${n}</h2><div class="grid">${g.map((r) => `<a href="/topics/${r.t.slug}.html">${esc(r.t.name)} <span class="meta">(${r.n})</span></a>`).join('')}</div>` : ''; }).join('\n')}`;
  return shell({ title, desc, url, ld: [crumbs('Topics', url)], body });
}

// GD / interview prompts from a story: neutral, two-sided, so they work in a group discussion
const prompt = (s) => `${s.headline.replace(/[.?!]+$/, '')}: good or bad for India, and for whom?`;
export function weekPage(week, learnGd) {
  const end = week[0].date, start = week[week.length - 1].date, url = `${CANON}/today/current-affairs-this-week.html`;
  const range = `${short(start)}–${short(end)}`;
  const title = `Current affairs this week (${range}) for GD and interviews`;
  const desc = `This week's current affairs in plain words (${range}): the business, AI and market stories that mattered, why each matters, and GD and interview topics to practise.`;
  const all = week.flatMap((d) => d.stories);
  const gd = week.map((d) => d.stories[0]).filter(Boolean).slice(0, 7);
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, url, dateModified: end, inLanguage: 'en-IN',
    keywords: 'current affairs this week, weekly current affairs, gd topics this week, current affairs for mba interview, business current affairs',
    mainEntity: { '@type': 'ItemList', itemListElement: all.slice(0, 40).map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.headline, url: `${CANON}/archive/${s.date}.html#${s.id}` })) },
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['.td-answer'] } }, crumbs('Current affairs this week', url)];
  const body = `<nav class="meta"><a href="/">The Hour Brief</a> › Current affairs this week</nav>
<h1>Current affairs this week</h1>
<p class="meta">${esc(range)} · ${all.length} stories · for MBA, CAT/GMAT interviews, GDs and job interviews</p>
<div class="td-answer"><b>The week in one line each</b><p>${gd.map((s) => esc(s.headline)).join(' · ')}</p></div>
<section class="box gd"><b>GD and interview topics from this week</b><ol>${gd.map((s) => `<li>${esc(prompt(s))} <a href="/archive/${s.date}.html#${esc(s.id)}">Read the story</a></li>`).join('')}</ol>
${learnGd.length ? `<p>Prepared answers: ${learnGd.map((a) => `<a href="/learn/${a.slug}.html">${esc(a.title)}</a>`).join(' · ')}</p>` : ''}</section>
${week.map((d) => `<h2 class="day">${esc(pretty(d.date))}</h2><ul class="s">${d.stories.map((s) => storyLi(s, false)).join('\n')}</ul>`).join('\n')}
<section class="more"><h2>More</h2><a href="/today/news-today-india.html">Top news today</a><a href="/topics/">Topics</a><a href="/learn/">Learn</a></section>`;
  return shell({ title, desc, url, ld, body });
}

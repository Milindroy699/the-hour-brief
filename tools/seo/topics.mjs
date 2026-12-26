// Topic pages (companies, people, institutions, themes) and the weekly current-affairs / GD page (owner 2026-11-30:
// "do all of it and automate the plan"). Built on every deploy by tools/seo/build.mjs from every edition in archive/:
//   topics/<slug>.html   every story that mentioned it, newest first ("Nvidia news", "RBI news", "Ola Electric news")
//   topics/index.html    the hub
//   today/current-affairs-this-week.html   the week's stories by day + GD / interview discussion prompts
// The list lives in tools/seo/topics.json; tools/seo/discover.mjs (weekly workflow topics.yml) adds names the editions
// keep mentioning, with a stub file, because Vercel serves only files that exist in git before the build.
import fs from 'node:fs';
import { shell as learnShell } from './learn.mjs';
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

// Topic chips on Past editions (owner, 2026-12-26: "topic chips for voices and past editions", carefully, nothing cluttered).
// Themes and regulators only: no people and no companies, so a chip never reads like a verdict on someone. Each reuses the
// matching of its topic page (tools/seo/topics.json). Built into archive/topics.json on every deploy; archive-topics.js reads it.
export const ARCHIVE_THEMES = [['startup-funding-india', 'Startup funding'], ['ipo', 'IPOs'], ['rbi', 'RBI'], ['sebi', 'SEBI'],
  ['crude-oil', 'Crude oil'], ['semiconductors', 'Chips'], ['ai-data-centres', 'AI data centres'], ['us-fed', 'US Fed'], ['fiis', 'FIIs']];
export function archiveTopics(found, cap = 40) {
  // stricter than the topic pages: the headline or summary must name it (a passing mention in "why it matters" doesn't count)
  const by = new Map(found.map(({ t, list }) => { const re = new RegExp(t.match, 'i'); return [t.slug, list.filter((x) => re.test(`${x.headline} ${x.summary || ''}`))]; }));
  const themes = ARCHIVE_THEMES.filter(([slug]) => (by.get(slug) || []).length >= 3).map(([slug, name]) => {
    const list = by.get(slug);
    return { k: slug, n: name, total: list.length, s: list.slice(0, cap).map((x) => [x.date, x.id, x.headline, x.lane]) };
  });
  return { v: 1, themes };
}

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

// Topic, week and "today" pages share the Learn/Voices shell (2026-12-13: one night theme and menu across the site).
function shell({ title, desc, url, ld, body, noindex, hub = false }) {
  return learnShell({ title: fitTitle(title), description: fitDesc(desc), url, ld, type: 'website', section: 'topics', noindex, chips: hub, search: hub,
    main: `${body}
<section class="ln-cta"><b>Get the brief every morning by 7 AM</b><p>AI, business and the Indian markets in ten minutes, read or listened to, with a 5-question quiz. Free.</p>
<div class="ln-cta-row"><a class="ln-btn" href="/index.html?src=topics">Read today’s brief</a><a class="ln-btn ln-alt" href="/app?src=topics">Get the app</a></div></section>
<p class="ln-note">Written by The Hour Brief’s AI editor from the linked sources. Not investment advice.</p>` });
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
  // Evergreen "what to know" + FAQ, written by the SEO writer for topics Google already shows (learn/signals.json ›
  // topicsToStrengthen; README › Learning loop). Optional fields in tools/seo/topics.json: about (paragraphs split by a
  // blank line; **bold** and [text](url) allowed), faq ([{ q, a }]), aboutUpdated (YYYY-MM-DD).
  const md = (x) => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g, '<a href="$2">$1</a>');
  const about = t.about ? `<section class="t-about"><h2>${esc(t.name)}: what to know</h2>${String(t.about).split(/\n\s*\n/).map((p) => `<p>${md(p)}</p>`).join('')}${t.aboutUpdated ? `<p class="meta">Updated ${esc(pretty(t.aboutUpdated))}</p>` : ''}</section>` : '';
  const faq = Array.isArray(t.faq) && t.faq.length ? `<section class="t-faq"><h2>${esc(t.name)}: common questions</h2>${t.faq.map((f) => `<h3>${esc(f.q)}</h3><p>${md(f.a)}</p>`).join('')}</section>` : '';
  if (faq) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a.replace(/\*\*|\[|\]\([^)]*\)/g, '') } })) });
  const top = list[0];
  const body = `<nav class="meta"><a href="/">The Hour Brief</a> › <a href="/topics/">Topics</a> › ${esc(t.name)}</nav>
<h1>${esc(t.name)} news: latest updates explained</h1>
<p class="meta">${list.length} ${list.length === 1 ? 'story' : 'stories'}${latest ? ` · last in the news ${esc(latest)}` : ''} · every story links to its source</p>
${top ? `<div class="td-answer"><b>Latest on ${esc(t.name)}</b><p>${esc(top.headline)}.${top.take ? ' ' + esc(top.take) : ''}</p></div>` : ''}
${about}
<ul class="s">${list.slice(0, 40).map((s) => storyLi(s, true)).join('\n')}</ul>
${faq}
${related.length ? `<section class="more"><h2>Related</h2>${related.map((r) => `<a href="/topics/${r.slug}.html">${esc(r.name)}</a>`).join('')}</section>` : ''}
<section class="more"><h2>Every morning</h2><a href="/today/news-today-india.html">Top news today</a><a href="/today/current-affairs-this-week.html">Current affairs this week</a><a href="/today/sensex-nifty-today.html">Sensex &amp; Nifty today</a><a href="/learn/">Learn</a></section>`;
  return shell({ title, desc, url, ld, body, noindex: list.length < MIN_INDEX });
}

const KCOL = { company: '#3d7bfd', institution: '#12a38a', topic: '#a14bd8', person: '#e0902a' };
export function topicsHub(rows) {
  const url = `${CANON}/topics/`, title = 'Topics: companies, people and themes in the news';
  const desc = 'Follow the companies, institutions and themes The Hour Brief covers: Nvidia, OpenAI, Reliance, RBI, SEBI, IPOs, the rupee and more, each with every story explained.';
  const groups = [['company', 'Companies'], ['institution', 'Regulators & central banks'], ['topic', 'Themes'], ['person', 'People']];
  const live = rows.filter((r) => r.n > 0).sort((a, b) => String((b.latest || {}).date || '').localeCompare(String((a.latest || {}).date || '')) || b.n - a.n);
  const kinds = groups.filter(([k]) => live.some((r) => (r.t.kind || 'topic') === k));
  const card = (r) => { const k = r.t.kind || 'topic', l = r.latest; return `<a class="hcard" data-cat="${k}" data-d="${l ? l.date : ''}" href="/topics/${r.t.slug}.html" style="--c:${KCOL[k] || '#7c5cff'}"><span class="tag">${esc((groups.find((g) => g[0] === k) || [0, 'Theme'])[1])}</span><h3>${esc(r.t.name)}</h3>${l ? `<p>Latest: ${esc(l.headline)}</p>` : ''}<small>${r.n} ${r.n === 1 ? 'story' : 'stories'}${l ? ' · ' + esc(pretty(l.date)) : ''}</small></a>`; };
  const body = `<nav class="ln-crumbs"><a href="/?landing=1">The Hour Brief</a> › <span>Topics</span></nav>
<p class="ln-kick">Topics</p>
<h1>Follow what you care about.</h1>
<p class="ln-lede">Every company, regulator and theme we cover, with all its stories in one place, newest first.</p>
<section class="wk" id="wk" hidden><div class="wk-head"><h2 id="wk-h">In the news this week</h2><div class="wk-nav"><button type="button" class="wk-b" data-dir="-1" aria-label="Previous">‹</button><button type="button" class="wk-b" data-dir="1" aria-label="Next">›</button></div></div><div class="wk-rail" id="wk-rail"></div></section>
<div class="find"><input id="q" type="search" placeholder="Search ${live.length} topics, like Nvidia, RBI or IPO…" aria-label="Search topics"></div>
<div class="chips" role="toolbar" aria-label="Filter topics"><button class="chip" data-f="all" aria-pressed="true">All<i>${live.length}</i></button><button class="chip" data-f="week" aria-pressed="false" hidden>✦ This week<i></i></button>${kinds.map(([k, n]) => `<button class="chip" data-f="${k}" aria-pressed="false">${esc(n)}<i>${live.filter((r) => (r.t.kind || 'topic') === k).length}</i></button>`).join('')}</div>
<h2 class="sr">All topics</h2><div class="grid hub">${live.map(card).join('')}</div><p class="empty">No topic matches that. Try another name.</p>`;
  return shell({ title, desc, url, ld: [crumbs('Topics', url)], body, hub: true });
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

// AI tracker pages (owner, 2026-12-27: "the latest ai models, how these models can be of use to them, what new tools are
// getting launched … refresh it daily … do SEO strongly on this"). Built on every deploy by tools/seo/build.mjs from
// ai/models.json and ai/launches.json (kept current by the morning edition run; spec in ai/README.md):
//   ai/index.html               hub: new this week + the latest model of every family
//   ai/latest-ai-models.html    "Latest AI models (<Month Year>)": each model, what's new, what it's good for, how to get it
//   ai/new-ai-tools.html        "New AI tools and models launched this week": the launches, newest first, by day
// `node tools/seo/ai.mjs --check` validates both data files (the routine runs it before committing).
import fs from 'node:fs';
import path from 'node:path';
import { shell as learnShell } from './learn.mjs';

const CANON = 'https://www.thehourbrief.com';
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pretty = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const short = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const monthYear = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const fitTitle = (t) => (t.length + 17 <= 65 ? `${t} | The Hour Brief` : t);
const fitDesc = (s) => (s.length <= 158 ? s : s.slice(0, 155).replace(/\s+\S*$/, '') + '…');
const list = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

export function loadAI(root) {
  const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(root, 'ai', f), 'utf8')); } catch { return null; } };
  const m = read('models.json') || {}, l = read('launches.json') || {};
  const models = (m.models || []).slice().sort((a, b) => (a.released < b.released ? 1 : -1));
  const items = (l.items || []).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { models, items, updated: [m.updated, l.updated].filter(Boolean).sort().pop() || '' };
}

// ---- validation (the routine must pass this before committing) ----
export function check(root) {
  const errs = [], { models, items } = loadAI(root);
  const url = (s) => s && typeof s.url === 'string' && /^https:\/\/[^\s]+$/.test(s.url) && typeof s.name === 'string' && s.name.trim();
  const txt = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !/[<>]|\*\*|\]\(/.test(v);
  // No rankings: leaderboard places and "best/ahead of" claims stay out of the visible text.
  const RANK = /\b(leaderboards?|rank(s|ed|ing)?|ahead of|best|#\s?1|number one|top[- ]ranked)\b/i;
  const ranky = (x, keys) => keys.filter((k) => [].concat(x[k] || []).some((v) => typeof v === 'string' && RANK.test(v)));
  const ids = new Set();
  models.forEach((x, i) => {
    const at = `models[${i}] ${x && x.name}`;
    if (!x || typeof x !== 'object') return errs.push(`${at}: not an object`);
    if (!/^[a-z0-9-]+$/.test(x.id || '')) errs.push(`${at}: id must be lowercase-hyphen`);
    if (ids.has(x.id)) errs.push(`${at}: duplicate id ${x.id}`); ids.add(x.id);
    for (const [k, max] of [['name', 60], ['maker', 40], ['type', 40], ['what', 280], ['access', 200]]) if (!txt(x[k], max)) errs.push(`${at}: ${k} missing or over ${max} chars`);
    if (!DAY.test(x.released || '')) errs.push(`${at}: released must be YYYY-MM-DD`);
    if (!Array.isArray(x.good_for) || x.good_for.length < 2 || x.good_for.length > 5 || !x.good_for.every((g) => txt(g, 90))) errs.push(`${at}: good_for needs 2-5 short uses`);
    if (typeof x.open !== 'boolean') errs.push(`${at}: open must be true or false`);
    if (!url(x.source)) errs.push(`${at}: source needs name and https url`);
    for (const k of ranky(x, ['name', 'what', 'good_for', 'access'])) errs.push(`${at}: ${k} reads like a ranking (no leaderboards or "best")`);
  });
  const seen = new Set();
  items.forEach((x, i) => {
    const at = `items[${i}] ${x && x.name}`;
    if (!x || typeof x !== 'object') return errs.push(`${at}: not an object`);
    if (!DAY.test(x.date || '')) errs.push(`${at}: date must be YYYY-MM-DD`);
    if (!['model', 'tool', 'feature'].includes(x.kind)) errs.push(`${at}: kind must be model, tool or feature`);
    for (const [k, max] of [['name', 70], ['maker', 40], ['what', 280], ['use', 160], ['access', 200]]) if (!txt(x[k], max)) errs.push(`${at}: ${k} missing or over ${max} chars`);
    if (x.use && !/^Use it to /.test(x.use)) errs.push(`${at}: use must start with "Use it to "`);
    if (!url(x.source)) errs.push(`${at}: source needs name and https url`);
    if (x.story != null && !/^\d{4}-\d{2}-\d{2}#[a-z]+-\d+$/.test(x.story)) errs.push(`${at}: story must look like 2026-12-26#ai-3`);
    for (const k of ranky(x, ['name', 'what', 'use', 'access'])) errs.push(`${at}: ${k} reads like a ranking (no leaderboards or "best")`);
    const key = `${String(x.name).toLowerCase()}|${String(x.maker).toLowerCase()}`;
    if (seen.has(key)) errs.push(`${at}: duplicate`); seen.add(key);
  });
  return errs;
}

// ---- pages ----
const CTA = `<section class="ln-cta"><b>New in AI, every morning</b><p>The Hour Brief tracks the AI models and tools that actually launched, what each is good for, and how to try it, alongside the day's AI, business and market news. Free.</p>
<div class="ln-cta-row"><a class="ln-btn" href="/app?src=ai-tracker">Get the app</a><a class="ln-alt ln-btn" href="/index.html?src=ai-tracker">Read today’s brief</a></div></section>`;
const NOTE = `<p class="ln-note">Compiled by The Hour Brief’s AI editor from each maker’s own announcement or a named news report, linked on every entry. Benchmarks and claims are the makers’ own. Nothing here is a ranking or a paid placement.</p>`;
function shell(o) {
  return learnShell({ title: fitTitle(o.title), description: fitDesc(o.desc), url: o.url, ld: o.ld, type: 'website', section: 'ai', noindex: o.noindex, main: `${o.body}\n${CTA}\n${NOTE}` });
}
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const faqHtml = (faq) => `<section class="ln-faq"><h2>Questions people ask</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
const src = (s) => `<p class="src">Source: <a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></p>`;

function modelLi(m, h = 'h3') {
  return `<li class="s" id="${esc(m.id)}"><span class="lane">${esc(m.type)} · ${esc(m.maker)} · released ${esc(pretty(m.released))}${m.open ? ' · open weights' : ''}</span>
<${h}>${esc(m.name)}</${h}><p class="take">${esc(m.what)}</p>
<p><b>Good for:</b></p><ul>${m.good_for.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
<p><b>How to use it:</b> ${esc(m.access)}</p>${src(m.source)}</li>`;
}
function launchLi(x) {
  const story = x.story ? (() => { const [d, id] = x.story.split('#'); return ` · <a href="/archive/${d}.html#${esc(id)}">Our story</a>`; })() : '';
  return `<li class="s"><span class="lane">${x.kind === 'model' ? 'New model' : x.kind === 'tool' ? 'New tool' : 'New feature'} · ${esc(x.maker)} · ${esc(pretty(x.date))}</span>
<h3>${esc(x.name)}</h3><p>${esc(x.what)}</p><p class="take">${esc(x.use)}</p><p><b>How to get it:</b> ${esc(x.access)}</p>
<p class="src">Source: <a href="${esc(x.source.url)}" target="_blank" rel="noopener">${esc(x.source.name)}</a>${story}</p></li>`;
}
const freeOnes = (models) => models.filter((m) => /\bfree\b/i.test(m.access)).map((m) => m.name);

export function aiPages(data) {
  const { models, items, updated } = data;
  const upd = updated || (items[0] && items[0].date) || '';
  if (!upd) return [];
  const thin = models.length < 3 && items.length < 3;
  const pages = [];
  const week = items.filter((x) => x.date >= daysBefore(upd, 7));
  const month = items.filter((x) => x.date >= daysBefore(upd, 30));

  // 1. Latest AI models
  {
    const url = `${CANON}/ai/latest-ai-models.html`;
    const newest = models.slice(0, 5);
    const title = `Latest AI models (${monthYear(upd)}): what’s new and what each is good for`;
    const desc = `The newest AI models from ${list([...new Set(models.map((m) => m.maker))].slice(0, 5))} and more, as of ${pretty(upd)}: what changed, what each is good for, and how to use it. Updated daily.`;
    const answer = newest.length ? `As of ${pretty(upd)}, the newest AI models are ${list(newest.map((m) => `${m.name} (${m.maker}, ${short(m.released)})`))}.` : '';
    const makers = [...new Map(models.map((m) => [m.maker, m])).values()].slice(0, 8);
    const free = freeOnes(models);
    const faq = [
      ...makers.map((m) => [`What is the latest ${m.maker} AI model?`, `As of ${pretty(upd)}, it is ${m.name}, released on ${pretty(m.released)}. ${m.what}`]),
      ...(free.length ? [['Which of the latest AI models can I use for free?', `As of ${pretty(upd)}, ${list(free.slice(0, 8))} can be tried free, usually with daily limits. Paid plans and API access cost extra; each entry above says how.`]] : []),
      ['How often is this list updated?', 'Every morning, with the daily edition. When a newer model in a family is released, it replaces the older one here and appears on the new AI tools page.'],
    ];
    const body = `<nav class="ln-crumbs"><a href="/">The Hour Brief</a> › <a href="/ai/">AI tracker</a> › Latest AI models</nav>
<p class="ln-kick">AI tracker · updated ${esc(pretty(upd))}</p>
<h1>The latest AI models, and what each one is good for</h1>
<p class="ln-lede">The newest model from each major AI family, newest first: what changed, things you can use it for, and how to try it.</p>
${answer ? `<div class="ln-answer"><b>In short</b><p>${esc(answer)}</p></div>` : ''}
<ul class="s">${models.map((m) => modelLi(m)).join('\n')}</ul>
${month.length ? `<p class="more"><a href="/ai/new-ai-tools.html">New AI tools and models launched this month →</a></p>` : ''}
${faqHtml(faq)}`;
    pages.push({ rel: 'ai/latest-ai-models.html', url, date: upd, html: shell({ title, desc, url, body, noindex: models.length < 3, ld: [
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, url, inLanguage: 'en-IN', dateModified: upd,
        mainEntity: { '@type': 'ItemList', itemListElement: models.map((m, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'SoftwareApplication', name: m.name, applicationCategory: 'AI model', author: { '@type': 'Organization', name: m.maker }, datePublished: m.released, url: m.source.url } })) } },
      crumbs([['The Hour Brief', CANON + '/'], ['AI tracker', CANON + '/ai/'], ['Latest AI models', url]]), faqLd(faq)] }) });
  }

  // 2. New AI tools (the launches)
  {
    const url = `${CANON}/ai/new-ai-tools.html`;
    const shown = month.length ? month : items.slice(0, 30);
    const from = shown.length ? shown[shown.length - 1].date : upd;
    const title = `New AI tools and models launched this week (${short(daysBefore(upd, 6))}–${short(upd)})`;
    const desc = `${week.length || shown.length} new AI tools, models and features that actually launched, newest first, as of ${pretty(upd)}: what each does, what you can use it for, how to get it.`;
    const answer = week.length ? `In the week to ${pretty(upd)}, ${week.length} AI launches went live, including ${list(week.slice(0, 3).map((x) => `${x.name} from ${x.maker}`))}.` : '';
    const byDay = [];
    for (const x of shown) { const g = byDay[byDay.length - 1]; if (g && g.d === x.date) g.items.push(x); else byDay.push({ d: x.date, items: [x] }); }
    const faq = [
      ...(week.length ? [['What new AI tools launched this week?', `${answer} Each entry above says what it does, what you can use it for and how to get it.`]] : []),
      ['What counts as a launch here?', 'Only things people can use today: a new model, app, agent or feature that is live, with a link to the maker’s announcement or a named news report. Announcements, waitlists and rumours are left out.'],
      ['How often is this page updated?', 'Every morning, with the daily edition.'],
    ];
    const body = `<nav class="ln-crumbs"><a href="/">The Hour Brief</a> › <a href="/ai/">AI tracker</a> › New AI tools</nav>
<p class="ln-kick">AI tracker · updated ${esc(pretty(upd))}</p>
<h1>New AI tools and models launched this week</h1>
<p class="ln-lede">What actually went live, newest first: what it does, one thing you can use it for, and how to get it. Since ${esc(pretty(from))}.</p>
${answer ? `<div class="ln-answer"><b>This week</b><p>${esc(answer)}</p></div>` : ''}
${byDay.map((g) => `<h2 class="day">${esc(pretty(g.d))}</h2><ul class="s">${g.items.map(launchLi).join('\n')}</ul>`).join('\n')}
<p class="more"><a href="/ai/latest-ai-models.html">The latest model of every AI family →</a></p>
${faqHtml(faq)}`;
    pages.push({ rel: 'ai/new-ai-tools.html', url, date: upd, html: shell({ title, desc, url, body, noindex: shown.length < 3, ld: [
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, url, inLanguage: 'en-IN', dateModified: upd,
        mainEntity: { '@type': 'ItemList', itemListElement: shown.slice(0, 30).map((x, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'SoftwareApplication', name: x.name, applicationCategory: x.kind === 'model' ? 'AI model' : 'AI tool', author: { '@type': 'Organization', name: x.maker }, datePublished: x.date, url: x.source.url } })) } },
      crumbs([['The Hour Brief', CANON + '/'], ['AI tracker', CANON + '/ai/'], ['New AI tools', url]]), faqLd(faq)] }) });
  }

  // 3. Hub
  {
    const url = `${CANON}/ai/`;
    const title = `AI tracker: latest AI models and new AI tools, updated daily`;
    const desc = `Which AI models are the newest, what you can use them for, and which AI tools launched this week. Sourced and updated every morning by The Hour Brief (${pretty(upd)}).`;
    const body = `<nav class="ln-crumbs"><a href="/">The Hour Brief</a> › AI tracker</nav>
<p class="ln-kick">Updated ${esc(pretty(upd))}</p>
<h1>AI tracker: the latest AI models and new AI tools</h1>
<p class="ln-lede">Three things most people want to know about AI, kept current every morning: which models are the latest, what you can use them for, and which new tools just launched.</p>
<h2>New this week</h2>
${week.length ? `<ul class="s">${week.slice(0, 6).map(launchLi).join('\n')}</ul>` : '<p class="meta">Nothing new went live this week. The latest launches are on the <a href="/ai/new-ai-tools.html">new AI tools page</a>.</p>'}
<p class="more"><a href="/ai/new-ai-tools.html">Every launch this month →</a></p>
<h2>The latest AI models</h2>
<ul class="s">${models.map((m) => `<li class="s"><span class="lane">${esc(m.type)} · ${esc(m.maker)} · ${esc(short(m.released))}</span><h3><a href="/ai/latest-ai-models.html#${esc(m.id)}">${esc(m.name)}</a></h3><p><b>Good for:</b> ${esc(m.good_for.slice(0, 3).join(' · '))}</p></li>`).join('\n')}</ul>
<p class="more"><a href="/ai/latest-ai-models.html">What’s new in each model and how to use it →</a></p>`;
    pages.push({ rel: 'ai/index.html', url, date: upd, html: shell({ title, desc, url, body, noindex: thin, ld: [
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description: desc, url, inLanguage: 'en-IN', dateModified: upd,
        hasPart: [{ '@type': 'WebPage', name: 'Latest AI models', url: CANON + '/ai/latest-ai-models.html' }, { '@type': 'WebPage', name: 'New AI tools this week', url: CANON + '/ai/new-ai-tools.html' }] },
      crumbs([['The Hour Brief', CANON + '/'], ['AI tracker', url]])] }) });
  }
  return thin ? pages.map((p) => ({ ...p, noindex: true })) : pages.map((p) => ({ ...p, noindex: /noindex/.test(p.html.slice(0, 3000)) }));
}
function daysBefore(d, n) { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - n); return t.toISOString().slice(0, 10); }

if (import.meta.url === `file://${process.argv[1]}` && process.argv.includes('--check')) {
  const root = path.resolve(import.meta.dirname, '../..');
  const errs = check(root), { models, items } = loadAI(root);
  if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
  console.log(`ai: OK (${models.length} models, ${items.length} launches)`);
}

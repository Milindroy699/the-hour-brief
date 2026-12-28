#!/usr/bin/env node
// What is trending right now, for the Learn writer (2026-12-25; owner: "if crude is trending, write on it").
// Runs daily from .github/workflows/trends.yml before the SEO writer routine (cloud routines can't fetch arbitrary
// hosts, so this job does the fetching and commits the result).
//
// Signals:
//   1. Google News India, Business + Technology top headlines: how many of today's top headlines mention each topic,
//      compared with that topic's own average over the last 7 runs (a crude spike shows even though crude is always
//      somewhere in the news).
//   2. Google Trends daily searches for India (only the business / markets / tech ones; most are cricket and films).
// Output: learn/trends.json (today's picks, read by the writer via learn/README.md › "Trending today") and
// learn/trends-history.json (per-topic counts for the baseline + which picks got an article).
//
// Usage: node tools/seo/trends.mjs            fetch + write
//        node tools/seo/trends.mjs --dry      fetch + print, write nothing
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'learn', 'trends.json');
const HIST = join(ROOT, 'learn', 'trends-history.json');
const DRY = process.argv.includes('--dry');
const UA = 'Mozilla/5.0 (compatible; HourBriefTrends/1.0)';
const FEEDS = {
  business: 'https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-IN&gl=IN&ceid=IN:en',
  tech: 'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en',
};
const TRENDS = 'https://trends.google.com/trending/rss?geo=IN';

// Topics the brief's readers search for when they move. label → regex over a headline / search.
const WATCH = [
  ['Crude oil', /\b(crude|brent|wti|opec\+?|oil prices?)\b/i, 'markets'],
  ['Gold price', /\bgold\b(?! medal| card| loan scheme)/i, 'markets'],
  ['Silver price', /\bsilver (price|rate|prices|rates|hits|falls|rises|jumps|surges)\b/i, 'markets'],
  ['Rupee', /\brupee\b|\binr\b/i, 'markets'],
  ['Sensex and Nifty', /\b(sensex|nifty|stock market|share market|dalal street)\b/i, 'markets'],
  ['RBI and repo rate', /\b(rbi|repo rate|monetary policy|mpc)\b/i, 'explainer'],
  ['Inflation', /\b(inflation|cpi|wpi)\b/i, 'explainer'],
  ['GDP and growth', /\bgdp\b|\beconomic growth\b/i, 'explainer'],
  ['Petrol and diesel prices', /\b(petrol|diesel|fuel price|lpg)\b/i, 'explainer'],
  ['IPOs', /\bipos?\b|\blisting gains?\b|\bgmp\b/i, 'markets'],
  ['SEBI', /\bsebi\b/i, 'explainer'],
  ['GST', /\bgst\b/i, 'explainer'],
  ['Income tax', /\bincome[- ]tax\b|\bitr\b|\btds\b/i, 'finance'],
  ['Union Budget', /\bbudget 20\d\d\b|\bunion budget\b/i, 'explainer'],
  ['US Fed', /\b(us )?fed(eral reserve)?\b(?! ?ex)|\bpowell\b|\bfomc\b/i, 'markets'],
  ['Tariffs and trade', /\btariffs?\b|\btrade (deal|war|pact|talks)\b/i, 'explainer'],
  ['Crypto', /\b(bitcoin|crypto|cryptocurrency|ethereum)\b/i, 'markets'],
  ['Foreign investors (FII)', /\b(fiis?|fpis?|foreign (portfolio )?investors)\b/i, 'markets'],
  ['Bond yields', /\bbond yields?\b|\bg-?sec\b/i, 'markets'],
  ['Layoffs', /\blayoffs?\b|\blaid off\b|\bjob cuts\b/i, 'explainer'],
  ['UPI and payments', /\bupi\b|\bnpci\b/i, 'explainer'],
  ['AI models', /\b(openai|chatgpt|gemini|anthropic|claude|llama|deepseek|grok|ai model|agi)\b/i, 'ai'],
  ['Chips and semiconductors', /\b(nvidia|semiconductors?|chips?maker|chips?)\b/i, 'ai'],
  ['Banking', /\b(bank (merger|fraud|breach|licen[cs]e)|npas?|deposit rates?)\b/i, 'explainer'],
];
const BIZ = /\b(stock|share|market|price|rate|bank|economy|economic|tax|ipo|fund|invest|crore|lakh|profit|loss|revenue|startup|company|ceo|deal|merger|oil|gold|rupee|rbi|sebi|tech|ai|app|phone|launch|iphone|google|apple|amazon|microsoft|tata|reliance|adani|infosys|tcs|budget|gst|salary|layoff|crypto|bitcoin)\b/i;
const STOP = new Set('The A An And Or Of In On At To For From By With As Is Are Was Were Be Will Why How What Who When Where This That These Those New Top Today Check Details Says Said Here Know India Indian Live Updates Latest News Report Reports After Over Amid Into Up Down Its It Than Their Not Big More Most All Year Day Week Month Dec Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov December January Q1 Q2 Q3 Q4 FY27 FY26 US UK Rs Mr Ms Watch Explained Video Photos Get Set Make'.split(' '));

const istDate = (d = new Date()) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
const TODAY = istDate();
const unesc = (s) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
const tag = (x, t) => { const m = x.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')); return m ? unesc(m[1]) : ''; };
const readJson = (p, dflt) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return dflt; } };
const traffic = (s) => { const m = String(s || '').match(/([\d.]+)\s*([KkMm]?)/); if (!m) return 0; return Math.round(+m[1] * (m[2].toUpperCase() === 'M' ? 1e6 : m[2].toUpperCase() === 'K' ? 1e3 : 1)); };

async function get(url) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/rss+xml,application/xml,text/xml' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.text();
    } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  return '';
}

function headlines(xml, feed) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const raw = tag(m[1], 'title'), source = tag(m[1], 'source');
    const title = source && raw.endsWith(' - ' + source) ? raw.slice(0, -(source.length + 3)) : raw.replace(/\s+-\s+[^-]+$/, '');
    return { title, source, url: tag(m[1], 'link'), feed };
  }).filter((h) => h.title);
}

function trendItems(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const it = m[1];
    const news = [...it.matchAll(/<ht:news_item>([\s\S]*?)<\/ht:news_item>/g)].map((n) => ({ title: tag(n[1], 'ht:news_item_title'), source: tag(n[1], 'ht:news_item_source'), url: tag(n[1], 'ht:news_item_url') }));
    return { query: tag(it, 'title'), traffic: traffic(tag(it, 'ht:approx_traffic')), news };
  }).filter((t) => t.query);
}

// Proper-noun phrases (companies, people, products) that several of today's top headlines share.
function phrases(list) {
  const seen = {};
  for (const h of list) {
    const words = h.title.replace(/[‘’“”"(),:;!?|]/g, ' ').split(/\s+/);
    const found = new Set();
    let run = [];
    const flush = () => { while (run.length && STOP.has(run[0])) run.shift(); while (run.length && STOP.has(run[run.length - 1])) run.pop(); if (run.length && run.join(' ').length >= 3) found.add(run.join(' ')); run = []; };
    words.forEach((w, i) => { if (/^[A-Z][A-Za-z0-9&.'-]*$/.test(w) && !(i === 0 && STOP.has(w))) run.push(w.replace(/['’]s$/, '')); else flush(); });
    flush();
    for (const p of found) (seen[p] = seen[p] || []).push(h);
  }
  return seen;
}

const hist = readJson(HIST, { days: {} });
const prevDays = Object.keys(hist.days).filter((d) => d < TODAY).sort().slice(-7);
const baseline = (key) => prevDays.length ? prevDays.reduce((n, d) => n + ((hist.days[d].counts || {})[key] || 0), 0) / prevDays.length : null;

const learnIdx = readJson(join(ROOT, 'learn', 'index.json'), []);
const recentLearn = (re, days) => {
  const since = istDate(new Date(Date.now() - days * 864e5));
  return learnIdx.filter((a) => (a.updated || a.date || '') >= since && re.test([a.title, a.keyword, a.description, (a.tags || []).join(' ')].join(' ')));
};

const [bxml, txml, gxml] = await Promise.all([get(FEEDS.business), get(FEEDS.tech), get(TRENDS)]);
const heads = [...headlines(bxml, 'business'), ...headlines(txml, 'tech')];
const trends = trendItems(gxml);
if (!heads.length && !trends.length) { console.error('trends: no feed answered; leaving yesterday’s file in place'); process.exit(DRY ? 0 : 1); }

const counts = {}, cands = [];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const trendHit = (re) => trends.filter((t) => re.test(t.query) || t.news.some((n) => re.test(n.title)));
const sources = (hs) => new Set(hs.map((h) => h.source)).size;

for (const [label, re, type] of WATCH) {
  const hs = heads.filter((h) => re.test(h.title));
  const key = 'w:' + label; counts[key] = hs.length;
  const th = trendHit(re);
  if (hs.length || th.length) cands.push({ topic: label, key, type, re, hs, th });
}
const ph = phrases(heads);
for (const [p, hs] of Object.entries(ph)) {
  if (sources(hs) < 3) continue;
  const re = new RegExp('\\b' + esc(p) + '\\b', 'i');
  if (cands.some((c) => c.re.test(p))) continue; // already a watch topic (e.g. "Sensex")
  const key = 'p:' + p.toLowerCase(); counts[key] = hs.length;
  cands.push({ topic: p, key, type: hs.some((h) => h.feed === 'tech') ? 'ai' : 'explainer', re, hs, th: trendHit(re) });
}
for (const t of trends) {
  const text = t.query + ' ' + t.news.map((n) => n.title).join(' ');
  if (!/[a-z]/i.test(t.query) || !BIZ.test(t.query) && !(t.traffic >= 1000 && BIZ.test(text))) continue;
  if (cands.some((c) => c.re.test(t.query))) continue;
  const re = new RegExp('\\b' + esc(t.query) + '\\b', 'i');
  cands.push({ topic: t.query, key: 't:' + t.query.toLowerCase(), type: 'explainer', re, hs: heads.filter((h) => re.test(h.title)), th: [t] });
}

const picks = cands.map((c) => {
  const n = c.hs.length, base = baseline(c.key), tr = c.th.reduce((m, t) => Math.max(m, t.traffic), 0);
  const rising = base == null ? n >= 4 : n >= 3 && n >= 2 * base + 1;
  const score = Math.round(n * 10 + (tr ? 10 * Math.log10(tr) : 0) + (rising ? 25 : 0));
  const strong = (rising && n >= 3) || tr >= 20000 || n >= 8;
  const why = [n ? n + ' of today’s top business/tech headlines' + (base != null ? ' (usual: ' + base.toFixed(1) + ')' : '') : '', tr ? 'Google Trends India: ' + tr.toLocaleString('en-IN') + '+ searches (“' + c.th[0].query + '”)' : '', rising ? 'rising' : ''].filter(Boolean).join(' · ');
  const covered = recentLearn(c.re, 7);
  const fresh = covered.find((a) => (a.updated || a.date) >= istDate(new Date(Date.now() - 2 * 864e5)));
  const action = fresh ? 'covered' : covered.length ? 'refresh' : 'write';
  const news = [...c.hs.map((h) => ({ title: h.title, source: h.source })), ...c.th.flatMap((t) => t.news)].filter((x, i, a) => x.title && a.findIndex((y) => y.title === x.title) === i).slice(0, 6);
  return { topic: c.topic, type: c.type, score, strong, rising, headlines: n, usual: base == null ? null : +base.toFixed(1), searches: tr || null, searchQuery: c.th[0] ? c.th[0].query : null, why, action, article: covered[0] ? covered[0].slug : null, news };
}).filter((p) => p.headlines >= 2 || p.searches).sort((a, b) => b.score - a.score).slice(0, 8);

// Did yesterday's picks get an article? (shown on Growth › SEO; that is how we learn whether trend pieces rank)
for (const d of prevDays.slice(-7)) {
  for (const p of hist.days[d].picks || []) {
    if (p.slug) continue;
    const re = new RegExp(p.topic.split(/\s+and\s+|\s+/).filter((w) => w.length > 2).map(esc).join('|'), 'i');
    const a = learnIdx.find((x) => (x.date === d || x.date === istDate(new Date(Date.parse(d) + 864e5)) || x.updated === d) && re.test([x.title, x.keyword].join(' ')));
    if (a) p.slug = a.slug;
  }
}

const out = {
  date: TODAY,
  generated: new Date().toISOString(),
  note: 'Read by the SEO writer (learn/README.md › Trending today). strong = rising against its own 7-day usual, big on Google Trends, or in 8+ top headlines. action: write (no Learn article in 7 days), refresh (one exists: update it), covered (written in the last 2 days).',
  sources: { headlines: heads.length, trends: trends.length, baselineDays: prevDays.length },
  picks,
  trends: trends.map((t) => ({ query: t.query, searches: t.traffic, business: BIZ.test(t.query + ' ' + t.news.map((n) => n.title).join(' ')) })),
};
hist.days[TODAY] = { counts, picks: picks.filter((p) => p.strong).map((p) => ({ topic: p.topic, score: p.score, action: p.action, slug: p.action === 'write' ? null : p.article })) };
for (const d of Object.keys(hist.days).sort().slice(0, -21)) delete hist.days[d];

if (DRY) { console.log(JSON.stringify({ ...out, picks: out.picks.map(({ news, ...p }) => ({ ...p, news: news.slice(0, 2) })) }, null, 2)); process.exit(0); }
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
writeFileSync(HIST, JSON.stringify(hist) + '\n');
console.log('trends: ' + heads.length + ' headlines, ' + trends.length + ' searches → ' + picks.length + ' picks (' + picks.filter((p) => p.strong).length + ' strong): ' + picks.slice(0, 4).map((p) => p.topic + ' ' + p.score + (p.strong ? '★' : '')).join(', '));

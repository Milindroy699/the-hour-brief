// SEO learning loop (2026-12-18). Reads Google Search Console numbers (api/track.js action=search, saved by the
// seo-signals workflow) and learn/index.json, scores what is working, and writes learn/signals.json, which the daily
// "SEO writer" routine reads before choosing what to write (learn/README.md › Learning loop). Each run also appends a
// snapshot to learn/signals-history.json so later runs see whether a page moved up or down after a change.
//   node tools/seo/signals.mjs <gsc.json>            (writes learn/signals.json + history)
//   node tools/seo/signals.mjs <gsc.json> --print    (prints the summary, writes nothing)
//
// The reward is "expected clicks": impressions weighted by how often a result at that position gets clicked. With few
// real clicks (a new site), it separates "shown on page 1" from "shown on page 8" far better than raw impressions.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const SITE = 'https://www.thehourbrief.com';
const file = process.argv[2];
const PRINT = process.argv.includes('--print');
if (!file) { console.error('usage: node tools/seo/signals.mjs <gsc.json> [--print]'); process.exit(1); }
const gsc = JSON.parse(fs.readFileSync(file, 'utf8'));
const read = (p, d) => { try { return JSON.parse(fs.readFileSync(path.join(root, p), 'utf8')); } catch (e) { return d; } };
const learn = read('learn/index.json', []);
const histPath = 'learn/signals-history.json';
const history = read(histPath, []);

// Typical click-through by position (rounded industry averages; only the shape matters here).
const CTR = [0, 0.28, 0.15, 0.1, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02, 0.018];
const ctr = (pos) => (pos <= 10 ? CTR[Math.max(1, Math.round(pos))] : pos <= 20 ? 0.008 : pos <= 40 ? 0.002 : 0.0004);
const exp = (r) => r.imp * ctr(r.pos);
const r1 = (x) => Math.round(x * 10) / 10;
const r3 = (x) => Math.round(x * 1000) / 1000;

const bySlug = Object.fromEntries(learn.map((a) => [a.slug, a]));
function kind(url) {
  const p = url.replace(SITE, '').replace(/[?#].*$/, '');
  let m;
  if ((m = /^\/learn\/(.+)\.html$/.exec(p)) && bySlug[m[1]]) { const a = bySlug[m[1]]; return { group: 'learn', sub: a.type || 'learn', slug: a.slug, audience: a.audience || '' }; }
  if (/^\/learn\/?$/.test(p) || /^\/learn\/index\.html$/.test(p)) return { group: 'hub', sub: 'learn hub' };
  if (/^\/today\//.test(p)) return { group: 'today', sub: p.replace(/^\/today\/|\.html$/g, '') };
  if (/^\/topics\/./.test(p)) return { group: 'topics', sub: p.replace(/^\/topics\/|\.html$/g, '') };
  if (/^\/archive\/\d/.test(p)) return { group: 'editions', sub: 'past edition' };
  if (/^\/voices\/|^\/leaders/.test(p)) return { group: 'voices', sub: 'voices' };
  if (/^\/week/.test(p)) return { group: 'today', sub: 'week' };
  return { group: 'site', sub: p || '/' };
}
const agg = (rows) => {
  const imp = rows.reduce((n, r) => n + r.imp, 0), clk = rows.reduce((n, r) => n + r.clk, 0);
  const pos = imp ? rows.reduce((n, r) => n + r.pos * r.imp, 0) / imp : 0;
  const p1 = imp ? rows.filter((r) => r.pos <= 10).reduce((n, r) => n + r.imp, 0) / imp : 0;
  return { imp, clk, pos: r1(pos), page1: Math.round(100 * p1), expected: r3(rows.reduce((n, r) => n + exp(r), 0)) };
};

// 1. Pages, grouped by kind (what sort of page earns visibility)
const pages = (gsc.pages || []).map((r) => ({ ...r, ...kind(r.key) }));
const groups = {};
for (const r of pages) (groups[r.group] = groups[r.group] || []).push(r);
const byGroup = Object.entries(groups).map(([g, rows]) => ({ group: g, pages: rows.length, ...agg(rows) })).sort((a, b) => b.expected - a.expected);

// 2. Learn articles by type and by audience: the "arms" the writer chooses between
const learnRows = pages.filter((r) => r.group === 'learn');
const arm = (key) => {
  const t = {};
  for (const a of learn) { const k = a[key] || '-'; t[k] = t[k] || { [key]: k, articles: 0, shown: 0, rows: [] }; t[k].articles++; }
  for (const r of learnRows) { const a = bySlug[r.slug]; const k = (a && a[key]) || '-'; if (t[k]) { t[k].rows.push(r); t[k].shown++; } }
  return Object.values(t).map((x) => { const s = agg(x.rows); delete x.rows; return { ...x, ...s, perArticle: r3(s.expected / Math.max(1, x.articles)) }; })
    .sort((a, b) => b.perArticle - a.perArticle);
};
const byType = arm('type'), byAudience = arm('audience');

// 3. Fresh/dated searches vs evergreen ones (does freshness rank?)
const FRESH = /\b(today|latest|news|this week|yesterday|last 24 hours|live|results|announcement|announcements|20\d\d|january|february|march|april|may|june|july|august|september|october|november|december)\b/i;
const qs = gsc.queries || [];
const fresh = agg(qs.filter((q) => FRESH.test(q.key))), evergreen = agg(qs.filter((q) => !FRESH.test(q.key)));

// 4. Page-level detail with trend from the previous snapshot
const prev = history.length ? history[history.length - 1] : null;
const prevPos = (prev && prev.pages) || {};
const pairs = gsc.pairs || [];
const topQueries = (url) => pairs.filter((p) => p.page === url).sort((a, b) => b.imp - a.imp).slice(0, 6).map((p) => ({ q: p.key, imp: p.imp, pos: p.pos }));
const pageTable = pages.filter((r) => r.group !== 'site' || r.imp >= 3).sort((a, b) => exp(b) - exp(a)).slice(0, 40).map((r) => {
  const path_ = r.key.replace(SITE, '');
  const was = prevPos[path_];
  return { page: path_, group: r.group, sub: r.sub, imp: r.imp, clk: r.clk, pos: r.pos, expected: r3(exp(r)), was: was ? was.pos : null, moved: was ? r1(was.pos - r.pos) : null };
});

// 5. Refresh: pages Google already shows on pages 1-4 that a better answer could push up (striking distance)
const refresh = pages.filter((r) => ['learn', 'today', 'topics'].includes(r.group) && r.pos >= 5 && r.pos <= 40 && r.imp >= 3)
  .sort((a, b) => b.imp / b.pos - a.imp / a.pos).slice(0, 6)
  .map((r) => ({ page: r.key.replace(SITE, ''), group: r.group, slug: r.slug || null, imp: r.imp, pos: r.pos, queries: topQueries(r.key) }));

// 6. Gaps: searches we're shown for without a page made for them (new-article candidates)
const thisYear = new Date().getUTCFullYear();
const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !/^(the|and|for|what|how|why|with|are|does|news|today|latest|meaning|explained|role|definition|vs)$/.test(w));
const covered = learn.map((a) => new Set(words([a.keyword, a.title, ...(a.tags || [])].join(' '))));
const gaps = qs.filter((q) => {
  if (q.imp < 2 || q.pos <= 12) return false;
  const yrs = (q.key.match(/20\d\d/g) || []).map(Number);
  if (yrs.some((y) => y < thisYear)) return false;                     // searches for an old date: not worth a page
  const w = words(q.key);
  if (!w.length) return false;
  return !covered.some((set) => w.filter((x) => set.has(x)).length / w.length >= 0.6);
}).sort((a, b) => b.imp - a.imp).slice(0, 10).map((q) => ({ q: q.key, imp: q.imp, pos: q.pos }));

// 7. Plain-language lessons for the writer, derived from the numbers above (only when there is enough data)
const lessons = [];
const tot = agg(qs);
if (fresh.imp >= 10 && evergreen.imp >= 10) {
  if (fresh.pos + 10 < evergreen.pos) lessons.push(`Fresh, dated searches rank much better (average position ${fresh.pos}) than broad evergreen ones (${evergreen.pos}). Tie every article to this week's news, use dates and Indian specifics in the title and keyword, and avoid broad head terms big sites already own.`);
  else if (evergreen.pos + 10 < fresh.pos) lessons.push(`Evergreen searches rank better (average position ${evergreen.pos}) than news-dated ones (${fresh.pos}). Favour evergreen explainers and keep updating them.`);
}
const head = learnRows.filter((r) => r.imp >= 20 && r.pos > 50);
if (head.length) lessons.push(`Google shows ${head.map((r) => r.slug).join(', ')} often but on page 5 or later: the topic has demand but the search is too broad to win. Write narrower, India-specific versions (e.g. salary in India, interview questions, vs-comparisons) and link them to the broad article.`);
const today = byGroup.find((g) => g.group === 'today');
if (today && today.imp >= 10 && today.pos <= 20) lessons.push(`The "today" pages rank on page 1-2 (average position ${today.pos}). Link to them from every article (markets, AI, business, current affairs), and ask for more pages like them where searches show demand.`);
const topics = byGroup.find((g) => g.group === 'topics');
if (topics && topics.imp >= 5 && topics.pos <= 40) lessons.push(`Topic pages (companies, themes) rank around position ${topics.pos}. When an article covers a company or theme with a topic page, link it.`);
if (!lessons.length) lessons.push('Not enough search data yet for firm lessons. Keep the weekday plan, favour specific, dated, India-first topics, and keep linking the today and topic pages.');

// 8. The policy for the next articles: which types to do more of (exploit) while still trying the rest (explore)
const arms = byType.filter((a) => a.type !== '-');
const best = arms.filter((a) => a.shown > 0 && a.expected > 0).slice(0, 2).map((a) => a.type);
const untested = arms.filter((a) => a.shown === 0).map((a) => a.type);
const policy = {
  doMore: best,
  refreshEvery: 3,                       // one day in three, improve a refresh page instead of writing a new one
  explore: untested,
  note: 'Keep the weekday plan, but when a day allows a choice, pick a topic in a doMore type or from gaps; one day in three, if refresh has a candidate with 10+ impressions, revise it instead (set updated, add sections/FAQs answering its queries).',
};

// 9. Topic pages Google already shows that still have no evergreen "what to know" (tools/seo/topics.json › about, faq)
const topicDefs = read('tools/seo/topics.json', []);
const tdef = Object.fromEntries(topicDefs.map((t) => [t.slug, t]));
const stale = (d) => !d || (Date.now() - Date.parse(d)) / 864e5 > 45;
const topicsToStrengthen = pages.filter((r) => r.group === 'topics' && tdef[r.sub] && (!tdef[r.sub].about || stale(tdef[r.sub].aboutUpdated)))
  .sort((a, b) => b.imp / b.pos - a.imp / a.pos).slice(0, 5)
  .map((r) => ({ slug: r.sub, name: tdef[r.sub].name, imp: r.imp, pos: r.pos, queries: topQueries(r.key), hasAbout: !!tdef[r.sub].about }));

const out = {
  generated: new Date().toISOString().slice(0, 10),
  window: { start: gsc.start, end: gsc.end },
  totals: { ...tot, days: (gsc.daily || []).length },
  daily: (gsc.daily || []).map((d) => ({ date: d.key, imp: d.imp, clk: d.clk })),
  lessons, policy, refresh, gaps, topicsToStrengthen,
  fresh_vs_evergreen: { fresh, evergreen },
  groups: byGroup, learnByType: byType, learnByAudience: byAudience, pages: pageTable,
};

if (PRINT) { console.log(JSON.stringify({ lessons, policy, refresh, gaps, topicsToStrengthen, groups: byGroup, learnByType: byType, fresh_vs_evergreen: out.fresh_vs_evergreen }, null, 1)); process.exit(0); }
fs.writeFileSync(path.join(root, 'learn/signals.json'), JSON.stringify(out, null, 1) + '\n');
const snap = { date: out.generated, totals: out.totals, pages: Object.fromEntries(pageTable.map((p) => [p.page, { imp: p.imp, pos: p.pos }])) };
const h2 = history.filter((x) => x.date !== snap.date).concat([snap]).slice(-120);
fs.writeFileSync(path.join(root, histPath), JSON.stringify(h2) + '\n');
console.log(`learn/signals.json written: ${tot.imp} impressions, ${lessons.length} lessons, ${refresh.length} refresh, ${gaps.length} gaps`);

// Weekly (workflow topics.yml): finds names the last 60 days of editions keep putting in headlines that have no topic page
// yet, adds them to tools/seo/topics.json and writes a stub topics/<slug>.html (Vercel serves only files in git; the deploy
// build fills it). Run: node tools/seo/discover.mjs [--dry]
import fs from 'node:fs';
import path from 'node:path';
import { readEdition } from './build.mjs';
const root = path.resolve(import.meta.dirname, '../..');
const topics = JSON.parse(fs.readFileSync(path.join(root, 'tools/seo/topics.json'), 'utf8'));
const res = topics.map((t) => new RegExp(t.match, 'i'));
const STOP = new Set('The A An And Of In On For To With From India Indian US UK China Why How What New After Its As At By Is Are Sensex Nifty AI Q1 Q2 Q3 Q4 FY26 FY27 Bank Market Markets Stock Stocks Week Series GIFT Gift Rs Crore Lakh Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December'.split(' '));
const files = fs.readdirSync(path.join(root, 'archive')).filter((f) => /^\d{4}-\d{2}-\d{2}\.html$/.test(f)).sort().slice(-60);
const n = new Map();
for (const f of files) {
  const ed = readEdition(fs.readFileSync(path.join(root, 'archive', f), 'utf8'));
  const seen = new Set();
  for (const l of ed.lanes) for (const s of l.stories) for (const m of s.headline.matchAll(/\b([A-Z][a-zA-Z&.]+(?:\s+[A-Z][a-zA-Z&.]+){0,2})/g)) {
    const name = m[1].split(/\s+/).filter((w, i, a) => !(STOP.has(w) && (i === 0 || i === a.length - 1))).join(' ').replace(/[.]$/, '');
    if (!name || name.length < 3 || STOP.has(name) || seen.has(name) || res.some((r) => r.test(name))) continue;
    seen.add(name); n.set(name, (n.get(name) || 0) + 1);
  }
}
const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fresh = [...n].filter(([, c]) => c >= 4).sort((a, b) => b[1] - a[1]).slice(0, 5)
  .map(([name]) => ({ slug: slug(name), name, kind: 'topic', match: name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), added: new Date().toISOString().slice(0, 10) }))
  .filter((t) => t.slug && !topics.some((o) => o.slug === t.slug));
console.log(fresh.length ? `new topics: ${fresh.map((t) => t.name).join(', ')}` : 'no new topics');
if (fresh.length && !process.argv.includes('--dry')) {
  fs.writeFileSync(path.join(root, 'tools/seo/topics.json'), JSON.stringify([...topics, ...fresh], null, 2) + '\n');
  for (const t of fresh) fs.writeFileSync(path.join(root, `topics/${t.slug}.html`), `<!DOCTYPE html><html lang="en-IN"><head><meta charset="UTF-8"><title>${t.name} news | The Hour Brief</title><link rel="canonical" href="https://the-hour-brief.vercel.app/topics/${t.slug}.html"></head><body><p>${t.name} news: rebuilt on every deploy.</p></body></html>\n`);
}

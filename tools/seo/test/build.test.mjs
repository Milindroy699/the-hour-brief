// node --test tools/seo/test/  (no dependencies)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readEdition, stampHead, editionHead, homeHead, feedTimes, sitemap, build } from '../build.mjs';

const REPO = path.resolve(import.meta.dirname, '../../..');
const SCRIPT = path.join(REPO, 'tools/seo/build.mjs');
const latestFile = fs.readdirSync(path.join(REPO, 'archive')).filter((f) => /^\d{4}-\d{2}-\d{2}\.html$/.test(f)).sort().pop();
const latestHtml = fs.readFileSync(path.join(REPO, 'archive', latestFile), 'utf8');
const count = (s, needle) => s.split(needle).length - 1;
const headOf = (h) => h.slice(0, h.indexOf('</head>'));

test('reads date, number, the three sections and each story with its source', () => {
  const ed = readEdition(latestHtml);
  assert.equal(ed.date, latestFile.slice(0, 10));
  assert.ok(ed.number > 0);
  assert.deepEqual(ed.lanes.map((l) => l.id), ['ai', 'biz', 'mkt']);
  for (const l of ed.lanes) for (const s of l.stories) {
    assert.ok(s.headline && !/[<>]/.test(s.headline), `headline for ${s.id}`);
    assert.match(s.source, /^https?:\/\//, `source for ${s.id}`);
  }
});

test('an edition gets exactly one title, description, canonical and social card, and valid NewsArticle JSON-LD', () => {
  const out = headOf(stampHead(latestHtml, editionHead(readEdition(latestHtml))));
  for (const tag of ['<title>', 'name="description"', 'rel="canonical"', 'property="og:title"', 'property="og:image"', 'name="twitter:card"']) assert.equal(count(out, tag), 1, tag);
  assert.match(out, new RegExp(`rel="canonical" href="https://www.thehourbrief.com/archive/${latestFile}"`));
  const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(out)[1]);
  const art = ld['@graph'].find((n) => n['@type'] === 'NewsArticle');
  assert.ok(art.headline.length <= 110 && art.datePublished && art.citation.length > 0);
  assert.ok(!/<\/script/i.test(JSON.stringify(ld)));
});

test('stamping twice gives the same page (an edition copied from a stamped template is re-stamped cleanly)', () => {
  const lines = editionHead(readEdition(latestHtml));
  const once = stampHead(latestHtml, lines);
  assert.equal(stampHead(once, lines), once);
  const home = stampHead(once, homeHead());                     // the routine copies a stamped page and it gets the other role
  assert.equal(count(headOf(home), '<title>'), 1);
  assert.equal(count(headOf(home), 'rel="canonical"'), 1);
  assert.match(home, /rel="canonical" href="https:\/\/www.thehourbrief.com\/"/);
});

test('publication times come from feed.xml, falling back to 09:00 in India', () => {
  const t = feedTimes('<entry><link href="https://x/archive/2026-01-02.html"/><id>i</id><updated>2026-01-02T02:55:00Z</updated></entry>');
  assert.equal(t['2026-01-02'], '2026-01-02T02:55:00Z');
  const sm = sitemap([{ date: '2026-01-02', lead: 'A' }, { date: '2026-01-03', lead: 'B & C' }], { times: t, now: new Date('2026-01-03T12:00:00Z') });
  assert.match(sm, /archive\/2026-01-02\.html<\/loc><lastmod>2026-01-02T02:55:00Z/);
  assert.match(sm, /archive\/2026-01-03\.html<\/loc><lastmod>2026-01-03T03:30:00Z/);
  assert.match(sm, /B &amp; C/);
});

// the Learn hub + its articles, when learn/index.json lists any (tools/seo/learn.mjs)
const learnUrls = (dir) => { try { const l = JSON.parse(fs.readFileSync(path.join(dir, 'learn/index.json'), 'utf8')); return l.length ? l.length + 1 : 0; } catch { return 0; } };
test('the whole site: every edition stamped with a unique title; sitemap, robots and llms.txt written', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-'));
  try {
    execFileSync('node', [SCRIPT, '--out', dir]);
    const eds = fs.readdirSync(path.join(dir, 'archive')).filter((f) => /^\d{4}-\d{2}-\d{2}\.html$/.test(f));
    const titles = new Set(eds.map((f) => /<title>(.*?)<\/title>/.exec(fs.readFileSync(path.join(dir, 'archive', f), 'utf8'))[1]));
    assert.equal(titles.size, eds.length, 'every edition has its own title');
    assert.equal(count(fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8'), '<url>'), eds.length + 2 + 8 + 4 + 1 + count(fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8'), '/topics/') + learnUrls(dir) + count(fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8'), '/voices/') + count(fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8'), '/ai/'));   // + week page + topic pages   // + the four today pages
    assert.match(fs.readFileSync(path.join(dir, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/www.thehourbrief.com\/sitemap.xml/);
    assert.match(fs.readFileSync(path.join(dir, 'llms.txt'), 'utf8'), /^# The Hour Brief\n/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('never edits the repository in place outside Vercel', () => {
  assert.throws(() => execFileSync('node', [SCRIPT], { env: { ...process.env, VERCEL: '' }, stdio: 'pipe' }), /status 2|Refusing/);
});

test('a page it cannot read is skipped, not fatal', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-'));
  try {
    fs.mkdirSync(path.join(dir, 'archive'));
    fs.writeFileSync(path.join(dir, 'archive', '2026-01-01.html'), '<html><head><title>x</title></head><body>no edition here</body></html>');
    const r = build(dir, { log: () => {} });
    assert.equal(r.skipped, 1);
    assert.ok(fs.existsSync(path.join(dir, 'sitemap.xml')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a "Corrected" note is read, moves dateModified, and appears in the corrections log', async () => {
  const { correctionsPage } = await import('../build.mjs');
  const note = '<p class="correction" data-corrected="2099-01-02"><strong>Corrected 2 Jan 2099:</strong> Nifty closed at 26,010, not 26,100.</p>';
  const html = latestHtml.replace('<p class="takeaway">', note + '\n<p class="takeaway">');
  const ed = readEdition(html);
  const fixed = ed.lanes.flatMap((l) => l.stories).filter((s) => s.corrections.length);
  assert.equal(fixed.length, 1);
  assert.deepEqual(fixed[0].corrections, [{ date: '2099-01-02', note: 'Nifty closed at 26,010, not 26,100.' }]);
  const head = stampHead(html, editionHead(ed));
  assert.match(head, /"dateModified":"2099-01-02"/);
  assert.match(head, /article:modified_time" content="2099-01-02"/);
  const about = fs.readFileSync(path.join(REPO, 'about.html'), 'utf8');
  const log = correctionsPage(about, [ed]);
  assert.match(log, /<title>Corrections — The Hour Brief<\/title>/);
  assert.match(log, new RegExp(`href="/archive/${ed.date}.html#${fixed[0].id}"`));
  assert.match(log, /Nifty closed at 26,010, not 26,100\./);
  assert.match(correctionsPage(about, [readEdition(latestHtml)]), /No corrections yet\./);
});

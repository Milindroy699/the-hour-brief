// Screenshots for the What's new tips (home.js tipsList; owner, 2026-12-27: "imagery or app screenshots to give context to
// what feature and where it sits"). WebKit iPhone, Day theme, the local site. Run: node tools/brand/tip-shots.mjs
import { webkit, devices } from 'playwright';
import path from 'node:path';
import { start } from '../browser-tests/static.mjs';
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '../../brand/tips');
const { server, url } = await start({ port: 8860 });
const b = await webkit.launch();
const SHOTS = {
  ai: async (p) => { await p.evaluate(() => document.querySelector('.hm-ring-newai').click()); },
  saved: async (p) => { await p.evaluate(() => window.HBYouGo('saved')); },
  audio: async (p) => { await p.evaluate(() => window.HBYouGo('episodes')); },
  word: async (p) => { await p.evaluate(() => { window.HBQuizTab('games'); setTimeout(() => window.HBGames.word(), 400); }); },
  sections: async (p) => { await p.evaluate(() => window.HBYouGo('sections')); },
  theme: async (p) => { await p.evaluate(() => window.HBYouGo('theme')); },
  gift: async (p) => { await p.evaluate(() => window.HBGift && window.HBGift.open()); },
  reminder: async (p) => { await p.evaluate(() => { const b = document.querySelector('.ab-you, [aria-label="You"]'); window.HBYouGo('nothing'); }); },
};
for (const [id, go] of Object.entries(SHOTS)) {
  if (process.argv[2] && process.argv[2] !== id) continue;
  const ctx = await b.newContext({ ...devices['iPhone 14 Pro'], deviceScaleFactor: 2 });
  await ctx.route(/clarity|\/api\//, (r) => r.fulfill({ status: 204, body: '' }));
  await ctx.addInitScript(() => { try {
    localStorage.setItem('hb-onb-v1', '1'); localStorage.setItem('hb-gift-last', String(Date.now())); localStorage.setItem('hb-night-asked', '2099-01-01');
    localStorage.setItem('hb-md-swiped', '1'); localStorage.setItem('hb-tips-seen-v1', '1'); localStorage.setItem('hb-theme-nudge-v1', '{"n":0}');
  } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(url + '/'); await p.waitForTimeout(3500);
  if (id === 'saved') await p.evaluate(() => {   // three of today's stories, two in folders
    const d = document.querySelector('[data-edition-date]').getAttribute('data-edition-date');
    const its = [...document.querySelectorAll('section.lane .item[data-story-id]')].slice(0, 3);
    localStorage.setItem('hb-saved-folders-v1', JSON.stringify([{ id: 'f1', n: 'Interview prep', t: 1 }, { id: 'f2', n: 'Ideas', t: 2 }]));
    localStorage.setItem('hb-saved-v1', JSON.stringify(its.map((it, n) => ({ k: d + '#' + it.dataset.storyId, d, id: it.dataset.storyId, h: it.querySelector('h3').textContent.trim(), t: Date.now() - n, ...(n < 2 ? { f: n ? 'f2' : 'f1' } : {}) }))));
  });
  await go(p); await p.waitForTimeout(1600);
  await p.screenshot({ path: path.join(OUT, `${id}.jpg`), type: 'jpeg', quality: 72 });
  console.log('shot', id);
  await ctx.close();
}
await b.close(); server.close();

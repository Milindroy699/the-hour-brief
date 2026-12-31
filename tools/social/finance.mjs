// The Finance Explained films (social/finance/films.json, README there): one a day in place of the evening quiz.
//   node finance.mjs --check             the list is sound (dates, lengths, words)
//   node finance.mjs --pages <folder>    writes <date>.json for today's and later films (what the app reads)
//   node finance.mjs --slugs             the slugs still to go out, one a line
//   node finance.mjs --other             the dates taken by another film of ours
// An entry with "store" (say "whatsnew/2027-01") is another film of ours, already on storage, that takes that day's 18:30 place
// (the What's new film; owner, 2027-01-01). It is posted the same way, but it is not in the app's Finance ring.
import fs from 'node:fs';
import path from 'node:path';

const FILE = path.resolve(import.meta.dirname, '../../social/finance/films.json');
export const films = () => JSON.parse(fs.readFileSync(FILE, 'utf8')).films;
export function filmFor(date) { try { return films().find((f) => f.date === date) || null; } catch (e) { console.warn(`finance films: ${e.message}`); return null; } }

export function check(list = films()) {
  const bad = [], seen = new Set();
  for (const f of list) {
    const no = (m) => bad.push(`${f.date} ${f.slug}: ${m}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date || '') || seen.has(f.date)) no('date missing or used twice');
    seen.add(f.date);
    if (!/^[a-z0-9-]+$/.test(f.slug || '') || seen.has(f.slug)) no('slug missing or used twice');
    seen.add(f.slug);
    if (!f.title || !f.x || !f.instagram || !f.youtube) { no('words missing'); continue; }
    if (f.instagram.length > 2150 || (f.instagram.match(/#\w+/g) || []).length > 30) no('Instagram caption too long');
    if (f.youtube.title.length > 100 || f.youtube.description.length > 4800 || /[<>]/.test(f.youtube.title + f.youtube.description)) no('YouTube will not take this title or description');
    if (f.x.length > 240) no(`X text is ${f.x.length} characters`);
    if (f.store && !/^[a-z]+\/[a-z0-9-]+$/.test(f.store)) no('store must look like whatsnew/2027-01');
    if ((!f.store && (!/not financial advice/i.test(f.instagram) || !/not financial advice/i.test(f.youtube.description))) || !/made with AI/.test(f.instagram)) no('the advice or AI line is missing');
  }
  return bad;
}

// evening.mp4, evening.jpg and evening.json, as the quiz makes them: the rest of instagram.yml does not change
export async function makeFilmEvening(f, dir, base, get = fetch) {
  const take = async (name, min) => {
    const r = await get(`${base}/${name}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    const b = Buffer.from(await r.arrayBuffer());
    if (b.length < min) throw new Error(`${name}: only ${b.length} bytes`);
    return b;
  };
  const at = f.store || `finance/${f.slug}`, [mp4, jpg] = await Promise.all([take(`${at}.mp4`, 1e6), take(`${at}.jpg`, 1e4)]);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'evening.mp4'), mp4);
  fs.writeFileSync(path.join(dir, 'evening.jpg'), jpg);
  const meta = { v: 2, kind: 'evening', type: 'finance', film: f.slug, title: f.title, date: f.date, style: f.store ? 'whatsnew' : 'finance', styleName: f.store ? 'What’s new film' : 'Finance film', video: 'evening.mp4', image: 'evening.jpg', question: null, caption: f.instagram, x: f.x, youtube: f.youtube, madeAt: new Date().toISOString() };
  fs.writeFileSync(path.join(dir, 'evening.json'), JSON.stringify(meta, null, 1));
  console.log(`the evening post for ${f.date} is the ${f.store ? 'What’s new' : 'finance'} film "${f.title}"`);
  return meta;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const bad = check(); if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
  const today = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10), all = films().filter((f) => f.date >= today), left = all.filter((f) => !f.store);
  if (process.argv[2] === '--slugs') console.log(left.map((f) => f.slug).join('\n'));
  else if (process.argv[2] === '--other') console.log(all.filter((f) => f.store).map((f) => f.date).join('\n'));
  else if (process.argv[2] === '--pages') {
    const d = process.argv[3]; fs.mkdirSync(d, { recursive: true });
    for (const f of left) fs.writeFileSync(path.join(d, `${f.date}.json`), JSON.stringify({ date: f.date, title: f.title, app: `finance/${f.slug}-app.mp4`, cover: `finance/${f.slug}.jpg` }));
  } else console.log(`${films().length} films, all fine; ${all.length} still to go out`);
}

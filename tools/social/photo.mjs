// Real pictures for the story slides (owner, 2026-11-26: "showing the brand or the person … like Audiline"). Only freely
// licensed photos, from the lead image of the subject's English Wikipedia article (Wikimedia Commons), each shown with its
// credit and licence on the slide; never news-agency photos (their photographers own them) and never AI likenesses of real
// people. No free photo: the story keeps its illustration.
//   entityFor(story)   the main person or company in a story (the Workers AI model), as a Wikipedia article title
//   freePhoto(title)   { url, buf, credit, license, page } or null
const UA = 'TheHourBrief/1.0 (https://www.thehourbrief.com/contact.html)';
const FREE = /^(cc0|cc[ -]by(-sa)?([ -][\d.]+)?|public domain|pd\b|pd-|godl)/i;   // GODL-India: India's open government licence

async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// Is the Wikipedia page we landed on really the person or brand asked for? "Acko" (the insurer) forwards to the city of Acre in
// Israel, and the story carried a photo of its harbour (2026-12-31); "Apple" is a fruit. A forward to a page that shares no word
// with the name, or a page about a place, a plant, an animal or a name, is refused: the story keeps its illustration.
const THING = /^((an?|the|[\w-]+) ){0,3}(city|town|village|municipality|district|state|country|river|lake|mountain|island|region|fruit|plant|tree|animal|bird|fish|species|genus|family|surname|name|deity|goddess|god|planet|metal|element|word)\b( (in|of|on|that|from|grown|and|with)\b|$|,)/i;
const words = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !['the', 'of', 'and', 'inc', 'ltd', 'company', 'limited'].includes(w));
export function rightPage(asked, sum) {
  const got = words(sum.title);
  if (!words(asked).some((w) => got.some((g) => g === w || (w.length > 3 && g.startsWith(w)) || (g.length > 3 && w.startsWith(g))))) return false;
  return !THING.test(String(sum.description || ''));
}

// check: the title came from entityFor or brandFor, so the page must be a person or a brand (not for the day's word)
export async function freePhoto(title, { check = false } = {}) {
  if (!title) return null;
  let sum;
  try { sum = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`); } catch (e) { return null; }
  if (!sum || sum.type === 'disambiguation' || !sum.originalimage || !sum.originalimage.source) return null;
  if (check && !rightPage(title, sum)) { console.warn(`photo: "${title}" leads to "${sum.title}" (${sum.description || 'no description'}): not used`); return null; }
  // the file's own name: Wikipedia may hand back a thumbnail address (/commons/thumb/e/eb/<File>/3840px-thumbnail.jpg), whose
  // last segment is not the file (this missed most photos until 2026-11-29)
  const parts = new URL(sum.originalimage.source).pathname.split('/'), ti = parts.indexOf('thumb');
  const file = decodeURIComponent(ti >= 0 && parts[ti + 3] ? parts[ti + 3] : parts[parts.length - 1]);
  if (!/\.(jpe?g)$/i.test(file)) return null;                       // photos only (logos are SVG/PNG and read poorly this big)
  if (sum.originalimage.width < 500 || sum.originalimage.height < 500) return null;
  let info;
  try {
    const q = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=${encodeURIComponent('File:' + file)}&prop=imageinfo&iiprop=extmetadata|url&iiurlwidth=1080`);
    const page = Object.values((q.query && q.query.pages) || {})[0];
    if (!page || page.missing !== undefined || !page.imageinfo) return null;   // not on Commons: a non-free (fair-use) file
    info = page.imageinfo[0];
  } catch (e) { return null; }
  const m = info.extmetadata || {};
  const license = strip(m.LicenseShortName && m.LicenseShortName.value);
  if (!FREE.test(license) || /non-free|fair use/i.test(license)) return null;
  const artist = strip(m.Artist && m.Artist.value).replace(/^(photo(graph(er)?)?|credit)(\s*by)?\s*:?\s*/i, '').slice(0, 60) || 'Unknown';
  const url = info.thumburl || info.url;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return { url, buf, license, artist, page: sum.content_urls && sum.content_urls.desktop && sum.content_urls.desktop.page, credit: `Photo: ${artist} / Wikimedia Commons, ${license}` };
  } catch (e) { return null; }
}

// The main person in a story, as the exact English Wikipedia title (or null). People only: for a company, Wikipedia's lead
// picture is often an office building or a logo, which would mislead or read poorly, so companies keep their illustration. Asks the same Workers AI model as the picture ideas.
export async function entityFor(story) {
  const token = process.env.CLOUDFLARE_API_TOKEN, account = process.env.CLOUDFLARE_ACCOUNT_ID || process.env.R2_ACCOUNT_ID;
  if (!token || !account) return null;
  for (const model of ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct']) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ max_tokens: 60, temperature: 0, messages: [
          { role: 'system', content: 'You name the one real, well-known PERSON a news headline is about, as the exact title of their English Wikipedia article (for example "Jensen Huang", "Sundar Pichai", "Nirmala Sitharaman"). Reply with only the title. Reply NONE if no single named person is central to the story (a company, a market, an index, a policy or a trend).' },
          { role: 'user', content: `Headline: ${story.head}\nWhy it matters: ${story.take || ''}` },
        ] }),
        signal: AbortSignal.timeout(20000),
      });
      const j = await r.json();
      const t = String((j.result && j.result.response) || '').split('\n')[0].replace(/^["'\s]+|["'.\s]+$/g, '');
      if (!t || /^none$/i.test(t) || t.length > 60) return null;
      return t;
    } catch (e) { /* the next model */ }
  }
  return null;
}

// The company or brand a story is about, as its English Wikipedia title (or null), for the app's story pictures (owner,
// 2026-11-29: "show the brand specific images ... like Audiline"). freePhoto only takes JPEG photographs, so a logo (SVG/PNG)
// is never used; what comes back is a free photo of the brand's product, store, plant or headquarters, credited on the card.
export async function brandFor(story) {
  const token = process.env.CLOUDFLARE_API_TOKEN, account = process.env.CLOUDFLARE_ACCOUNT_ID || process.env.R2_ACCOUNT_ID;
  if (!token || !account) return null;
  for (const model of ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct']) {
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ max_tokens: 60, temperature: 0, messages: [
          { role: 'system', content: 'You name the one real company, brand or product a news headline is mainly about, as the exact title of its English Wikipedia article (for example "Nvidia", "Ola Electric", "Tata Steel", "iPhone"). Reply with only the title. Reply NONE if the story is about a market index, an economy, a policy, a government or several companies equally.' },
          { role: 'user', content: `Headline: ${story.head}\nWhy it matters: ${story.take || ''}` },
        ] }),
        signal: AbortSignal.timeout(20000),
      });
      const j = await r.json();
      const t = String((j.result && j.result.response) || '').split('\n')[0].replace(/^["'\s]+|["'.\s]+$/g, '');
      if (!t || /^none$/i.test(t) || t.length > 60) return null;
      return t;
    } catch (e) { /* the next model */ }
  }
  return null;
}

if (process.argv[1] && process.argv[1].endsWith('photo.mjs') && process.argv[2]) {
  for (const t of process.argv.slice(2)) { const p = await freePhoto(t, { check: true }); console.log(t, '->', p ? `${p.credit} (${p.buf.length} bytes) ${p.url}` : 'no free photo'); }
}

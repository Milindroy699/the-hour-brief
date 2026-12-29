// Uploads one episode of a video series ("Finance Explained") to YouTube: the wide video, then the vertical Short that links to it.
//   node series.mjs social/series/<slug>.json <folder with the files> [--dry]
// Run by .github/workflows/youtube-series.yml, where the YouTube sign-in lives. A video whose title is already on the channel is
// not uploaded again. A "publishAt" time on wide or short keeps that video private until YouTube puts it out at that time. Adding to the playlist needs a sign-in with the "youtube" scope (youtube-auth.mjs asks for it from
// 2026-12-30); with the older one the video still goes up and the log says to add it by hand.
import fs from 'node:fs';
import path from 'node:path';

const env = (k) => (process.env[k] || '').trim();
const [file, dir] = process.argv.slice(2), dry = process.argv.includes('--dry');
const ep = JSON.parse(fs.readFileSync(file, 'utf8'));
let token = '';
async function api(p, { method = 'GET', body, base = 'https://www.googleapis.com/youtube/v3/' } = {}) {
  const r = await fetch(base + p, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${p.split('?')[0]}: ${r.status} ${(j.error && j.error.message) || ''}`.slice(0, 240));
  return j;
}
async function signIn() {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: env('YT_CLIENT_ID'), client_secret: env('YT_CLIENT_SECRET'), refresh_token: env('YT_REFRESH_TOKEN'), grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!j.access_token) throw new Error(`sign-in: ${j.error_description || j.error || r.status}`); token = j.access_token;
}
async function onChannel() {                                       // title -> id of the last 50 uploads
  const c = await api('channels?part=contentDetails&mine=true');
  const l = await api(`playlistItems?part=snippet&maxResults=50&playlistId=${c.items[0].contentDetails.relatedPlaylists.uploads}`);
  return new Map((l.items || []).map((x) => [x.snippet.title, x.snippet.resourceId.videoId]));
}
async function upload(v, description) {
  const data = fs.readFileSync(path.join(dir, v.file));
  const body = { snippet: { title: v.title, description, tags: ep.tags, categoryId: '27', defaultLanguage: 'en', defaultAudioLanguage: 'en' },
    status: { ...(v.publishAt ? { privacyStatus: 'private', publishAt: v.publishAt } : { privacyStatus: ep.privacy || 'public' }), selfDeclaredMadeForKids: false, containsSyntheticMedia: true, embeddable: true } };
  const s = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST', body: JSON.stringify(body),
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(data.length) } });
  const where = s.headers.get('location'); if (!s.ok || !where) throw new Error(`upload start: ${s.status} ${(await s.text()).slice(0, 240)}`);
  const p = await fetch(where, { method: 'PUT', headers: { 'Content-Type': 'video/mp4' }, body: data }), j = await p.json().catch(() => ({}));
  if (!p.ok || !j.id) throw new Error(`upload: ${p.status} ${JSON.stringify(j).slice(0, 240)}`);
  console.log(`${v.file}: uploaded, ${j.status && j.status.privacyStatus}, ${j.id}`); return j.id;
}

for (const k of ['wide', 'short']) {
  const v = ep[k], f = path.join(dir, v.file);
  if (!fs.existsSync(f) || fs.statSync(f).size < 1e6) throw new Error(`${v.file} is missing`);
  if (v.publishAt && !(Date.parse(v.publishAt) > Date.now() + 15 * 60e3)) throw new Error(`${k}: publishAt must be a time still to come`);
  if (v.title.length > 100 || v.description.length > 4800 || /[<>]/.test(v.title + v.description)) throw new Error(`${k}: YouTube will not take this title or description`);
}
const ask = process.argv.find((a) => a.startsWith('--status='));   // only read back how videos stand on YouTube: --status=id,id
if (ask) {
  await signIn();
  for (const v of (await api(`videos?part=snippet,status,processingDetails&id=${ask.slice(9)}`)).items || [])
    console.log(`STATUS ${v.id} ${v.status.privacyStatus}, goes out ${v.status.publishAt || 'not scheduled'}, ${v.status.uploadStatus}, AI label ${v.status.containsSyntheticMedia}, "${v.snippet.title}"`);
  process.exit(0);
}
if (dry) { console.log('dry run: files and words are fine'); process.exit(0); }
await signIn(); const have = await onChannel(), ids = {};
for (const k of ['wide', 'short']) {
  const v = ep[k]; ids[k] = have.get(v.title);
  if (ids[k]) console.log(`${v.file}: already on the channel, ${ids[k]}`);
  else ids[k] = await upload(v, v.description.replaceAll('{wide}', `https://youtu.be/${ids.wide}`));
}
if (ep.wide.thumbnail && !have.get(ep.wide.title)) try {
  const r = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${ids.wide}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/jpeg' }, body: fs.readFileSync(path.join(dir, ep.wide.thumbnail)) });
  console.log(r.ok ? 'cover picture set' : `::warning::cover picture not set: ${r.status} ${(await r.text()).replace(/\s+/g, ' ').slice(0, 200)}`);
} catch (e) { console.log(`::warning::cover picture not set: ${e.message}`); }
try {
  const l = await api('playlists?part=snippet&mine=true&maxResults=50'); let id = ((l.items || []).find((x) => x.snippet.title === ep.playlist.title) || {}).id;
  if (!id) id = (await api('playlists?part=snippet,status', { method: 'POST', body: { snippet: { title: ep.playlist.title, description: ep.playlist.description, defaultLanguage: 'en' }, status: { privacyStatus: 'public' } } })).id;
  const inIt = new Set(((await api(`playlistItems?part=snippet&maxResults=50&playlistId=${id}`)).items || []).map((x) => x.snippet.resourceId.videoId));
  for (const k of ['wide', 'short']) if (!inIt.has(ids[k])) await api('playlistItems?part=snippet', { method: 'POST', body: { snippet: { playlistId: id, resourceId: { kind: 'youtube#video', videoId: ids[k] } } } });
  console.log(`playlist "${ep.playlist.title}": https://www.youtube.com/playlist?list=${id}`);
} catch (e) { console.log(`::warning::playlist not done, add the videos by hand in YouTube Studio: ${e.message}`); }
for (const k of ['wide', 'short']) console.log(`RESULT ${k} https://youtu.be/${ids[k]}`);

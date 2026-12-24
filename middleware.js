// "/" on www.thehourbrief.com serves the landing page (landing.html); every other host and path is untouched (2026-12-13).
// A vercel.json rewrite can't do this: Vercel serves an existing file (index.html at "/") before applying rewrites.
// The apps load the-hour-brief.vercel.app, so they keep the edition at "/". Runs only for "/" (see config.matcher).
export const config = { matcher: '/' };

export default function middleware(request) {
  const url = new URL(request.url);
  const host = (request.headers.get('host') || url.host).toLowerCase();
  if (host !== 'www.thehourbrief.com' && host !== 'thehourbrief.com') return;   // carry on as normal
  // links into today's edition itself (2026-12-23): the quiz, the games, a league invite, the Brief. Shared quiz and game
  // links used to land on the landing page instead of the game they promised.
  const p = url.searchParams;
  if (p.has('quiz') || p.has('g') || p.has('join') || p.has('beat') || p.has('brief') || p.has('audio') || p.has('gift')) return;
  // X readers (/x -> /?src=x) get the global wording (landing-x.html, built from landing.html by tools/seo/build.mjs)
  url.pathname = url.searchParams.get('src') === 'x' ? '/landing-x.html' : '/landing.html';
  return new Response(null, { headers: { 'x-middleware-rewrite': url.toString() } });
}

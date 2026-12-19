// "/" on www.thehourbrief.com serves the landing page (landing.html); every other host and path is untouched (2026-12-13).
// A vercel.json rewrite can't do this: Vercel serves an existing file (index.html at "/") before applying rewrites.
// The apps load the-hour-brief.vercel.app, so they keep the edition at "/". Runs only for "/" (see config.matcher).
export const config = { matcher: '/' };

export default function middleware(request) {
  const url = new URL(request.url);
  const host = (request.headers.get('host') || url.host).toLowerCase();
  if (host !== 'www.thehourbrief.com' && host !== 'thehourbrief.com') return;   // carry on as normal
  // X readers (/x -> /?src=x) get the global wording (landing-x.html, built from landing.html by tools/seo/build.mjs)
  url.pathname = url.searchParams.get('src') === 'x' ? '/landing-x.html' : '/landing.html';
  return new Response(null, { headers: { 'x-middleware-rewrite': url.toString() } });
}

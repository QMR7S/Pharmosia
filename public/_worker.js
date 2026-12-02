/* pharmosia.pages.dev — one address for the official website and the platform (Cloudflare Pages advanced mode).
   /            the website (this Pages project's files)
   /app/ …      the platform and installable app        ┐
   /api/ …      the platform server                     │ passed unchanged to the platform Worker through the
   /control …   and the other platform pages            ┘ PLATFORM service binding (same address, same sign-in)
   /open        shortcut → /app/      /install → the website's install sheet
   Without the binding the platform paths answer 503 and the website keeps working. */
const PLATFORM = /^\/(app|api|control|account|studio|learn|support)(\/|$)|^\/codes\.js$/;
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/__binding-check') return new Response(JSON.stringify({ platform: !!(env.PLATFORM && typeof env.PLATFORM.fetch === 'function'), names: Object.keys(env).sort() }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (url.pathname === '/open' || url.pathname === '/open/') return Response.redirect(url.origin + '/app/', 302);
    if (url.pathname === '/install' || url.pathname === '/install/') return Response.redirect(url.origin + '/#install', 302);
    if (PLATFORM.test(url.pathname)) {
      if (!env.PLATFORM || typeof env.PLATFORM.fetch !== 'function') return new Response('المنصة غير متاحة مؤقتاً — The platform is temporarily unavailable.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '120', 'Cache-Control': 'no-store' } });
      return env.PLATFORM.fetch(req);
    }
    return env.ASSETS.fetch(req);
  }
};

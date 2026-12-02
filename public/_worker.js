/* pharmosia.pages.dev — one address for the official website and the platform (Cloudflare Pages advanced mode).
   /            the website (this Pages project's files)
   /app/ …      the platform and installable app        ┐
   /api/ …      the platform server                     │ passed unchanged to the platform Worker through the
   /control …   and the other platform pages            ┘ PLATFORM service binding (same address, same sign-in)
   /open        shortcut → /app/      /install → the website's install sheet
   Without the binding the platform paths answer 503 and the website keeps working. */
const PLATFORM = /^\/(app|api|control|account|studio|learn|support)(\/|$)|^\/codes\.js$/;
async function status(env) {
  const started = Date.now();
  let ok = false, code = 0, error = null;
  try {
    if (!env.PLATFORM) throw new Error('unbound');
    const res = await env.PLATFORM.fetch(new Request('https://pharmosia.pages.dev/api/health'));
    code = res.status; ok = res.ok; res.body?.cancel();
  } catch (e) { error = e && e.message === 'unbound' ? 'unbound' : 'unreachable'; }
  return new Response(JSON.stringify({ platform: { ok, status: code, ms: Date.now() - started, error }, checkedAt: new Date().toISOString() }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/__binding-check') return new Response(JSON.stringify({ platform: !!(env.PLATFORM && typeof env.PLATFORM.fetch === 'function'), names: Object.keys(env).sort() }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (url.pathname === '/open' || url.pathname === '/open/') return Response.redirect(url.origin + '/app/', 302);
    if (url.pathname === '/install' || url.pathname === '/install/') return Response.redirect(url.origin + '/#install', 302);
    if (url.pathname === '/api/status') return status(env);   // the website's live platform check
    if (PLATFORM.test(url.pathname)) {
      if (!env.PLATFORM || typeof env.PLATFORM.fetch !== 'function') return new Response('المنصة غير متاحة مؤقتاً — The platform is temporarily unavailable.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '120', 'Cache-Control': 'no-store' } });
      return env.PLATFORM.fetch(req);
    }
    return env.ASSETS.fetch(req);
  }
};

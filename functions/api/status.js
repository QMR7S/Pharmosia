// Cloudflare Pages Function: GET /api/status
// Measures the learning platform from Cloudflare's edge so the website can show a real, live status.
const PLATFORM = 'https://pharmosia-auth-preview.mahmoudqmr7s.workers.dev/app/';

export async function onRequestGet() {
  const started = Date.now();
  let ok = false, status = 0, error = null;
  try {
    const res = await fetch(PLATFORM, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'pharmosia-status/1.0' } });
    status = res.status;
    ok = status > 0 && status < 500;
    res.body?.cancel();
  } catch (e) {
    error = e?.name === 'TimeoutError' ? 'timeout' : 'unreachable';
  }
  return new Response(JSON.stringify({
    platform: { ok, status, ms: Date.now() - started, error },
    checkedAt: new Date().toISOString()
  }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}

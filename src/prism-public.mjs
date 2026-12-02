const headers = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
};
export function isPrismPublicPath(path) {
  return path === '/api/prism/content' || /^\/api\/prism\/(?:media\/[a-f0-9]{64}|legal\/[a-z0-9-]{1,63})$/.test(path);
}
export async function prismPublicResponse(request, env) {
  const url = new URL(request.url);
  if (env.PREVIEW_MODE !== 'true' || url.origin !== env.PUBLIC_ORIGIN) {
    return Response.json({ error: 'not_found' }, { status: 404, headers });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return Response.json({ error: 'method_not_allowed' }, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  }
  const fallback = () => url.pathname === '/api/prism/content'
    ? new Response(request.method === 'HEAD' ? null : '{"entries":[]}', { headers: { ...headers, 'Content-Type': 'application/json' } })
    : Response.json({ error: 'not_found' }, { status: 404, headers });
  if (!env.PRISM_PUBLISHED) return fallback();
  try {
    const upstream = await env.PRISM_PUBLISHED.fetch(new Request(url, { method: request.method }));
    if (upstream.status >= 500) return fallback();
    const response = new Response(upstream.body, upstream);
    for (const [name,value] of Object.entries(headers)) response.headers.set(name,value);
    return response;
  } catch {
    return fallback();
  }
}

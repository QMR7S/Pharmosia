import { isPrismPublicPath, prismPublicResponse } from '../../../src/prism-public.mjs';

const previewHost = /^(?:[a-f0-9]{8}|work-pharmosia-prism-v2)\.pharmosia\.pages\.dev$/;

export function onRequest({ request, env }) {
  const url = new URL(request.url);
  const allowed = url.protocol === 'https:' && url.port === '' && previewHost.test(url.hostname)
    && isPrismPublicPath(url.pathname);
  return prismPublicResponse(request, {
    PREVIEW_MODE: allowed ? 'true' : 'false',
    PUBLIC_ORIGIN: url.origin,
    PRISM_PUBLISHED: env.PRISM_PUBLISHED,
  });
}

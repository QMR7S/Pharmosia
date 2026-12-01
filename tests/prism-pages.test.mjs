import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { onRequest } from '../functions/api/prism/[[path]].js';

const preview = 'https://e9dcb7f1.pharmosia.pages.dev';
const alias = 'https://work-pharmosia-prism-v2.pharmosia.pages.dev';
const path = '/api/prism/content';
const send = (url, init, env = {}) => onRequest({ request: new Request(url, init), env });

test('Pages routes only Prism API, accepts known preview shapes, and supplies a credential-free fallback', async () => {
  const routes = JSON.parse(await readFile(new URL('../public/_routes.json', import.meta.url), 'utf8'));
  assert.deepEqual(routes, { version: 1, include: ['/api/prism/*'], exclude: [] });
  for (const host of [preview, alias]) {
    const response = await send(host + path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    assert.deepEqual(await response.json(), { entries: [] });
    assert.equal(await (await send(host + path, { method: 'HEAD' })).text(), '');
  }
  for (const unsafe of ['https://pharmosia.pages.dev', 'https://other.pharmosia.pages.dev',
    'https://e9dcb7f1.pharmosia.pages.dev.evil.invalid', 'http://e9dcb7f1.pharmosia.pages.dev',
    'https://e9dcb7f1.pharmosia.pages.dev:8443']) {
    assert.equal((await send(unsafe + path)).status, 404);
  }
  assert.equal((await send(preview + path, { method: 'POST' })).status, 405);
  assert.equal((await send(preview + '/api/prism/owner/session')).status, 404);
});

test('Pages passes only GET and HEAD without caller credentials to the published binding', async () => {
  const entries = [{ id: 'public-item' }];
  const headers = { cookie: 'private', authorization: 'Bearer private', 'cf-access-jwt-assertion': 'private' };
  const env = {
    PRISM_PUBLISHED: { async fetch(request) {
      assert.equal(request.url, preview + path);
      assert.equal(request.method, 'GET');
      assert.deepEqual([...request.headers], []);
      return Response.json({ entries }, { headers: { 'cache-control': 'public, max-age=3600' } });
    } },
  };
  const response = await send(preview + path, { headers }, env);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { entries });
  const denied = await send('https://pharmosia.pages.dev' + path, {}, env);
  assert.equal(denied.status, 404);
  env.PRISM_PUBLISHED.fetch = async () => { throw new Error('Unavailable service'); };
  assert.deepEqual(await (await send(preview + path, {}, env)).json(), { entries: [] });
});

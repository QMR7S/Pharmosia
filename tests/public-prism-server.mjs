import http from 'node:http';
import { readFile } from 'node:fs/promises';
import worker from '../src/worker.mjs';

const host = '127.0.0.1';
const port = Number(process.env.PHARMOSIA_TEST_PORT || 8765);
const origin = `http://${host}:${port}`;
let disconnect = false;
let priorWorker = false;
http.createServer(async (req, res) => {
  const testPath = new URL(req.url, origin);
  if (testPath.pathname.startsWith('/design-lock/')) {
    const path = testPath.pathname === '/design-lock/' ? '/design-lock/index.html' : testPath.pathname;
    const types = { html:'text/html', js:'text/javascript', css:'text/css', svg:'image/svg+xml', png:'image/png', woff2:'font/woff2' };
    const type = types[path.split('.').at(-1)];
    if (!type || !/^\/design-lock\/[a-zA-Z0-9/.-]+$/.test(path) || path.includes('..')) return res.writeHead(404).end();
    try {
      const body = await readFile(new URL('../public' + path, import.meta.url));
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      }).end(body);
    } catch { res.writeHead(404).end(); }
    return;
  }
  if (req.method === 'POST' && testPath.pathname === '/__prism_test_worker') {
    priorWorker = testPath.searchParams.get('version') === 'prior';
    res.writeHead(204).end();
    return;
  }
  if (req.method === 'POST' && testPath.pathname === '/__prism_test_network') {
    const state = testPath.searchParams.get('state');
    if (state !== 'online' && state !== 'offline') {
      res.writeHead(400).end();
      return;
    }
    disconnect = state === 'offline';
    res.writeHead(204).end();
    return;
  }
  if (disconnect) {
    req.socket.destroy();
    return;
  }
  const request = new Request(new URL(req.url, origin), { method: req.method, headers: req.headers });
  try {
    const response = await worker.fetch(request, { PREVIEW_MODE: 'true', PUBLIC_ORIGIN: origin });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (priorWorker && testPath.pathname === '/sw.js') {
      res.end((await response.text()).replace('pharmosia-public-prism-extended-v3', 'pharmosia-public-prism-fixture-prior'));
    } else {
      res.end(Buffer.from(await response.arrayBuffer()));
    }
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(port, host);

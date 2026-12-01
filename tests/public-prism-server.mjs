import http from 'node:http';
import worker from '../src/worker.mjs';

const host = '127.0.0.1';
const port = Number(process.env.PHARMOSIA_TEST_PORT || 8765);
const origin = `http://${host}:${port}`;
let disconnect = false;
let priorWorker = false;
http.createServer(async (req, res) => {
  const testPath = new URL(req.url, origin);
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

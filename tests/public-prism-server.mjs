import http from 'node:http';
import worker from '../src/worker.mjs';

const host = '127.0.0.1';
const port = Number(process.env.PHARMOSIA_TEST_PORT || 8765);
const origin = `http://${host}:${port}`;
http.createServer(async (req, res) => {
  const request = new Request(new URL(req.url, origin), { method: req.method, headers: req.headers });
  try {
    const response = await worker.fetch(request, { PREVIEW_MODE: 'true' });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
}).listen(port, host);

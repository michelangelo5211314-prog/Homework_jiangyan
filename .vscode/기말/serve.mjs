// Run with Node.js from VS Code. Preview listens only on this computer.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';

const files = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/style.css', 'style.css'],
  ['/art.js', 'art.js'],
  ['/sound.js', 'sound.js'],
  ['/app.js', 'app.js'],
  ['/vendor/p5.party-0.16.0.js', 'vendor/p5.party-0.16.0.js'],
  ['/assets/starry-night.jpg', 'assets/starry-night.jpg'],
  ['/assets/great-wave.jpg', 'assets/great-wave.jpg'],
  ['/assets/water-lilies.jpg', 'assets/water-lilies.jpg'],
]);
const types = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  jpg: 'image/jpeg',
};
const port = Number(process.argv[2] ?? 8000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('端口应为 1 到 65535 的整数。');

const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  let pathname;
  try {
    pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  } catch {
    response.writeHead(400).end();
    return;
  }
  const name = files.get(pathname);
  if (!name) {
    response.writeHead(404).end('Not found');
    return;
  }
  const file = new URL(name, import.meta.url);
  try {
    const metadata = await stat(file);
    response.writeHead(200, {
      'Content-Type': types[name.split('.').at(-1)],
      'Content-Length': metadata.size,
      'Cache-Control': 'no-store',
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(file)
      .on('error', () => response.destroy())
      .pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
});
server.listen(port, '127.0.0.1', () => console.log(`声画已启动 http://127.0.0.1:${port}`));

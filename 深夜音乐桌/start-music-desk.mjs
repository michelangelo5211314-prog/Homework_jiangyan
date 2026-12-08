import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const test = process.argv.includes('--test-page');
const open = process.argv.includes('--open') || test;
const port = Number(process.env.MUSIC_DESK_PORT ?? 47834);

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    let file = resolve(root, '.' + pathname);
    if ((file + sep) === root || file === root.slice(0, -1) || pathname.endsWith('/')) {
      file = resolve(file, 'index.html');
    }
    if (!file.startsWith(root)) {
      response.writeHead(403).end();
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) throw new Error('Not a file');
    response.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

function announce() {
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('Music Desk: ' + base);
  console.log('Hand test:  ' + new URL(encodeURIComponent('手势识别测试.html'), base).href);
  if (open) {
    const page = test ? encodeURIComponent('手势识别测试.html') : '';
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', base + page], { windowsHide: true, stdio: 'ignore' })
      .on('error', error => console.error(error.message));
  }
}

server.once('error', error => {
  if (error.code === 'EADDRINUSE') server.listen(0, '127.0.0.1');
  else throw error;
});
server.once('listening', announce);
server.listen(port, '127.0.0.1');

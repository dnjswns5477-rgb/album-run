import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const dirIdx = args.indexOf('--dir');
const portIdx = args.indexOf('--port');
const hostIdx = args.indexOf('--host');
const serveDir = path.resolve(rootDir, dirIdx >= 0 ? args[dirIdx + 1] : 'dist');
const port = Number(portIdx >= 0 ? args[portIdx + 1] : 4173);
const host = hostIdx >= 0 ? args[hostIdx + 1] : '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let relPath = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath);
  if (relPath.endsWith('/')) relPath += 'index.html';

  let filePath = path.join(serveDir, relPath);
  // Fallback to public/ when serving directly from project root during dev
  if (!fs.existsSync(filePath) && serveDir === rootDir) {
    const publicFallback = path.join(rootDir, 'public', relPath);
    if (fs.existsSync(publicFallback)) {
      filePath = publicFallback;
    }
  }

  if (!filePath.startsWith(serveDir) && !filePath.startsWith(path.join(rootDir, 'public'))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, host, () => {
  console.log(`ALBUM RUN server listening at http://${host === '0.0.0.0' ? 'localhost' : host}:${port} (serving ${path.relative(rootDir, serveDir) || '.'})`);
});

#!/usr/bin/env node

/*
 * Tiny static server for the already-built Preview bundle. It intentionally
 * has no bundler or file watching: GitHub builds the bundle, this process only
 * serves it over adb reverse to Pulse Preview on the connected device.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(process.env.PULSE_PREVIEW_DIR || 'preview-build');
const port = Number(process.env.PORT || 3000);
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
};

if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error(`[Pulse Preview] index.html ontbreekt in ${root}`);
  process.exit(1);
}

http.createServer((request, response) => {
  const rawPath = decodeURIComponent((request.url || '/').split('?')[0]);
  const relativePath = rawPath === '/' ? 'index.html' : rawPath.replace(/^\/+/, '');
  const candidate = path.resolve(root, relativePath);
  const isInsideRoot = candidate === root || candidate.startsWith(`${root}${path.sep}`);
  const filePath = isInsideRoot && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
    ? candidate
    : path.join(root, 'index.html');

  response.writeHead(200, {
    'Cache-Control': 'no-store',
    'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
  });
  fs.createReadStream(filePath).pipe(response);
}).listen(port, '127.0.0.1', () => {
  console.log(`[Pulse Preview] klaar op http://127.0.0.1:${port}`);
});

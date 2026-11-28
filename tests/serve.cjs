// Development preview only. The published application has no server code.
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '../docs');
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml', '.png':'image/png' };
http.createServer((req, res) => {
  let name;
  try { name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400).end(); return; }
  // Serve the same subpath used by GitHub project Pages.
  if (name.startsWith('/rf-barcode-generator/')) name = name.slice('/rf-barcode-generator'.length);
  if (name === '/') name = '/index.html';
  const target = path.resolve(root, '.' + name);
  if (!target.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(target, (error, bytes) => {
    if (error) { res.writeHead(404).end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'text/plain', 'Cache-Control':'no-store', 'Service-Worker-Allowed':'/rf-barcode-generator/' }); res.end(bytes);
  });
}).listen(4173, '127.0.0.1', () => console.log('Local: http://127.0.0.1:4173/rf-barcode-generator/'));

// Zero-dependency static file server for local dev and tests.
// Usage: node tools/serve.mjs [--port 8080] [--root .] [--base /games/teppan-chaos/]
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const port = Number(opt('port', process.env.PORT || 8080));
const root = resolve(opt('root', join(dirname(fileURLToPath(import.meta.url)), '..')));
let base = opt('base', '/');
if (!base.endsWith('/')) base += '/';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  try {
    let url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!url.startsWith(base)) {
      if (url === base.slice(0, -1)) { res.writeHead(301, { Location: base }); return res.end(); }
      res.writeHead(404); return res.end('not found');
    }
    url = url.slice(base.length - 1);
    let file = normalize(join(root, url));
    if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
    let st = await stat(file).catch(() => null);
    if (st && st.isDirectory()) { file = join(file, 'index.html'); st = await stat(file).catch(() => null); }
    if (!st) { res.writeHead(404); return res.end('not found'); }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch (e) {
    res.writeHead(500); res.end(String(e));
  }
});
server.listen(port, () => console.log(`Teppan Chaos dev server: http://localhost:${port}${base}`));

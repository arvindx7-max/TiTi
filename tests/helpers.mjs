import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { if (!process.env.PLAYWRIGHT_PATH) throw new Error('playwright not found: run npm install or set PLAYWRIGHT_PATH'); pw = require(process.env.PLAYWRIGHT_PATH); }
export const { chromium, webkit } = pw;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
export function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    }).listen(0, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}
export async function launch(kind = 'chromium') {
  const opts = kind === 'webkit' ? {} : { args: ['--no-sandbox'] };
  if (kind === 'chromium' && process.env.CHROME_PATH) opts.executablePath = process.env.CHROME_PATH;
  return (kind === 'webkit' ? webkit : chromium).launch(opts);
}
export const SIZES = [{ name: 'iphone', width: 390, height: 844 }, { name: 'macbook', width: 1470, height: 900 }];
export const SCHEMES = ['light', 'dark'];
export const ROOT_DIR = ROOT;

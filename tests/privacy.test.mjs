// Scans every tracked text file for personal data patterns. Patterns are generic; private terms are never written here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from './helpers.mjs';

const SKIP = new Set(['node_modules', '.git', 'test-results', 'img', 'icons', 'ocr', 'pdf']); // ocr/ holds bundled third-party reader files (checked below)
function walk(d, out = []) {
  for (const f of fs.readdirSync(d)) {
    if (SKIP.has(f)) continue;
    const p = path.join(d, f);
    fs.statSync(p).isDirectory() ? walk(p, out) : out.push(p);
  }
  return out;
}
const files = walk(ROOT_DIR).filter((f) => !f.endsWith('privacy.test.mjs') && !/\.(zip|png|webp)$/.test(f));
const RULES = [
  ['email other than example.com/org', /[A-Za-z0-9._%+-]+@(?!example\.(com|org))[A-Za-z0-9.-]+\.[a-z]{2,}/g],
  ['IBAN-like', /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}\b/g],
  ['local path', /\/(Users|home)\/[A-Za-z0-9._-]+\//g],
  ['private IP', /\b(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)\b/g],
  ['key or token', /(AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|sk-[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/g],
  ['phone number', /(?<![\d.])\+\d{1,3}[ -]?\d{2,4}[ -]?\d{3,}[ -]?\d{2,}/g]
];
test('no personal data patterns in source files', () => {
  const hits = [];
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8').replaceAll('example@domain.com', ''); // dummy address named in the mandate
    for (const [name, re] of RULES) { if (name === 'key or token' && /js[\\/]sync-config\.js$/.test(f)) continue; re.lastIndex = 0; let m; while ((m = re.exec(txt))) hits.push(`${path.relative(ROOT_DIR, f)}: ${name}`); }
  }
  assert.deepEqual(hits, []);
});
test('zip and config files are not in the repo folder', () => {
  const bad = fs.readdirSync(ROOT_DIR).filter((f) => /\.zip$|^config\.js$|^\.env/.test(f));
  assert.deepEqual(bad, []);
});

test('ocr folder holds only the known third-party reader files with their licences', () => {
  const have = fs.readdirSync(path.join(ROOT_DIR, 'ocr')).sort();
  assert.deepEqual(have, ['LICENSE-tesseract.js-core.txt', 'LICENSE-tesseract.js.txt', 'NOTICE.txt', 'deu.traineddata', 'tesseract-core-simd-lstm.wasm.js', 'tesseract.min.js', 'worker.min.js']);
});

test('pdf folder holds only the known third-party PDF.js files with their licence', () => {
  assert.deepEqual(fs.readdirSync(path.join(ROOT_DIR, 'pdf')).sort(), ['LICENSE-pdfjs.txt', 'NOTICE.txt', 'pdf.min.mjs', 'pdf.worker.min.mjs']);
});

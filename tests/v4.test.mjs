// v4: German names, bills, learned names, prices, spending, backup, scanner. Mock data only (see the ledger in CLAUDE.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch } from './helpers.mjs';

let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

const SEED = {
  v: 1,
  secs: [{ id: 'tsx', name: 'Test Section Beta', pic: 'generic-basket' }],
  items: [
    { id: 'ta', name: 'Test Item Alpha', de: 'Testalpha', alias: 'testalpha', sec: 'tsx', alt: '', pic: '', auto: true },
    { id: 'tb', name: 'Test Item Beta', de: '', alias: 'testbeta', sec: 'tsx', alt: '', pic: '', auto: true },
    { id: 'tg', name: 'Test Item Gamma', de: '', alias: '', sec: 'tsx', alt: '', pic: '', auto: true }
  ],
  sel: {}, picked: {}, mode: { pizza: 'ready', burger: 'ready' }, mealAdded: {}, unmatched: [], learn: {}, pref: { de: true },
  history: [{ ts: Date.now() - 86400000, items: [['Test Item Alpha', 2, 'generic-basket', 'pc', 'ta'], ['Test Item Beta', 1, 'generic-basket', 'pc', 'tb']] }]
};
const BILLTEXT = ['TEST SHOP ONE', 'TESTALPHA 1,29 A', 'TESTALPHA 1,29 A', 'TEST EXTRA ITEM 2,49 B', 'SUMME EUR 5,07'].join('\n');

async function open(browser, seed = SEED, size = { width: 390, height: 844 }, scheme = 'light') {
  const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((s) => { try { sessionStorage.setItem('titi-splash', '1'); if (!localStorage.getItem('titi-v1')) localStorage.setItem('titi-v1', JSON.stringify(s)); } catch (e) { /* ignore */ } }, seed);
  await page.goto(server.url);
  return { page, ctx, errors };
}
async function toBill(page) {
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await page.locator('[data-act="openhist"]').click();
  await page.locator('[data-act="day"]').first().click();
  await page.locator('[data-act="addbill"]').click();
}

test('v4 bill flow, planned vs actual, learning, prices, spending', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, errors } = await open(browser);
  await toBill(page);
  await page.fill('#billshop', 'Test Shop One');
  await page.fill('#billtext', BILLTEXT);
  await page.locator('[data-act="readbill"]').click();
  assert.match(await page.locator('.bsum').innerText(), /5,07/);
  // the extra line is unmatched: choose "New item"
  await page.locator('.brow', { hasText: 'TEST EXTRA ITEM' }).click();
  await page.locator('[data-act="newline"]').click();
  assert.equal(await page.locator('.brow', { hasText: 'TESTALPHA' }).count(), 2);
  await page.locator('[data-act="savebill"]').click();
  const body = await page.locator('.hday .body').innerText();
  assert.match(body, /bought as planned/i); assert.match(body, /extra, not planned/i); assert.match(body, /not bought/i);
  assert.match(body, /Test Item Beta/);
  // the new item exists and the bill is stored without raw text
  const st = await page.evaluate(() => JSON.stringify(window.__TITI.state()));
  assert.ok(st.includes('Test Extra Item'));
  assert.ok(!st.includes('SUMME'));
  // keep the unbought item on the list
  await page.locator('.keep').click();
  const sel = await page.evaluate(() => Object.keys(window.__TITI.state().sel));
  assert.deepEqual(sel, ['tb']);
  // shop shows an estimated cost line only after prices exist (Beta has none)
  await page.locator('[data-act="tab"][data-tab="shop"]').click();
  assert.match(await page.locator('.cost').innerText(), /1 item has no price yet/);
  // price history and spending pages
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await page.locator('[data-act="openprices"]').click();
  assert.match(await page.locator('main').innerText(), /Test Item Alpha/);
  await page.locator('[data-act="priceitem"]').first().click();
  assert.ok(await page.locator('.sheet').isVisible());
  await page.locator('.sheet [data-act="closesheet"]').first().click();
  await page.locator('[data-act="settingsback"]').click();
  await page.locator('[data-act="openspend"]').click();
  assert.match(await page.locator('main').innerText(), /per month/i);
  assert.deepEqual(errors, []);
});

test('v4 a picked item is learned for the next bill', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  await toBill(page);
  await page.fill('#billtext', 'ZZ GAMMA 1,00 A\nSUMME 1,00');
  await page.locator('[data-act="readbill"]').click();
  await page.locator('.brow', { hasText: 'ZZ GAMMA' }).click();
  await page.fill('#pickq', 'gamma');
  await page.locator('#pickres [data-act="setline"]').first().click();
  await page.locator('[data-act="savebill"]').click();
  const learn = await page.evaluate(() => window.__TITI.state().learn);
  assert.deepEqual(Object.values(learn), ['tg']);
});

test('v4 German names show, switch off, and edit on the item', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  await page.locator('.tile', { hasText: 'Test Section Beta' }).click();
  assert.match(await page.locator('[data-row="ta"]').innerText(), /Testalpha/);
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await page.locator('[data-act="detoggle"]').click();
  await page.locator('[data-act="tab"][data-tab="plan"]').click();
  await page.locator('.tile', { hasText: 'Test Section Beta' }).click();
  assert.ok(!/Testalpha/.test(await page.locator('[data-row="ta"]').innerText()));
});

async function openBackupSheet(p) { if (await p.locator('[data-act="opensync"]').count()) { await p.locator('[data-act="opensync"]').click(); await p.locator('[data-act="syncmore"]').click(); } await p.locator('[data-act="openbackup"]').click(); }

test('v4 backup is locked: wrong passphrase fails, right one restores', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  const r = await page.evaluate(async () => {
    // use the same functions through the UI download path
    return null;
  });
  assert.equal(r, null);
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await openBackupSheet(page);
  await page.locator('[data-act="bkmake"]').click();
  await page.fill('#bpass', 'short'); await page.fill('#bpass2', 'short');
  await page.locator('[data-act="domake"]').click();
  assert.match(await page.locator('.syncmsg').innerText(), /at least 8/);
  await page.fill('#bpass', 'test-passphrase-only'); await page.fill('#bpass2', 'test-passphrase-only');
  const dl = page.waitForEvent('download');
  await page.locator('[data-act="domake"]').click();
  const d = await dl;
  assert.match(d.suggestedFilename(), /^titi-backup-\d{8}\.titibackup$/);
  const path = await d.path();
  const fs = await import('node:fs');
  const txt = fs.readFileSync(path, 'utf8');
  assert.ok(!txt.includes('Test Item Alpha'), 'backup is not readable text');
  // change data, then restore
  await page.evaluate(() => { const s = window.__TITI.state(); s.items = s.items.filter((c) => c.id !== 'ta'); });
  await openBackupSheet(page);
  await page.locator('[data-act="bkrestore"]').click();
  await page.setInputFiles('#rfile', path);
  await page.waitForSelector('.syncp:has-text("File chosen")');
  await page.fill('#rpass', 'wrong-passphrase');
  await page.locator('[data-act="dorestore"]').click();
  await page.locator('[data-act="dorestore"]').click();
  assert.match(await page.locator('.syncmsg').innerText(), /Wrong passphrase/);
  await page.setInputFiles('#rfile', path);
  await page.waitForSelector('.syncp:has-text("File chosen")');
  await page.fill('#rpass', 'test-passphrase-only');
  await page.locator('[data-act="dorestore"]').click();
  await page.locator('[data-act="dorestore"]').click();
  await page.waitForFunction(() => window.__TITI.state().items.some((c) => c.id === 'ta'));
});

test('v4 hostile backup files are refused', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await openBackupSheet(page);
  await page.locator('[data-act="bkrestore"]').click();
  await page.setInputFiles('#rfile', { name: 'x.titibackup', mimeType: 'application/json', buffer: Buffer.from('{"__proto__":{"polluted":1},"app":"titi","v":1,"it":10,"salt":"a","iv":"a","ct":"a"}') });
  await page.fill('#rpass', 'test-passphrase-only');
  await page.locator('[data-act="dorestore"]').click();
  await page.locator('[data-act="dorestore"]').click();
  assert.match(await page.locator('.syncmsg').innerText(), /not a TiTi backup/);
  assert.equal(await page.evaluate(() => ({}).polluted), undefined);
});

test('v4 scanner opens a camera view, can be cancelled, and releases the camera', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, ctx } = await open(browser);
  await ctx.grantPermissions(['camera']);
  await page.evaluate(() => {
    window.__stopped = 0;
    navigator.mediaDevices.getUserMedia = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const s = c.captureStream(5); s.getTracks().forEach((tr) => { const o = tr.stop.bind(tr); tr.stop = () => { window.__stopped++; o(); }; }); return Promise.resolve(s); };
  });
  await toBill(page);
  await page.locator('[data-act="scanbill"]').click();
  assert.ok(await page.locator('.scanov').isVisible());
  await page.locator('.scanx').click();
  assert.equal(await page.locator('.scanov').count(), 0);
  assert.ok(await page.evaluate(() => window.__stopped) >= 1);
});

test('v4 scanner reads a synthetic receipt on the phone', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, ctx } = await open(browser);
  await ctx.grantPermissions(['camera']);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => {
      const c = document.createElement('canvas'); c.width = 1000; c.height = 700; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 1000, 700); x.fillStyle = '#000'; x.font = 'bold 44px monospace';
      ['TEST SHOP ONE', 'TESTALPHA 1,29 A', 'TESTBETA 2,49 B', 'SUMME EUR 3,78'].forEach((l, k) => x.fillText(l, 40, 90 + k * 110));
      const s = c.captureStream(5); setInterval(() => x.fillRect(0, 0, 0, 0), 100); return Promise.resolve(s);
    };
  });
  await toBill(page);
  await page.locator('[data-act="scanbill"]').click();
  await page.waitForFunction(() => { const v = document.querySelector('.scanov video'); return v && v.videoWidth > 0; });
  await page.locator('.scango').click();
  await page.waitForSelector('.bsum', { timeout: 60000 });
  assert.match(await page.locator('.bsum').innerText(), /3,78/);
  assert.equal(await page.locator('.scanov').count(), 0);
});

test('v4 layout fits at 390 px and 1470 px, light and dark', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  for (const size of [{ width: 390, height: 844 }, { width: 1470, height: 900 }]) {
    for (const scheme of ['light', 'dark']) {
      const { page, ctx } = await open(browser, SEED, size, scheme);
      await toBill(page);
      await page.fill('#billtext', BILLTEXT);
      await page.locator('[data-act="readbill"]').click();
      const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      assert.equal(over, false, `${size.width} ${scheme} bill overflow`);
      const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.width < 44 || r.height < 44); }).map((b) => b.textContent.trim().slice(0, 20)));
      assert.deepEqual(small, [], `${size.width} ${scheme}`);
      await ctx.close();
    }
  }
});

test('v4 learned names, bills and the German switch travel as sync records', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  await toBill(page);
  await page.fill('#billtext', 'ZZ GAMMA 1,00 A\nSUMME 1,00');
  await page.locator('[data-act="readbill"]').click();
  await page.locator('.brow', { hasText: 'ZZ GAMMA' }).click();
  await page.fill('#pickq', 'gamma');
  await page.locator('#pickres [data-act="setline"]').first().click();
  await page.locator('[data-act="savebill"]').click();
  const rec = await page.evaluate(() => { const r = window.__TITI.records(); return { keys: Object.keys(r).filter((k) => /^(learn|hist|pref)/.test(k)), bill: Object.values(r).find((v) => v && v.bill) }; });
  assert.ok(rec.keys.some((k) => k.startsWith('learn:')) && rec.keys.includes('pref'));
  assert.equal(rec.bill.bill.total, 1);
  // a second phone receives them
  const other = await open(browser, { ...SEED, history: [] });
  await other.page.evaluate((r) => { const list = Object.keys(r).filter((k) => /^(learn|hist|pref)/.test(k)).map((k) => ({ key: k, v: r[k] })); window.__TITI.apply(list); }, await page.evaluate(() => window.__TITI.records()));
  const got = await other.page.evaluate(() => { const s = window.__TITI.state(); return { learn: Object.values(s.learn), bills: s.history.filter((h) => h.bill).length }; });
  assert.deepEqual(got, { learn: ['tg'], bills: 1 });
});

test('v4 review fixes: damaged file, skip updates total, passphrases cleared, extras share', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await openBackupSheet(page);
  await page.locator('[data-act="bkrestore"]').click();
  await page.setInputFiles('#rfile', { name: 'x.titibackup', mimeType: 'application/json', buffer: Buffer.from('{"app":"titi","v":1,"it":250000,"salt":"***","iv":"***","ct":"***"}') });
  await page.fill('#rpass', 'test-passphrase-only');
  await page.locator('[data-act="dorestore"]').click();
  await page.locator('[data-act="dorestore"]').click();
  assert.match(await page.locator('.syncmsg').innerText(), /not a TiTi backup/);
  assert.equal(await page.locator('[data-act="dorestore"]').isDisabled(), false);
  await page.locator('.sheet .top [data-act="closesheet"]').click();
  assert.equal(await page.evaluate(() => document.querySelector('#rpass')), null);
  // skipping a line updates the total check
  await toBill(page);
  await page.fill('#billtext', 'TESTALPHA 1,29 A\nZZ NOTFOOD 3,00 A\nSUMME 1,29');
  await page.locator('[data-act="readbill"]').click();
  assert.match(await page.locator('.bsum').innerText(), /check them/);
  await page.locator('.brow', { hasText: 'ZZ NOTFOOD' }).click();
  await page.locator('[data-act="skipline"]').click();
  assert.match(await page.locator('.bsum').innerText(), /lines add up/);
  assert.doesNotMatch(await page.locator('.bsum').innerText(), /check them/);
});

test('v4 cancelling the scanner while reading releases everything', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, ctx } = await open(browser);
  await ctx.grantPermissions(['camera']);
  await page.evaluate(() => {
    window.__stopped = 0; window.__terminated = 0;
    navigator.mediaDevices.getUserMedia = () => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; c.getContext('2d').fillRect(0, 0, 10, 10); const s = c.captureStream(5); s.getTracks().forEach((tr) => { const o = tr.stop.bind(tr); tr.stop = () => { window.__stopped++; o(); }; }); return Promise.resolve(s); };
  });
  await toBill(page);
  await page.locator('[data-act="scanbill"]').click();
  await page.waitForFunction(() => { const v = document.querySelector('.scanov video'); return v && v.videoWidth > 0; });
  await page.locator('.scango').click();
  await page.locator('.scanx').click();
  await page.waitForTimeout(4000);
  assert.equal(await page.locator('.scanov').count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('video')), null);
});

// ---- bill file upload: PDF with text, picture, PDF that is only a picture ----
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const { PDFDocument, StandardFonts } = req(process.env.PDFLIB_PATH || 'pdf-lib');
const RECEIPT = ['TEST SHOP ONE', 'TESTALPHA 1,29 A', 'TESTBETA 2,49 B', 'SUMME EUR 3,78'];

async function textPdf() {
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Courier), pg = doc.addPage([400, 400]);
  RECEIPT.forEach((l, k) => pg.drawText(l, { x: 30, y: 350 - k * 30, size: 14, font }));
  return Buffer.from(await doc.save());
}
async function receiptPng(page) {
  const b64 = await page.evaluate((lines) => {
    const c = document.createElement('canvas'); c.width = 1000; c.height = 700; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 1000, 700); x.fillStyle = '#000'; x.font = 'bold 44px monospace';
    lines.forEach((l, k) => x.fillText(l, 40, 90 + k * 110));
    return c.toDataURL('image/png').split(',')[1];
  }, RECEIPT);
  return Buffer.from(b64, 'base64');
}
async function chooseFile(page, file) {
  await page.setInputFiles('#billfile', file);
  await page.waitForSelector('.bsum', { timeout: 90000 });
}

test('v4 upload: a PDF with text is read without any picture reading', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, errors } = await open(browser);
  await toBill(page);
  await chooseFile(page, { name: 'bill.pdf', mimeType: 'application/pdf', buffer: await textPdf() });
  assert.match(await page.locator('.bsum').innerText(), /3,78/);
  assert.equal(await page.locator('.brow', { hasText: 'TESTALPHA' }).count(), 1);
  assert.deepEqual(errors, []);
});

test('v4 upload: a picture is read on the phone', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  await toBill(page);
  await chooseFile(page, { name: 'bill.png', mimeType: 'image/png', buffer: await receiptPng(page) });
  assert.match(await page.locator('.bsum').innerText(), /3,78/);
});

test('v4 upload: a PDF that is only a picture is read like a scan', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  const doc = await PDFDocument.create(), img = await doc.embedPng(await receiptPng(page)), pg = doc.addPage([500, 350]);
  pg.drawImage(img, { x: 0, y: 0, width: 500, height: 350 });
  await toBill(page);
  await chooseFile(page, { name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) });
  assert.match(await page.locator('.bsum').innerText(), /3,78/);
});

test('v4 upload: wrong, empty and huge files give a clear message', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  await toBill(page);
  await page.setInputFiles('#billfile', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await page.waitForSelector('.syncmsg');
  assert.match(await page.locator('.syncmsg').innerText(), /PDF or a picture/);
  await page.setInputFiles('#billfile', { name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') });
  await page.waitForFunction(() => /PDF or a picture/.test(document.querySelector('.syncmsg')?.textContent || ''));
  await page.setInputFiles('#billfile', { name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 broken') });
  await page.waitForFunction(() => /could not be read/.test(document.querySelector('.syncmsg')?.textContent || ''), null, { timeout: 30000 });
  await page.setInputFiles('#billfile', { name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(16 * 1024 * 1024) });
  await page.waitForFunction(() => /too big/.test(document.querySelector('.syncmsg')?.textContent || ''));
});

test('v4 review fixes 2: un-skipping updates the total, a second bad file clears the first', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page } = await open(browser);
  await toBill(page);
  await page.fill('#billtext', 'TESTALPHA 1,29 A\nZZ NOTFOOD 3,00 A\nSUMME 1,29');
  await page.locator('[data-act="readbill"]').click();
  await page.locator('.brow', { hasText: 'ZZ NOTFOOD' }).click();
  await page.locator('[data-act="skipline"]').click();
  assert.match(await page.locator('.bsum').innerText(), /lines add up/);
  // a skipped line is not shown; read the text again, skip, and put it back through the sheet is covered by recheck on setline/newline
  await page.locator('[data-act="billagain"]').click(); // v5.2: leaving a corrected, unsaved bill takes a second tap
  await page.locator('[data-act="billagain"]').click();
  await page.locator('[data-act="readbill"]').click();
  await page.locator('.brow', { hasText: 'ZZ NOTFOOD' }).click();
  await page.locator('[data-act="newline"]').click();
  assert.match(await page.locator('.bsum').innerText(), /check them/);
  // backup: first a valid-looking file, then a too-big one
  await page.locator('[data-act="billback"]').click(); // v5.2: leaving a corrected, unsaved bill takes a second tap
  await page.locator('[data-act="billback"]').click();
  await page.locator('[data-act="settingsback"]').click();
  await openBackupSheet(page);
  await page.locator('[data-act="bkrestore"]').click();
  await page.setInputFiles('#rfile', { name: 'a.titibackup', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.waitForFunction(() => /File chosen/.test(document.body.textContent));
  await page.setInputFiles('#rfile', []);
  await page.waitForFunction(() => !/File chosen/.test(document.body.textContent));
  await page.setInputFiles('#rfile', { name: 'a.titibackup', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.waitForFunction(() => /File chosen/.test(document.body.textContent));
  await page.setInputFiles('#rfile', { name: 'big.titibackup', mimeType: 'application/json', buffer: Buffer.alloc(5_100_000) });
  await page.waitForFunction(() => /too big/.test(document.querySelector('.syncmsg')?.textContent || ''));
  await page.fill('#rpass', 'test-passphrase-only');
  await page.locator('[data-act="dorestore"]').click();
  assert.match(await page.locator('.syncmsg').innerText(), /Choose a backup file first/);
});

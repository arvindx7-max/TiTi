import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve, launch, SIZES, SCHEMES } from './helpers.mjs';
const require = createRequire(import.meta.url);
require('../js/bill.js');
const BILL = globalThis.BILL || require('../js/bill.js');

test('v7 a slightly misread unit price still gives the count', () => {
  const r = BILL.parseBill('3X 1234567890123 Test Item Alpha €0,869 €2,67 B\nSUMME €2,67');
  assert.deepEqual(r.lines.map((l) => [l.name, l.qty, l.price]), [['Test Item Alpha', 3, 2.67]]);
  const z = BILL.parseBill('0X Test Item Beta 0,01 0,01\nSUMME 0,01');
  assert.ok(z.lines.every((l) => l.qty !== 0));
});

for (const size of SIZES) for (const scheme of SCHEMES) test(`v7 shop name at any time, browse by section, impossible price flagged (${size.name} ${scheme})`, async (t) => {
  const server = await serve(); const browser = await launch('chromium');
  t.after(async () => { await browser.close(); server.srv.close(); });
  const page = await (await browser.newContext({ viewport: size, colorScheme: scheme })).newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => sessionStorage.setItem('titi-splash', '1'));
  await page.goto(server.url);
  if (await page.locator('[data-act="welstart"]').count()) await page.locator('[data-act="welstart"]').click();
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const shot = async (n) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${n}-${size.name}-${scheme}.png` }); };
  await page.evaluate(() => {
    const S = window.__TITI.state();
    S.history = [{ ts: Date.now(), items: [['Test Item Alpha', 1, 'generic-bag', 'pc', '']] }];
    localStorage.setItem('titi-v1', JSON.stringify(S));
  });
  await page.reload();
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await page.getByText('History', { exact: false }).first().click();
  await page.locator('[data-act="day"]').first().click();
  await page.locator('[data-act="shopname"]').click();
  await page.fill('#shopin', 'Test Shop One');
  assert.ok(await fits()); await shot('shop');
  await page.locator('[data-act="shopsave"]').click();
  assert.equal((await page.evaluate(() => window.__TITI.state())).history[0].shop, 'Test Shop One');
  await page.locator('[data-act="addbill"]').click();
  await page.fill('#billtext', 'Test Item Gamma 81,29\nSUMME 1,29');
  await page.getByText('Read pasted text').click();
  assert.match(await page.locator('main').innerText(), /price read as 81,29\s€, corrected/);
  assert.ok(await fits()); await shot('fixed');
  await page.locator('[data-act="tab"][data-tab="plan"]').click();
  await page.reload();
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await page.getByText('History', { exact: false }).first().click();
  await page.locator('[data-act="day"]').first().click();
  await page.locator('[data-act="addbill"]').click();
  await page.fill('#billtext', 'Test Item Gamma 81,29\nSUMME 1,00');
  await page.getByText('Read pasted text').click();
  assert.equal(await page.locator('#billshop').inputValue(), 'Test Shop One');
  assert.match(await page.locator('main').innerText(), /more than the whole bill/);
  await shot('flag');
  await page.locator('[data-act="pickline"]').first().click();
  await page.locator('[data-act="linesec"][data-id="household"]').click();
  await page.waitForTimeout(1500);
  assert.ok(await fits()); await shot('section');
  await page.locator('[data-act="setline"][data-id="toilet-paper"]').click();
  assert.match(await page.locator('[data-act="pickline"]').first().innerText(), /Toilet paper[\s\S]*more than the whole bill/);
  await page.evaluate(() => { const S = window.__TITI.state(); S.sel = { 'toilet-paper': { q: 1, u: 'pc' } }; S.picked = { 'toilet-paper': true }; localStorage.setItem('titi-v1', JSON.stringify(S)); });
  await page.reload();
  await page.locator('[data-act="tab"][data-tab="shop"]').click();
  await page.getByRole('button', { name: /shopped/i }).last().click();
  assert.match(await page.locator('[data-act="shopname"]').innerText(), /add shop name/);
  assert.ok(await fits()); await shot('done');
  await page.locator('[data-act="shopname"]').click();
  await page.fill('#shopin', 'Test Shop One');
  await page.locator('[data-act="shopsave"]').click();
  assert.match(await page.locator('[data-act="shopname"]').innerText(), /Test Shop One/);
  await page.locator('[data-act="shopname"]').click();
  await page.fill('#shopin', '');
  await page.locator('[data-act="shopsave"]').click();
  assert.equal((await page.evaluate(() => window.__TITI.state())).history[0].shop, undefined);
  assert.deepEqual(errors, []);
});

test('v7.1 misread tax letter, barcode behind marks and a price with the euro sign read as a digit', () => {
  const bill = ['. 1234567890123 Test Item Alpha 81,11', '2234567890123 Test Item Beta 2,22 8', '3234567890123 Test Item Gamma 63,334', 'SUMME 6,66'].join('\n');
  const r = BILL.parseBill(bill);
  assert.deepEqual(r.lines.map((l) => [l.name, l.price]), [['Test Item Alpha', 1.11], ['Test Item Beta', 2.22], ['Test Item Gamma', 3.33]]);
  assert.ok(r.ok && r.lines[0].flags.includes('fixed') && r.lines[0].read === 81.11);
});

test('v7.1 prices are left alone when the total cannot be matched', () => {
  const r = BILL.parseBill('Test Item Alpha 81,11\nSUMME 0,50');
  assert.equal(r.lines[0].price, 81.11);
  assert.equal(r.lines[0].read, undefined);
});

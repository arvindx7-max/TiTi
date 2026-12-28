import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('../js/bill.js');
const BILL = globalThis.BILL || require('../js/bill.js');

test('v6.1 a coupon line lowers the total and a count in front is read', () => {
  const r = BILL.parseBill(['1234567890123 Test Item Alpha €5,00 A', '3X 1234567890124 Test Item Beta €0,50 €1,50 B', 'Zwischensumme: €6,50', '1234567890125 10% COUPONAKTION €0,65', 'SUMME €5,85'].join('\n'));
  const items = r.lines.filter((l) => l.kind === 'item');
  assert.deepEqual(items.map((l) => [l.name, l.qty, l.price]), [['Test Item Alpha', 1, 5], ['Test Item Beta', 3, 1.5]]);
  assert.equal(r.lines.filter((l) => l.kind === 'discount')[0].price, -0.65);
  assert.ok(r.ok, 'lines add up to the total');
});

import { serve, launch, SIZES, SCHEMES } from './helpers.mjs';
for (const size of SIZES) for (const scheme of SCHEMES) test(`v6.1 duplicate names are merged; a used bill line moves only on a second tap (${size.name} ${scheme})`, async (t) => {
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
    S.items.push({ id: 'i_test_a', name: 'Test Item Alpha', sec: 'veg', alt: '', alias: '', pic: '' });
    S.items.push({ id: 'i_test_b', name: 'Test Item Alpha', sec: 'veg', alt: '', alias: '', pic: '' });
    S.sel.i_test_b = { q: 1, u: 'pc' };
    localStorage.setItem('titi-v1', JSON.stringify(S));
  });
  await page.reload();
  await page.locator('[data-act="tab"][data-tab="plan"]').click();
  await page.fill('#q', 'Test Item Alpha');
  await page.getByRole('button', { name: /edit/i }).first().click();
  await page.locator('[data-act="edititem"]').first().click();
  await page.locator('[data-act="mergesame"]').click();
  await page.locator('[data-act="mergesame"]').scrollIntoViewIfNeeded();
  assert.ok(await fits()); await shot('merge');
  await page.locator('[data-act="mergesame"]').click();
  const s = await page.evaluate(() => window.__TITI.state());
  assert.equal(s.items.filter((c) => c.name === 'Test Item Alpha').length, 1);
  assert.equal(Object.keys(s.sel).filter((k) => k.startsWith('i_test')).length, 1);
  // Find on bill: a line that belongs to another item moves only on the second tap
  await page.evaluate(() => {
    const S = window.__TITI.state();
    S.items.push({ id: 'i_test_c', name: 'Test Item Beta', sec: 'veg', alt: '', alias: '', pic: '' }, { id: 'i_test_d', name: 'Test Item Gamma', sec: 'veg', alt: '', alias: '', pic: '' });
    S.history = [{ ts: Date.now(), items: [['Test Item Beta', 1, 'generic-bag', 'pc', 'i_test_c'], ['Test Item Gamma', 1, 'generic-bag', 'pc', 'i_test_d']] }];
    localStorage.setItem('titi-v1', JSON.stringify(S));
  });
  await page.reload();
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await page.getByText('History', { exact: false }).first().click();
  await page.locator('[data-act="day"]').first().click();
  await page.locator('[data-act="addbill"]').click();
  await page.fill('#billtext', 'Test Item Beta 1,29\nSUMME 1,29');
  await page.getByText('Read pasted text').click();
  await page.locator('[data-act="findline"][data-id="i_test_d"]').click();
  const row = page.locator('[data-act="linkline"]').first();
  await row.click();
  assert.match(await row.innerText(), /Used by Test Item Beta/);
  assert.ok(await fits()); await shot('move');
  await row.click();
  assert.equal(await page.locator('[data-act="findline"][data-id="i_test_c"]').count(), 1);
  assert.deepEqual(errors, []);
});

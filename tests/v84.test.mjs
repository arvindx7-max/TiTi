// v8.4: card payment total, combined readings, shop name, average price. Mock data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve, launch, SIZES, SCHEMES, ROOT_DIR } from './helpers.mjs';

const require = createRequire(import.meta.url);
const BILL = require(`${ROOT_DIR}/js/bill.js`);
let server, browser;
before(async () => { server = await serve(); browser = await launch('chromium'); });
after(async () => { await browser.close(); server.srv.close(); });

async function open(size = SIZES[0], scheme = 'light') {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => sessionStorage.setItem('titi-splash', '1'));
  await page.goto(server.url);
  if (await page.locator('[data-act="welstart"]').count()) await page.locator('[data-act="welstart"]').click();
  return { page, ctx, errors };
}
const click = (page, sel) => page.locator(sel).first().click();
const state = (page) => page.evaluate(() => window.__TITI.state());
const toBill = async (page) => { await click(page, '[data-act="tab"][data-tab="settings"]'); await click(page, '[data-act="openhist"]'); await click(page, '[data-act="billtrip"]'); };
const read = async (page, text) => { await page.locator('#billtext').fill(text); await click(page, '[data-act="readbill"]'); };

test('B69 the card payment line gives the total when the total line is unreadable or impossible', () => {
  const lines = 'TESTALPHA 4,00 A\nTESTBETA 2,00 A\n';
  assert.equal(BILL.parseBill(lines + 'SUMME 16,001\nMastercard 6,00').total, 6);
  assert.equal(BILL.parseBill(lines + 'SUMME 1,00\nMastercard 6,00').total, 6);
  assert.equal(BILL.parseBill(lines + 'Girocard 6,00\nTESTGAMMA 9,00').lines.length, 2);
  // part paid by voucher: the printed total stays
  assert.equal(BILL.parseBill(lines + 'SUMME 6,00\nMastercard 1,00').total, 6);
  assert.equal(BILL.parseBill(lines + 'Posten: 3\nSUMME 7,00').count, 3);
});
test('B69 a line missed in one reading is taken from another, only when the sum then fits', () => {
  const a = 'TESTALPHA 1,29 A\nTESTGAMMA 3,99 A\nSUMME 7,57', b = 'TESTALPHA 1,29 A\nTESTBETA 2,29 A\nTESTGAMMA 3,59 A\nSUMME 7,57';
  const r = BILL.parseBill(BILL.combine([a, b]));
  assert.deepEqual(r.lines.map((l) => l.price), [1.29, 2.29, 3.99]);
  assert.equal(r.ok, true);
  assert.equal(BILL.combine([a, 'TESTALPHA 1,29 A\nSUMME 7,57']), '', 'no guess when it does not add up');
});
test('I41 the shop name comes from the web address, else it is offered to tap and remembered', async () => {
  assert.equal(BILL.shopOf('wwv.testalpha.de\nTESTALPHA 1,29 A\nSUMME 1,29').web, 'Testalpha');
  for (const size of SIZES) {
    for (const scheme of SCHEMES) {
      const { page, ctx, errors } = await open(size, scheme);
      await toBill(page);
      await read(page, 'Test Section Beta\nTESTALPHA 1,29 A\nSUMME 1,29');
      assert.equal(await page.locator('#billshop').inputValue(), '');
      const chip = page.locator('[data-act="shoppick"]').first();
      assert.equal(await chip.innerText(), 'Test Section Beta');
      assert.ok((await chip.boundingBox()).height >= 44);
      await chip.click();
      assert.equal(await page.locator('#billshop').inputValue(), 'Test Section Beta');
      await page.locator('#billshop').fill('Test Shop One');
      await click(page, '[data-act="savebill"]');
      if (await page.locator('[data-act="savebill"]').count()) await click(page, '[data-act="savebill"]');
      assert.equal((await state(page)).history[0].shop, 'Test Shop One');
      await click(page, '[data-act="billtrip"]');
      await read(page, 'Test Section Beta\nTESTALPHA 2,29 A\nSUMME 2,29');
      assert.equal(await page.locator('#billshop').inputValue(), 'Test Shop One', 'remembered for this header');
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  }
});
test('I40 the estimate uses the average price over all saved bills', async () => {
  const { page, ctx, errors } = await open();
  await page.evaluate(() => {
    const S = window.__TITI.state(), c = S.items[0], now = Date.now();
    S.sel = { [c.id]: { q: 1, u: 'pc' } };
    S.history = [4, 5].map((price, i) => ({ ts: now - i * 86400000, items: [], unplanned: true, bill: { total: price, lines: [{ id: c.id, kind: 'item', qty: 1, unit: 'pc', price }] } }));
    localStorage.setItem('titi-v1', JSON.stringify(S));
  });
  await page.reload();
  await click(page, '[data-act="tab"][data-tab="shop"]');
  if (!(await page.locator('.cost').count())) await click(page, '[data-act="tab"][data-tab="plan"]');
  assert.match(await page.locator('.cost').innerText(), /4[.,]50/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

// v8.5: copied text in two blocks, missing amount, save warning, shop suggestions. Mock data only.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve, launch, SIZES, SCHEMES, ROOT_DIR } from './helpers.mjs';

const require = createRequire(import.meta.url);
const BILL = require(`${ROOT_DIR}/js/bill.js`);
let server, browser;
before(async () => { server = await serve(); browser = await launch('chromium'); });
after(async () => { await browser.close(); server.srv.close(); });

const HEAD = 'Test Shop One\nTel. test\nwww.testalpha.de\n';
const COPIED = HEAD + 'Testalpha Gross\nTestbeta Suppe Testg. Gamma\nTestdelta 0,71\nTestepsilon\n0,500 kg x\nPosten: 5\nSUMME\n€\nMastercard\n4,00 €/kg\n€\nEUR\n1,29 A\n1,09 A\n1,39 A\n3,00 B\n2,00 A\n8,77\n8,77';

test('B70 text copied with names and prices in separate blocks is read', () => {
  const r = BILL.parseBill(COPIED);
  assert.deepEqual(r.lines.map((l) => l.price), [1.29, 1.09, 1.39, 3, 2]);
  assert.deepEqual(r.lines.map((l) => l.name), ['Testalpha Gross', 'Testbeta Suppe', 'Testg. Gamma', 'Testdelta 0,71', 'Testepsilon']);
  assert.deepEqual([r.total, r.ok, r.count], [8.77, true, 5]);
  assert.deepEqual([r.lines[4].qty, r.lines[4].unit], [0.5, 'kg']);
  assert.deepEqual(r.lines.map((l) => l.flags.includes('split')), [false, true, true, false, false]);
  // a name that cannot be split is not invented: the line is left for the user to name
  const s = BILL.parseBill(HEAD + 'Testalpha\nTestbeta\nSUMME\n1,00 A\n2,00 A\n3,00 A\n6,00');
  assert.equal(s.lines.length, 3);
  assert.ok(s.lines[2].flags.includes('split'));
  // an ordinary bill is not touched
  assert.equal(BILL.parseBill('TESTALPHA 1,29 A\nTESTBETA 2,29 A\nSUMME 3,58').ok, true);
});
test('B70 misread and street lines are not offered as shop names', () => {
  const s = BILL.shopOf('TESTALPHA\nTestalpka\nTeststr 3\n12345 Testtown\nwww.testalpha.de\nTESTBETA 1,29 A');
  assert.deepEqual(s.options, ['TESTALPHA']);
});

async function open(size, scheme) {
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
const history = (page) => page.evaluate(() => window.__TITI.state().history.length);

test('B70 the missing amount is shown, and saving warns first', async () => {
  for (const size of SIZES) {
    for (const scheme of SCHEMES) {
      const { page, ctx, errors } = await open(size, scheme);
      for (const sel of ['[data-act="tab"][data-tab="settings"]', '[data-act="openhist"]', '[data-act="billtrip"]']) await click(page, sel);
      await page.locator('#billtext').fill('TESTALPHA 1,29 A\nSUMME 3,58');
      await click(page, '[data-act="readbill"]');
      assert.match(await page.locator('.gap').innerText(), /2,29\s€ is missing/);
      assert.ok((await page.locator('[data-act="addgap"]').boundingBox()).height >= 44);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), size.width);
      await click(page, '[data-act="savebill"]');
      assert.equal(await history(page), 0, 'the first tap only warns');
      await click(page, '[data-act="addgap"]');
      assert.equal(await page.locator('#alp').inputValue(), '2,29');
      await page.locator('#alname').fill('Test Item Beta');
      await click(page, '[data-act="alsave"]');
      assert.equal(await page.locator('.gap').count(), 0);
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  }
});

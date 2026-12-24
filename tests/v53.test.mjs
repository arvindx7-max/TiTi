// v5.3: starred lines and returns, money back by hand, the same bill twice, the user's own items. Mock data only (see the ledger in CLAUDE.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve, launch } from './helpers.mjs';

const BILL = createRequire(import.meta.url)('../js/bill.js');
let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

test('v5.3 a price with tax letter and star is read, returns are subtracted', () => {
  const r = BILL.parseBill(['TESTALPHA 9,99 B', 'PFAND 0,25 A *', 'TESTBETA 1,29 A *', 'LEERG. TESTGAMMA -0,45 A *', ' 3 Stk x 0,15', 'LEERGUT TESTGAMMA -0,50 A *', ' 2 Stk x 0,25', 'SUMME EUR 10,58'].join('\n'));
  assert.equal(r.sum, 10.58); assert.equal(r.ok, true);
  assert.deepEqual(r.lines.map((l) => [l.kind, l.price]), [['item', 9.99], ['deposit', 0.25], ['item', 1.29], ['deposit', -0.45], ['deposit', -0.5]]);
});

test('v5.3 the word Tafel alone matches nothing', () => {
  assert.equal(BILL.matchName('TESTALPHA TAFEL', [{ id: 'ta', words: ['tafelapfel'] }], {}).id, null);
});

const SEED = {
  v: 1,
  secs: [{ id: 'tsx', name: 'Test Section Beta', pic: 'generic-basket' }],
  items: [{ id: 'ta', name: 'Test Item Alpha', de: '', alias: 'testalpha', sec: 'tsx', alt: '', pic: '', auto: true }, { id: 'u1', name: 'Coleslaw', de: '', alias: '', sec: 'tsx', alt: '', pic: '', auto: true }],
  sel: {}, picked: {}, mode: { pizza: 'ready', burger: 'ready' }, mealAdded: {}, unmatched: [], learn: {}, pref: { de: true }, history: [], known: { s: [], i: [] }
};

async function open(browser, size, scheme) {
  const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((s) => { sessionStorage.setItem('titi-splash', '1'); if (!localStorage.getItem('titi-v1')) localStorage.setItem('titi-v1', JSON.stringify(s)); }, SEED);
  await page.goto(server.url);
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await page.locator('[data-act="openhist"]').click();
  return { page, errors };
}
const add = async (page, name, price, back) => {
  await page.locator('[data-act="addline"]').click();
  await page.fill('#alname', name);
  await page.fill('#alp', price);
  if (back) { await page.locator('#alback').check(); await page.fill('#alq', ''); }
  await page.locator('[data-act="alsave"]').click();
};

test('v5.3 money back by hand, a warning for the same bill, and no second copy of an own item', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  for (const [size, scheme] of [[{ width: 390, height: 844 }, 'light'], [{ width: 1470, height: 900 }, 'dark']]) {
    const { page, errors } = await open(browser, size, scheme);
    for (let n = 0; n < 2; n++) {
      await page.locator('[data-act="billtrip"]').click();
      await page.locator('[data-act="typebill"]').click();
      await add(page, 'testalpha', '2,58');
      await add(page, 'testbeta', '0,45', true);
      await page.locator('[data-act="rmline"]').click();
      await add(page, 'testbeta', '1,29', true);
      assert.match(await page.locator('.bsum').innerText(), /No total found/);
      await page.fill('#billtotal', '1,29');
      assert.match(await page.locator('.bsum').innerText(), /lines add up/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      await page.locator('[data-act="savebill"]').click();
      if (n) {
        assert.equal(await page.locator('[data-act="savebill"]').count(), 1); // warned, not saved yet
        await page.locator('[data-act="savebill"]').click();
      }
      assert.equal(await page.locator('[data-act="savebill"]').count(), 0);
    }
    const saved = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('titi-v1')); return { trips: s.history.length, ts: new Set(s.history.map((h) => h.ts)).size, slaw: s.items.filter((i) => i.name.toLowerCase() === 'coleslaw').map((i) => i.id), dip: s.items.some((i) => i.id === 'dip') }; });
    assert.deepEqual(saved, { trips: 2, ts: 2, slaw: ['u1'], dip: true });
    assert.deepEqual(errors, []);
  }
});

test('v5.3 a till name made only of taste words matches only as the whole line', () => {
  const c = [{ id: 'ta', words: ['hot spicy'] }];
  assert.equal(BILL.matchName('HOT & SPICY', c, {}).id, 'ta');
  assert.equal(BILL.matchName('TESTALPHA HOT SPICY', c, {}).id, null);
});

test('v5.3 a hand-made money-back line keeps its Remove button after saving; no till word is lost; Update is offered', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, errors } = await open(browser, { width: 390, height: 844 }, 'light');
  await page.locator('[data-act="billtrip"]').click();
  await page.locator('[data-act="typebill"]').click();
  await add(page, 'testalpha', '2,58');
  await add(page, 'testbeta', '1,29', true);
  await page.fill('#billtotal', '1,29');
  await page.locator('[data-act="savebill"]').click();
  await page.locator('[data-act="day"]').first().waitFor();
  if (!(await page.locator('[data-act="editbill"]').count())) await page.locator('[data-act="day"]').first().click();
  await page.locator('[data-act="editbill"]').click();
  assert.equal(await page.locator('[data-act="rmline"]').count(), 1);
  const till = await page.evaluate(() => TILL['green-chilli']);
  assert.ok(till.includes('chili_rot') && till.includes('hot_spicy'));
  await page.evaluate(() => { window.__TITI.updateReady(); window.__TITI.updateReady(); });
  assert.equal(await page.locator('#update').count(), 1);
  for (const b of await page.locator('#update button').all()) assert.ok((await b.boundingBox()).height >= 44);
  await page.locator('#update .later').click();
  assert.equal(await page.locator('#update').count(), 0);
  // with a bill that is not saved yet, the first tap on Update only warns
  await page.locator('[data-act="savebill"]').click();
  assert.equal(await page.locator('[data-act="rmline"]').count(), 0);
  await page.locator('[data-act="editbill"]').click();
  await page.evaluate(() => window.__TITI.updateReady());
  await page.locator('#update button:not(.later)').click();
  assert.match(await page.locator('#update').innerText(), /unsaved bill/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  const sw = await (await page.request.get(server.url + 'sw.js')).text();
  assert.match(sw, /cache: 'reload'/);
  assert.deepEqual(errors, []);
});

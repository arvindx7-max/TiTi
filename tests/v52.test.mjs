// v5.2: amount lines under an item, added lines and totals, deleting a trip, leaving a read bill. Mock data only (see the ledger in CLAUDE.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve, launch } from './helpers.mjs';

const BILL = createRequire(import.meta.url)('../js/bill.js');
let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

const items = (t) => BILL.parseBill(t).lines.filter((l) => l.kind === 'item').map((l) => [l.name, l.qty, l.unit, l.price]);

test('v5.2 an amount line under an item belongs to it and is never an item of its own', () => {
  const r = BILL.parseBill(['TESTALPHA 3,87 B', '3 Stk x 1,29', 'TESTBETA 0,98 B', '0,756 kg x 1,29 EUR/kg', 'TESTGAMMA 1,29 B', 'SUMME 6,14'].join('\n'));
  assert.equal(r.ok, true);
  assert.deepEqual(r.lines.map((l) => [l.name, l.qty, l.unit, l.price, l.flags.length]), [['TESTALPHA', 3, 'pc', 3.87, 0], ['TESTBETA', 0.756, 'kg', 0.98, 0], ['TESTGAMMA', 1, 'pc', 1.29, 0]]);
});

test('v5.2 an amount line above its item, or one that fits nothing, adds no line', () => {
  assert.deepEqual(items('TESTGAMMA 1,29\n2 x 1,29\nTESTALPHA 2,58\nSUMME 3,87'), [['TESTGAMMA', 1, 'pc', 1.29], ['TESTALPHA', 2, 'pc', 2.58]]);
  assert.deepEqual(items('TESTGAMMA 1,29\n9 Stk x 0,99\nSUMME 1,29'), [['TESTGAMMA', 1, 'pc', 1.29]]);
  assert.deepEqual(items('TESTALPHA\n2 x 1,29\nSUMME 2,58'), [['TESTALPHA', 2, 'pc', 2.58]]);
});

test('v5.2 a lone price equal to the sum is the total; a currency sign is not part of the name', () => {
  const r = BILL.parseBill('TESTALPHA €1,29 A\nTESTBETA €1,29 A\n€2,58');
  assert.equal(r.total, 2.58); assert.equal(r.ok, true);
  assert.deepEqual(r.lines.map((l) => l.name), ['TESTALPHA', 'TESTBETA']);
});

test('v5.2 a word that shows the line is something else stops a wrong match', () => {
  const cands = [{ id: 'ta', words: ['testalpha'], not: ['testbeta'] }];
  assert.equal(BILL.matchName('TESTALPHA', cands, {}).id, 'ta');
  assert.equal(BILL.matchName('TESTALPHA TESTBETA', cands, {}).id, null);
});

const SEED = {
  v: 1,
  secs: [{ id: 'tsx', name: 'Test Section Beta', pic: 'generic-basket' }],
  items: [{ id: 'ta', name: 'Test Item Alpha', de: '', alias: 'testalpha', sec: 'tsx', alt: '', pic: '', auto: true }],
  sel: {}, picked: {}, mode: { pizza: 'ready', burger: 'ready' }, mealAdded: {}, unmatched: [], learn: {}, pref: { de: true },
  history: [{ ts: Date.now() - 86400000, items: [['Test Item Alpha', 1, 'generic-basket', 'pc', 'ta']] }]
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
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const VIEWS = [[{ width: 390, height: 844 }, 'light'], [{ width: 1470, height: 900 }, 'dark']];

test('v5.2 a bill can be typed or completed by hand, and is not lost by one tap', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  for (const [size, scheme] of VIEWS) {
    const { page, errors } = await open(browser, size, scheme);
    await page.locator('[data-act="billtrip"]').click();
    await page.locator('[data-act="typebill"]').click();
    await page.locator('[data-act="addline"]').click();
    await page.locator('[data-act="alsave"]').click();
    assert.match(await page.locator('.sheet [role="alert"]').innerText(), /name/i);
    await page.fill('#alname', 'testalpha');
    await page.fill('#alq', '2');
    await page.fill('#alp', '2,58');
    await page.locator('[data-act="alsave"]').click();
    await page.fill('#billtotal', '2,58');
    await page.locator('#billtotal').blur();
    assert.match(await page.locator('.bsum').innerText(), /lines add up/);
    assert.ok(await fits(page));
    // one tap on back keeps the bill; changing tabs and coming back keeps it too
    await page.locator('[data-act="billback"]').click();
    assert.equal(await page.locator('[data-act="savebill"]').count(), 1);
    await page.locator('[data-act="tab"][data-tab="plan"]').click();
    await page.locator('[data-act="tab"][data-tab="settings"]').click();
    assert.equal(await page.locator('[data-act="savebill"]').count(), 1);
    await page.locator('[data-act="savebill"]').click();
    assert.match(await page.locator('.hday .body').innerText(), /Test Item Alpha/);
    assert.deepEqual(errors, []);
    await page.context().close();
  }
});

test('v5.2 settling one unchecked line opens the next', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, errors } = await open(browser, VIEWS[0][0], 'light');
  await page.locator('[data-act="billtrip"]').click();
  await page.fill('#billtext', 'TESTBETA 1,29\nTESTGAMMA 1,29\nSUMME 2,58');
  await page.locator('[data-act="readbill"]').click();
  await page.locator('[data-act="pickline"]').first().click();
  await page.locator('[data-act="newline"]').click();
  assert.match(await page.locator('.sheet').innerText(), /TESTGAMMA/);
  await page.locator('[data-act="skipline"]').click();
  assert.equal(await page.locator('.sheet').count(), 0);
  assert.deepEqual(errors, []);
});

test('v5.2 a trip is deleted with a second tap that names it, and stays deleted', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  for (const [size, scheme] of VIEWS) {
    const { page, errors } = await open(browser, size, scheme);
    await page.locator('[data-act="histedit"]').click();
    await page.locator('[data-act="deltrip"]').click();
    assert.match(await page.locator('[data-act="deltrip"]').innerText(), /Tap again to delete the trip of /);
    assert.equal(await page.locator('.hday').count(), 1);
    assert.ok(await fits(page));
    await page.locator('[data-act="deltrip"]').click();
    assert.equal(await page.locator('.hday').count(), 0);
    await page.waitForTimeout(700); // the safe copy is written shortly after
    await page.reload();
    await page.waitForTimeout(700);
    assert.equal(await page.evaluate(() => window.__TITI.state().history.length), 0);
    assert.deepEqual(errors, []);
    await page.context().close();
  }
});

test('v5.2 no built-in item falls back to its section picture', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(server.url);
  const bare = await page.evaluate(() => ITEMS.filter((r) => PIC_IDS.indexOf(r[0]) === -1 && !r[5] && !window.__TITI.autoPic(r[1])).map((r) => r[0]));
  assert.deepEqual(bare, []);
});

test('v5.2 the page itself cannot be dragged, only the list scrolls, and a redraw keeps the place', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  for (const [size, scheme] of [[{ width: 390, height: 600 }, 'light'], [{ width: 390, height: 600 }, 'dark']]) {
    const { page, errors } = await open(browser, size, scheme);
    await page.locator('[data-act="settingsback"]').click();
    const r = await page.evaluate(() => {
      const m = document.querySelector('main'), b = getComputedStyle(document.body);
      m.scrollTop = 200;
      return { pos: b.position, over: b.overflow, page: document.documentElement.scrollHeight <= window.innerHeight + 1, chain: getComputedStyle(m).overscrollBehaviorY, top: m.scrollTop };
    });
    assert.equal(r.pos, 'fixed'); assert.equal(r.over, 'hidden'); assert.ok(r.page); assert.equal(r.chain, 'contain'); assert.ok(r.top > 0);
    await page.locator('[data-act="tab"][data-tab="settings"]').click();
    assert.equal(await page.evaluate(() => document.querySelector('main').scrollTop), r.top);
    assert.deepEqual(errors, []);
    await page.context().close();
  }
});

test('v5.2 review: headers, currency words, misread quantities and compounds', () => {
  assert.deepEqual(items('Test Shop One\n2 x 1,29\nTestalpha 2,58\nSUMME 2,58'), [['Testalpha', 2, 'pc', 2.58]]);
  const r = BILL.parseBill('TESTALPHA 1,29\nTESTBETA 1,29\nEUR 2,58');
  assert.equal(r.total, 2.58); assert.equal(r.lines.length, 2);
  const m = BILL.parseBill('TESTALPHA 2,58\n3 x 1,29 2,58\nSUMME 2,58');
  assert.ok(m.lines[0].flags.includes('sum'));
  assert.equal(BILL.matchName('TESTALPHA BIOTESTBETA', [{ id: 'ta', words: ['testalpha'], not: ['testbeta'] }], {}).id, null);
});

test('v5.2 review: a typed total is saved with one tap; a line without an item cannot be confirmed', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, errors } = await open(browser, VIEWS[0][0], VIEWS[0][1]);
  await page.locator('[data-act="billtrip"]').click();
  await page.locator('[data-act="typebill"]').click();
  await page.locator('[data-act="addline"]').click();
  await page.fill('#alname', 'testalpha');
  await page.fill('#alp', '1,29');
  await page.locator('[data-act="alsave"]').click();
  await page.locator('[data-act="addline"]').click();
  await page.fill('#alname', 'testgamma');
  await page.fill('#alp', '1,29');
  await page.locator('[data-act="alsave"]').click();
  await page.locator('[data-act="pickline"]').first().click();
  assert.equal(await page.locator('[data-act="okline"]').count(), 0);
  await page.locator('[data-act="skipline"]').click();
  await page.fill('#billtotal', '1,29');
  assert.match(await page.locator('.bsum').innerText(), /lines add up/);
  await page.locator('[data-act="savebill"]').click();
  assert.equal(await page.locator('[data-act="savebill"]').count(), 0);
  assert.deepEqual(errors, []);
});

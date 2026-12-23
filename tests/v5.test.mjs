// v5: bill lines against the trip list, pairing, quantities, correcting a saved bill. Mock data only (see the ledger in CLAUDE.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch } from './helpers.mjs';

let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

const item = (id, name, alias) => ({ id, name, de: '', alias, sec: 'tsx', alt: '', pic: '', auto: true });
const SEED = {
  v: 1,
  secs: [{ id: 'tsx', name: 'Test Section Beta', pic: 'generic-basket' }],
  items: [item('ta', 'Test Item Alpha', 'testalpha'), item('tb', 'Test Item Beta', ''), item('tg', 'Test Item Gamma', '')],
  sel: {}, picked: {}, mode: { pizza: 'ready', burger: 'ready' }, mealAdded: {}, unmatched: [], learn: {}, pref: { de: true },
  history: [{ ts: Date.now() - 86400000, items: [['Test Item Alpha', 2, 'generic-basket', 'pack', 'ta'], ['Test Item Beta', 1, 'generic-basket', 'pc', 'tb']] }]
};
const BILLTEXT = ['TEST SHOP ONE', 'TESTALPHA 1,29 A', 'TEST EXTRA ITEM 2,49 B', 'SUMME EUR 3,78'].join('\n');

async function review(browser, size, scheme) {
  const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((s) => { sessionStorage.setItem('titi-splash', '1'); if (!localStorage.getItem('titi-v1')) localStorage.setItem('titi-v1', JSON.stringify(s)); }, SEED);
  await page.goto(server.url);
  await page.locator('[data-act="tab"][data-tab="settings"]').click();
  await page.locator('[data-act="openhist"]').click();
  await page.locator('[data-act="day"]').first().click();
  await page.locator('[data-act="addbill"]').click();
  await page.fill('#billtext', BILLTEXT);
  await page.locator('[data-act="readbill"]').click();
  return { page, errors };
}
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test('v5 review pairs a missing planned item with a bill line, and a saved bill can be corrected', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  for (const [size, scheme] of [[{ width: 390, height: 844 }, 'light'], [{ width: 1470, height: 900 }, 'dark']]) {
    const { page, errors } = await review(browser, size, scheme);
    assert.match(await page.locator('main').innerText(), /on your list, not found yet \(1\)/i);
    assert.ok(await fits(page));
    await page.locator('[data-act="findline"][data-id="tb"]').click();
    assert.match(await page.locator('.sheet .tt').innerText(), /Test Item Beta/);
    assert.match(await page.locator('.sheet [data-act="linkline"]').first().innerText(), /TEST EXTRA ITEM/);
    await page.locator('.sheet [data-act="linkline"]').first().click();
    assert.equal(await page.locator('[data-act="findline"]').count(), 0);
    await page.locator('[data-act="savebill"]').click();
    const body = await page.locator('.hday .body').innerText();
    assert.match(body, /1 pack less/);
    assert.ok(!/extra, not planned|not bought/i.test(body));
    // correct the saved bill: the learned name is kept, then changed to another item
    await page.locator('[data-act="editbill"]').click();
    assert.match(await page.locator('.brow', { hasText: 'TEST EXTRA ITEM' }).innerText(), /Test Item Beta/);
    await page.locator('.brow', { hasText: 'TEST EXTRA ITEM' }).click();
    await page.fill('#pickq', 'Gamma');
    await page.locator('.sheet [data-act="setline"][data-id="tg"]').click();
    assert.match(await page.locator('main').innerText(), /not on your list \(1\)/i);
    assert.ok(await fits(page));
    await page.locator('[data-act="savebill"]').click();
    const after = await page.locator('.hday .body').innerText();
    assert.match(after, /extra, not planned/i); assert.match(after, /not bought/i);
    // leaving the correction without saving changes nothing
    await page.locator('[data-act="editbill"]').click();
    await page.locator('[data-act="billagain"]').click();
    assert.equal(await page.locator('.hday .body').innerText(), after);
    assert.deepEqual(errors, []);
    await page.context().close();
  }
});

test('v5 every till word belongs to an item in the built-in list', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(server.url);
  const bad = await page.evaluate(() => { const ids = window.__TITI.state().items.map((i) => i.id); return Object.keys(TILL).filter((k) => !ids.includes(k)); });
  assert.deepEqual(bad, []);
});

test('v5 a trip can be made straight from a bill, without a list beforehand', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  for (const [size, scheme, seed] of [[{ width: 390, height: 844 }, 'light', SEED], [{ width: 1470, height: 900 }, 'dark', { ...SEED, history: [] }]]) {
    const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript((s) => { sessionStorage.setItem('titi-splash', '1'); if (!localStorage.getItem('titi-v1')) localStorage.setItem('titi-v1', JSON.stringify(s)); }, seed);
    await page.goto(server.url);
    await page.locator('[data-act="tab"][data-tab="settings"]').click();
    await page.locator('[data-act="openhist"]').click();
    await page.locator('[data-act="billtrip"]').click();
    await page.fill('#billtext', ['TEST SHOP ONE', 'TESTALPHA 1,29 A', 'TESTALPHA 1,29 A', 'SUMME EUR 2,58'].join('\n'));
    await page.locator('[data-act="readbill"]').click();
    const today = await page.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    assert.equal(await page.inputValue('#billdate'), today);
    assert.ok(await fits(page));
    await page.locator('[data-act="savebill"]').click();
    const body = await page.locator('.hday .body').innerText();
    assert.match(body, /on the bill/i);
    assert.ok(!/not bought|bought as planned|extra, not planned/i.test(body));
    const trip = await page.evaluate(() => window.__TITI.state().history[0]);
    assert.equal(trip.unplanned, true);
    assert.deepEqual(trip.items.map((x) => [x[0], x[1], x[3], x[4]]), [['Test Item Alpha', 2, 'pc', 'ta']]);
    assert.equal(await page.evaluate(() => window.__TITI.state().history.length), seed.history.length + 1);
    // correcting the trip keeps its items in step with the bill
    await page.locator('[data-act="editbill"]').click();
    await page.locator('.brow', { hasText: 'TESTALPHA' }).first().click();
    await page.fill('#pickq', 'Gamma');
    await page.locator('.sheet [data-act="setline"][data-id="tg"]').click();
    await page.locator('[data-act="savebill"]').click();
    assert.deepEqual(await page.evaluate(() => window.__TITI.state().history[0].items.map((x) => [x[4], x[1]])), [['tg', 2]]);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});

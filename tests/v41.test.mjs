// v4.1: Add past trip, safe copy and recovery, protection status, new-list warning, migration of saved v3 and v4 data.
// Mock data only (see the ledger in CLAUDE.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, SIZES, SCHEMES } from './helpers.mjs';

let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

const ITEMS = [
  { id: 'ta', name: 'Test Item Alpha', de: 'Testalpha', alias: 'testalpha', sec: 'tsx', alt: '', pic: '', auto: true },
  { id: 'tb', name: 'Test Item Beta', de: '', alias: 'testbeta', sec: 'tsx', alt: '', pic: '', auto: true },
  { id: 'tg', name: 'Test Item Gamma', de: '', alias: '', sec: 'tsx', alt: '', pic: '', auto: true }
];
const SECS = [{ id: 'tsx', name: 'Test Section Beta', pic: 'generic-basket' }];
const TRIP = () => ({ ts: Date.now() - 86400000, items: [['Test Item Alpha', 2, 'generic-basket', 'pc', 'ta'], ['Test Item Beta', 1, 'generic-basket', 'pc', 'tb']] });
const V4 = () => ({ v: 1, secs: SECS, items: ITEMS, sel: {}, picked: {}, mode: { pizza: 'ready', burger: 'ready' }, mealAdded: {}, unmatched: [], learn: { testalpha: 'ta' }, pref: { de: true },
  history: [Object.assign(TRIP(), { shop: 'Test Shop One', bill: { total: 5.07, lines: [{ till: 'TESTALPHA', qty: 2, price: 1.29, id: 'ta' }] } })] });
const V3 = () => ({ v: 1, secs: SECS, items: ITEMS, sel: { tg: { q: 1, u: 'pc' } }, picked: {}, mode: { pizza: 'ready', burger: 'ready' }, mealAdded: {}, history: [TRIP()] });

async function open(browser, seed, size = { width: 390, height: 844 }, scheme = 'light') {
  const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((s) => {
    try { sessionStorage.setItem('titi-splash', '1'); if (s && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('titi-v1', JSON.stringify(s)); } } catch (e) { /* ignore */ }
  }, seed);
  await page.goto(server.url);
  return { page, ctx, errors };
}
const settings = (p) => p.locator('[data-act="tab"][data-tab="settings"]').click();
async function mirrorReady(p) {
  for (let i = 0; i < 50; i++) {
    if (await p.evaluate(() => window.__TITI.mirrorGet().then((v) => !!v, () => false))) return;
    await p.waitForTimeout(100);
  }
  throw new Error('the safe copy was not written');
}
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test('Add past trip: date and items entered by the person, joins History, bill can follow', async () => {
  const browser = await launch('chromium');
  for (const size of SIZES) for (const scheme of SCHEMES) {
    const { page: p, ctx, errors } = await open(browser, Object.assign(V4(), { history: [TRIP()] }), size, scheme);
    await settings(p);
    await p.locator('[data-act="openhist"]').click();
    const plus = p.locator('[data-act="addtrip"]');
    const box = await plus.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44, 'plus is at least 44 px');
    await plus.click();
    assert.ok(await noOverflow(p), 'no sideways overflow in the sheet');
    // choose a date three days back
    const date = await p.evaluate(() => { const d = new Date(Date.now() - 3 * 86400000); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); });
    await p.locator('#ptdate').fill(date);
    await p.locator('#ptq').fill('gamma');
    await p.locator('[data-act="ptadd"]').first().click();
    await p.locator('[data-act="ptinc"]').first().click();
    await p.locator('#ptq').fill('test extra item');
    await p.locator('[data-act="ptnew"]').click();
    assert.equal(await p.locator('.ptline').count(), 2);
    assert.match(await p.locator('.ptline').first().textContent(), /Test Item Gamma[\s\S]*2 pc/);
    await p.locator('[data-act="ptdel"]').nth(1).click();
    await p.locator('#ptq').fill('test extra item');
    await p.locator('[data-act="ptnew"]').click();
    await p.locator('[data-act="ptsave"]').click();
    assert.equal(await p.locator('.sheet').count(), 0, 'sheet closed after saving');
    assert.equal(await p.locator('.hday').count(), 2, 'two trips in History');
    const st = await p.evaluate(() => window.__TITI.state().history.map((h) => ({ ts: h.ts, n: h.items.length, first: h.items[0][0] })));
    assert.ok(st[0].ts > st[1].ts, 'newest first');
    const added = st.find((x) => x.first === 'Test Item Gamma');
    assert.equal(added.first, 'Test Item Gamma');
    const ds = await p.evaluate((ts) => { const d = new Date(ts); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }, added.ts);
    assert.equal(ds, date, 'trip is stored on the chosen date');
    assert.ok(await noOverflow(p));
    // the bill can be added to the new trip like to any other
    await p.locator('[data-act="day"]').nth(1).click();
    assert.equal(await p.locator('[data-act="addbill"]').count(), 1);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  await browser.close();
});

test('Add past trip refuses an empty trip and a future date', async () => {
  const browser = await launch('chromium');
  const { page: p, ctx, errors } = await open(browser, V4());
  await settings(p); await p.locator('[data-act="openhist"]').click(); await p.locator('[data-act="addtrip"]').click();
  await p.locator('[data-act="ptsave"]').click();
  assert.match(await p.locator('.syncmsg').textContent(), /at least one item/);
  await p.locator('#ptq').fill('alpha'); await p.locator('[data-act="ptadd"]').first().click();
  const fut = await p.evaluate(() => { const d = new Date(Date.now() + 5 * 86400000); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); });
  await p.locator('#ptdate').fill(fut);
  await p.locator('[data-act="ptsave"]').click();
  assert.match(await p.locator('.syncmsg').textContent(), /future/);
  assert.equal(await p.evaluate(() => window.__TITI.state().history.length), 1);
  assert.deepEqual(errors, []);
  await ctx.close(); await browser.close();
});

test('Safe copy: a missing or damaged main copy is restored automatically', async () => {
  const browser = await launch('chromium');
  for (const damage of ['missing', 'damaged', 'emptied']) {
    const { page: p, ctx, errors } = await open(browser, V4());
    await mirrorReady(p);
    await p.evaluate((d) => {
      if (d === 'missing') localStorage.removeItem('titi-v1');
      else if (d === 'damaged') localStorage.setItem('titi-v1', '{"v":1,"secs":[');
      else { const s = JSON.parse(localStorage.getItem('titi-v1')); s.history = []; localStorage.setItem('titi-v1', JSON.stringify(s)); }
    }, damage);
    await p.reload();
    await p.waitForFunction(() => window.__TITI.state().history.length === 1, null, { timeout: 5000 });
    const h = await p.evaluate(() => window.__TITI.state().history[0]);
    assert.equal(h.shop, 'Test Shop One', damage + ': shop kept');
    assert.equal(h.bill.total, 5.07, damage + ': bill kept');
    assert.equal(await p.evaluate(() => Object.keys(window.__TITI.state().learn).length), 1, damage + ': learned names kept');
    await settings(p);
    assert.match(await p.locator('[data-act="openhist"]').textContent(), /1 trip/);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  await browser.close();
});

test('A brand-new copy with no safe copy starts empty and does not fail', async () => {
  const browser = await launch('chromium');
  const { page: p, ctx, errors } = await open(browser, null);
  await settings(p);
  assert.match(await p.locator('[data-act="openhist"]').textContent(), /No trips yet/);
  assert.deepEqual(errors, []);
  await ctx.close(); await browser.close();
});

test('Saved v3 and v4 data load into v4.1 without losing anything', async () => {
  const browser = await launch('chromium');
  {
    const { page: p, ctx, errors } = await open(browser, V3());
    const s = await p.evaluate(() => window.__TITI.state());
    assert.equal(s.history.length, 1);
    assert.equal(s.history[0].items.length, 2);
    assert.deepEqual(s.sel.tg, { q: 1, u: 'pc' });
    assert.deepEqual(s.learn, {});
    assert.equal(s.pref.de, true);
    assert.equal(await p.evaluate(() => window.__TITI.version), 'v4.1');
    await p.locator('[data-act="tab"][data-tab="shop"]').click();
    assert.match(await p.locator('main').textContent(), /Test Item Gamma/);
    await ctx.close(); assert.deepEqual(errors, []);
  }
  {
    const { page: p, ctx, errors } = await open(browser, V4());
    await settings(p);
    assert.match(await p.locator('[data-act="openspend"]').textContent(), /1 bill/);
    assert.match(await p.locator('main').textContent(), /version v4\.1/);
    await p.locator('[data-act="openhist"]').click(); await p.locator('[data-act="day"]').first().click();
    assert.match(await p.locator('.hday .body').textContent(), /5[.,]07/);
    await ctx.close(); assert.deepEqual(errors, []);
  }
  await browser.close();
});

test('Protection block in Settings shows storage, safe copy and shared list', async () => {
  const browser = await launch('chromium');
  for (const size of SIZES) for (const scheme of SCHEMES) {
    const { page: p, ctx, errors } = await open(browser, V4(), size, scheme);
    await mirrorReady(p);
    await p.waitForFunction(() => window.__TITI.persistState() !== 'unknown', null, { timeout: 5000 });
    await settings(p);
    const t = await p.locator('main').textContent();
    assert.match(t, /Protection/);
    assert.match(t, /Storage kept by the phone/);
    assert.match(t, /Safe copy on this phone[\s\S]*On/);
    assert.match(t, /Shared list[\s\S]*Not set up/);
    assert.match(t, /No backup file yet/);
    assert.ok(await noOverflow(p));
    for (const b of await p.locator('main .setrow').all()) { const bx = await b.boundingBox(); assert.ok(bx.height >= 44); }
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  await browser.close();
});

test('Start sharing on a copy with no trips warns first; a copy with trips does not', async () => {
  const browser = await launch('chromium');
  {
    const { page: p, ctx } = await open(browser, Object.assign(V4(), { history: [] }));
    await settings(p); await p.locator('[data-act="opensync"]').first().click();
    await p.locator('[data-act="syncstart"]').click();
    assert.equal(await p.locator('[data-act="syncstartanyway"]').count(), 1);
    assert.match(await p.locator('.sheet').textContent(), /no trips yet/);
    await p.locator('[data-act="syncjoinform"]').click();
    assert.equal(await p.locator('#syncin').count(), 1, 'goes to the join form');
    await ctx.close();
  }
  {
    const { page: p, ctx } = await open(browser, V4());
    await settings(p); await p.locator('[data-act="opensync"]').first().click();
    await p.locator('[data-act="syncstart"]').click();
    assert.equal(await p.locator('[data-act="syncstartanyway"]').count(), 0, 'no warning when trips exist');
    await ctx.close();
  }
  await browser.close();
});

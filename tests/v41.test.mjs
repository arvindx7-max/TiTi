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

async function open(browser, seed, size = { width: 390, height: 844 }, scheme = 'light', pre = null) {
  const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (pre) { await page.goto(server.url + 'sw.js'); await page.evaluate(pre); }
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
const more = async (p) => { await settings(p); await p.locator('[data-act="opensync"]').click(); await p.locator('[data-act="syncmore"]').click(); };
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
    assert.match(await p.evaluate(() => window.__TITI.version), /^v[5-8](\.\d+)?$/);
    await p.locator('[data-act="tab"][data-tab="shop"]').click();
    assert.match(await p.locator('main').textContent(), /Test Item Gamma/);
    await ctx.close(); assert.deepEqual(errors, []);
  }
  {
    const { page: p, ctx, errors } = await open(browser, V4());
    await settings(p);
    assert.match(await p.locator('[data-act="openspend"]').textContent(), /1 bill/);
    assert.match(await p.locator('main').textContent(), /version v8\.4/);
    await p.locator('[data-act="openhist"]').click(); await p.locator('[data-act="day"]').first().click();
    assert.match(await p.locator('.hday .body').textContent(), /5[.,]07/);
    await ctx.close(); assert.deepEqual(errors, []);
  }
  await browser.close();
});

test('Cloud backup row and More options show the state of this phone', async () => {
  const browser = await launch('chromium');
  for (const size of SIZES) for (const scheme of SCHEMES) {
    const { page: p, ctx, errors } = await open(browser, V4(), size, scheme);
    await mirrorReady(p);
    await p.waitForFunction(() => window.__TITI.persistState() !== 'unknown', null, { timeout: 5000 });
    await settings(p);
    assert.match(await p.locator('[data-act="opensync"]').textContent(), /Cloud backup[\s\S]*only on this phone/);
    await p.locator('[data-act="opensync"]').click(); await p.locator('[data-act="syncmore"]').click();
    await p.waitForFunction(() => /On/.test((document.querySelector('#prot-copy') || {}).textContent || ''), null, { timeout: 5000 });
    const t = await p.locator('.sheet').textContent();
    assert.match(t, /Storage kept by the phone/);
    assert.match(t, /Safe copy on this phone[\s\S]*On/);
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

// ---- review fixes (Gemini review of v4.1) ----
const FAKE_MORNING = () => {
  const real = Date; const f = new real(); f.setHours(9, 0, 0, 0); const off = f.getTime() - real.now();
  class D extends real { constructor(...a) { if (a.length) super(...a); else super(real.now() + off); } static now() { return real.now() + off; } }
  window.Date = D;
};

test('Add past trip: today as the default date saves, even before noon', async () => {
  const browser = await launch('chromium');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(FAKE_MORNING);
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.addInitScript((s) => { try { sessionStorage.setItem('titi-splash', '1'); if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('titi-v1', JSON.stringify(s)); } } catch (e) { /* ignore */ } }, V4());
  await p.goto(server.url);
  await settings(p); await p.locator('[data-act="openhist"]').click();
  for (let k = 0; k < 2; k++) {
    await p.locator('[data-act="addtrip"]').click();
    await p.locator('#ptq').fill('gamma'); await p.locator('[data-act="ptadd"]').first().click();
    await p.locator('[data-act="ptsave"]').click();
    assert.equal(await p.locator('.sheet').count(), 0, 'trip ' + (k + 1) + ' saved with the default date');
  }
  const r = await p.evaluate(() => { const h = window.__TITI.state().history; return { n: h.length, ts: h.map((x) => x.ts), now: Date.now() }; });
  assert.equal(r.n, 3);
  assert.equal(new Set(r.ts).size, 3, 'every trip has its own time');
  assert.ok(r.ts.every((t) => t <= r.now), 'no trip lies in the future');
  assert.deepEqual(errors, []);
  await ctx.close(); await browser.close();
});

test('Add past trip: a long new name fits at 390 px, controls are 44 px, a duplicate new name is added once', async () => {
  const browser = await launch('chromium');
  for (const scheme of SCHEMES) {
    const { page: p, ctx, errors } = await open(browser, V4(), { width: 390, height: 844 }, scheme);
    await settings(p); await p.locator('[data-act="openhist"]').click(); await p.locator('[data-act="addtrip"]').click();
    for (let k = 0; k < 2; k++) { await p.locator('#ptq').fill('test extra item with a very long name that must wrap nicely'); await p.locator('[data-act="ptnew"]').click(); }
    assert.equal(await p.locator('.ptline').count(), 1, 'the same new name is added once');
    assert.ok(await noOverflow(p));
    const vw = 390;
    for (const a of ['ptdec', 'ptinc', 'ptdel']) { const b = await p.locator('.ptline [data-act="' + a + '"]').boundingBox(); assert.ok(b.width >= 44 && b.height >= 44, a + ' is 44 px'); assert.ok(b.x >= 0 && b.x + b.width <= vw, a + ' is inside the screen'); }
    const inc = await p.locator('.ptline [data-act="ptinc"]').boundingBox(), del = await p.locator('.ptline [data-act="ptdel"]').boundingBox();
    assert.ok(del.x - (inc.x + inc.width) >= 24, 'remove sits well apart from plus');
    const nm = await p.locator('.ptline .nm').boundingBox(); assert.ok(nm.width >= 150, 'the name has room');
    assert.equal(await p.locator('#ptq').getAttribute('maxlength'), '60');
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  await browser.close();
});

test('Recovery also works when something was already ticked on the emptied copy, and keeps the tick', async () => {
  const browser = await launch('chromium');
  const { page: p, ctx, errors } = await open(browser, V4());
  await mirrorReady(p);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('titi-v1')); s.history = []; s.sel = { tg: { q: 1, u: 'pc' } }; localStorage.setItem('titi-v1', JSON.stringify(s)); });
  await p.reload();
  await p.waitForFunction(() => window.__TITI.state().history.length === 1, null, { timeout: 5000 });
  assert.deepEqual(await p.evaluate(() => Object.keys(window.__TITI.state().sel)), ['tg'], 'the ticked item stays');
  assert.equal(await p.evaluate(() => window.__TITI.state().history[0].bill.total), 5.07);
  assert.deepEqual(errors, []);
  await ctx.close(); await browser.close();
});

test('Safe copy is kept when the database already exists without its store, also on the next launch', async () => {
  const browser = await launch('chromium');
  const { page: p, ctx, errors } = await open(browser, V4(), { width: 390, height: 844 }, 'light',
    () => new Promise((res) => { const r = indexedDB.open('titi', 1); r.onsuccess = () => { r.result.close(); res(); }; }));
  await mirrorReady(p);
  await p.reload();
  await mirrorReady(p);
  await settings(p); await p.locator('[data-act="opensync"]').click(); await p.locator('[data-act="syncmore"]').click();
  await p.waitForFunction(() => /On/.test((document.querySelector('#prot-copy') || {}).textContent || ''), null, { timeout: 5000 });
  await p.evaluate(() => { localStorage.removeItem('titi-v1'); });
  await p.reload();
  await p.waitForFunction(() => window.__TITI.state().history.length === 1, null, { timeout: 5000 });
  assert.deepEqual(errors, []);
  await ctx.close(); await browser.close();
});

test('A damaged note about the last backup file does not break Settings, and the date comes back after recovery', async () => {
  const browser = await launch('chromium');
  const { page: p, ctx, errors } = await open(browser, V4());
  for (const bad of ['5', '[1]', '{"backup":"x"}', '{"backup":1e999}']) {
    await p.evaluate((b) => localStorage.setItem('titi-meta', b), bad);
    await p.reload(); await more(p);
    const t = await p.locator('.sheet').textContent();
    assert.match(t, /No backup file yet/, bad);
    assert.doesNotMatch(t, /Invalid Date/);
  }
  await p.evaluate(() => localStorage.removeItem('titi-meta'));
  await p.reload(); await mirrorReady(p);
  await p.evaluate((st) => window.__TITI.setMeta('backup', st), Date.now() - 86400000);
  for (let i = 0; i < 50 && !(await p.evaluate(() => window.__TITI.mirrorGet('meta').then((v) => !!v, () => false))); i++) await p.waitForTimeout(100);
  await p.evaluate(() => { localStorage.removeItem('titi-v1'); localStorage.removeItem('titi-meta'); });
  await p.reload();
  await p.waitForFunction(() => window.__TITI.state().history.length === 1, null, { timeout: 5000 });
  await more(p);
  await p.waitForFunction(() => /Last file made/.test(document.querySelector('.sheet').textContent), null, { timeout: 5000 });
  assert.deepEqual(errors, []);
  await ctx.close(); await browser.close();
});

test('Add past trip: the unit of every line can be changed (pack), the date box fits the sheet', async () => {
  const browser = await launch('chromium');
  for (const size of SIZES) for (const scheme of SCHEMES) {
    const { page: p, ctx, errors } = await open(browser, V4(), size, scheme);
    await settings(p); await p.locator('[data-act="openhist"]').click(); await p.locator('[data-act="addtrip"]').click();
    await p.locator('#ptq').fill('alpha'); await p.locator('[data-act="ptadd"]').first().click();
    await p.locator('#ptq').fill('test extra item'); await p.locator('[data-act="ptnew"]').click();
    const chips = p.locator('.ptline').first().locator('[data-act="ptunit"]');
    assert.equal(await chips.count(), 5);
    for (const c of await chips.all()) { const b = await c.boundingBox(); assert.ok(b.height >= 44, 'unit chip is 44 px high'); }
    await p.locator('.ptline').nth(0).locator('[data-act="ptunit"][data-u="pack"]').click();
    await p.locator('.ptline').nth(1).locator('[data-act="ptunit"][data-u="g"]').click();
    await p.locator('.ptline').nth(1).locator('[data-act="ptinc"]').click();
    assert.equal(await p.locator('.ptline').nth(0).locator('[aria-pressed="true"]').textContent(), 'Packs');
    assert.match(await p.locator('.ptline').nth(0).locator('.de').textContent(), /1 pack/i);
    const dateBox = await p.locator('#ptdate').boundingBox(), sheet = await p.locator('.sheet').boundingBox();
    assert.ok(dateBox.x >= sheet.x && dateBox.x + dateBox.width <= sheet.x + sheet.width + 1, 'date box inside the sheet');
    for (const c of await p.locator('.ptline [data-act="ptunit"]').all()) { const b = await c.boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= size.width, 'chip inside the screen'); }
    await p.locator('[data-act="ptsave"]').click();
    const t = await p.evaluate(() => window.__TITI.state().history[0].items.map((x) => [x[0], x[1], x[3]]));
    assert.deepEqual(t.find((x) => x[0] === 'Test Item Alpha').slice(2), ['pack']);
    assert.deepEqual(t.find((x) => x[0] === 'Test Extra Item').slice(1), [600, 'g']);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  await browser.close();
});

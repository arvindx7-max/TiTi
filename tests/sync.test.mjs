// v2 sync. A fake Firestore (in memory, mock data only) stands in for the real project; nothing here touches the internet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch } from './helpers.mjs';

const kind = (process.env.BROWSERS || 'chromium').split(',')[0];
let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

// A tiny stand-in for the database, with the same rules as the real one: records only, fields c and t, no deleting, no listing of spaces.
function fakeFirestore() {
  const docs = new Map(); let n = 0; const log = []; let down = false;
  const fs = { docs, log, setDown(v) { down = v; }, reads: 0 };
  fs.handler = async (route) => {
    const req = route.request(), url = new URL(req.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    log.push({ path: url.pathname, referer: req.headers()['referer'] });
    if (down) return route.abort('internetdisconnected');
    if (!url.searchParams.get('key')) return route.fulfill({ status: 403, headers: cors, body: '{}' });
    const body = JSON.parse(req.postData() || '{}');
    if (url.pathname.endsWith(':commit')) {
      const t = `2030-01-01T00:00:00.${String(++n).padStart(6, '0')}Z`, staged = [];
      for (const w of body.writes) {
        const m = /\/spaces\/([A-Za-z0-9_-]{32})\/records\/([A-Za-z0-9_-]{1,64})$/.exec(w.update.name);
        const keys = Object.keys(w.update.fields || {});
        if (!m || keys.join() !== 'c' || typeof w.update.fields.c.stringValue !== 'string' || w.update.fields.c.stringValue.length >= 100000 || w.updateTransforms?.[0]?.setToServerValue !== 'REQUEST_TIME') return route.fulfill({ status: 403, headers: cors, body: '{}' });
        staged.push([w.update.name, { c: w.update.fields.c.stringValue, t }]);
      }
      staged.forEach(([k, v]) => docs.set(k, v));
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ writeResults: [], commitTime: t }) });
    }
    if (url.pathname.endsWith(':runQuery')) {
      const space = /\/spaces\/([A-Za-z0-9_-]{32}):runQuery$/.exec(url.pathname);
      if (!space) return route.fulfill({ status: 403, headers: cors, body: '{}' });
      const sq = body.structuredQuery, f = sq.where?.fieldFilter;
      let rows = [...docs.entries()].filter(([k]) => k.includes(`/spaces/${space[1]}/records/`)).map(([k, v]) => ({ name: k, ...v })).sort((a, b) => (a.t < b.t ? -1 : 1));
      if (f) rows = rows.filter((r) => (f.op === 'GREATER_THAN' ? r.t > f.value.timestampValue : r.t >= f.value.timestampValue));
      rows = rows.slice(0, sq.limit);
      fs.reads += rows.length;
      const out = rows.length ? rows.map((r) => ({ document: { name: r.name, fields: { c: { stringValue: r.c }, t: { timestampValue: r.t } } }, readTime: t0() })) : [{ readTime: t0() }];
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(out) });
    }
    return route.fulfill({ status: 404, headers: cors, body: '{}' });
  };
  const t0 = () => '2030-01-01T00:00:00Z';
  return fs;
}

async function phone(browser, fs, scheme = 'light', size = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await ctx.newPage();
  page.hits = 0;
  await ctx.route('https://firestore.googleapis.com/**', (r) => { if (r.request().method() !== 'OPTIONS') page.hits++; return fs.handler(r); });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(() => { try { sessionStorage.setItem('titi-splash', '1'); } catch (e) { /* ignore */ } });
  await page.goto(server.url);
  page.errors = errors; page.ctx = ctx;
  return page;
}
const state = (p) => p.evaluate(() => window.__TITI.state());
async function openSync(p) { await p.locator('nav button', { hasText: 'Settings' }).click(); await p.locator('[data-act="opensync"]').click(); }
async function onPlan(p) { await p.locator('nav button', { hasText: 'Plan' }).click(); }
async function closeSheet(p) { await p.locator('.sheet [data-act="closesheet"]').click(); await onPlan(p); }
async function startSharing(p) {
  await openSync(p);
  await p.locator('[data-act="syncstart"]').click(); if (await p.locator('[data-act="syncstartanyway"]').count()) await p.locator('[data-act="syncstartanyway"]').click();
  await p.waitForSelector('#synccode');
  return p.locator('#synccode').inputValue();
}
async function joinWith(p, code) {
  await openSync(p);
  await p.locator('[data-act="syncjoinform"]').click();
  await p.fill('#syncin', code);
  await p.locator('[data-act="syncjoin"]').click();
}
const now = (p) => p.evaluate(() => window.TITI_SYNC.now());

test('sync: two phones stay in step, the server only holds scrambled data', async (t) => {
  const browser = await launch(kind); t.after(() => browser.close());
  const fs = fakeFirestore();
  const a = await phone(browser, fs), b = await phone(browser, fs);

  assert.match(await a.locator('.homehead .saved').textContent(), /Saved on this device/);
  assert.equal(fs.log.length, 0, 'no network traffic while sync is off');

  const code = await startSharing(a);
  assert.match(code, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(fs.docs.size > 100, 'the whole list was sent');
  const stored = JSON.stringify([...fs.docs.entries()]);
  for (const word of ['Tomatoes', 'tomatoes', 'Dairy', 'milk', 'Vegetables', 'item:', 'sec:']) assert.ok(!stored.includes(word), 'nothing readable on the server: ' + word);
  assert.ok(fs.log.every((x) => x.path.startsWith('/v1/projects/')));
  assert.ok(fs.log.every((x) => /^http:\/\/127\.0\.0\.1:\d+\/$/.test(x.referer || '')), 'only the app address is sent as referrer, no path');
  await closeSheet(a);
  await onPlan(a);
  assert.match(await a.locator('.homehead .saved').textContent(), /^Synced /);

  // phone B joins with the code
  await joinWith(b, code);
  await b.waitForSelector('.syncst');
  assert.match(await b.locator('.syncst').textContent(), /Synced/);
  await closeSheet(b);
  assert.equal(await b.locator('.tile').count(), 14);

  // a change on A shows up on B
  await a.locator('.tile', { hasText: 'Dairy' }).click();
  await a.locator('[data-row="milk"]').locator('.chk').click();
  await a.locator('[data-act="back"]').click();
  await new Promise((r) => setTimeout(r, 1200));   // push is sent shortly after the change
  await now(b);
  await b.waitForFunction(() => !!window.__TITI.state().sel.milk);
  assert.equal((await state(b)).sel.milk.u, (await state(a)).sel.milk.u);

  // a new section and item made on A, then removed again
  await a.locator('.search [data-act="add"]').click();
  await a.fill('#sname', 'Test Section Beta');
  await a.click('[data-act="savesheet"]');
  await a.locator('.tile', { hasText: 'Test Section Beta' }).click();
  await a.locator('.pagehead [data-act="add"]').click();
  await a.fill('#sname', 'Test Item Alpha');
  await a.click('[data-act="savesheet"]');
  await new Promise((r) => setTimeout(r, 1200)); await now(b);
  await b.waitForFunction(() => window.__TITI.state().items.some((c) => c.name === 'Test Item Alpha'));
  assert.equal(await b.locator('.tile', { hasText: 'Test Section Beta' }).count(), 1);
  assert.equal(await b.locator('.tile').count(), 15);
  await a.locator('.pagehead [data-act="edit"]').click();
  await a.locator('[data-act="edititem"]').click();
  await a.click('[data-act="delsheet"]'); await a.click('[data-act="delsheet"]');
  await new Promise((r) => setTimeout(r, 1200)); await now(b);
  await b.waitForFunction(() => !window.__TITI.state().items.some((c) => c.name === 'Test Item Alpha'));

  // shopping on B is logged on A (history)
  await b.locator('nav button', { hasText: 'Shop' }).click();
  await b.locator('.srow').first().click();
  await b.locator('[data-act="mark"]').click();
  await new Promise((r) => setTimeout(r, 1200)); await now(a);
  await a.waitForFunction(() => window.__TITI.state().history.length === 1);
  assert.equal((await state(a)).sel.milk, undefined);

  // idle polling reads nothing (so the free daily quota is safe)
  await now(a); await now(b); await now(a); await now(b);   // each phone first reads back its own last changes
  const before = fs.reads; await now(a); await now(b);
  assert.equal(fs.reads, before);
  assert.deepEqual([a.errors, b.errors], [[], []]);
});

test('sync: the automatic check picks up a change within a few seconds', async (t) => {
  const browser = await launch(kind); t.after(() => browser.close());
  const fs = fakeFirestore();
  const a = await phone(browser, fs), b = await phone(browser, fs);
  const code = await startSharing(a); await closeSheet(a);
  await joinWith(b, code); await b.waitForSelector('.syncst'); await closeSheet(b);
  await a.locator('.tile', { hasText: 'Dairy' }).click();
  await a.locator('[data-row="milk"]').locator('.chk').click();
  await b.waitForFunction(() => !!window.__TITI.state().sel.milk, null, { timeout: 15000 });
});

test('sync: offline changes wait and are sent later; a change made here is never overwritten by a stale copy', async (t) => {
  const browser = await launch(kind); t.after(() => browser.close());
  const fs = fakeFirestore();
  const a = await phone(browser, fs), b = await phone(browser, fs);
  const code = await startSharing(a); await closeSheet(a);
  await joinWith(b, code); await b.waitForSelector('.syncst'); await closeSheet(b);

  fs.setDown(true);
  await b.locator('.tile', { hasText: 'Dairy' }).click();
  await b.locator('[data-row="eggs"]').locator('.chk').click();
  await b.locator('[data-act="back"]').click();
  await b.waitForFunction(() => /Offline/.test(document.querySelector('.homehead .saved').textContent), null, { timeout: 8000 });
  assert.match(await b.locator('.homehead .saved').textContent(), /1 waiting/);
  assert.ok((await state(b)).sel.eggs, 'the list still works offline');
  await b.reload();
  assert.ok((await state(b)).sel.eggs, 'and survives a reload');
  fs.setDown(false);
  await now(b);
  await a.waitForTimeout(300); await now(a);
  await a.waitForFunction(() => !!window.__TITI.state().sel.eggs);
  await onPlan(b);
  assert.match(await b.locator('.homehead .saved').textContent(), /^Synced /);
});

test('sync: wrong or unknown codes are refused, a link opens the join screen but never joins by itself, stopping keeps the list', async (t) => {
  const browser = await launch(kind); t.after(() => browser.close());
  const fs = fakeFirestore();
  const a = await phone(browser, fs), c = await phone(browser, fs);
  const code = await startSharing(a); await closeSheet(a);

  await joinWith(c, 'not a code');
  assert.match(await c.locator('.syncmsg').textContent(), /not a recovery code/i);
  await c.fill('#syncin', 'A'.repeat(43));
  await c.locator('[data-act="syncjoin"]').click();
  await c.waitForSelector('.syncmsg:has-text("No shared list")');
  assert.equal(await c.evaluate(() => window.TITI_SYNC.on()), false);

  const d = await phone(browser, fs);
  await d.goto(server.url + '?from=link#join=' + code);
  await d.waitForSelector('#syncin');
  assert.equal(await d.locator('#syncin').inputValue(), code);
  assert.equal(await d.evaluate(() => location.hash), '');
  assert.equal(await d.evaluate(() => window.TITI_SYNC.on()), false, 'not joined until the button is tapped');
  await d.locator('[data-act="syncjoin"]').click();
  await d.waitForSelector('.syncst');

  // phone A stops sharing: two taps, list stays, no more traffic
  await openSync(a);
  await a.locator('[data-act="syncmore"]').click();
  await a.locator('[data-act="syncstop"]').click();
  assert.match(await a.locator('[data-act="syncstop"]').textContent(), /Tap again/);
  await a.locator('[data-act="syncstop"]').click();
  const n = a.hits; await a.waitForTimeout(6500);
  assert.equal(a.hits, n, 'no more traffic after stopping');
  await onPlan(a);
  assert.equal(await a.locator('.tile').count(), 14);
  assert.match(await a.locator('.homehead .saved').textContent(), /Saved on this device/);
  assert.equal(await a.evaluate(() => localStorage.getItem('titi-sync-v1')), null);
});

for (const scheme of ['light', 'dark']) {
  for (const size of [{ width: 390, height: 844 }, { width: 1470, height: 900 }]) {
    test(`sync screens fit and are readable: ${size.width}px ${scheme}`, async (t) => {
      const browser = await launch(kind); t.after(() => browser.close());
      const fs = fakeFirestore();
      const a = await phone(browser, fs, scheme, size);
      await openSync(a);
      const check = async () => {
        const bad = await a.evaluate(() => {
          const sh = document.querySelector('.sheet'); const out = [];
          if (sh.scrollWidth > sh.clientWidth + 1) out.push('sheet scrolls sideways');
          sh.querySelectorAll('button').forEach((b) => { const r = b.getBoundingClientRect(); if (r.width && (r.width < 44 || r.height < 44)) out.push('small: ' + b.textContent); });
          return out;
        });
        assert.deepEqual(bad, []);
      };
      await check();
      if (process.env.SHOTS) await a.screenshot({ path: `${process.env.SHOTS}/sync-off-${size.width}-${scheme}.png` });
      await a.locator('[data-act="syncjoinform"]').click(); await check();
      if (process.env.SHOTS) await a.screenshot({ path: `${process.env.SHOTS}/sync-join-${size.width}-${scheme}.png` });
      await a.locator('[data-act="syncback"]').click();
      await a.locator('[data-act="syncstart"]').click(); if (await a.locator('[data-act="syncstartanyway"]').count()) await a.locator('[data-act="syncstartanyway"]').click(); await a.waitForSelector('#synccode'); await check();
      if (process.env.SHOTS) await a.screenshot({ path: `${process.env.SHOTS}/sync-invite-${size.width}-${scheme}.png` });
      await a.locator('[data-act="syncinvite"]').click(); await check();
      assert.deepEqual(a.errors, []);
    });
  }
}

test('sync: the security policy allows exactly one outside address, and no secret is in the sync files', async () => {
  const fsx = await import('node:fs');
  const html = fsx.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  const connect = csp.split(';').map((s) => s.trim()).find((s) => s.startsWith('connect-src'));
  assert.equal(connect, "connect-src 'self' https://firestore.googleapis.com");
  assert.ok(!/script-src[^;]*https?:/.test(csp), 'no outside scripts');
  const cfg = fsx.readFileSync(new URL('../js/sync-config.js', import.meta.url), 'utf8');
  assert.deepEqual([...cfg.matchAll(/(\w+):\s*'/g)].map((m) => m[1]), ['projectId', 'apiKey']);
  assert.ok(!/private|secret|service|admin|password/i.test(cfg.replace(/Never put a secret, a service account or an admin key in this file\./, '')));
});

test('v5.3 code is confirmed once, a fresh Home Screen icon restores, a file restore turns cloud backup off first', async (t) => {
  const browser = await launch(kind); t.after(() => browser.close());
  const fs = fakeFirestore();
  const a = await phone(browser, fs);
  const code = await startSharing(a);
  await a.locator('[data-act="syncsaved"]').click();
  assert.match(await a.locator('.syncst').textContent(), /Your data is safe/);
  // a backup file made now, then a newer trip that is only online
  await a.locator('[data-act="syncmore"]').click();
  await a.locator('[data-act="openbackup"]').click();
  await a.locator('[data-act="bkmake"]').click();
  await a.fill('#bpass', 'test-passphrase-only'); await a.fill('#bpass2', 'test-passphrase-only');
  const dl = a.waitForEvent('download');
  await a.locator('[data-act="domake"]').click();
  const file = await (await dl).path();
  // wait until both new records have really arrived at the server (now() returns at once while a send is running)
  const sent = fs.docs.size;
  await a.evaluate(() => { window.__TITI.apply([{ key: 'learn:testalpha', v: 'milk' }]); window.__TITI.state().learn.testalpha = 'milk'; window.__TITI.state().learn.testbeta = 'milk'; });
  for (let n = 0; n < 100 && fs.docs.size < sent + 2; n++) { await a.evaluate(() => window.TITI_SYNC.now()); await a.waitForTimeout(100); }
  assert.equal(fs.docs.size, sent + 2);
  const before = fs.docs.size;

  // a new icon opens on the welcome screen and gets everything back
  const b = await phone(browser, fs);
  await b.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await b.evaluate(() => localStorage.clear()); await b.reload();
  await b.waitForSelector('.welcome');
  assert.equal(await b.locator('nav').count(), 0);
  assert.ok(await b.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await b.fill('#wcode', code); await b.locator('[data-act="wrestore"]').click();
  await b.waitForSelector('nav');
  assert.equal(await b.evaluate(() => window.__TITI.state().learn.testbeta), 'milk');
  await b.reload(); await b.waitForSelector('nav');
  assert.equal(await b.locator('.welcome').count(), 0);

  // restoring the older file does not delete anything online
  if (await a.locator('.sheet').count()) await a.locator('.sheet [data-act="closesheet"]').click();
  await openSync(a); await a.locator('[data-act="syncmore"]').click(); await a.locator('[data-act="openrestore"]').click();
  assert.match(await a.locator('.sheet').textContent(), /turned off first/);
  await a.setInputFiles('#rfile', file); await a.fill('#rpass', 'test-passphrase-only');
  // a phone that cannot store the file keeps cloud backup on
  await a.evaluate(() => { const real = Storage.prototype.setItem; window.__real = real; Storage.prototype.setItem = function (k, v) { if (k === 'titi-v1') throw new Error('full'); return real.call(this, k, v); }; });
  await a.locator('[data-act="dorestore"]').click(); await a.locator('[data-act="dorestore"]').click();
  await a.waitForSelector('.sheet:has-text("Nothing was changed")');
  assert.equal(await a.evaluate(() => window.TITI_SYNC.on()), true);
  await a.evaluate(() => { Storage.prototype.setItem = window.__real; });
  await a.locator('[data-act="dorestore"]').click(); await a.locator('[data-act="dorestore"]').click();
  await a.waitForSelector('#syncin');
  assert.equal(await a.locator('#syncin').inputValue(), code);
  assert.equal(await a.evaluate(() => window.TITI_SYNC.on()), false);
  await a.waitForTimeout(1500);
  assert.equal(fs.docs.size, before);
  await a.locator('[data-act="syncjoin"]').click(); await a.waitForSelector('.syncst:has-text("Synced")');   // the card shows "Syncing" before the data has arrived
  assert.equal(await a.evaluate(() => window.__TITI.state().learn.testbeta), 'milk');
  assert.deepEqual(a.errors, []); assert.deepEqual(b.errors, []);
});

test('v5.3 turning cloud backup off during a send leaves no sync record behind', async (t) => {
  const browser = await launch(kind); t.after(() => browser.close());
  const fs = fakeFirestore();
  const real = fs.handler;
  let hold = null, arrived = null;
  fs.handler = async (route) => {
    if (hold && route.request().method() !== 'OPTIONS' && route.request().url().includes(':commit')) { arrived(); await hold; }
    return real(route);
  };
  const a = await phone(browser, fs);
  await startSharing(a);
  let release;
  hold = new Promise((r) => { release = r; });
  const reached = new Promise((r) => { arrived = r; });
  await a.evaluate(() => { window.__TITI.state().learn.testalpha = 'milk'; window.TITI_SYNC.now(); });
  await reached;
  await a.evaluate(() => window.TITI_SYNC.stop());
  release(); hold = null;
  await a.waitForTimeout(800);
  assert.equal(await a.evaluate(() => localStorage.getItem('titi-sync-v1')), null);
  assert.equal(await a.evaluate(() => window.TITI_SYNC.on()), false);
  assert.deepEqual(a.errors, []);
});

test('v6 sync: an own meal reaches the other phone, is deleted there too, and an empty record never removes it', async (t) => {
  const browser = await launch(kind); t.after(() => browser.close());
  const fs = fakeFirestore();
  const a = await phone(browser, fs), b = await phone(browser, fs);
  const code = await startSharing(a); await closeSheet(a);
  await joinWith(b, code); await b.waitForSelector('.syncst'); await closeSheet(b);
  await a.locator('nav button', { hasText: 'Meals' }).click();
  await a.locator('[data-act="mealadd"]').click();
  await a.fill('#mname', 'Test Item Gamma');
  await a.locator('[data-act="ingadd"][data-l="rest"]').click();
  await a.fill('#mq', 'Onions');
  await a.locator('[data-act="ingtoggle"][data-id="onions"]').click();
  await a.locator('.sheet .top [data-act="ingdone"]').click();
  await a.locator('[data-act="mealsave"]').click();
  await new Promise((r) => setTimeout(r, 1200)); await now(b);
  await b.waitForFunction(() => window.__TITI.state().meals.length === 1);
  // an older phone sends an empty record for something it does not know: the meal stays
  await b.evaluate(() => { const S = window.__TITI.state(); window.__TITI.applyMany([{ key: 'mymeal:' + S.meals[0].id, v: null }]); });
  assert.equal((await state(b)).meals.length, 1);
  await a.locator('[data-act="mealedit"]').click();
  const del = a.locator('[data-act="mealdel"]').first();
  await del.click(); await del.click();
  await new Promise((r) => setTimeout(r, 1200)); await now(b);
  await b.waitForFunction(() => window.__TITI.state().meals[0].del === true);
  assert.deepEqual([a.errors, b.errors], [[], []]);
});

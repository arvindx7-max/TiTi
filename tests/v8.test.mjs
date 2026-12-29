// v8: the new screens and the bill-reading fixes. Mock data only.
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
const nav = (page, tab) => click(page, `[data-act="tab"][data-tab="${tab}"]`);

test('B60 an impossible price is corrected and left to check, even when another line is wrong', () => {
  const r = BILL.parseBill('TESTALPHA 81,29 A\nTESTBETA 2,00 A\nSUMME 9,99');
  assert.equal(r.lines[0].price, 1.29);
  assert.equal(r.lines[0].read, 81.29);
  assert.ok(r.lines[0].flags.includes('guess'));
  assert.equal(r.ok, false);
});
test('B62 small misreads: tax letter as 0, a space inside the price, a misread total word', () => {
  const r = BILL.parseBill('TESTALPHA 1,29 0\nTESTBETA 2, 50 A\nSUMNE EUR 3,79');
  assert.deepEqual(r.lines.map((l) => l.price), [1.29, 2.5]);
  assert.equal(r.total, 3.79);
  assert.equal(r.ok, true);
  // a product that only looks a little like a total word stays a product
  assert.equal(BILL.parseBill('TESTALPHA 5,00 A\nSUMMER 1,00 A\nSUMME 6,00').lines.length, 2);
});
test('B66 a product starting with Total does not end the reading', () => {
  const r = BILL.parseBill('TOTAL TESTALPHA 1,29 A\nTESTBETA 2,00 A\nTOTAL EUR 3,29');
  assert.equal(r.lines.length, 2);
  assert.equal(r.total, 3.29);
});
test('I30 a learned till name with one wrong letter is still found', () => {
  const learned = { testalpha: 'a' };
  assert.equal(BILL.matchName('TESTALPHO', [], learned, []).id, 'a');
  assert.equal(BILL.matchName('TESTGAMMA', [], learned, []).id, null);
  assert.equal(BILL.matchName('TESTALPHO', [], { testalpha: 'a', testalphi: 'b' }, []).id, null);
});
test('B61 a photo is cut to the paper; a full page is left alone', async () => {
  const { page, ctx } = await open();
  const boxes = await page.evaluate(() => {
    const draw = (bg) => { const c = document.createElement('canvas'); c.width = 800; c.height = 1000; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 800, 1000); x.fillStyle = '#f4f4f4'; x.fillRect(250, 100, 300, 800); x.fillStyle = '#222'; for (let y = 140; y < 860; y += 40) x.fillRect(280, y, 220, 10); return window.TITI_SCAN.paperBox(c, 800, 1000); };
    return { dark: draw('#303030'), light: draw('#eeeeee') };
  });
  assert.ok(boxes.dark && boxes.dark.x > 180 && boxes.dark.x <= 252 && boxes.dark.x + boxes.dark.w >= 548 && boxes.dark.x + boxes.dark.w < 620, JSON.stringify(boxes.dark));
  assert.ok(boxes.dark.y <= 102 && boxes.dark.y + boxes.dark.h >= 898);
  assert.equal(boxes.light, null);
  await ctx.close();
});
test('B63 B64 B65 item links survive a renamed item; learned names of deleted items do not block', async () => {
  const { page, ctx, errors } = await open();
  await page.evaluate(() => {
    const S = window.__TITI.state();
    S.history = [{ ts: Date.now(), items: [['Test Item Alpha', 2, 'generic-bag', 'pc', 'onions']], bill: { total: 1.29, at: 1, lines: [{ till: 'ZZ QQ', qty: 1, unit: 'pc', price: 1.29, kind: 'item', id: 'onions' }] } }];
    S.learn = { testalpha: 'gone-item' };
    localStorage.setItem('titi-v1', JSON.stringify(S));
  });
  await page.reload();
  await nav(page, 'settings');
  await click(page, '[data-act="openhist"]');
  await click(page, '[data-act="day"]');
  await click(page, '[data-act="editbill"]');
  await click(page, '[data-act="savebill"]');
  assert.equal((await state(page)).history[0].bill.lines[0].id, 'onions');
  await click(page, '[data-act="again"]');
  assert.deepEqual((await state(page)).sel.onions, { q: 2, u: 'pc' });
  await nav(page, 'settings');
  await click(page, '[data-act="openhist"]');
  await click(page, '[data-act="billtrip"]');
  await page.fill('#billtext', 'TESTALPHA 1,29 A\nSUMME 1,29');
  await click(page, '[data-act="readbill"]');
  assert.match(await page.locator('main').innerText(), /Choose item/);
  assert.deepEqual(errors, []);
  await ctx.close();
});
test('v8 the meal picker does not create a second item with the same name', async () => {
  const { page, ctx } = await open();
  await nav(page, 'meals');
  await click(page, '[data-act="mealadd"]');
  await page.fill('#mname', 'Test Item Gamma');
  await click(page, '[data-act="ingadd"][data-l="rest"]');
  await page.fill('#mq', 'Test Extra Item');
  await click(page, '[data-act="ingnew"]');
  const n = (await state(page)).items.length;
  await page.fill('#mq', 'test extra item');
  if (await page.locator('[data-act="ingnew"]').count()) await click(page, '[data-act="ingnew"]');
  assert.equal((await state(page)).items.length, n);
  await ctx.close();
});
test('v8 a full phone is reported', async () => {
  const { page, ctx } = await open();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  await click(page, '[data-act="opensec"][data-id="veg"]');
  await click(page, '[data-act="toggle"][data-id="onions"]');
  await page.locator('.flash', { hasText: 'Could not save' }).waitFor();
  await ctx.close();
});
for (const size of SIZES) {
  for (const scheme of SCHEMES) {
    test(`v8 screens fit and work (${size.name} ${scheme})`, async () => {
      const { page, ctx, errors } = await open(size, scheme);
      const fits = async (where) => {
        const bad = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - window.innerWidth,
          cut: [...document.querySelectorAll('.nm, .wt, h1, .foot, .secchips button, .stats span, .pairb .alt, .fab')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.slice(0, 30)),
          small: [...document.querySelectorAll('button')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.height < 43.5 || b.width < 43.5); }).map((e) => e.outerHTML.slice(0, 90)) }));
        assert.ok(bad.wide <= 0, where + ' too wide');
        assert.deepEqual(bad.cut, [], where + ' cut text');
        assert.deepEqual(bad.small, [], where + ' small buttons');
      };
      const shot = async (name) => { await page.waitForFunction(() => [...document.images].filter((i) => { const b = i.getBoundingClientRect(); return b.bottom > 0 && b.top < window.innerHeight && b.width; }).every((i) => i.complete && i.naturalWidth)); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${size.name}-${scheme}-${name}.png` }); };
      await page.evaluate(() => {
        const S = window.__TITI.state(), d = 86400000;
        const row = (id, pic) => [S.items.find((c) => c.id === id).name, 1, pic || id, 'pc', id];
        S.history = [{ ts: Date.now(), shop: 'Test Shop One', items: [row('onions'), row('tomatoes'), row('garlic')], bill: { total: 2.58, at: 1, lines: [{ till: 'TESTALPHA', qty: 1, unit: 'pc', price: 1.29, kind: 'item', id: 'onions' }, { till: 'TESTBETA', qty: 1, unit: 'pc', price: 1.29, kind: 'item', id: 'carrots' }] } },
          { ts: Date.now() - d, items: [row('onions'), row('tomatoes')] }];
        localStorage.setItem('titi-v1', JSON.stringify(S));
      });
      await page.reload();
      assert.ok(await page.locator('h2.often').count(), 'Buy often is shown');
      await fits('plan'); await shot('1-plan');
      await click(page, '[data-act="opensec"][data-id="veg"]');
      await click(page, '[data-act="toggle"][data-id="onions"]');
      await click(page, '[data-act="toggle"][data-id="garlic"]');
      assert.equal(await page.locator('.list .irow.on select').count(), 2);
      assert.equal(await page.locator('main .card').count(), 0, 'a section is a list, not cards');
      await fits('section'); await shot('2-section');
      await click(page, '[data-act="chip"][data-id="household"]');
      assert.match(await page.locator('h1').innerText(), /Household/);
      assert.equal(await page.locator('.secchips [aria-pressed="true"]').evaluate((e) => { const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1; }), true);
      await nav(page, 'shop');
      await page.locator('.srow').first().click();
      await fits('shop'); await shot('3-shop');
      await click(page, '[data-act="menu"]'); await shot('3b-menu'); await click(page, '[data-act="menu"]');
      await nav(page, 'meals');
      await fits('meals'); await shot('4-meals');
      await click(page, '[data-act="mealview"][data-meal="pizza"]');
      await fits('meal'); await shot('5-meal');
      await click(page, '[data-act="back"]');
      assert.ok(await page.locator('[data-act="mealview"]').count() >= 3);
      await nav(page, 'settings');
      await fits('settings'); await shot('6-settings');
      await click(page, '[data-act="openhist"]');
      await fits('history'); await shot('7-history');
      await click(page, '[data-act="day"]');
      await fits('trip'); await shot('8-trip');
      assert.deepEqual(errors, []);
      await ctx.close();
    });
  }
}
test('v8 the same bill file can be chosen a second time', async () => {
  const { page, ctx, errors } = await open();
  await nav(page, 'settings');
  await click(page, '[data-act="openhist"]');
  await click(page, '[data-act="billtrip"]');
  const file = { name: 'bill.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a real pdf') };
  for (let i = 0; i < 2; i++) {
    const before = await page.evaluate(() => { const e = document.querySelector('#billfile'); e.dataset.seen = '1'; return true; });
    assert.ok(before);
    await page.setInputFiles('#billfile', file);
    // a fresh input appears after each try, so the browser reports the same file again
    await page.locator('#billfile:not([data-seen]):not([disabled])').waitFor();
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('v8 review: a misread long total word counts too', () => {
  for (const word of ['ENDBETRAC', 'ZAHLBETRAC', 'GESAMTBETRAG'.replace('A', '4')]) {
    const r = BILL.parseBill(`TESTALPHA 1,29 A\nTESTBETA 2,00 A\n${word} 3,29`);
    assert.equal(r.total, 3.29, word);
    assert.equal(r.lines.length, 2, word);
  }
});
test('v8 review: a receipt lower than half of the photo is still cut out', async () => {
  const { page, ctx } = await open();
  const box = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 1000; const x = c.getContext('2d');
    x.fillStyle = '#303030'; x.fillRect(0, 0, 800, 1000); x.fillStyle = '#f4f4f4'; x.fillRect(250, 300, 300, 380);
    return window.TITI_SCAN.paperBox(c, 800, 1000);
  });
  assert.ok(box && box.y > 250 && box.y <= 302 && box.y + box.h >= 678 && box.y + box.h < 740, JSON.stringify(box));
  await ctx.close();
});
test('v8 review: a saved guess or an impossible price is asked about again on correction', async () => {
  const { page, ctx, errors } = await open();
  await page.evaluate(() => {
    const S = window.__TITI.state();
    S.history = [{ ts: Date.now(), items: [['Test Item Alpha', 1, 'generic-bag', 'pc', '']] }];
    localStorage.setItem('titi-v1', JSON.stringify(S));
  });
  await page.reload();
  const openTrip = async () => { await nav(page, 'settings'); await click(page, '[data-act="openhist"]'); await click(page, '[data-act="day"]'); };
  await openTrip();
  await click(page, '[data-act="addbill"]');
  await page.fill('#billtext', 'TESTALPHA 81,29 A\nTESTBETA 2,00 A\nSUMME 9,99');
  await click(page, '[data-act="readbill"]');
  await click(page, '[data-act="savebill"]');
  await click(page, '[data-act="savebill"]');
  assert.equal((await state(page)).history[0].bill.lines[0].guess, 81.29);
  await openTrip();
  if (!(await page.locator('[data-act="editbill"]').count())) await click(page, '[data-act="day"]');
  await click(page, '[data-act="editbill"]');
  assert.match(await page.locator('main').innerText(), /price read as 81,29/);
  // a saved price above the whole bill
  await page.evaluate(() => { const S = window.__TITI.state(); const l = S.history[0].bill.lines[1]; delete S.history[0].bill.lines[0].guess; l.price = 50; l.id = 'onions'; localStorage.setItem('titi-v1', JSON.stringify(S)); });
  await page.reload();
  await openTrip();
  await click(page, '[data-act="editbill"]');
  assert.match(await page.locator('main').innerText(), /PLEASE CHECK[\s\S]*more than the whole bill/i);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('v8 specks read behind the price do not lose the line', () => {
  const r = BILL.parseBill('TESTALPHA 0,75              4,99B.  & }:\nTESTBETA             2,00 B    3\nTESTGAMMA      0,98 9%\n| SUMAE €    7,97 9%');
  assert.deepEqual(r.lines.map((l) => l.price), [4.99, 2, 0.98]);
  assert.equal(r.total, 7.97);
  // a second amount after the tax letter is left alone
  assert.equal(BILL.parseBill('TESTALPHA 1,29 B    2,58\nSUMME 2,58').lines[0].price, 2.58);
});
test('v8 an amount followed by other text is still not a line', () => {
  const r = BILL.parseBill('TESTALPHA 1,29 A\ntestbeta €2,75     ET,\nSUMME 1,29');
  assert.equal(r.lines.length, 1);
});
test('v8.2 a deposit marked *B and a dot after the tax letter are read', () => {
  const r = BILL.parseBill('TESTALPHA 1,29 B.\nTESTBETA 2,29 B:\nPFAND 0, 15*B\nSUMME 3,73');
  assert.deepEqual(r.lines.map((l) => [l.kind, l.price]), [['item', 1.29], ['item', 2.29], ['deposit', 0.15]]);
  assert.equal(r.ok, true);
});
test('v8.3 the date of a saved trip can be changed, never to the future', async () => {
  for (const size of SIZES) {
    const { page, ctx, errors } = await open(size);
    await page.evaluate(() => {
      const S = window.__TITI.state(), now = Date.now();
      S.history = [{ ts: now, shop: 'Test Shop One', items: [['Test Item Alpha', 1, 'onions', 'pc', '']] }, { ts: now - 5 * 86400000, items: [['Test Item Beta', 1, 'onions', 'pc', '']] }];
      localStorage.setItem('titi-v1', JSON.stringify(S));
    });
    await page.reload();
    await nav(page, 'settings'); await click(page, '[data-act="openhist"]'); await click(page, '[data-act="day"]');
    await click(page, '[data-act="tripdate"]');
    const day = (n) => page.evaluate((n) => { const d = new Date(Date.now() + n * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, n);
    await page.locator('#tdin').fill(await day(2)); await click(page, '[data-act="tripdatesave"]');
    assert.match(await page.locator('.sheet').innerText(), /future/);
    await page.locator('#tdin').fill(await day(-10)); await click(page, '[data-act="tripdatesave"]');
    const h = (await state(page)).history;
    assert.equal(h.length, 2);
    assert.equal(h[0].items[0][0], 'Test Item Beta', 'trips stay sorted by date');
    assert.equal(h[1].shop, 'Test Shop One');
    assert.ok(Math.abs(Date.now() - h[1].ts - 10 * 86400000) < 90000000);
    assert.match(await page.locator('.hday').nth(1).innerText(), /Test Item Alpha/, 'the changed trip stays open');
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});
test('v8.3 a bill without a readable date says that today was filled in', async () => {
  const { page, ctx, errors } = await open();
  await nav(page, 'settings'); await click(page, '[data-act="openhist"]'); await click(page, '[data-act="billtrip"]');
  await page.locator('#billtext').fill('TESTALPHA 1,29 A\nSUMME 1,29');
  await click(page, '[data-act="readbill"]');
  assert.equal(await page.locator('.datenote').count(), 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

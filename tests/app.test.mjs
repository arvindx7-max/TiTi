// Mock data only. Names below are fabricated ("Test Item Alpha", "Test Section Beta").
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, SIZES, SCHEMES } from './helpers.mjs';

const kinds = (process.env.BROWSERS || 'chromium').split(',');
let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

for (const kind of kinds) {
  for (const size of SIZES) {
    for (const scheme of SCHEMES) {
      test(`${kind} ${size.name} ${scheme}`, async (t) => {
        const browser = await launch(kind);
        const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, colorScheme: scheme });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(String(e)));
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        await page.addInitScript(() => { try { sessionStorage.setItem('titi-splash', '1'); } catch (e) { /* ignore */ } });
        await page.goto(server.url);
        t.after(() => browser.close());

        await t.test('home shows sections, no clipping, no console errors', async () => {
          assert.equal(await page.locator('.tile').count(), 11);
          const over = await page.evaluate(() => [...document.querySelectorAll('.tile .nm, .tile .ct')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
          assert.deepEqual(over, []);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
          // long names fit (no mid-word breaks)
          const broken = await page.evaluate(() => [...document.querySelectorAll('.tile .nm')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height > 60).map((e) => e.textContent));
          assert.deepEqual(broken, []);
        });

        await t.test('touch targets are at least 44px', async () => {
          const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.width < 44 || r.height < 44); }).map((b) => b.getAttribute('aria-label') || b.textContent));
          assert.deepEqual(small, []);
        });

        await t.test('every item and section has a picture file', async () => {
          const missing = await page.evaluate(async () => {
            const ids = new Set([...SECTIONS.map((s) => s[2]), ...ITEMS.map((i) => i[0]), ...PIC_IDS]);
            const bad = [];
            for (const id of ids) { const r = await fetch('img/' + id + '.webp'); if (!r.ok) bad.push(id); }
            return bad;
          });
          assert.deepEqual(missing, []);
        });

        await t.test('plan: tick items, qty dropdown with units, smart units', async () => {
          await page.locator('.tile', { hasText: 'Vegetables' }).click();
          await page.locator('[data-row="tomatoes"]').locator('.chk').click();
          const opts = await page.locator('select[data-qty="tomatoes"] option').allTextContents();
          assert.ok(opts.includes('1 kg') && opts.includes('3 pc'));
          assert.ok(!opts.includes('1 L'));
          await page.locator('[data-row="onions"]').locator('.chk').click();
          await page.locator('[data-act="back"]').click();
          await page.locator('.tile', { hasText: 'Dairy' }).click();
          await page.locator('[data-row="milk"]').locator('.chk').click();
          const milk = await page.locator('select[data-qty="milk"] option').allTextContents();
          assert.deepEqual(milk, ['1 pc', '2 pc', '3 pc', '4 pc', '5 pc']);
          await page.locator('[data-row="milk"]').locator('.chk').click();
          await page.locator('[data-act="back"]').click();
        });

        await t.test('shop: tick, mark as shopped logs to History', async () => {
          await page.locator('nav button', { hasText: 'Shop' }).click();
          assert.equal(await page.locator('.srow').count(), 2);
          assert.equal(await page.locator('[data-act="mark"]').first().isDisabled(), true);
          await page.locator('.srow').first().click();
          await page.locator('[data-act="mark"]').first().click();
          await page.locator('nav button', { hasText: 'History' }).click();
          assert.equal(await page.locator('.hday').count(), 1);
          await page.locator('.hday > button').click();
          assert.ok((await page.locator('.hday .body').textContent()).length > 3);
        });

        await t.test('smart default is the average of the last 5 purchases', async () => {
          await page.evaluate(() => {
            const S = window.__TITI.state();
            S.history = [2, 4, 3, 5, 1, 9].map((q, i) => ({ ts: Date.now() - i * 1000, items: [['Cucumber', q, 'cucumber', 'pc']] }));
          });
          await page.locator('nav button', { hasText: 'Plan' }).click();
          await page.locator('.tile', { hasText: 'Vegetables' }).click();
          await page.locator('[data-row="cucumber"] .chk').click();
          assert.equal(await page.locator('select[data-qty="cucumber"]').inputValue(), '3|pc'); // (2+4+3+5+1)/5, the 9 is older than 5 trips
          await page.locator('[data-row="cucumber"] .chk').click();
          await page.locator('[data-act="back"]').click();
        });

        await t.test('meals add ingredients to shop', async () => {
          await page.locator('nav button', { hasText: 'Meals' }).click();
          await page.locator('[data-act="mode"][data-meal="pizza"][data-mode="scratch"]').click();
          await page.locator('[data-act="addmeal"][data-meal="pizza"]').click();
          assert.ok(await page.locator('.srow').count() >= 8);
          assert.ok(await page.locator('.srow', { hasText: 'Yeast' }).count() === 1);
        });

        await t.test('add section and item with picture, edit, two-tap delete', async () => {
          await page.locator('nav button', { hasText: 'Plan' }).click();
          await page.locator('.search [data-act="add"]').click();
          await page.fill('#sname', 'Test Section Beta');
          assert.equal(await page.locator('#bigpic img').count(), 1);
          await page.click('[data-act="savesheet"]');
          assert.equal(await page.locator('.tile').count(), 12);
          await page.locator('.tile', { hasText: 'Test Section Beta' }).click();
          await page.locator('.pagehead [data-act="add"]').click();
          await page.fill('#sname', 'Test Item Alpha');
          const src = await page.locator('#bigpic img').getAttribute('src');
          assert.match(src, /^img\/.+\.webp$/);
          await page.click('[data-act="savesheet"]');
          assert.equal(await page.locator('.irow', { hasText: 'Test Item Alpha' }).count(), 1);
          assert.equal(await page.locator('.irow .pic img').count(), 1);
          await page.locator('.pagehead [data-act="edit"]').click();
          await page.locator('[data-act="edititem"]').click();
          await page.fill('#sname', 'Red Wine Test');
          assert.match(await page.locator('#bigpic img').getAttribute('src'), /red-wine/);
          await page.click('[data-act="savesheet"]');
          await page.locator('[data-act="edititem"]').click();
          await page.click('[data-act="delsheet"]');
          assert.match(await page.locator('[data-act="delsheet"]').textContent(), /Tap again to delete/);
          await page.click('[data-act="delsheet"]');
          assert.equal(await page.locator('.irow').count(), 0);
          await page.locator('.pagehead [data-act="edit"]').click();
          await page.locator('[data-act="back"]').click();
        });

        await t.test('data survives reload', async () => {
          await page.reload();
          assert.equal(await page.locator('.tile').count(), 12);
        });

        assert.deepEqual(errors, []);
      });
    }
  }
}

test('opening animation plays on a fresh launch, not on reload or resume', async () => {
  const browser = await launch(kinds[0]);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(server.url);
  assert.equal(await page.locator('#splash').count(), 1);
  assert.equal(await page.locator('#splash .pic').count(), 6);
  await page.waitForSelector('#splash', { state: 'detached', timeout: 5000 });
  assert.equal(await page.locator('.tile').count() > 0, true);
  await page.reload();
  assert.equal(await page.locator('#splash').count(), 0);
  const p2 = await ctx.newPage(); // new tab = new session = fresh launch; tap skips
  await p2.goto(server.url);
  assert.equal(await p2.locator('#splash').count(), 1);
  await p2.locator('#splash').click({ force: true });
  assert.equal(await p2.locator('#splash').count(), 0);
  await browser.close();
});

// v6: own meals, the ingredient picker, deleting and bringing back meals, sync records. Mock data only (see the ledger in CLAUDE.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, SIZES, SCHEMES } from './helpers.mjs';

let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

async function open(browser, size, scheme) {
  const ctx = await browser.newContext({ viewport: size, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => sessionStorage.setItem('titi-splash', '1'));
  await page.goto(server.url);
  if (await page.locator('[data-act="welstart"]').count()) await page.locator('[data-act="welstart"]').click();
  await page.locator('[data-act="tab"][data-tab="meals"]').click();
  return { page, errors };
}
const click = (page, sel) => page.locator(sel).first().click();
const state = (page) => page.evaluate(() => window.__TITI.state());

for (const size of SIZES) {
  for (const scheme of SCHEMES) {
    test(`v6 make, plan, edit and delete an own meal (${size.name} ${scheme})`, async (t) => {
      const browser = await launch('chromium');
      t.after(() => browser.close());
      const { page, errors } = await open(browser, size, scheme);
      await click(page, '[data-act="mealadd"]');
      assert.equal(await page.locator('#mealsavebtn').isDisabled(), true);
      await page.fill('#mname', 'Test Item Gamma');
      await click(page, '[data-act="mealtwo"]');
      await click(page, '[data-act="ingadd"][data-l="scratch"]');
      await click(page, '[data-act="ingsec"][data-id="veg"]');
      await click(page, '[data-act="ingtoggle"][data-id="onions"]');
      await click(page, '[data-act="ingsec"][data-id=""]');
      assert.equal(await page.locator('[data-act="ingsec"][data-id="veg"] b').textContent(), '1');
      await page.fill('#mq', 'Test Extra Item');
      await click(page, '[data-act="ingnew"]');
      await click(page, '.sheet .top [data-act="ingdone"]');
      await click(page, '[data-act="ingadd"][data-l="rest"]');
      await page.fill('#mq', 'Knoblauch'); // German name finds the English item
      await click(page, '[data-act="ingtoggle"][data-id="garlic"]');
      await click(page, '.sheet .top [data-act="ingdone"]');
      assert.equal(await page.locator('#mname').inputValue(), 'Test Item Gamma');
      await click(page, '[data-act="mealsave"]');
      let S = await state(page);
      assert.equal(S.meals.length, 1);
      const id = S.meals[0].id;
      assert.equal(S.meals[0].scratch.length, 2);
      assert.deepEqual(S.meals[0].rest, ['garlic']);
      await click(page, `[data-act="mealview"][data-meal="${id}"]`);
      await click(page, `[data-act="mode"][data-meal="${id}"][data-mode="scratch"]`);
      await click(page, `[data-act="addmeal"][data-meal="${id}"]`);
      S = await state(page);
      assert.equal(S.mealAdded[id].length, 3);
      // survives a restart
      await page.reload();
      await click(page, '[data-act="tab"][data-tab="meals"]');
      assert.equal(await page.locator('.mcard .n', { hasText: 'Test Item Gamma' }).count(), 1);
      // delete needs a second tap; the items stay on the list
      await click(page, '[data-act="mealedit"]');
      await click(page, `[data-act="mealdel"][data-meal="${id}"]`);
      assert.match(await page.locator(`[data-act="mealdel"][data-meal="${id}"]`).textContent(), /Tap again to delete/);
      await click(page, `[data-act="mealdel"][data-meal="${id}"]`);
      S = await state(page);
      assert.equal(S.meals[0].del, true);
      assert.equal(S.mealAdded[id], undefined);
      assert.ok(S.sel.garlic);
      assert.equal(await page.locator('.mcard .n', { hasText: 'Test Item Gamma' }).count(), 0);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(wide <= 0);
      assert.deepEqual(errors, []);
    });
  }
}

test('v6 Hot pot, editing a built-in meal and bringing a deleted one back', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, errors } = await open(browser, SIZES[0], 'light');
  await click(page, '[data-act="mealview"][data-meal="hotpot"]');
  await click(page, '[data-act="addmeal"][data-meal="hotpot"]');
  let S = await state(page);
  assert.ok(S.sel['hotpot-base'] && S.sel['sliced-meat'] && S.sel['napa-cabbage']);
  assert.equal(S.mealAdded.hotpot.length, 13);
  await click(page, '[data-act="tab"][data-tab="meals"]');
  await click(page, '[data-act="gohome"]');
  assert.equal(await page.locator('nav button[aria-current="page"]').getAttribute('data-tab'), 'plan');
  await click(page, '[data-act="tab"][data-tab="meals"]');
  await click(page, '[data-act="mealedit"]');
  await click(page, '[data-act="mealopen"][data-meal="hotpot"]');
  await click(page, '[data-act="ingrm"][data-l="rest"][data-id="tofu"]');
  await click(page, '[data-act="mealsave"]');
  S = await state(page);
  assert.ok(!S.meals[0].rest.includes('tofu'));
  await click(page, '[data-act="mealdel"][data-meal="hotpot"]');
  await click(page, '[data-act="mealdel"][data-meal="hotpot"]');
  assert.equal(await page.locator('[data-act="mealopen"][data-meal="hotpot"]').count(), 0);
  await click(page, '[data-act="mealback"]');
  assert.equal(await page.locator('[data-act="mealopen"][data-meal="hotpot"]').count(), 1);
  assert.deepEqual(errors, []);
});

test('v6 broken meal records are dropped and markup in a name stays text', async (t) => {
  const browser = await launch('chromium');
  t.after(() => browser.close());
  const { page, errors } = await open(browser, SIZES[0], 'light');
  await page.evaluate(() => {
    const S = window.__TITI.state();
    S.meals = [null, { id: 'bad id"' }, { id: 'm1', name: 'Test <img src=x onerror=window.__hit=1>', pic: '../x', rest: ['onions', 5] }];
    localStorage.setItem('titi-v1', JSON.stringify(S));
  });
  await page.reload();
  await click(page, '[data-act="tab"][data-tab="meals"]');
  const S = await state(page);
  assert.equal(S.meals.length, 1);
  assert.deepEqual(S.meals[0].rest, ['onions']);
  assert.equal(S.meals[0].pic, '');
  assert.equal(await page.evaluate(() => window.__hit), undefined);
  assert.deepEqual(errors, []);
});

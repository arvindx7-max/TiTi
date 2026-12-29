// Mock data only. Names below are fabricated ("Test Item Alpha", "Test Section Beta").
import test from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, SIZES, SCHEMES } from './helpers.mjs';

const kinds = (process.env.BROWSERS || 'chromium').split(',');
let server;
test.before(async () => { server = await serve(); });
test.after(() => server.srv.close());

// v8: a meal's buttons are on its own screen
const showMeal = async (page, id) => { await page.locator('nav button', { hasText: 'Meals' }).click(); await page.locator(`[data-act="mealview"][data-meal="${id}"]`).click(); };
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
          assert.equal(await page.locator('.tile').count(), 14);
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
            const ids = new Set([...SECTIONS.map((s) => s[2]), ...ITEMS.filter((i) => PIC_IDS.includes(i[0]) || i[5]).map((i) => (PIC_IDS.includes(i[0]) ? i[0] : i[5])), ...PIC_IDS]);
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
          await page.locator('nav button', { hasText: 'Settings' }).click();
          await page.locator('[data-act="openhist"]').click();
          assert.equal(await page.locator('.hday').count(), 1);
          await page.locator('.hday > button').click();
          assert.ok((await page.locator('.hday .body').textContent()).length > 3);
        });

        await t.test('settings: gear tab, History and Sync inside, version at the bottom, four tabs', async () => {
          assert.equal(await page.locator('nav button').count(), 4);
          assert.deepEqual(await page.locator('nav button > span:nth-of-type(2)').allTextContents(), ['Plan', 'Shop', 'Meals', 'Settings']);
          await page.locator('[data-act="settingsback"]').click(); // leave History, back to Settings
          assert.equal(await page.locator('nav button[aria-current="page"]').textContent(), 'Settings');
          assert.equal(await page.locator('h1').textContent(), 'Settings');
          assert.match(await page.locator('[data-act="openhist"]').textContent(), /1 trip/);
          assert.ok(await page.locator('[data-act="opensync"]').count() === 1, 'sync row is in Settings');
          const ver = await page.locator('.ver').textContent();
          assert.equal(ver, 'TiTi · version ' + (await page.evaluate(() => window.__TITI.version)));
          const bad = await page.evaluate(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways'); document.querySelectorAll('.setrow, nav button').forEach((b) => { const r = b.getBoundingClientRect(); if (r.height < 44 || r.width < 44) out.push('small: ' + b.textContent); }); return out; });
          assert.deepEqual(bad, []);
          await page.locator('nav button', { hasText: 'Plan' }).click();
          assert.equal(await page.locator('[data-act="opensync"]').count(), 0, 'no sync link on Plan any more');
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
          await showMeal(page, 'pizza');
          await page.locator('[data-act="mode"][data-meal="pizza"][data-mode="scratch"]').click();
          await page.locator('[data-act="addmeal"][data-meal="pizza"]').click();
          assert.ok(await page.locator('.srow').count() >= 8);
          assert.ok(await page.locator('.srow', { hasText: 'Yeast' }).count() === 1);
        });

        await t.test('shop: remove ticked items from the menu; meals can be added and removed again', async () => {
          await page.locator('nav button', { hasText: 'Shop' }).click();
          const rows = () => page.locator('.srow').count();
          const r0 = await rows();
          assert.ok(r0 >= 8);
          assert.equal(await page.locator('.pagehead [data-act="add"], .pagehead [data-act="edit"]').count(), 0, 'no + or pencil on Shop');
          // nothing ticked: the remove entry is disabled
          await page.locator('[data-act="menu"]').click();
          assert.equal(await page.locator('[data-act="rmticked"]').isDisabled(), true);
          await page.locator('[data-act="menu"]').click();
          // tick one item, cancel once, then confirm
          await page.locator('.srow', { hasText: 'Mushrooms' }).click();
          await page.locator('[data-act="menu"]').click();
          assert.match(await page.locator('[data-act="rmticked"]').textContent(), /Remove ticked from list \(1\)/);
          await page.locator('[data-act="rmticked"]').click();
          assert.match(await page.locator('.sheet .tt').textContent(), /Remove 1 item\?/);
          await page.locator('.sheet .top [data-act="rmcancel"]').click();
          assert.equal(await rows(), r0, 'cancel keeps the item');
          await page.locator('[data-act="menu"]').click();
          await page.locator('[data-act="rmticked"]').click();
          await page.locator('[data-act="rmconfirm"]').click();
          assert.equal(await rows(), r0 - 1);
          assert.match(await page.locator('.flash').textContent(), /^1 item removed from Shop$/);
          // meals: undo the pizza, keep what the burger also needs
          await showMeal(page, 'burger');
          await page.locator('[data-act="mode"][data-meal="burger"][data-mode="scratch"]').click();
          await page.locator('[data-act="addmeal"][data-meal="burger"]').click();
          await showMeal(page, 'burger');
          assert.equal(await page.locator('[data-act="rmmeal"][data-meal="burger"]').count(), 1);
          const info = await page.evaluate(() => {
            const S = window.__TITI.state(), pz = (S.mealAdded.pizza || []).filter((i) => S.sel[i]), bg = S.mealAdded.burger || [];
            return { shared: pz.filter((i) => bg.includes(i)), only: pz.filter((i) => !bg.includes(i)).length };
          });
          const shared = info.shared;
          assert.ok(shared.length > 0, JSON.stringify(await page.evaluate(() => ({ a: window.__TITI.state().mealAdded, m: window.__TITI.state().mode }))));
          await showMeal(page, 'pizza');
          // B5: the page keeps its scroll position when the button arms
          await page.evaluate(() => { document.querySelector('main').scrollTop = 120; });
          const before = await page.evaluate(() => document.querySelector('main').scrollTop);
          await page.locator('[data-act="rmmeal"][data-meal="pizza"]').click();
          assert.equal(await page.evaluate(() => document.querySelector('main').scrollTop), before, 'scroll is kept');
          const label = await page.locator('[data-act="rmmeal"][data-meal="pizza"]').textContent();
          assert.match(label, /Tap again to remove \d+ items?/);
          // B6: the number counts only what really goes (shared items stay)
          assert.equal(Number(label.match(/(\d+)/)[1]), info.only, 'armed count leaves out shared items: ' + label + ' vs ' + JSON.stringify(info));
          // B8: switching the mode disarms the button
          await page.locator('[data-act="mode"][data-meal="pizza"][data-mode="ready"]').first().click();
          assert.doesNotMatch(await page.locator('[data-act="rmmeal"][data-meal="pizza"]').textContent(), /Tap again/);
          await page.locator('[data-act="rmmeal"][data-meal="pizza"]').click();
          await page.locator('[data-act="rmmeal"][data-meal="pizza"]').click();
          const sel = await page.evaluate(() => Object.keys(window.__TITI.state().sel));
          for (const i of shared) assert.ok(sel.includes(i), 'shared item stays for the burger: ' + i);
          assert.equal(await page.locator('[data-act="addmeal"][data-meal="pizza"]').count(), 1);
          await showMeal(page, 'burger');
          await page.locator('[data-act="rmmeal"][data-meal="burger"]').click();
          await page.locator('[data-act="rmmeal"][data-meal="burger"]').click();
          const sel2 = await page.evaluate(() => Object.keys(window.__TITI.state().sel));
          for (const i of shared) assert.ok(!sel2.includes(i), 'gone once no meal needs it: ' + i);
        });

        await t.test('an item planned by hand survives adding and removing a meal that contains it (T1)', async () => {
          await page.evaluate(() => { const S = window.__TITI.state(); for (const k of Object.keys(S.sel)) delete S.sel[k]; S.mealAdded = {}; });
          await page.locator('nav button', { hasText: 'Plan' }).click();
          const id = await page.evaluate(() => { const b = MEALS.find((m) => m.id === 'burger'); return b.rest[0]; });
          await page.evaluate((i) => { const S = window.__TITI.state(); S.sel[i] = { q: 1, u: 'pc' }; }, id);
          await showMeal(page, 'burger');
          await page.locator('[data-act="addmeal"][data-meal="burger"]').click();
          await showMeal(page, 'burger');
          await page.locator('[data-act="rmmeal"][data-meal="burger"]').click();
          await page.locator('[data-act="rmmeal"][data-meal="burger"]').click();
          assert.ok(await page.evaluate((i) => !!window.__TITI.state().sel[i], id), 'hand-planned item stays');
        });

        await t.test('add section and item with picture, edit, two-tap delete', async () => {
          await page.locator('nav button', { hasText: 'Plan' }).click();
          await page.locator('.search [data-act="add"]').click();
          await page.fill('#sname', 'Test Section Beta');
          assert.equal(await page.locator('#bigpic img').count(), 1);
          await page.click('[data-act="savesheet"]');
          assert.equal(await page.locator('.tile').count(), 15);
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

        await t.test('v1.4: German word endings, section guess, list of names without a match', async () => {
          const r = await page.evaluate(() => { const T = window.__TITI; return { a: T.autoPic('Vollmilch'), b: T.autoPic('Haferflocken Bio'), c: T.autoPic('Schweinefleisch'), c2: T.autoPic('Schwein'), d: T.autoPic('Weizenmehl'), e: T.autoUnits('Vollmilch', 'other'), f: T.autoPic('Test Item Beta'), g: T.autoPic('Hafermilch'), h: T.autoPic('Basmati Reis'), s: T.guessSec('Vollmilch'), s2: T.guessSec('Test Item Beta') }; });
          assert.equal(r.a, 'milk'); assert.equal(r.b, 'oats'); assert.equal(r.c, ''); assert.equal(r.c2, '');
          assert.equal(r.d, 'all-purpose-flour'); assert.deepEqual(r.e, ['pc']); assert.equal(r.f, '');
          assert.equal(r.g, 'plant-milk'); assert.equal(r.h, 'rice'); assert.equal(r.s, 'dairy'); assert.equal(r.s2, '');
          // a new item typed in the search gets a guessed section and unit
          await page.locator('nav button', { hasText: 'Plan' }).click();
          await page.fill('#q', 'Vollmilch');
          await page.locator('[data-act="addnew"]').click();
          assert.equal(await page.locator('#ssec').inputValue(), 'dairy');
          assert.match(await page.locator('#sechint').textContent(), /guessed from the name/);
          assert.equal(await page.locator('#unitsblk [data-u="pc"]').getAttribute('aria-pressed'), 'true');
          await page.fill('#sname', 'Test Item Beta');
          assert.doesNotMatch(await page.locator('#sechint').textContent(), /guessed/);
          await page.click('[data-act="savesheet"]');
          // names without a match are collected on the device and can be copied or cleared
          await page.locator('nav button', { hasText: 'Settings' }).click();
          const btn = page.locator('[data-act="openun"]');
          assert.match(await btn.textContent(), /3 names without a picture/);
          assert.ok((await btn.boundingBox()).height >= 44);
          await btn.click();
          const list = await page.locator('#unlist').inputValue();
          for (const n of ['Test Item Alpha', 'Test Item Beta', 'Test Section Beta (section)']) assert.ok(list.includes(n), n);
          await page.locator('[data-act="copyun"]').click();
          await page.locator('.flash', { hasText: /List copied|Could not copy/ }).waitFor({ timeout: 3000 });
          await page.locator('[data-act="clearun"]').click();
          assert.match(await page.locator('[data-act="clearun"]').textContent(), /Tap again to clear 3 items/);
          await page.locator('[data-act="clearun"]').click();
          assert.match(await page.locator('[data-act="openun"]').textContent(), /Nothing waiting/);
          assert.equal(await page.evaluate(() => window.__TITI.state().unmatched.length), 0);
        });

        await t.test('v1.4.1: edit mode hides the tick boxes and the this-week marks', async () => {
          await page.evaluate(() => { window.__TITI.state().sel.tomatoes = { q: 1, u: 'kg' }; });
          await page.locator('nav button', { hasText: 'Plan' }).click();
          assert.ok(await page.locator('.tile .on').count() >= 1, 'normal mode shows the this-week line');
          await page.locator('.search [data-act="edit"]').click();
          assert.equal(await page.locator('.tile .on').count(), 0, 'no this-week line on tiles in edit mode');
          await page.fill('#q', 'tomato');
          assert.ok(await page.locator('.irow').count() >= 1);
          assert.equal(await page.locator('.irow .chk').count(), 0, 'no tick box in search results in edit mode');
          assert.equal(await page.locator('.irow.on').count(), 0);
          await page.fill('#q', '');
          await page.locator('.search [data-act="edit"]').click();
          await page.locator('.tile', { hasText: 'Vegetables' }).click();
          await page.locator('.pagehead [data-act="edit"]').click();
          assert.equal(await page.locator('.irow .chk').count(), 0, 'no tick box in a section in edit mode');
          assert.equal(await page.locator('.irow.on').count(), 0, 'no highlight in edit mode');
          assert.ok(await page.locator('.irow [data-act="edititem"]').count() >= 1);
          await page.locator('.pagehead [data-act="edit"]').click();
          assert.ok(await page.locator('.irow .chk').count() >= 1, 'tick boxes are back when edit mode closes');
          assert.ok(await page.locator('.irow.on').count() >= 1);
          await page.evaluate(() => { delete window.__TITI.state().sel.tomatoes; });
          await page.locator('[data-act="back"]').click();
        });

        await t.test('v1.4.2: search boxes have a clear (x) button', async () => {
          await page.locator('nav button', { hasText: 'Plan' }).click();
          assert.equal(await page.locator('.search .clr').count(), 0, 'no x when the box is empty');
          await page.fill('#q', 'tomato');
          assert.equal(await page.locator('.search .clr').count(), 1, 'x shows when there is text');
          const bb = await page.locator('.search .clr').boundingBox();
          assert.ok(bb.width >= 44 && bb.height >= 44, 'x touch target at least 44 px');
          await page.locator('.search .clr').click();
          assert.equal(await page.inputValue('#q'), '');
          assert.equal(await page.locator('.search .clr').count(), 0);
          assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'q', 'keyboard stays open');
          await page.fill('#q', 'tomato');
          assert.equal(await page.locator('.search label .clr').count(), 0, 'x is not inside the label');
          await page.focus('#q'); await page.keyboard.press('Escape');
          assert.equal(await page.inputValue('#q'), '', 'Escape clears the search');
          await page.locator('.search [data-act="add"]').click();
          const all = await page.locator('#pgrid button').count();
          assert.equal(await page.locator('#pclr').isVisible(), false);
          await page.fill('#psearch', 'wine');
          assert.equal(await page.locator('#pclr').isVisible(), true);
          assert.ok((await page.locator('#pgrid button').count()) < all);
          assert.equal(await page.locator('.fld label #pclr').count(), 0, 'x is not inside the label');
          await page.focus('#psearch'); await page.keyboard.press('Escape');
          assert.equal(await page.inputValue('#psearch'), '', 'Escape clears the picture search');
          assert.equal(await page.locator('#pgrid button').count(), all);
          await page.fill('#psearch', 'wine');
          await page.locator('#pclr').click();
          assert.equal(await page.inputValue('#psearch'), '');
          assert.equal(await page.locator('#pgrid button').count(), all);
          await page.click('.sheet [data-act="closesheet"]');
        });

        await t.test('v1.4.3: baby bib picture has a transparent neck hole', async () => {
          const a = await page.evaluate(() => new Promise((res) => {
            const im = new Image();
            im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 256, 256); res(x.getImageData(125, 70, 1, 1).data[3]); };
            im.src = 'img/baby-bib.webp';
          }));
          assert.equal(a, 0);
        });

        await t.test('no double-tap zoom, Shop tab badge counts items still to buy', async () => {
          assert.equal(await page.evaluate(() => getComputedStyle(document.body).touchAction), 'manipulation');
          await page.locator('nav button', { hasText: 'Plan' }).click();
          const base = async () => ((await page.locator('.navbadge').count()) ? parseInt(await page.locator('.navbadge').textContent(), 10) : 0);
          const b0 = await base();
          await page.locator('.tile', { hasText: 'Fruits' }).click();
          await page.locator('[data-row="bananas"] .chk').click();
          await page.locator('[data-row="apples"] .chk').click();
          assert.equal(await base(), b0 + 2);
          await page.locator('[data-act="back"]').click();
          await page.locator('nav button', { hasText: 'Shop' }).click();
          await page.locator('.srow', { hasText: 'Bananas' }).click();
          assert.equal(await base(), b0 + 1);
          await page.locator('.srow', { hasText: 'Bananas' }).click();
          await page.locator('nav button', { hasText: 'Plan' }).click();
          await page.locator('.tile', { hasText: 'Fruits' }).click();
          await page.locator('[data-row="bananas"] .chk').click();
          await page.locator('[data-row="apples"] .chk').click();
          assert.equal(await base(), b0);
          await page.locator('[data-act="back"]').click();
        });

        await t.test('new sections get word-matched picture suggestions', async () => {
          const pics = async (name) => {
            await page.locator('.search [data-act="add"]').click();
            await page.fill('#sname', name);
            const out = { sugg: await page.locator('#sugg button').evaluateAll((b) => b.map((x) => x.dataset.pic)), big: await page.locator('#bigpic img').getAttribute('src') };
            await page.click('.sheet [data-act="closesheet"]');
            return out;
          };
          assert.ok((await pics('Snacks')).sugg.includes('nachos'));
          assert.match((await pics('Baby')).big, /diapers/);
          assert.ok((await pics('Babby care')).sugg.includes('diapers'), 'typo still suggests');
          assert.match((await pics('Cleaning')).big, /sponges/);
          assert.match((await pics('Spices')).big, /chilli-powder/);
          await page.locator('.search [data-act="add"]').click();
          const boxes = await page.locator('#pgrid button').evaluateAll((b) => b.slice(0, 15).map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }));
          for (let i = 5; i < boxes.length; i++) assert.ok(boxes[i][0] >= boxes[i - 5][1] - 1, 'v1.4.1 B12: picture tiles do not overlap the row above');
          await page.fill('#psearch', 'wine');
          assert.ok((await page.locator('#pgrid button').count()) >= 4);
          assert.ok((await page.locator('#pgrid button').count()) < 20);
          await page.click('.sheet [data-act="closesheet"]');
        });

        await t.test('data survives reload', async () => {
          await page.reload();
          assert.equal(await page.locator('.tile').count(), 15);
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

test('saved v1 data gets the new Baby section merged in once; deleted items stay deleted', async () => {
  const browser = await launch(kinds[0]);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { sessionStorage.setItem('titi-splash', '1'); } catch (e) { /* ignore */ } });
  await page.goto(server.url);
  await page.evaluate(() => {
    const S = JSON.parse(localStorage.getItem('titi-v1') || 'null') || window.__TITI.state();
    const baby = new Set(V11.items);
    S.secs = S.secs.filter((s) => s.id !== 'baby');
    S.items = S.items.filter((c) => !baby.has(c.id) && c.id !== 'tomatoes');
    delete S.known;
    localStorage.setItem('titi-v1', JSON.stringify(S));
  });
  await page.reload();
  assert.equal(await page.locator('.tile', { hasText: 'Baby' }).count(), 1);
  await page.locator('.tile', { hasText: 'Baby' }).click();
  assert.ok((await page.locator('.irow').count()) >= 13);
  assert.equal(await page.locator('.irow .pic img').count(), await page.locator('.irow').count());
  await page.locator('[data-act="back"]').click();
  await page.locator('.tile', { hasText: 'Vegetables' }).click();
  assert.equal(await page.locator('[data-row="tomatoes"]').count(), 0, 'deleted item is not re-added');
  await page.reload();
  assert.equal(await page.locator('.tile').count(), 14);
  await browser.close();
});

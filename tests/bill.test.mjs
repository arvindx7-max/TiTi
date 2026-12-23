import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const B = createRequire(import.meta.url)('../js/bill.js');

// Invented receipt text only (mock data ledger).
const BILL = [
  'TEST SHOP ONE', 'TEST ITEM ALPHA   1,29 A', 'TEST ITEM ALPHA   1,29 A', 'TEST ITEM BETA', ' 0,512 kg x 2,99 EUR/kg  1,53 A',
  'TEST EXTRA ITEM   2,49 B', 'PFAND            0,25', 'SUMME EUR         6,85', 'EC-KARTE 6,85'
].join('\n');

test('reads names, quantities, prices and the total', () => {
  const r = B.parseBill(BILL);
  assert.equal(r.total, 6.85);
  assert.equal(r.lines.length, 5);
  assert.deepEqual(r.lines.map(l => l.kind), ['item', 'item', 'item', 'item', 'deposit']);
  const beta = r.lines[2];
  assert.equal(beta.name, 'TEST ITEM BETA'); assert.equal(beta.qty, 0.512); assert.equal(beta.unit, 'kg'); assert.equal(beta.price, 1.53);
  assert.equal(r.ok, true);
});
test('items stop at the first total word', () => {
  const r = B.parseBill('TEST ITEM ALPHA 1,00 A\nSUMME 1,00\nTEST ITEM BETA 5,00 A');
  assert.equal(r.lines.length, 1);
});
test('a storno line cancels the earlier line', () => {
  const r = B.parseBill('TEST ITEM ALPHA 1,29 A\nTEST EXTRA ITEM 2,49 A\nSTORNO 2,49\nSUMME 1,29');
  assert.deepEqual(r.lines.map(l => l.name), ['TEST ITEM ALPHA']);
  assert.equal(r.ok, true);
});
test('deposit return counts as deposit, a coupon lowers the total only', () => {
  const r = B.parseBill('TEST ITEM ALPHA 2,00 A\nPFAND 0,25\nLEERGUT -0,25\nCOUPON -0,50\nSUMME 1,50');
  assert.deepEqual(r.lines.map(l => l.kind), ['item', 'deposit', 'deposit', 'discount']);
  assert.equal(r.sum, 1.5); assert.equal(r.ok, true);
});
test('"N x price" with a unit price gives the amount', () => {
  const r = B.parseBill('TEST ITEM ALPHA\n3 x 0,99  2,97 A\nSUMME 2,97');
  assert.equal(r.lines[0].qty, 3); assert.equal(r.lines[0].unit, 'pc'); assert.equal(r.lines[0].price, 2.97);
});
test('name and quantity on one line', () => {
  const r = B.parseBill('TEST ITEM BETA 1,500 kg x 2,00 EUR/kg 3,00 A\nSUMME 3,00');
  assert.equal(r.lines[0].name, 'TEST ITEM BETA'); assert.equal(r.lines[0].qty, 1.5); assert.equal(r.lines[0].price, 3);
});
test('names and prices in two columns are paired in order', () => {
  const r = B.parseBill('TEST ITEM ALPHA\nTEST ITEM BETA\n1,29\n2,50\nSUMME 3,79');
  assert.deepEqual(r.lines.map(l => [l.name, l.price]), [['TEST ITEM ALPHA', 1.29], ['TEST ITEM BETA', 2.5]]);
});
test('a price that does not fit amount x unit price is flagged, big prices too', () => {
  const r = B.parseBill('TEST ITEM BETA\n2 x 1,00  5,00\nTEST ITEM ALPHA 99,00 A');
  assert.ok(r.lines[0].flags.includes('sum')); assert.ok(r.lines[1].flags.includes('big'));
});
test('the sum check fails when lines do not add up', () => {
  const r = B.parseBill('TEST ITEM ALPHA 1,00 A\nSUMME 2,00');
  assert.equal(r.ok, false);
});

const CANDS = [
  { id: 'a', words: ['test item alpha', 'testartikel alpha', 'testalpha'] },
  { id: 'b', words: ['test item beta', 'testbeta'] },
  { id: 'g', words: ['testgamma', 'test gamma'] },
  { id: 'h', words: ['testgamma', 'testhaelfte'] }
];
test('a till name is linked by a German word, with noise words and amounts dropped', () => {
  assert.equal(B.matchName('BIO TESTALPHA 500G', CANDS).id, 'a');
  assert.equal(B.matchName('TEST ITEM BETA', CANDS).id, 'b');
});
test('compound words end in the item word', () => {
  assert.equal(B.matchName('VOLLTESTBETA', CANDS).id, 'b');
});
test('one letter wrong still matches a long word', () => {
  assert.equal(B.matchName('TESTALPHE', CANDS).id, 'a');
});
test('a name that fits two items is ambiguous, not guessed', () => {
  const m = B.matchName('TESTGAMMA', CANDS);
  assert.equal(m.id, null); assert.ok(['ambiguous', 'weak'].includes(m.how)); assert.ok(m.cands.includes('g'));
});
test('a learned till name wins', () => {
  const learned = {}; learned[B.keyOf('TST ALP')] = 'b';
  assert.equal(B.matchName('TST ALP', CANDS, learned).id, 'b'); assert.equal(B.matchName('TST ALP', CANDS, learned).how, 'learned');
});
test('unknown names stay unmatched', () => {
  assert.equal(B.matchName('XYZQ', CANDS).id, null);
});

test('an item on the trip list wins over an equal item that is not on it', () => {
  const m = B.matchName('TESTGAMMA', CANDS, {}, ['h']);
  assert.equal(m.id, 'h');
});
test('a clearly better item wins over one on the trip list', () => {
  assert.equal(B.matchName('TEST ITEM BETA', CANDS, {}, ['a']).id, 'b');
});
test('a colour word alone never matches', () => {
  assert.equal(B.matchName('WEISS', [{ id: 'w', words: ['weisstestalpha'] }]).id, null);
});
test('a word shortened with a dot matches the longer word', () => {
  const c = [{ id: 'x', words: ['testalpha'] }];
  assert.equal(B.matchName('TEST. WEISS', c).id, 'x');
  assert.equal(B.matchName('TEST', c).id, null);
});

test('the date printed on the bill is read, other numbers are not', () => {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  const printed = two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear();
  assert.equal(B.parseBill('TEST SHOP ONE\n' + printed + '\nTESTALPHA 1,29 A').date, d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()));
  assert.equal(B.parseBill('TESTALPHA 1,29 A\n99.99.99').date, '');
});

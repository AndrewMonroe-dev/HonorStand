process.env.TZ = 'America/Detroit';

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS, defaultMethods, productErrors, methodErrors, dayErrors, expenseErrors, taxPaymentErrors, settingsErrors, newId,
} from '../../app/js/model.js';
import {
  stableStringify, sha256Hex, makeBackup, readBackup, toRecords, bufToB64, b64ToBuf, validateData,
} from '../../app/js/backup.js';
import { csvCell, toCSV, dollars, salesByDayCSV, itemsCSV, moneyCSV, expensesCSV, salesTaxCSV } from '../../app/js/exports.js';

const product = (o = {}) => ({ id: 'fudge', name: 'Fudge', kind: 'food', priceCents: 500, taxable: false, active: true, costCents: null, sort: 0, ...o });
const line = (o = {}) => ({ productId: 'fudge', name: 'Fudge', kind: 'food', taxable: false, priceCents: 500, prevLeft: null, kept: 0, fresh: 10, added: 0, left: 2, pulled: 0, ...o });
const money = (o = {}) => ({ methodId: 'cash', name: 'Cash', amountCents: 4000, count: 0, feeCents: 0, feeAuto: true, ...o });
const day = (o = {}) => ({ date: '2026-06-06', status: 'closed', openedAt: '2026-06-06T12:00:00.000Z', closedAt: '2026-06-06T22:00:00.000Z', note: '', lines: [line()], money: [money()], ...o });
const expense = (o = {}) => ({ id: 'e1', date: '2026-06-05', amountCents: 2599, category: 'materials', what: 'Chocolate, 5 lb', vendor: 'Store', startup: false, receiptId: null, ...o });

test('defaults pass their own checks', () => {
  assert.deepEqual(settingsErrors({ ...DEFAULT_SETTINGS }), []);
  for (const m of defaultMethods()) assert.deepEqual(methodErrors(m), []);
  assert.match(newId(), /^[A-Za-z0-9-]{16,64}$/);
});

test('product checks', () => {
  assert.deepEqual(productErrors(product()), []);
  assert.equal(productErrors(product({ name: '   ' })).length, 1);
  assert.equal(productErrors(product({ kind: 'toy' })).length, 1);
  assert.equal(productErrors(product({ priceCents: 1.5 })).length, 1);
  assert.equal(productErrors(product({ priceCents: -1 })).length, 1);
  assert.equal(productErrors(product({ costCents: 100 })).length, 0);
  assert.equal(productErrors(product({ id: 'bad id!' })).length, 1);
});

test('day checks catch impossible counts', () => {
  assert.deepEqual(dayErrors(day()), []);
  assert.match(dayErrors(day({ lines: [line({ left: 9, pulled: 2 })] }))[0], /more than the 10 put out/);
  assert.match(dayErrors(day({ lines: [line({ left: null })] }))[0], /needs a count/);
  assert.deepEqual(dayErrors(day({ status: 'open', closedAt: null, lines: [line({ left: null })], money: [] })), []);
  assert.match(dayErrors(day({ lines: [line(), line()] }))[0], /listed twice/);
  assert.match(dayErrors(day({ money: [money({ feeCents: 5000 })] }))[0], /fee can't be more/);
  assert.equal(dayErrors(day({ date: '2026-02-30' })).length, 1);
  assert.equal(dayErrors(day({ lines: [line({ fresh: -1 })] })).length >= 1, true);
});

test('expense and tax payment checks', () => {
  assert.deepEqual(expenseErrors(expense()), []);
  assert.equal(expenseErrors(expense({ amountCents: 0 })).length, 1);
  assert.equal(expenseErrors(expense({ category: 'fun' })).length, 1);
  assert.equal(expenseErrors(expense({ what: '' })).length, 1);
  assert.deepEqual(taxPaymentErrors({ id: 't1', date: '2026-07-15', periodKey: '2026-Q2', amountCents: 500, note: '' }), []);
  assert.equal(taxPaymentErrors({ id: 't1', date: '2026-07-15', periodKey: '2026-13', amountCents: 500, note: '' }).length, 1);
});

test('stableStringify ignores key order', () => {
  assert.equal(stableStringify({ b: 1, a: [2, { d: 3, c: null }] }), stableStringify({ a: [2, { c: null, d: 3 }], b: 1 }));
  assert.equal(stableStringify({ a: undefined, b: 1 }), '{"b":1}');
});

test('sha256Hex matches a known value', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('base64 round trip keeps every byte', () => {
  const bytes = new Uint8Array(70000).map((_, i) => (i * 37) % 256);
  const back = new Uint8Array(b64ToBuf(bufToB64(bytes.buffer)));
  assert.equal(back.length, bytes.length);
  assert.ok(back.every((b, i) => b === bytes[i]));
});

const raw = () => ({
  kv: [{ k: 'settings', v: { ...DEFAULT_SETTINGS, standName: 'Test Stand' } }, { k: 'meta', v: { createdAt: '2026-06-01T12:00:00.000Z' } }, { k: 'backup', v: { at: null } }],
  products: [product()],
  methods: defaultMethods(),
  days: [day(), day({ date: '2026-06-07' })],
  expenses: [expense({ receiptId: 'r1' })],
  taxPayments: [],
  receipts: [{ id: 'r1', type: 'image/jpeg', w: 4, h: 3, bytes: 5, data: new Uint8Array([255, 216, 255, 0, 7]).buffer }],
});

test('backup round trip', async () => {
  const b = await makeBackup(raw(), { appVersion: 'test', exportedAt: '2026-06-08T00:00:00.000Z' });
  assert.equal(b.app, 'HonorStand');
  assert.equal(b.standName, 'Test Stand');
  assert.equal(b.firstDay, '2026-06-06');
  assert.equal(b.lastDay, '2026-06-07');
  assert.equal(b.counts.days, 2);
  assert.equal(b.data.kv.length, 2, 'only settings and meta are saved');
  const r = await readBackup(JSON.stringify(b, null, 1));
  assert.equal(r.ok, true, r.error);
  const recs = toRecords(r.backup.data);
  assert.deepEqual([...new Uint8Array(recs.receipts[0].data)], [255, 216, 255, 0, 7]);
  assert.equal(recs.receipts[0].bytes, 5);
});

test('backup refuses edited, broken or foreign files', async () => {
  const b = await makeBackup(raw(), { exportedAt: '2026-06-08T00:00:00.000Z' });
  const edited = structuredClone(b);
  edited.data.days[0].money[0].amountCents = 9999;
  assert.match((await readBackup(JSON.stringify(edited))).error, /changed or damaged/);

  const invalid = structuredClone(b);
  invalid.data.days[0].lines[0].left = 50;
  invalid.checksum = await sha256Hex(stableStringify(invalid.data));
  assert.match((await readBackup(JSON.stringify(invalid))).error, /not valid/);

  assert.match((await readBackup('not json')).error, /could not be read/);
  assert.match((await readBackup(JSON.stringify({ app: 'Other', data: {} }))).error, /not an HonorStand backup/);
  assert.match((await readBackup(JSON.stringify({ ...b, format: 2 }))).error, /newer version/);
  const missing = structuredClone(b);
  delete missing.data.expenses;
  assert.match((await readBackup(JSON.stringify(missing))).error, /missing part/);
});

test('backup without receipt photos', async () => {
  const b = await makeBackup(raw(), { includeReceipts: false });
  assert.equal(b.data.receipts.length, 0);
  assert.equal((await readBackup(JSON.stringify(b))).ok, true);
});

test('validateData catches duplicate keys', () => {
  const data = (({ kv, products, methods, days, expenses, taxPayments }) => ({ kv: kv.slice(0, 2), products, methods, days, expenses, taxPayments, receipts: [] }))(raw());
  data.days.push(day());
  assert.ok(validateData(data).some((e) => /share the key/.test(e)));
});

test('csv cells are escaped and formula-safe', () => {
  assert.equal(csvCell('=SUM(A1:A9)'), "'=SUM(A1:A9)");
  assert.equal(csvCell('+1'), "'+1");
  assert.equal(csvCell('-5'), "'-5");
  assert.equal(csvCell('@cmd'), "'@cmd");
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('two\nlines'), '"two\nlines"');
  assert.equal(csvCell(dollars(-300)), '-3.00');
  assert.equal(csvCell(dollars(123456)), '1234.56');
  assert.equal(csvCell(true), 'Yes');
  assert.equal(csvCell(null), '');
  assert.equal(toCSV([['a', 'b'], [1, 2]]), '\uFEFFa,b\r\n1,2\r\n');
});

test('csv exports have the right rows', () => {
  const state = {
    settings: { ...DEFAULT_SETTINGS },
    products: [product()],
    methods: defaultMethods(),
    days: [day({ note: '=risky note' }), day({ date: '2026-06-07', money: [money(), money({ methodId: 'venmo', name: 'Venmo', amountCents: 1000, count: 2, feeCents: 39 })] })],
    expenses: [expense()],
    taxPayments: [],
  };
  const sales = salesByDayCSV(state, '2026-06-01', '2026-06-30').trim().split('\r\n');
  assert.equal(sales.length, 3);
  assert.match(sales[0], /Venmo received/);
  assert.equal(sales[1], '2026-06-06,Closed,10,8,2,0,40.00,40.00,0.00,0.00,40.00,0.00,\'=risky note');
  assert.equal(sales[2].split(',')[7], '50.00');
  assert.equal(itemsCSV(state, '2026-06-01', '2026-06-30').trim().split('\r\n').length, 3);
  assert.equal(moneyCSV(state, '2026-06-01', '2026-06-30').trim().split('\r\n').length, 4);
  assert.match(expensesCSV(state, '2026-06-01', '2026-06-30'), /2026-06-05,25\.99,Ingredients and materials,"Chocolate, 5 lb",Store,No,No/);
  assert.match(salesTaxCSV(state, 2026, '2026-12-22'), /All of 2026,2026-01-01,2026-12-31,0\.00,0\.00,0\.00,0\.00/);
});

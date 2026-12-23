process.env.TZ = 'America/Detroit';

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lineOut, lineSold, dayTotals, gapStatus, salesTaxOn, summarize, series, productStats, capMeter, payback,
  recentGap, periodKeyFor, periodRange, periodLabel, taxPeriods, lastLeftovers,
} from '../../app/js/calc.js';
import { DEFAULT_SETTINGS } from '../../app/js/model.js';

const fudge = (o = {}) => ({ productId: 'fudge', name: 'Fudge', kind: 'food', taxable: false, priceCents: 500, prevLeft: null, kept: 0, fresh: 10, added: 0, left: 2, pulled: 0, ...o });
const candle = (o = {}) => ({ productId: 'candle', name: 'Candle', kind: 'made', taxable: true, priceCents: 1200, prevLeft: 1, kept: 1, fresh: 4, added: 1, left: 1, pulled: 1, ...o });
const cash = (amountCents) => ({ methodId: 'cash', name: 'Cash', amountCents, count: 0, feeCents: 0, feeAuto: true });
const venmo = (amountCents, count, feeCents) => ({ methodId: 'venmo', name: 'Venmo', amountCents, count, feeCents, feeAuto: true });
const day = (date, lines, money, status = 'closed') => ({ date, status, openedAt: `${date}T12:00:00.000Z`, closedAt: status === 'closed' ? `${date}T22:00:00.000Z` : null, note: '', lines, money });

const settings = { ...DEFAULT_SETTINGS };

test('line math', () => {
  assert.equal(lineOut(candle()), 6);
  assert.equal(lineSold(candle()), 4);
  assert.equal(lineSold(fudge({ left: null })), null);
});

test('dayTotals: expected, received, gap, fees and the taxable split', () => {
  const t = dayTotals(day('2026-06-06', [fudge(), candle()], [cash(5000), venmo(3000, 3, 87)]));
  assert.equal(t.itemsOut, 16);
  assert.equal(t.itemsSold, 12);
  assert.equal(t.itemsLeft, 3);
  assert.equal(t.itemsPulled, 1);
  assert.equal(t.expected, 8800);
  assert.equal(t.expectedFood, 4000);
  assert.equal(t.expectedTaxable, 4800);
  assert.equal(t.received, 8000);
  assert.equal(t.gap, 800);
  assert.equal(t.fees, 87);
  assert.equal(t.payments, 3);
  assert.equal(t.receivedTaxable, 4364);
  assert.equal(t.receivedFood, 3636);
  assert.equal(t.foodForCap, 4000);
  assert.deepEqual(t.byMethod.venmo, { name: 'Venmo', amount: 3000, count: 3, fees: 87 });
  assert.equal(t.counted, true);
});

test('dayTotals: money with no items counts as taxable and as food', () => {
  const t = dayTotals(day('2026-06-06', [], [cash(1500)]));
  assert.equal(t.expected, 0);
  assert.equal(t.gap, -1500);
  assert.equal(t.receivedTaxable, 1500);
  assert.equal(t.foodForCap, 1500);
});

test('dayTotals: an open day with uncounted items', () => {
  const t = dayTotals(day('2026-06-06', [fudge({ left: null })], [], 'open'));
  assert.equal(t.counted, false);
  assert.equal(t.itemsOut, 10);
  assert.equal(t.expected, 0);
});

test('gapStatus levels', () => {
  assert.equal(gapStatus(0, 8800, 10), 'even');
  assert.equal(gapStatus(-100, 8800, 10), 'over');
  assert.equal(gapStatus(400, 1000, 10), 'short');
  assert.equal(gapStatus(800, 8800, 10), 'short');
  assert.equal(gapStatus(880, 8800, 10), 'alert');
  assert.equal(gapStatus(5000, 100000, 10), 'short');
});

test('sales tax: added on top by default, backed out when prices include it', () => {
  assert.equal(salesTaxOn(4364, settings), 262);
  assert.equal(salesTaxOn(4364, { ...settings, taxMethod: 'included' }), 247);
  assert.equal(salesTaxOn(10600, { ...settings, taxMethod: 'included' }), 600);
  assert.equal(salesTaxOn(0, settings), 0);
  assert.equal(salesTaxOn(1000, { ...settings, taxRateBps: 0 }), 0);
});

const state = () => ({
  settings,
  products: [
    { id: 'fudge', name: 'Fudge', kind: 'food', priceCents: 500, taxable: false, active: true, costCents: 150, sort: 0 },
    { id: 'candle', name: 'Soy candle', kind: 'made', priceCents: 1200, taxable: true, active: true, costCents: null, sort: 1 },
  ],
  days: [
    day('2026-06-06', [fudge(), candle()], [cash(5000), venmo(3000, 3, 87)]),
    day('2026-06-07', [fudge({ fresh: 12, left: 0 })], [cash(6000)]),
    day('2026-06-20', [fudge({ fresh: 8, left: 3 })], [cash(2000), venmo(500, 1, 20)]),
    day('2026-06-21', [fudge({ left: null })], [], 'open'),
    day('2026-07-04', [candle({ kept: 0, fresh: 5, added: 0, left: 0, pulled: 0 })], [venmo(6000, 5, 164)]),
  ],
  expenses: [
    { id: 'e1', date: '2026-05-30', amountCents: 41237, category: 'stand', what: 'Lumber', vendor: '', startup: true, receiptId: null },
    { id: 'e2', date: '2026-06-05', amountCents: 2599, category: 'materials', what: 'Chocolate', vendor: '', startup: false, receiptId: null },
    { id: 'e3', date: '2026-07-01', amountCents: 1500, category: 'packaging', what: 'Boxes', vendor: '', startup: false, receiptId: null },
  ],
  taxPayments: [{ id: 't1', date: '2026-07-15', periodKey: '2026-06', amountCents: 200, note: '' }],
});

test('summarize a month: open days are left out and listed', () => {
  const s = summarize(state(), '2026-06-01', '2026-06-30');
  assert.equal(s.days, 3);
  assert.equal(s.openDays, 1);
  assert.equal(s.expected, 8800 + 6000 + 2500);
  assert.equal(s.received, 8000 + 6000 + 2500);
  assert.equal(s.gap, 800);
  assert.equal(s.fees, 87 + 20);
  assert.equal(s.receivedTaxable, 4364);
  assert.equal(s.salesTax, 262);
  assert.equal(s.operating, 2599);
  assert.equal(s.startup, 0);
  assert.equal(s.profit, 16500 - 107 - 262 - 2599);
  assert.deepEqual(s.byMethod.cash, { name: 'Cash', amount: 13000, count: 0, fees: 0 });
  assert.ok(Math.abs(s.gapPct - 800 / 17300) < 1e-12);
});

test('summarize all time: startup costs are separate from profit', () => {
  const s = summarize(state(), '0000-01-01', '9999-12-31');
  assert.equal(s.startup, 41237);
  assert.equal(s.operating, 4099);
  assert.equal(s.profitAfterStartup, s.profit - 41237);
  assert.equal(s.expenseCount, 3);
  assert.equal(s.byCategory.stand.startup, 41237);
});

test('series fills empty weeks between sales', () => {
  const { unit, rows } = series(state().days, '2026-06-01', '2026-07-31');
  assert.equal(unit, 'week');
  assert.deepEqual(rows.map((r) => r.key), ['2026-06-01', '2026-06-08', '2026-06-15', '2026-06-22', '2026-06-29']);
  assert.equal(rows[0].received, 14000);
  assert.equal(rows[1].received, 0);
  assert.equal(rows[2].received, 2500);
  assert.equal(rows[4].received, 6000);
});

test('series switches to months for long spans', () => {
  const s = state();
  s.days.push(day('2027-02-10', [fudge()], [cash(4000)]));
  const { unit, rows } = series(s.days, '0000-01-01', '9999-12-31');
  assert.equal(unit, 'month');
  assert.equal(rows[0].key, '2026-06');
  assert.equal(rows[rows.length - 1].key, '2027-02');
  assert.equal(rows.length, 9);
});

test('productStats: best sellers with sell-through and margin', () => {
  const rows = productStats(state(), '2026-06-01', '2026-07-31');
  assert.deepEqual(rows.map((r) => r.productId), ['fudge', 'candle']);
  const f = rows[0];
  assert.equal(f.sold, 8 + 12 + 5);
  assert.equal(f.sales, 12500);
  assert.equal(f.out, 10 + 12 + 8);
  assert.equal(f.sellThrough, 25 / 30);
  assert.equal(f.margin, 0.7);
  assert.equal(f.daysOffered, 3);
  const c = rows[1];
  assert.equal(c.name, 'Soy candle');
  assert.equal(c.sales, 4800 + 6000);
  assert.equal(c.pulled, 1);
  assert.equal(c.margin, null);
});

test('cottage food meter and payback', () => {
  const m = capMeter(state(), 2026);
  assert.equal(m.foodSales, 4000 + 6000 + 2500);
  assert.equal(m.cap, 5_000_000);
  const p = payback(state());
  assert.equal(p.startup, 41237);
  assert.equal(p.paidBack, false);
  assert.ok(p.pct > 0 && p.pct < 1);
});

test('recentGap looks at the last closed days only', () => {
  const r = recentGap(state(), '2026-12-22', 7);
  assert.equal(r.days, 4);
  assert.equal(r.gap, 800);
  assert.equal(r.status, 'short');
});

test('tax periods by schedule', () => {
  assert.equal(periodKeyFor('2026-05-09', 'monthly'), '2026-05');
  assert.equal(periodKeyFor('2026-05-09', 'quarterly'), '2026-Q2');
  assert.equal(periodKeyFor('2026-05-09', 'annual'), '2026');
  assert.deepEqual(periodRange('2026-Q4'), { from: '2026-10-01', to: '2026-12-31' });
  assert.deepEqual(periodRange('2028-02'), { from: '2028-02-01', to: '2028-02-29' });
  assert.deepEqual(periodRange('2026'), { from: '2026-01-01', to: '2026-12-31' });
  assert.equal(periodLabel('2026-Q1'), 'January to March 2026');
  assert.equal(periodLabel('2026-03'), 'March 2026');

  const monthly = { ...state(), settings: { ...settings, taxSchedule: 'monthly' } };
  const rows = taxPeriods(monthly, 2026, '2026-07-20');
  assert.equal(rows.length, 7);
  const june = rows.find((r) => r.key === '2026-06');
  assert.equal(june.tax, 262);
  assert.equal(june.paid, 200);
  assert.equal(june.owed, 62);
  assert.equal(june.openDays, 1);
  const july = rows.find((r) => r.key === '2026-07');
  assert.equal(july.taxable, 6000);
  assert.equal(july.tax, 360);

  const quarterly = { ...state(), settings: { ...settings, taxSchedule: 'quarterly' } };
  assert.equal(taxPeriods(quarterly, 2026, '2026-12-22').length, 4);
  assert.equal(taxPeriods(state(), 2026, '2026-12-22').length, 1);
});

test('lastLeftovers uses the most recent closed day before the date', () => {
  const r = lastLeftovers(state().days, '2026-06-21');
  assert.equal(r.date, '2026-06-20');
  assert.equal(r.left.get('fudge'), 3);
  assert.equal(lastLeftovers(state().days, '2026-01-01').date, null);
});

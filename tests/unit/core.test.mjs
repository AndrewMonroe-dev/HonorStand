process.env.TZ = 'America/Detroit';

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMoney, formatMoney, centsToInput, parseCount, parsePercentToBps, bpsToPercentText, bpsToInput,
  roundDiv, estimateFee, allocate, formatPct,
} from '../../app/js/money.js';
import {
  toISO, fromISO, isISODate, addDays, daysBetween, weekStart, formatDate, formatMonth, rangeFor, lastDayOfMonth,
} from '../../app/js/dates.js';

test('parseMoney accepts the ways people type amounts', () => {
  const ok = (s) => parseMoney(s).cents;
  assert.equal(ok('12'), 1200);
  assert.equal(ok('12.5'), 1250);
  assert.equal(ok('12.50'), 1250);
  assert.equal(ok('12.'), 1200);
  assert.equal(ok('.5'), 50);
  assert.equal(ok('$1,234.56'), 123456);
  assert.equal(ok(' 7 '), 700);
  assert.equal(ok('0'), 0);
  assert.equal(ok('0.07'), 7);
});

test('parseMoney rejects bad input with a plain message', () => {
  for (const bad of ['', '   ', '-1', '$-1', 'abc', '1.234', '1,23', '12a', '1..2', '1,2345']) {
    const r = parseMoney(bad);
    assert.equal(r.ok, false, `expected ${JSON.stringify(bad)} to fail`);
    assert.equal(typeof r.error, 'string');
  }
  assert.equal(parseMoney('0', { allowZero: false }).ok, false);
  assert.equal(parseMoney('100001').ok, false);
  assert.equal(parseMoney('100000').cents, 10_000_000);
});

test('formatMoney and centsToInput', () => {
  assert.equal(formatMoney(0), '$0.00');
  assert.equal(formatMoney(5), '$0.05');
  assert.equal(formatMoney(123456), '$1,234.56');
  assert.equal(formatMoney(-300), '-$3.00');
  assert.equal(formatMoney(300, { plus: true }), '+$3.00');
  assert.equal(formatMoney(100_000_000), '$1,000,000.00');
  assert.throws(() => formatMoney(1.5));
  assert.equal(centsToInput(1250), '12.50');
  assert.equal(centsToInput(1200), '12');
  assert.equal(centsToInput(null), '');
});

test('parseCount', () => {
  assert.deepEqual(parseCount(''), { ok: true, n: 0 });
  assert.equal(parseCount('', { emptyAsZero: false }).ok, false);
  assert.equal(parseCount('12').n, 12);
  assert.equal(parseCount('1.5').ok, false);
  assert.equal(parseCount('-2').ok, false);
  assert.equal(parseCount('10000').ok, false);
});

test('percent and basis points', () => {
  assert.equal(parsePercentToBps('1.9').bps, 190);
  assert.equal(parsePercentToBps('1.95').bps, 195);
  assert.equal(parsePercentToBps('6').bps, 600);
  assert.equal(parsePercentToBps('3.3%').bps, 330);
  assert.equal(parsePercentToBps('30.01').ok, false);
  assert.equal(parsePercentToBps('1.955').ok, false);
  assert.equal(bpsToPercentText(190), '1.9%');
  assert.equal(bpsToPercentText(195), '1.95%');
  assert.equal(bpsToPercentText(105), '1.05%');
  assert.equal(bpsToPercentText(600), '6%');
  assert.equal(bpsToInput(330), '3.3');
});

test('roundDiv rounds half away from zero', () => {
  assert.equal(roundDiv(5, 2), 3);
  assert.equal(roundDiv(4, 3), 1);
  assert.equal(roundDiv(-5, 2), -3);
  assert.equal(roundDiv(26184, 100), 262);
});

test('estimateFee: percent plus a fixed fee per payment, never more than the amount', () => {
  assert.equal(estimateFee(3000, 190, 10, 3), 87);
  assert.equal(estimateFee(500, 330, 30, 1), 47);
  assert.equal(estimateFee(0, 190, 10, 3), 0);
  assert.equal(estimateFee(5, 190, 10, 1), 5);
});

test('allocate always adds back to the total', () => {
  assert.deepEqual(allocate(8000, [4800, 4000]), [4364, 3636]);
  assert.deepEqual(allocate(100, [1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(allocate(0, [1, 2]), [0, 0]);
  assert.deepEqual(allocate(50, [0, 0]), [0, 0]);
  for (let i = 0; i < 200; i += 1) {
    const total = (i * 7919) % 100000;
    const weights = [(i * 31) % 997, (i * 17) % 613 + 1, (i * 13) % 211];
    assert.equal(allocate(total, weights).reduce((a, b) => a + b, 0), total);
  }
});

test('formatPct', () => {
  assert.equal(formatPct(0.0525), '5.3%');
  assert.equal(formatPct(null), 'n/a');
});

test('local dates survive daylight saving changes', () => {
  assert.equal(toISO(new Date(2026, 2, 8, 23, 30)), '2026-03-08');
  assert.equal(addDays('2026-03-07', 1), '2026-03-08');
  assert.equal(addDays('2026-03-08', 1), '2026-03-09');
  assert.equal(addDays('2026-10-31', 1), '2026-11-01');
  assert.equal(addDays('2026-11-01', 1), '2026-11-02');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-03-01', -1), '2028-02-29');
  assert.equal(daysBetween('2026-03-01', '2026-04-01'), 31);
  assert.equal(daysBetween('2026-11-01', '2026-10-31'), -1);
  assert.equal(toISO(fromISO('2026-11-01')), '2026-11-01');
});

test('date checks and labels', () => {
  assert.equal(isISODate('2026-12-22'), true);
  assert.equal(isISODate('2026-02-30'), false);
  assert.equal(isISODate('2026-2-3'), false);
  assert.equal(isISODate(20261222), false);
  assert.equal(weekStart('2026-12-22'), '2026-12-21');
  assert.equal(weekStart('2026-12-27'), '2026-12-21');
  assert.equal(weekStart('2026-12-21'), '2026-12-21');
  assert.equal(formatDate('2026-12-22'), 'Tue, Dec 22');
  assert.equal(formatDate('2026-12-22', { weekday: false, year: true }), 'Dec 22, 2026');
  assert.equal(formatMonth('2026-02'), 'February 2026');
  assert.equal(lastDayOfMonth('2028-02'), '2028-02-29');
  assert.equal(lastDayOfMonth('2026-12'), '2026-12-31');
});

test('report ranges', () => {
  assert.deepEqual(rangeFor('month', '2026-12-22'), { kind: 'month', from: '2026-12-01', to: '2026-12-31', label: 'December 2026' });
  assert.deepEqual(rangeFor('lastmonth', '2027-01-15'), { kind: 'lastmonth', from: '2026-12-01', to: '2026-12-31', label: 'December 2026' });
  assert.equal(rangeFor('year', '2026-06-01').from, '2026-01-01');
  assert.equal(rangeFor('lastyear', '2026-06-01').to, '2025-12-31');
  assert.equal(rangeFor('all').label, 'All time');
});

// Pure calculations for HonorStand. No DOM and no storage, so every rule here is unit tested.
//
// Terms used everywhere:
//   out       = kept from last time + new today + added during the day
//   sold      = out - left at close - removed unsold ("pulled")
//   expected  = sum of sold x price          (what the stand should have taken in)
//   received  = sum of money counted         (what actually came in)
//   gap       = expected - received          (positive = short, negative = over)

import { allocate, roundDiv } from './money.js';
import { weekStart, monthKey, addDays, daysBetween, formatMonth, formatDate, lastDayOfMonth } from './dates.js';

export const GAP_ALERT_MIN_CENTS = 500; // never alarm over less than $5

export const lineStart = (l) => (l.kept || 0) + (l.fresh || 0);
export const lineOut = (l) => lineStart(l) + (l.added || 0);
export const isCounted = (l) => Number.isInteger(l.left);

export function lineSold(l) {
  if (!isCounted(l)) return null;
  return lineOut(l) - l.left - (l.pulled || 0);
}

export function dayTotals(day) {
  const t = {
    itemsOut: 0, itemsSold: 0, itemsLeft: 0, itemsPulled: 0,
    expected: 0, expectedFood: 0, expectedTaxable: 0,
    received: 0, fees: 0, payments: 0, byMethod: {}, counted: true,
  };
  for (const l of day.lines || []) {
    t.itemsOut += lineOut(l);
    const sold = lineSold(l);
    if (sold === null) {
      t.counted = false;
      continue;
    }
    const sales = sold * l.priceCents;
    t.itemsSold += sold;
    t.itemsLeft += l.left;
    t.itemsPulled += l.pulled || 0;
    t.expected += sales;
    if (l.kind === 'food') t.expectedFood += sales;
    if (l.taxable) t.expectedTaxable += sales;
  }
  for (const m of day.money || []) {
    t.received += m.amountCents;
    t.fees += m.feeCents || 0;
    t.payments += m.count || 0;
    const b = t.byMethod[m.methodId] || (t.byMethod[m.methodId] = { name: m.name, amount: 0, count: 0, fees: 0 });
    b.amount += m.amountCents;
    b.count += m.count || 0;
    b.fees += m.feeCents || 0;
  }
  t.gap = t.expected - t.received;
  if (t.expected > 0) {
    // Split the money that came in across taxable and food sales in the same
    // proportion as the items sold. The parts always add back to the total.
    t.receivedTaxable = allocate(t.received, [t.expectedTaxable, t.expected - t.expectedTaxable])[0];
    t.receivedFood = allocate(t.received, [t.expectedFood, t.expected - t.expectedFood])[0];
  } else {
    // Money with no counted items: count it as taxable and as food, the safe side of both limits.
    t.receivedTaxable = t.received;
    t.receivedFood = t.received;
  }
  // The cottage food limit uses the larger of sales expected and money received, to stay on the safe side.
  t.foodForCap = Math.max(t.expectedFood, t.receivedFood);
  return t;
}

// even: matches. over: more money than items. short: small gap. alert: gap at or above the alert level.
export function gapStatus(gap, expected, alertPct) {
  if (gap === 0) return 'even';
  if (gap < 0) return 'over';
  if (gap >= GAP_ALERT_MIN_CENTS && gap * 100 >= expected * alertPct) return 'alert';
  return 'short';
}

export function salesTaxOn(taxableCents, settings) {
  const bps = settings.taxRateBps;
  if (taxableCents <= 0 || bps <= 0) return 0;
  // 'included' backs the tax out of prices that already include it. 'add' treats every taxable dollar as pre-tax.
  return settings.taxMethod === 'included'
    ? roundDiv(taxableCents * bps, 10000 + bps)
    : roundDiv(taxableCents * bps, 10000);
}

const SUM_KEYS = ['itemsSold', 'itemsOut', 'itemsPulled', 'expected', 'expectedFood', 'expectedTaxable',
  'received', 'receivedTaxable', 'receivedFood', 'foodForCap', 'fees', 'payments'];

export function summarize(state, from, to) {
  const { days = [], expenses = [], settings } = state;
  const r = {
    from, to, days: 0, openDays: 0, moneyNoItems: 0, byMethod: {},
    operating: 0, startup: 0, byCategory: {}, expenseCount: 0,
  };
  for (const k of SUM_KEYS) r[k] = 0;
  for (const d of days) {
    if (d.date < from || d.date > to) continue;
    if (d.status !== 'closed') {
      r.openDays += 1;
      continue;
    }
    const t = dayTotals(d);
    r.days += 1;
    if (t.expected === 0 && t.received > 0) r.moneyNoItems += 1;
    for (const k of SUM_KEYS) r[k] += t[k];
    for (const [id, b] of Object.entries(t.byMethod)) {
      const a = r.byMethod[id] || (r.byMethod[id] = { name: b.name, amount: 0, count: 0, fees: 0 });
      a.name = b.name;
      a.amount += b.amount;
      a.count += b.count;
      a.fees += b.fees;
    }
  }
  for (const e of expenses) {
    if (e.date < from || e.date > to) continue;
    r.expenseCount += 1;
    if (e.startup) r.startup += e.amountCents;
    else r.operating += e.amountCents;
    const c = r.byCategory[e.category] || (r.byCategory[e.category] = { operating: 0, startup: 0 });
    c[e.startup ? 'startup' : 'operating'] += e.amountCents;
  }
  r.gap = r.expected - r.received;
  r.gapPct = r.expected > 0 ? r.gap / r.expected : null;
  r.salesTax = salesTaxOn(r.receivedTaxable, settings);
  r.profit = r.received - r.fees - r.salesTax - r.operating;
  r.profitAfterStartup = r.profit - r.startup;
  return r;
}

// Bars for the money chart: one per week, or per month for long spans.
export function series(days, from, to) {
  const closed = days
    .filter((d) => d.status === 'closed' && d.date >= from && d.date <= to)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!closed.length) return { unit: 'week', rows: [] };
  const first = closed[0].date;
  const last = closed[closed.length - 1].date;
  const unit = daysBetween(first, last) > 26 * 7 ? 'month' : 'week';
  const keyOf = unit === 'month' ? monthKey : weekStart;
  const rows = [];
  const index = new Map();
  let k = keyOf(first);
  const endKey = keyOf(last);
  for (;;) {
    const row = { key: k, label: unit === 'month' ? formatMonth(k).replace(/ \d{4}$/, '') : formatDate(k, { weekday: false }), received: 0, expected: 0, gap: 0, days: 0 };
    rows.push(row);
    index.set(k, row);
    if (k === endKey) break;
    k = unit === 'month' ? monthKey(addDays(`${k}-28`, 7)) : addDays(k, 7);
  }
  for (const d of closed) {
    const t = dayTotals(d);
    const row = index.get(keyOf(d.date));
    row.received += t.received;
    row.expected += t.expected;
    row.gap += t.gap;
    row.days += 1;
  }
  return { unit, rows };
}

export function productStats(state, from, to) {
  const products = new Map((state.products || []).map((p) => [p.id, p]));
  const rows = new Map();
  for (const d of state.days || []) {
    if (d.status !== 'closed' || d.date < from || d.date > to) continue;
    for (const l of d.lines) {
      const sold = lineSold(l);
      const p = products.get(l.productId);
      let r = rows.get(l.productId);
      if (!r) {
        r = { productId: l.productId, name: p ? p.name : l.name, kind: p ? p.kind : l.kind, sold: 0, sales: 0, out: 0, pulled: 0, daysOffered: 0, costCents: p && Number.isInteger(p.costCents) ? p.costCents : null };
        rows.set(l.productId, r);
      }
      r.sold += sold;
      r.sales += sold * l.priceCents;
      r.out += lineOut(l);
      r.pulled += l.pulled || 0;
      if (lineOut(l) > 0) r.daysOffered += 1;
    }
  }
  return [...rows.values()]
    .map((r) => {
      const avgPrice = r.sold > 0 ? r.sales / r.sold : null;
      return {
        ...r,
        sellThrough: r.out > 0 ? r.sold / r.out : null,
        margin: avgPrice && r.costCents !== null ? (avgPrice - r.costCents) / avgPrice : null,
      };
    })
    .sort((a, b) => b.sales - a.sales || b.sold - a.sold || a.name.localeCompare(b.name));
}

export function capMeter(state, year) {
  const s = summarize(state, `${year}-01-01`, `${year}-12-31`);
  const cap = state.settings.foodCapCents;
  return { year, foodSales: s.foodForCap, cap, pct: cap > 0 ? s.foodForCap / cap : null };
}

export function payback(state) {
  const s = summarize(state, '0000-01-01', '9999-12-31');
  return {
    startup: s.startup,
    profit: s.profit,
    pct: s.startup > 0 ? Math.max(0, s.profit) / s.startup : null,
    paidBack: s.startup > 0 && s.profit >= s.startup,
  };
}

// Rolling check over the most recent closed days, used for the alert on the Today screen.
export function recentGap(state, today, n = 7) {
  const recent = (state.days || [])
    .filter((d) => d.status === 'closed' && d.date <= today)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, n);
  let expected = 0;
  let received = 0;
  for (const d of recent) {
    const t = dayTotals(d);
    expected += t.expected;
    received += t.received;
  }
  const gap = expected - received;
  return { days: recent.length, expected, received, gap, status: gapStatus(gap, expected, state.settings.gapAlertPct) };
}

// Sales tax periods. Treasury assigns each business a monthly, quarterly or annual schedule.
export function periodKeyFor(date, schedule) {
  const y = date.slice(0, 4);
  if (schedule === 'monthly') return date.slice(0, 7);
  if (schedule === 'quarterly') return `${y}-Q${Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1}`;
  return y;
}

export function periodRange(key) {
  if (/^\d{4}$/.test(key)) return { from: `${key}-01-01`, to: `${key}-12-31` };
  const q = key.match(/^(\d{4})-Q([1-4])$/);
  if (q) {
    const startMonth = (Number(q[2]) - 1) * 3 + 1;
    const from = `${q[1]}-${String(startMonth).padStart(2, '0')}-01`;
    return { from, to: lastDayOfMonth(`${q[1]}-${String(startMonth + 2).padStart(2, '0')}`) };
  }
  return { from: `${key}-01`, to: lastDayOfMonth(key) };
}

const QUARTER_NAMES = ['January to March', 'April to June', 'July to September', 'October to December'];

export function periodLabel(key) {
  if (/^\d{4}$/.test(key)) return `All of ${key}`;
  const q = key.match(/^(\d{4})-Q([1-4])$/);
  if (q) return `${QUARTER_NAMES[Number(q[2]) - 1]} ${q[1]}`;
  return formatMonth(key);
}

export function taxPeriods(state, year, today) {
  const schedule = state.settings.taxSchedule;
  const keys = [];
  if (schedule === 'monthly') for (let m = 1; m <= 12; m += 1) keys.push(`${year}-${String(m).padStart(2, '0')}`);
  else if (schedule === 'quarterly') for (let q = 1; q <= 4; q += 1) keys.push(`${year}-Q${q}`);
  else keys.push(String(year));
  const paidBy = new Map();
  for (const p of state.taxPayments || []) paidBy.set(p.periodKey, (paidBy.get(p.periodKey) || 0) + p.amountCents);
  return keys
    .filter((k) => periodRange(k).from <= today)
    .map((k) => {
      const { from, to } = periodRange(k);
      const s = summarize(state, from, to);
      const paid = paidBy.get(k) || 0;
      return { key: k, label: periodLabel(k), from, to, taxable: s.receivedTaxable, tax: s.salesTax, paid, owed: s.salesTax - paid, openDays: s.openDays };
    });
}

// The most recent closed day's leftovers, used to prefill the next start.
export function lastLeftovers(days, beforeDate) {
  const prev = days
    .filter((d) => d.status === 'closed' && d.date < beforeDate)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const left = new Map();
  if (!prev) return { date: null, left };
  for (const l of prev.lines) if (Number.isInteger(l.left) && l.left > 0) left.set(l.productId, (left.get(l.productId) || 0) + l.left);
  return { date: prev.date, left };
}

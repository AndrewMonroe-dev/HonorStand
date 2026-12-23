// Sample records for practice mode. The same numbers come out every time, so the
// practice stand is predictable and easy to explain.

import { DEFAULT_SETTINGS, defaultMethods } from './model.js';
import { addDays, fromISO } from './dates.js';
import { estimateFee } from './money.js';

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makePracticeData(today) {
  const rand = seeded(20261222);
  const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const products = [
    { id: 'p-rolls', name: 'Cinnamon rolls, 4 pack', kind: 'food', priceCents: 1000, taxable: false, active: true, costCents: 320, sort: 0 },
    { id: 'p-bread', name: 'Sourdough loaf', kind: 'food', priceCents: 900, taxable: false, active: true, costCents: 210, sort: 1 },
    { id: 'p-cookies', name: 'Cookies, half dozen', kind: 'food', priceCents: 600, taxable: false, active: true, costCents: 150, sort: 2 },
    { id: 'p-fudge', name: 'Fudge, half pound', kind: 'food', priceCents: 700, taxable: false, active: true, costCents: 230, sort: 3 },
    { id: 'p-candle', name: 'Soy candle, 8 oz', kind: 'made', priceCents: 1400, taxable: true, active: true, costCents: 450, sort: 4 },
  ];
  const methods = defaultMethods();
  const venmo = methods.find((m) => m.id === 'venmo');
  const days = [];
  let prevLeft = new Map();
  for (let back = 27; back >= 1; back -= 1) {
    const date = addDays(today, -back);
    const dow = fromISO(date).getDay();
    if (![0, 3, 5, 6].includes(dow)) continue; // open Wednesday, Friday, Saturday and Sunday
    const busy = dow === 0 || dow === 6;
    const lines = products.map((p) => {
      const lastLeft = prevLeft.has(p.id) ? prevLeft.get(p.id) : null;
      const kept = p.kind === 'made' ? lastLeft || 0 : 0;
      const fresh = p.kind === 'made' ? Math.max(0, 6 - kept) : between(busy ? 9 : 5, busy ? 13 : 8);
      const out = kept + fresh;
      const pulled = p.kind === 'food' && rand() < 0.15 ? 1 : 0;
      const sold = p.kind === 'made' ? Math.min(out - pulled, between(0, 3)) : Math.min(out - pulled, Math.round(out * (0.6 + rand() * 0.4)));
      return {
        productId: p.id, name: p.name, kind: p.kind, taxable: p.taxable, priceCents: p.priceCents, prevLeft: lastLeft,
        kept, fresh, added: 0, left: out - pulled - sold, pulled,
      };
    });
    const expected = lines.reduce((sum, l) => sum + (l.kept + l.fresh - l.left - l.pulled) * l.priceCents, 0);
    const roll = rand();
    let received = expected;
    if (roll < 0.35) received -= Math.round((expected * between(2, 9)) / 100 / 100) * 100; // short a few dollars
    else if (roll > 0.9) received += 100 * between(1, 3); // someone tipped
    const cashAmount = Math.round((received * (0.5 + rand() * 0.15)) / 100) * 100;
    const venmoAmount = received - cashAmount;
    const venmoCount = venmoAmount > 0 ? Math.max(1, Math.round(venmoAmount / 1150)) : 0;
    const money = [{ methodId: 'cash', name: 'Cash', amountCents: cashAmount, count: 0, feeCents: 0, feeAuto: true }];
    if (venmoAmount > 0) {
      money.push({ methodId: 'venmo', name: 'Venmo', amountCents: venmoAmount, count: venmoCount, feeCents: estimateFee(venmoAmount, venmo.bps, venmo.fixedCents, venmoCount), feeAuto: true });
    }
    days.push({
      date, status: 'closed', openedAt: `${date}T12:${String(between(0, 50)).padStart(2, '0')}:00.000Z`, closedAt: `${date}T23:${String(between(0, 50)).padStart(2, '0')}:00.000Z`,
      note: roll < 0.12 ? 'Rain most of the afternoon.' : '', lines, money,
    });
    prevLeft = new Map(lines.map((l) => [l.productId, l.left]));
  }
  const start = addDays(today, -45);
  const expense = (id, offset, amountCents, category, what, vendor, startup) => ({
    id, date: addDays(start, offset), amountCents, category, what, vendor, startup, receiptId: null,
  });
  const expenses = [
    expense('x-lumber', 0, 41237, 'stand', 'Plywood, lumber and screws', 'Lumber yard', true),
    expense('x-paint', 1, 7840, 'stand', 'Primer and exterior paint', 'Hardware store', true),
    expense('x-box', 2, 10690, 'equipment', 'Through-the-wall drop box', 'Hardware store', true),
    expense('x-anchor', 2, 3999, 'stand', 'Auger anchors, 4 pack', 'Hardware store', true),
    expense('x-msu', 5, 5000, 'fees', 'MSU cottage food registration', '', true),
    expense('x-flour', 16, 6412, 'materials', 'Flour, butter and sugar', 'Grocery store', false),
    expense('x-boxes', 16, 3250, 'packaging', 'Bakery boxes and labels', 'Online', false),
    expense('x-wax', 18, 4180, 'materials', 'Soy wax, wicks and jars', 'Online', false),
    expense('x-flour2', 31, 5875, 'materials', 'Flour, butter and chocolate', 'Grocery store', false),
  ];
  return {
    kv: [
      { k: 'settings', v: { ...DEFAULT_SETTINGS, standName: 'Practice Stand', taxRegistered: true } },
      { k: 'meta', v: { createdAt: `${start}T12:00:00.000Z`, practice: true } },
    ],
    products,
    methods,
    days,
    expenses,
    taxPayments: [],
    receipts: [],
  };
}

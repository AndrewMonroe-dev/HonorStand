// The shape of every record, the defaults, and the checks that guard every save and every restore.
// A record that fails these checks is never written.

import { isISODate } from './dates.js';
import { MAX_ENTRY_CENTS } from './money.js';
import { lineOut } from './calc.js';

export const MAX_PRICE_CENTS = 500_000; // $5,000 for one item
export const MAX_COUNT = 9999;

export const LIMITS = { standName: 40, productName: 50, methodName: 30, what: 80, vendor: 60, note: 300 };

export const KINDS = {
  food: 'Food (cottage food)',
  made: 'Made item (not food)',
};

export const CATEGORIES = [
  { id: 'materials', name: 'Ingredients and materials' },
  { id: 'packaging', name: 'Packaging and labels' },
  { id: 'stand', name: 'Stand build and repairs' },
  { id: 'signs', name: 'Signs and printing' },
  { id: 'equipment', name: 'Equipment and tools' },
  { id: 'fees', name: 'Licenses and registrations' },
  { id: 'insurance', name: 'Insurance' },
  { id: 'other', name: 'Other' },
];
export const CATEGORY_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.name]));

export const METHOD_KINDS = ['cash', 'app', 'other'];

export const DEFAULT_SETTINGS = Object.freeze({
  standName: '',
  taxRegistered: false,
  taxRateBps: 600, // Michigan sales tax, 6%
  taxMethod: 'add', // 'add': 6% of taxable sales (safe default). 'included': prices include the tax.
  taxSchedule: 'annual', // Treasury assigns monthly, quarterly or annual
  foodCapCents: 5_000_000, // $50,000 cottage food gross sales limit
  gapAlertPct: 10,
  backupDays: 7,
});

// Fees as published in December 2026. Each method's fee can be edited in the app.
export function defaultMethods() {
  return [
    { id: 'cash', name: 'Cash', kind: 'cash', bps: 0, fixedCents: 0, active: true, sort: 0 },
    { id: 'venmo', name: 'Venmo', kind: 'app', bps: 190, fixedCents: 10, active: true, sort: 1 },
    { id: 'card', name: 'Card link (Square)', kind: 'app', bps: 330, fixedCents: 30, active: false, sort: 2 },
  ];
}

const isInt = (n, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= min && n <= max;
const isStr = (s, max) => typeof s === 'string' && s.length <= max;
const isName = (s, max) => isStr(s, max) && s.trim().length > 0;
const isBool = (b) => typeof b === 'boolean';
const isId = (s) => typeof s === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(s);
const isStamp = (s) => s === null || s === undefined || (typeof s === 'string' && !Number.isNaN(Date.parse(s)));

export function settingsErrors(s) {
  const e = [];
  if (!s || typeof s !== 'object') return ['Settings are missing.'];
  if (!isStr(s.standName, LIMITS.standName)) e.push('Stand name is too long.');
  if (!isBool(s.taxRegistered)) e.push('Sales tax registration must be yes or no.');
  if (!isInt(s.taxRateBps, 0, 2000)) e.push('Sales tax rate must be between 0% and 20%.');
  if (!['add', 'included'].includes(s.taxMethod)) e.push('Sales tax method is not valid.');
  if (!['monthly', 'quarterly', 'annual'].includes(s.taxSchedule)) e.push('Sales tax schedule is not valid.');
  if (!isInt(s.foodCapCents, 0, 100_000_000)) e.push('Cottage food limit is not valid.');
  if (!isInt(s.gapAlertPct, 1, 100)) e.push('Alert level must be between 1% and 100%.');
  if (!isInt(s.backupDays, 1, 90)) e.push('Backup reminder must be between 1 and 90 days.');
  return e;
}

export function productErrors(p) {
  const e = [];
  if (!p || typeof p !== 'object') return ['Item is missing.'];
  if (!isId(p.id)) e.push('Item id is not valid.');
  if (!isName(p.name, LIMITS.productName)) e.push(`Item name must be 1 to ${LIMITS.productName} characters.`);
  if (!(p.kind in KINDS)) e.push('Item type must be food or made.');
  if (!isInt(p.priceCents, 0, MAX_PRICE_CENTS)) e.push('Price is not valid.');
  if (!isBool(p.taxable)) e.push('Taxable must be yes or no.');
  if (!isBool(p.active)) e.push('On sale must be yes or no.');
  if (!(p.costCents === null || isInt(p.costCents, 0, MAX_PRICE_CENTS))) e.push('Cost is not valid.');
  if (!isInt(p.sort, 0)) e.push('Sort order is not valid.');
  return e;
}

export function methodErrors(m) {
  const e = [];
  if (!m || typeof m !== 'object') return ['Payment method is missing.'];
  if (!isId(m.id)) e.push('Payment method id is not valid.');
  if (!isName(m.name, LIMITS.methodName)) e.push(`Payment method name must be 1 to ${LIMITS.methodName} characters.`);
  if (!METHOD_KINDS.includes(m.kind)) e.push('Payment method type is not valid.');
  if (!isInt(m.bps, 0, 3000)) e.push('Percent fee must be between 0% and 30%.');
  if (!isInt(m.fixedCents, 0, 500)) e.push('Per-payment fee must be between $0 and $5.');
  if (!isBool(m.active)) e.push('In use must be yes or no.');
  if (!isInt(m.sort, 0)) e.push('Sort order is not valid.');
  return e;
}

export function dayErrors(d) {
  const e = [];
  if (!d || typeof d !== 'object') return ['Day is missing.'];
  if (!isISODate(d.date)) e.push('Day has no valid date.');
  if (!['open', 'closed'].includes(d.status)) e.push('Day must be open or closed.');
  if (!isStamp(d.openedAt) || !isStamp(d.closedAt)) e.push('Day times are not valid.');
  if (!isStr(d.note ?? '', LIMITS.note)) e.push(`Note must be ${LIMITS.note} characters or fewer.`);
  if (!Array.isArray(d.lines)) return [...e, 'Day has no item list.'];
  if (!Array.isArray(d.money)) return [...e, 'Day has no money list.'];
  const seen = new Set();
  for (const l of d.lines) {
    const who = l && typeof l.name === 'string' && l.name ? l.name : 'An item';
    if (!l || typeof l !== 'object' || !isId(l.productId)) {
      e.push(`${who} has no valid item id.`);
      continue;
    }
    if (seen.has(l.productId)) e.push(`${who} is listed twice.`);
    seen.add(l.productId);
    if (!isName(l.name, LIMITS.productName)) e.push('An item has no name.');
    if (!(l.kind in KINDS)) e.push(`${who} has no valid type.`);
    if (!isBool(l.taxable)) e.push(`${who} has no taxable setting.`);
    if (!isInt(l.priceCents, 0, MAX_PRICE_CENTS)) e.push(`${who} has a price that is not valid.`);
    for (const k of ['kept', 'fresh', 'added', 'pulled']) if (!isInt(l[k], 0, MAX_COUNT)) e.push(`${who}: counts must be whole numbers from 0 to ${MAX_COUNT}.`);
    if (!(l.prevLeft === null || isInt(l.prevLeft, 0, MAX_COUNT))) e.push(`${who} has a leftover count that is not valid.`);
    if (l.left === null) {
      if (d.status === 'closed') e.push(`${who} needs a count of what was left.`);
    } else if (!isInt(l.left, 0, MAX_COUNT)) {
      e.push(`${who}: left must be a whole number.`);
    } else if (isInt(l.kept) && isInt(l.fresh) && isInt(l.added) && isInt(l.pulled) && l.left + l.pulled > lineOut(l)) {
      e.push(`${who}: left plus removed (${l.left + l.pulled}) is more than the ${lineOut(l)} put out.`);
    }
  }
  const methods = new Set();
  for (const m of d.money) {
    if (!m || typeof m !== 'object' || !isId(m.methodId)) {
      e.push('A money entry has no payment method.');
      continue;
    }
    const who = isName(m.name, LIMITS.methodName) ? m.name : 'A payment method';
    if (methods.has(m.methodId)) e.push(`${who} is listed twice.`);
    methods.add(m.methodId);
    if (!isName(m.name, LIMITS.methodName)) e.push('A money entry has no method name.');
    if (!isInt(m.amountCents, 0, MAX_ENTRY_CENTS)) e.push(`${who}: amount is not valid.`);
    if (!isInt(m.count, 0, MAX_COUNT)) e.push(`${who}: number of payments is not valid.`);
    if (!isInt(m.feeCents, 0, MAX_ENTRY_CENTS)) e.push(`${who}: fee is not valid.`);
    else if (isInt(m.amountCents) && m.feeCents > m.amountCents) e.push(`${who}: the fee can't be more than the amount.`);
    if (!isBool(m.feeAuto)) e.push(`${who}: fee setting is not valid.`);
  }
  return e;
}

export function expenseErrors(x) {
  const e = [];
  if (!x || typeof x !== 'object') return ['Expense is missing.'];
  if (!isId(x.id)) e.push('Expense id is not valid.');
  if (!isISODate(x.date)) e.push('Expense needs a valid date.');
  if (!isInt(x.amountCents, 1, MAX_ENTRY_CENTS)) e.push('Expense amount is not valid.');
  if (!(x.category in CATEGORY_NAME)) e.push('Expense category is not valid.');
  if (!isName(x.what, LIMITS.what)) e.push(`What it was must be 1 to ${LIMITS.what} characters.`);
  if (!isStr(x.vendor ?? '', LIMITS.vendor)) e.push(`Store name must be ${LIMITS.vendor} characters or fewer.`);
  if (!isBool(x.startup)) e.push('Startup must be yes or no.');
  if (!(x.receiptId === null || isId(x.receiptId))) e.push('Receipt link is not valid.');
  return e;
}

export function taxPaymentErrors(t) {
  const e = [];
  if (!t || typeof t !== 'object') return ['Tax payment is missing.'];
  if (!isId(t.id)) e.push('Tax payment id is not valid.');
  if (!isISODate(t.date)) e.push('Tax payment needs a valid date.');
  if (typeof t.periodKey !== 'string' || !/^\d{4}(-(0[1-9]|1[0-2])|-Q[1-4])?$/.test(t.periodKey)) e.push('Tax period is not valid.');
  if (!isInt(t.amountCents, 1, MAX_ENTRY_CENTS)) e.push('Tax payment amount is not valid.');
  if (!isStr(t.note ?? '', LIMITS.note)) e.push('Tax payment note is too long.');
  return e;
}

export function receiptErrors(r) {
  const e = [];
  if (!r || typeof r !== 'object') return ['Receipt is missing.'];
  if (!isId(r.id)) e.push('Receipt id is not valid.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(r.type)) e.push('Receipt image type is not valid.');
  if (!isInt(r.w, 1, 10000) || !isInt(r.h, 1, 10000)) e.push('Receipt size is not valid.');
  return e;
}

export function newId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

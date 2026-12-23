// Spreadsheet (CSV) exports. Opens in Excel, Numbers or Google Sheets.
// Text cells that start with = + - @ get a leading apostrophe so a spreadsheet never runs them as formulas.

import { dayTotals, lineOut, lineSold, taxPeriods } from './calc.js';
import { CATEGORY_NAME, KINDS } from './model.js';

const BOM = '\uFEFF';

// Money as a plain number with two decimals. Marked raw so the formula guard leaves it alone.
export function dollars(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return { csvRaw: `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}` };
}

export function csvCell(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object' && 'csvRaw' in v) return v.csvRaw;
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCSV(rows) {
  return `${BOM}${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

const inRange = (date, from, to) => date >= from && date <= to;
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

function methodColumns(days) {
  const cols = new Map();
  for (const d of days) for (const m of d.money) if (!cols.has(m.methodId)) cols.set(m.methodId, m.name);
  return [...cols.entries()];
}

export function salesByDayCSV(state, from, to) {
  const days = state.days.filter((d) => inRange(d.date, from, to)).sort(byDate);
  const cols = methodColumns(days);
  const rows = [[
    'Date', 'Status', 'Items out', 'Items sold', 'Items left', 'Removed unsold', 'Expected sales', 'Money received',
    'Honor gap (short is positive)', 'Payment fees', ...cols.map(([, name]) => `${name} received`), 'Note',
  ]];
  for (const d of days) {
    const t = dayTotals(d);
    const closed = d.status === 'closed';
    rows.push([
      d.date, closed ? 'Closed' : 'Open (not counted yet)', t.itemsOut,
      closed ? t.itemsSold : '', closed ? t.itemsLeft : '', closed ? t.itemsPulled : '',
      closed ? dollars(t.expected) : '', dollars(t.received), closed ? dollars(t.gap) : '', dollars(t.fees),
      ...cols.map(([id]) => dollars(t.byMethod[id] ? t.byMethod[id].amount : 0)),
      d.note || '',
    ]);
  }
  return toCSV(rows);
}

export function itemsCSV(state, from, to) {
  const days = state.days.filter((d) => inRange(d.date, from, to)).sort(byDate);
  const rows = [['Date', 'Item', 'Type', 'Taxable', 'Price', 'Kept from last time', 'New', 'Added later', 'Total out', 'Left at close', 'Removed unsold', 'Sold', 'Expected sales']];
  for (const d of days) {
    for (const l of d.lines) {
      const sold = lineSold(l);
      rows.push([
        d.date, l.name, KINDS[l.kind], l.taxable, dollars(l.priceCents), l.kept, l.fresh, l.added, lineOut(l),
        l.left === null ? '' : l.left, l.pulled, sold === null ? '' : sold, sold === null ? '' : dollars(sold * l.priceCents),
      ]);
    }
  }
  return toCSV(rows);
}

export function moneyCSV(state, from, to) {
  const days = state.days.filter((d) => inRange(d.date, from, to)).sort(byDate);
  const rows = [['Date', 'Payment method', 'Amount', 'Number of payments', 'Fee', 'Fee was estimated']];
  for (const d of days) {
    for (const m of d.money) rows.push([d.date, m.name, dollars(m.amountCents), m.count, dollars(m.feeCents), m.feeAuto]);
  }
  return toCSV(rows);
}

export function expensesCSV(state, from, to) {
  const list = state.expenses.filter((x) => inRange(x.date, from, to)).sort(byDate);
  const rows = [['Date', 'Amount', 'Category', 'What it was', 'Store', 'Startup cost', 'Receipt photo saved']];
  for (const x of list) rows.push([x.date, dollars(x.amountCents), CATEGORY_NAME[x.category], x.what, x.vendor || '', x.startup, Boolean(x.receiptId)]);
  return toCSV(rows);
}

export function salesTaxCSV(state, year, today) {
  const rows = [['Period', 'From', 'To', 'Taxable sales', 'Sales tax', 'Paid', 'Still owed']];
  for (const p of taxPeriods(state, year, today)) rows.push([p.label, p.from, p.to, dollars(p.taxable), dollars(p.tax), dollars(p.paid), dollars(p.owed)]);
  return toCSV(rows);
}

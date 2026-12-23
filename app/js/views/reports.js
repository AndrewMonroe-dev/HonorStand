// Reports: money in, profit, the honor gap, best sellers, the cottage food limit and payback.

import { h, screen, card, banner, tiles, ledger, table, emptyState, linkButton, go, dateInput, field, button, formErrors } from '../ui.js';
import * as store from '../store.js';
import { summarize, series, productStats, capMeter, payback, gapStatus } from '../calc.js';
import { formatMoney, formatPct } from '../money.js';
import { todayISO, rangeFor, yearOf, isISODate, formatDate } from '../dates.js';
import { CATEGORY_NAME } from '../model.js';
import { columnChart, meter } from '../charts.js';
import { gapText, gapTone, GUIDE, plural } from './common.js';

const PERIODS = [
  { id: 'month', label: 'This month' },
  { id: 'lastmonth', label: 'Last month' },
  { id: 'year', label: 'This year' },
  { id: 'lastyear', label: 'Last year' },
  { id: 'all', label: 'All time' },
];
let period = { kind: 'month' };

export function currentRange() {
  const today = todayISO();
  if (period.kind === 'custom') return { kind: 'custom', from: period.from, to: period.to, label: `${formatDate(period.from, { weekday: false, year: true })} to ${formatDate(period.to, { weekday: false, year: true })}` };
  return rangeFor(period.kind, today);
}

export function reportsView() {
  const st = store.state;
  const today = todayISO();
  const range = currentRange();
  const s = summarize(st, range.from, range.to);

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Time period' },
    PERIODS.map((p) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(p.id === period.kind),
      onclick: () => { period = { kind: p.id }; go('#/reports'); },
    }, p.label)));
  const fromIn = dateInput({ name: 'from', value: period.from || `${today.slice(0, 4)}-01-01`, max: today });
  const toIn = dateInput({ name: 'to', value: period.to || today, max: today });
  const customForm = h('form', { class: 'custom-range', novalidate: true },
    field({ label: 'From', input: fromIn }), field({ label: 'To', input: toIn }),
    button('Show', { type: 'submit' }));
  customForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = formErrors(customForm);
    if (!isISODate(fromIn.value)) errs.add(fromIn, 'Pick a start date.');
    if (!isISODate(toIn.value)) errs.add(toIn, 'Pick an end date.');
    else if (isISODate(fromIn.value) && toIn.value < fromIn.value) errs.add(toIn, 'The end date must be on or after the start date.');
    if (errs.any()) return errs.show();
    period = { kind: 'custom', from: fromIn.value, to: toIn.value };
    return go('#/reports');
  });
  const children = [chips, h('details', { class: 'card-details', open: period.kind === 'custom' }, h('summary', null, 'Pick your own dates'), customForm),
    h('h2', { class: 'period-title' }, range.label)];

  if (!s.days && !s.expenseCount && !s.openDays) {
    children.push(card(null, emptyState('Nothing in this period yet', 'Close a day or add an expense and the numbers show up here.')));
    children.push(yearCards(st, today), links());
    return screen({ title: 'Reports', children });
  }

  if (s.openDays) children.push(banner('info', `${plural(s.openDays, 'open day')} not counted yet`, 'A day counts once it is closed.'));
  if (s.moneyNoItems) children.push(banner('warn', `${plural(s.moneyNoItems, 'day')} with money but no items`, 'Sales tax and the cottage food limit count that money as taxable and as food, to stay on the safe side. Edit those days to add the items.'));

  const gapState = gapStatus(s.gap, s.expected, st.settings.gapAlertPct);
  children.push(tiles([
    { label: 'Money in', value: formatMoney(s.received), sub: `${plural(s.days, 'day')} closed` },
    { label: 'Profit', value: formatMoney(s.profit), sub: 'after fees, sales tax and running costs', tone: s.profit < 0 ? 'bad' : null },
    { label: 'Honor gap', value: gapText(s.gap, s.expected).replace(/ \(.*\)$/, ''), sub: s.expected ? `${formatPct(Math.abs(s.gap) / s.expected)} of expected sales` : null, tone: gapTone(s.gap, s.expected), icon: gapState === 'alert' ? '!' : null },
    { label: 'Items sold', value: String(s.itemsSold), sub: s.itemsOut ? `${formatPct(s.itemsSold / s.itemsOut, 0)} of what went out` : null },
  ]));
  if (gapState === 'alert') {
    children.push(banner('bad', 'The honor gap is above your alert level', `${gapText(s.gap, s.expected)}. Your alert level is ${st.settings.gapAlertPct}%.`, h('a', { class: 'btn btn-secondary btn-small', href: GUIDE.gap }, 'What to do')));
  }

  const methodRows = Object.values(s.byMethod).map((m) => [`${m.name}`, formatMoney(m.amount), { sub: true }]);
  children.push(card('Where the money went', ledger([
    ['Money in', formatMoney(s.received)],
    ...methodRows,
    ['Payment fees', `-${formatMoney(s.fees)}`],
    ['Sales tax to set aside', `-${formatMoney(s.salesTax)}`],
    ['Running costs', `-${formatMoney(s.operating)}`],
    ['Profit', formatMoney(s.profit), { strong: true }],
    s.startup ? ['Startup costs in this period', `-${formatMoney(s.startup)}`] : null,
    s.startup ? ['Profit after startup costs', formatMoney(s.profitAfterStartup), { strong: true }] : null,
  ]), h('p', { class: 'field-hint' }, 'Sales tax uses the method in Settings. Income tax is not taken out here. Ask a tax preparer how much of the profit to set aside for it.')));

  children.push(card('Expected and received', ledger([
    ['Expected from items sold', formatMoney(s.expected)],
    ['Money in', formatMoney(s.received)],
    ['Honor gap', gapText(s.gap, s.expected), { strong: true }],
  ]), h('p', { class: 'field-hint' }, 'Expected is each item sold times its price. A gap means items left without full payment, or a count was off.')));

  const ser = series(st.days, range.from, range.to);
  if (ser.rows.length > 1) {
    const unitWord = ser.unit === 'month' ? 'month' : 'week';
    children.push(card(null, columnChart({
      title: `Money in by ${unitWord}`,
      valueName: 'Money in',
      rows: ser.rows.map((r) => ({
        label: r.label,
        value: r.received,
        details: [['Expected', formatMoney(r.expected)], ['Gap', gapText(r.gap, r.expected).replace(/ \(.*\)$/, '')], ['Days open', String(r.days)]],
      })),
      tableHeaders: [ser.unit === 'month' ? 'Month' : 'Week of', 'Money in', 'Expected', 'Gap', 'Days'],
      tableRows: ser.rows.map((r) => [r.label, formatMoney(r.received), formatMoney(r.expected), gapText(r.gap, r.expected).replace(/ \(.*\)$/, ''), String(r.days)]),
    })));
  }

  const best = productStats(st, range.from, range.to);
  if (best.length) {
    children.push(card('Best sellers', table(
      ['Item', 'Sold', 'Sales', 'Sold of put out', 'Margin'],
      best.map((b) => [b.name, String(b.sold), formatMoney(b.sales), b.sellThrough === null ? '' : formatPct(b.sellThrough, 0), b.margin === null ? 'add cost' : formatPct(b.margin, 0)]),
      { numeric: [1, 2, 3, 4], caption: 'Best sellers' },
    ), h('p', { class: 'field-hint' }, 'Sold of put out near 100% means it sells out, so try making more. Low numbers mean you are making too many. Margin needs each item\'s cost, which you can add in Items for sale.')));
  }

  const cats = Object.entries(s.byCategory);
  if (cats.length) {
    children.push(card('Expenses by category', ledger([
      ...cats.sort((a, b) => (b[1].operating + b[1].startup) - (a[1].operating + a[1].startup)).map(([id, v]) => [CATEGORY_NAME[id] || id, formatMoney(v.operating + v.startup)]),
      ['Total', formatMoney(s.operating + s.startup), { strong: true }],
    ])));
  }

  children.push(yearCards(st, today), links());
  return screen({ title: 'Reports', children });
}

function yearCards(st, today) {
  const year = yearOf(today);
  const cap = capMeter(st, year);
  const pb = payback(st);
  const capTone = cap.pct >= 1 ? 'critical' : cap.pct >= 0.8 ? 'warning' : 'accent';
  const parts = [meter({
    label: `Cottage food sales in ${year}`,
    valueText: `${formatMoney(cap.foodSales)} of ${formatMoney(cap.cap)}`,
    fraction: cap.pct,
    tone: capTone,
    icon: capTone === 'accent' ? null : '!',
    note: capTone === 'critical' ? 'Over the yearly limit for cottage food. Stop food sales and contact MDARD.'
      : capTone === 'warning' ? 'Over 80% of the yearly cottage food limit. Plan ahead with MDARD.'
        : `Michigan caps cottage food at ${formatMoney(cap.cap)} in gross sales a year. Made items do not count.`,
  })];
  if (pb.startup) {
    parts.push(meter({
      label: 'Paying back the startup costs',
      valueText: pb.paidBack ? 'Paid back' : `${formatPct(pb.pct, 0)} of ${formatMoney(pb.startup)}`,
      fraction: pb.pct,
      tone: 'accent',
      note: pb.paidBack ? 'Profit so far has covered what the stand cost to build and set up.' : `Profit so far is ${formatMoney(Math.max(0, pb.profit))}. All time, not just this period.`,
    }));
  }
  return card('Limits and payback', ...parts);
}

function links() {
  return h('div', { class: 'btn-row' },
    linkButton('All days', '#/days'),
    linkButton('Sales tax', '#/tax'),
    linkButton('Spreadsheets', '#/export'));
}

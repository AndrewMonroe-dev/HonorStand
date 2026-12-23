// Today, Start the day, and Add more items.

import {
  h, screen, card, banner, button, linkButton, tiles, emptyState, go, countInput, formErrors, guard, tag, toast,
} from '../ui.js';
import * as store from '../store.js';
import { dayTotals, lineOut, recentGap, lastLeftovers } from '../calc.js';
import { formatMoney, formatPct, parseCount } from '../money.js';
import { formatDate, formatDateTime, todayISO } from '../dates.js';
import { gapText, gapTone, verdictBox, undoToast, backupDue, backupBanner, installCard, GUIDE, plural } from './common.js';

export function todayView() {
  const st = store.state;
  const today = todayISO();
  const open = store.openDay();
  const todays = store.dayOn(today);
  const top = [];

  const install = installCard();
  if (install) top.push(install);
  if (backupDue()) top.push(backupBanner());
  const rg = recentGap(st, today, 7);
  if (rg.status === 'alert') {
    top.push(banner('bad', `Short ${formatMoney(rg.gap)} over the last ${plural(rg.days, 'day')}`,
      `That is ${formatPct(rg.gap / rg.expected)} of what sold, above your ${st.settings.gapAlertPct}% alert level.`,
      h('a', { class: 'btn btn-secondary btn-small', href: GUIDE.gap }, 'What to do')));
  }

  let main;
  if (open) main = openDayCard(open, today);
  else if (todays) main = closedDayCard(todays);
  else if (!store.activeProducts().length) {
    main = card(null, emptyState('Add what you sell first', 'List each item with its price. Then you can start a day.',
      linkButton('Add an item', '#/product/new', { kind: 'primary' })));
  } else main = readyCard(today);

  return screen({
    title: st.settings.standName || 'Today',
    sub: formatDate(today, { year: true }),
    children: [...top, main, quickLinks()],
  });
}

function readyCard(today) {
  const last = [...store.state.days].reverse().find((d) => d.status === 'closed');
  let lastLine = null;
  if (last) {
    const t = dayTotals(last);
    lastLine = h('p', { class: 'muted' }, `Last day, ${formatDate(last.date)}: ${formatMoney(t.received)} came in, ${gapText(t.gap, t.expected).toLowerCase()}.`);
  }
  return card('Ready to open?',
    h('p', null, 'Count each item as you put it in the stand, then tap Start the day.'),
    linkButton('Start the day', '#/start', { kind: 'primary', block: true }),
    lastLine);
}

function openDayCard(day, today) {
  const t = dayTotals(day);
  const earlier = day.date !== today;
  return card(earlier ? `${formatDate(day.date)} is still open` : 'The stand is open',
    earlier
      ? banner('warn', 'Close this day before starting a new one', 'Count what is left and the money now. The counts belong to the day the items went out.')
      : h('p', { class: 'muted' }, `Opened ${formatDateTime(day.openedAt).replace(/^.* at /, 'at ')}.`),
    tiles([
      { label: 'Items out', value: String(t.itemsOut) },
      { label: 'Worth', value: formatMoney(day.lines.reduce((sum, l) => sum + lineOut(l) * l.priceCents, 0)) },
    ]),
    h('ul', { class: 'plain-list' }, day.lines.map((l) => h('li', { class: 'row' },
      h('span', null, l.name), h('span', { class: 'num' }, `${lineOut(l)} at ${formatMoney(l.priceCents)}`)))),
    h('div', { class: 'stack' },
      linkButton('Close the day and count up', '#/close', { kind: 'primary', block: true }),
      linkButton('Add more items', '#/restock', { block: true }),
      h('a', { class: 'small-link', href: `#/day/${day.date}` }, 'Fix a count or delete this day')));
}

function closedDayCard(day) {
  const t = dayTotals(day);
  return card('Today is closed',
    h('p', { class: 'muted' }, `Closed ${formatDateTime(day.closedAt).replace(/^.* at /, 'at ')}.`),
    tiles([
      { label: 'Money in', value: formatMoney(t.received) },
      { label: 'Items sold', value: String(t.itemsSold) },
      { label: 'Honor gap', value: gapText(t.gap, t.expected).replace(/ \(.*\)$/, ''), sub: t.expected ? `${formatPct(Math.abs(t.gap) / t.expected)} of ${formatMoney(t.expected)} expected` : null, tone: gapTone(t.gap, t.expected) },
    ]),
    verdictBox(t),
    h('div', { class: 'btn-row' },
      linkButton('See the day', `#/day/${day.date}`),
      button('Reopen today', {
        onClick: async () => {
          try {
            await store.reopenDay(day.date);
            undoToast('Today is open again.');
          } catch (err) {
            toast(err.message);
          }
        },
      })));
}

function quickLinks() {
  return h('nav', { class: 'quick', 'aria-label': 'Shortcuts' },
    h('a', { href: '#/expense/new' }, 'Add an expense'),
    h('a', { href: '#/days' }, 'All days'),
    h('a', { href: '#/day/new' }, 'Log a past day'));
}

// ---------- Start the day ----------

function productHead(p, extra) {
  return h('div', { class: 'count-head' },
    h('span', { class: 'count-name' }, p.name),
    h('span', { class: 'count-meta' }, formatMoney(p.priceCents), ' ', tag(p.kind === 'food' ? 'Food' : 'Made', p.kind), extra ? ` ${extra}` : null));
}

export function startView() {
  const today = todayISO();
  const open = store.openDay();
  if (open) return redirectCard('A day is already open', `${formatDate(open.date)} is open. Close it first.`, '#/today');
  if (store.dayOn(today)) return redirectCard('Today already has a record', 'Reopen it from the Today screen to keep selling.', '#/today');
  const products = store.activeProducts();
  if (!products.length) return redirectCard('Add what you sell first', 'There are no items on sale yet.', '#/product/new');
  const prev = lastLeftovers(store.state.days, today);
  const total = h('p', { class: 'sum-line', 'aria-live': 'polite' });
  const rows = products.map((p) => {
    const keptVal = prev.left.get(p.id) || 0;
    const kept = countInput({ name: `kept-${p.id}`, value: keptVal ? String(keptVal) : '', label: `${p.name}, kept from last time` });
    const fresh = countInput({ name: `fresh-${p.id}`, label: `${p.name}, new today` });
    return {
      p,
      kept,
      fresh,
      el: h('div', { class: 'count-row' },
        productHead(p, keptVal ? `(${keptVal} left last time)` : null),
        h('div', { class: 'count-cells' },
          h('div', { class: 'count-cell' }, h('label', { for: kept.id }, 'Kept from last time'), kept),
          h('div', { class: 'count-cell' }, h('label', { for: fresh.id }, 'New today'), fresh))),
    };
  });
  const recount = () => {
    let items = 0;
    let worth = 0;
    for (const r of rows) {
      const n = (parseCount(r.kept.value).n || 0) + (parseCount(r.fresh.value).n || 0);
      items += n;
      worth += n * r.p.priceCents;
    }
    total.textContent = `Putting out ${plural(items, 'item')} worth ${formatMoney(worth)}`;
  };
  const form = h('form', { class: 'stack', novalidate: true, oninput: recount },
    prev.date ? h('p', { class: 'field-hint' }, `Kept from last time is filled in from what was left on ${formatDate(prev.date)}. Change it to 0 for anything you threw out or kept for yourself.`) : null,
    ...rows.map((r) => r.el),
    total,
    button('Start the day', { kind: 'primary', type: 'submit', block: true }),
    linkButton('Cancel', '#/today', { block: true }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = formErrors(form);
    const out = [];
    for (const r of rows) {
      const k = parseCount(r.kept.value);
      const f = parseCount(r.fresh.value);
      if (!k.ok) errs.add(r.kept, k.error);
      if (!f.ok) errs.add(r.fresh, f.error);
      if (k.ok && f.ok) out.push({ productId: r.p.id, kept: k.n, fresh: f.n });
    }
    if (errs.any()) return errs.show();
    return guard(form, async () => {
      await store.startDay(today, out);
      go('#/today');
      undoToast('The day is started. Good luck!');
    });
  });
  recount();
  return screen({
    title: 'Start the day',
    sub: `Count what you put in the stand for ${formatDate(today)}. Leave a box empty for zero.`,
    back: '#/today',
    children: [form],
  });
}

// ---------- Add more items during the day ----------

export function restockView() {
  const open = store.openDay();
  if (!open) return redirectCard('No day is open', 'Start the day first.', '#/today');
  const products = store.state.products.filter((p) => p.active || open.lines.some((l) => l.productId === p.id));
  const total = h('p', { class: 'sum-line', 'aria-live': 'polite' });
  const rows = products.map((p) => {
    const line = open.lines.find((l) => l.productId === p.id);
    const input = countInput({ name: `add-${p.id}`, label: `${p.name}, adding now` });
    return {
      p,
      input,
      el: h('div', { class: 'count-row' },
        productHead(p, line ? `(${lineOut(line)} out so far)` : '(none out yet)'),
        h('div', { class: 'count-cells' }, h('div', { class: 'count-cell' }, h('label', { for: input.id }, 'Adding now'), input))),
    };
  });
  const recount = () => {
    const n = rows.reduce((sum, r) => sum + (parseCount(r.input.value).n || 0), 0);
    total.textContent = `Adding ${plural(n, 'item')}`;
  };
  const form = h('form', { class: 'stack', novalidate: true, oninput: recount },
    ...rows.map((r) => r.el), total,
    button('Save', { kind: 'primary', type: 'submit', block: true }),
    linkButton('Cancel', '#/today', { block: true }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = formErrors(form);
    const adds = [];
    for (const r of rows) {
      const c = parseCount(r.input.value);
      if (!c.ok) errs.add(r.input, c.error);
      else adds.push({ productId: r.p.id, n: c.n });
    }
    if (errs.any()) return errs.show();
    return guard(form, async () => {
      await store.restock(open.date, adds);
      go('#/today');
      undoToast('Added to the stand.');
    });
  });
  recount();
  return screen({ title: 'Add more items', sub: 'Enter how many of each item you just put in the stand.', back: '#/today', children: [form] });
}

export function redirectCard(title, body, href) {
  return screen({ title, children: [card(null, h('p', null, body), linkButton('Go back', href, { kind: 'primary' }))] });
}

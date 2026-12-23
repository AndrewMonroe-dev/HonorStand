// All days, one day's record, and editing or logging a day.

import {
  h, screen, card, banner, button, linkButton, tiles, table, ledger, tag, emptyState, go, toast, confirmBox,
  countInput, moneyInput, dateInput, field, formErrors, guard, select,
} from '../ui.js';
import * as store from '../store.js';
import { dayTotals, lineOut, lineSold } from '../calc.js';
import { formatMoney, parseCount, parseMoney, centsToInput } from '../money.js';
import { formatDate, formatMonth, monthKey, todayISO, addDays, isISODate, formatDateTime } from '../dates.js';
import { LIMITS } from '../model.js';
import { gapText, gapTone, verdictBox, undoToast } from './common.js';
import { redirectCard } from './today.js';

export function daysView() {
  const days = [...store.state.days].reverse();
  const groups = new Map();
  for (const d of days) {
    const k = monthKey(d.date);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(d);
  }
  const children = [linkButton('Log a past day', '#/day/new', { block: true })];
  if (!days.length) children.push(card(null, emptyState('No days yet', 'Days show up here once you start and close them.')));
  for (const [k, list] of groups) {
    children.push(h('h2', { class: 'group-title' }, formatMonth(k)));
    children.push(h('ul', { class: 'list' }, list.map((d) => {
      const t = dayTotals(d);
      const closed = d.status === 'closed';
      return h('li', null, h('a', { class: 'list-item', href: `#/day/${d.date}` },
        h('span', { class: 'list-main' }, formatDate(d.date), closed ? null : [' ', tag('Open', 'warn')]),
        h('span', { class: 'list-sub' }, closed ? `${t.itemsSold} sold, ${gapText(t.gap, t.expected).toLowerCase()}` : `${t.itemsOut} items out, not counted yet`),
        h('span', { class: 'list-end' }, closed ? formatMoney(t.received) : '')));
    })));
  }
  return screen({ title: 'All days', sub: 'Tap a day to see or fix its numbers.', back: '#/reports', children });
}

export function dayView(date) {
  const day = store.dayOn(date);
  if (!day) return redirectCard('Day not found', 'That day has no record. It may have been deleted.', '#/days');
  const t = dayTotals(day);
  const closed = day.status === 'closed';
  const children = [];
  if (closed) {
    children.push(tiles([
      { label: 'Money in', value: formatMoney(t.received) },
      { label: 'Expected', value: formatMoney(t.expected) },
      { label: 'Honor gap', value: gapText(t.gap, t.expected).replace(/ \(.*\)$/, ''), tone: gapTone(t.gap, t.expected) },
      { label: 'Items sold', value: String(t.itemsSold) },
    ]), verdictBox(t));
  } else {
    children.push(banner('info', 'This day is still open', 'Its sales are counted when you close it.', linkButton('Close the day', '#/close', { kind: 'primary', small: true })));
  }
  children.push(card('Items', table(
    ['Item', 'Out', 'Left', 'Removed', 'Sold', 'Sales'],
    day.lines.map((l) => {
      const sold = lineSold(l);
      return [l.name, String(lineOut(l)), l.left === null ? 'not counted' : String(l.left), String(l.pulled), sold === null ? '' : String(sold), sold === null ? '' : formatMoney(sold * l.priceCents)];
    }),
    { numeric: [1, 2, 3, 4, 5], caption: 'Items for this day' },
  )));
  children.push(card('Money', day.money.length
    ? ledger([
      ...day.money.map((m) => [`${m.name}${m.count ? `, ${m.count} ${m.count === 1 ? 'payment' : 'payments'}` : ''}`, formatMoney(m.amountCents)]),
      ['Payment fees', `-${formatMoney(t.fees)}`],
      ['After fees', formatMoney(t.received - t.fees), { strong: true }],
    ])
    : h('p', { class: 'muted' }, 'No money logged for this day.')));
  if (day.note) children.push(card('Note', h('p', null, day.note)));
  children.push(h('p', { class: 'muted small' },
    `Opened ${day.openedAt ? formatDateTime(day.openedAt) : 'at an unknown time'}${day.closedAt ? `. Closed ${formatDateTime(day.closedAt)}` : ''}.`));
  const actions = [linkButton('Edit this day', `#/day/${date}/edit`, { kind: 'primary' })];
  if (closed && !store.openDay()) {
    actions.push(button('Reopen', {
      onClick: async () => {
        try {
          await store.reopenDay(date);
          go('#/today');
          undoToast(`${formatDate(date)} is open again.`);
        } catch (err) {
          toast(err.message);
        }
      },
    }));
  }
  actions.push(button('Delete this day', {
    kind: 'danger',
    onClick: async () => {
      const ok = await confirmBox({
        title: `Delete ${formatDate(date)}?`,
        body: 'Its items and money come off every report. You can undo this right after.',
        okLabel: 'Delete the day',
        danger: true,
      });
      if (!ok) return;
      await store.deleteDay(date);
      go('#/days');
      undoToast(`Deleted ${formatDate(date)}.`);
    },
  }));
  children.push(h('div', { class: 'btn-row' }, ...actions));
  return screen({ title: formatDate(date, { year: true }), sub: closed ? 'Closed' : 'Open', back: '#/days', children });
}

// Edit any day, or log a day that was never entered. date === null means a new past day.
export function dayEditView(date) {
  const isNew = date === null;
  const existing = isNew ? null : store.dayOn(date);
  if (!isNew && !existing) return redirectCard('Day not found', 'That day has no record.', '#/days');
  const today = todayISO();
  const base = existing || { date: '', status: 'closed', openedAt: null, closedAt: null, note: '', lines: [], money: [] };
  const lines = structuredClone(base.lines);
  if (isNew) {
    for (const p of store.activeProducts()) {
      lines.push({ productId: p.id, name: p.name, kind: p.kind, taxable: p.taxable, priceCents: p.priceCents, prevLeft: null, kept: 0, fresh: 0, added: 0, left: 0, pulled: 0 });
    }
  }
  const lineRows = [];
  const linesBox = h('div', { class: 'stack' });
  const open = base.status === 'open';

  const addLineRow = (l) => {
    const price = moneyInput({ name: `price-${l.productId}`, value: centsToInput(l.priceCents) });
    const inputs = {
      kept: countInput({ name: `kept-${l.productId}`, value: l.kept ? String(l.kept) : '', label: `${l.name}, kept from last time` }),
      fresh: countInput({ name: `fresh-${l.productId}`, value: l.fresh ? String(l.fresh) : '', label: `${l.name}, new` }),
      added: countInput({ name: `added-${l.productId}`, value: l.added ? String(l.added) : '', label: `${l.name}, added later` }),
      left: countInput({ name: `left-${l.productId}`, value: l.left === null ? '' : String(l.left), label: `${l.name}, left at close`, placeholder: open ? '' : '0' }),
      pulled: countInput({ name: `pulled-${l.productId}`, value: l.pulled ? String(l.pulled) : '', label: `${l.name}, removed unsold` }),
    };
    const cell = (label, input) => h('div', { class: 'count-cell' }, h('label', { for: input.id }, label), input);
    const el = h('div', { class: 'count-row' },
      h('div', { class: 'count-head' }, h('span', { class: 'count-name' }, l.name)),
      h('div', { class: 'count-grid' },
        h('div', { class: 'count-cell count-cell-wide' }, h('label', { for: price.querySelector('input').id }, 'Price'), price),
        cell('Kept', inputs.kept), cell('New', inputs.fresh), cell('Added later', inputs.added),
        cell(open ? 'Left (blank if not counted)' : 'Left', inputs.left), cell('Removed', inputs.pulled)));
    lineRows.push({ l, price: price.querySelector('input'), inputs });
    linesBox.append(el);
  };
  for (const l of lines) addLineRow(l);

  const missing = () => store.state.products.filter((p) => !lineRows.some((r) => r.l.productId === p.id));
  const addSelectBox = h('div', { class: 'add-line' });
  const renderAddSelect = () => {
    addSelectBox.replaceChildren();
    const options = missing();
    if (!options.length) return;
    const sel = select({ name: 'add-product', options: options.map((p) => ({ value: p.id, label: p.name })), value: options[0].id });
    addSelectBox.append(field({ label: 'Add an item to this day', input: sel }), button('Add item', {
      onClick: () => {
        const p = store.productById(sel.value);
        if (!p) return;
        addLineRow({ productId: p.id, name: p.name, kind: p.kind, taxable: p.taxable, priceCents: p.priceCents, prevLeft: null, kept: 0, fresh: 0, added: 0, left: open ? null : 0, pulled: 0 });
        renderAddSelect();
      },
    }));
  };
  renderAddSelect();

  const methods = store.state.methods.filter((m) => m.active || base.money.some((x) => x.methodId === m.id));
  const moneyRows = methods.map((m) => {
    const e = base.money.find((x) => x.methodId === m.id);
    const amountBox = moneyInput({ name: `amount-${m.id}`, value: e ? centsToInput(e.amountCents) : '' });
    const count = m.kind === 'cash' ? null : countInput({ name: `count-${m.id}`, value: e && e.count ? String(e.count) : '', label: `${m.name}, payments` });
    const feeBox = moneyInput({ name: `fee-${m.id}`, value: e && !e.feeAuto ? centsToInput(e.feeCents) : '', placeholder: 'estimate' });
    const cells = [h('div', { class: 'count-cell count-cell-wide' }, h('label', { for: amountBox.querySelector('input').id }, 'Amount'), amountBox)];
    if (count) cells.push(h('div', { class: 'count-cell' }, h('label', { for: count.id }, 'Payments'), count));
    if (m.bps || m.fixedCents) cells.push(h('div', { class: 'count-cell count-cell-wide' }, h('label', { for: feeBox.querySelector('input').id }, 'Exact fee'), feeBox));
    return {
      m, before: e || null, amount: amountBox.querySelector('input'), count, fee: feeBox.querySelector('input'),
      el: h('div', { class: 'money-row' }, h('p', { class: 'count-name' }, m.name), h('div', { class: 'count-cells' }, ...cells)),
    };
  });

  const dateEl = isNew ? dateInput({ name: 'date', value: addDays(today, -1), max: today }) : null;
  const note = h('textarea', { id: 'day-note', class: 'input', rows: 3, maxlength: LIMITS.note });
  note.value = base.note || '';

  const form = h('form', { class: 'stack', novalidate: true },
    dateEl ? field({ label: 'Date', input: dateEl }) : null,
    h('h2', { class: 'group-title' }, 'Items'),
    h('p', { class: 'field-hint' }, 'Kept is what was still in the stand from the day before. New is what you added that morning. Added later is restocking during the day. Leave a box empty for zero.'),
    linesBox,
    addSelectBox,
    h('h2', { class: 'group-title' }, 'Money'),
    h('p', { class: 'field-hint' }, 'Leave Exact fee empty and the app estimates it from the payment method\'s fees.'),
    ...moneyRows.map((r) => r.el),
    field({ label: 'Note (optional)', input: note }),
    button(isNew ? 'Save this day' : 'Save changes', { kind: 'primary', type: 'submit', block: true }),
    linkButton('Cancel', isNew ? '#/days' : `#/day/${date}`, { block: true }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = formErrors(form);
    const theDate = isNew ? dateEl.value : date;
    if (isNew) {
      if (!isISODate(theDate)) errs.add(dateEl, 'Pick the date of the day.');
      else if (theDate > today) errs.add(dateEl, 'Pick today or an earlier date.');
      else if (store.dayOn(theDate)) errs.add(dateEl, `${formatDate(theDate)} already has a record. Open it from All days to change it.`);
    }
    const outLines = [];
    for (const r of lineRows) {
      const price = parseMoney(r.price.value);
      if (!price.ok) errs.add(r.price, price.error);
      const n = {};
      for (const k of ['kept', 'fresh', 'added', 'pulled']) {
        const c = parseCount(r.inputs[k].value);
        if (!c.ok) errs.add(r.inputs[k], c.error);
        n[k] = c.ok ? c.n : 0;
      }
      const leftRaw = r.inputs.left.value.trim();
      let left = null;
      if (leftRaw === '') {
        if (!open) left = 0;
      } else {
        const c = parseCount(leftRaw);
        if (!c.ok) errs.add(r.inputs.left, c.error);
        else left = c.n;
      }
      const out = n.kept + n.fresh + n.added;
      if (left !== null && left + n.pulled > out) errs.add(r.inputs.left, `Only ${out} were put out. Left plus removed can't be more than that.`);
      if (out === 0 && (left || n.pulled)) errs.add(r.inputs.left, 'Nothing was put out, so nothing can be left or removed.');
      outLines.push({ ...r.l, priceCents: price.ok ? price.cents : r.l.priceCents, kept: n.kept, fresh: n.fresh, added: n.added, left, pulled: n.pulled });
    }
    const entries = [];
    for (const r of moneyRows) {
      const a = parseMoney(r.amount.value || '0');
      if (!a.ok) errs.add(r.amount, a.error);
      let count = 0;
      if (r.count) {
        const c = parseCount(r.count.value);
        if (!c.ok) errs.add(r.count, c.error);
        else count = c.n;
        if (a.ok && c.ok && a.cents > 0 && count === 0) errs.add(r.count, 'How many payments made up this amount?');
      }
      let feeCents = null;
      let feeAuto = false;
      if (r.fee.value.trim()) {
        const f = parseMoney(r.fee.value);
        if (!f.ok) errs.add(r.fee, f.error);
        else if (a.ok && f.cents > a.cents) errs.add(r.fee, 'The fee can\'t be more than the amount.');
        else feeCents = f.cents;
      } else if (r.before && r.before.feeAuto && a.ok && r.before.amountCents === a.cents && r.before.count === count) {
        // Amount unchanged: keep the fee estimated back then, even if the method's fees changed since.
        feeCents = r.before.feeCents;
        feeAuto = true;
      }
      if (a.ok) entries.push({ methodId: r.m.id, amountCents: a.cents, count, feeCents, feeAuto });
    }
    if (errs.any()) return errs.show();
    const day = {
      date: theDate,
      status: base.status,
      openedAt: base.openedAt || null,
      closedAt: base.status === 'closed' ? (base.closedAt || new Date().toISOString()) : null,
      note: note.value.trim(),
      lines: outLines.filter((l) => lineOut(l) > 0),
      money: store.buildMoney(entries),
    };
    return guard(form, async () => {
      await store.saveDay(day, { isNew });
      go(`#/day/${theDate}`);
      undoToast(isNew ? `Saved ${formatDate(theDate)}.` : 'Changes saved.');
    });
  });

  return screen({
    title: isNew ? 'Log a past day' : `Edit ${formatDate(date)}`,
    sub: isNew ? 'For a day you sold but did not enter. Fill in what you remember.' : 'Fix any count, price or amount. Everything updates when you save.',
    back: isNew ? '#/days' : `#/day/${date}`,
    children: [form],
  });
}

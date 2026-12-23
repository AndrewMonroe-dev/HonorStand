// Close the day in three steps: count what's left, count the money, check the numbers.
// What she types is kept in a draft, so going back a step or leaving the screen loses nothing.

import {
  h, screen, card, button, tiles, ledger, countInput, moneyInput, formErrors, guard, clear, go, field, tag,
} from '../ui.js';
import * as store from '../store.js';
import { dayTotals, lineOut } from '../calc.js';
import { formatMoney, parseCount, parseMoney, centsToInput, estimateFee, bpsToPercentText } from '../money.js';
import { formatDate } from '../dates.js';
import { LIMITS } from '../model.js';
import { verdictBox, gapText, gapTone, undoToast, plural } from './common.js';
import { redirectCard } from './today.js';

const drafts = new Map();

function draftFor(day) {
  let d = drafts.get(day.date);
  if (d) return d;
  d = { step: 1, counts: {}, money: {}, note: day.note || '' };
  for (const l of day.lines) d.counts[l.productId] = { left: l.left === null ? '' : String(l.left), pulled: l.pulled ? String(l.pulled) : '' };
  for (const m of day.money) {
    d.money[m.methodId] = { amount: centsToInput(m.amountCents), count: m.count ? String(m.count) : '', fee: m.feeAuto ? '' : centsToInput(m.feeCents), feeEdited: !m.feeAuto };
  }
  drafts.set(day.date, d);
  return d;
}

export function clearCloseDraft(date) {
  drafts.delete(date);
}

function methodsFor(d) {
  return store.state.methods.filter((m) => m.active || d.money[m.id]);
}

// Turn the draft into numbers. Returns null for anything that doesn't parse.
function parsedCounts(day, d) {
  const out = {};
  for (const l of day.lines) {
    const c = d.counts[l.productId] || { left: '', pulled: '' };
    const left = parseCount(c.left, { emptyAsZero: false });
    const pulled = parseCount(c.pulled);
    out[l.productId] = { left: left.ok ? left.n : null, pulled: pulled.ok ? pulled.n : 0 };
  }
  return out;
}

function parsedMoney(d) {
  return methodsFor(d).map((m) => {
    const e = d.money[m.id] || {};
    const amount = parseMoney(e.amount || '0');
    const count = parseCount(e.count);
    const fee = e.feeEdited ? parseMoney(e.fee || '0') : null;
    return {
      methodId: m.id,
      amountCents: amount.ok ? amount.cents : 0,
      count: m.kind === 'cash' ? 0 : (count.ok ? count.n : 0),
      feeCents: fee && fee.ok ? fee.cents : null,
    };
  });
}

export function closeView() {
  const day = store.openDay();
  if (!day) return redirectCard('No day is open', 'There is nothing to close right now.', '#/today');
  const d = draftFor(day);
  const root = h('div');
  const show = (step) => {
    d.step = step;
    clear(root);
    root.append(step === 1 ? stepCounts() : step === 2 ? stepMoney() : stepReview());
    window.scrollTo(0, 0);
    const h1 = root.querySelector('h1');
    if (h1) h1.focus();
  };

  const frame = (step, sub, children) => screen({
    title: `Close ${formatDate(day.date)}`,
    sub,
    back: '#/today',
    children: [h('ol', { class: 'steps', 'aria-label': 'Steps' },
      ['Count what is left', 'Count the money', 'Check and close'].map((label, i) => h('li', { class: i + 1 === step ? 'is-current' : i + 1 < step ? 'is-done' : null, 'aria-current': i + 1 === step ? 'step' : null }, label))),
    ...children],
  });

  // ----- Step 1 -----
  function stepCounts() {
    const rows = day.lines.map((l) => {
      const c = d.counts[l.productId] || (d.counts[l.productId] = { left: '', pulled: '' });
      const left = countInput({ name: `left-${l.productId}`, value: c.left, label: `${l.name}, left in the stand` });
      const pulled = countInput({ name: `pulled-${l.productId}`, value: c.pulled, label: `${l.name}, removed without selling` });
      left.addEventListener('input', () => { c.left = left.value; });
      pulled.addEventListener('input', () => { c.pulled = pulled.value; });
      return { l, left, pulled };
    });
    const anyPulled = rows.some((r) => r.pulled.value.trim() && r.pulled.value.trim() !== '0');
    const form = h('form', { class: 'stack', novalidate: true },
      ...rows.map((r) => h('div', { class: 'count-row' },
        h('div', { class: 'count-head' }, h('span', { class: 'count-name' }, r.l.name), h('span', { class: 'count-meta' }, `${lineOut(r.l)} put out`)),
        h('div', { class: 'count-cells' }, h('div', { class: 'count-cell' }, h('label', { for: r.left.id }, 'Left in the stand'), r.left)))),
      h('details', { class: 'card-details', open: anyPulled },
        h('summary', null, 'Anything removed that did not sell?'),
        h('p', { class: 'field-hint' }, 'Items taken out during the day without being sold: dropped, damaged, given away or eaten. These do not count as sold, so they do not count against the money.'),
        ...rows.map((r) => h('div', { class: 'count-row count-row-tight' },
          h('div', { class: 'count-head' }, h('span', { class: 'count-name' }, r.l.name)),
          h('div', { class: 'count-cells' }, h('div', { class: 'count-cell' }, h('label', { for: r.pulled.id }, 'Removed'), r.pulled))))),
      button('Next: count the money', { kind: 'primary', type: 'submit', block: true }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const errs = formErrors(form);
      for (const r of rows) {
        const left = parseCount(r.left.value, { emptyAsZero: false });
        const pulled = parseCount(r.pulled.value);
        if (!left.ok) errs.add(r.left, r.left.value.trim() ? left.error : 'Count what is left. Enter 0 if it sold out.');
        if (!pulled.ok) errs.add(r.pulled, pulled.error);
        if (left.ok && pulled.ok && left.n + pulled.n > lineOut(r.l)) {
          errs.add(r.left, `You put out ${lineOut(r.l)}. Left plus removed (${left.n + pulled.n}) can't be more than that.`);
        }
      }
      if (errs.any()) {
        if (rows.some((r) => r.pulled.getAttribute('aria-invalid'))) form.querySelector('details').open = true;
        return errs.show();
      }
      return show(2);
    });
    return frame(1, 'Count what is still in the stand for each item.', [form]);
  }

  // ----- Step 2 -----
  function stepMoney() {
    const methods = methodsFor(d);
    const rows = methods.map((m) => {
      const e = d.money[m.id] || (d.money[m.id] = { amount: '', count: '', fee: '', feeEdited: false });
      const amountBox = moneyInput({ name: `amount-${m.id}` , value: e.amount });
      const amount = amountBox.querySelector('input');
      const count = m.kind === 'cash' ? null : countInput({ name: `count-${m.id}`, value: e.count, label: `${m.name}, number of payments` });
      const feeBox = moneyInput({ name: `fee-${m.id}`, value: e.fee });
      const fee = feeBox.querySelector('input');
      const charges = m.bps > 0 || m.fixedCents > 0;
      const feeText = h('span', { class: 'fee-text' });
      const feeField = h('div', { class: 'field fee-field', hidden: !e.feeEdited }, h('label', { class: 'field-label', for: fee.id }, `${m.name} fee, exact amount`), feeBox);
      const feeToggle = h('button', { type: 'button', class: 'btn-link', hidden: !charges || e.feeEdited }, 'Enter the exact fee');
      const update = () => {
        const a = parseMoney(amount.value || '0');
        const c = parseCount(count ? count.value : '0');
        const est = a.ok && c.ok ? estimateFee(a.cents, m.bps, m.fixedCents, m.kind === 'cash' ? 0 : c.n) : null;
        feeText.textContent = !charges ? '' : e.feeEdited ? 'Using the exact fee below.' : est === null ? '' : `Fee about ${formatMoney(est)} (${bpsToPercentText(m.bps)} plus ${formatMoney(m.fixedCents)} a payment).`;
      };
      amount.addEventListener('input', () => { e.amount = amount.value; update(); });
      if (count) count.addEventListener('input', () => { e.count = count.value; update(); });
      fee.addEventListener('input', () => { e.fee = fee.value; });
      feeToggle.addEventListener('click', () => {
        e.feeEdited = true;
        const a = parseMoney(amount.value || '0');
        const c = parseCount(count ? count.value : '0');
        if (!fee.value && a.ok && c.ok) fee.value = centsToInput(estimateFee(a.cents, m.bps, m.fixedCents, c.n));
        e.fee = fee.value;
        feeField.hidden = false;
        feeToggle.hidden = true;
        update();
        fee.focus();
      });
      update();
      const hint = m.kind === 'cash' ? 'Count the cash from the drop box.' : `In ${m.name}, add up the payments for ${formatDate(day.date)}.`;
      return {
        m, amount, count, fee, e,
        el: h('div', { class: 'money-row' },
          h('p', { class: 'count-name' }, m.name, m.active ? null : [' ', tag('Not in use', 'plain')]),
          h('p', { class: 'field-hint' }, hint),
          h('div', { class: 'count-cells' },
            h('div', { class: 'count-cell count-cell-wide' }, h('label', { for: amount.id }, 'Amount'), amountBox),
            count ? h('div', { class: 'count-cell' }, h('label', { for: count.id }, 'Payments'), count) : null),
          h('p', { class: 'fee-line' }, feeText, ' ', feeToggle),
          feeField),
      };
    });
    const form = h('form', { class: 'stack', novalidate: true },
      ...rows.map((r) => r.el),
      button('Next: check the numbers', { kind: 'primary', type: 'submit', block: true }),
      button('Back', { block: true, onClick: () => show(1) }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const errs = formErrors(form);
      for (const r of rows) {
        const a = parseMoney(r.amount.value || '0');
        if (!a.ok) errs.add(r.amount, a.error);
        let n = 0;
        if (r.count) {
          const c = parseCount(r.count.value);
          if (!c.ok) errs.add(r.count, c.error);
          else n = c.n;
          if (a.ok && c.ok && a.cents > 0 && n === 0) errs.add(r.count, 'How many payments made up this amount? Count them in the app.');
          if (a.ok && c.ok && a.cents === 0 && n > 0) errs.add(r.amount, 'Enter the total of these payments.');
        }
        if (r.e.feeEdited) {
          const f = parseMoney(r.fee.value || '0');
          if (!f.ok) errs.add(r.fee, f.error);
          else if (a.ok && f.cents > a.cents) errs.add(r.fee, 'The fee can\'t be more than the amount.');
        }
      }
      if (errs.any()) return errs.show();
      return show(3);
    });
    return frame(2, 'Add up what came in for each way people pay. Leave a box empty for zero.', [form]);
  }

  // ----- Step 3 -----
  function stepReview() {
    let preview;
    try {
      preview = store.previewClose(day.date, parsedCounts(day, d), parsedMoney(d), d.note);
    } catch (err) {
      return frame(3, '', [card(null, h('p', null, err.message), button('Back', { onClick: () => show(1) }))]);
    }
    const t = dayTotals(preview);
    const note = h('textarea', { id: 'close-note', class: 'input', rows: 3, maxlength: LIMITS.note, placeholder: 'Weather, a busy hour, a problem with the stand.' });
    note.value = d.note;
    note.addEventListener('input', () => { d.note = note.value; });
    const form = h('form', { class: 'stack', novalidate: true },
      tiles([
        { label: 'Items sold', value: String(t.itemsSold), sub: `of ${t.itemsOut} put out` },
        { label: 'Expected', value: formatMoney(t.expected), sub: 'items sold times prices' },
        { label: 'Money in', value: formatMoney(t.received), sub: plural(t.payments, 'app payment') },
        { label: 'Honor gap', value: gapText(t.gap, t.expected).replace(/ \(.*\)$/, ''), tone: gapTone(t.gap, t.expected) },
      ]),
      verdictBox(t),
      card('Money in',
        ledger([
          ...preview.money.map((m) => [m.name, formatMoney(m.amountCents)]),
          preview.money.length ? null : ['No money logged', formatMoney(0)],
          ['Payment fees', `-${formatMoney(t.fees)}`],
          ['After fees', formatMoney(t.received - t.fees), { strong: true }],
        ])),
      field({ label: 'Note (optional)', hint: 'Anything you want to remember about this day.', input: note }),
      button(`Close ${formatDate(day.date)}`, { kind: 'primary', type: 'submit', block: true }),
      button('Back', { block: true, onClick: () => show(2) }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      guard(form, async () => {
        await store.closeDay(day.date, parsedCounts(day, d), parsedMoney(d), d.note.trim());
        drafts.delete(day.date);
        go('#/today');
        undoToast(`Closed ${formatDate(day.date)}.`);
      });
    });
    return frame(3, 'Check the numbers, then close the day.', [form]);
  }

  show(d.step);
  return root;
}

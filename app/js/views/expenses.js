// Expenses: the list, and adding or changing one (with an optional receipt photo).

import {
  h, screen, card, button, linkButton, tag, emptyState, go, confirmBox, field, moneyInput, textInput, dateInput,
  select, checkbox, formErrors, guard, compressImage, ledger,
} from '../ui.js';
import * as store from '../store.js';
import { formatMoney, parseMoney, centsToInput } from '../money.js';
import { formatDate, formatMonth, monthKey, todayISO, isISODate, rangeFor } from '../dates.js';
import { CATEGORIES, CATEGORY_NAME, LIMITS } from '../model.js';
import { undoToast } from './common.js';

const FILTERS = [
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'This year' },
  { id: 'all', label: 'All' },
  { id: 'startup', label: 'Startup costs' },
];
let currentFilter = 'year';

export function expensesView() {
  const today = todayISO();
  const all = store.state.expenses;
  const list = all.filter((x) => {
    if (currentFilter === 'startup') return x.startup;
    if (currentFilter === 'all') return true;
    const r = rangeFor(currentFilter, today);
    return x.date >= r.from && x.date <= r.to;
  });
  const running = list.filter((x) => !x.startup).reduce((s, x) => s + x.amountCents, 0);
  const startup = list.filter((x) => x.startup).reduce((s, x) => s + x.amountCents, 0);
  const root = h('div');
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Show expenses for' }, FILTERS.map((f) => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': String(f.id === currentFilter),
    onclick: () => { currentFilter = f.id; go('#/expenses'); },
  }, f.label)));
  const groups = new Map();
  for (const x of list) {
    const k = monthKey(x.date);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(x);
  }
  const children = [
    linkButton('Add an expense', '#/expense/new', { kind: 'primary', block: true }),
    chips,
  ];
  if (list.length) {
    children.push(card(null, ledger([
      ['Running costs', formatMoney(running)],
      ['Startup costs', formatMoney(startup)],
      ['Total', formatMoney(running + startup), { strong: true }],
    ])));
  }
  if (!all.length) {
    children.push(card(null, emptyState('No expenses yet', 'Add what you spend on ingredients, packaging, the stand and fees. Snap a photo of each receipt.')));
  } else if (!list.length) {
    children.push(card(null, emptyState('Nothing here', 'No expenses match this filter.')));
  }
  for (const [k, items] of groups) {
    children.push(h('h2', { class: 'group-title' }, formatMonth(k)));
    children.push(h('ul', { class: 'list' }, items.map((x) => h('li', null, h('a', { class: 'list-item', href: `#/expense/${x.id}` },
      h('span', { class: 'list-main' }, x.what, x.startup ? [' ', tag('Startup', 'info')] : null, x.receiptId ? [' ', tag('Receipt', 'plain')] : null),
      h('span', { class: 'list-sub' }, `${formatDate(x.date)}, ${CATEGORY_NAME[x.category]}${x.vendor ? `, ${x.vendor}` : ''}`),
      h('span', { class: 'list-end' }, formatMoney(x.amountCents)))))));
  }
  root.append(screen({ title: 'Expenses', sub: 'Everything you spend on the stand. Payment app fees are counted for you, so leave those out.', children }));
  return root;
}

export function expenseView(id) {
  const isNew = id === null;
  const existing = isNew ? null : store.state.expenses.find((x) => x.id === id);
  if (!isNew && !existing) {
    return screen({ title: 'Expense not found', back: '#/expenses', children: [card(null, h('p', null, 'It may have been deleted.'))] });
  }
  const x = existing || { date: todayISO(), amountCents: null, category: 'materials', what: '', vendor: '', startup: false, receiptId: null };
  let receiptId = x.receiptId;
  let previewUrl = null;

  const amountBox = moneyInput({ name: 'amount', value: x.amountCents === null ? '' : centsToInput(x.amountCents) });
  const amount = amountBox.querySelector('input');
  amount.id = 'expense-amount';
  const date = dateInput({ name: 'date', value: x.date, max: todayISO() });
  const what = textInput({ name: 'what', value: x.what, placeholder: 'Flour and butter', maxlength: LIMITS.what });
  const category = select({ name: 'category', options: CATEGORIES.map((c) => ({ value: c.id, label: c.name })), value: x.category });
  const vendor = textInput({ name: 'vendor', value: x.vendor, placeholder: 'Store or website', maxlength: LIMITS.vendor });
  const startup = checkbox({ name: 'startup', label: 'This is a startup cost', checked: x.startup, hint: 'A one-time cost to build or set up the stand, like lumber, the drop box or the first signs. Reports keep these separate so you can see when the stand has paid for itself.' });

  const photoInput = h('input', { id: 'receipt-file', type: 'file', accept: 'image/*', class: 'sr-only' });
  const photoBox = h('div', { class: 'receipt-box' });
  const photoStatus = h('p', { class: 'field-hint', 'aria-live': 'polite' });
  const renderPhoto = async () => {
    photoBox.replaceChildren();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = receiptId ? await store.receiptUrl(receiptId) : null;
    if (receiptId && !previewUrl) {
      photoBox.append(h('p', { class: 'muted' }, 'This receipt photo is not on this phone. It may have been left out of a backup.'));
    }
    if (previewUrl) {
      photoBox.append(h('a', { href: previewUrl, target: '_blank', rel: 'noopener' }, h('img', { class: 'receipt-img', src: previewUrl, alt: 'Receipt photo' })));
    }
    photoBox.append(h('div', { class: 'btn-row' },
      h('label', { class: 'btn btn-secondary', for: photoInput.id }, receiptId ? 'Replace photo' : 'Add a receipt photo'),
      receiptId ? button('Remove photo', { onClick: () => { receiptId = null; renderPhoto(); } }) : null));
  };
  photoInput.addEventListener('change', async () => {
    const file = photoInput.files && photoInput.files[0];
    if (!file) return;
    photoStatus.textContent = 'Saving the photo...';
    try {
      const img = await compressImage(file);
      receiptId = await store.addReceipt(img);
      photoStatus.textContent = `Photo saved (${Math.round(img.data.byteLength / 1024)} KB).`;
      await renderPhoto();
    } catch (err) {
      photoStatus.textContent = err.message || 'That photo could not be saved.';
    }
    photoInput.value = '';
  });
  renderPhoto();

  const form = h('form', { class: 'stack', novalidate: true },
    field({ label: 'Amount', input: amount, control: amountBox }),
    field({ label: 'Date', input: date }),
    field({ label: 'What was it?', input: what }),
    field({ label: 'Category', input: category }),
    field({ label: 'Store (optional)', input: vendor }),
    startup,
    h('div', { class: 'field' }, h('p', { class: 'field-label' }, 'Receipt (optional)'), photoInput, photoBox, photoStatus),
    button(isNew ? 'Save expense' : 'Save changes', { kind: 'primary', type: 'submit', block: true }),
    linkButton('Cancel', '#/expenses', { block: true }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = formErrors(form);
    const a = parseMoney(amount.value, { allowZero: false });
    if (!a.ok) errs.add(amount, a.error);
    if (!isISODate(date.value)) errs.add(date, 'Pick the date you paid.');
    else if (date.value > todayISO()) errs.add(date, 'Pick today or an earlier date.');
    if (!what.value.trim()) errs.add(what, 'Say what it was, like "Flour and butter".');
    if (errs.any()) return errs.show();
    return guard(form, async () => {
      await store.saveExpense({
        id: existing ? existing.id : null,
        date: date.value,
        amountCents: a.cents,
        category: category.value,
        what: what.value,
        vendor: vendor.value,
        startup: form.querySelector('input[name="startup"]').checked,
        receiptId,
      });
      go('#/expenses');
      undoToast(isNew ? 'Expense saved.' : 'Changes saved.');
    });
  });

  const children = [form];
  if (existing) {
    children.push(button('Delete this expense', {
      kind: 'danger',
      block: true,
      onClick: async () => {
        const ok = await confirmBox({ title: 'Delete this expense?', body: `${existing.what}, ${formatMoney(existing.amountCents)} on ${formatDate(existing.date)}. You can undo this right after.`, okLabel: 'Delete', danger: true });
        if (!ok) return;
        await store.deleteExpense(existing.id);
        go('#/expenses');
        undoToast('Expense deleted.');
      },
    }));
  }
  return screen({ title: isNew ? 'Add an expense' : 'Change expense', back: '#/expenses', children });
}

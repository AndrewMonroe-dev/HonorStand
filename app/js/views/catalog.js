// Items for sale and payment methods: lists and forms.

import {
  h, screen, card, button, linkButton, tag, emptyState, go, confirmBox, field, moneyInput, textInput, select,
  checkbox, radios, radioValue, formErrors, guard,
} from '../ui.js';
import * as store from '../store.js';
import { formatMoney, parseMoney, centsToInput, parsePercentToBps, bpsToInput, bpsToPercentText } from '../money.js';
import { KINDS, LIMITS } from '../model.js';
import { undoToast, GUIDE } from './common.js';

// ---------- Items for sale ----------

export function productsView() {
  const all = store.state.products;
  const on = all.filter((p) => p.active);
  const off = all.filter((p) => !p.active);
  const row = (p, i, list) => h('li', { class: 'list-item list-item-static' },
    h('a', { class: 'list-main', href: `#/product/${p.id}` }, p.name),
    h('span', { class: 'list-sub' }, `${formatMoney(p.priceCents)}, ${p.kind === 'food' ? 'food' : 'made item'}${p.taxable ? ', taxed' : ''}`),
    h('span', { class: 'list-end order-btns' },
      button('\u2191', { small: true, disabled: i === 0, attrs: { 'aria-label': `Move ${p.name} up` }, onClick: () => store.moveProduct(p.id, -1) }),
      button('\u2193', { small: true, disabled: i === list.length - 1, attrs: { 'aria-label': `Move ${p.name} down` }, onClick: () => store.moveProduct(p.id, 1) })));
  const children = [linkButton('Add an item', '#/product/new', { kind: 'primary', block: true })];
  if (!all.length) children.push(card(null, emptyState('No items yet', 'Add each thing you sell with its price.')));
  if (on.length) children.push(h('h2', { class: 'group-title' }, 'On sale'), h('ul', { class: 'list' }, on.map((p, i) => row(p, i, on))));
  if (off.length) children.push(h('h2', { class: 'group-title' }, 'Not on sale'), h('ul', { class: 'list' }, off.map((p, i) => row(p, i, off))));
  children.push(h('p', { class: 'field-hint' }, 'The order here is the order on the counting screens. Put the items in the same order as the stand shelves to count faster. ', h('a', { href: GUIDE.items }, 'Ideas for 100 made items')));
  return screen({ title: 'Items for sale', back: '#/more', children });
}

export function productView(id, params = new URLSearchParams()) {
  const isNew = id === null;
  const p = isNew ? null : store.productById(id);
  if (!isNew && !p) return screen({ title: 'Item not found', back: '#/products', children: [card(null, h('p', null, 'It may have been deleted.'))] });
  const kindParam = params.get('kind') === 'made' ? 'made' : params.get('kind') === 'food' ? 'food' : null;
  const v = p || { name: (params.get('name') || '').slice(0, LIMITS.productName), kind: kindParam || 'food', priceCents: null, taxable: kindParam === 'made', active: true, costCents: null };

  const name = textInput({ name: 'name', value: v.name, placeholder: 'Fudge, half pound', maxlength: LIMITS.productName });
  const priceBox = moneyInput({ name: 'price', value: v.priceCents === null ? '' : centsToInput(v.priceCents) });
  const price = priceBox.querySelector('input');
  const costBox = moneyInput({ name: 'cost', value: v.costCents === null ? '' : centsToInput(v.costCents) });
  const cost = costBox.querySelector('input');
  const kind = radios({
    name: 'kind',
    legend: 'Type',
    value: v.kind,
    options: [
      { value: 'food', label: KINDS.food, hint: 'Baked goods, candy, jam and other food made under the cottage food law. Counts toward the yearly limit and needs the cottage food label.' },
      { value: 'made', label: KINDS.made, hint: 'Candles, crafts, soap, woodwork and anything else that is not food.' },
    ],
  });
  const taxable = checkbox({ name: 'taxable', label: 'Charge Michigan sales tax on this item', checked: v.taxable, hint: 'Made items are taxed at 6%. Packaged cottage food sold without utensils generally is not.' });
  const active = checkbox({ name: 'active', label: 'On sale', checked: v.active, hint: 'Turn off for things you are not selling right now. Past days keep them.' });

  const form = h('form', { class: 'stack', novalidate: true },
    field({ label: 'Name', input: name, hint: 'How it shows on the counting screens. Include the size if you sell more than one.' }),
    field({ label: 'Price', input: price, control: priceBox }),
    kind,
    taxable,
    field({ label: 'What one costs you to make (optional)', input: cost, control: costBox, hint: 'Ingredients and packaging for one. Used only for the margin in Reports.' }),
    active,
    button(isNew ? 'Save item' : 'Save changes', { kind: 'primary', type: 'submit', block: true }),
    linkButton('Cancel', '#/products', { block: true }));

  // Picking a type sets the usual tax setting. She can still change it.
  form.addEventListener('change', (e) => {
    if (e.target.name === 'kind') form.querySelector('input[name="taxable"]').checked = e.target.value === 'made';
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = formErrors(form);
    const pr = parseMoney(price.value);
    const co = cost.value.trim() ? parseMoney(cost.value) : { ok: true, cents: null };
    if (!name.value.trim()) errs.add(name, 'Give the item a name.');
    if (!pr.ok) errs.add(price, pr.error);
    if (!co.ok) errs.add(cost, co.error);
    if (errs.any()) return errs.show();
    return guard(form, async () => {
      await store.saveProduct({
        id: p ? p.id : null,
        name: name.value,
        kind: radioValue(form, 'kind'),
        priceCents: pr.cents,
        taxable: form.querySelector('input[name="taxable"]').checked,
        active: form.querySelector('input[name="active"]').checked,
        costCents: co.cents,
      });
      go('#/products');
      undoToast(isNew ? `Added ${name.value.trim()}.` : 'Changes saved.');
    });
  });

  const children = [form];
  if (p && !store.productUsed(p.id)) {
    children.push(button('Delete this item', {
      kind: 'danger',
      block: true,
      onClick: async () => {
        if (!(await confirmBox({ title: `Delete ${p.name}?`, body: 'You can undo this right after.', okLabel: 'Delete', danger: true }))) return;
        await store.deleteProduct(p.id);
        go('#/products');
        undoToast(`Deleted ${p.name}.`);
      },
    }));
  } else if (p) {
    children.push(h('p', { class: 'field-hint' }, 'This item is part of past days, so it stays. Turn off On sale to hide it.'));
  }
  return screen({ title: isNew ? 'Add an item' : `Change ${p.name}`, back: '#/products', children });
}

// ---------- Payment methods ----------

export function methodsView() {
  const all = store.state.methods;
  const children = [
    linkButton('Add a payment method', '#/method/new', { kind: 'primary', block: true }),
    h('ul', { class: 'list' }, all.map((m, i) => h('li', { class: 'list-item list-item-static' },
      h('a', { class: 'list-main', href: `#/method/${m.id}` }, m.name, m.active ? null : [' ', tag('Not in use', 'plain')]),
      h('span', { class: 'list-sub' }, m.bps || m.fixedCents ? `Fee ${bpsToPercentText(m.bps)} plus ${formatMoney(m.fixedCents)} a payment` : 'No fee'),
      h('span', { class: 'list-end order-btns' },
        button('\u2191', { small: true, disabled: i === 0, attrs: { 'aria-label': `Move ${m.name} up` }, onClick: () => store.moveMethod(m.id, -1) }),
        button('\u2193', { small: true, disabled: i === all.length - 1, attrs: { 'aria-label': `Move ${m.name} down` }, onClick: () => store.moveMethod(m.id, 1) }))))),
    card('About fees', h('p', null, 'In December 2026, Venmo charged business profiles 1.9% plus 10 cents a payment. Square payment links charged 3.3% plus 30 cents. Fees change, so check your own statements and update them here. Past days keep the fees they were saved with.'),
      h('p', null, h('a', { href: GUIDE.money }, 'How to take payments safely'))),
  ];
  return screen({ title: 'Payment methods', sub: 'The ways people can pay. Only the ones in use show when you count the money.', back: '#/more', children });
}

export function methodView(id) {
  const isNew = id === null;
  const m = isNew ? null : store.methodById(id);
  if (!isNew && !m) return screen({ title: 'Payment method not found', back: '#/methods', children: [card(null, h('p', null, 'It may have been deleted.'))] });
  const v = m || { name: '', kind: 'app', bps: 0, fixedCents: 0, active: true };
  const name = textInput({ name: 'name', value: v.name, placeholder: 'Cash App', maxlength: LIMITS.methodName });
  const kind = select({ name: 'kind', options: [{ value: 'cash', label: 'Cash' }, { value: 'app', label: 'App or card payment' }, { value: 'other', label: 'Other' }], value: v.kind });
  const pct = textInput({ name: 'pct', value: bpsToInput(v.bps) });
  pct.setAttribute('inputmode', 'decimal');
  const fixedBox = moneyInput({ name: 'fixed', value: centsToInput(v.fixedCents) });
  const fixed = fixedBox.querySelector('input');
  const active = checkbox({ name: 'active', label: 'In use', checked: v.active, hint: 'Methods not in use are hidden when you count the money.' });
  const form = h('form', { class: 'stack', novalidate: true },
    field({ label: 'Name', input: name }),
    field({ label: 'Type', input: kind, hint: 'App payments ask how many payments came in, because most apps charge a fee for each one.' }),
    field({ label: 'Percent fee', input: pct, hint: 'Like 1.9 for 1.9%. Use 0 for cash.' }),
    field({ label: 'Fee for each payment', input: fixed, control: fixedBox, hint: 'Like 0.10 for 10 cents.' }),
    active,
    button(isNew ? 'Save method' : 'Save changes', { kind: 'primary', type: 'submit', block: true }),
    linkButton('Cancel', '#/methods', { block: true }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = formErrors(form);
    const b = parsePercentToBps(pct.value);
    const f = parseMoney(fixed.value || '0', { max: 500 });
    if (!name.value.trim()) errs.add(name, 'Give it a name.');
    if (!b.ok) errs.add(pct, b.error);
    if (!f.ok) errs.add(fixed, f.error);
    if (errs.any()) return errs.show();
    return guard(form, async () => {
      await store.saveMethod({ id: m ? m.id : null, name: name.value, kind: kind.value, bps: b.bps, fixedCents: f.cents, active: form.querySelector('input[name="active"]').checked });
      go('#/methods');
      undoToast('Saved.');
    });
  });
  const children = [form];
  if (m && !store.methodUsed(m.id)) {
    children.push(button('Delete this method', {
      kind: 'danger',
      block: true,
      onClick: async () => {
        if (!(await confirmBox({ title: `Delete ${m.name}?`, body: 'You can undo this right after.', okLabel: 'Delete', danger: true }))) return;
        try {
          await store.deleteMethod(m.id);
          go('#/methods');
          undoToast(`Deleted ${m.name}.`);
        } catch (err) {
          formErrors(form).top(err.message);
        }
      },
    }));
  }
  return screen({ title: isNew ? 'Add a payment method' : `Change ${m.name}`, back: '#/methods', children });
}

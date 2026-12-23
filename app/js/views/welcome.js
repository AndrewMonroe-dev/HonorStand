// First run: what the app does, the stand's basics, and the first items.

import { h, screen, card, button, field, textInput, moneyInput, checkbox, radios, radioValue, formErrors, guard, go, clear, select } from '../ui.js';
import * as store from '../store.js';
import { parseMoney } from '../money.js';
import { LIMITS } from '../model.js';
import { installSteps, isStandalone } from './common.js';

export function welcomeView() {
  const root = h('div');
  const draft = { standName: '', methodIds: ['cash', 'venmo'], taxRegistered: false, items: [] };
  const show = (step) => {
    clear(root);
    root.append(step === 1 ? intro() : step === 2 ? basics() : items());
    window.scrollTo(0, 0);
    const h1 = root.querySelector('h1');
    if (h1) h1.focus();
  };

  function intro() {
    return screen({
      title: 'Welcome to HonorStand',
      sub: 'A money book for a roadside stand. It tracks what goes out, what comes in, and what it costs.',
      children: [
        card('How it works',
          h('ol', { class: 'steps-list' },
            h('li', null, 'Each morning, count what you put in the stand.'),
            h('li', null, 'Each evening, count what is left and the money.'),
            h('li', null, 'The app shows what sold, what came in, and any honor gap.'),
            h('li', null, 'Add expenses as you go. Reports show profit, sales tax and limits.'))),
        card('Your records stay on this phone',
          h('p', null, 'Nothing you enter is sent anywhere. That keeps it private, and it means you should save a backup file every week. The app reminds you.'),
          isStandalone() ? null : h('p', null, h('strong', null, 'Before you start: '), installSteps())),
        button('Set up my stand', { kind: 'primary', block: true, onClick: () => show(2) }),
        button('Try practice mode first', { block: true, onClick: () => store.enterPractice() }),
        h('a', { class: 'btn btn-secondary btn-block', href: '#/backup' }, 'I have a backup file from another phone'),
      ],
    });
  }

  function basics() {
    const name = textInput({ name: 'standName', value: draft.standName, placeholder: 'Maple Road Bake Stand', maxlength: LIMITS.standName });
    const pay = h('fieldset', { class: 'field' },
      h('legend', { class: 'field-label' }, 'How can people pay?'),
      h('p', { class: 'field-hint' }, 'You can change these any time in More, then Payment methods.'),
      checkbox({ name: 'm-cash', label: 'Cash in the drop box', checked: draft.methodIds.includes('cash') }),
      checkbox({ name: 'm-venmo', label: 'Venmo (business profile)', checked: draft.methodIds.includes('venmo') }),
      checkbox({ name: 'm-card', label: 'Card payment link (Square)', checked: draft.methodIds.includes('card') }));
    const tax = radios({
      name: 'tax',
      legend: 'Do you have a Michigan sales tax license?',
      hint: 'You need one to sell made items like candles or crafts. It is free.',
      value: draft.taxRegistered ? 'yes' : 'no',
      options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'Not yet' }],
    });
    const form = h('form', { class: 'stack', novalidate: true },
      field({ label: 'Stand name (optional)', input: name }),
      pay, tax,
      button('Next: what you sell', { kind: 'primary', type: 'submit', block: true }),
      button('Back', { block: true, onClick: () => show(1) }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const errs = formErrors(form);
      const ids = ['cash', 'venmo', 'card'].filter((id) => form.querySelector(`input[name="m-${id}"]`).checked);
      if (!ids.length) {
        errs.add(form.querySelector('input[name="m-cash"]'), 'Pick at least one way people can pay.');
        return errs.show();
      }
      draft.standName = name.value.trim();
      draft.methodIds = ids;
      draft.taxRegistered = radioValue(form, 'tax') === 'yes';
      return show(3);
    });
    return screen({ title: 'Your stand', sub: 'Step 1 of 2', children: [form] });
  }

  function items() {
    const list = h('div', { class: 'stack' });
    const rows = [];
    const addRow = (v = { name: '', kind: 'food', price: '' }) => {
      const n = textInput({ name: 'item-name', value: v.name, placeholder: rows.length === 0 ? 'Cinnamon rolls, 4 pack' : 'Item name', maxlength: LIMITS.productName });
      const priceBox = moneyInput({ name: 'item-price', value: v.price });
      const price = priceBox.querySelector('input');
      const kind = select({ name: 'item-kind', value: v.kind, options: [{ value: 'food', label: 'Food' }, { value: 'made', label: 'Made item' }] });
      rows.push({ n, price, kind });
      list.append(h('div', { class: 'count-row' },
        h('div', { class: 'count-grid count-grid-3' },
          h('div', { class: 'count-cell count-cell-name' }, h('label', { for: n.id }, `Item ${rows.length}`), n),
          h('div', { class: 'count-cell' }, h('label', { for: price.id }, 'Price'), priceBox),
          h('div', { class: 'count-cell' }, h('label', { for: kind.id }, 'Type'), kind))));
    };
    for (const it of draft.items.length ? draft.items : [{}, {}, {}]) addRow({ name: it.name || '', kind: it.kind || 'food', price: it.price || '' });
    const form = h('form', { class: 'stack', novalidate: true },
      h('p', { class: 'field-hint' }, 'Add a few now. Leave extra rows empty. You can add, change and reorder items later in More, then Items for sale.'),
      list,
      button('Add another row', { onClick: () => addRow() }),
      button('Finish setup', { kind: 'primary', type: 'submit', block: true }),
      button('Back', { block: true, onClick: () => { keep(); show(2); } }));
    const keep = () => {
      draft.items = rows.map((r) => ({ name: r.n.value, kind: r.kind.value, price: r.price.value }));
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      keep();
      const errs = formErrors(form);
      const products = [];
      for (const r of rows) {
        const nm = r.n.value.trim();
        if (!nm && !r.price.value.trim()) continue;
        if (!nm) {
          errs.add(r.n, 'Give this item a name, or clear its price.');
          continue;
        }
        const p = parseMoney(r.price.value);
        if (!p.ok) {
          errs.add(r.price, r.price.value.trim() ? p.error : 'Enter a price.');
          continue;
        }
        products.push({ name: nm, kind: r.kind.value, priceCents: p.cents });
      }
      if (errs.any()) return errs.show();
      return guard(form, async () => {
        await store.setup({ standName: draft.standName, methodIds: draft.methodIds, taxRegistered: draft.taxRegistered, products });
        store.askToPersist();
        go('#/today');
      });
    });
    return screen({ title: 'What you sell', sub: 'Step 2 of 2', children: [form] });
  }

  show(1);
  return root;
}

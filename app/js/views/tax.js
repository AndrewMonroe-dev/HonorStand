// Sales tax: what to set aside for each filing period, and payments made.

import { h, screen, card, banner, table, ledger, button, linkButton, field, select, moneyInput, dateInput, textInput, formErrors, guard, go, confirmBox, emptyState } from '../ui.js';
import * as store from '../store.js';
import { taxPeriods, periodKeyFor, periodLabel, summarize } from '../calc.js';
import { formatMoney, parseMoney, bpsToPercentText } from '../money.js';
import { todayISO, yearOf, isISODate, formatDate } from '../dates.js';
import { LIMITS } from '../model.js';
import { undoToast, GUIDE } from './common.js';

let shownYear = null;

export function taxView() {
  const st = store.state;
  const today = todayISO();
  const year = shownYear || yearOf(today);
  const s = st.settings;
  const rows = taxPeriods(st, year, today);
  const yearSum = summarize(st, `${year}-01-01`, `${year}-12-31`);
  const children = [];

  if (!s.taxRegistered && yearSum.receivedTaxable > 0) {
    children.push(banner('bad', 'You have taxable sales but no sales tax license yet',
      'Register with Michigan Treasury before selling more made items. It is free. Then turn on "Registered" in Settings.',
      h('a', { class: 'btn btn-secondary btn-small', href: GUIDE.treasury }, 'How to register')));
  }

  const years = [...new Set([yearOf(today), ...st.days.map((d) => yearOf(d.date))])].sort((a, b) => b - a);
  const yearSel = select({ name: 'year', options: years.map((y) => ({ value: String(y), label: String(y) })), value: String(year) });
  yearSel.addEventListener('change', () => { shownYear = Number(yearSel.value); go('#/tax'); });

  children.push(card('How this works',
    h('p', null, `Michigan charges ${bpsToPercentText(s.taxRateBps)} sales tax on made items. Packaged cottage food sold without utensils is generally not taxed. The app sets aside tax on every item marked taxable, so check each item's setting in Items for sale.`),
    ledger([
      ['Registered with Treasury', s.taxRegistered ? 'Yes' : 'Not yet'],
      ['Filing schedule', { monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Once a year' }[s.taxSchedule]],
      ['Method', s.taxMethod === 'included' ? 'Prices include the tax' : `${bpsToPercentText(s.taxRateBps)} of taxable sales (safer)`],
    ]),
    linkButton('Change in Settings', '#/settings', { small: true })));

  children.push(field({ label: 'Year', input: yearSel }));
  if (rows.length) {
    children.push(card(`Sales tax for ${year}`, table(
      ['Period', 'Taxable sales', 'Tax', 'Paid', 'Still owed'],
      rows.map((r) => [r.label, formatMoney(r.taxable), formatMoney(r.tax), formatMoney(r.paid), formatMoney(r.owed)]),
      { numeric: [1, 2, 3, 4], caption: 'Sales tax by period' },
    ), rows.some((r) => r.openDays) ? h('p', { class: 'field-hint' }, 'Some days in these periods are still open and not counted yet.') : null,
    h('p', { class: 'field-hint' }, 'Treasury\'s letter tells you when each return is due. File through Michigan Treasury Online.')));
  } else {
    children.push(card(null, emptyState('No periods yet', 'Sales tax periods show up once the year has started.')));
  }

  // Log a payment
  const keys = rows.map((r) => r.key);
  const thisKey = periodKeyFor(today, s.taxSchedule);
  if (!keys.includes(thisKey) && yearOf(today) === year) keys.push(thisKey);
  if (keys.length) {
    const period = select({ name: 'period', options: keys.map((k) => ({ value: k, label: periodLabel(k) })), value: keys[Math.max(0, keys.length - 2)] });
    const amountBox = moneyInput({ name: 'tax-amount' });
    const amount = amountBox.querySelector('input');
    const date = dateInput({ name: 'paid', value: today, max: today });
    const note = textInput({ name: 'note', placeholder: 'Confirmation number', maxlength: LIMITS.note });
    const form = h('form', { class: 'stack', novalidate: true },
      field({ label: 'For the period', input: period }),
      field({ label: 'Amount paid', input: amount, control: amountBox }),
      field({ label: 'Date paid', input: date }),
      field({ label: 'Note (optional)', input: note }),
      button('Save payment', { kind: 'primary', type: 'submit' }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const errs = formErrors(form);
      const a = parseMoney(amount.value, { allowZero: false });
      if (!a.ok) errs.add(amount, a.error);
      if (!isISODate(date.value)) errs.add(date, 'Pick the date you paid.');
      if (errs.any()) return errs.show();
      return guard(form, async () => {
        await store.saveTaxPayment({ periodKey: period.value, amountCents: a.cents, date: date.value, note: note.value });
        go('#/tax');
        undoToast('Payment saved.');
      });
    });
    children.push(card('Log a payment you made', form));
  }

  const paid = st.taxPayments.filter((p) => p.periodKey.startsWith(String(year)));
  if (paid.length) {
    children.push(card('Payments', h('ul', { class: 'list' }, paid.map((p) => h('li', { class: 'list-item list-item-static' },
      h('span', { class: 'list-main' }, `${formatMoney(p.amountCents)} for ${periodLabel(p.periodKey)}`),
      h('span', { class: 'list-sub' }, `Paid ${formatDate(p.date)}${p.note ? `, ${p.note}` : ''}`),
      h('span', { class: 'list-end' }, button('Delete', {
        small: true,
        onClick: async () => {
          if (!(await confirmBox({ title: 'Delete this payment?', body: 'You can undo this right after.', okLabel: 'Delete', danger: true }))) return;
          await store.deleteTaxPayment(p.id);
          undoToast('Payment deleted.');
        },
      })))))));
  }
  return screen({ title: 'Sales tax', sub: 'What to set aside and pay, by filing period.', back: '#/reports', children });
}

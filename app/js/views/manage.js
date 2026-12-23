// More: settings, backup and restore, spreadsheets, change history, help and erase.

import {
  h, screen, card, banner, button, linkButton, ledger, emptyState, go, toast, confirmBox, typedConfirmBox, field,
  textInput, moneyInput, select, radios, radioValue, checkbox, formErrors, guard, saveFile, readFileText, bytesText, dateInput,
} from '../ui.js';
import * as store from '../store.js';
import { readBackup, backupFileName } from '../backup.js';
import { salesByDayCSV, itemsCSV, moneyCSV, expensesCSV, salesTaxCSV } from '../exports.js';
import { formatMoney, parseMoney, centsToInput, parseCount, parsePercentToBps, bpsToInput } from '../money.js';
import { formatDate, formatDateTime, todayISO, rangeFor, yearOf, isISODate, daysBetween, toISO } from '../dates.js';
import { LIMITS } from '../model.js';
import { undoToast, installCard, installSteps, isStandalone, GUIDE, plural } from './common.js';

// ---------- More ----------

export function moreView() {
  const st = store.state;
  const item = (href, title, sub) => h('li', null, h('a', { class: 'list-item', href }, h('span', { class: 'list-main' }, title), sub ? h('span', { class: 'list-sub' }, sub) : null));
  const backupSub = st.backupAt ? `Last backup ${formatDate(toISO(new Date(st.backupAt)))}` : 'No backup yet';
  return screen({
    title: 'More',
    children: [
      h('ul', { class: 'list' },
        item('#/products', 'Items for sale', plural(st.products.filter((p) => p.active).length, 'item') + ' on sale'),
        item('#/methods', 'Payment methods', st.methods.filter((m) => m.active).map((m) => m.name).join(', ')),
        item('#/settings', 'Settings', 'Stand name, sales tax, limits and reminders'),
        item('#/backup', 'Backup and restore', backupSub),
        item('#/export', 'Spreadsheets', 'Download records for a tax preparer'),
        item('#/history', 'Change history', 'See and undo recent changes'),
        item('#/help', 'Help', 'How the app works')),
      h('h2', { class: 'group-title' }, 'Guides'),
      h('ul', { class: 'list' },
        item('../guide/run.html', 'Running the stand', 'Daily, weekly and yearly routine, and labels'),
        item('../guide/money.html', 'Money and safety', 'Payments, the drop box and the honor gap'),
        item('../guide/permission.html', 'Permission and licenses', 'Zoning, MDARD and Treasury'),
        item('../guide/items.html', '100 made items to sell', 'Ideas beyond baked goods'),
        item('../guide/stand.html', 'Build the stand', 'Plans, cut lists and shopping list')),
      h('h2', { class: 'group-title' }, 'This phone'),
      installCard({ force: true }),
      h('ul', { class: 'list' },
        item('#/storage', 'Storage', 'Where your records are and how safe they are'),
        st.practice
          ? h('li', null, h('button', { type: 'button', class: 'list-item', onclick: () => store.leavePractice() }, h('span', { class: 'list-main' }, 'Leave practice mode'), h('span', { class: 'list-sub' }, 'Clears the practice records and goes back to yours')))
          : h('li', null, h('button', { type: 'button', class: 'list-item', onclick: () => store.enterPractice() }, h('span', { class: 'list-main' }, 'Practice mode'), h('span', { class: 'list-sub' }, 'Try the app with sample records. Your own records are not touched.'))),
        item('#/erase', 'Erase everything', 'Start over on this phone')),
      h('p', { class: 'muted small center' }, `HonorStand ${store.APP_VERSION}. Your records stay on this phone and are never sent anywhere.`),
    ],
  });
}

// ---------- Settings ----------

export function settingsView() {
  const s = store.state.settings;
  const name = textInput({ name: 'standName', value: s.standName, placeholder: 'Maple Road Bake Stand', maxlength: LIMITS.standName });
  const reg = checkbox({ name: 'taxRegistered', label: 'I have a Michigan sales tax license', checked: s.taxRegistered });
  const sched = select({ name: 'taxSchedule', value: s.taxSchedule, options: [{ value: 'annual', label: 'Once a year' }, { value: 'quarterly', label: 'Every 3 months' }, { value: 'monthly', label: 'Every month' }] });
  const rate = textInput({ name: 'rate', value: bpsToInput(s.taxRateBps) });
  rate.setAttribute('inputmode', 'decimal');
  const method = radios({
    name: 'taxMethod',
    legend: 'How sales tax is figured',
    value: s.taxMethod,
    options: [
      { value: 'add', label: 'Tax is 6% of taxable sales (safer)', hint: 'Treats every taxable dollar as before tax. Sets aside the most, so you are never short at filing time.' },
      { value: 'included', label: 'My posted prices include the tax', hint: 'Backs the tax out of each price, so $10.60 is $10.00 plus 60 cents of tax. Ask Treasury before choosing this.' },
    ],
  });
  const capBox = moneyInput({ name: 'cap', value: centsToInput(s.foodCapCents) });
  const cap = capBox.querySelector('input');
  const gap = textInput({ name: 'gap', value: String(s.gapAlertPct) });
  gap.setAttribute('inputmode', 'numeric');
  const days = textInput({ name: 'backupDays', value: String(s.backupDays) });
  days.setAttribute('inputmode', 'numeric');

  const form = h('form', { class: 'stack', novalidate: true },
    field({ label: 'Stand name', input: name, hint: 'Shows at the top of the Today screen.' }),
    h('h2', { class: 'group-title' }, 'Sales tax'),
    reg,
    field({ label: 'Filing schedule', input: sched, hint: 'Treasury tells you this when you register.' }),
    field({ label: 'Sales tax rate (%)', input: rate, hint: 'Michigan is 6%.' }),
    method,
    h('h2', { class: 'group-title' }, 'Limits and reminders'),
    field({ label: 'Cottage food yearly limit', input: cap, control: capBox, hint: 'Michigan law sets $50,000 in gross sales a year, or $75,000 if every item sells for $250 or more. MDARD may raise it for inflation, so check their website each year.' }),
    field({ label: 'Honor gap alert level (%)', input: gap, hint: 'Warn when money comes in this far short of what sold. 10 is a good start. Gaps under $5 never warn.' }),
    field({ label: 'Backup reminder (days)', input: days, hint: 'How long before the app reminds you to save a backup.' }),
    button('Save settings', { kind: 'primary', type: 'submit', block: true }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errs = formErrors(form);
    const r = parsePercentToBps(rate.value, { max: 2000 });
    const c = parseMoney(cap.value, { max: 100_000_000 });
    const g = parseCount(gap.value, { max: 100, emptyAsZero: false });
    const b = parseCount(days.value, { max: 90, emptyAsZero: false });
    if (!r.ok) errs.add(rate, r.error);
    if (!c.ok) errs.add(cap, c.error);
    if (!g.ok || g.n < 1) errs.add(gap, 'Use a whole number from 1 to 100.');
    if (!b.ok || b.n < 1) errs.add(days, 'Use a whole number from 1 to 90.');
    if (errs.any()) return errs.show();
    return guard(form, async () => {
      await store.saveSettings({
        standName: name.value.trim(),
        taxRegistered: form.querySelector('input[name="taxRegistered"]').checked,
        taxSchedule: sched.value,
        taxRateBps: r.bps,
        taxMethod: radioValue(form, 'taxMethod'),
        foodCapCents: c.cents,
        gapAlertPct: g.n,
        backupDays: b.n,
      });
      go('#/more');
      undoToast('Settings saved.');
    });
  });
  return screen({ title: 'Settings', back: '#/more', children: [form] });
}

// ---------- Backup and restore ----------

export function backupView() {
  const st = store.state;
  const status = st.backupAt
    ? `Last backup: ${formatDateTime(st.backupAt)} (${plural(daysBetween(toISO(new Date(st.backupAt)), todayISO()), 'day')} ago).`
    : 'No backup saved yet.';
  const leaveOut = checkbox({ name: 'noReceipts', label: 'Leave out receipt photos', hint: 'Makes a much smaller file. The photos stay on this phone but are not in the backup.' });
  const saveBtn = button('Save a backup file', {
    kind: 'primary',
    block: true,
    onClick: async () => {
      saveBtn.disabled = true;
      try {
        const b = await store.buildBackup({ includeReceipts: !leaveOut.querySelector('input').checked });
        const result = await saveFile(backupFileName(todayISO()), JSON.stringify(b), 'application/json');
        if (result === 'cancelled') {
          toast('Backup not saved.');
        } else {
          await store.markBackedUp();
          toast('Backup saved. Keep it somewhere other than this phone.');
        }
      } catch (err) {
        console.error(err);
        toast('The backup could not be made. Try again.');
      } finally {
        saveBtn.disabled = false;
      }
    },
  });

  const fileInput = h('input', { id: 'restore-file', type: 'file', accept: '.json,application/json', class: 'sr-only' });
  const restoreArea = h('div', { class: 'stack', 'aria-live': 'polite' });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    restoreArea.replaceChildren();
    if (!file) return;
    let r;
    try {
      r = await readBackup(await readFileText(file));
    } catch (err) {
      r = { ok: false, error: err.message || 'That file could not be read.' };
    }
    if (!r.ok) {
      restoreArea.append(banner('bad', 'This file was not loaded', r.error));
      return;
    }
    const b = r.backup;
    restoreArea.append(card('Backup found', ledger([
      ['Saved', formatDateTime(b.exportedAt)],
      ['Stand', b.standName || 'No name'],
      ['Days', b.counts.days ? `${b.counts.days} (${formatDate(b.firstDay, { year: true })} to ${formatDate(b.lastDay, { year: true })})` : '0'],
      ['Expenses', String(b.counts.expenses)],
      ['Items for sale', String(b.counts.products)],
      ['Receipt photos', b.receiptsIncluded ? String(b.counts.receipts) : 'Left out of this file'],
    ]), banner('warn', 'Loading replaces everything on this phone', 'A safety copy of what is here now is kept first, so you can switch back.'),
    button('Load this backup', {
      kind: 'danger',
      block: true,
      onClick: async () => {
        const ok = await confirmBox({ title: 'Replace everything with this backup?', body: 'What is on this phone now is kept as a safety copy first.', okLabel: 'Load backup', danger: true });
        if (!ok) return;
        try {
          await store.restoreBackup(b);
          go('#/today');
          toast('Backup loaded.');
        } catch (err) {
          toast(err.message || 'The backup could not be loaded.');
        }
      },
    })));
  });

  const copies = h('div', { class: 'stack' });
  store.listSafetyCopies().then((list) => {
    if (!list.length) {
      copies.append(h('p', { class: 'muted' }, 'None yet. One is made automatically before a backup is loaded or everything is erased.'));
      return;
    }
    copies.append(h('ul', { class: 'list' }, list.map((c) => h('li', { class: 'list-item list-item-static' },
      h('span', { class: 'list-main' }, c.reason),
      h('span', { class: 'list-sub' }, `${formatDateTime(c.at)}. ${plural(c.counts.days, 'day')}, ${plural(c.counts.expenses, 'expense')}.`),
      h('span', { class: 'list-end' }, button('Put back', {
        small: true,
        onClick: async () => {
          const ok = await confirmBox({ title: 'Put this safety copy back?', body: 'It replaces what is on this phone now. What is here now is kept as a new safety copy first.', okLabel: 'Put it back', danger: true });
          if (!ok) return;
          try {
            await store.restoreSafetyCopy(c.id);
            go('#/today');
            toast('Safety copy put back.');
          } catch (err) {
            toast(err.message);
          }
        },
      }))))));
  });

  const setUp = store.isSetUp();
  return screen({
    title: setUp ? 'Backup and restore' : 'Load a backup',
    sub: setUp ? 'Your records live only on this phone. A backup file is a copy you keep somewhere else.' : 'Pick the backup file you saved from your other phone, or put back a safety copy.',
    back: setUp ? '#/more' : '#/welcome',
    children: [
      setUp ? card('Save a backup', h('p', null, status),
        h('p', null, 'On a phone this opens the share menu. Pick Save to Files (iCloud Drive), Google Drive, or email it to yourself. Do this every week, and before you change phones.'),
        leaveOut, saveBtn) : null,
      card('Load a backup', h('p', null, 'Use this on a new phone, or to undo a big mistake. The file is checked before anything changes.'),
        h('label', { class: 'btn btn-secondary btn-block', for: fileInput.id }, 'Choose a backup file'), fileInput, restoreArea),
      card('Safety copies', h('p', { class: 'field-hint' }, 'The last 3 copies saved automatically on this phone.'), copies),
    ],
  });
}

// ---------- Spreadsheets ----------

export function exportView() {
  const today = todayISO();
  const choice = select({
    name: 'range',
    value: 'year',
    options: [
      { value: 'year', label: `This year (${yearOf(today)})` },
      { value: 'lastyear', label: `Last year (${yearOf(today) - 1})` },
      { value: 'month', label: 'This month' },
      { value: 'lastmonth', label: 'Last month' },
      { value: 'all', label: 'All time' },
    ],
  });
  const range = () => rangeFor(choice.value, today);
  const slug = () => {
    const r = range();
    return r.kind === 'all' ? 'all-time' : `${r.from}-to-${r.to}`;
  };
  const dl = (label, make, file) => button(label, {
    block: true,
    onClick: async () => {
      const r = range();
      await saveFile(`honorstand-${file}-${slug()}.csv`, make(store.state, r.from, r.to), 'text/csv');
    },
  });
  return screen({
    title: 'Spreadsheets',
    sub: 'CSV files open in Excel, Numbers and Google Sheets. Give the yearly ones to whoever does your taxes.',
    back: '#/more',
    children: [
      field({ label: 'Dates', input: choice }),
      card(null, h('div', { class: 'stack' },
        dl('Sales by day', salesByDayCSV, 'sales-by-day'),
        dl('Items by day', itemsCSV, 'items-by-day'),
        dl('Money by payment method', moneyCSV, 'money'),
        dl('Expenses', expensesCSV, 'expenses'),
        button('Sales tax by period (whole year)', {
          block: true,
          onClick: async () => {
            const y = yearOf(range().from === '0000-01-01' ? today : range().from);
            await saveFile(`honorstand-sales-tax-${y}.csv`, salesTaxCSV(store.state, y, today), 'text/csv');
          },
        }))),
      h('p', { class: 'field-hint' }, 'Receipt photos stay in the app. To send one, open the expense and press and hold the photo.'),
    ],
  });
}

// ---------- Change history ----------

export function historyView() {
  const listBox = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Loading...'));
  store.history(60).then((list) => {
    listBox.replaceChildren();
    if (!list.length) {
      listBox.append(card(null, emptyState('No changes yet', 'Each save shows up here, newest first.')));
      return;
    }
    listBox.append(h('ul', { class: 'list' }, list.map((e) => h('li', { class: 'list-item list-item-static' },
      h('span', { class: 'list-main' }, e.label, e.undone ? ' (undone)' : null),
      h('span', { class: 'list-sub' }, formatDateTime(e.at))))));
  });
  return screen({
    title: 'Change history',
    sub: 'The newest changes are at the top. Undo goes back one change at a time.',
    back: '#/more',
    children: [
      button('Undo the last change', {
        kind: 'primary',
        block: true,
        onClick: async () => {
          try {
            const label = await store.undo();
            toast(`Undid: ${label}`);
            go('#/history');
          } catch (err) {
            toast(err.message);
          }
        },
      }),
      listBox,
    ],
  });
}

// ---------- Storage ----------

export function storageView() {
  const info = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Checking...'));
  store.storageStatus().then((s) => {
    info.replaceChildren(ledger([
      ['Opened from the home screen', isStandalone() ? 'Yes' : 'No'],
      ['Protected from automatic cleanup', s.persisted === null ? 'Unknown in this browser' : s.persisted ? 'Yes' : 'Not yet'],
      ['Space used', bytesText(s.usage)],
      ['Mode', store.state.practice ? 'Practice' : 'Real records'],
    ]));
    if (!s.persisted) {
      info.append(button('Ask the phone to protect these records', {
        onClick: async () => {
          const ok = await store.askToPersist();
          toast(ok ? 'The phone will keep these records.' : 'The browser said not yet. Opening from the home screen usually fixes this.');
          go('#/storage');
        },
      }));
    }
  });
  return screen({
    title: 'Storage',
    back: '#/more',
    children: [
      card('Where your records are', h('p', null, 'Everything you enter is saved in this browser on this phone. Nothing is sent to a server, and the GitHub page only holds the app itself, never your numbers.'),
        h('p', null, 'Two things keep the records safe. Open the app from the home screen icon, which stops the phone from clearing it. And save a backup file every week, which covers a lost or broken phone.')),
      card('This phone', info),
      card('Add to home screen', h('p', null, installSteps())),
    ],
  });
}

// ---------- Erase ----------

export function eraseView() {
  return screen({
    title: 'Erase everything',
    back: '#/more',
    children: [card(null,
      h('p', null, 'This removes every day, expense, item and setting from this phone. A safety copy is kept in Backup and restore, but save your own backup file first if you might want these records later.'),
      linkButton('Save a backup first', '#/backup', { block: true }),
      button('Erase everything', {
        kind: 'danger',
        block: true,
        onClick: async () => {
          const ok = await typedConfirmBox({ title: 'Erase everything on this phone?', body: 'Days, expenses, items, payment methods and settings are all removed.', word: 'ERASE', okLabel: 'Erase' });
          if (!ok) return;
          await store.eraseEverything();
          go('#/welcome');
          toast('Everything was erased. A safety copy is in Backup and restore.');
        },
      }))],
  });
}

// ---------- Help ----------

export function helpView() {
  const section = (title, ...paras) => card(title, ...paras.map((p) => (typeof p === 'string' ? h('p', null, p) : p)));
  return screen({
    title: 'Help',
    back: '#/more',
    children: [
      section('The daily routine',
        'Morning: tap Start the day and count each item as it goes into the stand.',
        'During the day: if you add more, tap Add more items.',
        'Evening: tap Close the day. Count what is left, count the money, check the numbers, close.'),
      section('What the honor gap means',
        'Expected is every item sold times its price. Money in is what you counted. The gap is the difference.',
        'Short means items left without full payment, or a count was off. Over means someone paid extra.',
        'Small gaps are normal at honor stands. Watch the trend over a week or a month in Reports, not one day.',
        h('p', null, h('a', { href: GUIDE.gap }, 'What to do about a gap'))),
      section('Fixing mistakes',
        'After any save, tap Undo in the message at the bottom. Change history lets you undo more, one change at a time.',
        'To fix an old day, open it from Reports, then All days, and tap Edit this day.'),
      section('Keeping records safe',
        'Your records are only on this phone. Save a backup file every week to iCloud Drive, Google Drive or your email.',
        'On a new phone, open HonorStand, tap I have a backup file from another phone, and pick the file.'),
      section('Taxes and limits',
        'Reports sets aside sales tax on taxable items and tracks the yearly cottage food limit. Spreadsheets makes files for your tax preparer.',
        'The app does not file anything for you, and it is not tax advice.'),
      section('Practice mode',
        'More, then Practice mode, loads sample records so you can try every screen. Your real records are not touched. Leave practice mode to return.'),
    ],
  });
}

// End-to-end test: drives the real app in headless Edge or Chrome through everything she will do.
// Setup, a full day with restocking and the three-step close, expenses with a receipt photo,
// reports, backup, erase, restore, undo, editing days, practice mode, every screen's wording,
// the security policy, and working with no internet.
// Run: node tests/e2e.mjs   (screenshots go to E2E_SHOTS, or a temp folder)

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { startServer, ROOT } from './serve.mjs';
import { launchBrowser } from './browser.mjs';
import { readBackup } from '../app/js/backup.js';

const SHOTS = process.env.E2E_SHOTS || path.join(os.tmpdir(), 'honorstand-e2e');
await fs.mkdir(SHOTS, { recursive: true });
const FORBIDDEN = /[\u2014\u2013;]/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await startServer(0);
const BASE = `http://127.0.0.1:${server.address().port}/HonorStand/`;
const APP = `${BASE}app/`;
const browser = await launchBrowser();
let failed = 0;
let passed = 0;
let page;
let context;
const problems = [];

function watch(p, label) {
  p.on('pageerror', (err) => problems.push(`${label} page error: ${err.message}`));
  p.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`${label} console error: ${msg.text()}`);
  });
}

async function newContext(opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    timezoneId: 'America/Detroit',
    locale: 'en-US',
    acceptDownloads: true,
    ...opts,
  });
  await ctx.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return ctx;
}

async function step(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    passed += 1;
    console.log(`ok    ${name} (${Date.now() - t0} ms)`);
  } catch (err) {
    failed += 1;
    console.log(`FAIL  ${name}\n      ${String(err.stack || err.message).split('\n').slice(0, 6).join('\n      ')}`);
    if (page) await page.screenshot({ path: path.join(SHOTS, `FAIL-${name.replace(/[^a-z0-9]+/gi, '-')}.png`), fullPage: true }).catch(() => {});
    throw err;
  }
}

async function expectText(locator, expected, timeout = 5000) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    last = await locator.first().textContent({ timeout: 250 }).then((t) => (t || '').replace(/\s+/g, ' ').trim()).catch(() => undefined);
    if (last !== undefined && (expected instanceof RegExp ? expected.test(last) : last === expected)) return;
    await sleep(50);
  }
  throw new Error(`Expected ${expected} but found ${JSON.stringify(last)} in ${locator}`);
}

const h1 = () => page.locator('main h1');
const tile = (label) => page.locator('.tile').filter({ has: page.locator('.tile-label', { hasText: new RegExp(`^${label}$`) }) }).locator('.tile-value');
const ledgerValue = (label) => page.locator('.ledger-row').filter({ has: page.locator('dt', { hasText: new RegExp(`^${label}$`) }) }).locator('dd');
// A message at the bottom covers what is under it for a few seconds, as it would for her.
// The test closes it with its X, the way she would, instead of waiting it out.
const dismissToast = async () => {
  const x = page.locator('.toast-close');
  if (await x.count()) await x.click().catch(() => {});
};
const go = async (hash) => {
  await dismissToast();
  await page.evaluate((h) => { location.hash = h; }, hash);
  await sleep(30);
};
const click = async (role, name) => {
  await dismissToast();
  await page.getByRole(role, { name, exact: true }).click();
};
const toastUndo = () => page.locator('.toast').getByRole('button', { name: 'Undo' }).click();
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
const today = () => page.evaluate(() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
});
const appState = () => page.evaluate(async () => {
  const s = (await import('./js/store.js')).state;
  return JSON.parse(JSON.stringify({ products: s.products, methods: s.methods, days: s.days, expenses: s.expenses, settings: s.settings }));
});

async function visibleTextOk(where) {
  const text = await page.evaluate(() => document.body.innerText);
  const m = text.match(FORBIDDEN);
  if (m) {
    const i = text.indexOf(m[0]);
    throw new Error(`${where} shows a forbidden character ${JSON.stringify(m[0])} in: ...${text.slice(Math.max(0, i - 60), i + 30)}...`);
  }
}

let backupPath;
let csvPath;

try {
  context = await newContext();
  page = await context.newPage();
  watch(page, 'main');

  await step('a first visit goes to the welcome screen', async () => {
    await page.goto(`${APP}#/today`);
    await page.waitForSelector('html[data-ready="1"]');
    await expectText(h1(), 'Welcome to HonorStand');
    assert.equal(await page.locator('nav.tabs').isHidden(), true, 'tabs are hidden before setup');
    await shot('01-welcome');
  });

  await step('setup checks its input and saves the stand', async () => {
    await click('button', 'Set up my stand');
    await expectText(h1(), 'Your stand');
    await page.getByLabel('Stand name (optional)').fill('Test Stand');
    await page.getByLabel('Cash in the drop box').uncheck();
    await page.getByLabel('Venmo (business profile)').uncheck();
    await click('button', 'Next: what you sell');
    await expectText(page.locator('.field-error'), 'Pick at least one way people can pay.');
    await page.getByLabel('Cash in the drop box').check();
    await page.getByLabel('Venmo (business profile)').check();
    await page.getByLabel('Yes', { exact: true }).check();
    await click('button', 'Next: what you sell');
    await expectText(h1(), 'What you sell');
    const names = page.locator('input[name="item-name"]');
    const prices = page.locator('input[name="item-price"]');
    const kinds = page.locator('select[name="item-kind"]');
    await names.nth(0).fill('Cinnamon rolls');
    await prices.nth(0).fill('10');
    await names.nth(1).fill('Sourdough loaf');
    await prices.nth(1).fill('nine');
    await names.nth(2).fill('Soy candle');
    await prices.nth(2).fill('14');
    await kinds.nth(2).selectOption('made');
    await click('button', 'Finish setup');
    await page.locator('.field-error').first().waitFor();
    await prices.nth(1).fill('9');
    await click('button', 'Finish setup');
    await expectText(h1(), 'Test Stand');
    await page.getByText('Ready to open?').waitFor();
    assert.equal(await page.locator('nav.tabs').isVisible(), true, 'tabs show after setup');
    const st = await appState();
    assert.deepEqual(st.products.map((p) => [p.name, p.priceCents, p.kind, p.taxable]), [
      ['Cinnamon rolls', 1000, 'food', false], ['Sourdough loaf', 900, 'food', false], ['Soy candle', 1400, 'made', true]]);
    assert.deepEqual(st.methods.filter((m) => m.active).map((m) => m.id), ['cash', 'venmo']);
    assert.equal(st.settings.taxRegistered, true);
  });

  await step('start the day counts what goes out', async () => {
    await click('link', 'Start the day');
    await expectText(h1(), 'Start the day');
    await page.getByLabel('Cinnamon rolls, new today', { exact: true }).fill('12');
    await page.getByLabel('Sourdough loaf, new today', { exact: true }).fill('6');
    await page.getByLabel('Soy candle, new today', { exact: true }).fill('4');
    await expectText(page.locator('.sum-line'), 'Putting out 22 items worth $230.00');
    await shot('02-start');
    await click('button', 'Start the day');
    await page.getByText('The stand is open').waitFor();
    await expectText(tile('Items out'), '22');
    await expectText(tile('Worth'), '$230.00');
  });

  await step('undo takes back the start, and starting again works', async () => {
    await toastUndo();
    await page.getByText('Ready to open?').waitFor();
    await click('link', 'Start the day');
    await page.getByLabel('Cinnamon rolls, new today', { exact: true }).fill('12');
    await page.getByLabel('Sourdough loaf, new today', { exact: true }).fill('6');
    await page.getByLabel('Soy candle, new today', { exact: true }).fill('4');
    await click('button', 'Start the day');
    await page.getByText('The stand is open').waitFor();
  });

  await step('adding more during the day', async () => {
    await click('link', 'Add more items');
    await expectText(h1(), 'Add more items');
    await page.getByLabel('Cinnamon rolls, adding now', { exact: true }).fill('4');
    await expectText(page.locator('.sum-line'), 'Adding 4 items');
    await click('button', 'Save');
    await page.getByText('The stand is open').waitFor();
    await expectText(tile('Items out'), '26');
  });

  await step('closing step 1 catches impossible counts and keeps the draft', async () => {
    await click('link', 'Close the day and count up');
    await expectText(h1(), /^Close /);
    await click('button', 'Next: count the money');
    assert.equal(await page.locator('.field-error').count(), 3, 'every empty left count is flagged');
    await page.getByLabel('Cinnamon rolls, left in the stand', { exact: true }).fill('3');
    await page.getByLabel('Sourdough loaf, left in the stand', { exact: true }).fill('1');
    await page.getByLabel('Soy candle, left in the stand', { exact: true }).fill('9');
    await click('button', 'Next: count the money');
    await expectText(page.locator('.field-error'), /^You put out 4\./);
    await page.getByLabel('Soy candle, left in the stand', { exact: true }).fill('2');
    await page.getByText('Anything removed that did not sell?').click();
    await page.getByLabel('Sourdough loaf, removed without selling', { exact: true }).fill('1');
    await shot('03-close-1');
    // Leave and come back: the counts are still there.
    await go('#/today');
    await click('link', 'Close the day and count up');
    assert.equal(await page.getByLabel('Soy candle, left in the stand', { exact: true }).inputValue(), '2');
    assert.equal(await page.getByLabel('Sourdough loaf, removed without selling', { exact: true }).inputValue(), '1');
    await click('button', 'Next: count the money');
    await expectText(page.locator('.steps [aria-current="step"]'), 'Count the money');
  });

  await step('closing step 2 estimates app fees and checks payment counts', async () => {
    await page.locator('input[name="amount-cash"]').fill('150');
    await page.locator('input[name="amount-venmo"]').fill('40');
    await click('button', 'Next: check the numbers');
    await expectText(page.locator('.field-error'), 'How many payments made up this amount? Count them in the app.');
    await page.getByLabel('Venmo, number of payments', { exact: true }).fill('3');
    await expectText(page.locator('.fee-text').nth(1), 'Fee about $1.06 (1.9% plus $0.10 a payment).');
    await shot('04-close-2');
    await click('button', 'Next: check the numbers');
  });

  await step('closing step 3 shows the right numbers and closes the day', async () => {
    await expectText(tile('Items sold'), '19');
    await expectText(tile('Expected'), '$194.00');
    await expectText(tile('Money in'), '$190.00');
    await expectText(tile('Honor gap'), 'Short $4.00');
    await expectText(ledgerValue('Payment fees'), '-$1.06');
    await expectText(ledgerValue('After fees'), '$188.94');
    await page.getByLabel('Note (optional)').fill('Sunny and busy');
    await shot('05-close-3');
    await page.getByRole('button', { name: /^Close / }).click();
    await page.getByText('Today is closed').waitFor();
    await expectText(tile('Money in'), '$190.00');
    await expectText(tile('Items sold'), '19');
    await shot('06-today-closed');
    const d = (await appState()).days[0];
    assert.equal(d.status, 'closed');
    assert.deepEqual(d.lines.map((l) => [l.name, l.kept + l.fresh + l.added, l.left, l.pulled]), [
      ['Cinnamon rolls', 16, 3, 0], ['Sourdough loaf', 6, 1, 1], ['Soy candle', 4, 2, 0]]);
    assert.deepEqual(d.money.map((m) => [m.methodId, m.amountCents, m.count, m.feeCents]), [['cash', 15000, 0, 0], ['venmo', 4000, 3, 106]]);
    assert.equal(d.note, 'Sunny and busy');
  });

  await step('an expense with a receipt photo', async () => {
    await click('link', 'Expenses');
    await expectText(h1(), 'Expenses');
    await click('link', 'Add an expense');
    await expectText(h1(), 'Add an expense');
    await click('button', 'Save expense');
    assert.ok(await page.locator('.field-error').count() >= 2, 'amount and description are required');
    await page.locator('#expense-amount').fill('25.50');
    await page.getByLabel('What was it?').fill('Flour and butter');
    await page.getByLabel('Store (optional)').fill('Meijer');
    const photo = await page.screenshot();
    await page.locator('#receipt-file').setInputFiles({ name: 'receipt.png', mimeType: 'image/png', buffer: photo });
    await expectText(page.locator('.field-hint[aria-live]'), /^Photo saved \(\d+ KB\)\.$/, 10000);
    await page.locator('img.receipt-img').waitFor();
    await click('button', 'Save expense');
    await expectText(h1(), 'Expenses');
    await page.getByRole('link', { name: /Flour and butter/ }).waitFor();
    await click('link', 'Add an expense');
    await page.locator('#expense-amount').fill('180');
    await page.getByLabel('What was it?').fill('Lumber for the stand');
    await page.getByLabel('Category').selectOption('stand');
    await page.getByLabel('This is a startup cost').check();
    await click('button', 'Save expense');
    await expectText(h1(), 'Expenses');
    await expectText(ledgerValue('Running costs'), '$25.50');
    await expectText(ledgerValue('Startup costs'), '$180.00');
    await shot('07-expenses');
  });

  await step('a second tab sees changes right away', async () => {
    const other = await context.newPage();
    watch(other, 'second tab');
    await other.goto(`${APP}#/expenses`);
    await other.waitForSelector('html[data-ready="1"]');
    await page.bringToFront();
    await click('link', 'Add an expense');
    await page.locator('#expense-amount').fill('5');
    await page.getByLabel('What was it?').fill('Test undo');
    await click('button', 'Save expense');
    await other.bringToFront();
    await other.getByRole('link', { name: /Test undo/ }).waitFor({ timeout: 5000 });
    await page.bringToFront();
    await toastUndo();
    await page.getByText(/^Undid: Added expense: Test undo$/).waitFor();
    await page.getByRole('link', { name: /Test undo/ }).waitFor({ state: 'detached', timeout: 5000 });
    await other.bringToFront();
    await other.getByRole('link', { name: /Test undo/ }).waitFor({ state: 'detached', timeout: 5000 });
    await other.close();
    await page.bringToFront();
  });

  await step('reports add it all up', async () => {
    await click('link', 'Reports');
    await expectText(h1(), 'Reports');
    await expectText(tile('Money in'), '$190.00');
    await expectText(ledgerValue('Payment fees'), '-$1.06');
    await expectText(ledgerValue('Running costs'), '-$25.50');
    // Candle sales were 28 of 194 expected, so 27.42 of the 190 received is taxable, and 6% of that is 1.65.
    await expectText(ledgerValue('Sales tax to set aside'), '-$1.65');
    await expectText(ledgerValue('Profit'), '$161.79');
    await expectText(ledgerValue('Profit after startup costs'), '-$18.21');
    await page.getByRole('rowheader', { name: 'Cinnamon rolls' }).waitFor();
    await shot('08-reports');
    await click('button', 'All time');
    await expectText(page.locator('.period-title'), 'All time');
    await page.getByText('Pick your own dates').click();
    const t = await today();
    await page.getByLabel('From').fill(t);
    await page.getByLabel('To').fill(t);
    await click('button', 'Show');
    await expectText(tile('Money in'), '$190.00');
  });

  await step('sales tax screen and logging a payment', async () => {
    await go('#/tax');
    await expectText(h1(), 'Sales tax');
    await page.locator('input[name="tax-amount"]').fill('1.65');
    await click('button', 'Save payment');
    await page.getByText(/^\$1\.65 for /).waitFor();
  });

  await step('a spreadsheet download', async () => {
    await go('#/export');
    await expectText(h1(), 'Spreadsheets');
    const [dl] = await Promise.all([page.waitForEvent('download'), click('button', 'Sales by day')]);
    csvPath = path.join(SHOTS, dl.suggestedFilename());
    await dl.saveAs(csvPath);
    const csv = await fs.readFile(csvPath, 'utf8');
    assert.ok(csv.startsWith('\uFEFF'), 'CSV starts with a byte order mark for Excel');
    assert.ok(csv.includes('\r\n'), 'CSV uses Windows line ends');
    assert.match(csv, /190\.00/);
  });

  await step('a backup file downloads and checks out', async () => {
    await go('#/backup');
    await expectText(h1(), 'Backup and restore');
    const [dl] = await Promise.all([page.waitForEvent('download'), click('button', 'Save a backup file')]);
    backupPath = path.join(SHOTS, dl.suggestedFilename());
    await dl.saveAs(backupPath);
    assert.match(dl.suggestedFilename(), /^honorstand-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const r = await readBackup(await fs.readFile(backupPath, 'utf8'));
    assert.equal(r.ok, true, r.error);
    assert.equal(r.backup.counts.days, 1);
    assert.equal(r.backup.counts.expenses, 2);
    assert.equal(r.backup.counts.products, 3);
    assert.equal(r.backup.counts.receipts, 1);
    await page.getByText(/^Last backup: /).waitFor();
    const text = await fs.readFile(backupPath, 'utf8');
    const tampered = text.replace('"amountCents":15000', '"amountCents":15100');
    assert.notEqual(tampered, text);
    const bad = await readBackup(tampered);
    assert.equal(bad.ok, false, 'a changed file is refused');
  });

  await step('erase everything needs the typed word', async () => {
    await go('#/erase');
    await click('button', 'Erase everything');
    const dlg = page.getByRole('dialog');
    await dlg.waitFor();
    const ok = dlg.getByRole('button', { name: 'Erase', exact: true });
    assert.equal(await ok.isDisabled(), true);
    await dlg.getByLabel('Type ERASE to confirm').fill('erase');
    assert.equal(await ok.isDisabled(), false);
    await ok.click();
    await expectText(h1(), 'Welcome to HonorStand');
    assert.equal((await appState()).days.length, 0);
  });

  await step('a backup loads on a fresh start', async () => {
    await click('link', 'I have a backup file from another phone');
    await expectText(h1(), 'Load a backup');
    await page.locator('#restore-file').setInputFiles(csvPath);
    await page.getByText('This file was not loaded').waitFor();
    await page.locator('#restore-file').setInputFiles(backupPath);
    await page.getByText('Backup found').waitFor();
    await expectText(ledgerValue('Expenses'), '2');
    await click('button', 'Load this backup');
    await page.getByRole('dialog').getByRole('button', { name: 'Load backup' }).click();
    await expectText(h1(), 'Test Stand');
    await page.getByText('Today is closed').waitFor();
    await expectText(tile('Money in'), '$190.00');
    await go('#/expenses');
    await dismissToast();
    await page.getByRole('link', { name: /Flour and butter/ }).click();
    await page.locator('img.receipt-img').waitFor();
    const w = await page.locator('img.receipt-img').evaluate((img) => (img.complete ? img.naturalWidth : new Promise((r) => { img.onload = () => r(img.naturalWidth); })));
    assert.ok(w > 100, `the receipt photo came back (width ${w})`);
  });

  await step('the erase left a safety copy that can be put back', async () => {
    await go('#/backup');
    await page.getByText('Before erasing everything').waitFor();
    // Loading onto an empty phone makes no copy, because there was nothing to keep.
    assert.equal(await page.getByText('Before loading a backup file').count(), 0);
    await page.getByRole('button', { name: 'Put back' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Put it back' }).click();
    await expectText(h1(), 'Test Stand');
    await page.getByText('Today is closed').waitFor();
    await go('#/backup');
    await page.getByText('Before loading a backup file').waitFor();
    assert.equal((await appState()).expenses.length, 2);
  });

  await step('reopen and close again keeps the counts', async () => {
    await go('#/today');
    await click('button', 'Reopen today');
    await page.getByText('The stand is open').waitFor();
    await click('link', 'Close the day and count up');
    assert.equal(await page.getByLabel('Cinnamon rolls, left in the stand', { exact: true }).inputValue(), '3');
    await click('button', 'Next: count the money');
    assert.equal(await page.locator('input[name="amount-cash"]').inputValue(), '150');
    await click('button', 'Next: check the numbers');
    await expectText(tile('Money in'), '$190.00');
    await page.getByRole('button', { name: /^Close / }).click();
    await page.getByText('Today is closed').waitFor();
  });

  await step('editing a day updates every number', async () => {
    const t = await today();
    await go(`#/day/${t}/edit`);
    await expectText(h1(), /^Edit /);
    await page.locator('input[name="amount-cash"]').fill('154');
    await click('button', 'Save changes');
    await expectText(h1(), /\d{4}$/);
    await expectText(tile('Money in'), '$194.00');
    await expectText(tile('Honor gap'), 'Even');
    await page.getByText('Every item is paid for').waitFor();
    const venmo = (await appState()).days[0].money.find((m) => m.methodId === 'venmo');
    assert.equal(venmo.feeCents, 106, 'an unchanged app payment keeps its fee');
  });

  await step('logging a past day', async () => {
    await go('#/day/new');
    await expectText(h1(), 'Log a past day');
    await page.getByLabel('Cinnamon rolls, new', { exact: true }).fill('5');
    await page.getByLabel('Cinnamon rolls, left at close', { exact: true }).fill('1');
    await page.locator('input[name="amount-cash"]').fill('40');
    await click('button', 'Save this day');
    await expectText(tile('Money in'), '$40.00');
    await expectText(tile('Items sold'), '4');
    await go('#/days');
    assert.equal(await page.locator('.list-item').count(), 2);
  });

  await step('adding an item from a guide link fills in the form', async () => {
    await go('#/product/new?name=Beeswax%20candle&kind=made');
    await expectText(h1(), 'Add an item');
    assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), 'Beeswax candle');
    assert.equal(await page.getByLabel('Made item (not food)').isChecked(), true);
    assert.equal(await page.getByLabel('Charge Michigan sales tax on this item').isChecked(), true);
    await page.locator('input[name="price"]').fill('12');
    await click('button', 'Save item');
    await expectText(h1(), 'Items for sale');
    await page.getByRole('link', { name: 'Beeswax candle' }).waitFor();
    await click('button', 'Move Beeswax candle up');
    await page.waitForFunction(async () => {
      const s = (await import('./js/store.js')).state;
      return s.products.findIndex((p) => p.name === 'Beeswax candle') === 2;
    });
  });

  await step('settings save and check their input', async () => {
    await go('#/settings');
    await page.getByLabel('Honor gap alert level (%)').fill('0');
    await click('button', 'Save settings');
    await expectText(page.locator('.field-error'), 'Use a whole number from 1 to 100.');
    await page.getByLabel('Honor gap alert level (%)').fill('5');
    await click('button', 'Save settings');
    await expectText(h1(), 'More');
    assert.equal((await appState()).settings.gapAlertPct, 5);
  });

  await step('change history lists saves and undoes the last one', async () => {
    await go('#/history');
    await page.getByText('Changed settings').first().waitFor();
    await click('button', 'Undo the last change');
    await page.getByText('Undid: Changed settings').waitFor();
    assert.equal((await appState()).settings.gapAlertPct, 10);
  });

  await step('every screen opens, reads clean, and breaks no security rule', async () => {
    const st = await appState();
    const t = await today();
    const routes = ['/', '/today', '/start', '/restock', '/close', '/days', '/day/new', `/day/${t}`, `/day/${t}/edit`,
      '/expenses', '/expense/new', `/expense/${st.expenses[0].id}`, '/reports', '/tax', '/products', '/product/new',
      `/product/${st.products[0].id}`, '/methods', '/method/new', '/method/venmo', '/settings', '/backup', '/export',
      '/history', '/storage', '/erase', '/help', '/more'];
    for (const r of routes) {
      await go(`#${r}`);
      await page.locator('main h1').first().waitFor();
      await sleep(60);
      const title = (await h1().first().textContent()).trim();
      assert.notEqual(title, 'Something went wrong on this screen', `${r} crashed`);
      assert.notEqual(title, 'Page not found', `${r} was not found`);
      await visibleTextOk(r);
    }
    await go('#/no-such-screen');
    await expectText(h1(), 'Page not found');
    await page.emulateMedia({ colorScheme: 'dark' });
    await go('#/reports');
    await sleep(200);
    await shot('09-reports-dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await go('#/more');
    await shot('10-more');
  });

  await step('practice mode is separate from the real records', async () => {
    await go('#/more');
    await page.getByRole('button', { name: /^Practice mode/ }).click();
    await page.waitForSelector('html[data-ready="1"]');
    await page.locator('.practice-bar').waitFor();
    await expectText(h1(), 'Practice Stand');
    await go('#/reports');
    await click('button', 'All time');
    await page.locator('.chart-plot svg').waitFor();
    const bars = await page.locator('.chart-col').count();
    assert.ok(bars >= 3, `the chart has bars (${bars})`);
    await page.locator('.chart-hit').last().hover();
    await page.locator('.chart-tip:not([hidden])').waitFor();
    await visibleTextOk('practice reports');
    await shot('11-practice-reports');
    await page.getByRole('button', { name: 'Leave practice' }).click();
    await page.waitForSelector('html[data-ready="1"]');
    await expectText(h1(), 'Test Stand');
    assert.equal(await page.locator('.practice-bar').count(), 0);
    assert.equal((await appState()).days.length, 2, 'real records untouched');
  });

  await step('the guide pages search, filter, show the drawings and link into the app', async () => {
    const visible = () => page.locator('.items > li:visible').count();
    await page.goto(`${BASE}guide/items.html`);
    await page.locator('.filters').waitFor();
    assert.equal(await visible(), 100);
    await page.getByLabel('Search the list').fill('candle');
    const some = await visible();
    assert.ok(some > 0 && some < 100, `candle search shows ${some}`);
    await page.getByLabel('Search the list').fill('');
    await page.getByRole('button', { name: /^Cottage foods/ }).click();
    assert.equal(await visible(), 25);
    await page.getByRole('button', { name: /^Made items/ }).click();
    assert.equal(await visible(), 75);
    assert.deepEqual(await page.evaluate(() => window.__csp), [], 'items page security policy');
    await page.getByRole('link', { name: 'Add to my items in the app' }).first().click();
    await page.waitForSelector('html[data-ready="1"]');
    await expectText(h1(), 'Add an item');
    assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), 'Soy jar candles');
    assert.equal(await page.getByLabel('Made item (not food)').isChecked(), true);
    await page.goto(`${BASE}guide/stand.html`);
    assert.equal(await page.locator('svg.drawing').count(), 11);
    assert.deepEqual(await page.evaluate(() => window.__csp), [], 'stand page security policy');
    for (const p of ['', 'guide/permission.html', 'guide/money.html', 'guide/run.html']) {
      await page.goto(`${BASE}${p}`);
      assert.equal(await page.locator('h1').count(), 1, `${p || 'home'} has one heading`);
      assert.deepEqual(await page.evaluate(() => window.__csp), [], `${p || 'home'} security policy`);
    }
    await page.goto(`${APP}#/today`);
    await page.waitForSelector('html[data-ready="1"]');
  });

  await step('no console errors and no security policy violations', async () => {
    const csp = await page.evaluate(() => window.__csp);
    assert.deepEqual(csp, [], 'security policy violations');
    assert.deepEqual(problems, [], 'console errors');
  });

  await step('it works with no internet once opened', async () => {
    const swExists = await fs.stat(path.join(ROOT, 'sw.js')).then(() => true, () => false);
    assert.ok(swExists, 'sw.js exists (run node tools/build.mjs)');
    await page.goto(`${APP}#/today`);
    await page.waitForSelector('html[data-ready="1"]');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 10000 });
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('html[data-ready="1"]');
    await expectText(h1(), 'Test Stand');
    await page.goto(`${BASE}guide/money.html`);
    await page.locator('h1').first().waitFor();
    await page.goto(`${BASE}`);
    await page.locator('h1').first().waitFor();
    await context.setOffline(false);
  });

  await step('a brand new phone can start in practice mode and leave it', async () => {
    const ctx = await newContext();
    page = await ctx.newPage();
    watch(page, 'fresh');
    await page.goto(APP);
    await page.waitForSelector('html[data-ready="1"]');
    await click('button', 'Try practice mode first');
    await page.waitForSelector('html[data-ready="1"]');
    await page.locator('.practice-bar').waitFor();
    await expectText(h1(), 'Practice Stand');
    await page.getByRole('button', { name: 'Leave practice' }).click();
    await page.waitForSelector('html[data-ready="1"]');
    await expectText(h1(), 'Welcome to HonorStand');
    assert.deepEqual(problems, [], 'console errors');
    await ctx.close();
  });
} catch {
  // The failing step already printed what went wrong.
} finally {
  await browser.close();
  server.close();
  console.log(`\n${passed} passed, ${failed} failed. Screenshots: ${SHOTS}`);
  process.exitCode = failed ? 1 : 0;
}

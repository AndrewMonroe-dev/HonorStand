// The app's records in memory, plus every operation that changes them.
// Each operation checks its input, saves through db.commit (one transaction with its undo record),
// reloads, and tells the screens to redraw. Other open tabs are told too.

import * as db from './db.js';
import { UserError } from './db.js';
import {
  DEFAULT_SETTINGS, defaultMethods, newId, settingsErrors, productErrors, methodErrors, dayErrors, expenseErrors, taxPaymentErrors,
} from './model.js';
import { lastLeftovers, lineOut } from './calc.js';
import { estimateFee } from './money.js';
import { formatDate, todayISO } from './dates.js';
import { makeBackup, readBackup, toRecords } from './backup.js';
import { makePracticeData } from './practice.js';

export { UserError };
export const APP_VERSION = '1.0.0';

export const state = {
  ready: false,
  practice: false,
  settings: null,
  meta: null,
  backupAt: null,
  products: [],
  methods: [],
  days: [],
  expenses: [],
  taxPayments: [],
  receiptIds: new Set(),
};

const listeners = new Set();
let channel = null;

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn(state);
}

const bySort = (a, b) => a.sort - b.sort || a.name.localeCompare(b.name);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const clone = (v) => structuredClone(v);
const now = () => new Date().toISOString();

function check(errors) {
  if (errors.length) throw new UserError(errors[0]);
}

export async function reload() {
  const [kv, products, methods, days, expenses, taxPayments, receiptIds] = await Promise.all([
    db.getAll('kv'), db.getAll('products'), db.getAll('methods'), db.getAll('days'),
    db.getAll('expenses'), db.getAll('taxPayments'), db.getAllKeys('receipts'),
  ]);
  const kvMap = new Map(kv.map((r) => [r.k, r.v]));
  state.settings = kvMap.has('settings') ? { ...DEFAULT_SETTINGS, ...kvMap.get('settings') } : null;
  state.meta = kvMap.get('meta') || null;
  state.backupAt = kvMap.has('backup') ? kvMap.get('backup').at : null;
  state.products = products.sort(bySort);
  state.methods = methods.sort(bySort);
  state.days = days.sort(byDate);
  state.expenses = expenses.sort((a, b) => byDate(b, a));
  state.taxPayments = taxPayments.sort((a, b) => byDate(b, a));
  state.receiptIds = new Set(receiptIds);
}

async function save(label, changes, opts) {
  await db.commit(label, changes, opts);
  await refresh();
}

async function refresh() {
  await reload();
  emit();
  if (channel) channel.postMessage('changed');
}

export async function init() {
  state.practice = db.isPractice();
  await db.openDb();
  await reload();
  if (state.practice && !state.settings) {
    await db.replaceAll(makePracticeData(todayISO()));
    await reload();
  }
  if ('BroadcastChannel' in globalThis) {
    channel = new BroadcastChannel(`honorstand:${db.currentDbName()}`);
    channel.onmessage = async () => {
      await reload();
      emit();
    };
  }
  state.ready = true;
  housekeeping().catch(() => {});
}

// Keep the undo list to its last 500 changes and drop receipt photos nothing points to.
async function housekeeping() {
  await db.pruneHistory(500);
  const refs = await db.receiptRefs();
  const keys = await db.getAllKeys('receipts');
  for (const k of keys) if (!refs.has(k)) await db.delRaw('receipts', k);
  state.receiptIds = new Set(await db.getAllKeys('receipts'));
}

export const isSetUp = () => state.settings !== null;
export const hasData = () => state.days.length > 0 || state.expenses.length > 0 || state.products.length > 0;
export const activeProducts = () => state.products.filter((p) => p.active);
export const activeMethods = () => state.methods.filter((m) => m.active);
export const openDay = () => state.days.find((d) => d.status === 'open') || null;
export const dayOn = (date) => state.days.find((d) => d.date === date) || null;
export const productById = (id) => state.products.find((p) => p.id === id) || null;
export const methodById = (id) => state.methods.find((m) => m.id === id) || null;

const nextSort = (list) => list.reduce((m, x) => Math.max(m, x.sort + 1), 0);

// ---------- Setup ----------

export async function setup({ standName, methodIds, taxRegistered, products }) {
  const settings = { ...DEFAULT_SETTINGS, standName: standName.trim(), taxRegistered };
  check(settingsErrors(settings));
  const methods = defaultMethods().map((m) => ({ ...m, active: methodIds.includes(m.id) }));
  if (!methods.some((m) => m.active)) throw new UserError('Pick at least one way people can pay.');
  const names = new Set();
  const prods = products.map((p, i) => {
    const rec = { id: newId(), name: p.name.trim(), kind: p.kind, priceCents: p.priceCents, taxable: p.kind === 'made', active: true, costCents: null, sort: i };
    check(productErrors(rec));
    const key = rec.name.toLowerCase();
    if (names.has(key)) throw new UserError(`${rec.name} is listed twice.`);
    names.add(key);
    return rec;
  });
  await save('Set up the stand', [
    { store: 'kv', key: 'settings', after: { k: 'settings', v: settings } },
    { store: 'kv', key: 'meta', after: { k: 'meta', v: { createdAt: now() } } },
    ...methods.map((m) => ({ store: 'methods', key: m.id, after: m })),
    ...prods.map((p) => ({ store: 'products', key: p.id, after: p })),
  ], { record: false });
}

export async function saveSettings(patch) {
  const settings = { ...state.settings, ...patch };
  check(settingsErrors(settings));
  await save('Changed settings', [{ store: 'kv', key: 'settings', after: { k: 'settings', v: settings } }]);
}

// ---------- Items for sale ----------

export async function saveProduct(input) {
  const existing = input.id ? productById(input.id) : null;
  const p = {
    id: existing ? existing.id : newId(),
    name: String(input.name || '').trim(),
    kind: input.kind,
    priceCents: input.priceCents,
    taxable: input.taxable,
    active: input.active,
    costCents: input.costCents ?? null,
    sort: existing ? existing.sort : nextSort(state.products),
  };
  check(productErrors(p));
  const clash = state.products.find((x) => x.id !== p.id && x.name.toLowerCase() === p.name.toLowerCase());
  if (clash) throw new UserError(`You already have an item called ${clash.name}.`);
  await save(existing ? `Changed ${p.name}` : `Added ${p.name}`, [{ store: 'products', key: p.id, after: p }]);
  return p;
}

export const productUsed = (id) => state.days.some((d) => d.lines.some((l) => l.productId === id));

export async function deleteProduct(id) {
  const p = productById(id);
  if (!p) return;
  if (productUsed(id)) throw new UserError(`${p.name} is part of past days, so it can't be deleted. Turn off "On sale" instead.`);
  await save(`Deleted ${p.name}`, [{ store: 'products', key: id, after: null }]);
}

async function move(storeName, list, id, delta, label) {
  const order = [...list];
  const i = order.findIndex((x) => x.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= order.length) return;
  [order[i], order[j]] = [order[j], order[i]];
  const changes = [];
  order.forEach((x, k) => {
    if (x.sort !== k) changes.push({ store: storeName, key: x.id, after: { ...x, sort: k } });
  });
  await save(label, changes);
}

export const moveProduct = (id, delta) => move('products', state.products, id, delta, 'Changed the order of items');

// ---------- Payment methods ----------

export async function saveMethod(input) {
  const existing = input.id ? methodById(input.id) : null;
  const m = {
    id: existing ? existing.id : newId(),
    name: String(input.name || '').trim(),
    kind: input.kind,
    bps: input.bps,
    fixedCents: input.fixedCents,
    active: input.active,
    sort: existing ? existing.sort : nextSort(state.methods),
  };
  check(methodErrors(m));
  const clash = state.methods.find((x) => x.id !== m.id && x.name.toLowerCase() === m.name.toLowerCase());
  if (clash) throw new UserError(`You already have a payment method called ${clash.name}.`);
  if (!m.active && !state.methods.some((x) => x.id !== m.id && x.active)) throw new UserError('Keep at least one payment method in use.');
  await save(existing ? `Changed ${m.name}` : `Added ${m.name}`, [{ store: 'methods', key: m.id, after: m }]);
  return m;
}

export const methodUsed = (id) => state.days.some((d) => d.money.some((m) => m.methodId === id));

export async function deleteMethod(id) {
  const m = methodById(id);
  if (!m) return;
  if (methodUsed(id)) throw new UserError(`${m.name} is part of past days, so it can't be deleted. Turn off "In use" instead.`);
  if (!state.methods.some((x) => x.id !== id && x.active)) throw new UserError('Keep at least one payment method in use.');
  await save(`Deleted ${m.name}`, [{ store: 'methods', key: id, after: null }]);
}

export const moveMethod = (id, delta) => move('methods', state.methods, id, delta, 'Changed the order of payment methods');

// ---------- Days ----------

function snapshotLine(p, prevLeft) {
  return {
    productId: p.id, name: p.name, kind: p.kind, taxable: p.taxable, priceCents: p.priceCents,
    prevLeft: prevLeft ?? null, kept: 0, fresh: 0, added: 0, left: null, pulled: 0,
  };
}

// rows: [{ productId, kept, fresh }]
export async function startDay(date, rows) {
  const open = openDay();
  if (open) throw new UserError(`${formatDate(open.date)} is still open. Close it before starting a new day.`);
  if (dayOn(date)) throw new UserError(`${formatDate(date)} already has a record. Reopen it from the Today screen to keep selling.`);
  const prev = lastLeftovers(state.days, date);
  const lines = [];
  for (const r of rows) {
    if (r.kept + r.fresh <= 0) continue;
    const p = productById(r.productId);
    if (!p) continue;
    lines.push({ ...snapshotLine(p, prev.left.get(p.id)), kept: r.kept, fresh: r.fresh });
  }
  if (!lines.length) throw new UserError('Put out at least one item to start the day.');
  const day = { date, status: 'open', openedAt: now(), closedAt: null, note: '', lines, money: [] };
  check(dayErrors(day));
  await save(`Started ${formatDate(date)}`, [{ store: 'days', key: date, after: day }]);
}

// adds: [{ productId, n }]
export async function restock(date, adds) {
  const current = dayOn(date);
  if (!current || current.status !== 'open') throw new UserError('That day is not open.');
  const day = clone(current);
  let total = 0;
  for (const a of adds) {
    if (a.n <= 0) continue;
    total += a.n;
    const line = day.lines.find((l) => l.productId === a.productId);
    if (line) {
      line.added += a.n;
    } else {
      const p = productById(a.productId);
      if (!p) continue;
      day.lines.push({ ...snapshotLine(p, null), added: a.n });
    }
  }
  if (!total) throw new UserError('Enter how many you added for at least one item.');
  check(dayErrors(day));
  await save(`Added ${total} ${total === 1 ? 'item' : 'items'} to ${formatDate(date)}`, [{ store: 'days', key: date, after: day }]);
}

// Turn what was typed into stored money entries. feeCents null means "estimate it from the method's fees".
// feeAuto: true with a feeCents keeps an earlier estimate unchanged.
export function buildMoney(entries) {
  const out = [];
  for (const e of entries) {
    const m = methodById(e.methodId);
    if (!m) continue;
    if (e.amountCents <= 0 && !e.count) continue;
    const estimate = e.feeCents === null || e.feeCents === undefined;
    out.push({
      methodId: m.id, name: m.name, amountCents: e.amountCents, count: e.count || 0,
      feeCents: estimate ? estimateFee(e.amountCents, m.bps, m.fixedCents, e.count || 0) : e.feeCents,
      feeAuto: estimate || e.feeAuto === true,
    });
  }
  return out;
}

// counts: { [productId]: { left, pulled } }
export function previewClose(date, counts, moneyEntries, note = '') {
  const current = dayOn(date);
  if (!current) throw new UserError('That day was not found.');
  const day = clone(current);
  for (const l of day.lines) {
    const c = counts[l.productId];
    l.left = c ? c.left : null;
    l.pulled = c ? c.pulled : 0;
  }
  day.money = buildMoney(moneyEntries);
  day.note = note;
  day.status = 'closed';
  day.closedAt = now();
  return day;
}

export async function closeDay(date, counts, moneyEntries, note) {
  const day = previewClose(date, counts, moneyEntries, note);
  check(dayErrors(day));
  await save(`Closed ${formatDate(date)}`, [{ store: 'days', key: date, after: day }]);
}

export async function reopenDay(date) {
  const current = dayOn(date);
  if (!current || current.status !== 'closed') return;
  const open = openDay();
  if (open) throw new UserError(`${formatDate(open.date)} is open. Close it before reopening another day.`);
  const day = { ...clone(current), status: 'open', closedAt: null };
  await save(`Reopened ${formatDate(date)}`, [{ store: 'days', key: date, after: day }]);
}

export async function saveDay(day, { isNew = false } = {}) {
  check(dayErrors(day));
  if (isNew && dayOn(day.date)) throw new UserError(`${formatDate(day.date)} already has a record. Open it from All days to change it.`);
  if (day.status === 'open') {
    const open = openDay();
    if (open && open.date !== day.date) throw new UserError(`${formatDate(open.date)} is already open.`);
  }
  if (!day.lines.some((l) => lineOut(l) > 0) && !day.money.length) throw new UserError('Add at least one item or one payment.');
  await save(isNew ? `Logged ${formatDate(day.date)}` : `Edited ${formatDate(day.date)}`, [{ store: 'days', key: day.date, after: day }]);
}

export async function deleteDay(date) {
  if (!dayOn(date)) return;
  await save(`Deleted ${formatDate(date)}`, [{ store: 'days', key: date, after: null }]);
}

// ---------- Expenses and receipts ----------

export async function saveExpense(input) {
  const existing = input.id ? state.expenses.find((x) => x.id === input.id) : null;
  const x = {
    id: existing ? existing.id : newId(),
    date: input.date,
    amountCents: input.amountCents,
    category: input.category,
    what: String(input.what || '').trim(),
    vendor: String(input.vendor || '').trim(),
    startup: input.startup,
    receiptId: input.receiptId || null,
  };
  check(expenseErrors(x));
  await save(existing ? `Changed expense: ${x.what}` : `Added expense: ${x.what}`, [{ store: 'expenses', key: x.id, after: x }]);
  return x;
}

export async function deleteExpense(id) {
  const x = state.expenses.find((e) => e.id === id);
  if (!x) return;
  await save(`Deleted expense: ${x.what}`, [{ store: 'expenses', key: id, after: null }]);
}

export async function addReceipt({ data, type, w, h }) {
  const id = newId();
  await db.putRaw('receipts', { id, type, w, h, bytes: data.byteLength, data });
  state.receiptIds.add(id);
  return id;
}

export async function receiptUrl(id) {
  if (!id) return null;
  const r = await db.getOne('receipts', id);
  if (!r) return null;
  return URL.createObjectURL(new Blob([r.data], { type: r.type }));
}

// ---------- Sales tax payments ----------

export async function saveTaxPayment(input) {
  const t = { id: newId(), date: input.date, periodKey: input.periodKey, amountCents: input.amountCents, note: String(input.note || '').trim() };
  check(taxPaymentErrors(t));
  await save('Logged a sales tax payment', [{ store: 'taxPayments', key: t.id, after: t }]);
}

export async function deleteTaxPayment(id) {
  await save('Deleted a sales tax payment', [{ store: 'taxPayments', key: id, after: null }]);
}

// ---------- Undo and history ----------

export async function undo() {
  const r = await db.undoLatest();
  await refresh();
  return r.label;
}

export const history = (limit) => db.historyList(limit);

// ---------- Backups, safety copies, erase ----------

export async function buildBackup({ includeReceipts = true } = {}) {
  return makeBackup(await db.readAllData(), { appVersion: APP_VERSION, includeReceipts });
}

export async function markBackedUp() {
  await db.putRaw('kv', { k: 'backup', v: { at: now() } });
  await refresh();
}

async function safetyCopy(reason) {
  if (!hasData()) return;
  const b = await buildBackup({ includeReceipts: true });
  await db.putRaw('snapshots', { id: newId(), at: now(), reason, counts: b.counts, firstDay: b.firstDay, lastDay: b.lastDay, json: JSON.stringify(b) });
  const all = (await db.getAll('snapshots')).sort((a, b2) => (a.at < b2.at ? 1 : -1));
  for (const old of all.slice(3)) await db.delRaw('snapshots', old.id);
}

export async function listSafetyCopies() {
  const all = await db.getAll('snapshots');
  return all
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map(({ id, at, reason, counts, firstDay, lastDay }) => ({ id, at, reason, counts, firstDay, lastDay }));
}

export async function restoreBackup(backup) {
  await safetyCopy('Before loading a backup file');
  await db.replaceAll(toRecords(backup.data));
  await db.putRaw('kv', { k: 'backup', v: { at: backup.exportedAt } });
  await refresh();
}

export async function restoreSafetyCopy(id) {
  const snap = await db.getOne('snapshots', id);
  if (!snap) throw new UserError('That safety copy is gone.');
  const r = await readBackup(snap.json);
  if (!r.ok) throw new UserError(r.error);
  await restoreBackup(r.backup);
}

export async function eraseEverything() {
  await safetyCopy('Before erasing everything');
  await db.clearData();
  await refresh();
}

// ---------- Practice mode ----------

// Both switches reload the app on the Today screen, so she lands on the stand she switched to.
function reloadToToday() {
  location.replace(`${location.pathname}${location.search}#/today`);
  location.reload();
}

export function enterPractice() {
  localStorage.setItem(db.MODE_KEY, 'practice');
  reloadToToday();
}

export async function leavePractice() {
  db.closeDb();
  await db.dropDb(db.PRACTICE_DB);
  localStorage.removeItem(db.MODE_KEY);
  reloadToToday();
}

// ---------- Storage protection ----------

export async function storageStatus() {
  const s = navigator.storage;
  const out = { persisted: null, usage: null, quota: null };
  if (!s) return out;
  try {
    if (s.persisted) out.persisted = await s.persisted();
    if (s.estimate) {
      const e = await s.estimate();
      out.usage = e.usage ?? null;
      out.quota = e.quota ?? null;
    }
  } catch {
    // Some browsers refuse these calls in private windows.
  }
  return out;
}

export async function askToPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist();
  } catch {
    // ignore
  }
  return false;
}

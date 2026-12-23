// IndexedDB storage. Every record lives only in this browser on this device.
// Writes go through commit(), which saves the change and its undo record in one transaction:
// either all of it lands or none of it does.

import { stableStringify } from './backup.js';

export const DB_VERSION = 1;
export const MODE_KEY = 'honorstand-mode';
export const REAL_DB = 'honorstand';
export const PRACTICE_DB = 'honorstand-practice';
export const DATA_STORES = ['kv', 'products', 'methods', 'days', 'expenses', 'taxPayments', 'receipts'];

const STORES = {
  kv: { keyPath: 'k' },
  products: { keyPath: 'id' },
  methods: { keyPath: 'id' },
  days: { keyPath: 'date' },
  expenses: { keyPath: 'id' },
  receipts: { keyPath: 'id' },
  taxPayments: { keyPath: 'id' },
  history: { keyPath: 'seq', autoIncrement: true },
  snapshots: { keyPath: 'id' },
};

export class UserError extends Error {}

let db = null;

export function isPractice() {
  try {
    return localStorage.getItem(MODE_KEY) === 'practice';
  } catch {
    return false;
  }
}

export const currentDbName = () => (isPractice() ? PRACTICE_DB : REAL_DB);

function friendly(err) {
  if (err instanceof UserError) return err;
  if (err && err.name === 'QuotaExceededError') {
    return new UserError('This phone is out of space for HonorStand. Free up storage or remove some receipt photos, then try again.');
  }
  return new UserError('The save did not finish, so nothing changed. Try again.');
}

export function openDb(name = currentDbName()) {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) {
      reject(new UserError('This browser cannot store records. Open HonorStand in Safari or Chrome.'));
      return;
    }
    const req = indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const [store, def] of Object.entries(STORES)) {
        if (!d.objectStoreNames.contains(store)) d.createObjectStore(store, def);
      }
    };
    req.onsuccess = () => {
      db = req.result;
      db.onversionchange = () => {
        db.close();
        location.reload();
      };
      resolve(db);
    };
    req.onerror = () => reject(new UserError('HonorStand could not open its records on this phone. Close other HonorStand tabs and reload.'));
    req.onblocked = () => reject(new UserError('Close other HonorStand tabs, then reload this one.'));
  });
}

export function closeDb() {
  if (db) db.close();
  db = null;
}

export function dropDb(name) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    req.onblocked = () => resolve();
  });
}

function request(r) {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function finished(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(friendly(tx.error));
    tx.onabort = () => reject(friendly(tx.error));
  });
}

export const getAll = (store) => request(db.transaction(store).objectStore(store).getAll());
export const getAllKeys = (store) => request(db.transaction(store).objectStore(store).getAllKeys());
export const getOne = (store, key) => request(db.transaction(store).objectStore(store).get(key));

export async function putRaw(store, value) {
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value);
  await finished(tx);
}

export async function delRaw(store, key) {
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  await finished(tx);
}

// changes: [{ store, key, after }] where after === null deletes the record.
export function commit(label, changes, { record = true } = {}) {
  if (!changes.length) return Promise.resolve([]);
  return new Promise((resolve, reject) => {
    const stores = [...new Set(changes.map((c) => c.store))];
    if (record) stores.push('history');
    let tx;
    try {
      tx = db.transaction(stores, 'readwrite');
    } catch (err) {
      reject(friendly(err));
      return;
    }
    const entries = new Array(changes.length);
    let pending = changes.length;
    changes.forEach((c, i) => {
      const st = tx.objectStore(c.store);
      const g = st.get(c.key);
      g.onsuccess = () => {
        entries[i] = { store: c.store, key: c.key, before: g.result ?? null, after: c.after ?? null };
        if (c.after === null || c.after === undefined) st.delete(c.key);
        else st.put(c.after);
        pending -= 1;
        if (pending === 0 && record) {
          tx.objectStore('history').add({ at: new Date().toISOString(), label, changes: entries, undone: false });
        }
      };
    });
    tx.oncomplete = () => resolve(entries);
    tx.onerror = () => reject(friendly(tx.error));
    tx.onabort = () => reject(friendly(tx.error));
  });
}

function latestUndoable() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('history');
    const cur = tx.objectStore('history').openCursor(null, 'prev');
    let found = null;
    cur.onsuccess = () => {
      const c = cur.result;
      if (!c) return;
      if (!c.value.undone) {
        found = c.value;
        return;
      }
      c.continue();
    };
    tx.oncomplete = () => resolve(found);
    tx.onerror = () => reject(friendly(tx.error));
  });
}

// Undo the newest change that hasn't been undone. Refuses if the records moved on since.
export async function undoLatest() {
  const entry = await latestUndoable();
  if (!entry) throw new UserError('There is nothing left to undo.');
  return new Promise((resolve, reject) => {
    const stores = [...new Set(entry.changes.map((c) => c.store)), 'history'];
    const tx = db.transaction(stores, 'readwrite');
    let matches = true;
    let pending = entry.changes.length;
    for (const c of entry.changes) {
      const g = tx.objectStore(c.store).get(c.key);
      g.onsuccess = () => {
        if (stableStringify(g.result ?? null) !== stableStringify(c.after ?? null)) matches = false;
        pending -= 1;
        if (pending > 0) return;
        if (!matches) {
          tx.abort();
          return;
        }
        for (const ch of entry.changes) {
          const st = tx.objectStore(ch.store);
          if (ch.before === null) st.delete(ch.key);
          else st.put(ch.before);
        }
        tx.objectStore('history').put({ ...entry, undone: true, undoneAt: new Date().toISOString() });
      };
    }
    tx.oncomplete = () => resolve({ label: entry.label });
    tx.onerror = () => {};
    tx.onabort = () => reject(matches
      ? friendly(tx.error)
      : new UserError(`"${entry.label}" was changed again afterward, so it can't be undone safely. Fix it by editing instead.`));
  });
}

export function historyList(limit = 50) {
  return new Promise((resolve, reject) => {
    const out = [];
    const tx = db.transaction('history');
    const cur = tx.objectStore('history').openCursor(null, 'prev');
    cur.onsuccess = () => {
      const c = cur.result;
      if (!c || out.length >= limit) return;
      out.push({ seq: c.value.seq, at: c.value.at, label: c.value.label, undone: c.value.undone, undoneAt: c.value.undoneAt || null });
      c.continue();
    };
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
  });
}

export async function pruneHistory(keep = 500) {
  const keys = await getAllKeys('history');
  if (keys.length <= keep) return 0;
  const tx = db.transaction('history', 'readwrite');
  const st = tx.objectStore('history');
  const drop = keys.slice(0, keys.length - keep);
  for (const k of drop) st.delete(k);
  await finished(tx);
  return drop.length;
}

// Receipt ids that any expense or any undo record still points at.
export function receiptRefs() {
  return new Promise((resolve, reject) => {
    const refs = new Set();
    const tx = db.transaction(['expenses', 'history']);
    tx.objectStore('expenses').openCursor().onsuccess = (ev) => {
      const c = ev.target.result;
      if (!c) return;
      if (c.value.receiptId) refs.add(c.value.receiptId);
      c.continue();
    };
    tx.objectStore('history').openCursor().onsuccess = (ev) => {
      const c = ev.target.result;
      if (!c) return;
      for (const ch of c.value.changes) {
        if (ch.store !== 'expenses') continue;
        if (ch.before && ch.before.receiptId) refs.add(ch.before.receiptId);
        if (ch.after && ch.after.receiptId) refs.add(ch.after.receiptId);
      }
      c.continue();
    };
    tx.oncomplete = () => resolve(refs);
    tx.onerror = () => reject(tx.error);
  });
}

// Replace every data record at once, used by restore. Undo history is cleared because it no longer matches.
export async function replaceAll(data) {
  const names = [...DATA_STORES, 'history'];
  const tx = db.transaction(names, 'readwrite');
  for (const n of names) tx.objectStore(n).clear();
  for (const n of DATA_STORES) for (const rec of data[n] || []) tx.objectStore(n).put(rec);
  await finished(tx);
}

export async function clearData() {
  const names = [...DATA_STORES, 'history'];
  const tx = db.transaction(names, 'readwrite');
  for (const n of names) tx.objectStore(n).clear();
  await finished(tx);
}

export async function readAllData() {
  const out = {};
  const tx = db.transaction(DATA_STORES);
  for (const n of DATA_STORES) {
    tx.objectStore(n).getAll().onsuccess = (ev) => {
      out[n] = ev.target.result;
    };
  }
  await finished(tx);
  return out;
}

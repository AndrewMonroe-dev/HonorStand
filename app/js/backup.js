// Backup files: one JSON file holding every record, with a SHA-256 check code so a damaged
// or edited file is refused instead of half-loaded.

import {
  settingsErrors, productErrors, methodErrors, dayErrors, expenseErrors, taxPaymentErrors, receiptErrors,
} from './model.js';

export const APP_NAME = 'HonorStand';
export const BACKUP_FORMAT = 1;
export const DATA_STORES = ['kv', 'products', 'methods', 'days', 'expenses', 'taxPayments', 'receipts'];
export const STORE_KEYS = { kv: 'k', products: 'id', methods: 'id', days: 'date', expenses: 'id', taxPayments: 'id', receipts: 'id' };
const KV_KEYS = ['settings', 'meta'];

const fail = (error) => ({ ok: false, error });

// JSON with object keys sorted at every level, so the same data always gives the same text.
export function stableStringify(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? 'null' : stableStringify(x))).join(',')}]`;
  const keys = Object.keys(v).filter((k) => v[k] !== undefined).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`).join(',')}}`;
}

export async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function b64ToBuf(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i);
  return out.buffer;
}

// raw: { kv, products, methods, days, expenses, taxPayments, receipts } exactly as stored.
export async function makeBackup(raw, { appVersion = '', exportedAt = new Date().toISOString(), includeReceipts = true } = {}) {
  const data = {
    kv: raw.kv.filter((r) => KV_KEYS.includes(r.k)),
    products: raw.products,
    methods: raw.methods,
    days: raw.days,
    expenses: raw.expenses,
    taxPayments: raw.taxPayments,
    receipts: includeReceipts ? raw.receipts.map((r) => ({ id: r.id, type: r.type, w: r.w, h: r.h, b64: bufToB64(r.data) })) : [],
  };
  const dates = data.days.map((d) => d.date).sort();
  const settings = data.kv.find((r) => r.k === 'settings');
  return {
    app: APP_NAME,
    format: BACKUP_FORMAT,
    appVersion,
    exportedAt,
    standName: settings && settings.v ? settings.v.standName : '',
    counts: Object.fromEntries(DATA_STORES.map((s) => [s, data[s].length])),
    firstDay: dates[0] || null,
    lastDay: dates[dates.length - 1] || null,
    receiptsIncluded: includeReceipts,
    checksum: await sha256Hex(stableStringify(data)),
    data,
  };
}

export function validateData(data) {
  const errors = [];
  for (const store of DATA_STORES) {
    const keys = new Set();
    for (const rec of data[store]) {
      const key = rec && rec[STORE_KEYS[store]];
      if (keys.has(key)) errors.push(`Two ${store} records share the key ${key}.`);
      keys.add(key);
    }
  }
  const settings = data.kv.find((r) => r && r.k === 'settings');
  if (!settings) errors.push('Settings are missing.');
  else errors.push(...settingsErrors(settings.v));
  for (const r of data.kv) if (!r || !KV_KEYS.includes(r.k)) errors.push('Unknown saved setting.');
  for (const p of data.products) errors.push(...productErrors(p));
  for (const m of data.methods) errors.push(...methodErrors(m));
  for (const d of data.days) errors.push(...dayErrors(d));
  for (const x of data.expenses) errors.push(...expenseErrors(x));
  for (const t of data.taxPayments) errors.push(...taxPaymentErrors(t));
  for (const r of data.receipts) {
    errors.push(...receiptErrors(r));
    if (typeof r.b64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(r.b64)) errors.push('A receipt photo is damaged.');
  }
  return errors;
}

export async function readBackup(text) {
  let b;
  try {
    b = JSON.parse(text);
  } catch {
    return fail('This file is not an HonorStand backup. It could not be read.');
  }
  if (!b || typeof b !== 'object' || b.app !== APP_NAME || !b.data || typeof b.data !== 'object') {
    return fail('This file is not an HonorStand backup.');
  }
  if (typeof b.format !== 'number' || b.format > BACKUP_FORMAT) {
    return fail('This backup was made by a newer version of HonorStand. Close and reopen the app to update it, then try again.');
  }
  for (const s of DATA_STORES) if (!Array.isArray(b.data[s])) return fail('This backup is missing part of its data.');
  if ((await sha256Hex(stableStringify(b.data))) !== b.checksum) {
    return fail('This backup file was changed or damaged after it was saved. Its check code does not match, so nothing was loaded.');
  }
  const errors = validateData(b.data);
  if (errors.length) return fail(`This backup has records that are not valid, so nothing was loaded. ${errors.slice(0, 3).join(' ')}`);
  return { ok: true, backup: b };
}

// Turn checked backup data into records ready to store.
export function toRecords(data) {
  return {
    ...data,
    receipts: data.receipts.map((r) => {
      const buf = b64ToBuf(r.b64);
      return { id: r.id, type: r.type, w: r.w, h: r.h, bytes: buf.byteLength, data: buf };
    }),
  };
}

export function backupFileName(date) {
  return `honorstand-backup-${date}.json`;
}

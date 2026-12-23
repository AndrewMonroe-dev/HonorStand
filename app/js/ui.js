// Small DOM toolkit. Text always goes in through textContent, never innerHTML,
// so nothing typed into the app can ever run as code.

import { UserError } from './db.js';

let uidCounter = 0;
export const uid = (prefix = 'f') => `${prefix}-${(uidCounter += 1)}`;

const PROPS = new Set(['value', 'checked', 'disabled', 'selected', 'hidden', 'readOnly', 'required', 'open', 'multiple']);

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false || c === true) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on')) {
        if (typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, children);
  return el;
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs, ...children) {
  const el = document.createElementNS(SVGNS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, String(v));
  append(el, children);
  return el;
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

export function go(hash) {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}

// ---------- Layout pieces ----------

export function screen({ title, sub, back, children = [], wide = false }) {
  return h('section', { class: `screen${wide ? ' screen-wide' : ''}` },
    h('header', { class: 'screen-head' },
      back ? h('a', { class: 'back', href: back }, h('span', { 'aria-hidden': 'true' }, '\u2039 '), 'Back') : null,
      h('h1', { tabindex: '-1' }, title),
      sub ? h('p', { class: 'lede' }, sub) : null),
    ...children);
}

export function card(title, ...children) {
  return h('section', { class: 'card' }, title ? h('h2', { class: 'card-title' }, title) : null, ...children);
}

const ICONS = { info: 'i', good: '\u2713', warn: '!', bad: '!' };

export function banner(tone, title, body, ...actions) {
  return h('div', { class: `banner banner-${tone}`, role: tone === 'bad' ? 'alert' : 'status' },
    h('span', { class: 'banner-icon', 'aria-hidden': 'true' }, ICONS[tone] || 'i'),
    h('div', { class: 'banner-body' },
      title ? h('p', { class: 'banner-title' }, title) : null,
      body ? h('p', null, body) : null,
      actions.length ? h('div', { class: 'btn-row' }, ...actions) : null));
}

export function button(label, { kind = 'secondary', onClick, type = 'button', block = false, small = false, disabled = false, attrs = {} } = {}) {
  return h('button', {
    type, class: `btn btn-${kind}${block ? ' btn-block' : ''}${small ? ' btn-small' : ''}`, onclick: onClick, disabled, ...attrs,
  }, label);
}

export function linkButton(label, href, { kind = 'secondary', block = false, small = false } = {}) {
  return h('a', { href, class: `btn btn-${kind}${block ? ' btn-block' : ''}${small ? ' btn-small' : ''}` }, label);
}

export function tag(text, tone = 'plain') {
  return h('span', { class: `tag tag-${tone}` }, text);
}

export function tiles(list) {
  return h('div', { class: 'tiles' }, list.map((t) => h('div', { class: `tile${t.tone ? ` tile-${t.tone}` : ''}` },
    h('p', { class: 'tile-label' }, t.label),
    h('p', { class: 'tile-value' }, t.value),
    t.sub ? h('p', { class: 'tile-sub' }, t.icon ? h('span', { class: 'tile-icon', 'aria-hidden': 'true' }, t.icon) : null, t.sub) : null)));
}

// rows: [label, value, opts] where opts: { strong, minus, tone, sub }
export function ledger(rows) {
  return h('dl', { class: 'ledger' }, rows.filter(Boolean).map(([label, value, o = {}]) => h('div', { class: `ledger-row${o.strong ? ' ledger-total' : ''}${o.sub ? ' ledger-sub' : ''}` },
    h('dt', null, label),
    h('dd', { class: o.tone ? `tone-${o.tone}` : null }, value))));
}

export function emptyState(title, body, ...actions) {
  return h('div', { class: 'empty' }, h('p', { class: 'empty-title' }, title), body ? h('p', null, body) : null, actions.length ? h('div', { class: 'btn-row btn-row-center' }, ...actions) : null);
}

export function table(headers, rows, { numeric = [], caption } = {}) {
  return h('div', { class: 'table-wrap' },
    h('table', { class: 'table' },
      caption ? h('caption', { class: 'sr-only' }, caption) : null,
      h('thead', null, h('tr', null, headers.map((t, i) => h('th', { scope: 'col', class: numeric.includes(i) ? 'num' : null }, t)))),
      h('tbody', null, rows.map((r) => h('tr', null, r.map((c, i) => (i === 0
        ? h('th', { scope: 'row' }, c)
        : h('td', { class: numeric.includes(i) ? 'num' : null }, c))))))));
}

// ---------- Form fields ----------

// input is the element the label points at. control is what gets placed (a wrapper such as the $ box).
export function field({ label, hint, input, control = input, className = '' }) {
  const hintId = hint ? `${input.id}-hint` : null;
  if (hintId) input.setAttribute('aria-describedby', hintId);
  return h('div', { class: `field ${className}`.trim() },
    h('label', { class: 'field-label', for: input.id }, label),
    hint ? h('p', { class: 'field-hint', id: hintId }, hint) : null,
    control);
}

export function moneyInput({ name, value = '', placeholder = '0.00', id = uid(name) } = {}) {
  return h('div', { class: 'money-box' },
    h('span', { class: 'money-sign', 'aria-hidden': 'true' }, '$'),
    h('input', { id, name, class: 'input input-money', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder, value, enterkeyhint: 'next' }));
}

export function countInput({ name, value = '', placeholder = '0', id = uid(name), label } = {}) {
  return h('input', { id, name, class: 'input input-count', type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', placeholder, value, 'aria-label': label, enterkeyhint: 'next' });
}

export function textInput({ name, value = '', placeholder = '', id = uid(name), maxlength, autocomplete = 'off' } = {}) {
  return h('input', { id, name, class: 'input', type: 'text', value, placeholder, maxlength, autocomplete });
}

export function dateInput({ name, value, id = uid(name), max } = {}) {
  return h('input', { id, name, class: 'input', type: 'date', value, max, required: true });
}

export function select({ name, options, value, id = uid(name) }) {
  return h('select', { id, name, class: 'input' }, options.map((o) => h('option', { value: o.value, selected: o.value === value }, o.label)));
}

export function checkbox({ name, label, checked = false, hint, id = uid(name) }) {
  const input = h('input', { id, name, type: 'checkbox', checked });
  const hintId = hint ? `${id}-hint` : null;
  if (hintId) input.setAttribute('aria-describedby', hintId);
  return h('div', { class: 'check' }, input, h('label', { for: id }, label), hint ? h('p', { class: 'field-hint', id: hintId }, hint) : null);
}

export function radios({ name, legend, options, value, hint }) {
  return h('fieldset', { class: 'field radios' },
    h('legend', { class: 'field-label' }, legend),
    hint ? h('p', { class: 'field-hint' }, hint) : null,
    options.map((o) => {
      const id = uid(name);
      return h('div', { class: 'radio' },
        h('input', { type: 'radio', id, name, value: o.value, checked: o.value === value }),
        h('label', { for: id }, o.label, o.hint ? h('span', { class: 'radio-hint' }, o.hint) : null));
    }));
}

export const radioValue = (form, name) => {
  const el = form.querySelector(`input[name="${name}"]:checked`);
  return el ? el.value : null;
};

// Collects field errors, then shows them all at once and moves focus to the first.
export function formErrors(form) {
  for (const el of form.querySelectorAll('.field-error, .form-error')) el.remove();
  for (const el of form.querySelectorAll('[aria-invalid]')) {
    el.removeAttribute('aria-invalid');
    const keep = (el.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && !x.endsWith('-err'));
    if (keep.length) el.setAttribute('aria-describedby', keep.join(' '));
    else el.removeAttribute('aria-describedby');
  }
  const list = [];
  return {
    add(input, message) {
      list.push([input, message]);
    },
    any: () => list.length > 0,
    show() {
      for (const [input, message] of list) {
        input.setAttribute('aria-invalid', 'true');
        const id = `${input.id}-err`;
        if (!document.getElementById(id)) {
          const host = input.closest('.field, .count-cell, .check') || input.parentElement;
          host.append(h('p', { class: 'field-error', id }, message));
        }
        const ids = (input.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
        if (!ids.includes(id)) ids.push(id);
        input.setAttribute('aria-describedby', ids.join(' '));
      }
      if (list.length) list[0][0].focus();
    },
    top(message) {
      const box = h('div', { class: 'form-error', role: 'alert' }, message);
      form.prepend(box);
      box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    },
  };
}

// Runs a save, shows a plain message if it fails, and keeps a double tap from saving twice.
export async function guard(form, fn) {
  if (form.dataset.busy === '1') return;
  form.dataset.busy = '1';
  const submit = form.querySelector('button[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    await fn();
  } catch (err) {
    const message = err instanceof UserError ? err.message : 'Something went wrong, so nothing was saved. Try again.';
    if (!(err instanceof UserError)) console.error(err);
    formErrors(form).top(message);
  } finally {
    form.dataset.busy = '';
    if (submit && submit.isConnected) submit.disabled = false;
  }
}

// ---------- Messages ----------

let toastTimer = null;

export function toast(message, { actionLabel, onAction, timeout = 7000 } = {}) {
  const region = document.getElementById('toasts');
  if (!region) return;
  clearTimeout(toastTimer);
  clear(region);
  const remove = () => {
    clearTimeout(toastTimer);
    clear(region);
  };
  region.append(h('div', { class: 'toast' },
    h('span', { class: 'toast-text' }, message),
    actionLabel ? h('button', { type: 'button', class: 'toast-action', onclick: async () => { remove(); await onAction(); } }, actionLabel) : null,
    h('button', { type: 'button', class: 'toast-close', 'aria-label': 'Dismiss message', onclick: remove }, '\u00d7')));
  toastTimer = setTimeout(remove, timeout);
}

export function confirmBox({ title, body, okLabel = 'OK', cancelLabel = 'Cancel', danger = false }) {
  if (typeof HTMLDialogElement !== 'function') return Promise.resolve(window.confirm(`${title}\n\n${body || ''}`));
  return new Promise((resolve) => {
    const titleId = uid('dlg');
    const dlg = h('dialog', { class: 'modal', 'aria-labelledby': titleId });
    let result = false;
    const ok = button(okLabel, { kind: danger ? 'danger' : 'primary', onClick: () => { result = true; dlg.close(); } });
    const cancel = button(cancelLabel, { kind: 'secondary', onClick: () => dlg.close() });
    dlg.append(
      h('h2', { id: titleId, class: 'modal-title' }, title),
      body ? (body instanceof Node ? body : h('p', null, body)) : null,
      h('div', { class: 'btn-row modal-actions' }, cancel, ok),
    );
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolve(result);
    });
    document.body.append(dlg);
    dlg.showModal();
    (danger ? cancel : ok).focus();
  });
}

export function typedConfirmBox({ title, body, word, okLabel }) {
  return new Promise((resolve) => {
    const titleId = uid('dlg');
    const dlg = h('dialog', { class: 'modal', 'aria-labelledby': titleId });
    const input = h('input', { id: uid('typed'), class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' });
    let result = false;
    const ok = button(okLabel, { kind: 'danger', disabled: true, onClick: () => { result = true; dlg.close(); } });
    input.addEventListener('input', () => {
      ok.disabled = input.value.trim().toUpperCase() !== word;
    });
    dlg.append(
      h('h2', { id: titleId, class: 'modal-title' }, title),
      h('p', null, body),
      field({ label: `Type ${word} to confirm`, input }),
      h('div', { class: 'btn-row modal-actions' }, button('Cancel', { onClick: () => dlg.close() }), ok),
    );
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolve(result);
    });
    document.body.append(dlg);
    dlg.showModal();
    input.focus();
  });
}

// ---------- Files ----------

const touchDevice = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

// On phones this opens the share sheet (Save to Files, Drive, email). On computers it downloads.
export async function saveFile(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (touchDevice() && typeof File === 'function' && navigator.canShare) {
    const file = new File([blob], name, { type });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return 'shared';
      } catch (err) {
        if (err && err.name === 'AbortError') return 'cancelled';
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name, class: 'sr-only' }, name);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'downloaded';
}

export function readFileText(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new UserError('That file could not be read.'));
    r.readAsText(file);
  });
}

// Shrinks a photo to at most 1280 pixels on its long side as a JPEG, about 100 to 250 KB.
export async function compressImage(file, maxSide = 1280, quality = 0.7) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new UserError('That photo could not be read. Try taking it again, or pick a JPEG or PNG photo.'));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const ht = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = ht;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, ht);
    ctx.drawImage(img, 0, 0, w, ht);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new UserError('That photo could not be saved. Try a different photo.');
    return { data: await blob.arrayBuffer(), type: 'image/jpeg', w, h: ht };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function bytesText(n) {
  if (n === null || n === undefined) return 'unknown';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

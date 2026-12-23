// Small building blocks shared by the guide pages.

import { html, raw, slug } from '../util.mjs';

const svg = (paths) => raw(`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`);

export const ICONS = {
  note: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>'),
  warn: svg('<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.01"/>'),
  stop: svg('<path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z"/><path d="M9 9l6 6M15 9l-6 6"/>'),
  good: svg('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16.5 9.5"/>'),
  cottage: svg('<path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>'),
  heat: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  cosmetic: svg('<path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z"/>'),
  candle: svg('<path d="M9 21h6V11H9z"/><path d="M12 8c1.3-1 1.3-2.6 0-4.5-1.3 1.9-1.3 3.5 0 4.5z"/>'),
  textile: svg('<path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5 12 11l8-3.5M12 11v9"/>'),
  food: svg('<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8a2 2 0 0 1-2 2M17 21V3c-2 1.5-3 4-3 7v3h3"/>'),
};

// A note, warning, stop or good callout. Always an icon and a word, so color is never the only signal.
export function callout(kind, title, body) {
  return html`<div class="callout ${kind}" role="note">${ICONS[kind]}<div><p class="callout-title">${title}</p>${body}</div></div>`;
}

export function tiles(list) {
  return html`<div class="tiles">${list.map((t) => html`<div class="tile"><div class="tile-value">${t.value}</div><div class="tile-label">${t.label}</div></div>`)}</div>`;
}

// A plain table. Cells can be strings or html``. The first column is a row header.
// Tables of three or more columns turn into one card per row on a phone (stack). The ARIA roles keep
// them readable as tables by screen readers after the style changes how they are laid out.
export function table({ caption, head, rows, numeric = [], foot = null, stack = head.length >= 3 }) {
  const cls = (i) => (numeric.includes(i) ? raw(' class="num"') : '');
  const cell = (c, i) => (i === 0
    ? html`<th scope="row" role="rowheader">${c}</th>`
    : html`<td role="cell" data-label="${head[i]}"${cls(i)}>${c}</td>`);
  return html`<div class="table-wrap${stack ? ' stack' : ''}"><table role="table">
${caption ? html`<caption>${caption}</caption>` : ''}
<thead role="rowgroup"><tr role="row">${head.map((c, i) => html`<th scope="col" role="columnheader"${cls(i)}>${c}</th>`)}</tr></thead>
<tbody role="rowgroup">${rows.map((r) => (r.group
    ? html`<tr class="group" role="row"><th scope="rowgroup" role="rowheader" colspan="${head.length}">${r.group}</th></tr>`
    : html`<tr role="row">${r.map(cell)}</tr>`))}</tbody>
${foot ? html`<tfoot role="rowgroup"><tr role="row">${foot.map(cell)}</tr></tfoot>` : ''}
</table></div>`;
}

// An email ready to send, with a copy button that appears when the browser allows copying.
export function email({ id, to, subject, body }) {
  const text = `Subject: ${subject}\n\n${body}`;
  return html`<div class="email">
<div class="email-head"><span>To: ${to}</span><button type="button" class="btn copy" data-copy="${id}" hidden>Copy email</button></div>
<pre id="${id}">${text}</pre>
<p class="small muted" id="${id}-status" role="status"></p>
</div>`;
}

export const anchor = (title) => slug(title);

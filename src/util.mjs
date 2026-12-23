// Small helpers shared by the page builders.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);

// Tagged template that escapes every value unless it is marked as raw HTML.
export class Raw {
  constructor(html) {
    this.html = html;
  }
  toString() {
    return this.html;
  }
}
export const raw = (html) => new Raw(String(html));

function part(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Raw) return v.html;
  if (Array.isArray(v)) return v.map(part).join('');
  return esc(v);
}

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    out += part(v) + strings[i + 1];
  });
  return raw(out);
}

// 36.625 -> 36 5/8, to the nearest 1/16 inch.
export function inches(v, { mark = true } = {}) {
  const sixteenths = Math.round(v * 16);
  const whole = Math.trunc(sixteenths / 16);
  let rem = Math.abs(sixteenths % 16);
  let den = 16;
  while (rem && rem % 2 === 0) {
    rem /= 2;
    den /= 2;
  }
  const frac = rem ? `${rem}/${den}` : '';
  const sign = v < 0 && whole === 0 && rem ? '-' : '';
  const text = whole && frac ? `${whole} ${frac}` : whole ? `${whole}` : frac ? `${sign}${frac}` : '0';
  return mark ? `${text}"` : text;
}

export const dollars = (n) => `$${n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

export function slug(s) {
  return String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

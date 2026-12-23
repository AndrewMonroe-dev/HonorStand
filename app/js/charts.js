// Charts drawn as plain SVG at the size they show on screen, so text stays readable on a phone.
// Form and color follow the dataviz method: one series in the validated slot-1 blue, thin columns
// with a 4px rounded data end, hairline grid, a tooltip on hover and keyboard focus, and a table view.

import { h, s, clear, uid } from './ui.js';
import { formatMoney } from './money.js';

const observers = new Set();

export function disposeCharts() {
  for (const o of observers) o.disconnect();
  observers.clear();
}

function niceStep(raw) {
  const exp = 10 ** Math.floor(Math.log10(raw));
  const f = raw / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
}

function tickText(dollars) {
  if (dollars >= 10000) return `$${Math.round(dollars / 1000)}K`;
  return `$${dollars.toLocaleString('en-US')}`;
}

function columnPath(x, w, yTop, yBase) {
  const height = yBase - yTop;
  const r = Math.min(4, w / 2, height);
  return `M${x},${yBase}L${x},${yTop + r}Q${x},${yTop} ${x + r},${yTop}L${x + w - r},${yTop}Q${x + w},${yTop} ${x + w},${yTop + r}L${x + w},${yBase}Z`;
}

// rows: [{ label, value (cents), details: [[name, text], ...] }]
export function columnChart({ title, rows, tableHeaders, tableRows, valueName = 'Money in' }) {
  const plot = h('div', { class: 'chart-plot' });
  const tip = h('div', { class: 'chart-tip', role: 'status', hidden: true });
  const fig = h('figure', { class: 'chart' },
    h('figcaption', { class: 'chart-title' }, title),
    plot,
    tip,
    h('details', { class: 'chart-table' },
      h('summary', null, 'Show these numbers as a table'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, tableHeaders.map((t, i) => h('th', { scope: 'col', class: i ? 'num' : null }, t)))),
        h('tbody', null, tableRows.map((r) => h('tr', null, r.map((c, i) => (i ? h('td', { class: 'num' }, c) : h('th', { scope: 'row' }, c))))))))));

  let lastWidth = 0;
  const draw = () => {
    const width = Math.floor(plot.clientWidth);
    if (!width || width === lastWidth) return;
    lastWidth = width;
    clear(plot);
    plot.append(renderColumns(width, rows, tip, plot, valueName));
  };
  const ro = new ResizeObserver(() => requestAnimationFrame(draw));
  ro.observe(plot);
  observers.add(ro);
  return fig;
}

function renderColumns(width, rows, tip, plot, valueName) {
  const height = 220;
  const m = { top: 22, right: 8, bottom: 28, left: 52 };
  const pw = width - m.left - m.right;
  const ph = height - m.top - m.bottom;
  const maxCents = Math.max(0, ...rows.map((r) => r.value));
  const step = niceStep(Math.max(maxCents / 100, 10) / 4);
  const top = Math.ceil(Math.max(maxCents / 100, 10) / step) * step;
  const y = (cents) => m.top + ph - (cents / 100 / top) * ph;
  const band = pw / Math.max(rows.length, 1);
  const barW = Math.max(2, Math.min(24, band * 0.62));
  const svgEl = s('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': `${valueName} by period. ${rows.length} bars. Use the table below for every value.` });

  for (let t = 0; t <= top + 1e-9; t += step) {
    const yy = Math.round(y(t * 100)) + 0.5;
    svgEl.append(s('line', { class: t === 0 ? 'chart-base' : 'chart-grid', x1: m.left, x2: width - m.right, y1: yy, y2: yy }));
    svgEl.append(s('text', { class: 'chart-tick', x: m.left - 8, y: yy + 4, 'text-anchor': 'end' }, tickText(Math.round(t * 100) / 100)));
  }

  const maxLabels = Math.max(2, Math.floor(pw / 64));
  const every = Math.ceil(rows.length / maxLabels);
  const showTip = (r, cx, mark) => {
    clear(tip);
    tip.append(h('p', { class: 'chart-tip-value' }, formatMoney(r.value)), h('p', { class: 'chart-tip-label' }, `${valueName}, ${r.label}`));
    for (const [name, text] of r.details || []) tip.append(h('p', { class: 'chart-tip-row' }, h('span', null, name), h('strong', null, text)));
    tip.hidden = false;
    const tw = tip.offsetWidth;
    const left = Math.min(Math.max(0, cx - tw / 2), plot.clientWidth - tw);
    tip.style.left = `${left}px`;
    tip.style.top = '8px';
    for (const el of plot.querySelectorAll('.chart-col.is-hot')) el.classList.remove('is-hot');
    if (mark) mark.classList.add('is-hot');
  };
  const hideTip = () => {
    tip.hidden = true;
    for (const el of plot.querySelectorAll('.chart-col.is-hot')) el.classList.remove('is-hot');
  };

  rows.forEach((r, i) => {
    const cx = m.left + band * i + band / 2;
    const x = cx - barW / 2;
    const yBase = m.top + ph;
    let mark = null;
    if (r.value > 0) {
      const yTop = Math.min(yBase - 1, y(r.value));
      mark = s('path', { class: 'chart-col', d: columnPath(x, barW, yTop, yBase) });
      svgEl.append(mark);
      if (i === rows.length - 1) {
        svgEl.append(s('text', { class: 'chart-label', x: cx, y: yTop - 6, 'text-anchor': cx > width - 40 ? 'end' : 'middle' }, formatMoney(r.value).replace(/\.00$/, '')));
      }
    }
    if (i % every === 0) {
      svgEl.append(s('text', { class: 'chart-tick', x: cx, y: height - 9, 'text-anchor': 'middle' }, r.label));
    }
    const hit = s('rect', {
      class: 'chart-hit', x: m.left + band * i, y: m.top, width: band, height: ph, tabindex: 0,
      'aria-label': `${r.label}: ${formatMoney(r.value)}`, id: uid('col'),
    });
    hit.addEventListener('pointerenter', () => showTip(r, cx, mark));
    hit.addEventListener('focus', () => showTip(r, cx, mark));
    hit.addEventListener('pointerleave', hideTip);
    hit.addEventListener('blur', hideTip);
    svgEl.append(hit);
  });
  return svgEl;
}

// One ratio against a limit. The fill carries the state, the track is a lighter step of the same ramp.
export function meter({ label, valueText, fraction, tone = 'accent', note, icon }) {
  const pct = Math.max(0, Math.min(1, fraction || 0));
  const fill = h('div', { class: `meter-fill meter-fill-${tone}` });
  fill.style.width = `${(pct * 100).toFixed(1)}%`;
  return h('div', { class: 'meter-wrap' },
    h('div', { class: 'meter-head' }, h('span', { class: 'meter-label' }, label), h('span', { class: 'meter-value' }, valueText)),
    h('div', { class: `meter meter-${tone}`, role: 'img', 'aria-label': `${label}: ${valueText}` }, fill),
    note ? h('p', { class: 'meter-note' }, icon ? h('span', { class: `meter-icon meter-icon-${tone}`, 'aria-hidden': 'true' }, icon) : null, note) : null);
}

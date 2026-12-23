// Scale drawings of the stand as plain SVG, built from the part list in model.mjs.
// Colors are presentation attributes (not style), so the pages keep a strict security policy.

import { esc, inches } from '../util.mjs';
import { PARTS, DOOR, SLOT, BRACKETS, ROOF, SHELVES, roofZ, partById, sheetPieces, boardPlan, BOARD_MATS, MATERIALS, SHEET, STICK, KERF } from './model.mjs';

const S = 10; // drawing units per inch
const INK = '#262626';
const DIM = '#174f96';
const HIDDEN = '#6b6b6b';
const FILL = {
  ply: '#f1e4c6', pt4x4: '#d3dcbc', pt2x4: '#d3dcbc', s2x4: '#e6cf9f', s2x2: '#e6cf9f', s1x2: '#e6cf9f',
  poly: '#d6ebfb', steel: '#c4c9d0', roofing: '#b8c2cc', ground: '#9a9a9a', paper: '#ffffff', waste: '#ececec',
};
const n = (v) => Number(v.toFixed(2));

// A drawing in inches with z (or another axis) pointing up. Shapes are added in drawing order.
class Sheet {
  constructor({ id, title, desc, u0, u1, v0, v1, pad = 10 }) {
    Object.assign(this, { id, title, desc, u0, u1, v0, v1, pad });
    this.items = [];
  }
  X(u) { return n((u - this.u0 + this.pad) * S); }
  Y(v) { return n((this.v1 - v + this.pad) * S); }
  rect(u0, v0, u1, v1, { fill = FILL.ply, stroke = INK, dash = false, width = 1.2 } = {}) {
    const x = this.X(Math.min(u0, u1));
    const y = this.Y(Math.max(v0, v1));
    const w = n(Math.abs(u1 - u0) * S);
    const h = n(Math.abs(v1 - v0) * S);
    this.items.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" vector-effect="non-scaling-stroke"${dash ? ' stroke-dasharray="6 4"' : ''}/>`);
  }
  poly(points, { fill = FILL.ply, stroke = INK, dash = false, width = 1.2 } = {}) {
    const d = points.map(([u, v]) => `${this.X(u)},${this.Y(v)}`).join(' ');
    this.items.push(`<polygon points="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" vector-effect="non-scaling-stroke"${dash ? ' stroke-dasharray="6 4"' : ''}/>`);
  }
  line(u0, v0, u1, v1, { stroke = INK, dash = false, width = 1.2 } = {}) {
    this.items.push(`<line x1="${this.X(u0)}" y1="${this.Y(v0)}" x2="${this.X(u1)}" y2="${this.Y(v1)}" stroke="${stroke}" stroke-width="${width}" vector-effect="non-scaling-stroke"${dash ? ' stroke-dasharray="6 4"' : ''}/>`);
  }
  circle(u, v, r, { fill = FILL.steel, stroke = INK, dash = false } = {}) {
    this.items.push(`<circle cx="${this.X(u)}" cy="${this.Y(v)}" r="${n(r * S)}" fill="${fill}" stroke="${stroke}" stroke-width="1.2" vector-effect="non-scaling-stroke"${dash ? ' stroke-dasharray="6 4"' : ''}/>`);
  }
  text(u, v, str, { size = 2.6, anchor = 'middle', color = INK, weight = 400, rotate = 0 } = {}) {
    const x = this.X(u);
    const y = this.Y(v);
    const rot = rotate ? ` transform="rotate(${rotate} ${x} ${y})"` : '';
    this.items.push(`<text x="${x}" y="${y}" font-size="${n(size * S)}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="middle" fill="${color}" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif"${rot}>${esc(str)}</text>`);
  }
  arrow(u, v, du, dv) {
    // Arrowhead at (u, v) pointing along (du, dv).
    const len = Math.hypot(du, dv) || 1;
    const ux = du / len;
    const uy = dv / len;
    const a = 1.1;
    const b = 0.45;
    const p1 = [u - ux * a - uy * b, v - uy * a + ux * b];
    const p2 = [u - ux * a + uy * b, v - uy * a - ux * b];
    this.items.push(`<polygon points="${this.X(u)},${this.Y(v)} ${this.X(p1[0])},${this.Y(p1[1])} ${this.X(p2[0])},${this.Y(p2[1])}" fill="${DIM}"/>`);
  }
  // Horizontal dimension between u0 and u1, drawn at height v, measured from things at height from.
  hdim(u0, u1, v, { text, from = null } = {}) {
    if (from !== null) {
      this.line(u0, from, u0, v + (v > from ? 1 : -1), { stroke: DIM, width: 0.8 });
      this.line(u1, from, u1, v + (v > from ? 1 : -1), { stroke: DIM, width: 0.8 });
    }
    this.line(u0, v, u1, v, { stroke: DIM, width: 1 });
    this.arrow(u0, v, -1, 0);
    this.arrow(u1, v, 1, 0);
    this.text((u0 + u1) / 2, v + 1.7, text || inches(Math.abs(u1 - u0)), { size: 2.4, color: DIM, weight: 600 });
  }
  vdim(v0, v1, u, { text, from = null, side = 'left' } = {}) {
    if (from !== null) {
      this.line(from, v0, u + (u > from ? 1 : -1), v0, { stroke: DIM, width: 0.8 });
      this.line(from, v1, u + (u > from ? 1 : -1), v1, { stroke: DIM, width: 0.8 });
    }
    this.line(u, v0, u, v1, { stroke: DIM, width: 1 });
    this.arrow(u, v0, 0, -1);
    this.arrow(u, v1, 0, 1);
    const off = side === 'left' ? -1.6 : 1.6;
    this.text(u + off, (v0 + v1) / 2, text || inches(Math.abs(v1 - v0)), { size: 2.4, color: DIM, weight: 600, rotate: -90 });
  }
  // A label away from the drawing with a thin line to the part.
  callout(u, v, lu, lv, str, anchor) {
    this.line(u, v, lu, lv, { stroke: INK, width: 0.8 });
    this.circle(u, v, 0.35, { fill: INK, stroke: INK });
    const a = anchor || (lu < u ? 'end' : 'start');
    this.text(lu + (a === 'end' ? -0.6 : a === 'start' ? 0.6 : 0), lv, str, { size: 2.4, anchor: a });
  }
  svg() {
    const W = n((this.u1 - this.u0 + 2 * this.pad) * S);
    const H = n((this.v1 - this.v0 + 2 * this.pad) * S);
    const t = `${this.id}-title`;
    const d = `${this.id}-desc`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${t} ${d}" class="drawing">`
      + `<title id="${t}">${esc(this.title)}</title><desc id="${d}">${esc(this.desc)}</desc>`
      + `<rect x="0" y="0" width="${W}" height="${H}" fill="${FILL.paper}"/>${this.items.join('')}</svg>`;
  }
}

// ---------- Projecting the boxes ----------
const VIEWS = {
  front: { uv: (b) => [b[0], b[1], b[4], b[5]], depth: (b) => -b[2] },
  back: { uv: (b) => [48 - b[1], 48 - b[0], b[4], b[5]], depth: (b) => b[3] },
  left: { uv: (b) => [36 - b[3], 36 - b[2], b[4], b[5]], depth: (b) => -b[0] },
  top: { uv: (b) => [b[0], b[1], b[2], b[3]], depth: (b) => b[5] },
};

function solidList(skip = []) {
  const out = [];
  for (const p of PARTS) {
    if (!p.boxes || skip.includes(p.id)) continue;
    for (const b of p.boxes) out.push({ part: p, b });
  }
  return out;
}

function drawSolids(sh, view, solids) {
  const v = VIEWS[view];
  const list = solids.map((s) => ({ ...s, d: v.depth(s.b) })).sort((a, b) => a.d - b.d);
  for (const s of list) {
    const [u0, u1, w0, w1] = v.uv(s.b);
    sh.rect(u0, w0, u1, w1, { fill: FILL[s.part.mat] });
  }
}

const ground = (sh, u0, u1) => {
  sh.line(u0, 0, u1, 0, { stroke: FILL.ground, width: 2 });
  for (let u = u0; u < u1; u += 3) sh.line(u, 0, u - 1.5, -1.5, { stroke: FILL.ground, width: 0.8 });
};

// ---------- Front, doors closed ----------
function front() {
  const sh = new Sheet({ id: 'dwg-front', title: 'Front of the stand, doors closed', desc: 'The road side: sign board, two windowed doors, counter ledge, cash slot and the lower front panel on two skids.', u0: -12, u1: 68, v0: -6, v1: 92 });
  ground(sh, -8, 56);
  drawSolids(sh, 'front', solidList(['pane', 'payboard']));
  // Door windows and the panes behind them.
  for (const x0 of [DOOR.x0, 24 + DOOR.gap / 2]) {
    sh.rect(x0 + DOOR.border, DOOR.z0 + DOOR.border, x0 + DOOR.w - DOOR.border, DOOR.z0 + DOOR.h - DOOR.border, { fill: FILL.poly });
  }
  // Pulls and the hasp.
  sh.rect(DOOR.x0 + DOOR.w - 1.8, 55, DOOR.x0 + DOOR.w - 1, 60, { fill: FILL.steel });
  sh.rect(24 + DOOR.gap / 2 + 1, 55, 24 + DOOR.gap / 2 + 1.8, 60, { fill: FILL.steel });
  sh.rect(22.5, 64, 25.5, 66, { fill: FILL.steel });
  // Cash slot and brackets.
  sh.rect(SLOT.x0, SLOT.z0, SLOT.x1, SLOT.z1, { fill: '#3b3b3b' });
  for (const bx of BRACKETS) sh.poly([[bx - 0.75, 35.25], [bx + 0.75, 35.25], [bx + 0.75, 25.25], [bx - 0.75, 25.25]], { fill: FILL.steel });
  // Roofing on top of the sign board.
  sh.rect(-0.7, ROOF.topFront, 48.7, ROOF.topFront + 0.75, { fill: FILL.roofing });
  sh.text(24, ROOF.topFront - 2.75, 'YOUR STAND NAME', { size: 2.8, weight: 700 });
  sh.hdim(0, 48, -4, { from: 0 });
  sh.vdim(0, 36, -6, { from: 0 });
  sh.vdim(0, ROOF.topFront, -10, { from: 0, text: `${inches(ROOF.topFront)} to the roof deck` });
  sh.callout(48, 80, 52, 88, 'Sign board');
  sh.callout(41, 70, 52, 74, 'Window');
  sh.callout(44.75, 50, 52, 54, 'Display door');
  sh.callout(40, 35.6, 52, 40, 'Counter ledge');
  sh.callout(BRACKETS[1], 30, 52, 30, 'Steel bracket');
  sh.callout(SLOT.x1, 24, 52, 22, 'Cash slot', 'start');
  sh.callout(45.5, 2, 52, 6, 'Skid (4x4 treated)');
  // Up and to the left, so the line passes the sign board left of the lettering.
  sh.callout(24, 65, 1.5, 89.5, 'Hasp', 'end');
  return sh;
}

// ---------- Front, doors off ----------
function open() {
  const sh = new Sheet({ id: 'dwg-open', title: 'Front with the doors off', desc: 'The display: two posts, a header, two shelves with front lips, and the counter. The opening is 39 1/2 inches wide and 42 inches tall.', u0: -12, u1: 66, v0: -6, v1: 92 });
  ground(sh, -8, 56);
  drawSolids(sh, 'front', solidList(['door', 'pane', 'payboard']));
  // Upper back panel seen through the opening is drawn by the solids. Add the shelf edges on top.
  for (const top of SHELVES) sh.rect(0.75, top - 0.75, 47.25, top + 0.75, { fill: FILL.s1x2 });
  sh.rect(-0.7, ROOF.topFront, 48.7, ROOF.topFront + 0.75, { fill: FILL.roofing });
  sh.rect(SLOT.x0, SLOT.z0, SLOT.x1, SLOT.z1, { fill: '#3b3b3b' });
  // The width goes below the counter so it does not cross the shelf spacing.
  sh.hdim(4.25, 43.75, 30, { from: 36, text: '39 1/2" opening' });
  sh.vdim(36, 78, 8, { side: 'right', text: '42" opening' });
  sh.vdim(36, SHELVES[0] - 0.75, 33, { side: 'right' });
  sh.vdim(SHELVES[0], SHELVES[1] - 0.75, 33, { side: 'right' });
  sh.vdim(SHELVES[1], 78, 33, { side: 'right' });
  sh.vdim(0, SHELVES[0], -6, { from: 0, text: `${inches(SHELVES[0])} to shelf 1` });
  sh.vdim(0, SHELVES[1], -10, { from: 0, text: `${inches(SHELVES[1])} to shelf 2` });
  sh.callout(46, 60, 52, 62, 'Display post (2x4)');
  sh.callout(40, 79.5, 52, 82, 'Header (2x4)');
  sh.callout(40, SHELVES[1], 52, 70, 'Shelf with 1x2 lip');
  sh.callout(40, 36, 52, 42, 'Counter');
  return sh;
}

// ---------- Left side ----------
function side() {
  const sh = new Sheet({ id: 'dwg-side', title: 'Left side of the stand', desc: 'The side the pay board is on. The roof slopes 3 in 12 toward the back. The skids stick out 12 inches behind.', u0: -9, u1: 60, v0: -8, v1: 92 });
  const Y = (y) => 36 - y; // front of the stand at the right
  ground(sh, -7, 50);
  const solids = solidList(['side', 'payboard', 'pane']);
  drawSolids(sh, 'left', solids.filter((s) => s.b[2] < 0 || s.b[3] > 23.25 || s.b[4] < 3.5));
  // Side panel.
  sh.poly([[Y(0), 3.5], [Y(23.25), 3.5], [Y(23.25), roofZ(23.25)], [Y(0), roofZ(0)]], { fill: FILL.ply });
  // Hidden parts inside, dashed.
  for (const id of ['floor', 'counter', 'shelf', 'rail', 'backrail']) {
    for (const b of partById(id).boxes) {
      const [u0, u1, w0, w1] = VIEWS.left.uv(b);
      sh.rect(Math.max(u0, Y(23.25)), w0, Math.min(u1, Y(0)), w1, { fill: 'none', stroke: HIDDEN, dash: true, width: 0.9 });
    }
  }
  // Roof deck and roofing.
  const r0 = ROOF.front;
  const r1 = ROOF.back;
  const lift = ROOF.topFront - roofZ(r0);
  sh.poly([[Y(r0), roofZ(r0)], [Y(r1), roofZ(r1)], [Y(r1), roofZ(r1) + lift], [Y(r0), roofZ(r0) + lift]], { fill: FILL.ply });
  sh.poly([[Y(r0 - 1), roofZ(r0 - 1) + lift], [Y(r1), roofZ(r1) + lift], [Y(r1), roofZ(r1) + lift + 0.75], [Y(r0 - 1), roofZ(r0 - 1) + lift + 0.75]], { fill: FILL.roofing });
  // Pay board, vents.
  sh.rect(Y(20.5), 42, Y(2.5), 66, { fill: FILL.poly });
  sh.rect(Y(17), 45.5, Y(6), 62.5, { fill: '#ffffff' });
  sh.text(Y(11.5), 59, 'PAY HERE', { size: 2.2, weight: 700 });
  sh.rect(Y(15), 47.5, Y(8), 54.5, { fill: '#ffffff' });
  sh.text(Y(11.5), 51, 'QR', { size: 2.2, weight: 700 });
  for (const [y, z] of [[4, 38.5], [19, 70]]) sh.circle(Y(y), z, 2, { fill: FILL.steel });
  sh.hdim(Y(36), Y(0), -4.5, { from: 0, text: '36" skid' });
  sh.hdim(Y(0), Y(-8.75), 40, { text: '8 3/4"' });
  sh.hdim(Y(23.25), Y(0), 88.5, { text: '23 1/4" side panel' });
  sh.hdim(Y(0), Y(r0), 88.5, { text: '9 1/2"' });
  sh.vdim(0, 36, Y(-8.75) + 4, { side: 'right', from: Y(-8.75) });
  sh.vdim(0, 82, Y(-8.75) + 9, { side: 'right', text: '82" front, under the roof' });
  // Back height sits behind the skid, clear of the labels.
  sh.vdim(0, roofZ(23.25), -3, { side: 'left', text: `${inches(roofZ(23.25))} back` });
  sh.line(Y(23.25), roofZ(23.25), -4, roofZ(23.25), { stroke: DIM, width: 0.8 });
  sh.callout(Y(11), 64, 38, 66, 'Pay board', 'start');
  sh.callout(Y(19), 70, 38, 74, 'Vent', 'start');
  sh.callout(Y(-9.875), 82, Y(-9.875) + 2, 84.5, 'Sign board', 'start');
  sh.text(Y(-4.5), 47, 'FRONT', { size: 2.4, weight: 700 });
  sh.text(Y(30), 20, 'BACK', { size: 2.4, weight: 700 });
  sh.text(Y(12), roofZ(12) - 2.6, 'Slope 3 in 12', { size: 2.2, color: DIM, rotate: -14 });
  return sh;
}

// ---------- Back ----------
function back() {
  const sh = new Sheet({ id: 'dwg-back', title: 'Back of the stand', desc: 'The cabinet door on the right, as seen from behind, with three hinges whose pins cannot be pulled and a keyed lock. The fixed panel is on the left.', u0: -10, u1: 62, v0: -6, v1: 90 });
  ground(sh, -6, 54);
  drawSolids(sh, 'back', solidList(['payboard', 'pane']));
  // From behind, the roof's top surface hides the header and sign blocks under it.
  sh.rect(-0.7, roofZ(ROOF.back) + (ROOF.topFront - roofZ(ROOF.front)), 48.7, ROOF.topFront + 0.75, { fill: FILL.roofing });
  sh.rect(-0.7, roofZ(ROOF.back), 48.7, roofZ(ROOF.back) + 0.75, { fill: FILL.ply });
  // Hinges along the door's hinge edge (x 23.75 is u 24.25 from behind) and the lock.
  for (const z of [8, 19.75, 31.5]) sh.rect(22.4, z - 1.75, 26.1, z + 1.75, { fill: FILL.steel });
  sh.circle(45, 30, 0.9, { fill: FILL.steel });
  sh.rect(44, 18, 46, 22, { fill: FILL.steel });
  sh.hdim(0, 24, -3.5, { from: 0, text: '24" fixed' });
  sh.hdim(24.25, 48, -3.5, { from: 0, text: '23 3/4" door' });
  sh.vdim(4, 36, -4, { text: '32" door' });
  sh.vdim(36, 76, -4, { text: '40" upper back' });
  sh.callout(24.25, 31.5, 30, 46, 'Hinges with fixed pins', 'start');
  sh.callout(45, 30, 54, 30, 'Keyed lock', 'start');
  sh.callout(45, 20, 54, 18, 'Pull', 'start');
  sh.callout(45.5, 2, 54, 6, 'Skid', 'start');
  return sh;
}

// ---------- Base, from above ----------
function base() {
  const sh = new Sheet({ id: 'dwg-base', title: 'Base from above, with the anchors', desc: 'Two treated 4x4 skids under a treated 2x4 frame. A chain runs from an eye bolt near each end of each skid to an auger anchor in the ground.', u0: -18, u1: 66, v0: -16, v1: 42 });
  // Outlines of the stand, counter and roof above.
  sh.rect(0, -10.25, 48, ROOF.back, { fill: 'none', stroke: HIDDEN, dash: true, width: 0.9 });
  sh.rect(0.75, -8.75, 47.25, 0, { fill: 'none', stroke: HIDDEN, dash: true, width: 0.9 });
  drawSolids(sh, 'top', solidList().filter((s) => ['skid', 'rail', 'joist'].includes(s.part.id)));
  const eyes = [[0.75, 2], [0.75, 34], [47.25, 2], [47.25, 34]];
  for (const [x, y] of eyes) {
    const ax = x < 24 ? x - 9 : x + 9;
    sh.line(x, y, ax, y, { stroke: INK, width: 1.6 });
    sh.circle(x, y, 0.6, { fill: FILL.steel });
    sh.circle(ax, y, 1.4, { fill: FILL.ground });
  }
  sh.hdim(0.75, 47.25, 39.5, { text: '46 1/2" frame' });
  sh.vdim(0, 36, 51.5, { side: 'right', text: '36" skids' });
  sh.vdim(0, 23.25, 59, { side: 'right', text: '23 1/4" frame' });
  sh.callout(-8.25, 34, -12, 39, 'Auger anchor', 'end');
  sh.callout(0.75, 2, -5, -6, 'Eye bolt and chain', 'end');
  sh.callout(24, 12, 30, 30, 'Center joist', 'start');
  sh.text(24, -13.5, 'FRONT (road side)', { size: 2.4, weight: 700 });
  sh.text(24, -4.4, 'counter ledge above', { size: 2, color: HIDDEN });
  return sh;
}

// ---------- One display door ----------
function door() {
  const w = DOOR.w;
  const hgt = DOOR.h;
  const b = DOOR.border;
  const sh = new Sheet({ id: 'dwg-door', title: 'Display door, from the front', desc: 'A 3/4 inch plywood door with a window cut out and a polycarbonate pane screwed to the inside. Three 3 inch T hinges on the outer edge.', u0: -8, u1: w + 26, v0: -8, v1: hgt + 6 });
  sh.rect(0, 0, w, hgt, { fill: FILL.ply });
  sh.rect(b, b, w - b, hgt - b, { fill: '#ffffff' });
  sh.rect(b - 1, b - 1, w - b + 1, hgt - b + 1, { fill: 'none', stroke: DIM, dash: true, width: 1 });
  // T hinges: the leaf on the post, the 3 inch strap on the door border (it stops short of the window).
  for (const z of [5, hgt / 2, hgt - 5]) {
    sh.rect(-1.6, z - 1.5, 0, z + 1.5, { fill: FILL.steel });
    sh.rect(0, z - 0.4, 2.6, z + 0.4, { fill: FILL.steel });
  }
  sh.rect(w - 1.8, hgt / 2 - 2.5, w - 1, hgt / 2 + 2.5, { fill: FILL.steel });
  sh.hdim(0, w, -3.5, { from: 0 });
  sh.hdim(b, w - b, hgt - b - 6.5, { text: inches(w - 2 * b) });
  sh.text(w / 2, hgt / 2 + 1.5, 'Window', { size: 2.2, color: HIDDEN });
  sh.text(w / 2, hgt / 2 - 1.5, 'cut out', { size: 2.2, color: HIDDEN });
  sh.vdim(0, hgt, w + 4, { side: 'right', from: w });
  sh.vdim(b, hgt - b, w + 9, { side: 'right', text: `${inches(hgt - 2 * b)} window` });
  sh.text(w / 2, -6.5, '3" border all round', { size: 2.2, color: DIM });
  sh.callout(w - b, hgt - b + 1, w + 1, hgt + 3.5, 'Pane, 1" past the window', 'start');
  sh.callout(-0.8, hgt - 5, -3, hgt + 3.5, 'T hinge', 'end');
  return sh;
}

// ---------- Plywood sheets ----------

// Rough text width in inches for the system font: characters x size x an average glyph width.
const textWidth = (str, size, k) => str.length * size * k;

// Split a string into two lines at the break nearest its middle.
function splitInTwo(str, sep = ' ') {
  const mid = str.length / 2;
  let best = -1;
  for (let i = str.indexOf(sep); i >= 0; i = str.indexOf(sep, i + 1)) {
    if (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) best = i;
  }
  if (best < 0) return [str];
  return sep === ' ' ? [str.slice(0, best), str.slice(best + 1)] : [str.slice(0, best + sep.length).trimEnd(), str.slice(best + sep.length).trimStart()];
}

// Lay out a piece label inside a w x h box: wrap lines that do not fit, then shrink if still needed.
function fitLabel(parts, w, h) {
  const maxW = w * 0.88;
  const lines = [];
  for (const part of parts) {
    const wide = textWidth(part.text, part.size, part.k) > maxW;
    const pieces = wide ? splitInTwo(part.text, part.split || ' ') : [part.text];
    for (const t of pieces) lines.push({ ...part, text: t });
  }
  const widest = Math.max(...lines.map((l) => textWidth(l.text, l.size, l.k)));
  const tallest = lines.reduce((sum, l) => sum + l.size * 1.3, 0);
  const scale = Math.min(1, maxW / widest, (h * 0.9) / tallest);
  return lines.map((l) => ({ ...l, size: n(l.size * scale) }));
}

function drawLabel(sh, cx, cy, lines) {
  const total = lines.reduce((sum, l) => sum + l.size * 1.3, 0);
  let v = cy + total / 2;
  for (const l of lines) {
    v -= l.size * 0.65;
    sh.text(cx, v, l.text, { size: l.size, weight: l.weight, color: l.color });
    v -= l.size * 0.65;
  }
}

// Where a piece's label goes: the tallest band free of cut-outs, or inside a large cut-out (it is waste).
function labelBox(p, holes) {
  if (!holes.length) return { y0: 0, y1: p.l, x0: 0, x1: p.w };
  const edges = [0, ...holes.flatMap((hh) => [hh.y0, hh.y1]), p.l].sort((a, b) => a - b);
  let band = null;
  for (let i = 0; i < edges.length - 1; i += 2) {
    const tall = edges[i + 1] - edges[i];
    if (!band || tall > band.y1 - band.y0) band = { y0: edges[i], y1: edges[i + 1], x0: 0, x1: p.w };
  }
  if (band.y1 - band.y0 >= 8) return band;
  const big = holes.reduce((a, b) => ((b.y1 - b.y0) * (b.x1 - b.x0) > (a.y1 - a.y0) * (a.x1 - a.x0) ? b : a));
  return big;
}

export function sheetDrawings() {
  return sheetPieces().map((s) => {
    const sh = new Sheet({ id: `dwg-sheet-${s.id}`, title: `Plywood sheet ${s.id}`, desc: `Cutting layout for sheet ${s.id}: ${s.pieces.map((p) => p.name.toLowerCase()).join(', ')}.`, u0: 0, u1: SHEET.w, v0: 0, v1: SHEET.l, pad: 6 });
    const V = (y) => SHEET.l - y; // sheet drawn with its first cut at the top
    sh.rect(0, 0, SHEET.w, SHEET.l, { fill: FILL.waste });
    for (const p of s.pieces) {
      sh.rect(p.x, V(p.y + p.l), p.x + p.w, V(p.y), { fill: FILL.ply });
      // Cut-outs in piece coordinates (x from the piece's left, y down from its top edge).
      const holes = [];
      const extra = [];
      if (p.id === 'side') {
        // The two sides are mirror images, so both good faces end up outside.
        const drop = 78.5 - (roofZ(23.25) - 3.5);
        const mirror = p.x > 0;
        const low = mirror ? p.x : p.x + p.w;
        sh.poly([[p.x, V(p.y)], [p.x + p.w, V(p.y)], [low, V(p.y + drop)]], { fill: FILL.waste });
        // Label at the triangle's center, where it is tallest around the text.
        sh.text(mirror ? p.x + p.w / 3 : p.x + (2 * p.w) / 3, V(p.y + drop / 3), 'waste', { size: 1.6, color: HIDDEN });
        holes.push({ x0: 0, x1: p.w, y0: 0, y1: drop });
        extra.push({ text: mirror ? 'right side' : 'left side', size: 2.2, k: 0.47, weight: 400, color: HIDDEN });
      }
      if (p.id === 'shelf') {
        sh.rect(p.x, V(p.y + 1.5), p.x + 1.5, V(p.y), { fill: FILL.waste });
        sh.rect(p.x + p.w - 1.5, V(p.y + 1.5), p.x + p.w, V(p.y), { fill: FILL.waste });
      }
      if (p.id === 'front') {
        const top = 35.25 - SLOT.z1;
        const bottom = 35.25 - SLOT.z0;
        sh.rect(p.x + SLOT.x0, V(p.y + bottom), p.x + SLOT.x1, V(p.y + top), { fill: '#3b3b3b' });
        holes.push({ x0: SLOT.x0, x1: SLOT.x1, y0: top, y1: bottom });
      }
      if (p.id === 'door') {
        sh.rect(p.x + DOOR.border, V(p.y + p.l - DOOR.border), p.x + p.w - DOOR.border, V(p.y + DOOR.border), { fill: FILL.waste });
        holes.push({ x0: DOOR.border, x1: p.w - DOOR.border, y0: DOOR.border, y1: p.l - DOOR.border });
      }
      const box = labelBox(p, holes);
      const lines = fitLabel([
        { text: p.name, size: 2.6, k: 0.52, weight: 700, color: INK },
        { text: `${inches(p.w)} x ${inches(p.l)}`, size: 2.3, k: 0.47, weight: 600, color: DIM, split: ' x ' },
        ...extra,
      ], box.x1 - box.x0, box.y1 - box.y0);
      drawLabel(sh, p.x + (box.x0 + box.x1) / 2, V(p.y + (box.y0 + box.y1) / 2), lines);
    }
    return sh;
  });
}

// ---------- Boards ----------
export function boardDrawing() {
  const rows = [];
  for (const mat of BOARD_MATS) boardPlan(mat).forEach((s, i) => rows.push({ mat, i, s }));
  const rowH = 10.5;
  const sh = new Sheet({ id: 'dwg-boards', title: 'Cutting the boards', desc: 'Each bar is one 8 foot board, with the pieces to cut from it from left to right.', u0: 0, u1: STICK, v0: 0, v1: rows.length * rowH, pad: 5 });
  rows.forEach((r, k) => {
    const top = (rows.length - k) * rowH;
    const h = 5.5;
    const y0 = top - 3 - h;
    sh.text(0, top - 1.4, `${MATERIALS[r.mat].short}, board ${r.i + 1}`, { size: 2.2, anchor: 'start', weight: 700 });
    sh.rect(0, y0, STICK, y0 + h, { fill: FILL.waste });
    let x = 0;
    const small = new Map();
    for (const c of r.s.cuts) {
      sh.rect(x, y0, x + c.len, y0 + h, { fill: FILL[r.mat] });
      if (c.len >= 14) {
        sh.text(x + c.len / 2, y0 + h / 2 + 1.2, c.name, { size: 1.6 });
        sh.text(x + c.len / 2, y0 + h / 2 - 1.2, inches(c.len), { size: 1.7, weight: 700 });
      } else {
        // Too short to name inside the bar: the name goes on the title line instead.
        sh.text(x + c.len / 2, y0 + h / 2, inches(c.len), { size: 1.6, weight: 700 });
        small.set(`${inches(c.len)} ${c.name.toLowerCase()}`, (small.get(`${inches(c.len)} ${c.name.toLowerCase()}`) || 0) + 1);
      }
      x += c.len + KERF;
    }
    if (small.size) {
      const note = [...small].map(([label, count]) => `${count} x ${label}${count > 1 ? "s" : ""}`).join(', ');
      sh.text(STICK, top - 1.4, `Short pieces: ${note}`, { size: 1.8, anchor: 'end', color: HIDDEN });
    }
  });
  return sh;
}

export function standDrawings() {
  return [front(), open(), side(), back(), base(), door()];
}

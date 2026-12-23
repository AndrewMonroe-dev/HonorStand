// The stand, part by part. Every drawing, cut list, sheet layout, shopping list and the weight and
// wind numbers come from this one file, so a change here shows up everywhere at once.
//
// Coordinates are inches. Looking at the stand from the road:
//   x runs left to right, 0 to 48.
//   y runs front to back. 0 is the front edge of the side panels, 24 the outside of the back.
//   z is height above the ground.

import { inches } from '../util.mjs';

export const KERF = 0.125; // saw blade width allowed between parts
export const SHEET = { w: 48, l: 96 };
export const STICK = 96; // 8 foot boards
export const SLOPE = 3 / 12; // roof pitch, 3 in 12
export const ROOF_DEG = (Math.atan(SLOPE) * 180) / Math.PI; // about 14 degrees
const COS = Math.cos(Math.atan(SLOPE));

// Underside of the roof deck at depth y.
export const roofZ = (y) => 82 - SLOPE * y;

export const MATERIALS = {
  ply: { name: '3/4" exterior plywood', short: 'Plywood', t: 0.75 },
  pt4x4: { name: '4x4 pressure treated, 8 ft', short: '4x4 treated', t: 3.5, w: 3.5 },
  pt2x4: { name: '2x4 pressure treated, 8 ft', short: '2x4 treated', t: 1.5, w: 3.5 },
  s2x4: { name: '2x4 lumber, 8 ft', short: '2x4', t: 1.5, w: 3.5 },
  s2x2: { name: '2x2 lumber, 8 ft', short: '2x2', t: 1.5, w: 1.5 },
  s1x2: { name: '1x2 lumber, 8 ft', short: '1x2', t: 0.75, w: 1.5 },
  poly: { name: 'Clear polycarbonate, 1/8"', short: 'Polycarbonate', t: 0.125 },
};

// Pounds per cubic inch, used only for the weight estimate.
const DENSITY = {
  ply: 34 / 1728,
  pt4x4: 40 / 1728,
  pt2x4: 40 / 1728,
  s2x4: 26 / 1728,
  s2x2: 26 / 1728,
  s1x2: 26 / 1728,
  poly: 75 / 1728,
};

// The roof deck is cut 36 5/8 long and runs down the slope from 9 1/2 in front of the stand.
export const ROOF = { len: 36.625, front: -9.5 };
ROOF.back = ROOF.front + ROOF.len * COS; // about 26, a little past the back
ROOF.topFront = roofZ(ROOF.front) + 0.75 / COS; // top of the deck at its front edge

// The display doors and their windows.
export const DOOR = { w: 20.6875, h: 42.5, z0: 36.125, gap: 0.125, border: 3 };
DOOR.x0 = 24 - DOOR.gap / 2 - DOOR.w; // left door's left edge
DOOR.win = { w: DOOR.w - 2 * DOOR.border, h: DOOR.h - 2 * DOOR.border };
DOOR.pane = { w: DOOR.win.w + 2, h: DOOR.win.h + 2 }; // polycarbonate overlaps 1" all round

// Cash slot in the front panel and the steel brackets under the counter ledge.
export const SLOT = { x0: 6, x1: 16, z0: 22, z1: 26 };
export const BRACKETS = [20, 38]; // x of each bracket's center, clear of the slot

// Shelf tops above the ground.
export const SHELVES = [50.25, 64.25];

// Every part. box is where it sits, for the drawings and the weight. Sloped parts have a shape instead.
// cut is the size to cut: [width, length] for plywood and polycarbonate, length for boards.
export const PARTS = [
  // ---- Base ----
  { id: 'skid', name: 'Skid', group: 'Base', mat: 'pt4x4', qty: 2, cut: 36, note: 'Runs front to back. Sticks out 12" behind the stand to resist tipping.',
    boxes: [[0.75, 4.25, 0, 36, 0, 3.5], [43.75, 47.25, 0, 36, 0, 3.5]] },
  { id: 'rail', name: 'Base rail', group: 'Base', mat: 'pt2x4', qty: 2, cut: 46.5, note: 'On edge across the front and back of the skids.',
    boxes: [[0.75, 47.25, 0, 1.5, 3.5, 7], [0.75, 47.25, 21.75, 23.25, 3.5, 7]] },
  { id: 'joist', name: 'Base joist', group: 'Base', mat: 'pt2x4', qty: 3, cut: 20.25, note: 'On edge between the rails: left, center and right.',
    boxes: [[0.75, 2.25, 1.5, 21.75, 3.5, 7], [23.25, 24.75, 1.5, 21.75, 3.5, 7], [45.75, 47.25, 1.5, 21.75, 3.5, 7]] },
  { id: 'floor', name: 'Floor', group: 'Base', mat: 'ply', qty: 1, cut: [46.5, 23.25], note: 'Sits on the base frame.',
    boxes: [[0.75, 47.25, 0, 23.25, 7, 7.75]] },

  // ---- Walls ----
  { id: 'side', name: 'Side panel', group: 'Walls', mat: 'ply', qty: 2, cut: [23.25, 78.5], note: `Cut from a 23 1/4" x 78 1/2" piece. The top slopes from 78 1/2" at the front to 72 11/16" at the back.`,
    boxes: [[0, 0.75, 0, 23.25, 3.5, 82], [47.25, 48, 0, 23.25, 3.5, 82]], sloped: true },
  { id: 'front', name: 'Lower front panel', group: 'Walls', mat: 'ply', qty: 1, cut: [48, 31.75], note: 'Covers the edges of both side panels. Cut the cash slot before you mount it.',
    boxes: [[0, 48, -0.75, 0, 3.5, 35.25]] },
  { id: 'upperback', name: 'Upper back panel', group: 'Walls', mat: 'ply', qty: 1, cut: [48, 40], note: 'From the counter to the roof.',
    boxes: [[0, 48, 23.25, 24, 36, 76]] },
  { id: 'lowerback', name: 'Lower back panel (fixed)', group: 'Walls', mat: 'ply', qty: 1, cut: [24, 32.5], note: 'The right half as you face the front. The left half is the cabinet door.',
    boxes: [[24, 48, 23.25, 24, 3.5, 36]] },
  { id: 'reardoor', name: 'Cabinet door', group: 'Walls', mat: 'ply', qty: 1, cut: [23.75, 32], note: 'Opens from the back. Leave 1/4" between it and the fixed panel, and 1/2" above the skid.',
    boxes: [[0, 23.75, 23.25, 24, 4, 36]] },

  // ---- Counter ----
  { id: 'counter', name: 'Counter', group: 'Counter', mat: 'ply', qty: 1, cut: [46.5, 32], note: 'Runs between the side panels and sticks out 8 3/4" past their front edges (8" past the front panel) as a ledge.',
    boxes: [[0.75, 47.25, -8.75, 23.25, 35.25, 36]] },
  { id: 'cleatCounterSide', name: 'Counter side cleat', group: 'Counter', mat: 's2x2', qty: 2, cut: 21.75, note: 'On each side panel, under the counter.',
    boxes: [[0.75, 2.25, 0, 21.75, 33.75, 35.25], [45.75, 47.25, 0, 21.75, 33.75, 35.25]] },
  { id: 'cleatCounterFront', name: 'Counter front cleat', group: 'Counter', mat: 's2x2', qty: 1, cut: 43.5, note: 'Behind the front panel, under the counter.',
    boxes: [[2.25, 45.75, 0, 1.5, 33.75, 35.25]] },
  { id: 'backrail', name: 'Counter back rail', group: 'Counter', mat: 's2x4', qty: 1, cut: 46.5, note: 'On edge under the back of the counter. Screw through the side panels into its ends.',
    boxes: [[0.75, 47.25, 21.75, 23.25, 31.75, 35.25]] },
  { id: 'cleatFrontCorner', name: 'Front corner cleat', group: 'Counter', mat: 's2x2', qty: 2, cut: 26, note: 'Upright in each front corner of the cabinet. Joins the front panel to the sides.',
    boxes: [[0.75, 2.25, 0, 1.5, 7.75, 33.75], [45.75, 47.25, 0, 1.5, 7.75, 33.75]] },
  { id: 'cleatBackCorner', name: 'Back corner cleat', group: 'Counter', mat: 's2x2', qty: 1, cut: 24, note: 'Upright in the back right corner of the cabinet, for the fixed back panel.',
    boxes: [[45.75, 47.25, 21.75, 23.25, 7.75, 31.75]] },
  { id: 'hingepost', name: 'Hinge post', group: 'Counter', mat: 's2x4', qty: 1, cut: 24, note: 'Upright behind the left edge of the fixed back panel. The door hinges bolt through into it.',
    boxes: [[24, 27.5, 21.75, 23.25, 7.75, 31.75]] },
  { id: 'stop', name: 'Lock stop', group: 'Counter', mat: 's1x2', qty: 1, cut: 24, note: 'On the left side panel at the back edge. The lock cam turns behind it.',
    boxes: [[0.75, 1.5, 21.75, 23.25, 7.75, 31.75]] },

  // ---- Display ----
  { id: 'stile', name: 'Display post', group: 'Display', mat: 's2x4', qty: 2, cut: 42, note: 'Upright in each front corner from the counter up to the header, wide face toward the road. The door hinges go on it.',
    boxes: [[0.75, 4.25, 0, 1.5, 36, 78], [43.75, 47.25, 0, 1.5, 36, 78]] },
  { id: 'header', name: 'Header', group: 'Display', mat: 's2x4', qty: 1, cut: 46.5, note: 'Across the top of the posts. Shim the small gap up to the roof.',
    boxes: [[0.75, 47.25, 0, 1.5, 78, 81.5]] },
  { id: 'shelf', name: 'Shelf', group: 'Display', mat: 'ply', qty: 2, cut: [46.5, 17], note: 'Notch both back corners 1 1/2" x 1 1/2" to clear the corner cleats.',
    boxes: SHELVES.map((top) => [0.75, 47.25, 6.25, 23.25, top - 0.75, top]) },
  { id: 'cleatShelf', name: 'Shelf cleat', group: 'Display', mat: 's2x2', qty: 4, cut: 15.5, note: 'Two under each shelf, one on each side panel.',
    boxes: SHELVES.flatMap((top) => [[0.75, 2.25, 6.25, 21.75, top - 2.25, top - 0.75], [45.75, 47.25, 6.25, 21.75, top - 2.25, top - 0.75]]) },
  { id: 'lip', name: 'Shelf lip', group: 'Display', mat: 's1x2', qty: 2, cut: 46.5, note: 'On edge along the front of each shelf so nothing slides off.',
    boxes: SHELVES.map((top) => [0.75, 47.25, 5.5, 6.25, top - 0.75, top + 0.75]) },
  { id: 'cleatBackUpper', name: 'Upper back corner cleat', group: 'Display', mat: 's2x2', qty: 2, cut: 37, note: 'Upright in each back corner above the counter.',
    boxes: [[0.75, 2.25, 21.75, 23.25, 37.5, 74.5], [45.75, 47.25, 21.75, 23.25, 37.5, 74.5]] },
  { id: 'cleatSeam', name: 'Back seam cleat', group: 'Display', mat: 's2x2', qty: 1, cut: 46.5, note: 'On top of the counter at the back, behind the seam between the back panels.',
    boxes: [[0.75, 47.25, 21.75, 23.25, 36, 37.5]] },
  { id: 'cleatBackTop', name: 'Back top cleat', group: 'Display', mat: 's2x2', qty: 1, cut: 46.5, note: 'Along the top of the upper back panel. The roof screws into it.',
    boxes: [[0.75, 47.25, 21.75, 23.25, 74.5, 76]] },
  { id: 'door', name: 'Display door', group: 'Display', mat: 'ply', qty: 2, cut: [DOOR.w, DOOR.h], note: `Cut a ${inches(DOOR.win.w)} x ${inches(DOOR.win.h)} window in each, leaving a 3" border.`,
    boxes: [[DOOR.x0, DOOR.x0 + DOOR.w, -0.75, 0, DOOR.z0, DOOR.z0 + DOOR.h], [24 + DOOR.gap / 2, 24 + DOOR.gap / 2 + DOOR.w, -0.75, 0, DOOR.z0, DOOR.z0 + DOOR.h]] },
  { id: 'pane', name: 'Door window', group: 'Display', mat: 'poly', qty: 2, cut: [DOOR.pane.w, DOOR.pane.h], note: 'Screws to the inside of each door, 1" past the window all round.',
    boxes: [[DOOR.x0 + 2, DOOR.x0 + 2 + DOOR.pane.w, 0, 0.125, DOOR.z0 + 2, DOOR.z0 + 2 + DOOR.pane.h], [24 + DOOR.gap / 2 + 2, 24 + DOOR.gap / 2 + 2 + DOOR.pane.w, 0, 0.125, DOOR.z0 + 2, DOOR.z0 + 2 + DOOR.pane.h]] },

  // ---- Roof ----
  { id: 'roof', name: 'Roof deck', group: 'Roof', mat: 'ply', qty: 1, cut: [48, ROOF.len], note: `Overhangs 9 1/2" in front and about 2" at the back. Slope 3 in 12.`, sloped: true },
  { id: 'cleatRoof', name: 'Roof cleat', group: 'Roof', mat: 's2x2', qty: 2, cut: 20.875, note: 'Along the top of each side panel, between the header and the back top cleat. Cut both ends at 14 degrees.', sloped: true },
  { id: 'fascia', name: 'Sign board', group: 'Roof', mat: 'ply', qty: 1, cut: [48, 5.5], note: 'Across the front edge of the roof. Paint the stand name on it.',
    boxes: [[0, 48, ROOF.front - 0.75, ROOF.front, ROOF.topFront - 5.5, ROOF.topFront]] },
  { id: 'block', name: 'Sign block', group: 'Roof', mat: 's2x2', qty: 3, cut: 4, note: 'Under the roof edge behind the sign board: left, middle and right.',
    boxes: [4, 24, 44].map((cx) => [cx - 2, cx + 2, ROOF.front, ROOF.front + 1.5, roofZ(ROOF.front + 1.5) - 1.5, roofZ(ROOF.front + 1.5)]) },

  // ---- Pay board ----
  { id: 'payboard', name: 'Pay board cover', group: 'Pay board', mat: 'poly', qty: 1, cut: [18, 24], note: 'Over an 11" x 17" sign on the outside of the left side panel, held with tamper-resistant screws.',
    boxes: [[-0.125, 0, 2.5, 20.5, 42, 66]] },
];

// Sloped parts get their volume worked out by hand for the weight.
const SLOPED_VOLUME = {
  side: 23.25 * ((78.5 + (roofZ(23.25) - 3.5)) / 2) * 0.75,
  roof: 48 * ROOF.len * 0.75,
  cleatRoof: 20.875 * 1.5 * 1.5,
};
const SLOPED_CENTER = {
  side: { y: 11.4, z: 42 },
  roof: { y: (ROOF.front + ROOF.back) / 2, z: roofZ((ROOF.front + ROOF.back) / 2) + 0.4 },
  cleatRoof: { y: 11.6, z: roofZ(11.6) - 0.75 },
};

// Things bought, not cut, with a weight and a place for the weight estimate.
export const BOUGHT_WEIGHT = [
  { name: 'Steel drop box (assumed)', lb: 25, x: 11, y: 4, z: 18 },
  { name: 'Corrugated roofing', lb: 6, x: 24, y: 8.3, z: 81 },
  { name: 'Brackets, hinges, locks, screws and paint (assumed)', lb: 15, x: 24, y: 10, z: 40 },
];

const boxVolume = (b) => (b[1] - b[0]) * (b[3] - b[2]) * (b[5] - b[4]);

export function weight() {
  let total = 0;
  const m = { x: 0, y: 0, z: 0 };
  const add = (lb, x, y, z) => {
    total += lb;
    m.x += lb * x;
    m.y += lb * y;
    m.z += lb * z;
  };
  for (const p of PARTS) {
    const d = DENSITY[p.mat];
    if (p.sloped) {
      const v = SLOPED_VOLUME[p.id] * (p.id === 'side' || p.id === 'cleatRoof' ? 2 : 1);
      const c = SLOPED_CENTER[p.id];
      add(v * d, 24, c.y, c.z);
      continue;
    }
    for (const b of p.boxes) add(boxVolume(b) * d, (b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2);
  }
  for (const b of BOUGHT_WEIGHT) add(b.lb, b.x, b.y, b.z);
  return { lb: total, cg: { x: m.x / total, y: m.y / total, z: m.z / total } };
}

// Wind pushing on the stand: q = 0.00256 V^2 pounds per square foot, times a shape factor of 1.3.
// The stand tips over the bottom edge farthest from the wind. This ignores lift under the roof
// and the counter, so treat the speeds as an upper bound.
export const WIND_SHAPE = 1.3;
const FACES = {
  back: { area: (48 * (76 - 3.5) + 48 * (ROOF.topFront - roofZ(ROOF.back)) + 2 * 3.5 * 3.5) / 144, z: 44.3, edge: (cg) => cg.y },
  front: { area: (48 * (ROOF.topFront - 3.5) + 2 * 3.5 * 3.5) / 144, z: 44.5, edge: (cg) => 36 - cg.y },
  side: { area: (23.25 * ((78.5 + roofZ(23.25) - 3.5) / 2) + 36 * 3.5 + ROOF.len * 1.5) / 144, z: 40, edge: (cg) => cg.x - 0.75 },
};

export function tipSpeeds() {
  const w = weight();
  const out = {};
  for (const [face, f] of Object.entries(FACES)) {
    const resist = w.lb * f.edge(w.cg); // pound-inches
    const perV2 = 0.00256 * WIND_SHAPE * f.area * f.z; // pound-inches per mph squared
    out[face] = { mph: Math.sqrt(resist / perV2), area: f.area, resist, perV2 };
  }
  return out;
}

// What the two back anchors must hold together for wind from behind at a given speed.
export function anchorLoad(mph) {
  const t = tipSpeeds().back;
  const over = t.perV2 * mph * mph - t.resist;
  return Math.max(0, over / 34); // anchors 2" from the back end of the skids, 34" from the front edge
}

// ---- Plywood layout: four sheets, parts placed [x, y] from the sheet's corner ----
export const SHEETS = [
  { id: 'A', parts: [['side', 0, 0], ['side', 23.25 + KERF, 0], ['shelf', 0, 78.5 + KERF]] },
  { id: 'B', parts: [['upperback', 0, 0], ['front', 0, 40 + KERF], ['floor', 0, 40 + 31.75 + 2 * KERF]] },
  { id: 'C', parts: [['counter', 0, 0], ['lowerback', 0, 32 + KERF], ['reardoor', 24 + KERF, 32 + KERF], ['shelf', 0, 32 + 32.5 + 2 * KERF]] },
  { id: 'D', parts: [['roof', 0, 0], ['door', 0, ROOF.len + KERF], ['door', DOOR.w + KERF, ROOF.len + KERF], ['fascia', 0, ROOF.len + DOOR.h + 2 * KERF]] },
];

export const partById = (id) => PARTS.find((p) => p.id === id);

export function sheetPieces() {
  return SHEETS.map((s) => ({
    id: s.id,
    pieces: s.parts.map(([id, x, y]) => {
      const p = partById(id);
      return { id, name: p.name, x, y, w: p.cut[0], l: p.cut[1] };
    }),
  }));
}

// ---- Boards: first fit, longest first, with a saw kerf between cuts ----
export function boardPlan(mat) {
  const cuts = [];
  for (const p of PARTS) if (p.mat === mat) for (let i = 0; i < p.qty; i += 1) cuts.push({ id: p.id, name: p.name, len: p.cut });
  cuts.sort((a, b) => b.len - a.len);
  const sticks = [];
  for (const c of cuts) {
    let s = sticks.find((st) => st.used + (st.cuts.length ? KERF : 0) + c.len <= STICK);
    if (!s) {
      s = { used: 0, cuts: [] };
      sticks.push(s);
    }
    s.used += (s.cuts.length ? KERF : 0) + c.len;
    s.cuts.push(c);
  }
  return sticks;
}

export const BOARD_MATS = ['pt4x4', 'pt2x4', 's2x4', 's2x2', 's1x2'];
// Extra boards to buy beyond the plan, because 2x2s are often warped or knotted.
export const SPARES = { s2x2: 1 };

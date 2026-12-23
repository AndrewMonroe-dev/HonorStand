// What to buy. Board and sheet counts come from the cutting plans in model.mjs, so they always match.
// Prices are store snapshots from December 2026 (low and high of the stores checked). null means not priced.

import { boardPlan, SHEETS, SPARES, MATERIALS } from './model.mjs';

const boards = (mat) => boardPlan(mat).length + (SPARES[mat] || 0);

export const SHOPPING = [
  { group: 'Lumber and plywood' },
  { name: '3/4" sanded plywood, 4 x 8 ft (exterior glue)', qty: SHEETS.length, each: [68.98, 68.98], note: 'Sheets A to D. Ask for exterior grade.' },
  { name: MATERIALS.pt4x4.name, qty: boards('pt4x4'), each: [16, 25], note: 'The two skids.' },
  { name: MATERIALS.pt2x4.name, qty: boards('pt2x4'), each: [4.48, 4.88], note: 'The base frame.' },
  { name: MATERIALS.s2x4.name, qty: boards('s2x4'), each: [3.85, 4.15], note: 'Posts, header, counter back rail, hinge post.' },
  { name: MATERIALS.s2x2.name, qty: boards('s2x2'), each: null, note: `Cleats. Includes ${SPARES.s2x2} spare, because 2x2s are often warped.` },
  { name: MATERIALS.s1x2.name, qty: boards('s1x2'), each: null, note: 'Shelf lips and the lock stop.' },

  { group: 'Windows, roof and pay board' },
  { name: 'Clear polycarbonate, 1/8", 36 x 48 in', qty: 1, each: [63.61, 109], note: 'Both door windows come from this one sheet. The high price is a thinner name brand sheet.' },
  { name: 'Clear polycarbonate, 18 x 24 in', qty: 1, each: null, note: 'Pay board cover.' },
  { name: 'Corrugated roof panel, 26 in x 8 ft', qty: 1, each: [26.97, 33.18], note: 'Cut in two, about 38" each.' },
  { name: 'Drip edge, 10 ft', qty: 2, each: null, note: 'Around the roof deck edges.' },
  { name: 'Roofing screws with sealing washers', qty: 1, each: null, unit: 'bag', note: 'For the roof panel.' },
  { name: 'Foam closure strips for the roof panel', qty: 1, each: null, unit: 'set', note: 'Optional. Keeps wasps and rain out of the ribs.' },

  { group: 'Money and locks' },
  { name: 'Steel drop box, through-the-wall type', qty: 1, each: [106.9, 163.5], note: 'Buy this first. The cash slot is cut to fit it.' },
  { name: 'Keyed cam lock for a 3/4" panel, offset cam about 1 3/4"', qty: 1, each: null, note: 'Locks the cabinet door.' },
  { name: 'Security hinges with pins that cannot be pulled, 3"', qty: 3, each: null, note: 'Cabinet door.' },
  { name: '1/4" carriage bolts, 1 1/2" long, with nuts and washers', qty: 9, each: null, note: 'Hinges to the cabinet door.' },
  { name: '1/4" carriage bolts, 3" long, with nuts and washers', qty: 9, each: null, note: 'Hinges through the hinge post.' },
  { name: 'Hasp and padlock', qty: 1, each: null, unit: 'set', note: 'Locks the display doors.' },
  { name: 'Tamper-resistant pin screws (Torx) and the matching bit', qty: 8, each: null, note: 'Pay board cover, so nobody can slip a fake code under it.' },

  { group: 'Doors and display' },
  { name: 'T hinges, 3"', qty: 6, each: null, note: 'Three per display door.' },
  { name: 'Magnetic catches', qty: 2, each: null, note: 'Hold the display doors shut.' },
  { name: 'Door pulls', qty: 3, each: null, note: 'Two display doors and the cabinet door.' },
  { name: 'Pan head screws, #8 x 3/4", with washers', qty: 40, each: null, note: 'Hold the window panes.' },
  { name: 'Steel shelf brackets, 8 x 10 in, with bolts and screws', qty: 2, each: null, note: 'Under the counter ledge.' },
  { name: 'Louvered vents, 4"', qty: 4, each: null, note: 'Two on each side, to let heat out.' },

  { group: 'Base and anchors' },
  { name: 'Structural screws, 5/16 x 6 in', qty: 12, each: null, note: 'Base frame to the skids.' },
  { name: 'Eye bolts, 3/8 x 6 in, with nuts and washers', qty: 4, each: null, note: 'Sideways through the skids.' },
  { name: 'Auger ground anchors', qty: 1, each: [34.99, 44.99], unit: 'pack of 4', note: 'Check the rated pull on the package.' },
  { name: 'Chain, 1/4"', qty: 6, each: null, unit: 'ft', note: 'Eye bolts to the anchors.' },
  { name: 'Quick links, 1/4"', qty: 8, each: null, note: 'Two per chain.' },

  { group: 'Screws, glue and paint' },
  { name: 'Exterior screws, #8 x 1 5/8"', qty: 1, each: null, unit: '1 lb box', note: 'Plywood to cleats and frame.' },
  { name: 'Exterior screws, #9 x 2 1/2"', qty: 1, each: null, unit: '1 lb box', note: 'Frame joints and through the sides into board ends.' },
  { name: 'Exterior wood glue', qty: 1, each: null, unit: 'bottle', note: 'On every cleat and joint.' },
  { name: 'Exterior primer', qty: 1, each: null, unit: 'gallon', note: 'Every face and edge, before assembly.' },
  { name: 'Exterior paint', qty: 1, each: null, unit: 'gallon', note: 'Two coats.' },
  { name: 'Exterior caulk', qty: 1, each: null, unit: 'tube', note: 'Back panel seam and roof edges.' },
  { name: 'Cedar shims', qty: 1, each: null, unit: 'pack', note: 'Fill the gap between the header and the roof.' },

  { group: 'Optional' },
  { name: 'Paver base or gravel, 0.5 cu ft bags', qty: 6, each: null, note: 'A level pad 4 x 4 ft and 2" deep.' },
];

export function pricedTotal() {
  let lo = 0;
  let hi = 0;
  for (const s of SHOPPING) {
    if (!s.each) continue;
    lo += s.qty * s.each[0];
    hi += s.qty * s.each[1];
  }
  return { lo, hi };
}

export const TOOLS = [
  'Circular saw with a fine plywood blade, and a straight board or track to guide long cuts (or have the store make the long cuts)',
  'Jigsaw, for the windows, the cash slot, the notches and the side panel slopes',
  'Drill and driver, with a 1/8" pilot bit, 1/4" and 3/8" bits, and hole saws or spade bits sized to the vents and the cam lock',
  'Miter saw or a speed square, for the 14 degree roof cleat ends',
  'Tape measure, pencil, speed square, 4 ft level, and at least two clamps',
  'Socket wrench for the eye bolts and carriage bolts',
  'Sanding block, caulk gun, brushes and a small roller',
  'Safety glasses, hearing protection and work gloves',
  'A helper. Big panels are awkward alone, and the finished stand weighs about 370 lb.',
];

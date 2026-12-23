// The Build page: drawings, cut list, cutting plans, shopping list, steps, anchoring and care.

import { html, raw, inches, dollars } from '../util.mjs';
import { rel } from '../layout.mjs';
import { callout, tiles, table } from '../pages/parts.mjs';
import { PARTS, MATERIALS, SHEETS, SHELVES, SLOT, BRACKETS, DOOR, ROOF, ROOF_DEG, weight, tipSpeeds, anchorLoad, boardPlan, BOARD_MATS } from './model.mjs';
import { standDrawings, sheetDrawings, boardDrawing } from './drawings.mjs';
import { SHOPPING, TOOLS, pricedTotal } from './shopping.mjs';

const PATH = 'guide/stand.html';

// Standalone copies of every drawing, written next to the page by the build.
export function drawingFiles() {
  return [...standDrawings(), ...sheetDrawings(), boardDrawing()].map((sh) => ({
    path: `guide/drawings/${sh.id.replace(/^dwg-/, '')}.svg`,
    content: `<?xml version="1.0" encoding="UTF-8"?>\n${sh.svg()}\n`,
  }));
}

function figure(sh, caption) {
  const file = `drawings/${sh.id.replace(/^dwg-/, '')}.svg`;
  return html`<figure id="${sh.id}">
<div class="drawing-wrap">${raw(sh.svg())}</div>
<figcaption>${caption} <a href="${file}">Open full size</a></figcaption>
</figure>`;
}

const cutSize = (p) => {
  if (Array.isArray(p.cut)) return `${inches(p.cut[0])} x ${inches(p.cut[1])}`;
  return inches(p.cut);
};

function cutList() {
  const rows = [];
  let group = null;
  for (const p of PARTS) {
    if (p.group !== group) {
      group = p.group;
      rows.push({ group });
    }
    rows.push([p.name, String(p.qty), cutSize(p), MATERIALS[p.mat].short, p.note]);
  }
  return table({ caption: 'Every part, by where it goes', head: ['Part', 'Qty', 'Cut size', 'Material', 'Notes'], rows, numeric: [1] });
}

function shoppingList() {
  const t = pricedTotal();
  const price = (s) => {
    if (!s.each) return 'Not priced';
    const [lo, hi] = s.each;
    return lo === hi ? dollars(lo) : `${dollars(lo)} to ${dollars(hi)}`;
  };
  const rows = SHOPPING.map((s) => (s.group ? { group: s.group } : [s.name, s.unit ? `${s.qty} ${s.unit}` : String(s.qty), price(s), s.note]));
  return table({
    caption: 'Shopping list',
    head: ['Item', 'Qty', 'Price each (Dec 2026)', 'What it is for'],
    rows,
    numeric: [1, 2],
    foot: ['Priced items, total', '', `${dollars(t.lo)} to ${dollars(t.hi)}`, 'Everything marked Not priced is extra.'],
  });
}

function cleatTable() {
  // Heights are from the side panel's bottom edge, which sits 3 1/2" off the ground on the skids.
  const up = (z) => inches(z - 3.5);
  const rows = [
    ['Front corner cleat (2x2, 26")', 'Both', `Upright along the front edge, bottom ${up(7.75)} up`],
    ['Counter side cleat (2x2, 21 3/4")', 'Both', `Top edge ${up(35.25)} up, from the front edge back`],
    ['Shelf cleats (2x2, 15 1/2")', 'Both', `Top edges ${up(SHELVES[0] - 0.75)} and ${up(SHELVES[1] - 0.75)} up, starting 6 1/4" back from the front edge`],
    ['Upper back corner cleat (2x2, 37")', 'Both', `Upright along the back edge, bottom ${up(37.5)} up`],
    ['Roof cleat (2x2, 20 7/8")', 'Both', 'Flush with the sloped top edge, starting 1 1/2" back from the front edge'],
    ['Back corner cleat (2x2, 24")', 'Right only', `Upright along the back edge, bottom ${up(7.75)} up`],
    ['Lock stop (1x2, 24")', 'Left only', `Upright along the back edge, bottom ${up(7.75)} up, its wide face against the panel`],
  ];
  return table({ caption: 'Cleats on the side panels (heights from the panel\'s bottom edge)', head: ['Cleat', 'Panel', 'Where'], rows });
}

function windTables() {
  const t = tipSpeeds();
  const mph = (v) => `${Math.round(v)} mph`;
  const lb = (v) => `${Math.round(v / 10) * 10} lb`;
  const tip = table({
    caption: 'Wind that would tip it over with no anchors',
    head: ['Wind from', 'Tips at about'],
    rows: [
      ['Behind (pushes it toward the road)', mph(t.back.mph)],
      ['The front', mph(t.front.mph)],
      ['Either side', mph(t.side.mph)],
    ],
    numeric: [1],
  });
  const load = table({
    caption: 'What the two back anchors hold together, with wind from behind',
    head: ['Wind', 'Pull on the back anchors'],
    rows: [
      ['40 mph', lb(anchorLoad(40))],
      ['58 mph (severe thunderstorm warning level)', lb(anchorLoad(58))],
      ['70 mph', lb(anchorLoad(70))],
      ['90 mph', lb(anchorLoad(90))],
    ],
    numeric: [1],
  });
  return { tip, load, back: Math.round(t.back.mph) };
}

export function standPage() {
  const w = weight();
  const total = pricedTotal();
  const [front, open, side, back, base, door] = standDrawings();
  const sheets = sheetDrawings();
  const boards = boardDrawing();
  const wind = windTables();
  const boardCount = BOARD_MATS.reduce((n, m) => n + boardPlan(m).length, 0);
  const link = (to) => rel(PATH, to);

  const body = html`
<h1>Build the stand</h1>
<p class="lede">A wooden stand with a roof, a lockable display with windowed doors, a counter, and a locked cabinet that holds a steel cash box. Written for whoever builds it. Every size below comes from one model, so the drawings, cut list and shopping list agree.</p>
${tiles([
    { value: '48 x 36 in', label: 'Footprint on the ground' },
    { value: inches(ROOF.topFront), label: 'Tall, to the top of the roof deck' },
    { value: '36 in', label: 'Counter height' },
    { value: `${Math.round(w.lb / 10) * 10} lb`, label: 'Weight when finished, about' },
    { value: `${SHEETS.length} sheets`, label: '3/4 in plywood' },
    { value: `$${Math.round(total.lo)} to $${Math.round(total.hi)}`, label: 'Priced materials, December 2026' },
  ])}
<nav class="toc" aria-label="On this page"><h2>On this page</h2><ol>
<li><a href="#before">Before you start</a></li>
<li><a href="#drawings">Drawings</a></li>
<li><a href="#cut-list">Cut list</a></li>
<li><a href="#plywood">Cutting the plywood</a></li>
<li><a href="#boards">Cutting the boards</a></li>
<li><a href="#shopping">Shopping list</a></li>
<li><a href="#tools">Tools</a></li>
<li><a href="#build">Build it, step by step</a></li>
<li><a href="#anchor">Place and anchor it</a></li>
<li><a href="#care">Care</a></li>
</ol></nav>

<h2 id="before">Before you start</h2>
<ul class="checklist">
<li><strong>Get the zoning answer first.</strong> Do not buy materials until the email on the <a href="${link('guide/permission.html')}">Permission</a> page comes back yes.</li>
<li><strong>Buy the drop box first.</strong> The cash slot in the front panel is cut to fit it.</li>
<li><strong>Measure your plywood.</strong> Many sheets are 47 7/8 x 95 7/8 in. The layouts fit that. The four full-width pieces then come out 1/8 in narrow, so center them and nobody will see it.</li>
<li><strong>Call MISS DIG 811</strong> at least 3 business days before screwing in the ground anchors.</li>
<li><strong>Read every step once</strong> before cutting anything.</li>
</ul>

<h2 id="drawings">Drawings</h2>
<p>Sizes are in inches. Left and right are as you face the stand from the road.</p>
${figure(front, 'Front, doors closed. The sign board, display doors, counter ledge, steel brackets and cash slot.')}
${figure(open, 'Front with the doors off. Two shelves with lips above a 36 in counter.')}
${figure(side, 'Left side. The roof slopes toward the back. The pay board and two vents go on this side.')}
${figure(back, 'Back. The cabinet door opens from behind on hinges whose pins cannot be pulled, and locks with a key.')}
${figure(base, 'Base from above. Skids, the treated frame, and a chain from each eye bolt to a ground anchor.')}
${figure(door, 'One display door. Make two the same, each with a clear pane screwed inside.')}

<h2 id="cut-list">Cut list</h2>
${cutList()}

<h2 id="plywood">Cutting the plywood</h2>
<p>Four sheets. Gray is waste. Lay out every piece in pencil and label it before you cut.</p>
<div class="drawing-grid">
${sheets.map((sh, i) => figure(sh, `Sheet ${SHEETS[i].id}.`))}
</div>
${callout('note', 'Cutting notes', html`<ul>
<li>Side panels (sheet A): mark 78 1/2 in up the front edge and 72 11/16 in up the back edge, join the marks, and cut. Lay them out mirrored as shown, so both good faces end up outside.</li>
<li>Display doors (sheet D): cut a ${inches(DOOR.win.w)} x ${inches(DOOR.win.h)} window in each, leaving a 3 in border. Drill a 1/2 in hole inside each corner, then cut between the holes with a jigsaw.</li>
<li>Shelves: notch both back corners 1 1/2 x 1 1/2 in so they fit around the corner cleats.</li>
<li>Cash slot (sheet B): the drawings show a ${inches(SLOT.x1 - SLOT.x0)} x ${inches(SLOT.z1 - SLOT.z0)} slot, ${inches(SLOT.x0)} from the left edge, with its bottom ${inches(SLOT.z0 - 7.75)} above the cabinet floor. Size and place yours to match the drop box's own instructions.</li>
</ul>`)}

<h2 id="boards">Cutting the boards</h2>
<p>${boardCount} boards, all 8 ft long. Cut the longest pieces first. Each gap between pieces allows for the saw blade.</p>
${figure(boards, 'Each bar is one 8 ft board.')}
<p>Cut both ends of each roof cleat at ${Math.round(ROOF_DEG)} degrees, parallel to each other, so they sit flat under the roof slope.</p>

<h2 id="shopping">Shopping list</h2>
<p>Prices are what stores listed in December 2026. Expect them to move. Bring the cut list so the store can make the long plywood cuts if you do not have a guide for your saw.</p>
${shoppingList()}

<h2 id="tools">Tools</h2>
<ul>${TOOLS.map((t) => html`<li>${t}</li>`)}</ul>

<h2 id="build">Build it, step by step</h2>
${callout('note', 'Glue, then screw', html`<p>Put exterior glue on every joint. Drill a pilot hole near board ends. Use 1 5/8 in screws through plywood into cleats, and 2 1/2 in screws through the sides into board ends and for frame joints.</p>`)}

<h3>1. Cut and prime</h3>
<ol class="steps">
<li><strong>Cut every piece</strong> from the sheet and board diagrams. Label each one in pencil.</li>
<li><strong>Cut the openings:</strong> door windows, shelf notches, the cash slot, four vent holes in the side panels (two per side, where the side drawing shows), and the cam lock hole in the cabinet door, 3 in from the edge that closes against the left side panel and 6 in below its top.</li>
<li><strong>Sand and prime</strong> every face and every edge before assembly. Plywood edges soak up water. Treated lumber can be left bare.</li>
</ol>

<h3>2. Base</h3>
<ol class="steps">
<li><strong>Build the frame.</strong> Stand the two treated base rails on edge, front and back, with three treated joists on edge between them (left, center, right). The frame is 46 1/2 x 23 1/4 in. Glue and screw three screws per joint. Measure both diagonals. When they match, it is square.</li>
<li><strong>Set it on the skids.</strong> Lay the two 4x4 skids parallel, 46 1/2 in apart outside to outside, front ends even. Set the frame on top, front and outside faces flush. Drive the twelve 5/16 x 6 in structural screws down through the frame into the skids: two at each corner and two through each end joist.</li>
<li><strong>Eye bolts.</strong> Drill a 3/8 in hole sideways through each skid, 2 in from each end, halfway up. Fit the eye bolts with the eye outside and the washer and nut inside.</li>
<li><strong>Floor.</strong> Glue and screw the floor to the frame every 8 in.</li>
</ol>

<h3>3. Walls, counter and cabinet</h3>
<ol class="steps">
<li><strong>Cleats on the side panels.</strong> Lay each side panel flat, inside face up, and glue and screw on its cleats from the table below. Drive the screws from the outside of the panel. Fill and paint over the heads later.</li>
</ol>
${cleatTable()}
<ol class="steps" start="2">
<li><strong>Stand up the sides.</strong> With a helper, stand each side panel against an end of the base frame, bottom edges level with the bottom of the frame, front edges even with the front rail. Screw through the panel into the end joist and the rail ends.</li>
<li><strong>Counter back rail.</strong> Fit the 2x4 on edge between the sides at the back, top edge level with the counter side cleats and back face even with the panel edges. Screw through the sides into its ends.</li>
<li><strong>Counter front cleat.</strong> Fit it between the counter side cleats at the front, tops level. Screw it to the side cleats at an angle.</li>
<li><strong>Front panel.</strong> Glue and screw the lower front panel to the front corner cleats, the front base rail and the counter front cleat. Its top is level with the cleat tops and it covers the front edges of both side panels.</li>
<li><strong>Counter.</strong> Set it on the cleats and the back rail, back edge flush, so it sticks out 8 in past the front panel. Glue and screw it down every 8 in.</li>
<li><strong>Ledge brackets.</strong> Fit the two steel brackets under the ledge, centered ${inches(BRACKETS[0])} and ${inches(BRACKETS[1])} from the left edge, clear of the cash slot. Screw them to the ledge and bolt them through the front panel.</li>
<li><strong>Hinge post.</strong> Stand the 2x4 hinge post upright at the back with its left face 24 in from the outside of the left side panel and its back face even with the panel edges. Screw it to the floor and the counter back rail at an angle.</li>
<li><strong>Fixed back panel.</strong> Screw the lower back panel over the right half of the back: into the hinge post, the back corner cleat, the base rail and the counter back rail. Its top is level with the counter.</li>
<li><strong>Cabinet door.</strong> Hang the cabinet door on the three security hinges, bolted through with carriage bolts: 3 in bolts through the hinge post, 1 1/2 in bolts through the door. Round heads outside, nuts inside. Leave 1/4 in between the door and the fixed panel and 1/2 in above the skid.</li>
<li><strong>Cam lock.</strong> Fit the lock in its hole. With the door shut, turn the key and check that the cam swings behind the lock stop.</li>
<li><strong>Drop box.</strong> Set the box on the cabinet floor behind the slot and bolt it down as its instructions say. Drop in a folded bill and a coin from outside and check both land in the box.</li>
</ol>

<h3>4. Display</h3>
<ol class="steps">
<li><strong>Posts.</strong> Stand a 42 in 2x4 upright in each front corner on the counter, wide face toward the road, edge against the side panel. Screw through the side panel into each post.</li>
<li><strong>Header.</strong> Set the 46 1/2 in 2x4 on edge across the tops of the posts, front faces even. Screw down into the posts and through the side panels into its ends.</li>
<li><strong>Back cleats.</strong> Screw the back seam cleat on top of the counter along its back edge. Fit the back top cleat between the sides on top of the upper back corner cleats and screw through the sides into its ends.</li>
<li><strong>Upper back panel.</strong> Glue and screw it to the seam cleat, the corner cleats and the back top cleat. It covers the back edges of the side panels and its bottom edge meets the fixed lower panel. Caulk that seam.</li>
<li><strong>Shelves.</strong> Set each shelf on its cleats with the notches around the back corner cleats and screw it down. Glue and screw a 1x2 lip on edge along the front of each shelf, standing 3/4 in above it.</li>
<li><strong>Window panes.</strong> Peel the film and screw a ${inches(DOOR.pane.w)} x ${inches(DOOR.pane.h)} pane to the inside of each door, 1 in past the window all round. Drill the pane holes 1/16 in bigger than the screws and do not overtighten. Polycarbonate grows and shrinks with the weather.</li>
<li><strong>Hang the doors.</strong> Three T hinges per door: the strap on the door border, the leaf on the post. Leave 1/8 in between the doors and 1/8 in above the counter. Add a magnetic catch for each door on the header, a pull near each door's center edge, and the hasp across the center gap.</li>
</ol>

<h3>5. Roof</h3>
<ol class="steps">
<li><strong>Sign blocks.</strong> Screw the three 4 in 2x2 blocks to the underside of the roof deck, flush with its front edge: left, middle and right.</li>
<li><strong>Roof deck.</strong> Set the deck on the side panels, the header and the back top cleat with 9 1/2 in hanging over the front. Shim any gap above the header. Screw down into the roof cleats, header and back top cleat every 8 in.</li>
<li><strong>Sign board.</strong> Screw it to the sign blocks, its top level with the top of the deck.</li>
<li><strong>Roofing.</strong> Fit drip edge around the deck. Cut the roof panel into two pieces about 38 in long. Lap them one rib, let them hang about 1 in past the front, and fasten with the roofing screws where the panel maker says.</li>
</ol>

<h3>6. Finish</h3>
<ol class="steps">
<li><strong>Vents.</strong> Fit the four louvered vents with the louvers pointing down.</li>
<li><strong>Pay board.</strong> On the outside of the left side panel, 2 1/2 in back from the front edge with its bottom ${inches(42)} above the ground, lay the printed sign under the 18 x 24 in cover and fix the cover with the eight tamper-resistant screws. What goes on the sign is on the <a href="${link('guide/money.html')}#pay-board">Money</a> page.</li>
<li><strong>Paint.</strong> Fill the screw heads, caulk the seams, and give everything two coats of exterior paint. Paint the stand's name on the sign board.</li>
<li><strong>Check it.</strong> Doors swing freely and latch. The hasp and cam lock work. A bill and a coin both land in the box. No screw tips poke out anywhere a hand goes.</li>
</ol>

<h2 id="anchor">Place and anchor it</h2>
<ol class="steps">
<li><strong>Pick the spot.</strong> On your own land and outside the road right-of-way, where a car can pull fully off the road and a customer can stand at the front and the left side without stepping into traffic.</li>
<li><strong>Make it level.</strong> Level the ground, or lay a 4 x 4 ft gravel pad about 2 in deep.</li>
<li><strong>Move it in.</strong> It weighs about ${Math.round(w.lb / 10) * 10} lb finished. Move it before the drop box and doors go in, or with four people.</li>
<li><strong>Anchor it.</strong> Screw an auger anchor into undisturbed ground about 9 in out from each eye bolt, leaning slightly away from the stand. Chain each eye bolt to its anchor with quick links, snug with no slack.</li>
</ol>
${callout('stop', 'The anchors are not optional', html`<p>With no anchors, wind from behind at about ${wind.back} mph would tip the stand toward the road. Gusts that strong are not rare. Wind from behind is its weak direction because the skids stick out at the back, leaving the front clear for customers.</p>`)}
${wind.tip}
${wind.load}
<p class="small muted">These numbers use the standard wind pressure formula with a shape factor of 1.3 and the stand's weight and balance from the model. They ignore wind lifting under the roof and counter, so treat them as the best case. Holding power drops in wet or sandy soil, so use the longest anchors you can screw fully in and choose ones rated well above these pulls.</p>

<h2 id="care">Care</h2>
<ul>
<li><strong>Every night:</strong> bring all stock inside and empty the drop box. Close and lock the doors.</li>
<li><strong>When a severe thunderstorm warning is issued:</strong> close it up early and bring everything in.</li>
<li><strong>Monthly and after storms:</strong> check the chains, the anchors, the roof screws and the pay board screws.</li>
<li><strong>Each spring:</strong> touch up the paint, most of all on edges and the counter top.</li>
<li><strong>Winter:</strong> brush heavy snow off the roof.</li>
</ul>
`;

  return {
    path: PATH,
    title: 'Build the stand',
    description: 'Drawings, cut list, plywood and board cutting plans, shopping list, step by step assembly and anchoring for a wooden roadside honor stand.',
    body,
  };
}


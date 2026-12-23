// The guide site: the stand model's cutting plans, the 100 items, the shopping list, and the built pages.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inches } from '../../src/util.mjs';
import { PARTS, SHEET, STICK, KERF, DOOR, sheetPieces, boardPlan, BOARD_MATS, weight, tipSpeeds, anchorLoad, roofZ } from '../../src/stand/model.mjs';
import { SHOPPING, pricedTotal } from '../../src/stand/shopping.mjs';
import { ITEMS, CATEGORIES, FLAGS, EXCLUDED } from '../../src/items/data.mjs';
import { generate } from '../../tools/build.mjs';
import { lintSite } from '../../tools/lint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('inches() rounds to the nearest sixteenth and reduces fractions', () => {
  assert.equal(inches(36.625), '36 5/8"');
  assert.equal(inches(78.5), '78 1/2"');
  assert.equal(inches(20.6875), '20 11/16"');
  assert.equal(inches(0.0625), '1/16"');
  assert.equal(inches(48), '48"');
  assert.equal(inches(14.25, { mark: false }), '14 1/4');
  assert.equal(inches(roofZ(23.25)), '76 3/16"');
});

test('every plywood piece fits on its sheet, with a saw kerf between pieces', () => {
  for (const s of sheetPieces()) {
    for (const p of s.pieces) {
      assert.ok(p.x >= 0 && p.y >= 0, `${s.id} ${p.name} starts on the sheet`);
      assert.ok(p.x + p.w <= SHEET.w + 1e-9, `${s.id} ${p.name} fits the sheet width`);
      assert.ok(p.y + p.l <= SHEET.l + 1e-9, `${s.id} ${p.name} fits the sheet length`);
    }
    for (let i = 0; i < s.pieces.length; i += 1) {
      for (let j = i + 1; j < s.pieces.length; j += 1) {
        const a = s.pieces[i];
        const b = s.pieces[j];
        const apart = a.x + a.w + KERF <= b.x + 1e-9 || b.x + b.w + KERF <= a.x + 1e-9
          || a.y + a.l + KERF <= b.y + 1e-9 || b.y + b.l + KERF <= a.y + 1e-9;
        assert.ok(apart, `sheet ${s.id}: ${a.name} and ${b.name} overlap`);
      }
    }
  }
});

test('the sheets hold exactly the plywood parts the cut list asks for', () => {
  const onSheets = new Map();
  for (const s of sheetPieces()) for (const p of s.pieces) onSheets.set(p.id, (onSheets.get(p.id) || 0) + 1);
  for (const p of PARTS.filter((q) => q.mat === 'ply')) {
    assert.equal(onSheets.get(p.id) || 0, p.qty, `${p.name}: ${p.qty} wanted`);
    onSheets.delete(p.id);
  }
  assert.deepEqual([...onSheets.keys()], [], 'nothing on the sheets that is not plywood');
});

test('every board plan fits 8 foot boards and cuts every piece once', () => {
  for (const mat of BOARD_MATS) {
    const plan = boardPlan(mat);
    const wanted = PARTS.filter((p) => p.mat === mat).reduce((n, p) => n + p.qty, 0);
    assert.equal(plan.reduce((n, s) => n + s.cuts.length, 0), wanted, `${mat} piece count`);
    for (const s of plan) {
      const used = s.cuts.reduce((n, c) => n + c.len, 0) + KERF * (s.cuts.length - 1);
      assert.ok(used <= STICK + 1e-9, `${mat} board over 96 in: ${used}`);
    }
  }
});

test('both door window panes come out of one 36 x 48 polycarbonate sheet', () => {
  assert.ok(2 * DOOR.pane.w + KERF <= 36, 'two panes side by side');
  assert.ok(DOOR.pane.h <= 48, 'pane height');
  assert.equal(DOOR.pane.w - DOOR.win.w, 2, 'pane overlaps the window 1 in each side');
});

test('weight and wind numbers stay in a sane range', () => {
  const w = weight();
  assert.ok(w.lb > 300 && w.lb < 450, `weight ${w.lb}`);
  assert.ok(w.cg.x > 22 && w.cg.x < 26, 'balanced left to right');
  const t = tipSpeeds();
  assert.ok(t.back.mph < t.front.mph && t.front.mph < t.side.mph, 'wind from behind is the weak direction');
  assert.equal(anchorLoad(20), 0, 'no pull below the tipping speed');
  assert.ok(anchorLoad(90) > anchorLoad(58), 'more wind, more pull');
});

test('the shopping list matches the cutting plans and the priced total', () => {
  const qty = (name) => SHOPPING.find((s) => s.name && s.name.startsWith(name)).qty;
  assert.equal(qty('3/4" sanded plywood'), 4);
  assert.equal(qty('4x4 pressure treated'), boardPlan('pt4x4').length);
  assert.equal(qty('2x4 pressure treated'), boardPlan('pt2x4').length);
  assert.equal(qty('2x4 lumber'), boardPlan('s2x4').length);
  assert.equal(qty('2x2 lumber'), boardPlan('s2x2').length + 1, 'one spare 2x2');
  const t = pricedTotal();
  assert.equal(t.lo.toFixed(2), '544.90');
  assert.equal(t.hi.toFixed(2), '673.80');
});

test('100 items: 25 cottage foods, 75 made, no baked goods, no repeats', () => {
  assert.equal(ITEMS.length, 100);
  assert.equal(ITEMS.filter((i) => i.kind === 'food').length, 25);
  assert.equal(ITEMS.filter((i) => i.kind === 'made').length, 75);
  const names = ITEMS.map((i) => i.name.toLowerCase());
  assert.equal(new Set(names).size, 100, 'names are unique');
  const baked = /\b(bread|loaf|cake|cupcake|cookie|pie|muffin|roll|scone|brownie|biscuit|croissant|bagel|donut|doughnut|tart|pastry|bun|baking mix)\b/i;
  for (const i of ITEMS) {
    assert.ok(!baked.test(i.name), `${i.name} is a baked good`);
    for (const f of i.flags) assert.ok(FLAGS[f], `${i.name}: unknown tag ${f}`);
    assert.ok(CATEGORIES.some((c) => c.id === i.cat), `${i.name}: unknown category`);
    if (i.kind === 'food') assert.ok(i.flags.includes('cottage'), `${i.name} needs the cottage food tag`);
    else assert.ok(!i.flags.includes('cottage'), `${i.name} is not food`);
    assert.ok(i.note.length > 10 && i.note.length < 100, `${i.name}: note length`);
  }
  assert.ok(EXCLUDED.length >= 5);
});

test('the built pages pass the style, security and link checks', async () => {
  const files = generate();
  const exists = (p) => fs.stat(path.join(ROOT, p)).then((s) => s.isFile(), () => false);
  // lintSite needs a synchronous check, so look up every on-disk path the pages link to first.
  const wanted = new Set();
  for (const [, text] of files) for (const m of text.matchAll(/\s(?:href|src)="([^"#?]+)/g)) wanted.add(m[1]);
  const known = new Set();
  for (const p of ['app/index.html', 'app/icons/icon.svg', 'app/icons/apple-touch-icon.png', 'assets/site.css', 'assets/site.js', 'assets/items.js']) {
    if (await exists(p)) known.add(p);
  }
  assert.ok(wanted.size > 0);
  assert.deepEqual(lintSite(files, (p) => known.has(p)), []);
});

test('the guide anchors the app links to exist', async () => {
  const files = generate();
  const sources = await Promise.all(['app/js/views/common.js', 'app/js/views/manage.js'].map((f) => fs.readFile(path.join(ROOT, f), 'utf8')));
  const links = new Set(sources.join('\n').match(/\.\.\/guide\/[a-z]+\.html(?:#[a-z-]+)?/g));
  assert.ok(links.size >= 6, 'found the app links');
  for (const l of links) {
    const [file, frag] = l.replace('../', '').split('#');
    assert.ok(files.has(file), `${file} is built`);
    if (frag) assert.ok(files.get(file).includes(`id="${frag}"`), `${l} anchor exists`);
  }
});

test('the build is the same every time', () => {
  const a = generate();
  const b = generate();
  assert.deepEqual([...a.keys()], [...b.keys()]);
  for (const [k, v] of a) assert.equal(b.get(k), v, `${k} changed between builds`);
});

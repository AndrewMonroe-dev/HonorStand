// The 100 items page. The list works with no script. assets/items.js adds search and filters.

import { html } from '../util.mjs';
import { rel } from '../layout.mjs';
import { callout, ICONS } from '../pages/parts.mjs';
import { ITEMS, CATEGORIES, FLAGS, EXCLUDED } from './data.mjs';

const PATH = 'guide/items.html';

function flagList(flags) {
  if (!flags.length) return '';
  return html`<ul class="flags">${flags.map((f) => html`<li class="flag" title="${FLAGS[f].text}">${ICONS[FLAGS[f].icon]}${FLAGS[f].label}</li>`)}</ul>`;
}

function card(item, link) {
  const cat = CATEGORIES.find((c) => c.id === item.cat);
  const search = [item.name, item.note, cat.name, ...item.flags.map((f) => FLAGS[f].label)].join(' ').toLowerCase();
  const add = `${link('app/')}#/product/new?name=${encodeURIComponent(item.name)}&kind=${item.kind}`;
  return html`<li data-kind="${item.kind}" data-search="${search}">
<span class="item-name"><span class="n">${item.n}.</span>${item.name}</span>
<span class="item-note">${item.note}</span>
${flagList(item.flags)}
<a class="item-add" href="${add}">Add to my items in the app</a>
</li>`;
}

export function itemsPage() {
  const link = (to) => rel(PATH, to);
  const food = ITEMS.filter((i) => i.kind === 'food').length;
  const made = ITEMS.length - food;

  const body = html`
<h1>${ITEMS.length} things to sell besides baked goods</h1>
<p class="lede">Every one is made, not grown. ${food} are foods Michigan's cottage food law allows. ${made} are handmade goods. Each shows the rules that come with it.</p>
${callout('note', 'Sales tax', html`<p>The ${made} made items are taxable at 6%, so get a sales tax license before you sell any of them. Packaged cottage foods are generally not taxed. See <a href="${link('guide/permission.html')}#treasury">Sales tax</a>.</p>`)}

<h2 id="flags">What the tags mean</h2>
<div class="table-wrap"><table>
<thead><tr><th scope="col">Tag</th><th scope="col">What to do</th></tr></thead>
<tbody>${Object.values(FLAGS).map((f) => html`<tr><th scope="row"><span class="flag">${ICONS[f.icon]}${f.label}</span></th><td>${f.text}${f.icon === 'cottage' ? html` <a href="${link('guide/run.html')}#labels">Label rules</a>.` : ''}</td></tr>`)}</tbody>
</table></div>

<h2 id="list">The list</h2>
<p>Tap <strong>Add to my items in the app</strong> on any item to start it in your app with the name filled in. You set the price.</p>
<div class="filters" hidden>
<label for="item-search">Search the list</label>
<input type="search" id="item-search" placeholder="Try candle, wood or allergen" autocomplete="off">
<div class="chip-row" role="group" aria-label="Show">
<button type="button" data-kind="all" aria-pressed="true">All ${ITEMS.length}</button>
<button type="button" data-kind="food" aria-pressed="false">Cottage foods (${food})</button>
<button type="button" data-kind="made" aria-pressed="false">Made items (${made})</button>
</div>
<p class="count" role="status" aria-live="polite"></p>
</div>
${CATEGORIES.map((c) => html`<section class="item-group" aria-labelledby="cat-${c.id}">
<h3 id="cat-${c.id}">${c.name}</h3>
<ul class="items">${ITEMS.filter((i) => i.cat === c.id).map((i) => card(i, link))}</ul>
</section>`)}

<h2 id="left-out">Left out on purpose</h2>
<p>These come up often at stands but carry rules a home seller cannot easily meet.</p>
<div class="table-wrap"><table>
<thead><tr><th scope="col">Item</th><th scope="col">Why not</th></tr></thead>
<tbody>${EXCLUDED.map(([what, why]) => html`<tr><th scope="row">${what}</th><td>${why}</td></tr>`)}</tbody>
</table></div>
`;

  return {
    path: PATH,
    title: `${ITEMS.length} things to sell besides baked goods`,
    description: 'One hundred made, not grown, things to sell at a roadside stand in Michigan, with the label, tax and safety rules for each.',
    body,
    scripts: ['assets/items.js'],
  };
}

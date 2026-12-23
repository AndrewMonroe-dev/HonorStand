// The front page: the whole plan in order, what it costs, and the honest limits.

import { html } from '../util.mjs';
import { rel } from '../layout.mjs';
import { callout, table } from './parts.mjs';
import { pricedTotal } from '../stand/shopping.mjs';
import { ITEMS } from '../items/data.mjs';

const PATH = 'index.html';

export function homePage() {
  const link = (to) => rel(PATH, to);
  const t = pricedTotal();
  const steps = [
    ['guide/permission.html', 'Get permission', 'Two emails to send before you spend money: one to zoning, one to the state food office.'],
    ['guide/money.html', 'Set up payments', 'A Venmo business profile, a locked cash box, and a plan for the money that goes missing.'],
    ['guide/stand.html', 'Build the stand', `Drawings, cut lists and a shopping list. About $${Math.round(t.lo)} to $${Math.round(t.hi)} in priced materials.`],
    ['app/', 'Put the app on your phone', 'It tracks every dollar in and out. Your records stay on the phone.'],
    ['guide/run.html', 'Run it', 'The daily routine, the labels every package needs, and weekly backups.'],
    ['guide/items.html', 'Choose what else to sell', `${ITEMS.length} made items beyond baked goods, with the rules for each.`],
  ];

  const body = html`
<h1>A roadside honor stand, start to finish</h1>
<p class="lede">Everything needed to build and run a small self-serve stand at home in Milan, Michigan: permission, the build, taking payments with nobody there, tracking every dollar, and what to sell besides baked goods.</p>

<h2 id="order">Do it in this order</h2>
<ol class="plan">${steps.map(([to, title, sub]) => html`<li><a href="${link(to)}"><span class="plan-title">${title}</span><span class="plan-sub">${sub}</span></a></li>`)}</ol>

<h2 id="cost">What it costs to start</h2>
${table({
    head: ['Item', 'Cost'],
    rows: [
      [html`Stand materials that were priced (<a href="${link('guide/stand.html')}#shopping">list</a>)`, `$${Math.round(t.lo)} to $${Math.round(t.hi)}`],
      ['Paint, screws, hinges, locks, vents and other hardware', 'Not priced. Check at the store.'],
      ['Venmo business profile', 'Free to set up. 1.9% plus 10 cents per payment.'],
      ['Michigan sales tax license', 'Free'],
      ['MSU Product Center registration', '$50, optional'],
      ['The HonorStand app', 'Free. No account, no sign-in.'],
    ],
  })}

<h2 id="limits">Honest limits</h2>
<p>A stand with nobody at it will lose some money and some goods. This plan keeps the losses small and easy to see:</p>
<ul>
<li>No change box, and prices in whole dollars, so there is no cash sitting out.</li>
<li>App payments go straight to your account. Cash drops through a slot into a locked steel box inside a locked cabinet.</li>
<li>Everything comes inside every night.</li>
<li>The app shows, every day, the gap between what left the stand and what was paid.</li>
</ul>
${callout('warn', 'Two answers decide whether this can run unattended', html`<p>Milan's zoning office and the Michigan Department of Agriculture and Rural Development (MDARD) have the final say. Send both emails on the <a href="${link('guide/permission.html')}">Permission</a> page, and wait for the answers before building or buying.</p>`)}

<h2 id="privacy">Your records stay private</h2>
<p>This website is public. Your money records are not. The app saves them in the browser on your phone, works with no internet, and never sends them anywhere. Save a backup file every week from the app's Backup and restore screen.</p>
`;

  return {
    path: PATH,
    title: 'HonorStand: a roadside honor stand, start to finish',
    description: 'Plans to build and run a self-serve roadside stand in Milan, Michigan: permission, stand drawings, safe payments, a private money tracker, and 100 made items to sell.',
    body,
  };
}

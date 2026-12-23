// Running the stand: the routine tied to the app, label rules, food at the stand, and pricing.

import { html } from '../util.mjs';
import { rel } from '../layout.mjs';
import { callout } from './parts.mjs';

const PATH = 'guide/run.html';

export function runPage() {
  const link = (to) => rel(PATH, to);
  const body = html`
<h1>Running the stand</h1>
<p class="lede">The routine from morning to year end, what goes on every label, and how to price. App button names are in bold.</p>
${callout('good', 'Try the app first', html`<p>Open the <a href="${link('app/')}">app</a> and choose practice mode. It fills in four weeks of sample days so you can try every screen. Your own records are not touched, and leaving practice mode clears the samples.</p>`)}

<h2 id="daily">Every day</h2>
<h3>Morning</h3>
<ol class="steps">
<li><strong>Check the pay board code.</strong> Look at it and scan it. The <a href="${link('guide/money.html')}#daily-check">Money</a> page has the steps.</li>
<li><strong>Put the stock out</strong> and count each item as it goes in.</li>
<li>In the app, tap <strong>Start the day</strong> and enter how many of each item went out.</li>
</ol>
<h3>During the day</h3>
<ul>
<li>When you add stock, tap <strong>Add more items</strong> and enter what you added. The evening count depends on it.</li>
</ul>
<h3>Evening</h3>
<ol class="steps">
<li><strong>Bring every item inside.</strong> Cottage food has to be stored in your home.</li>
<li><strong>Empty the drop box</strong> and count the cash.</li>
<li>In the app, tap <strong>Close the day and count up</strong>. Enter what came back, the cash, and the number and total of app payments from your Venmo history.</li>
<li><strong>Read the gap.</strong> If the app flags it, work through the <a href="${link('guide/money.html')}#gap">honor gap</a> steps.</li>
<li><strong>Lock the doors.</strong></li>
</ol>

<h2 id="weekly">Every week</h2>
<ul class="checklist">
<li>Enter each receipt in <strong>Expenses</strong> and take a photo of it there.</li>
<li>Move the Venmo money to your bank.</li>
<li>Look over the week in <strong>Reports</strong>.</li>
<li>Save a backup: <strong>More</strong>, then <strong>Backup and restore</strong>. Keep a copy off the phone, for example by emailing it to yourself.</li>
</ul>
${callout('warn', 'Back up every week', html`<p>The records live only on your phone. If the phone is lost or reset, the last backup file is all that is left. To move to a new phone, open the app there and choose <strong>I have a backup file from another phone</strong>.</p>`)}

<h2 id="monthly">Every month or quarter</h2>
<ul class="checklist">
<li>If you have a sales tax license, file and pay on the schedule Treasury gave you. The app's <strong>Sales tax</strong> screen shows what you owe for each period.</li>
<li>Check each item's price against its cost. Enter an item's cost in the app and Reports will show its margin.</li>
</ul>

<h2 id="yearly">Every year</h2>
<ul class="checklist">
<li>Download the year's files from <strong>More</strong>, then <strong>Spreadsheets</strong>, for whoever does your taxes.</li>
<li>Check the year's food sales against the cottage food limit. The app tracks the running total.</li>
<li>Read the <a href="https://www.michigan.gov/mdard/food-dairy/cottage-food">MDARD cottage food pages</a> for rule changes.</li>
</ul>

<h2 id="labels">Labels</h2>
<p>Every cottage food package needs a label with all six of these. Handwritten labels are fine.</p>
<ol class="steps">
<li><strong>Your name and physical address</strong>, not a PO box. With MSU Product Center registration you can use the registration number and a phone number instead.</li>
<li><strong>The name of the product.</strong></li>
<li><strong>Ingredients</strong>, from most to least by weight, including the ingredients inside ingredients. Example: chocolate chips (sugar, chocolate, cocoa butter, soy lecithin, vanilla).</li>
<li><strong>Net weight or volume</strong>, in both US and metric units. Examples: Net Wt. 8 oz (227 g), 16 fl oz (473 mL).</li>
<li><strong>Allergens:</strong> milk, eggs, fish, shellfish, tree nuts, peanuts, wheat, soy and sesame. MDARD lists the first eight. Sesame became a major allergen under federal law in 2023, so list it too.</li>
<li><strong>This sentence, word for word,</strong> in type at least 11 point (about 1/8 in tall) in a color that stands out from the label: <em>Made in a home kitchen that has not been inspected by the Michigan Department of Agriculture &amp; Rural Development.</em></li>
</ol>
<p>A sample, laid out with all six:</p>
<div class="label-sample" role="figure" aria-label="Sample cottage food label">
<p class="label-name">Maple Walnut Fudge</p>
<p>Ingredients: sugar, butter (cream, salt), maple syrup, evaporated milk (milk, vitamin D3), walnuts, vanilla extract (vanilla bean extractives, water, alcohol), salt.</p>
<p><strong>Contains: milk, tree nuts (walnuts).</strong></p>
<p>Net Wt. 8 oz (227 g)</p>
<p>[Your name], [street address], Milan, MI 48160</p>
<p class="label-statement">Made in a home kitchen that has not been inspected by the Michigan Department of Agriculture &amp; Rural Development.</p>
</div>
<p>Made items carry their own label rules: candles, soap and body care, and fabric goods each have one. The <a href="${link('guide/items.html')}#flags">100 items</a> page tags each item with what it needs.</p>

<h2 id="food-safety">Food at the stand</h2>
<ul>
<li>Only foods that keep at room temperature. Nothing that needs a fridge.</li>
<li>Every item sealed in its package and labeled before it goes out.</li>
<li>Keep stock out of direct sun. Chocolate, soft candy and candles go home early on hot days.</li>
<li>Everything comes inside your home at night, never into a garage or shed.</li>
</ul>

<h2 id="pricing">Pricing</h2>
<ul>
<li><strong>Whole dollars only.</strong> There is no change, so $4, not $3.75.</li>
<li><strong>Know the cost</strong> of each item: ingredients, packaging, labels, and the payment app fee. Then add for your time.</li>
<li><strong>Round up, not down.</strong> At an honor stand nobody haggles, and the app's margin numbers show where an item stands.</li>
</ul>
`;

  return {
    path: PATH,
    title: 'Running the stand',
    description: 'The daily, weekly and yearly routine for a self-serve roadside stand, Michigan cottage food label rules, food safety at the stand, and pricing.',
    body,
  };
}

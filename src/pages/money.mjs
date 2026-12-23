// Money and safety: how customers pay with nobody there, and how to keep losses small and visible.

import { html, dollars } from '../util.mjs';
import { rel } from '../layout.mjs';
import { callout, table } from './parts.mjs';
import { anchorLoad } from '../stand/model.mjs';

const PATH = 'guide/money.html';

// Fee on one payment, rounded to the cent.
const fee = (amount, pct, fixed) => Math.round((amount * pct + fixed) * 100) / 100;

export function moneyPage() {
  const link = (to) => rel(PATH, to);
  const sizes = [5, 10, 20];
  const feeRows = [
    ['Venmo business', ...sizes.map((s) => dollars(fee(s, 0.019, 0.1)))],
    ['Square card link', ...sizes.map((s) => dollars(fee(s, 0.033, 0.3)))],
    ['Cash', ...sizes.map(() => dollars(0))],
  ];

  const body = html`
<h1>Money and safety</h1>
<p class="lede">How customers pay when nobody is at the stand, how the cash stays locked up, and what to do when money goes missing.</p>

<h2 id="setup">The setup at a glance</h2>
${table({
    head: ['Piece', 'How it works'],
    rows: [
      ['Venmo business profile (main way to pay)', 'Customers scan the code on the pay board and pay from their phone. The money lands in your Venmo, then you move it to your bank.'],
      ['Cash drop box', 'Bills and coins go through a slot in the front into a steel box, inside a cabinet with its own lock.'],
      ['Card payments (optional)', 'A Square payment link turned into a second code, for people who want to use a card.'],
      ['No change', 'Prices are in whole dollars and there is no change box. Nothing worth taking sits out.'],
    ],
  })}

<h2 id="fees">What each payment costs you</h2>
${table({
    caption: 'Fee on one payment',
    head: ['Way to pay', ...sizes.map((s) => `${dollars(s).replace('.00', '')} sale`)],
    rows: feeRows,
    numeric: [1, 2, 3],
    stack: false,
  })}
<p class="small muted">Venmo business profiles charge 1.9% plus 10 cents per payment. Square payment links charge 3.3% plus 30 cents. Both rates were checked in December 2026. The app subtracts these fees for you when you close the day.</p>

<h2 id="venmo">Set up Venmo</h2>
<ol class="steps">
<li><strong>Make a business profile.</strong> In the Venmo app, add a free business profile named after the stand. Sales belong on a business profile. Venmo keeps personal profiles for paying friends.</li>
<li><strong>Print the QR code.</strong> Print the business profile's code for the pay board, at least 3 inches wide so it scans from arm's length.</li>
<li><strong>Turn on payment notifications.</strong> Then every payment shows on your phone.</li>
<li><strong>Move the money to your bank every week.</strong> Keep little sitting in Venmo.</li>
</ol>

<h2 id="pay-board">The pay board</h2>
<p>An 11 x 17 in sign on the left side of the stand, under a clear cover held by tamper-resistant screws. Put on it:</p>
<ul class="checklist">
<li>The stand's name and <strong>PAY HERE</strong> in big letters.</li>
<li>Every item and its price, in whole dollars.</li>
<li>The Venmo code, big, with the handle written out: <em>Search @YourStand in Venmo if the code will not scan.</em></li>
<li><em>Cash: whole dollars through the slot in front. There is no change.</em></li>
<li><em>We only take payment at @YourStand. If this code looks covered or changed, do not scan it.</em></li>
<li>Optional: the Square card code, clearly labeled <em>Card</em>, and a way to reach you that you are comfortable posting, such as a separate text number.</li>
</ul>

<h2 id="daily-check">Check the code every morning</h2>
<p>Scammers stick their own QR code over a real one so payments go to them. The FBI has warned about it. Before opening each day:</p>
<ol class="steps">
<li><strong>Look.</strong> No sticker on the cover, no scratches, all eight screws in place.</li>
<li><strong>Scan it with your own phone</strong> and check it opens your business profile.</li>
<li><strong>If anything is off,</strong> keep the stand closed until it is fixed.</li>
</ol>

<h2 id="cash">Cash</h2>
<ul>
<li>Cash goes through the slot into the steel box inside the locked cabinet: two locks between a thief and the money.</li>
<li>Empty the box every evening. No cash stays at the stand overnight.</li>
<li>Never put out a change box. It is the first thing to go missing, and it makes the evening count meaningless.</li>
<li>Count the cash and enter it when you close the day in the app.</li>
<li>Keep the keys on you, never at the stand.</li>
</ul>

<h2 id="gap">The honor gap</h2>
<p>Each evening the app compares what left the stand with what was paid. Items put out, minus items brought back, times their prices, is what should have come in. Cash plus app payments is what did. The difference is the honor gap.</p>
<p>The app flags any day when the gap passes your alert level. It starts at 10% and you can change it in Settings. A small gap now and then is expected: someone was short a dollar, an item got dropped, a count was off by one.</p>
<p><strong>When the gap grows, work down this list:</strong></p>
<ol class="steps">
<li><strong>Recount.</strong> Make sure every Venmo payment from that day is entered, and recount what came back.</li>
<li><strong>Look for a pattern</strong> in the app's reports: a day of the week, a time of day, one item.</li>
<li><strong>Put less out at once</strong> and restock more often, so less is at risk.</li>
<li><strong>Make paying easy:</strong> big prices, the code at eye level, whole-dollar prices.</li>
<li><strong>Add a camera.</strong> See below.</li>
<li><strong>If losses keep up,</strong> open only when someone is home and can see the stand.</li>
</ol>

<h2 id="cameras">Cameras</h2>
<ul>
<li><strong>Video only. Turn the microphone off.</strong> Michigan's eavesdropping law (MCL 750.539c) makes it illegal to record people's private conversations without their consent.</li>
<li>Aim it at the stand and the pay board, not at the road or a neighbor's property.</li>
<li>Save the video to the cloud or to a recorder inside the house, so taking the camera does not take the video.</li>
<li>Mount it where people can see it. The point is to discourage theft.</li>
</ul>

<h2 id="scams">Scams to know</h2>
<ul>
<li><strong>Overpayment.</strong> Someone sends $50 for a $5 item and asks for $45 back. Never send a new payment. If a refund is really owed, refund that exact payment with Venmo's refund option.</li>
<li><strong>A screenshot is not a payment.</strong> Count only payments that show in your own Venmo app.</li>
<li><strong>Fake support calls and texts.</strong> Venmo and banks never ask for your password or the code they text you. Hang up and call the number in the app or on your card.</li>
<li><strong>Swapped QR codes.</strong> That is what the morning check is for.</li>
</ul>

<h2 id="security">Keep the accounts safe</h2>
<ul>
<li>Turn on two-step sign-in for Venmo and for the email address it uses.</li>
<li>Use a long password used nowhere else, kept in a password manager.</li>
<li>Never write passwords or account numbers on paper at the stand or in the app's notes.</li>
</ul>

<h2 id="weather">Weather</h2>
${callout('warn', 'Storms', html`<p>When a severe thunderstorm warning is issued (winds of 58 mph or more), close early and bring stock and cash inside. At that speed the stand's two back anchors hold about ${Math.round(anchorLoad(58) / 10) * 10} lb between them. The <a href="${link('guide/stand.html')}#anchor">Build</a> page has the numbers.</p>`)}
`;

  return {
    path: PATH,
    title: 'Money and safety',
    description: 'How customers pay at an unattended roadside stand, how cash stays locked up, the daily QR code check, the honor gap, cameras and scams.',
    body,
  };
}

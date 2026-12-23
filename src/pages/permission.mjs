// Permission and licenses. Kept short on purpose: what to ask, who to ask, and the few rules that shape the stand.

import { html } from '../util.mjs';
import { rel } from '../layout.mjs';
import { callout, table, email } from './parts.mjs';

const PATH = 'guide/permission.html';

const ZONING_EMAIL = `Hello,

I live at [your street address] in Milan. I would like to put a small wooden stand near the road on my property to sell foods made under Michigan's cottage food law and some handmade items.

The stand is 4 feet wide, 3 feet deep and about 7 feet tall. It would sit on my land, outside the road right-of-way, with room for a car to pull off the road. Nobody would staff it. Customers would pay through a payment app or a locked cash slot.

1. Is this allowed at my address? If so, do I need a permit, and what does it cost?
2. Are there rules on size, setback, season, hours, or a sign on the stand?
3. If it is not allowed as described, is there a version that would be, such as a temporary use permit or a seasonal stand?

Thank you,
[your name]
[your phone number]`;

const MDARD_EMAIL = `Hello,

I plan to sell cottage foods from a roadside stand at my home in Milan, Michigan. I would not be at the stand the whole time it is open. Customers would pay through a payment app or a locked cash box, and every package would carry the required label.

1. Is a self-serve roadside stand, with nobody present, allowed under the cottage food law?
2. If it is, are there extra requirements, such as contact information posted at the stand?
3. May products stay at the stand during the day if they are kept out of the sun and brought into my home every night?

Thank you,
[your name]
[your phone number]`;

export function permissionPage() {
  const link = (to) => rel(PATH, to);
  const body = html`
<h1>Permission and licenses</h1>
<p class="lede">Send two emails before you build or buy anything. The answers decide whether the stand can run, and how. Keep the replies.</p>
${callout('warn', 'Not legal advice', html`<p>This page lists the questions to ask and who to ask. The offices below have the final word.</p>`)}

<h2 id="zoning">1. Ask your zoning office</h2>
<p>Milan addresses (ZIP 48160) can be in the City of Milan or in Milan, York, London or Augusta Township. Your property tax bill names the one you are in.</p>
${table({
    head: ['Where you live', 'Who to ask', 'What its code says now'],
    rows: [
      ['City of Milan', 'City Hall, 147 Wabash St., 734-439-1501', 'Home businesses need a permit. Home occupations allow no outside display and no signs. (2022 code)'],
      ['Milan Township', html`Township Hall, 16444 Cone Rd., zoning 734-735-8474, <a href="mailto:enforcement@milantownship.org">enforcement@milantownship.org</a>`, 'Seasonal roadside stands are allowed for farm products the owner or family raised or produced, outside the road right-of-way, with off-street parking.'],
      ['York, London or Augusta Township', 'Your township hall', 'Not checked. Ask the same questions.'],
    ],
  })}
<p>Neither Milan code clearly covers a stand selling baked goods and crafts with nobody there. So ask, in writing.</p>
${email({ id: 'email-zoning', to: 'your city or township zoning office', subject: 'Question about a small roadside stand at my home', body: ZONING_EMAIL })}

<h2 id="mdard">2. Ask MDARD about selling with nobody there</h2>
<p>Michigan's cottage food law lets you sell food made in your home kitchen straight to customers at a roadside stand, and lets them pay through an app. MDARD's guidance does not say whether someone has to be at the stand. Ask them.</p>
${email({ id: 'email-mdard', to: 'MDARD-CottageFood@michigan.gov (phone 800-292-3939)', subject: 'Cottage food question: self-serve roadside stand', body: MDARD_EMAIL })}
<p>The cottage food rules that shape this plan:</p>
<ul>
<li>Sell only to the person who will eat it, and only in Michigan. No selling through stores or on consignment.</li>
<li>Gross sales up to $50,000 a year, or $75,000 if your products sell for $250 or more each. The app tracks your total.</li>
<li>Keep sales records and show them to MDARD if asked. The app keeps them.</li>
<li>Store products inside your home, not a garage or shed. That is why everything comes in every night.</li>
<li>Label every package. The rules are on the <a href="${link('guide/run.html')}#labels">Run</a> page.</li>
<li>Recommended: Michigan State University's free <a href="https://www.canr.msu.edu/cottage_food_law/online-michigan-cottage-food-law">online cottage food training</a>.</li>
<li>Optional: <a href="https://www.canr.msu.edu/productcenter/cottage-food-business-voluntary-registration">MSU Product Center registration</a> ($50). It lets your labels show a registration number and phone number instead of your home address.</li>
</ul>

<h2 id="treasury">3. Sales tax</h2>
<ul>
<li>Packaged cottage foods sold unheated and without utensils are generally exempt from Michigan sales tax.</li>
<li>Made items such as candles, soap and crafts are taxable at 6%.</li>
<li>If you sell anything taxable, get a sales tax license from Michigan Treasury before the first sale. It is free. Apply through Michigan Treasury Online (MTO) or on Form 518, and allow about 7 business days.</li>
<li>In the app, open Settings, check <strong>I have a Michigan sales tax license</strong>, and choose the filing schedule Treasury gives you. The app works out the tax on taxable sales and tracks what you have paid.</li>
</ul>

<h2 id="income-tax">4. Income tax</h2>
<ul>
<li>Profit from the stand is taxable income, reported on Schedule C. Self-employment tax applies once the year's net profit reaches $400.</li>
<li>Venmo sends a Form 1099-K only if business payments pass $20,000 and 200 payments in a year. You owe tax on the profit either way.</li>
<li>The app's Spreadsheets screen exports sales and expenses for whoever does your taxes.</li>
</ul>

<h2 id="before-placing">5. Before the stand goes in the ground</h2>
<ul>
<li><strong>Insurance.</strong> Ask your homeowner's insurance agent whether the policy covers a stand that sells things, including someone getting hurt at it.</li>
<li><strong>MISS DIG.</strong> Call 811 at least 3 business days before screwing in the ground anchors.</li>
<li><strong>Right-of-way.</strong> Keep the stand and any sign out of the road right-of-way. It is often 33 feet from the center of the road, but it varies. Road agencies remove signs placed in it.</li>
</ul>

<h2 id="if-no">If the answer is no</h2>
<ul>
<li><strong>Zoning says no:</strong> ask whether a temporary use permit or a seasonal stand would work. The City of Milan code has temporary use permits (Section 7.110).</li>
<li><strong>MDARD says someone must be there:</strong> open only when someone can be at the stand, or sell at a farmers market, which the cottage food law allows.</li>
</ul>

<h2 id="sources">Sources</h2>
<ul class="small">
<li>MDARD cottage food: <a href="https://www.michigan.gov/mdard/food-dairy/cottage-food/selling-and-samples">selling</a>, <a href="https://www.michigan.gov/mdard/food-dairy/cottage-food/getting-started-faq">getting started FAQ</a>, <a href="https://www.michigan.gov/mdard/food-dairy/cottage-food/labeling">labeling</a>, <a href="https://www.michigan.gov/mdard/food-dairy/cottage-food/what-can-i-make">what you can make</a></li>
<li><a href="https://legislature.mi.gov/documents/2025-2026/publicact/htm/2025-PA-0051.htm">Public Act 51 of 2025</a> (the sales cap)</li>
<li><a href="https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-205-54g">MCL 205.54g</a> (food exempt from sales tax) and Treasury's <a href="https://www.michigan.gov/taxes/business-taxes/sales-use-tax/information/sales-tax-license-faq">sales tax license FAQ</a></li>
<li><a href="https://help.venmo.com/hc/en-us/articles/1500003204302">Venmo business profile fees</a> and the <a href="https://www.stayexempt.irs.gov/pub/taxpros/fs-2025-08.pdf">IRS 1099-K fact sheet</a></li>
<li><a href="https://energyzoning.org/sites/default/files/PDF/2616153920_the%20City%20of%20Milan_Washtenaw_20220614.pdf">City of Milan zoning ordinance (2022)</a> and <a href="https://milantownship.org/wp-content/uploads/2024/10/MTwp-ZONING_ORDINANCE-2008-19-updated-31DEC2023.pdf">Milan Township zoning ordinance</a></li>
<li><a href="https://www.wcroads.org/wp-content/uploads/2024/10/Sign-Removal-FAQs-Flyer.pdf">Washtenaw County Road Commission on signs in the right-of-way</a></li>
</ul>
`;

  return {
    path: PATH,
    title: 'Permission and licenses',
    description: 'The two emails to send before building a roadside stand in Milan, Michigan, plus the cottage food, sales tax and income tax basics.',
    body,
  };
}

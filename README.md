# HonorStand

A complete plan for one unattended roadside stand in Milan, Michigan, and an app that tracks every dollar the stand spends and makes.

- **Start here:** https://andrewmonroe-dev.github.io/HonorStand/
- **The money app:** https://andrewmonroe-dev.github.io/HonorStand/app/

Running the stand? Those two links are all you need. On a phone, open the app and add it to the home screen. After the first visit it works with no signal. The rest of this page is for whoever maintains the code.

## What is in it

| Page | What it covers |
|---|---|
| Plan | The order to do things in, what it costs to start, the limits that apply |
| Permission | Zoning, cottage food, sales tax and income tax, with two ready-to-send emails |
| Build | The stand: 11 drawings, cut list, plywood layouts, shopping list, tools, build steps, anchoring |
| Money | Pay apps, the cash box, the daily check, what to do when money goes missing |
| Run | Daily, weekly, monthly and yearly routines, labels, food safety, pricing |
| 100 items | 100 things to make and sell, searchable, each one a tap away from the app |
| App | The money tracker: stock, sales, expenses, receipt photos, the daily count-up, reports, sales tax |

## Where the money records live

The app has no server and no sign-in. Records are saved in the browser on the phone that entered them (IndexedDB) and are never sent anywhere. GitHub hosts only the code. It never sees a sale, an expense or a receipt photo.

Because the records live on one phone, backups matter.

- The app asks for a backup every 7 days. She can change that to anything from 1 to 90 days.
- A backup is one JSON file holding every record, plus receipt photos unless she ticks the box to leave them out. It carries a SHA-256 check code, so a damaged or edited file is refused instead of half-loaded.
- To move to a new phone, open the app there, tap "I have a backup file from another phone" and pick the file.
- Practice mode keeps its sample data in a separate database, so it never mixes with real records.

Never save backup or export files inside this folder. `.gitignore` blocks the app's default file names as a second guard.

## Working on it

Tested with Node 24. The build and the unit tests need nothing installed.

| Command | What it does |
|---|---|
| `npm run build` | Rebuilds the guide pages, the drawings and `sw.js` from `src/`, after checking every page |
| `npm run check` | Changes nothing. Fails if any built file is out of date |
| `npm test` | Unit tests: money math, record checks, backups, CSV exports, the stand's cut plans, the 100 items, the built pages |
| `npm run e2e` | Browser test of the app and the guide pages, offline use included |
| `npm run verify` | All of the above, in order. Run it before every push |

The browser test needs `playwright-core` (`npm install --no-save playwright-core`) and Edge or Chrome. [tests/browser.mjs](tests/browser.mjs) explains how it finds them.

To preview, run `node tests/serve.mjs` and open http://127.0.0.1:8787/HonorStand/. It serves the folder at the same path GitHub Pages uses.

### Rules the code follows

- `index.html`, `guide/` and `sw.js` are built files. Edit `src/`, then run `npm run build`. `npm run check` fails if they drift.
- Every page carries a strict Content Security Policy: no inline scripts or styles, and nothing loaded from another site. The build refuses any page that breaks it. It also refuses em dashes or semicolons in visible text, broken links, missing anchors, duplicate ids and images without alt text.
- Money is stored as whole cents, never as decimals.
- The version in `sw.js` is a hash of every file phones keep offline. Change any of them and phones pick up the new copy on their next visit, and the app offers a Reload button.

## Folder layout

```
app/        the money app (plain JavaScript modules, no build step)
assets/     styles and scripts shared by the guide pages
src/        sources of the guide pages
  pages/    Plan, Permission, Money and Run
  stand/    the stand's 3D model, drawings, cut plans and shopping list
  items/    the 100 items
tools/      build, page checks, service worker, icon maker
tests/      unit tests, browser test, local server
index.html  built: the Plan page
guide/      built: the other guide pages and the drawings
sw.js       built: offline support for the whole site
```

## Facts and prices

Rules, fees and prices were checked in December 2026, and each page says so. Prices are a snapshot and will drift. Nothing here is legal advice. The Permission page lists the offices that have the final say.

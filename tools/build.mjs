// Builds the guide pages, the drawing files and sw.js from src/.
//   node tools/build.mjs           write everything
//   node tools/build.mjs --check   change nothing, fail if any built file is out of date

import fs from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { page } from '../src/layout.mjs';
import { homePage } from '../src/pages/home.mjs';
import { permissionPage } from '../src/pages/permission.mjs';
import { moneyPage } from '../src/pages/money.mjs';
import { runPage } from '../src/pages/run.mjs';
import { standPage, drawingFiles } from '../src/stand/page.mjs';
import { itemsPage } from '../src/items/page.mjs';
import { lintSite } from './lint.mjs';
import { serviceWorker } from './sw.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const abs = (p) => path.join(ROOT, ...p.split('/'));

// Everything generated, keyed by site path.
export function generate() {
  const out = new Map();
  for (const p of [homePage(), permissionPage(), standPage(), moneyPage(), runPage(), itemsPage()]) out.set(p.path, page(p));
  for (const f of drawingFiles()) out.set(f.path, f.content);
  return out;
}

async function walk(dir) {
  const found = [];
  const entries = await fs.readdir(abs(dir), { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    const p = `${dir}/${e.name}`;
    if (e.name.startsWith('.')) continue;
    if (e.isDirectory()) found.push(...(await walk(p)));
    else found.push(p);
  }
  return found;
}

// The files phones keep for offline use: the guides, their assets and the whole app.
async function offlineFiles(generated) {
  const onDisk = [...(await walk('app')), ...(await walk('assets'))];
  const files = [...new Set([...generated.keys(), ...onDisk])].sort();
  const contents = new Map();
  for (const f of files) contents.set(f, generated.has(f) ? Buffer.from(generated.get(f)) : await fs.readFile(abs(f)));
  return { files, contents };
}

export async function build({ check = false } = {}) {
  const generated = generate();
  const problems = lintSite(generated, (p) => existsSync(abs(p)) && statSync(abs(p)).isFile());
  if (problems.length) {
    console.error(`The pages have ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    return false;
  }

  const { files, contents } = await offlineFiles(generated);
  const all = new Map(generated);
  all.set('sw.js', serviceWorker(files, contents));
  all.set('.nojekyll', '');

  // Built files that no longer come out of the build (an old drawing, say).
  const stale = (await walk('guide')).filter((p) => !all.has(p));

  if (check) {
    const differ = [];
    for (const [p, text] of all) {
      const current = await fs.readFile(abs(p), 'utf8').catch(() => null);
      if (current !== text) differ.push(p);
    }
    if (differ.length || stale.length) {
      if (differ.length) console.error(`Out of date: ${differ.join(', ')}`);
      if (stale.length) console.error(`Left over from an older build: ${stale.join(', ')}`);
      console.error('Run: node tools/build.mjs');
      return false;
    }
    console.log(`Up to date: ${all.size} built files, ${files.length} files kept offline.`);
    return true;
  }

  for (const [p, text] of all) {
    await fs.mkdir(path.dirname(abs(p)), { recursive: true });
    const current = await fs.readFile(abs(p), 'utf8').catch(() => null);
    if (current !== text) await fs.writeFile(abs(p), text);
  }
  for (const p of stale) await fs.rm(abs(p));
  console.log(`Built ${all.size} files. ${files.length} files kept offline. ${stale.length} old file(s) removed.`);
  return true;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const ok = await build({ check: process.argv.includes('--check') });
  process.exitCode = ok ? 0 : 1;
}

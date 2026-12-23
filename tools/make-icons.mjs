// Draws the PNG app icons from app/icons/icon.svg with a headless browser.
// Run it after changing icon.svg: node tools/make-icons.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from '../tests/browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'app', 'icons');
const BLUE = '#1b64be';

const source = await fs.readFile(path.join(DIR, 'icon.svg'), 'utf8');
// Everything after the rounded background square is the artwork.
const art = source.replace(/^[\s\S]*?<rect width="512" height="512"[^>]*\/>/, '').replace(/<\/svg>\s*$/, '');

// Full-bleed square for icons the phone rounds itself. The artwork shrinks toward the
// center so it stays inside the maskable safe zone (a circle 80% of the width).
const fullBleed = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="${BLUE}"/>
<g transform="translate(256 260) scale(${scale}) translate(-256 -260)">${art}</g>
</svg>`;

const jobs = [
  { file: 'icon-192.png', size: 192, svg: source, transparent: true },
  { file: 'icon-512.png', size: 512, svg: source, transparent: true },
  { file: 'icon-maskable-512.png', size: 512, svg: fullBleed(0.82), transparent: false },
  { file: 'apple-touch-icon.png', size: 180, svg: fullBleed(0.9), transparent: false },
];

const browser = await launchBrowser();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const job of jobs) {
    await page.setViewportSize({ width: job.size, height: job.size });
    const src = `data:image/svg+xml;base64,${Buffer.from(job.svg).toString('base64')}`;
    await page.setContent(`<!DOCTYPE html><html><body style="margin:0;background:transparent"><img id="i" src="${src}" width="${job.size}" height="${job.size}" style="display:block"></body></html>`);
    await page.waitForFunction(() => document.getElementById('i').complete);
    const png = await page.locator('#i').screenshot({ omitBackground: job.transparent });
    await fs.writeFile(path.join(DIR, job.file), png);
    console.log(`${job.file}: ${job.size}x${job.size}, ${png.length} bytes`);
  }
} finally {
  await browser.close();
}

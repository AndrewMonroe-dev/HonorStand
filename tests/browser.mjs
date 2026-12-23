// Opens a headless browser for the end-to-end test and the icon maker, with nothing to install.
// It uses playwright-core if this folder has it, or a copy named by PLAYWRIGHT_CORE, and the
// Edge or Chrome already on the computer (or the one named by BROWSER_PATH).

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const CORE = [
  process.env.PLAYWRIGHT_CORE,
  'C:/Dev/AccountAtlas/node_modules/playwright-core/index.mjs',
].filter(Boolean);

const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

async function loadPlaywright() {
  try {
    return await import('playwright-core');
  } catch {
    // Not installed in this folder. Try the known copies.
  }
  for (const p of CORE) {
    if (fs.existsSync(p)) return import(pathToFileURL(p).href);
  }
  throw new Error('playwright-core was not found. Run "npm install --no-save playwright-core", or set PLAYWRIGHT_CORE to the path of its index.mjs.');
}

export async function launchBrowser() {
  const { chromium } = await loadPlaywright();
  const executablePath = BROWSERS.find((p) => fs.existsSync(p));
  if (!executablePath) throw new Error('No Edge or Chrome was found. Set BROWSER_PATH to a Chromium-based browser.');
  return chromium.launch({ executablePath, headless: true });
}

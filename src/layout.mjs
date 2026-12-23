// The shell every guide page shares: security policy, header, navigation and footer.

import { html, raw } from './util.mjs';

export const CHECKED = 'December 2026';
export const REPO = 'https://github.com/AndrewMonroe-dev/HonorStand';

// Same policy as the app: nothing runs or loads unless it comes from this site, and no inline code.
export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; manifest-src 'self'; worker-src 'self'";

const NAV = [
  { path: 'index.html', label: 'Plan' },
  { path: 'guide/permission.html', label: 'Permission' },
  { path: 'guide/stand.html', label: 'Build' },
  { path: 'guide/money.html', label: 'Money' },
  { path: 'guide/run.html', label: 'Run' },
  { path: 'guide/items.html', label: '100 items' },
  { path: 'app/', label: 'Open the app', app: true },
];

// A link from the page at `from` to the site path `to` (both relative to the site root).
export function rel(from, to) {
  const depth = from.split('/').length - 1;
  const up = '../'.repeat(depth);
  if (to === 'index.html') return up || './';
  return up + to;
}

export function page({ path, title, description, body, scripts = [] }) {
  const link = (to) => rel(path, to);
  const nav = NAV.map((n) => html`<li><a href="${link(n.path)}"${n.path === path ? raw(' aria-current="page"') : ''}${n.app ? raw(' class="nav-app"') : ''}>${n.label}</a></li>`);
  const fullTitle = path === 'index.html' ? title : `${title} | HonorStand`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
<meta name="description" content="${html`${description}`}">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f7f5f0">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0b0b0b">
<link rel="icon" href="${link('app/icons/icon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${link('app/icons/apple-touch-icon.png')}">
<link rel="stylesheet" href="${link('assets/site.css')}">
${[link('assets/site.js'), ...scripts.map(link)].map((s) => `<script type="module" src="${s}"></script>`).join('\n')}
<title>${html`${fullTitle}`}</title>
</head>
<body>
<a class="skip" href="#main">Skip to the page</a>
<header class="site-header">
  <a class="brand" href="${link('index.html')}"><img src="${link('app/icons/icon.svg')}" alt="" width="28" height="28"><span>HonorStand</span></a>
  <nav aria-label="Guides"><ul>${nav.join('')}</ul></nav>
</header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="site-footer">
  <p>Plans and checklists for one roadside honor stand in Milan, Michigan. Facts checked ${CHECKED}. This is not legal advice. Rules change, so confirm with the offices on the <a href="${link('guide/permission.html')}">Permission</a> page.</p>
  <p>The app keeps money records on your phone only. Nothing you type into it is sent anywhere. <a href="${REPO}">Source code on GitHub</a>.</p>
</footer>
</body>
</html>
`;
}

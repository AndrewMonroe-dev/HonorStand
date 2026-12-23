// Checks the generated pages before they are written: writing style, security policy, links and anchors.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENTITIES[e] ?? m;
});

// Text a reader can see or hear: element text, plus alt, title, aria-label, placeholder and the meta description.
export function visibleText(htmlText) {
  const parts = [];
  const body = htmlText.replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ');
  for (const m of body.matchAll(/\s(?:alt|title|aria-label|placeholder)="([^"]*)"/g)) parts.push(decode(m[1]));
  const desc = body.match(/<meta name="description" content="([^"]*)"/);
  if (desc) parts.push(decode(desc[1]));
  parts.push(decode(body.replace(/<[^>]+>/g, ' ')));
  return parts.join('\n');
}

const ids = (htmlText) => [...htmlText.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);

// Resolve a relative link from a page path to a site path, keeping any #fragment.
function resolve(fromPath, href) {
  const [p, frag = null] = href.split('#');
  if (p === '') return { path: fromPath, frag };
  const base = fromPath.split('/').slice(0, -1);
  for (const seg of p.split('?')[0].split('/')) {
    if (seg === '..') base.pop();
    else if (seg !== '.' && seg !== '') base.push(seg);
  }
  let path = base.join('/');
  if (p.endsWith('/') || p === '.' || p === './' || p === '..' || p === '../') path = path ? `${path}/index.html` : 'index.html';
  return { path, frag };
}

/**
 * files: Map of site path to text for everything generated.
 * exists: (sitePath) => boolean for files already on disk (the app, assets).
 * Returns a list of problems. Empty means clean.
 */
export function lintSite(files, exists) {
  const problems = [];
  const pageIds = new Map();
  for (const [path, text] of files) if (path.endsWith('.html')) pageIds.set(path, new Set(ids(text)));

  for (const [path, text] of files) {
    const say = (msg) => problems.push(`${path}: ${msg}`);
    const isHtml = path.endsWith('.html');
    const isSvg = path.endsWith('.svg');
    if (!isHtml && !isSvg) continue;

    // Writing style: no em dashes, no en dashes, no semicolons in anything a reader sees.
    const seen = isHtml ? visibleText(text) : decode(text.replace(/<[^>]+>/g, ' '));
    for (const [ch, name] of [['\u2014', 'em dash'], ['\u2013', 'en dash'], [';', 'semicolon']]) {
      const at = seen.indexOf(ch);
      if (at >= 0) say(`${name} in visible text: "${seen.slice(Math.max(0, at - 40), at + 20).replace(/\s+/g, ' ')}"`);
    }

    // Security policy: no inline code or styles anywhere.
    if (/<script(?![^>]*\ssrc=)[^>]*>/i.test(text)) say('inline <script> without src');
    if (/<style[\s>]/i.test(text)) say('<style> element');
    if (/\sstyle="/i.test(text)) say('style attribute');
    if (/\son[a-z]+="/i.test(text)) say('inline event handler attribute');
    if (/javascript:/i.test(text)) say('javascript: URL');

    if (!isHtml) continue;
    if (!/<meta http-equiv="Content-Security-Policy"/.test(text)) say('missing Content-Security-Policy');
    const h1s = (text.match(/<h1[\s>]/g) || []).length;
    if (h1s !== 1) say(`expected one <h1>, found ${h1s}`);
    const all = ids(text);
    const dupes = all.filter((id, i) => all.indexOf(id) !== i);
    if (dupes.length) say(`duplicate ids: ${[...new Set(dupes)].join(', ')}`);
    for (const m of text.matchAll(/<img\b[^>]*>/g)) if (!/\salt="/.test(m[0])) say(`image without alt: ${m[0].slice(0, 60)}`);

    // Links and anchors.
    for (const m of text.matchAll(/\s(href|src)="([^"]*)"/g)) {
      const url = decode(m[2]);
      if (/^https?:/i.test(url)) {
        if (!url.startsWith('https://')) say(`insecure link: ${url}`);
        continue;
      }
      if (/^mailto:/i.test(url)) continue;
      if (/^[a-z]+:/i.test(url)) {
        say(`unexpected link type: ${url}`);
        continue;
      }
      const target = resolve(path, url);
      const known = files.has(target.path) || exists(target.path);
      if (!known) {
        say(`broken link: ${url} (looked for ${target.path})`);
        continue;
      }
      // The app uses #/routes, which are not page anchors.
      if (target.frag && !target.frag.startsWith('/') && pageIds.has(target.path) && !pageIds.get(target.path).has(target.frag)) {
        say(`missing anchor: ${url}`);
      }
    }
  }
  return problems;
}

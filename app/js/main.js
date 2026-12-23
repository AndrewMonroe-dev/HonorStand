// Starts the app, opens the records, and draws the screen for the current address.

import * as store from './store.js';
import { h, clear, toast } from './ui.js';
import { disposeCharts } from './charts.js';
import { practiceBar, captureInstallPrompt } from './views/common.js';
import { todayView, startView, restockView } from './views/today.js';
import { closeView } from './views/close.js';
import { daysView, dayView, dayEditView } from './views/days.js';
import { expensesView, expenseView } from './views/expenses.js';
import { reportsView } from './views/reports.js';
import { taxView } from './views/tax.js';
import { productsView, productView, methodsView, methodView } from './views/catalog.js';
import { moreView, settingsView, backupView, exportView, historyView, storageView, eraseView, helpView } from './views/manage.js';
import { welcomeView } from './views/welcome.js';

const DATE = '(\\d{4}-\\d{2}-\\d{2})';
const ID = '([A-Za-z0-9_-]{1,64})';
// [pattern, view, tab, live]. Live screens redraw when records change. Forms don't, so typing is never lost.
const ROUTES = [
  ['/', todayView, 'today', true],
  ['/today', todayView, 'today', true],
  ['/start', startView, 'today', false],
  ['/restock', restockView, 'today', false],
  ['/close', closeView, 'today', false],
  ['/days', daysView, 'reports', true],
  ['/day/new', () => dayEditView(null), 'reports', false],
  [`/day/${DATE}`, (m) => dayView(m[1]), 'reports', true],
  [`/day/${DATE}/edit`, (m) => dayEditView(m[1]), 'reports', false],
  ['/expenses', expensesView, 'expenses', true],
  ['/expense/new', () => expenseView(null), 'expenses', false],
  [`/expense/${ID}`, (m) => expenseView(m[1]), 'expenses', false],
  ['/reports', reportsView, 'reports', true],
  ['/tax', taxView, 'reports', true],
  ['/products', productsView, 'more', true],
  ['/product/new', (m, q) => productView(null, q), 'more', false],
  [`/product/${ID}`, (m) => productView(m[1]), 'more', false],
  ['/methods', methodsView, 'more', true],
  ['/method/new', () => methodView(null), 'more', false],
  [`/method/${ID}`, (m) => methodView(m[1]), 'more', false],
  ['/settings', settingsView, 'more', false],
  ['/backup', backupView, 'more', true],
  ['/export', exportView, 'more', false],
  ['/history', historyView, 'more', true],
  ['/storage', storageView, 'more', false],
  ['/erase', eraseView, 'more', false],
  ['/help', helpView, 'more', false],
  ['/more', moreView, 'more', true],
  ['/welcome', welcomeView, null, false],
].map(([pattern, view, tab, live]) => ({ re: new RegExp(`^${pattern}$`), view, tab, live }));

const viewEl = document.getElementById('view');
const practiceEl = document.getElementById('practice');
const tabsEl = document.querySelector('.tabs');
let lastPath = null;
let pending = false;

function parseHash() {
  const hash = location.hash.slice(1) || '/';
  const q = hash.indexOf('?');
  let path = q < 0 ? hash : hash.slice(0, q);
  try {
    path = decodeURI(path);
  } catch {
    path = '/';
  }
  return { path: path || '/', params: new URLSearchParams(q < 0 ? '' : hash.slice(q + 1)) };
}

function notFound() {
  return h('section', { class: 'screen' }, h('header', { class: 'screen-head' }, h('h1', { tabindex: '-1' }, 'Page not found')),
    h('p', null, h('a', { href: '#/today' }, 'Go to Today')));
}

function render({ fromStore = false } = {}) {
  const { path, params } = parseHash();
  // Before setup, only the welcome screen and backup restore (for a new phone) are reachable.
  if (!store.isSetUp() && path !== '/welcome' && path !== '/backup') {
    location.replace('#/welcome');
    return;
  }
  if (store.isSetUp() && path === '/welcome') {
    location.replace('#/today');
    return;
  }
  const route = ROUTES.find((r) => r.re.test(path));
  if (fromStore && path === lastPath && route && !route.live) return;
  disposeCharts();
  let view;
  try {
    view = route ? route.view(path.match(route.re), params) : notFound();
  } catch (err) {
    console.error(err);
    view = h('section', { class: 'screen' }, h('h1', { tabindex: '-1' }, 'Something went wrong on this screen'),
      h('p', null, 'Your records are safe. Go back to Today and try again.'), h('p', null, h('a', { href: '#/today' }, 'Go to Today')));
  }
  clear(viewEl).append(view);
  clear(practiceEl);
  const bar = practiceBar();
  if (bar) practiceEl.append(bar);
  tabsEl.hidden = !route || !route.tab || !store.isSetUp();
  for (const a of tabsEl.querySelectorAll('a')) {
    if (route && a.dataset.tab === route.tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (path !== lastPath) {
    window.scrollTo(0, 0);
    const h1 = viewEl.querySelector('h1');
    if (h1 && lastPath !== null) h1.focus({ preventScroll: true });
    document.title = h1 ? `${h1.textContent} - HonorStand` : 'HonorStand';
  }
  lastPath = path;
}

function scheduleRender() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    render({ fromStore: true });
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (location.protocol !== 'https:' && !local) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;
    toast('HonorStand was updated.', { actionLabel: 'Reload', onAction: () => location.reload(), timeout: 15000 });
  });
}

async function boot() {
  captureInstallPrompt();
  registerServiceWorker();
  try {
    await store.init();
  } catch (err) {
    console.error(err);
    clear(viewEl).append(h('section', { class: 'screen' },
      h('h1', null, 'HonorStand could not open its records'),
      h('p', null, err.message || 'The browser refused to open storage.'),
      h('p', null, 'If this is a private browsing window, open HonorStand in a normal window. Records cannot be saved in private browsing.')));
    return;
  }
  store.subscribe(scheduleRender);
  window.addEventListener('hashchange', () => render());
  render();
  document.documentElement.dataset.ready = '1';
}

boot();

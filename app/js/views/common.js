// Shared wording and small pieces used by several screens.

import { h, banner, button, toast } from '../ui.js';
import * as store from '../store.js';
import { formatMoney, formatPct } from '../money.js';
import { daysBetween, todayISO, toISO } from '../dates.js';
import { gapStatus } from '../calc.js';

export const GUIDE = {
  gap: '../guide/money.html#gap',
  money: '../guide/money.html',
  run: '../guide/run.html',
  labels: '../guide/run.html#labels',
  permission: '../guide/permission.html',
  treasury: '../guide/permission.html#treasury',
  items: '../guide/items.html',
};

export function gapText(gap, expected) {
  if (gap === 0) return 'Even';
  if (gap < 0) return `Over ${formatMoney(-gap)}`;
  return expected > 0 ? `Short ${formatMoney(gap)} (${formatPct(gap / expected)})` : `Short ${formatMoney(gap)}`;
}

export function gapTone(gap, expected) {
  const st = gapStatus(gap, expected, store.state.settings.gapAlertPct);
  return { even: 'good', over: 'good', short: 'warn', alert: 'bad' }[st];
}

export function verdict(t) {
  const alertPct = store.state.settings.gapAlertPct;
  const st = gapStatus(t.gap, t.expected, alertPct);
  if (t.expected === 0 && t.received === 0) {
    return { tone: 'info', title: 'Nothing sold', body: 'No items sold and no money came in. That happens on slow or rainy days.' };
  }
  if (st === 'even') return { tone: 'good', title: 'Every item is paid for', body: 'The money matches the items sold exactly.' };
  if (st === 'over') {
    return { tone: 'good', title: `Over by ${formatMoney(-t.gap)}`, body: 'More money came in than the items add up to. Someone may have tipped or paid extra, or an item count is off.' };
  }
  if (st === 'short') {
    return { tone: 'warn', title: gapText(t.gap, t.expected), body: 'Small gaps happen at honor stands. Watch the trend in Reports rather than any one day.' };
  }
  return {
    tone: 'bad',
    title: gapText(t.gap, t.expected),
    body: `That is above your ${alertPct}% alert level. Recount the items left and the money first. If the numbers hold, read the guide on what to do about a gap.`,
    link: GUIDE.gap,
  };
}

export function verdictBox(t) {
  const v = verdict(t);
  return h('div', { class: `verdict verdict-${v.tone}` },
    h('span', { class: 'verdict-icon', 'aria-hidden': 'true' }, v.tone === 'good' ? '\u2713' : v.tone === 'info' ? 'i' : '!'),
    h('div', null,
      h('p', { class: 'verdict-title' }, v.title),
      h('p', null, v.body),
      v.link ? h('p', null, h('a', { href: v.link }, 'What to do about a gap')) : null));
}

export function undoToast(message) {
  toast(message, {
    actionLabel: 'Undo',
    onAction: async () => {
      try {
        const label = await store.undo();
        toast(`Undid: ${label}`);
      } catch (err) {
        toast(err.message || 'That could not be undone.');
      }
    },
  });
}

export function backupDue() {
  const st = store.state;
  if (!st.days.some((d) => d.status === 'closed') && !st.expenses.length) return false;
  if (!st.backupAt) return true;
  return daysBetween(toISO(new Date(st.backupAt)), todayISO()) >= st.settings.backupDays;
}

export function backupBanner() {
  const st = store.state;
  const body = st.backupAt
    ? `Your last backup was ${daysBetween(toISO(new Date(st.backupAt)), todayISO())} days ago. Your records live only on this phone, so save a copy somewhere safe.`
    : 'Your records live only on this phone. Save a backup file to iCloud Drive, Google Drive or your email so a lost phone does not lose them.';
  return banner('warn', 'Time for a backup', body, h('a', { class: 'btn btn-primary btn-small', href: '#/backup' }, 'Back up now'));
}

// ---------- Install to home screen ----------

let deferredPrompt = null;
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });
}

export const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const DISMISS_KEY = 'honorstand-install-dismissed';

export function installSteps() {
  if (isIOS()) return 'In Safari, tap the Share button (the square with an arrow), scroll down, and tap Add to Home Screen. Then open HonorStand from that new icon.';
  return 'In Chrome, tap the three-dot menu and choose Add to Home screen or Install app. Then open HonorStand from that new icon.';
}

export function installCard({ force = false } = {}) {
  if (isStandalone()) return null;
  if (!force) {
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return null;
    } catch {
      // ignore
    }
  }
  const actions = [];
  if (deferredPrompt) {
    actions.push(button('Install now', {
      kind: 'primary',
      small: true,
      onClick: async () => {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
      },
    }));
  }
  if (!force) {
    actions.push(button('Not now', {
      small: true,
      onClick: (e) => {
        try {
          localStorage.setItem(DISMISS_KEY, '1');
        } catch {
          // ignore
        }
        e.target.closest('.banner').remove();
      },
    }));
  }
  return banner('info', 'Put HonorStand on your home screen',
    `${installSteps()} Opened from the home screen, it works with no internet and the phone keeps your records safe from automatic cleanup.`,
    ...actions);
}

export function practiceBar() {
  if (!store.state.practice) return null;
  return h('div', { class: 'practice-bar', role: 'note' },
    h('span', null, 'Practice mode. Nothing here is real.'),
    h('button', { type: 'button', class: 'practice-leave', onclick: () => store.leavePractice() }, 'Leave practice'));
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

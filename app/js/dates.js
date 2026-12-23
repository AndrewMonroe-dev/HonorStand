// Dates are stored as local calendar days, "YYYY-MM-DD". Never via toISOString,
// which is UTC and would put an evening sale on the wrong day.

const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = MONTHS.map((m) => m.slice(0, 3));
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function toISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(now = new Date()) {
  return toISO(now);
}

export function fromISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISO(fromISO(s)) === s;
}

export function addDays(s, n) {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

// Whole days from a to b (b minus a), safe across daylight saving changes.
export function daysBetween(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

// Weeks start on Monday.
export function weekStart(s) {
  const d = fromISO(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISO(d);
}

export const monthKey = (s) => s.slice(0, 7);
export const yearOf = (s) => Number(s.slice(0, 4));

export function formatDate(s, { weekday = true, year = false } = {}) {
  const d = fromISO(s);
  const core = `${MON[d.getMonth()]} ${d.getDate()}`;
  const withYear = year ? `${core}, ${d.getFullYear()}` : core;
  return weekday ? `${DOW[d.getDay()]}, ${withYear}` : withYear;
}

export function formatMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function formatDateTime(isoTimestamp) {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return '';
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} at ${h}:${pad(d.getMinutes())} ${ampm}`;
}

export function lastDayOfMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return toISO(new Date(y, m, 0));
}

// Report ranges. Each returns inclusive from/to dates and a label.
export function rangeFor(kind, today = todayISO()) {
  const y = yearOf(today);
  const mk = monthKey(today);
  switch (kind) {
    case 'month':
      return { kind, from: `${mk}-01`, to: lastDayOfMonth(mk), label: formatMonth(mk) };
    case 'lastmonth': {
      const prev = monthKey(addDays(`${mk}-01`, -1));
      return { kind, from: `${prev}-01`, to: lastDayOfMonth(prev), label: formatMonth(prev) };
    }
    case 'year':
      return { kind, from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) };
    case 'lastyear':
      return { kind, from: `${y - 1}-01-01`, to: `${y - 1}-12-31`, label: String(y - 1) };
    case 'all':
    default:
      return { kind: 'all', from: '0000-01-01', to: '9999-12-31', label: 'All time' };
  }
}

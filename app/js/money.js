// Money helpers. Every amount in HonorStand is a whole number of cents.
// Floats never touch stored money, so totals can't drift.

export const MAX_ENTRY_CENTS = 10_000_000; // $100,000 for any single entry

const fail = (error) => ({ ok: false, error });

function group(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// "$1,234.50" -> "$1,234.50". Negative amounts get a leading minus.
export function formatMoney(cents, { plus = false } = {}) {
  if (!Number.isSafeInteger(cents)) throw new TypeError('formatMoney needs whole cents');
  const abs = Math.abs(cents);
  const body = `$${group(Math.floor(abs / 100))}.${String(abs % 100).padStart(2, '0')}`;
  if (cents < 0) return `-${body}`;
  return plus && cents > 0 ? `+${body}` : body;
}

// Value for an editable text box: 1250 -> "12.50", 1200 -> "12"
export function centsToInput(cents) {
  if (cents === null || cents === undefined) return '';
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(whole) : `${whole}.${String(rest).padStart(2, '0')}`;
}

// Accepts 12, 12.5, 12.50, $12.50, 1,250.50. Rejects negatives, letters and 3+ decimals.
export function parseMoney(input, { allowZero = true, max = MAX_ENTRY_CENTS } = {}) {
  if (input === null || input === undefined) return fail('Enter an amount.');
  let s = String(input).trim().replace(/\s+/g, '');
  if (s === '') return fail('Enter an amount.');
  if (s.startsWith('-') || s.startsWith('$-')) return fail('Amounts can\'t be negative.');
  if (s.startsWith('$')) s = s.slice(1);
  if (s.includes(',')) {
    if (!/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) return fail('Use numbers like 1,250.50 or 1250.50.');
    s = s.replace(/,/g, '');
  }
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return fail('Use numbers like 12 or 12.50.');
  const [whole = '', frac = ''] = s.split('.');
  if (frac.length > 2) return fail('Use at most two digits after the decimal point.');
  if (whole.replace(/^0+/, '').length > 9) return fail('That number is too large.');
  const cents = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
  if (!allowZero && cents === 0) return fail('Enter an amount above zero.');
  if (cents > max) return fail(`That is more than ${formatMoney(max)}. Check the number.`);
  return { ok: true, cents };
}

// Whole-number counts such as items put out. Accepts "", treating it as 0 when allowed.
export function parseCount(input, { max = 9999, emptyAsZero = true } = {}) {
  const s = String(input ?? '').trim();
  if (s === '') return emptyAsZero ? { ok: true, n: 0 } : fail('Enter a number.');
  if (!/^\d+$/.test(s)) return fail('Use a whole number like 0, 4 or 12.');
  const n = Number(s);
  if (n > max) return fail(`Use a number from 0 to ${group(max)}.`);
  return { ok: true, n };
}

// Percent text to basis points: "1.9" -> 190, "1.95" -> 195, "6" -> 600.
export function parsePercentToBps(input, { max = 3000 } = {}) {
  const s = String(input ?? '').trim().replace(/%$/, '');
  if (s === '') return fail('Enter a percent, like 1.9.');
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(s)) return fail('Use a number like 1.9 or 6.');
  const [whole = '', frac = ''] = s.split('.');
  if (frac.length > 2) return fail('Use at most two digits after the decimal point.');
  const bps = Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
  if (bps > max) return fail(`Use a percent from 0 to ${max / 100}.`);
  return { ok: true, bps };
}

export function bpsToPercentText(bps) {
  const whole = Math.floor(bps / 100);
  const rest = bps % 100;
  if (rest === 0) return `${whole}%`;
  return `${whole}.${String(rest).padStart(2, '0').replace(/0$/, '')}%`;
}

export function bpsToInput(bps) {
  return bpsToPercentText(bps).replace('%', '');
}

// Integer division rounded half away from zero. d must be a positive integer.
export function roundDiv(n, d) {
  const sign = n < 0 ? -1 : 1;
  const a = Math.abs(n);
  return sign * Math.floor((a * 2 + d) / (d * 2));
}

// Estimated processing fee: percent of the amount plus a fixed fee per payment.
export function estimateFee(amountCents, bps, fixedCents, count) {
  if (amountCents <= 0) return 0;
  const n = Math.max(0, count || 0);
  return Math.min(amountCents, roundDiv(amountCents * bps, 10000) + fixedCents * n);
}

// Split a whole-cent total across weights so the parts always add back to the total.
// Uses the largest-remainder method. Ties go to the earlier weight.
export function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total === 0) return weights.map(() => 0);
  const base = weights.map((w) => Math.floor((total * w) / sum));
  const rem = weights.map((w, i) => ({ i, r: (total * w) % sum }));
  let left = total - base.reduce((a, b) => a + b, 0);
  rem.sort((a, b) => b.r - a.r || a.i - b.i);
  for (let k = 0; left > 0; k = (k + 1) % rem.length) {
    base[rem[k].i] += 1;
    left -= 1;
  }
  return base;
}

// 0.0525 -> "5.3%". Null shows as a dash-free "n/a".
export function formatPct(fraction, digits = 1) {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) return 'n/a';
  return `${(fraction * 100).toFixed(digits)}%`;
}

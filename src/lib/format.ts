export function money(n: number | null | undefined, currency: string) {
  if (n === null || n === undefined) return '';
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n); }
  catch { return `${n} ${currency}`; }
}
export function budget(min: number | null, max: number | null, currency: string) {
  if (min !== null && max !== null) return min === max ? `Around ${money(min, currency)}` : `${money(min, currency)} to ${money(max, currency)}`;
  if (max !== null) return `Up to ${money(max, currency)}`;
  if (min !== null) return `From ${money(min, currency)}`;
  return 'No set budget';
}
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'NZD', 'SGD', 'JPY', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'ZAR', 'BRL', 'MXN', 'AED'];

export const longDate = (iso: string) => new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
export const shortDate = (iso: string) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(iso));

/** Value for <input type="datetime-local"> in the visitor's own time zone. */
export function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function timeLeft(iso: string, now = Date.now()) {
  const ms = new Date(iso).getTime() - now;
  const m = Math.max(0, Math.ceil(ms / 60000));
  return { past: ms <= 0, days: Math.floor(m / 1440), hours: Math.floor((m % 1440) / 60), minutes: m % 60, ms };
}

export function countdownLine(iso: string, now = Date.now()) {
  const { past, days, hours, ms } = timeLeft(iso, now);
  if (past) return ms > -864e5 ? 'It’s exchange day! Gather round.' : 'This one’s in the scrapbook now.';
  if (days >= 45) return 'Plenty of time. The good shops aren’t even decorated yet.';
  if (days >= 21) return 'A fine time to start dropping hints.';
  if (days >= 10) return 'The village is getting busy. Lists ready?';
  if (days >= 4) return 'Tape, ribbon and scissors are selling fast.';
  if (days >= 1) return `Only ${days} ${days === 1 ? 'day' : 'days'} left. Best wrap something soon.`;
  return hours >= 1 ? 'Tonight’s the night. Kettle on!' : 'Any minute now…';
}

export const normaliseCode = (s: string) => {
  const c = s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
};

export function money(amount: number | string, currency: string): string {
  const n = typeof amount === 'string' ? parseFloat(amount) : amount;
  const locale = currency === 'INR' ? 'en-IN' : currency === 'USD' ? 'en-US' : currency === 'AUD' ? 'en-AU' : 'en-GB';
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
}

/** "YYYY-MM-DD" for an instant, as seen in a time zone. */
export function dayKey(d: Date, timeZone: string): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}

/** Add days to a "YYYY-MM-DD" string (calendar arithmetic, no time zone involved). */
export function addDays(key: string, n: number): string {
  const d = new Date(key + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday, for a "YYYY-MM-DD" string. */
export function weekdayOf(key: string): number {
  return new Date(key + 'T00:00:00Z').getUTCDay();
}

export function fmtDayLabel(key: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  return new Date(key + 'T12:00:00Z').toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
}

export function fmtTime(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone });
}

export function fmtDateTime(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone });
}

export function fmtDate(isoDate: string): string {
  return new Date(isoDate.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Turn a Supabase/Postgres error into a sentence a person can read. */
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message || String(e);
  if (m.includes('businesses_slug_key')) return 'That booking link is already taken. Try another.';
  if (m.includes('no_double_booking')) return 'That time overlaps another booking.';
  if (m.includes('violates check constraint')) return 'Please check the values you entered.';
  return m;
}

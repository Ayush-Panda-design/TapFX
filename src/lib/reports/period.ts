/** Months and days in India time (UTC+5:30, no daylight saving), for the admin reports. Client-safe. */

export const DAY = 24 * 60 * 60 * 1000;
const IST = 5.5 * 60 * 60 * 1000;

/** "2026-12" */
export type MonthKey = string;
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;
const DATE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** YYYY-MM-DD in India for a timestamp. */
export const indiaDate = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
export const monthOf = (ms: number): MonthKey => indiaDate(ms).slice(0, 7);

/** A real calendar date (so 2026-02-30 is refused). */
export function isDate(s: string) {
  const m = DATE.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1;
}

/** The month in the address, or this month when it is missing or not a month. */
export function parseMonth(input: string | undefined, now: number): MonthKey {
  return input && MONTH.test(input) ? input : monthOf(now);
}

/** First and last moment of a month in India: [start, end). */
export function monthBounds(key: MonthKey): [number, number] {
  const [y, m] = key.split("-").map(Number);
  return [Date.UTC(y, m - 1, 1) - IST, Date.UTC(y, m, 1) - IST];
}

export function addMonths(key: MonthKey, n: number): MonthKey {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** The n months ending with `last`, oldest first. */
export const monthsUpTo = (last: MonthKey, n: number) => Array.from({ length: n }, (_, i) => addMonths(last, i - n + 1));

const short = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
const at = (key: MonthKey) => new Date(`${key}-01T00:00:00Z`);
export const monthShort = (key: MonthKey) => short.format(at(key));
export const monthLong = (key: MonthKey) => long.format(at(key));

/** The month choices for a report: this month and the 23 before it, newest first. */
export const monthOptions = (now: number) =>
  monthsUpTo(monthOf(now), 24)
    .reverse()
    .map((value) => ({ value, label: monthLong(value) }));

/** "Today", "Yesterday" or "12 days ago", by India calendar days. */
export function daysAgo(ts: number, now: number) {
  const days = Math.round((Date.parse(indiaDate(now)) - Date.parse(indiaDate(ts))) / DAY);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

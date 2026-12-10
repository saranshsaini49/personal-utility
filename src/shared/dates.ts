/**
 * Local calendar days as "YYYY-MM-DD" strings. A day has no time or time zone, so values
 * never shift across midnight the way UTC timestamps can. Arithmetic uses local calendar
 * fields (new Date(y, m, d)), never `new Date("YYYY-MM-DD")`, which JavaScript parses as UTC.
 */
export type IsoDate = string;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** True for a real calendar date in "YYYY-MM-DD" form (rejects 2026-02-30). */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** The local calendar day of `date` as "YYYY-MM-DD". */
export function toIsoDate(date: Date): IsoDate {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Midnight local time on the given day. Assumes a valid ISO date. */
export function fromIsoDate(value: IsoDate): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year!, month! - 1, day!);
}

/** "12 Mar 2026". Fixed English month names keep output stable across devices. */
export function formatDate(value: IsoDate): string {
  const date = fromIsoDate(value);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** The day `days` after `value` (negative for before). DST-safe: uses calendar fields. */
export function addDays(value: IsoDate, days: number): IsoDate {
  const date = fromIsoDate(value);
  return toIsoDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

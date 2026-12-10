import { toIsoDate, type IsoDate } from '@/shared/dates';
import { firstParam } from '@/shared/routeParams';

/**
 * A calendar month as "YYYY-MM". A transaction belongs to the month of its local
 * `transaction_date` ("2026-11-30" is in "2026-11"), whatever day it was entered. A month
 * covers its first to last local day inclusive, so month queries are plain string ranges on
 * ISO days and never involve UTC timestamps or time zones.
 */
export type YearMonth = string;

const YEAR_MONTH = /^(\d{4})-(\d{2})$/;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function isYearMonth(value: string): boolean {
  const match = YEAR_MONTH.exec(value);
  if (!match) {
    return false;
  }
  const month = Number(match[2]);
  return Number(match[1]) >= 1000 && month >= 1 && month <= 12;
}

/** The month a local day belongs to. */
export function monthOf(day: IsoDate): YearMonth {
  return day.slice(0, 7);
}

/** The current month on the device's local calendar. */
export function currentMonth(now: Date = new Date()): YearMonth {
  return monthOf(toIsoDate(now));
}

function parts(month: YearMonth): [number, number] {
  const [year, monthNumber] = month.split('-').map(Number);
  return [year!, monthNumber!];
}

/** `count` months later (negative for earlier). "2026-12" + 1 = "2027-01". */
export function addMonths(month: YearMonth, count: number): YearMonth {
  const [year, monthNumber] = parts(month);
  const index = year * 12 + (monthNumber - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** First and last local day of the month, e.g. "2026-02-01" to "2026-02-28". */
export function monthRange(month: YearMonth): { start: IsoDate; end: IsoDate } {
  const [year, monthNumber] = parts(month);
  // Day 0 of the next month is the last day of this one (handles leap years).
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return { start: `${month}-01`, end: `${month}-${String(lastDay).padStart(2, '0')}` };
}

/** "November 2026". Fixed English names keep output stable across devices. */
export function formatMonth(month: YearMonth): string {
  const [year, monthNumber] = parts(month);
  return `${MONTH_NAMES[monthNumber - 1]} ${year}`;
}

/** "November". */
export function monthName(month: YearMonth): string {
  return MONTH_NAMES[parts(month)[1] - 1]!;
}

/** Parses a route param such as "2026-11". Returns null for anything else. */
export function parseMonthParam(param: string | string[] | undefined): YearMonth | null {
  const raw = firstParam(param);
  return raw && isYearMonth(raw) ? raw : null;
}

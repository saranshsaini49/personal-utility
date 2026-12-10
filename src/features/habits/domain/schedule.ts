import { fromIsoDate, type IsoDate } from '@/shared/dates';

/** Monday-first weekday index: Monday = 0 ... Sunday = 6. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WEEKDAY_LONG = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/** Bitmask with every weekday set. */
export const EVERY_DAY = 0b1111111;

/** The local weekday of a calendar day (JavaScript's Sunday = 0 shifted to Monday = 0). */
export function weekdayOf(day: IsoDate): Weekday {
  return ((fromIsoDate(day).getDay() + 6) % 7) as Weekday;
}

export function maskFromWeekdays(days: readonly Weekday[]): number {
  return days.reduce<number>((mask, day) => mask | (1 << day), 0);
}

export function weekdaysFromMask(mask: number): Weekday[] {
  return WEEKDAYS.filter((day) => (mask & (1 << day)) !== 0);
}

export function isScheduledOn(mask: number, day: IsoDate): boolean {
  return (mask & (1 << weekdayOf(day))) !== 0;
}

/** "Every day", "Weekdays", "Weekends", or "Mon, Wed, Fri". */
export function describeSchedule(mask: number): string {
  if (mask === EVERY_DAY) {
    return 'Every day';
  }
  if (mask === 0b0011111) {
    return 'Weekdays';
  }
  if (mask === 0b1100000) {
    return 'Weekends';
  }
  return weekdaysFromMask(mask)
    .map((day) => WEEKDAY_SHORT[day])
    .join(', ');
}

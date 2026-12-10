import { fromIsoDate, type IsoDate } from '@/shared/dates';

import { WEEKDAY_LONG, weekdayOf } from '../domain/schedule';
import { ratePercent, type HabitStats } from '../domain/stats';

const MONTHS = [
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

export function streakCaption(streak: number): string {
  if (streak === 0) {
    return 'No streak yet';
  }
  return streak === 1 ? '1-day streak' : `${streak}-day streak`;
}

export function rateLabel(stats: Pick<HabitStats, 'completed' | 'counted'>): string {
  const percent = ratePercent(stats);
  return percent === null ? '–' : `${percent}%`;
}

export function daysLabel(count: number): string {
  return count === 1 ? '1 day' : `${count} days`;
}

/** "Monday, 30 November". Fixed English names: Hermes on Android lacks full Intl month data. */
export function longDay(day: IsoDate): string {
  const date = fromIsoDate(day);
  return `${WEEKDAY_LONG[weekdayOf(day)]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

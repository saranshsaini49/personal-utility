import { addDays, type IsoDate } from '@/shared/dates';

import { isScheduledOn, weekdayOf } from './schedule';

/**
 * Habit statistics, derived from completion dates. Rules:
 * - Only scheduled days count; non-scheduled days are skipped and never break a streak.
 * - A scheduled day before today without a completion is missed and breaks the streak.
 * - Today is "in progress": completed today extends the streak, not yet completed today does
 *   not break it (yesterday's streak stays alive until today ends).
 * - Days before the habit's start date and completions on non-scheduled days are ignored.
 */
export interface HabitStatsInput {
  scheduleDays: number;
  startDate: IsoDate;
  completions: ReadonlySet<IsoDate>;
  today: IsoDate;
}

export interface HabitStats {
  currentStreak: number;
  bestStreak: number;
  /** Completed scheduled days / counted scheduled days. Null before any day counts. */
  completed: number;
  counted: number;
  completionRate: number | null;
}

export type DayState = 'done' | 'missed' | 'today' | 'off' | 'not-started' | 'future';

/** Every day from `from` to `to` inclusive. Empty if `to` is before `from`. */
function* daysBetween(from: IsoDate, to: IsoDate): Generator<IsoDate> {
  for (let day = from; day <= to; day = addDays(day, 1)) {
    yield day;
  }
}

export function dayState(input: HabitStatsInput, day: IsoDate): DayState {
  if (day > input.today) {
    // Only upcoming scheduled days are 'future', so the grid shows what is still due.
    return isScheduledOn(input.scheduleDays, day) ? 'future' : 'off';
  }
  if (day < input.startDate) {
    return 'not-started';
  }
  if (!isScheduledOn(input.scheduleDays, day)) {
    return 'off';
  }
  if (input.completions.has(day)) {
    return 'done';
  }
  return day === input.today ? 'today' : 'missed';
}

export function computeStats(input: HabitStatsInput): HabitStats {
  let run = 0;
  let bestStreak = 0;
  let completed = 0;
  let counted = 0;

  for (const day of daysBetween(input.startDate, input.today)) {
    const state = dayState(input, day);
    if (state === 'done') {
      run += 1;
      completed += 1;
      counted += 1;
      bestStreak = Math.max(bestStreak, run);
    } else if (state === 'missed') {
      run = 0;
      counted += 1;
    }
    // 'off' and 'today' (not yet done) leave the run and the counts untouched.
  }

  return {
    currentStreak: run,
    bestStreak,
    completed,
    counted,
    completionRate: counted === 0 ? null : completed / counted,
  };
}

/** Whole-number percentage, rounded down so 99.6% never shows as 100%. */
export function ratePercent(stats: Pick<HabitStats, 'completed' | 'counted'>): number | null {
  return stats.counted === 0 ? null : Math.floor((stats.completed * 100) / stats.counted);
}

export interface WeekHistory {
  /** Monday of the week. */
  weekStart: IsoDate;
  days: { date: IsoDate; state: DayState }[];
  completed: number;
  scheduled: number;
}

/** The last `weeks` Monday–Sunday weeks ending with the current one, newest first. */
export function weeklyHistory(input: HabitStatsInput, weeks: number): WeekHistory[] {
  const thisMonday = addDays(input.today, -weekdayOf(input.today));
  return Array.from({ length: weeks }, (_, index) => {
    const weekStart = addDays(thisMonday, -7 * index);
    const days = Array.from({ length: 7 }, (__, offset) => {
      const date = addDays(weekStart, offset);
      return { date, state: dayState(input, date) };
    });
    return {
      weekStart,
      days,
      completed: days.filter((d) => d.state === 'done').length,
      scheduled: days.filter(
        (d) => d.state === 'done' || d.state === 'missed' || d.state === 'today',
      ).length,
    };
  });
}

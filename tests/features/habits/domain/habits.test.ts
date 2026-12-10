import { addDays, toIsoDate } from '@/shared/dates';

import {
  describeSchedule,
  EVERY_DAY,
  isScheduledOn,
  maskFromWeekdays,
  weekdayOf,
} from '@/features/habits/domain/schedule';
import { computeStats, ratePercent, weeklyHistory } from '@/features/habits/domain/stats';
import { validateHabit } from '@/features/habits/domain/validation/habitValidation';

// 2026-11-30 is a Monday.
const MON = '2026-11-30';
const MWF = maskFromWeekdays([0, 2, 4]);
const stats = (scheduleDays: number, startDate: string, done: string[], today: string) =>
  computeStats({ scheduleDays, startDate, completions: new Set(done), today });

describe('calendar days and schedules', () => {
  it('uses local calendar fields, never UTC', () => {
    // 23:30 local is still that day; new Date('YYYY-MM-DD') would be UTC midnight.
    expect(toIsoDate(new Date(2026, 10, 30, 23, 30))).toBe('2026-11-30');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(weekdayOf(MON)).toBe(0);
    expect(weekdayOf('2026-12-06')).toBe(6);
  });

  it('matches weekdays against the bitmask', () => {
    expect(isScheduledOn(MWF, MON)).toBe(true);
    expect(isScheduledOn(MWF, addDays(MON, 1))).toBe(false);
    expect(isScheduledOn(EVERY_DAY, addDays(MON, 6))).toBe(true);
    expect(describeSchedule(MWF)).toBe('Mon, Wed, Fri');
    expect(describeSchedule(EVERY_DAY)).toBe('Every day');
  });

  it('rejects an empty schedule and a blank name', () => {
    const result = validateHabit({
      name: '  ',
      description: '',
      frequency: 'weekly',
      weekdays: [],
    });
    expect(result.ok ? {} : result.errors).toEqual({
      name: 'Name the habit, e.g. Read 20 pages.',
      weekdays: 'Choose at least one day.',
    });
    expect(
      validateHabit({ name: ' Read ', description: '', frequency: 'daily', weekdays: [] }),
    ).toEqual({
      ok: true,
      value: { name: 'Read', description: null, scheduleDays: EVERY_DAY },
    });
  });
});

describe('streaks', () => {
  it('daily: a missed day breaks the streak; best streak is kept', () => {
    // Mon..Fri done except Wed; today is Sat, done.
    const s = stats(
      EVERY_DAY,
      MON,
      [MON, addDays(MON, 1), addDays(MON, 3), addDays(MON, 4), addDays(MON, 5)],
      addDays(MON, 5),
    );
    expect(s).toMatchObject({ currentStreak: 3, bestStreak: 3, completed: 5, counted: 6 });
    expect(ratePercent(s)).toBe(83);
  });

  it('weekday schedule: non-scheduled days never break the streak', () => {
    // Mon, Wed, Fri done; today is next Monday, done.
    const s = stats(
      MWF,
      MON,
      [MON, addDays(MON, 2), addDays(MON, 4), addDays(MON, 7)],
      addDays(MON, 7),
    );
    expect(s).toMatchObject({ currentStreak: 4, bestStreak: 4, completed: 4, counted: 4 });
  });

  it("today not yet done keeps yesterday's streak and is not counted against the rate", () => {
    const s = stats(EVERY_DAY, MON, [MON, addDays(MON, 1)], addDays(MON, 2));
    expect(s).toMatchObject({ currentStreak: 2, completed: 2, counted: 2, completionRate: 1 });
  });

  it('a missed scheduled day before today ends the current streak', () => {
    // Mon done, Wed missed, today Fri not done yet.
    const s = stats(MWF, MON, [MON], addDays(MON, 4));
    expect(s).toMatchObject({ currentStreak: 0, bestStreak: 1, completed: 1, counted: 2 });
  });

  it('ignores completions on non-scheduled days and before the start date', () => {
    const s = stats(MWF, addDays(MON, 2), [MON, addDays(MON, 1), addDays(MON, 2)], addDays(MON, 2));
    expect(s).toMatchObject({ currentStreak: 1, completed: 1, counted: 1 });
  });

  it('a brand-new habit has no streak and no rate', () => {
    const s = stats(EVERY_DAY, MON, [], MON);
    expect(s).toMatchObject({ currentStreak: 0, bestStreak: 0, counted: 0, completionRate: null });
  });
});

describe('weeklyHistory', () => {
  it('lays out Monday–Sunday weeks newest first with day states', () => {
    const [thisWeek, lastWeek] = weeklyHistory(
      { scheduleDays: MWF, startDate: MON, completions: new Set([MON]), today: addDays(MON, 2) },
      2,
    );
    expect(thisWeek!.weekStart).toBe(MON);
    expect(thisWeek!.days.map((d) => d.state)).toEqual([
      'done',
      'off',
      'today',
      'off',
      'future',
      'off',
      'off',
    ]);
    expect([thisWeek!.completed, thisWeek!.scheduled]).toEqual([1, 2]);
    expect(lastWeek!.days.every((d) => d.state === 'not-started')).toBe(true);
  });
});

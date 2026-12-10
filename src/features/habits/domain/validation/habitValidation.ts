import type { Habit, HabitInput } from '../models/habit';
import { EVERY_DAY, maskFromWeekdays, weekdaysFromMask, type Weekday } from '../schedule';

export const HABIT_LIMITS = { nameMaxLength: 60, descriptionMaxLength: 300 } as const;

export interface HabitFormValues {
  name: string;
  description: string;
  frequency: 'daily' | 'weekly';
  /** Used when frequency is 'weekly'. */
  weekdays: Weekday[];
}

export type HabitFormErrors = Partial<Record<'name' | 'description' | 'weekdays', string>>;

export const EMPTY_HABIT_FORM: HabitFormValues = {
  name: '',
  description: '',
  frequency: 'daily',
  weekdays: [],
};

export function toHabitFormValues(habit: Habit): HabitFormValues {
  const daily = habit.scheduleDays === EVERY_DAY;
  return {
    name: habit.name,
    description: habit.description ?? '',
    frequency: daily ? 'daily' : 'weekly',
    weekdays: daily ? [] : weekdaysFromMask(habit.scheduleDays),
  };
}

export function validateHabit(
  values: HabitFormValues,
): { ok: true; value: HabitInput } | { ok: false; errors: HabitFormErrors } {
  const errors: HabitFormErrors = {};
  const name = values.name.trim().replace(/\s+/g, ' ');
  const description = values.description.trim();

  if (name.length === 0) {
    errors.name = 'Name the habit, e.g. Read 20 pages.';
  } else if (name.length > HABIT_LIMITS.nameMaxLength) {
    errors.name = `Keep the name under ${HABIT_LIMITS.nameMaxLength} characters.`;
  }
  if (description.length > HABIT_LIMITS.descriptionMaxLength) {
    errors.description = `Keep the description under ${HABIT_LIMITS.descriptionMaxLength} characters.`;
  }
  const scheduleDays = values.frequency === 'daily' ? EVERY_DAY : maskFromWeekdays(values.weekdays);
  if (scheduleDays === 0) {
    errors.weekdays = 'Choose at least one day.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { name, description: description || null, scheduleDays } };
}

/** Parses an Expo Router `[id]` param. Returns null for anything but a positive integer. */
export function parseHabitId(param: string | string[] | undefined): number | null {
  const raw = Array.isArray(param) ? param[0] : param;
  if (!raw || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

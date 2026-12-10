import { reportDevError } from '@/shared/feedback';

import { isHabitError } from '../domain/models/habit';

export const HABIT_MESSAGES = {
  load: 'Your habits could not be loaded.',
  loadOne: 'This habit could not be loaded.',
  missing: 'This habit no longer exists.',
  save: 'Could not save. Nothing was changed, so please try again.',
  toggle: 'Could not update the habit. Please try again.',
} as const;

const CODE_MESSAGES = {
  'not-found': HABIT_MESSAGES.missing,
  archived: 'This habit is archived. Restore it to track it again.',
  'not-scheduled': 'This habit is not scheduled for that day.',
  'before-start': 'That day is before the habit was created.',
  future: 'You can only complete days up to today.',
} as const;

/** A user-facing message for a failed write. Raw SQLite text is never shown. */
export function describeHabitError(context: string, error: unknown, fallback: string): string {
  if (isHabitError(error)) {
    return CODE_MESSAGES[error.code];
  }
  reportDevError(`habits: ${context}`, error);
  return fallback;
}

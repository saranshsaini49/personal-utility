import type { IsoDate } from '@/shared/dates';

export interface Habit {
  id: number;
  name: string;
  description: string | null;
  /** Weekday bitmask, Monday = bit 0. See domain/schedule.ts. */
  scheduleDays: number;
  startDate: IsoDate;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** A habit with every day it was completed. Enough to derive all statistics. */
export interface HabitWithHistory extends Habit {
  completions: IsoDate[];
}

export interface HabitInput {
  name: string;
  description: string | null;
  scheduleDays: number;
}

export class HabitError extends Error {
  readonly code: 'not-found' | 'archived' | 'not-scheduled' | 'before-start' | 'future';

  constructor(code: HabitError['code']) {
    super(code);
    this.name = 'HabitError';
    this.code = code;
  }
}

export function isHabitError(error: unknown, code?: HabitError['code']): error is HabitError {
  return error instanceof HabitError && (code === undefined || error.code === code);
}

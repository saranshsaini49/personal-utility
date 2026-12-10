import { and, asc, eq, inArray } from 'drizzle-orm';

import type { AppDatabase } from '@/core/database';
import type { IsoDate } from '@/shared/dates';

import {
  HabitError,
  type Habit,
  type HabitInput,
  type HabitWithHistory,
} from '../domain/models/habit';
import { isScheduledOn } from '../domain/schedule';

import { habitCompletions, habits, type HabitRow } from './habits.schema';

function toHabit(row: HabitRow): Habit {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    scheduleDays: row.scheduleDays,
    startDate: row.startDate,
    isArchived: row.isArchived,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Reads `message` structurally: native SQLite errors may come from another JS realm. */
function messageOf(error: unknown): string {
  return typeof error === 'object' && error !== null && 'message' in error
    ? String((error as { message: unknown }).message)
    : '';
}

function translate(error: unknown): never {
  const message = messageOf(error);
  if (message.includes('habits:archived')) throw new HabitError('archived');
  if (message.includes('habits:before-start')) throw new HabitError('before-start');
  throw error;
}

/** Habits and their completions. Habits are archived, never deleted. */
export function createHabitsRepository(db: AppDatabase) {
  function withCompletions(rows: HabitRow[]): HabitWithHistory[] {
    if (rows.length === 0) {
      return [];
    }
    const completions = db
      .select({ habitId: habitCompletions.habitId, day: habitCompletions.completedOn })
      .from(habitCompletions)
      .where(
        inArray(
          habitCompletions.habitId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(habitCompletions.completedOn))
      .all();
    const byHabit = new Map<number, IsoDate[]>();
    for (const { habitId, day } of completions) {
      byHabit.set(habitId, [...(byHabit.get(habitId) ?? []), day]);
    }
    return rows.map((row) => ({ ...toHabit(row), completions: byHabit.get(row.id) ?? [] }));
  }

  return {
    /** Active (default) or archived habits, alphabetical, each with its completion days. */
    async list(archived = false): Promise<HabitWithHistory[]> {
      return withCompletions(
        db
          .select()
          .from(habits)
          .where(eq(habits.isArchived, archived))
          .orderBy(asc(habits.name), asc(habits.id))
          .all(),
      );
    },

    async findDetails(id: number): Promise<HabitWithHistory | null> {
      const row = db.select().from(habits).where(eq(habits.id, id)).get();
      return row ? withCompletions([row])[0]! : null;
    },

    /** `today` is the local calendar day the habit starts counting from. */
    async create(input: HabitInput, today: IsoDate): Promise<Habit> {
      return toHabit(
        db
          .insert(habits)
          .values({ ...input, startDate: today })
          .returning()
          .get(),
      );
    },

    /** Changes name, description or schedule. The id, start date and history are kept. */
    async update(id: number, input: HabitInput): Promise<Habit> {
      const row = db.update(habits).set(input).where(eq(habits.id, id)).returning().get();
      if (!row) throw new HabitError('not-found');
      return toHabit(row);
    },

    /** Archived habits keep all completions but leave the daily checklist. */
    async setArchived(id: number, archived: boolean): Promise<Habit> {
      const row = db
        .update(habits)
        .set({ isArchived: archived })
        .where(eq(habits.id, id))
        .returning()
        .get();
      if (!row) throw new HabitError('not-found');
      return toHabit(row);
    },

    /**
     * Marks `day` done or not done. Idempotent: completing twice keeps one row (unique
     * constraint + ON CONFLICT DO NOTHING); undoing removes only that day's row.
     * Only scheduled days from the start date up to `today` can change.
     */
    async setCompletion(
      habitId: number,
      day: IsoDate,
      done: boolean,
      today: IsoDate,
    ): Promise<void> {
      try {
        db.transaction((tx) => {
          const habit = tx.select().from(habits).where(eq(habits.id, habitId)).get();
          if (!habit) throw new HabitError('not-found');
          if (habit.isArchived) throw new HabitError('archived');
          if (day > today) throw new HabitError('future');
          if (day < habit.startDate) throw new HabitError('before-start');
          if (!isScheduledOn(habit.scheduleDays, day)) throw new HabitError('not-scheduled');
          if (done) {
            tx.insert(habitCompletions)
              .values({ habitId, completedOn: day })
              .onConflictDoNothing()
              .run();
          } else {
            tx.delete(habitCompletions)
              .where(
                and(eq(habitCompletions.habitId, habitId), eq(habitCompletions.completedOn, day)),
              )
              .run();
          }
        });
      } catch (error) {
        if (error instanceof HabitError) throw error;
        translate(error);
      }
    },
  };
}

export type HabitsRepository = ReturnType<typeof createHabitsRepository>;

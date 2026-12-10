import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Habits and their completions. Statistics (streaks, rates) are always derived from
 * completion rows, never stored. Habits are archived, never deleted, so history is kept.
 */
export const habits = sqliteTable(
  'habits',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    description: text('description'),
    /** Weekday bitmask: Monday = 1, Tuesday = 2, ... Sunday = 64. Every day = 127. */
    scheduleDays: integer('schedule_days').notNull(),
    /** Local "YYYY-MM-DD" day the habit was created; days before it never count. */
    startDate: text('start_date').notNull(),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (table) => [
    index('habits_archived_name_idx').on(table.isArchived, table.name),
    check('habits_name_not_blank', sql`length(trim(${table.name})) > 0`),
    check(
      'habits_description_not_blank',
      sql`${table.description} IS NULL OR length(trim(${table.description})) > 0`,
    ),
    check(
      'habits_schedule_valid',
      sql`typeof(${table.scheduleDays}) = 'integer' AND ${table.scheduleDays} BETWEEN 1 AND 127`,
    ),
    check('habits_start_date_valid', sql`date(${table.startDate}) IS ${table.startDate}`),
    check('habits_is_archived_bool', sql`${table.isArchived} IN (0, 1)`),
  ],
);

/** One row per habit per local calendar day it was completed. */
export const habitCompletions = sqliteTable(
  'habit_completions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    habitId: integer('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'restrict' }),
    /** Local "YYYY-MM-DD", never a UTC timestamp, so it cannot drift to another day. */
    completedOn: text('completed_on').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex('habit_completions_unique').on(table.habitId, table.completedOn),
    check('habit_completions_date_valid', sql`date(${table.completedOn}) IS ${table.completedOn}`),
  ],
);

export type HabitRow = typeof habits.$inferSelect;

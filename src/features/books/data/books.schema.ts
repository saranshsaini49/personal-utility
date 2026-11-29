import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Books the user owns or is reading. Reading status is derived from the page
 * counts (see domain/models/book.ts) and is intentionally not stored.
 *
 * CHECK constraints mirror the domain validation so that invalid rows cannot be
 * written even if a code path skips validation.
 */
export const books = sqliteTable(
  'books',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    title: text('title').notNull(),
    author: text('author'),
    totalPages: integer('total_pages').notNull(),
    currentPage: integer('current_page').notNull().default(0),
    notes: text('notes'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (table) => [
    // The library lists books most recently changed first.
    index('books_updated_at_idx').on(table.updatedAt),
    check('books_title_not_blank', sql`length(trim(${table.title})) > 0`),
    // typeof() rejects fractional values; INTEGER affinity alone would store 2.5 as REAL.
    check(
      'books_total_pages_valid',
      sql`typeof(${table.totalPages}) = 'integer' AND ${table.totalPages} > 0`,
    ),
    check(
      'books_current_page_valid',
      sql`typeof(${table.currentPage}) = 'integer' AND ${table.currentPage} >= 0 AND ${table.currentPage} <= ${table.totalPages}`,
    ),
  ],
);

export type BookRow = typeof books.$inferSelect;

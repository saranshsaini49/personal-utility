import { desc, eq, or, sql } from 'drizzle-orm';

import type { AppDatabase } from '@/core/database';

import type { Book, BookSummary, BookUpdateInput, NewBookInput } from '../domain/models/book';

import { books, type BookRow } from './books.schema';

const summaryColumns = {
  id: books.id,
  title: books.title,
  author: books.author,
  totalPages: books.totalPages,
  currentPage: books.currentPage,
};

function toBook(row: BookRow): Book {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    totalPages: row.totalPages,
    currentPage: row.currentPage,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Escapes LIKE wildcards so a search for "100%" matches the text literally. */
function containsPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/**
 * Persists books in SQLite. All values are bound as parameters by Drizzle.
 * Inputs are expected to be validated by the domain layer; the table's CHECK
 * constraints reject anything that slips through.
 */
export function createBooksRepository(db: AppDatabase) {
  return {
    /** Books for the library, most recently changed first. Matches title or author. */
    async listSummaries(search = ''): Promise<BookSummary[]> {
      const term = search.trim();
      const query = db.select(summaryColumns).from(books);
      const filtered = term
        ? query.where(
            or(
              sql`${books.title} LIKE ${containsPattern(term)} ESCAPE '\\'`,
              sql`${books.author} LIKE ${containsPattern(term)} ESCAPE '\\'`,
            ),
          )
        : query;
      return filtered.orderBy(desc(books.updatedAt), desc(books.id));
    },

    async findById(id: number): Promise<Book | null> {
      const [row] = await db.select().from(books).where(eq(books.id, id)).limit(1);
      return row ? toBook(row) : null;
    },

    async create(input: NewBookInput): Promise<Book> {
      const [row] = await db
        .insert(books)
        .values({ ...input, currentPage: 0 })
        .returning();
      if (!row) {
        throw new Error('Insert did not return the new book.');
      }
      return toBook(row);
    },

    /** Returns null if the book no longer exists. */
    async update(id: number, input: BookUpdateInput): Promise<Book | null> {
      const [row] = await db.update(books).set(input).where(eq(books.id, id)).returning();
      return row ? toBook(row) : null;
    },

    /** Returns null if the book no longer exists. */
    async updateProgress(id: number, currentPage: number): Promise<Book | null> {
      const [row] = await db.update(books).set({ currentPage }).where(eq(books.id, id)).returning();
      return row ? toBook(row) : null;
    },

    /** Returns false if there was nothing to delete. */
    async remove(id: number): Promise<boolean> {
      const deleted = await db.delete(books).where(eq(books.id, id)).returning({ id: books.id });
      return deleted.length > 0;
    },
  };
}

export type BooksRepository = ReturnType<typeof createBooksRepository>;

/**
 * REAL SQLite (better-sqlite3) with the committed migrations in drizzle/ applied by
 * Drizzle's real expo migrator. Exercises the Books repository and table constraints.
 * It does not exercise native expo-sqlite.
 */
import {
  createBooksRepository,
  type BooksRepository,
} from '@/features/books/data/books.repository';
import { findMigrationJournalProblems } from '@/core/database/migrationSafety';
import { assertForeignKeyIntegrity } from '@/core/database/foreignKeys';

import {
  loadProjectMigrations,
  openMigratedProjectDatabase,
  tableNames,
  type TestDatabase,
} from './helpers/sqlite';

const newBook = { title: 'Dune', author: 'Frank Herbert', totalPages: 412, notes: null };

describe('books migration (committed drizzle/ output)', () => {
  it('has a valid journal and creates the books table and index', async () => {
    expect(findMigrationJournalProblems(loadProjectMigrations())).toEqual([]);

    const database = await openMigratedProjectDatabase();
    const indexes = database.connection.getAllSync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'books'",
    );

    expect(tableNames(database)).toContain('books');
    expect(indexes.map((row) => row.name)).toContain('books_updated_at_idx');
    expect(() => assertForeignKeyIntegrity(database.connection)).not.toThrow();
    database.close();
  });
});

describe('books table constraints', () => {
  let database: TestDatabase;

  beforeEach(async () => {
    database = await openMigratedProjectDatabase();
  });

  afterEach(() => database.close());

  // Raw SQL on purpose: these prove the database rejects bad data even without the app's validation.
  const insert = (title: unknown, totalPages: unknown, currentPage: unknown = 0) =>
    database.sqlite
      .prepare(
        'INSERT INTO books (title, total_pages, current_page, created_at, updated_at) VALUES (?, ?, ?, 0, 0)',
      )
      .run(title, totalPages, currentPage);

  it('accepts a valid book, including one on its last page', () => {
    expect(() => insert('Valid', 100, 0)).not.toThrow();
    expect(() => insert('Finished', 100, 100)).not.toThrow();
  });

  it.each([
    ['an empty title', '', 100, 0, 'books_title_not_blank'],
    ['a whitespace-only title', '   ', 100, 0, 'books_title_not_blank'],
    ['zero total pages', 'T', 0, 0, 'books_total_pages_valid'],
    ['negative total pages', 'T', -5, 0, 'books_total_pages_valid'],
    ['fractional total pages', 'T', 10.5, 0, 'books_total_pages_valid'],
    ['text total pages', 'T', 'many', 0, 'books_total_pages_valid'],
    ['a negative current page', 'T', 10, -1, 'books_current_page_valid'],
    ['a fractional current page', 'T', 10, 2.5, 'books_current_page_valid'],
    ['a current page beyond the total', 'T', 10, 11, 'books_current_page_valid'],
  ])('rejects %s', (_case, title, totalPages, currentPage, constraint) => {
    expect(() => insert(title, totalPages, currentPage)).toThrow(
      `CHECK constraint failed: ${constraint}`,
    );
  });

  it('rejects a missing title', () => {
    expect(() => insert(null, 10)).toThrow(/NOT NULL constraint failed: books.title/);
  });

  it('rejects lowering total pages below the current page', () => {
    insert('T', 300, 250);

    expect(() => database.sqlite.exec('UPDATE books SET total_pages = 200')).toThrow(
      /books_current_page_valid/,
    );
  });
});

describe('BooksRepository (real SQLite)', () => {
  let database: TestDatabase;
  let repository: BooksRepository;

  beforeEach(async () => {
    database = await openMigratedProjectDatabase();
    repository = createBooksRepository(database.db);
  });

  afterEach(() => database.close());

  it('creates a book starting at page 0 with timestamps', async () => {
    const created = await repository.create(newBook);

    expect(created).toMatchObject({ ...newBook, currentPage: 0 });
    expect(created.id).toBeGreaterThan(0);
    expect(created.createdAt).toBeInstanceOf(Date);
    expect(created.updatedAt).toBeInstanceOf(Date);
  });

  it('finds a book by id and returns null for an unknown id', async () => {
    const created = await repository.create({ ...newBook, notes: 'Re-read' });

    expect(await repository.findById(created.id)).toEqual(created);
    expect(await repository.findById(9999)).toBeNull();
  });

  it('updates details and current page together, and refreshes updatedAt', async () => {
    const created = await repository.create(newBook);
    await new Promise((resolve) => setTimeout(resolve, 5));

    const updated = await repository.update(created.id, {
      title: 'Dune Messiah',
      author: null,
      totalPages: 256,
      notes: 'Sequel',
      currentPage: 10,
    });

    expect(updated).toMatchObject({
      title: 'Dune Messiah',
      author: null,
      totalPages: 256,
      notes: 'Sequel',
      currentPage: 10,
    });
    expect(updated!.createdAt).toEqual(created.createdAt);
    expect(updated!.updatedAt.getTime()).toBeGreaterThan(created.updatedAt.getTime());
  });

  it('updates reading progress, including to the last page', async () => {
    const created = await repository.create(newBook);

    expect((await repository.updateProgress(created.id, 100))?.currentPage).toBe(100);
    expect((await repository.updateProgress(created.id, 412))?.currentPage).toBe(412);
  });

  it('does not persist progress beyond the total pages', async () => {
    const created = await repository.create(newBook);

    await expect(repository.updateProgress(created.id, 413)).rejects.toThrow(
      /books_current_page_valid/,
    );
    expect((await repository.findById(created.id))?.currentPage).toBe(0);
  });

  it('does not persist an edit that lowers total pages below the current page', async () => {
    const created = await repository.create(newBook);
    await repository.updateProgress(created.id, 300);

    await expect(
      repository.update(created.id, { ...newBook, totalPages: 200, currentPage: 300 }),
    ).rejects.toThrow(/books_current_page_valid/);
    expect(await repository.findById(created.id)).toMatchObject({
      totalPages: 412,
      currentPage: 300,
    });
  });

  it('returns null when updating a book that does not exist', async () => {
    expect(await repository.updateProgress(9999, 1)).toBeNull();
    expect(await repository.update(9999, { ...newBook, currentPage: 0 })).toBeNull();
  });

  it('deletes a book and reports whether anything was deleted', async () => {
    const created = await repository.create(newBook);

    expect(await repository.remove(created.id)).toBe(true);
    expect(await repository.findById(created.id)).toBeNull();
    expect(await repository.remove(created.id)).toBe(false);
  });

  describe('listSummaries', () => {
    async function seed() {
      const dune = await repository.create(newBook);
      await new Promise((resolve) => setTimeout(resolve, 5));
      const hobbit = await repository.create({
        title: 'The Hobbit',
        author: 'J.R.R. Tolkien',
        totalPages: 310,
        notes: 'long private notes',
      });
      await new Promise((resolve) => setTimeout(resolve, 5));
      const sale = await repository.create({
        title: '100% Discount_Guide',
        author: null,
        totalPages: 50,
        notes: null,
      });
      return { dune, hobbit, sale };
    }

    it('lists summaries most recently changed first, without notes or timestamps', async () => {
      const { dune, hobbit, sale } = await seed();

      const list = await repository.listSummaries();

      expect(list.map((book) => book.id)).toEqual([sale.id, hobbit.id, dune.id]);
      expect(Object.keys(list[0]!).sort()).toEqual(
        ['author', 'currentPage', 'id', 'title', 'totalPages'].sort(),
      );
    });

    it('moves a book to the top when its progress changes', async () => {
      const { dune } = await seed();
      await new Promise((resolve) => setTimeout(resolve, 5));
      await repository.updateProgress(dune.id, 5);

      expect((await repository.listSummaries())[0]?.id).toBe(dune.id);
    });

    it('searches title and author case-insensitively', async () => {
      await seed();

      expect((await repository.listSummaries('hobbit')).map((b) => b.title)).toEqual([
        'The Hobbit',
      ]);
      expect((await repository.listSummaries('  HERBERT ')).map((b) => b.title)).toEqual(['Dune']);
      expect(await repository.listSummaries('nothing like this')).toEqual([]);
    });

    it('treats LIKE wildcards in the search literally', async () => {
      await seed();

      expect((await repository.listSummaries('%')).map((b) => b.title)).toEqual([
        '100% Discount_Guide',
      ]);
      // As a wildcard, "_" would match the "e" in "Dune".
      expect((await repository.listSummaries('Dun_')).map((b) => b.title)).toEqual([]);
      expect((await repository.listSummaries('_')).map((b) => b.title)).toEqual([
        '100% Discount_Guide',
      ]);
    });

    it('treats SQL in the search as plain text', async () => {
      await seed();

      expect(await repository.listSummaries("' OR 1=1 --")).toEqual([]);
      expect(await repository.listSummaries()).toHaveLength(3);
    });
  });
});

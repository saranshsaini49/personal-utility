import type { BooksRepository } from '@/features/books/data/books.repository';
import type { Book, BookSummary } from '@/features/books/domain/models/book';

/**
 * Screen tests replace two boundaries: the repository (no SQLite in jsdom) and the router.
 * Everything between them runs for real: components, validation and progress maths.
 * Repository behaviour against real SQLite is covered by tests/integration/books.test.ts.
 */
export type MockRepository = { [K in keyof BooksRepository]: jest.Mock };

export function createMockRepository(): MockRepository {
  return {
    listSummaries: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue(null),
    create: jest.fn(),
    update: jest.fn(),
    updateProgress: jest.fn(),
    remove: jest.fn().mockResolvedValue(true),
  };
}

export function createMockRouter() {
  return {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    dismissTo: jest.fn(),
  };
}

export function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 1,
    title: 'Dune',
    author: 'Frank Herbert',
    totalPages: 400,
    currentPage: 100,
    notes: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...overrides,
  };
}

export function toSummary({ id, title, author, totalPages, currentPage }: Book): BookSummary {
  return { id, title, author, totalPages, currentPage };
}

export { doubleTap, renderScreen } from '../../../helpers/screen';

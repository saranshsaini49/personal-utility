export interface Book {
  id: number;
  title: string;
  author: string | null;
  totalPages: number;
  currentPage: number;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** The fields the library list needs. Notes and timestamps are left out on purpose. */
export type BookSummary = Pick<Book, 'id' | 'title' | 'author' | 'totalPages' | 'currentPage'>;

/** Values accepted when creating a book. Reading always starts at page 0. */
export interface NewBookInput {
  title: string;
  author: string | null;
  totalPages: number;
  notes: string | null;
}

/** Values accepted when editing a book. Includes the current page so it can be adjusted. */
export interface BookUpdateInput extends NewBookInput {
  currentPage: number;
}

export type ReadingStatus = 'not-started' | 'reading' | 'completed';

type ReadingProgress = Pick<Book, 'currentPage' | 'totalPages'>;

/** Derived, never stored: Not Started at page 0, Completed on the last page, Reading otherwise. */
export function readingStatus({ currentPage, totalPages }: ReadingProgress): ReadingStatus {
  if (currentPage <= 0) {
    return 'not-started';
  }
  return currentPage >= totalPages ? 'completed' : 'reading';
}

export const READING_STATUS_LABELS: Record<ReadingStatus, string> = {
  'not-started': 'Not started',
  reading: 'Reading',
  completed: 'Completed',
};

/** (currentPage / totalPages) * 100, unrounded. */
export function progressPercent({ currentPage, totalPages }: ReadingProgress): number {
  return totalPages > 0 ? (currentPage / totalPages) * 100 : 0;
}

/**
 * Whole-number percentage for display. Rounds down, so a book only shows 100%
 * when it is actually completed.
 */
export function displayPercent(progress: ReadingProgress): number {
  return Math.floor(progressPercent(progress));
}

export function remainingPages({ currentPage, totalPages }: ReadingProgress): number {
  return Math.max(totalPages - currentPage, 0);
}

/** Keeps a page within 0..totalPages. For steppers, which must never produce invalid progress. */
export function clampPage(page: number, totalPages: number): number {
  return Math.min(Math.max(Math.trunc(page), 0), totalPages);
}

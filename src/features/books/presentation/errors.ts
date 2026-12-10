import { reportDevError } from '@/shared/feedback';

/** User-facing messages for failed persistence. Raw SQLite text is never shown to users. */
export const BOOK_ERROR_MESSAGES = {
  load: 'Your books could not be loaded.',
  save: 'The book could not be saved. Your changes were not stored, so please try again.',
  missing: 'This book no longer exists. It may have been deleted.',
  delete: 'The book could not be deleted. Please try again.',
} as const;

/** Development-only diagnostics, tagged with the Books feature. */
export function reportBooksError(context: string, error: unknown): void {
  reportDevError(`books: ${context}`, error);
}

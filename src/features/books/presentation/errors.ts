/** User-facing messages for failed persistence. Raw SQLite text is never shown to users. */
export const BOOK_ERROR_MESSAGES = {
  load: 'Your books could not be loaded.',
  save: 'The book could not be saved. Your changes were not stored, so please try again.',
  missing: 'This book no longer exists. It may have been deleted.',
  delete: 'The book could not be deleted. Please try again.',
} as const;

/**
 * Development-only diagnostics. Queries are parameterized, so SQLite messages carry
 * constraint and column names, never the user's book data.
 */
export function reportBooksError(context: string, error: unknown): void {
  if (__DEV__) {
    console.warn(`[books] ${context}: ${error instanceof Error ? error.message : 'unknown error'}`);
  }
}

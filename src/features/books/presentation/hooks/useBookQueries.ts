import { useCallback } from 'react';

import { useLatestRequest } from '@/shared/hooks/useLatestRequest';

import { useBooksRepository } from '../../data/useBooksRepository';
import type { Book, BookSummary } from '../../domain/models/book';

/** Library list. Re-queries SQLite when the search text changes or the screen regains focus. */
export function useBookList(search: string) {
  const repository = useBooksRepository();
  const request = useCallback(() => repository.listSummaries(search), [repository, search]);
  return useLatestRequest<BookSummary[]>(request, 'books: list books');
}

/** One book by id. `data` is null when the id is invalid or the book no longer exists. */
export function useBook(bookId: number | null) {
  const repository = useBooksRepository();
  const request = useCallback(
    async () => (bookId === null ? null : repository.findById(bookId)),
    [repository, bookId],
  );
  return useLatestRequest<Book | null>(request, 'books: load book');
}

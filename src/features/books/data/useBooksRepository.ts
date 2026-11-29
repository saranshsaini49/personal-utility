import { useMemo } from 'react';

import { useDatabase } from '@/core/database';

import { createBooksRepository, type BooksRepository } from './books.repository';

/** The Books repository bound to the app database. One instance per database. */
export function useBooksRepository(): BooksRepository {
  const database = useDatabase();
  return useMemo(() => createBooksRepository(database), [database]);
}

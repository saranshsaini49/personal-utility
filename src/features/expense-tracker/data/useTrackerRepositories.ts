import { useMemo } from 'react';

import { useDatabase } from '@/core/database';

import { createBudgetsRepository, type BudgetsRepository } from './budgets.repository';
import { createCategoriesRepository, type CategoriesRepository } from './categories.repository';
import {
  createTransactionsRepository,
  type TransactionsRepository,
} from './transactions.repository';

export interface TrackerRepositories {
  categories: CategoriesRepository;
  transactions: TransactionsRepository;
  budgets: BudgetsRepository;
}

/** Expense Tracker repositories bound to the app database. One set per database. */
export function useTrackerRepositories(): TrackerRepositories {
  const database = useDatabase();
  return useMemo(
    () => ({
      categories: createCategoriesRepository(database),
      transactions: createTransactionsRepository(database),
      budgets: createBudgetsRepository(database),
    }),
    [database],
  );
}

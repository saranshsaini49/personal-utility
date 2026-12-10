import { useMemo } from 'react';

import { useDatabase } from '@/core/database';

import { createExpensesRepository, type ExpensesRepository } from './expenses.repository';
import { createGroupsRepository, type GroupsRepository } from './groups.repository';
import { createPeopleRepository, type PeopleRepository } from './people.repository';
import { createSettlementsRepository, type SettlementsRepository } from './settlements.repository';

export interface SharingRepositories {
  people: PeopleRepository;
  groups: GroupsRepository;
  expenses: ExpensesRepository;
  settlements: SettlementsRepository;
}

/** Expense Sharing repositories bound to the app database. One set per database. */
export function useSharingRepositories(): SharingRepositories {
  const database = useDatabase();
  return useMemo(
    () => ({
      people: createPeopleRepository(database),
      groups: createGroupsRepository(database),
      expenses: createExpensesRepository(database),
      settlements: createSettlementsRepository(database),
    }),
    [database],
  );
}

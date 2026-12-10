import { useMemo } from 'react';

import { useDatabase } from '@/core/database';

import { createHabitsRepository, type HabitsRepository } from './habits.repository';

export function useHabitsRepository(): HabitsRepository {
  const database = useDatabase();
  return useMemo(() => createHabitsRepository(database), [database]);
}

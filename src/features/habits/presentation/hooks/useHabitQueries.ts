import { useCallback } from 'react';

import { useLatestRequest } from '@/shared/hooks/useLatestRequest';

import { useHabitsRepository } from '../../data/useHabitsRepository';

export function useHabits(archived: boolean) {
  const repository = useHabitsRepository();
  const request = useCallback(() => repository.list(archived), [repository, archived]);
  return useLatestRequest(request, 'habits: list');
}

export function useHabit(id: number | null) {
  const repository = useHabitsRepository();
  const request = useCallback(
    async () => (id === null ? null : repository.findDetails(id)),
    [repository, id],
  );
  return useLatestRequest(request, 'habits: load');
}

import { useCallback } from 'react';

import { useLatestRequest } from '@/shared/hooks/useLatestRequest';

import { useSharingRepositories } from '../../data/useSharingRepositories';

/** The self participant, or null before first-use setup. */
export function useSelf() {
  const { people } = useSharingRepositories();
  const request = useCallback(() => people.getSelf(), [people]);
  return useLatestRequest(request, 'sharing: load self');
}

export function usePeople(archived: boolean, search = '') {
  const { people } = useSharingRepositories();
  const request = useCallback(() => people.list({ archived, search }), [people, archived, search]);
  return useLatestRequest(request, 'sharing: list people');
}

export function usePerson(id: number | null) {
  const { people } = useSharingRepositories();
  const request = useCallback(async () => (id === null ? null : people.findById(id)), [people, id]);
  return useLatestRequest(request, 'sharing: load person');
}

export function useGroups(archived: boolean, limit?: number) {
  const { groups } = useSharingRepositories();
  const request = useCallback(() => groups.list({ archived, limit }), [groups, archived, limit]);
  return useLatestRequest(request, 'sharing: list groups');
}

export function useGroup(id: number | null) {
  const { groups } = useSharingRepositories();
  const request = useCallback(
    async () => (id === null ? null : groups.findDetails(id)),
    [groups, id],
  );
  return useLatestRequest(request, 'sharing: load group');
}

export function useGroupExpenses(groupId: number | null) {
  const { expenses } = useSharingRepositories();
  const request = useCallback(
    async () => (groupId === null ? [] : expenses.listForGroup(groupId)),
    [expenses, groupId],
  );
  return useLatestRequest(request, 'sharing: list expenses');
}

export function useExpense(id: number | null) {
  const { expenses } = useSharingRepositories();
  const request = useCallback(
    async () => (id === null ? null : expenses.findDetails(id)),
    [expenses, id],
  );
  return useLatestRequest(request, 'sharing: load expense');
}

export function useGroupBalances(groupId: number | null) {
  const { expenses } = useSharingRepositories();
  const request = useCallback(
    async () => (groupId === null ? null : expenses.balancesForGroup(groupId)),
    [expenses, groupId],
  );
  return useLatestRequest(request, 'sharing: load balances');
}

export function useGroupSettlements(groupId: number | null) {
  const { settlements } = useSharingRepositories();
  const request = useCallback(
    async () => (groupId === null ? [] : settlements.listForGroup(groupId)),
    [settlements, groupId],
  );
  return useLatestRequest(request, 'sharing: list settlements');
}

export function useSettlement(id: number | null) {
  const { settlements } = useSharingRepositories();
  const request = useCallback(
    async () => (id === null ? null : settlements.findDetails(id)),
    [settlements, id],
  );
  return useLatestRequest(request, 'sharing: load settlement');
}

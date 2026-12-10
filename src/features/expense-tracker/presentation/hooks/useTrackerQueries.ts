import { useCallback } from 'react';

import { useLatestRequest } from '@/shared/hooks/useLatestRequest';

import { useTrackerRepositories } from '../../data/useTrackerRepositories';
import { budgetOverview } from '../../domain/budgets';
import type { TransactionFilters } from '../../domain/models/transaction';
import { monthRange, type YearMonth } from '../../domain/months';
import { summarizeMonth } from '../../domain/summary';

/** How many of the month's latest transactions the dashboard shows. */
export const RECENT_COUNT = 5;

/** Everything the dashboard shows for one month, read in one request. */
export function useMonthOverview(month: YearMonth) {
  const { transactions, budgets } = useTrackerRepositories();
  const request = useCallback(async () => {
    const { start, end } = monthRange(month);
    const [totals, recent, monthBudgets] = await Promise.all([
      transactions.monthTotals(month),
      transactions.list({ from: start, to: end }, RECENT_COUNT),
      budgets.forMonth(month),
    ]);
    return { summary: summarizeMonth(totals), recent, budgets: budgetOverview(monthBudgets) };
  }, [transactions, budgets, month]);
  return useLatestRequest(request, 'tracker: overview');
}

/**
 * Filtered history, newest first. `limit` grows as the user scrolls; each read returns the
 * first `limit` rows, so edits made elsewhere show up when the screen regains focus.
 */
export function useTransactionHistory(filters: TransactionFilters, limit: number) {
  const { transactions } = useTrackerRepositories();
  const { search, type, categoryId, from, to } = filters;
  const request = useCallback(
    () => transactions.list({ search, type, categoryId, from, to }, limit),
    [transactions, search, type, categoryId, from, to, limit],
  );
  return useLatestRequest(request, 'tracker: history');
}

export function useTransaction(id: number | null) {
  const { transactions } = useTrackerRepositories();
  const request = useCallback(
    async () => (id === null ? null : transactions.findById(id)),
    [transactions, id],
  );
  return useLatestRequest(request, 'tracker: transaction');
}

/** A transaction with the categories its form can offer. */
export function useTransactionForEdit(id: number | null) {
  const { transactions, categories } = useTrackerRepositories();
  const request = useCallback(async () => {
    if (id === null) return null;
    const [transaction, all] = await Promise.all([transactions.findById(id), categories.list()]);
    return transaction ? { transaction, categories: all } : null;
  }, [transactions, categories, id]);
  return useLatestRequest(request, 'tracker: edit transaction');
}

export function useCategories() {
  const { categories } = useTrackerRepositories();
  const request = useCallback(() => categories.list(), [categories]);
  return useLatestRequest(request, 'tracker: categories');
}

export function useCategory(id: number | null) {
  const { categories } = useTrackerRepositories();
  const request = useCallback(
    async () => (id === null ? null : categories.findById(id)),
    [categories, id],
  );
  return useLatestRequest(request, 'tracker: category');
}

export function useMonthBudgets(month: YearMonth) {
  const { budgets } = useTrackerRepositories();
  const request = useCallback(
    async () => budgetOverview(await budgets.forMonth(month)),
    [budgets, month],
  );
  return useLatestRequest(request, 'tracker: budgets');
}

/** The month's budgets and all categories, for choosing what to budget next. */
export function useBudgetChoices(month: YearMonth) {
  const { budgets, categories } = useTrackerRepositories();
  const request = useCallback(async () => {
    const [monthBudgets, all] = await Promise.all([budgets.forMonth(month), categories.list()]);
    return { budgeted: new Set(monthBudgets.budgets.map((b) => b.category.id)), categories: all };
  }, [budgets, categories, month]);
  return useLatestRequest(request, 'tracker: budget choices');
}

export function useBudget(id: number | null) {
  const { budgets } = useTrackerRepositories();
  const request = useCallback(
    async () => (id === null ? null : budgets.findById(id)),
    [budgets, id],
  );
  return useLatestRequest(request, 'tracker: budget');
}

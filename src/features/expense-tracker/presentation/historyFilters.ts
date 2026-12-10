import type { IsoDate } from '@/shared/dates';

import type { TransactionType } from '../domain/models/category';
import type { TransactionFilters } from '../domain/models/transaction';
import { monthRange, type YearMonth } from '../domain/months';

export type HistoryPeriod =
  | { kind: 'all' }
  | { kind: 'month'; month: YearMonth }
  | { kind: 'range'; from: IsoDate | null; to: IsoDate | null };

/** What the history screen's controls hold. */
export interface HistoryFilterState {
  search: string;
  type: TransactionType | 'all';
  categoryId: number | null;
  period: HistoryPeriod;
}

export const NO_FILTERS: HistoryFilterState = {
  search: '',
  type: 'all',
  categoryId: null,
  period: { kind: 'all' },
};

/** The repository query for the controls. A category filter needs a type to be chosen. */
export function toTransactionFilters(state: HistoryFilterState): TransactionFilters {
  const filters: TransactionFilters = {};
  const search = state.search.trim();
  if (search) filters.search = search;
  if (state.type !== 'all') {
    filters.type = state.type;
    if (state.categoryId !== null) filters.categoryId = state.categoryId;
  }
  if (state.period.kind === 'month') {
    const { start, end } = monthRange(state.period.month);
    filters.from = start;
    filters.to = end;
  } else if (state.period.kind === 'range') {
    if (state.period.from) filters.from = state.period.from;
    if (state.period.to) filters.to = state.period.to;
  }
  return filters;
}

/** How many filters (besides search) are narrowing the list. */
export function activeFilterCount(state: HistoryFilterState): number {
  const filters = toTransactionFilters(state);
  return (
    (filters.type ? 1 : 0) +
    (filters.categoryId !== undefined ? 1 : 0) +
    (filters.from || filters.to ? 1 : 0)
  );
}

export function hasAnyFilter(state: HistoryFilterState): boolean {
  return activeFilterCount(state) > 0 || state.search.trim() !== '';
}

import type { TransactionType } from '../domain/models/category';
import type { YearMonth } from '../domain/months';

interface HistoryParams {
  month?: YearMonth;
  type?: TransactionType;
  categoryId?: number;
}

function query(params: Record<string, string | number | undefined>): string {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string | number] => entry[1] !== undefined,
  );
  return entries.length === 0
    ? ''
    : `?${entries.map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`).join('&')}`;
}

/** Every Expense Tracker URL. Must match the route files under app/tracker/. */
export const trackerRoutes = {
  home: '/tracker',
  /** Transaction history, optionally pre-filtered (e.g. from a dashboard month or a budget). */
  history: (params: HistoryParams = {}) =>
    `/tracker/transactions${query({ month: params.month, type: params.type, category: params.categoryId })}`,
  newTransaction: (type: TransactionType) => `/tracker/transactions/new${query({ type })}`,
  transaction: (id: number) => `/tracker/transactions/${id}` as const,
  editTransaction: (id: number) => `/tracker/transactions/${id}/edit` as const,
  categories: '/tracker/categories',
  newCategory: (type: TransactionType) => `/tracker/categories/new${query({ type })}`,
  category: (id: number) => `/tracker/categories/${id}` as const,
  budgets: (month: YearMonth) => `/tracker/budgets${query({ month })}`,
  newBudget: (month: YearMonth) => `/tracker/budgets/new${query({ month })}`,
  budget: (id: number) => `/tracker/budgets/${id}` as const,
} as const;

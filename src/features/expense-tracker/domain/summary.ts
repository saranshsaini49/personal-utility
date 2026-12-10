import type { Paise } from '@/shared/money';

import { compareCategories, type Category, type TransactionType } from './models/category';

/**
 * Monthly summaries, always derived from persisted transactions. The repository returns one
 * SQL SUM per (type, category) for the month; everything else is integer arithmetic here.
 */

/** Total of one category's transactions of one type in one month. */
export interface CategoryTotal {
  type: TransactionType;
  category: Pick<Category, 'id' | 'name' | 'isArchived'>;
  totalPaise: Paise;
  count: number;
}

export interface CategoryShare extends CategoryTotal {
  /** Share of the type's monthly total in basis points (100% = 10000), rounded down. */
  shareBp: number;
}

export interface MonthSummary {
  incomePaise: Paise;
  expensePaise: Paise;
  /** Income minus expenses. Negative when more was spent than earned. */
  netPaise: Paise;
  transactionCount: number;
  /** Largest first. */
  expenseByCategory: CategoryShare[];
  incomeByCategory: CategoryShare[];
}

/**
 * Validates an amount read from SQLite (a stored value or a SUM). SQLite integers are 64-bit,
 * but JavaScript numbers are exact only up to 2^53, so anything larger is refused rather than
 * silently rounded. Each amount is at most ₹1 crore, so a real month never gets near the limit.
 */
export function toSafePaise(value: unknown): Paise {
  const number = typeof value === 'bigint' ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isSafeInteger(number)) {
    throw new RangeError('Amount is not a safe integer number of paise');
  }
  return number;
}

/** floor(part × 10000 / whole) without floating point, safe for any paise values. */
export function basisPoints(part: Paise, whole: Paise): number {
  if (whole <= 0) {
    return 0;
  }
  return Number((BigInt(part) * 10_000n) / BigInt(whole));
}

function byTotal(a: CategoryTotal, b: CategoryTotal): number {
  return b.totalPaise - a.totalPaise || compareCategories(a.category, b.category);
}

function shares(totals: readonly CategoryTotal[], total: Paise): CategoryShare[] {
  return [...totals]
    .sort(byTotal)
    .map((entry) => ({ ...entry, shareBp: basisPoints(entry.totalPaise, total) }));
}

export function summarizeMonth(totals: readonly CategoryTotal[]): MonthSummary {
  const expenses = totals.filter((entry) => entry.type === 'expense');
  const income = totals.filter((entry) => entry.type === 'income');
  const sum = (entries: readonly CategoryTotal[]) =>
    entries.reduce((total, entry) => total + entry.totalPaise, 0);
  const expensePaise = sum(expenses);
  const incomePaise = sum(income);
  return {
    incomePaise,
    expensePaise,
    netPaise: incomePaise - expensePaise,
    transactionCount: totals.reduce((count, entry) => count + entry.count, 0),
    expenseByCategory: shares(expenses, expensePaise),
    incomeByCategory: shares(income, incomePaise),
  };
}

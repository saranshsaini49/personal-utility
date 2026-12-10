import type { Paise } from '@/shared/money';

import type { BudgetWithSpending, MonthBudgets } from './models/budget';
import { compareCategories } from './models/category';
import { basisPoints } from './summary';

/** Spending at or above 80% of a budget is "near limit". */
export const NEAR_LIMIT_BP = 8_000;
export const FULL_BP = 10_000;

/**
 * - within: under 80% used.
 * - near: 80% up to and including 100% (spent exactly the budget is not over).
 * - over: spent more than the budget.
 */
export type BudgetStatus = 'within' | 'near' | 'over';

export interface BudgetProgress {
  budgetPaise: Paise;
  spentPaise: Paise;
  /** What is left, never negative. */
  remainingPaise: Paise;
  /** How far spending went past the budget, 0 when within. */
  overPaise: Paise;
  /** Spent ÷ budget in basis points, rounded down and NOT capped: 150% = 15000. */
  usedBp: number;
  status: BudgetStatus;
}

export function budgetStatus(budgetPaise: Paise, spentPaise: Paise): BudgetStatus {
  if (spentPaise > budgetPaise) {
    return 'over';
  }
  // Compare with integers: spent / budget >= 0.8  <=>  spent × 10000 >= budget × 8000.
  return BigInt(spentPaise) * BigInt(FULL_BP) >= BigInt(budgetPaise) * BigInt(NEAR_LIMIT_BP)
    ? 'near'
    : 'within';
}

export function budgetProgress(budgetPaise: Paise, spentPaise: Paise): BudgetProgress {
  return {
    budgetPaise,
    spentPaise,
    remainingPaise: Math.max(budgetPaise - spentPaise, 0),
    overPaise: Math.max(spentPaise - budgetPaise, 0),
    usedBp: basisPoints(spentPaise, budgetPaise),
    status: budgetStatus(budgetPaise, spentPaise),
  };
}

export interface BudgetLine extends BudgetWithSpending {
  progress: BudgetProgress;
}

export interface BudgetOverview {
  lines: BudgetLine[];
  /** Sum of every budget for the month. */
  budgetedPaise: Paise;
  /** Expenses in budgeted categories only. */
  budgetedSpentPaise: Paise;
  /** Budgeted minus budgeted spending, as one progress figure for the whole month. */
  total: BudgetProgress;
  /** Expenses in categories without a budget. Not part of `budgetedSpentPaise`. */
  unbudgetedSpentPaise: Paise;
  overCount: number;
  nearCount: number;
}

/** Over budget first, then near limit, then the rest; alphabetical within each group. */
const STATUS_ORDER: Record<BudgetStatus, number> = { over: 0, near: 1, within: 2 };

export function budgetOverview({ budgets, totalExpensePaise }: MonthBudgets): BudgetOverview {
  const lines = budgets
    .map((budget) => ({
      ...budget,
      progress: budgetProgress(budget.amountPaise, budget.spentPaise),
    }))
    .sort(
      (a, b) =>
        STATUS_ORDER[a.progress.status] - STATUS_ORDER[b.progress.status] ||
        compareCategories(a.category, b.category),
    );
  const budgetedPaise = lines.reduce((total, line) => total + line.amountPaise, 0);
  const budgetedSpentPaise = lines.reduce((total, line) => total + line.spentPaise, 0);
  return {
    lines,
    budgetedPaise,
    budgetedSpentPaise,
    total: budgetProgress(budgetedPaise, budgetedSpentPaise),
    unbudgetedSpentPaise: Math.max(totalExpensePaise - budgetedSpentPaise, 0),
    overCount: lines.filter((line) => line.progress.status === 'over').length,
    nearCount: lines.filter((line) => line.progress.status === 'near').length,
  };
}

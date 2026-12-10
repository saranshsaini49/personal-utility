import type { ColorPalette } from '@/core/theme';
import type { BadgeTone } from '@/shared/components/Badge';
import type { IconName } from '@/shared/components/Icon';
import { formatRupees, type Paise } from '@/shared/money';

import type { BudgetOverview, BudgetProgress, BudgetStatus } from '../domain/budgets';
import type { CategoryWithUsage, TransactionType } from '../domain/models/category';

export const TYPE_LABEL: Record<TransactionType, string> = { expense: 'Expense', income: 'Income' };

export const TYPE_SEGMENTS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
] as const satisfies readonly { value: TransactionType; label: string }[];

/** Distinct icon and color per type, so income and expenses differ by more than color. */
export const TYPE_STYLE: Record<
  TransactionType,
  { icon: IconName; tile: keyof ColorPalette; content: keyof ColorPalette }
> = {
  income: { icon: 'arrow-bottom-left', tile: 'successSoft', content: 'success' },
  expense: { icon: 'arrow-top-right', tile: 'surfaceMuted', content: 'textSecondary' },
};

/** "+₹500.00" for income, "−₹500.00" for an expense. */
export function signedAmount(type: TransactionType, paise: Paise): string {
  return `${type === 'income' ? '+' : '−'}${formatRupees(paise)}`;
}

/** Spoken form: "income of ₹500.00". */
export function spokenAmount(type: TransactionType, paise: Paise): string {
  return `${type === 'income' ? 'income' : 'expense'} of ${formatRupees(paise)}`;
}

/** "₹1,200.00", "−₹300.00" for a negative balance. */
export function balanceAmount(paise: Paise): string {
  return paise < 0 ? `−${formatRupees(-paise)}` : formatRupees(paise);
}

/** Whole percent, rounded down, never capped: 15234 basis points -> "152%". */
export function percentLabel(basisPoints: number): string {
  return `${Math.floor(basisPoints / 100)}%`;
}

export const BUDGET_STATUS: Record<
  BudgetStatus,
  { label: string; badge: BadgeTone; bar: keyof ColorPalette; icon: IconName }
> = {
  within: {
    label: 'Within budget',
    badge: 'success',
    bar: 'success',
    icon: 'check-circle-outline',
  },
  near: { label: 'Near limit', badge: 'warning', bar: 'warning', icon: 'alert-outline' },
  over: { label: 'Over budget', badge: 'danger', bar: 'danger', icon: 'alert-circle-outline' },
};

/** "₹250.00 left" or "₹120.00 over budget". */
export function remainingLabel(progress: BudgetProgress): string {
  return progress.overPaise > 0
    ? `${formatRupees(progress.overPaise)} over budget`
    : `${formatRupees(progress.remainingPaise)} left`;
}

export function countLabel(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "12 transactions · 2 budgets", or "Not used yet". */
export function usageLabel(category: CategoryWithUsage): string {
  const parts = [
    category.transactionCount > 0
      ? countLabel(category.transactionCount, 'transaction', 'transactions')
      : null,
    category.budgetCount > 0 ? countLabel(category.budgetCount, 'budget', 'budgets') : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' · ') : 'Not used yet';
}

/** Explains what the totals cover, so unbudgeted spending is never mistaken as included. */
export function coverageNote(overview: BudgetOverview): string {
  return overview.unbudgetedSpentPaise > 0
    ? `${formatRupees(overview.unbudgetedSpentPaise)} spent in categories without a budget is not included above.`
    : 'Totals include only categories with a budget this month.';
}

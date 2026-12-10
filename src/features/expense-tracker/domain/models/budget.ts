import type { Paise } from '@/shared/money';

import type { YearMonth } from '../months';

import type { Category } from './category';

export interface BudgetInput {
  categoryId: number;
  month: YearMonth;
  amountPaise: Paise;
}

/** A budget with what was spent in its category during its month. Spending is derived. */
export interface BudgetWithSpending {
  id: number;
  month: YearMonth;
  amountPaise: Paise;
  spentPaise: Paise;
  category: Pick<Category, 'id' | 'name' | 'isArchived'>;
}

/** Everything the budget screens show for one month. */
export interface MonthBudgets {
  month: YearMonth;
  budgets: BudgetWithSpending[];
  /** All expenses dated in the month, budgeted or not. */
  totalExpensePaise: Paise;
}

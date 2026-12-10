import type { BudgetInput } from '../models/budget';
import type { YearMonth } from '../months';

import { parseAmount } from './amount';

export interface BudgetFormValues {
  categoryId: number | null;
  amount: string;
}

export type BudgetFormErrors = Partial<Record<'categoryId' | 'amount', string>>;

export function validateBudget(
  values: BudgetFormValues,
  month: YearMonth,
): { ok: true; value: BudgetInput } | { ok: false; errors: BudgetFormErrors } {
  const errors: BudgetFormErrors = {};
  const amount = parseAmount(values.amount);
  if (values.categoryId === null) {
    errors.categoryId = 'Choose an expense category.';
  }
  if (!amount.ok) {
    errors.amount = amount.error;
  }
  if (!amount.ok || values.categoryId === null) {
    return { ok: false, errors };
  }
  return { ok: true, value: { categoryId: values.categoryId, month, amountPaise: amount.value } };
}

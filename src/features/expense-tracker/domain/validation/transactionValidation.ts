import { isIsoDate, type IsoDate } from '@/shared/dates';
import { paiseToInput } from '@/shared/money';

import type { TransactionType } from '../models/category';
import type { TransactionDetails, TransactionInput } from '../models/transaction';

import { parseAmount } from './amount';

export const TRANSACTION_LIMITS = { titleMaxLength: 80, notesMaxLength: 500 } as const;

export interface TransactionFormValues {
  type: TransactionType;
  amount: string;
  title: string;
  categoryId: number | null;
  date: IsoDate;
  notes: string;
}

/** Field order matches the form, so the first key with an error is the field to focus. */
export const TRANSACTION_FIELDS = ['amount', 'title', 'categoryId', 'date', 'notes'] as const;
export type TransactionField = (typeof TRANSACTION_FIELDS)[number];
export type TransactionFormErrors = Partial<Record<TransactionField, string>>;

export type TransactionValidation =
  { ok: true; value: TransactionInput } | { ok: false; errors: TransactionFormErrors };

export function emptyTransactionForm(type: TransactionType, today: IsoDate): TransactionFormValues {
  return { type, amount: '', title: '', categoryId: null, date: today, notes: '' };
}

export function toTransactionFormValues(transaction: TransactionDetails): TransactionFormValues {
  return {
    type: transaction.type,
    amount: paiseToInput(transaction.amountPaise),
    title: transaction.title,
    categoryId: transaction.category.id,
    date: transaction.date,
    notes: transaction.notes ?? '',
  };
}

/**
 * Form text to a transaction. The category's type and archived state are checked by the
 * repository, which knows the stored category.
 */
export function validateTransaction(values: TransactionFormValues): TransactionValidation {
  const errors: TransactionFormErrors = {};
  const amount = parseAmount(values.amount);
  const title = values.title.trim().replace(/\s+/g, ' ');
  const notes = values.notes.trim();

  if (!amount.ok) {
    errors.amount = amount.error;
  }
  if (title.length === 0) {
    errors.title =
      values.type === 'expense'
        ? 'Describe the expense, e.g. Lunch with team.'
        : 'Describe the income, e.g. November salary.';
  } else if (title.length > TRANSACTION_LIMITS.titleMaxLength) {
    errors.title = `Keep it under ${TRANSACTION_LIMITS.titleMaxLength} characters.`;
  }
  if (values.categoryId === null) {
    errors.categoryId = 'Choose a category.';
  }
  if (!isIsoDate(values.date)) {
    errors.date = 'Choose a date.';
  }
  if (notes.length > TRANSACTION_LIMITS.notesMaxLength) {
    errors.notes = `Keep notes under ${TRANSACTION_LIMITS.notesMaxLength} characters.`;
  }

  if (!amount.ok || values.categoryId === null || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      type: values.type,
      amountPaise: amount.value,
      title,
      categoryId: values.categoryId,
      date: values.date,
      notes: notes || null,
    },
  };
}

/** The first field with an error, in form order. */
export function firstInvalidField<F extends string>(
  fields: readonly F[],
  errors: Partial<Record<F, string>>,
): F | null {
  return fields.find((field) => errors[field] !== undefined) ?? null;
}

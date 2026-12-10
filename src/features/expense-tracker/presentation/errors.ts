import { reportDevError } from '@/shared/feedback';

import { isTrackerError, type TrackerErrorCode } from '../domain/errors';

export const TRACKER_MESSAGES = {
  loadOverview: 'This month could not be loaded.',
  loadTransactions: 'Your transactions could not be loaded.',
  loadTransaction: 'This transaction could not be loaded.',
  missingTransaction: 'This transaction no longer exists.',
  loadCategories: 'Your categories could not be loaded.',
  loadCategory: 'This category could not be loaded.',
  missingCategory: 'This category no longer exists.',
  loadBudgets: 'Budgets for this month could not be loaded.',
  loadBudget: 'This budget could not be loaded.',
  missingBudget: 'This budget no longer exists.',
  save: 'Could not save. Nothing was changed, so please try again.',
  delete: 'Could not delete. Nothing was changed, so please try again.',
} as const;

const CODE_MESSAGES: Record<TrackerErrorCode, string> = {
  'not-found': 'This item no longer exists.',
  'category-missing': 'That category no longer exists. Choose another one.',
  'category-archived': 'That category is archived. Choose an active one, or restore it first.',
  'category-type-mismatch': 'Choose a category of the same type as the transaction.',
  'category-in-use':
    'This category is used by transactions or budgets, so it cannot be deleted or change type. Archive it instead.',
  'duplicate-name':
    'A category with this name already exists for this type. If it is archived, restore it instead.',
  'duplicate-budget': 'This category already has a budget for this month. Edit that one instead.',
  'not-expense-category': 'Budgets can only be set for expense categories.',
};

/** Codes that are about the chosen category, shown next to the category field. */
export const CATEGORY_CODES: readonly TrackerErrorCode[] = [
  'category-missing',
  'category-archived',
  'category-type-mismatch',
  'not-expense-category',
  'duplicate-budget',
];

export function trackerErrorMessage(code: TrackerErrorCode): string {
  return CODE_MESSAGES[code];
}

/** A user-facing message for a failed write. Raw SQLite text is never shown. */
export function describeTrackerError(context: string, error: unknown, fallback: string): string {
  if (isTrackerError(error)) {
    return CODE_MESSAGES[error.code];
  }
  reportDevError(`tracker: ${context}`, error);
  return fallback;
}

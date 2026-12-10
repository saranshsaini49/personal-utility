export type TrackerErrorCode =
  /** The transaction, category or budget being changed no longer exists. */
  | 'not-found'
  /** The chosen category no longer exists. */
  | 'category-missing'
  /** Archived categories cannot be picked for new transactions or budgets. */
  | 'category-archived'
  /** An expense needs an expense category, an income an income category. */
  | 'category-type-mismatch'
  /** The category is used by transactions or budgets, so it cannot be deleted or change type. */
  | 'category-in-use'
  | 'duplicate-name'
  /** The category already has a budget for that month. */
  | 'duplicate-budget'
  /** Only expense categories can have budgets. */
  | 'not-expense-category';

export class TrackerError extends Error {
  readonly code: TrackerErrorCode;

  constructor(code: TrackerErrorCode) {
    super(code);
    this.name = 'TrackerError';
    this.code = code;
  }
}

export function isTrackerError(error: unknown, code?: TrackerErrorCode): error is TrackerError {
  return error instanceof TrackerError && (code === undefined || error.code === code);
}

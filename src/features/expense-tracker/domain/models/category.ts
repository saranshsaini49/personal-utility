export type TransactionType = 'income' | 'expense';

export function isTransactionType(value: unknown): value is TransactionType {
  return value === 'income' || value === 'expense';
}

/** Parses a `?type=` route param. Returns null for anything but "income" or "expense". */
export function parseTypeParam(param: string | string[] | undefined): TransactionType | null {
  const raw = Array.isArray(param) ? param[0] : param;
  return isTransactionType(raw) ? raw : null;
}

export interface Category {
  id: number;
  name: string;
  type: TransactionType;
  isArchived: boolean;
}

/** A category with how many transactions and budgets use it. Used ones cannot be deleted. */
export interface CategoryWithUsage extends Category {
  transactionCount: number;
  budgetCount: number;
}

export interface CategoryInput {
  name: string;
  type: TransactionType;
}

/**
 * Categories that can be picked for a transaction of `type`: active ones, plus the one a
 * transaction being edited already uses, even if it has since been archived.
 */
export function selectableCategories<C extends Category>(
  categories: readonly C[],
  type: TransactionType,
  currentId: number | null = null,
): C[] {
  return categories
    .filter(
      (category) => category.type === type && (!category.isArchived || category.id === currentId),
    )
    .sort(compareCategories);
}

export function isCategoryUsed(category: CategoryWithUsage): boolean {
  return category.transactionCount > 0 || category.budgetCount > 0;
}

/** Alphabetical, case-insensitive, with id as a stable tie-break. */
export function compareCategories(
  a: Pick<Category, 'id' | 'name'>,
  b: Pick<Category, 'id' | 'name'>,
): number {
  return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.id - b.id;
}

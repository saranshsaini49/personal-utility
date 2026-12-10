import { normalizeName } from '@/shared/names';

import type { CategoryInput, TransactionType } from '../models/category';

export const CATEGORY_LIMITS = { nameMaxLength: 40 } as const;

export interface CategoryFormValues {
  name: string;
  type: TransactionType;
}

export type CategoryFormErrors = Partial<Record<'name', string>>;

export function validateCategory(
  values: CategoryFormValues,
): { ok: true; value: CategoryInput } | { ok: false; errors: CategoryFormErrors } {
  const name = normalizeName(values.name);
  if (name.length === 0) {
    return { ok: false, errors: { name: 'Name the category, e.g. Pets.' } };
  }
  if (name.length > CATEGORY_LIMITS.nameMaxLength) {
    return {
      ok: false,
      errors: { name: `Keep the name under ${CATEGORY_LIMITS.nameMaxLength} characters.` },
    };
  }
  return { ok: true, value: { name, type: values.type } };
}

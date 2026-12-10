import { asc, eq, sql } from 'drizzle-orm';

import type { AppDatabase } from '@/core/database';
import { nameKey } from '@/shared/names';

import { TrackerError } from '../domain/errors';
import {
  isCategoryUsed,
  type CategoryInput,
  type CategoryWithUsage,
} from '../domain/models/category';

import { withDbRules } from './dbErrors';
import { trackerCategories } from './tracker.schema';

/**
 * Usage counts as correlated subqueries. Written with explicit aliases because Drizzle omits
 * table names from column references in a query without joins, which would make
 * `category_id = id` compare the inner table with itself.
 */
const usageColumns = {
  id: trackerCategories.id,
  name: trackerCategories.name,
  type: trackerCategories.type,
  isArchived: trackerCategories.isArchived,
  transactionCount: sql<number>`(SELECT COUNT(*) FROM "tracker_transactions" AS "usage_t" WHERE "usage_t"."category_id" = "tracker_categories"."id")`,
  budgetCount: sql<number>`(SELECT COUNT(*) FROM "tracker_budgets" AS "usage_b" WHERE "usage_b"."category_id" = "tracker_categories"."id")`,
};

type UsageRow = {
  id: number;
  name: string;
  type: CategoryWithUsage['type'];
  isArchived: boolean;
  transactionCount: number;
  budgetCount: number;
};

function toCategory(row: UsageRow): CategoryWithUsage {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    isArchived: row.isArchived,
    transactionCount: Number(row.transactionCount),
    budgetCount: Number(row.budgetCount),
  };
}

/**
 * Income and expense categories. Categories in use are archived rather than deleted, so
 * historical transactions and budgets always keep their category.
 */
export function createCategoriesRepository(db: AppDatabase) {
  type Reader = Pick<AppDatabase, 'select'>;

  function find(reader: Reader, id: number): CategoryWithUsage | null {
    const row = reader
      .select(usageColumns)
      .from(trackerCategories)
      .where(eq(trackerCategories.id, id))
      .get();
    return row ? toCategory(row) : null;
  }

  return {
    /** Every category of both types, active and archived, alphabetical. The table is small. */
    async list(): Promise<CategoryWithUsage[]> {
      return db
        .select(usageColumns)
        .from(trackerCategories)
        .orderBy(asc(trackerCategories.nameKey), asc(trackerCategories.id))
        .all()
        .map(toCategory);
    },

    async findById(id: number): Promise<CategoryWithUsage | null> {
      return find(db, id);
    },

    /** Names are unique per type, ignoring case and extra spaces (`duplicate-name`). */
    async create(input: CategoryInput): Promise<CategoryWithUsage> {
      const row = withDbRules(() =>
        db
          .insert(trackerCategories)
          .values({ name: input.name, nameKey: nameKey(input.name), type: input.type })
          .returning({ id: trackerCategories.id })
          .get(),
      );
      return find(db, row.id)!;
    },

    /** Renames, or changes the type of a category that nothing uses yet (`category-in-use`). */
    async update(id: number, input: CategoryInput): Promise<CategoryWithUsage> {
      return withDbRules(
        () =>
          db.transaction((tx) => {
            const existing = find(tx, id);
            if (!existing) throw new TrackerError('not-found');
            if (existing.type !== input.type && isCategoryUsed(existing)) {
              throw new TrackerError('category-in-use');
            }
            tx.update(trackerCategories)
              .set({ name: input.name, nameKey: nameKey(input.name), type: input.type })
              .where(eq(trackerCategories.id, id))
              .run();
            return find(tx, id)!;
          }),
        'category-in-use',
      );
    },

    /** Archived categories keep their history but cannot be picked for anything new. */
    async setArchived(id: number, archived: boolean): Promise<void> {
      const rows = db
        .update(trackerCategories)
        .set({ isArchived: archived })
        .where(eq(trackerCategories.id, id))
        .returning({ id: trackerCategories.id })
        .all();
      if (rows.length === 0) throw new TrackerError('not-found');
    },

    /** Only for categories no transaction or budget uses. Others must be archived. */
    async remove(id: number): Promise<void> {
      withDbRules(
        () =>
          db.transaction((tx) => {
            const existing = find(tx, id);
            if (!existing) throw new TrackerError('not-found');
            if (isCategoryUsed(existing)) throw new TrackerError('category-in-use');
            tx.delete(trackerCategories).where(eq(trackerCategories.id, id)).run();
          }),
        'category-in-use',
      );
    },
  };
}

export type CategoriesRepository = ReturnType<typeof createCategoriesRepository>;

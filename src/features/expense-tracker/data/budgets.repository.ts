import { and, asc, between, eq, sql } from 'drizzle-orm';

import type { AppDatabase } from '@/core/database';
import type { Paise } from '@/shared/money';

import { TrackerError } from '../domain/errors';
import type { BudgetInput, BudgetWithSpending, MonthBudgets } from '../domain/models/budget';
import { monthRange, type YearMonth } from '../domain/months';
import { toSafePaise } from '../domain/summary';

import { withDbRules } from './dbErrors';
import { trackerBudgets, trackerCategories, trackerTransactions } from './tracker.schema';

const b = trackerBudgets;
const c = trackerCategories;
const t = trackerTransactions;

/**
 * Expenses in the budget's category dated in the budget's month. "YYYY-MM-01" to "YYYY-MM-31"
 * as strings covers every real day of any month, so this works per row for any budget.
 * Only expenses count; income never reduces a budget.
 * Written with explicit aliases: Drizzle omits table names from column references in queries
 * without joins, which would silently turn this correlated subquery into a self-comparison.
 */
const spent = sql<number>`(
  SELECT COALESCE(SUM("spent_t"."amount_paise"), 0) FROM "tracker_transactions" AS "spent_t"
  WHERE "spent_t"."category_id" = "tracker_budgets"."category_id"
    AND "spent_t"."type" = 'expense'
    AND "spent_t"."transaction_date"
      BETWEEN "tracker_budgets"."month" || '-01' AND "tracker_budgets"."month" || '-31'
)`;

const columns = {
  id: b.id,
  month: b.month,
  amountPaise: b.amountPaise,
  spent,
  categoryId: c.id,
  categoryName: c.name,
  categoryArchived: c.isArchived,
};

interface Row {
  id: number;
  month: string;
  amountPaise: number;
  spent: number;
  categoryId: number;
  categoryName: string;
  categoryArchived: boolean;
}

function toBudget(row: Row): BudgetWithSpending {
  return {
    id: row.id,
    month: row.month,
    amountPaise: toSafePaise(row.amountPaise),
    spentPaise: toSafePaise(row.spent),
    category: { id: row.categoryId, name: row.categoryName, isArchived: row.categoryArchived },
  };
}

/**
 * Monthly budgets for expense categories. Each belongs to exactly one month and never carries
 * over. Spending is derived from transactions on every read.
 */
export function createBudgetsRepository(db: AppDatabase) {
  type Executor = Pick<AppDatabase, 'select' | 'insert' | 'update' | 'delete'>;

  function find(reader: Executor, id: number): BudgetWithSpending | null {
    const row = reader
      .select(columns)
      .from(b)
      .innerJoin(c, eq(b.categoryId, c.id))
      .where(eq(b.id, id))
      .get();
    return row ? toBudget(row) : null;
  }

  return {
    /** The month's budgets with spending, plus all of the month's expenses. */
    async forMonth(month: YearMonth): Promise<MonthBudgets> {
      const { start, end } = monthRange(month);
      const budgets = db
        .select(columns)
        .from(b)
        .innerJoin(c, eq(b.categoryId, c.id))
        .where(eq(b.month, month))
        .orderBy(asc(c.nameKey), asc(b.id))
        .all()
        .map(toBudget);
      const total = db
        .select({ value: sql<number>`COALESCE(SUM(${t.amountPaise}), 0)` })
        .from(t)
        .where(and(eq(t.type, 'expense'), between(t.transactionDate, start, end)))
        .get();
      return { month, budgets, totalExpensePaise: toSafePaise(total?.value ?? 0) };
    },

    async findById(id: number): Promise<BudgetWithSpending | null> {
      return find(db, id);
    },

    /** One per category per month (`duplicate-budget`); active expense categories only. */
    async create(input: BudgetInput): Promise<BudgetWithSpending> {
      return withDbRules(
        () =>
          db.transaction((tx) => {
            const category = tx
              .select({ type: c.type, isArchived: c.isArchived })
              .from(c)
              .where(eq(c.id, input.categoryId))
              .get();
            if (!category) throw new TrackerError('category-missing');
            if (category.type !== 'expense') throw new TrackerError('not-expense-category');
            if (category.isArchived) throw new TrackerError('category-archived');
            const row = tx
              .insert(b)
              .values({
                categoryId: input.categoryId,
                month: input.month,
                amountPaise: input.amountPaise,
              })
              .returning({ id: b.id })
              .get();
            return find(tx, row.id)!;
          }),
        'category-missing',
      );
    },

    /** Changes the amount. The category and month of a budget are fixed. */
    async updateAmount(id: number, amountPaise: Paise): Promise<BudgetWithSpending> {
      const rows = db
        .update(b)
        .set({ amountPaise })
        .where(eq(b.id, id))
        .returning({ id: b.id })
        .all();
      if (rows.length === 0) throw new TrackerError('not-found');
      return find(db, id)!;
    },

    async remove(id: number): Promise<void> {
      const rows = db.delete(b).where(eq(b.id, id)).returning({ id: b.id }).all();
      if (rows.length === 0) throw new TrackerError('not-found');
    },
  };
}

export type BudgetsRepository = ReturnType<typeof createBudgetsRepository>;

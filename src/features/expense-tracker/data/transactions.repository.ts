import { and, between, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';

import type { AppDatabase } from '@/core/database';
import { containsPattern } from '@/shared/search';

import { TrackerError } from '../domain/errors';
import type { TransactionType } from '../domain/models/category';
import type {
  TransactionDetails,
  TransactionFilters,
  TransactionInput,
  TransactionPage,
  TransactionSummary,
} from '../domain/models/transaction';
import { monthRange, type YearMonth } from '../domain/months';
import { toSafePaise, type CategoryTotal } from '../domain/summary';

import { withDbRules } from './dbErrors';
import { trackerCategories, trackerTransactions } from './tracker.schema';

const t = trackerTransactions;
const c = trackerCategories;

/** Only the columns a list row shows. */
const summaryColumns = {
  id: t.id,
  type: t.type,
  amountPaise: t.amountPaise,
  title: t.title,
  date: t.transactionDate,
  categoryId: c.id,
  categoryName: c.name,
  categoryArchived: c.isArchived,
};

interface SummaryRow {
  id: number;
  type: TransactionType;
  amountPaise: number;
  title: string;
  date: string;
  categoryId: number;
  categoryName: string;
  categoryArchived: boolean;
}

function toSummary(row: SummaryRow): TransactionSummary {
  return {
    id: row.id,
    type: row.type,
    amountPaise: toSafePaise(row.amountPaise),
    title: row.title,
    date: row.date,
    category: { id: row.categoryId, name: row.categoryName, isArchived: row.categoryArchived },
  };
}

function filterConditions(filters: TransactionFilters): SQL | undefined {
  const conditions: SQL[] = [];
  const search = filters.search?.trim();
  if (search) {
    conditions.push(sql`${t.title} LIKE ${containsPattern(search)} ESCAPE '\\'`);
  }
  if (filters.type) conditions.push(eq(t.type, filters.type));
  if (filters.categoryId !== undefined) conditions.push(eq(t.categoryId, filters.categoryId));
  if (filters.from) conditions.push(gte(t.transactionDate, filters.from));
  if (filters.to) conditions.push(lte(t.transactionDate, filters.to));
  return conditions.length > 0 ? and(...conditions) : undefined;
}

/**
 * Income and expense transactions. Totals are never stored: every summary is a SQL SUM over
 * these rows, so an edit or delete is reflected the next time any screen reads.
 */
export function createTransactionsRepository(db: AppDatabase) {
  type Executor = Pick<AppDatabase, 'select' | 'insert' | 'update' | 'delete'>;

  function find(reader: Executor, id: number): TransactionDetails | null {
    const row = reader
      .select({ ...summaryColumns, notes: t.notes, createdAt: t.createdAt, updatedAt: t.updatedAt })
      .from(t)
      .innerJoin(c, eq(t.categoryId, c.id))
      .where(eq(t.id, id))
      .get();
    return row
      ? { ...toSummary(row), notes: row.notes, createdAt: row.createdAt, updatedAt: row.updatedAt }
      : null;
  }

  /** The category must exist, match the type and be active, unless it is `keepCategoryId`. */
  function checkCategory(tx: Executor, input: TransactionInput, keepCategoryId?: number) {
    const category = tx
      .select({ type: c.type, isArchived: c.isArchived })
      .from(c)
      .where(eq(c.id, input.categoryId))
      .get();
    if (!category) throw new TrackerError('category-missing');
    if (category.type !== input.type) throw new TrackerError('category-type-mismatch');
    if (category.isArchived && input.categoryId !== keepCategoryId) {
      throw new TrackerError('category-archived');
    }
  }

  const values = (input: TransactionInput) => ({
    type: input.type,
    amountPaise: input.amountPaise,
    title: input.title,
    categoryId: input.categoryId,
    transactionDate: input.date,
    notes: input.notes,
  });

  return {
    /**
     * Matching transactions, newest day first and, within a day, the most recently added first
     * (id descending), so the order is stable. Returns up to `limit` rows.
     */
    async list(filters: TransactionFilters, limit: number): Promise<TransactionPage> {
      const rows = db
        .select(summaryColumns)
        .from(t)
        .innerJoin(c, eq(t.categoryId, c.id))
        .where(filterConditions(filters))
        .orderBy(desc(t.transactionDate), desc(t.id))
        .limit(limit + 1)
        .all();
      return { items: rows.slice(0, limit).map(toSummary), hasMore: rows.length > limit };
    },

    async findById(id: number): Promise<TransactionDetails | null> {
      return find(db, id);
    },

    /** One SUM per type and category for the month. Feed to `summarizeMonth`. */
    async monthTotals(month: YearMonth): Promise<CategoryTotal[]> {
      const { start, end } = monthRange(month);
      return db
        .select({
          type: t.type,
          categoryId: c.id,
          categoryName: c.name,
          categoryArchived: c.isArchived,
          total: sql<number>`sum(${t.amountPaise})`,
          count: sql<number>`count(*)`,
        })
        .from(t)
        .innerJoin(c, eq(t.categoryId, c.id))
        .where(between(t.transactionDate, start, end))
        .groupBy(t.type, c.id)
        .all()
        .map((row) => ({
          type: row.type,
          category: {
            id: row.categoryId,
            name: row.categoryName,
            isArchived: row.categoryArchived,
          },
          totalPaise: toSafePaise(row.total),
          count: Number(row.count),
        }));
    },

    async create(input: TransactionInput): Promise<TransactionDetails> {
      return withDbRules(
        () =>
          db.transaction((tx) => {
            checkCategory(tx, input);
            const row = tx.insert(t).values(values(input)).returning({ id: t.id }).get();
            return find(tx, row.id)!;
          }),
        'category-missing',
      );
    },

    /**
     * Changes any field. A transaction may keep its category after the category is archived,
     * but cannot move to a different archived one.
     */
    async update(id: number, input: TransactionInput): Promise<TransactionDetails> {
      return withDbRules(
        () =>
          db.transaction((tx) => {
            const existing = tx
              .select({ categoryId: t.categoryId })
              .from(t)
              .where(eq(t.id, id))
              .get();
            if (!existing) throw new TrackerError('not-found');
            checkCategory(tx, input, existing.categoryId);
            tx.update(t).set(values(input)).where(eq(t.id, id)).run();
            return find(tx, id)!;
          }),
        'category-missing',
      );
    },

    async remove(id: number): Promise<void> {
      const rows = db.delete(t).where(eq(t.id, id)).returning({ id: t.id }).all();
      if (rows.length === 0) throw new TrackerError('not-found');
    },
  };
}

export type TransactionsRepository = ReturnType<typeof createTransactionsRepository>;

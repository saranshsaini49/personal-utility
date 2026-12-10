import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/**
 * Personal Expense Tracker: categories, income and expense transactions, and monthly budgets.
 * Independent of Expense Sharing; no table here references people or groups.
 *
 * Integrity rules live in SQLite as well as the domain layer:
 * - Amounts are INTEGER paise from 1 to 1000000000 (₹1 crore, the domain's MAX_AMOUNT_PAISE),
 *   checked with typeof = 'integer', never REAL.
 * - A transaction references its category through (category_id, type), so an expense can only
 *   use an expense category. The same composite key on budgets, with category_type fixed to
 *   'expense', means only expense categories can have budgets. Both are ON UPDATE RESTRICT,
 *   so a category's type cannot change once a transaction or budget uses it.
 * - Categories are RESTRICT on delete: a category in use can only be archived.
 * Totals, budget spending and balances are always derived from transaction rows.
 */

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
};

export const trackerCategories = sqliteTable(
  'tracker_categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    /** Case-folded, whitespace-collapsed name (`nameKey`). Unique per type. */
    nameKey: text('name_key').notNull(),
    type: text('type', { enum: ['income', 'expense'] }).notNull(),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('tracker_categories_type_name_unique').on(table.type, table.nameKey),
    // Parent key for the composite (category_id, type) foreign keys below.
    uniqueIndex('tracker_categories_id_type_unique').on(table.id, table.type),
    check('tracker_categories_name_not_blank', sql`length(trim(${table.name})) > 0`),
    check('tracker_categories_name_key_not_blank', sql`length(${table.nameKey}) > 0`),
    check('tracker_categories_type_valid', sql`${table.type} IN ('income', 'expense')`),
    check('tracker_categories_is_archived_bool', sql`${table.isArchived} IN (0, 1)`),
  ],
);

export const trackerTransactions = sqliteTable(
  'tracker_transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    type: text('type', { enum: ['income', 'expense'] }).notNull(),
    amountPaise: integer('amount_paise').notNull(),
    categoryId: integer('category_id').notNull(),
    title: text('title').notNull(),
    /** Local "YYYY-MM-DD" day the money moved. Decides which month it counts in. */
    transactionDate: text('transaction_date').notNull(),
    notes: text('notes'),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      columns: [table.categoryId, table.type],
      foreignColumns: [trackerCategories.id, trackerCategories.type],
      name: 'tracker_transactions_category_fk',
    })
      .onDelete('restrict')
      .onUpdate('restrict'),
    // History (newest first) and month ranges.
    index('tracker_transactions_date_idx').on(table.transactionDate, table.id),
    // History filtered by type, and the per-type monthly totals.
    index('tracker_transactions_type_date_idx').on(table.type, table.transactionDate, table.id),
    // Category filter, budget spending, and the foreign-key check when a category changes.
    index('tracker_transactions_category_date_idx').on(
      table.categoryId,
      table.transactionDate,
      table.id,
    ),
    check('tracker_transactions_type_valid', sql`${table.type} IN ('income', 'expense')`),
    check(
      'tracker_transactions_amount_valid',
      sql`typeof(${table.amountPaise}) = 'integer' AND ${table.amountPaise} BETWEEN 1 AND 1000000000`,
    ),
    check('tracker_transactions_title_not_blank', sql`length(trim(${table.title})) > 0`),
    check(
      'tracker_transactions_date_valid',
      sql`date(${table.transactionDate}) IS ${table.transactionDate}`,
    ),
    check(
      'tracker_transactions_notes_not_blank',
      sql`${table.notes} IS NULL OR length(trim(${table.notes})) > 0`,
    ),
  ],
);

export const trackerBudgets = sqliteTable(
  'tracker_budgets',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id').notNull(),
    /** Always 'expense'. Part of the foreign key, so income categories cannot be budgeted. */
    categoryType: text('category_type', { enum: ['expense'] })
      .notNull()
      .default('expense'),
    /** Calendar month "YYYY-MM". Budgets never carry over to another month. */
    month: text('month').notNull(),
    amountPaise: integer('amount_paise').notNull(),
    ...timestamps,
  },
  (table) => [
    foreignKey({
      columns: [table.categoryId, table.categoryType],
      foreignColumns: [trackerCategories.id, trackerCategories.type],
      name: 'tracker_budgets_category_fk',
    })
      .onDelete('restrict')
      .onUpdate('restrict'),
    // One budget per category per month; also serves "budgets for this month".
    uniqueIndex('tracker_budgets_month_category_unique').on(table.month, table.categoryId),
    index('tracker_budgets_category_idx').on(table.categoryId),
    check('tracker_budgets_category_type_expense', sql`${table.categoryType} = 'expense'`),
    // "YYYY-MM" is valid exactly when "YYYY-MM-01" is a real date (rejects "2026-13", "2026-1").
    check(
      'tracker_budgets_month_valid',
      sql`date(${table.month} || '-01') IS (${table.month} || '-01')`,
    ),
    check(
      'tracker_budgets_amount_valid',
      sql`typeof(${table.amountPaise}) = 'integer' AND ${table.amountPaise} BETWEEN 1 AND 1000000000`,
    ),
  ],
);

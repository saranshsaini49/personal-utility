import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Expense Sharing, phase 1: people, groups and memberships.
 *
 * Integrity rules live in the database as well as the domain layer:
 * - CHECK constraints for blank names, booleans and date ranges.
 * - A partial unique index allows at most one self participant.
 * - Triggers (migration 0002) block membership changes for archived people and groups,
 *   and removing the self participant from a group.
 * People and groups are never deleted. Foreign keys use RESTRICT so history can't be
 * orphaned once expenses reference them.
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

export const people = sqliteTable(
  'people',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    /** Case-folded, whitespace-collapsed name (domain `nameKey`). Enforces unique names. */
    nameKey: text('name_key').notNull(),
    isSelf: integer('is_self', { mode: 'boolean' }).notNull().default(false),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('people_name_key_unique').on(table.nameKey),
    // At most one row can have is_self = 1.
    uniqueIndex('people_single_self')
      .on(table.isSelf)
      .where(sql`${table.isSelf} = 1`),
    index('people_archived_name_idx').on(table.isArchived, table.nameKey),
    check('people_name_not_blank', sql`length(trim(${table.name})) > 0`),
    check('people_name_key_not_blank', sql`length(${table.nameKey}) > 0`),
    check('people_is_self_bool', sql`${table.isSelf} IN (0, 1)`),
    check('people_is_archived_bool', sql`${table.isArchived} IN (0, 1)`),
    check('people_self_not_archived', sql`NOT (${table.isSelf} = 1 AND ${table.isArchived} = 1)`),
  ],
);

export const expenseGroups = sqliteTable(
  'expense_groups',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    description: text('description'),
    /** "YYYY-MM-DD" calendar day, no time zone. */
    startDate: text('start_date'),
    endDate: text('end_date'),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    ...timestamps,
  },
  (table) => [
    index('expense_groups_archived_updated_idx').on(table.isArchived, table.updatedAt),
    check('expense_groups_name_not_blank', sql`length(trim(${table.name})) > 0`),
    check(
      'expense_groups_description_not_blank',
      sql`${table.description} IS NULL OR length(trim(${table.description})) > 0`,
    ),
    // date() normalizes valid input and returns NULL for malformed input. `IS` (not `=`) makes a
    // NULL result fail the check, so both "2026-02-30" and "03/01/2026" are rejected.
    check(
      'expense_groups_start_date_valid',
      sql`${table.startDate} IS NULL OR date(${table.startDate}) IS ${table.startDate}`,
    ),
    check(
      'expense_groups_end_date_valid',
      sql`${table.endDate} IS NULL OR date(${table.endDate}) IS ${table.endDate}`,
    ),
    check(
      'expense_groups_date_range',
      sql`${table.startDate} IS NULL OR ${table.endDate} IS NULL OR ${table.endDate} >= ${table.startDate}`,
    ),
    check('expense_groups_is_archived_bool', sql`${table.isArchived} IN (0, 1)`),
  ],
);

export const expenseGroupMembers = sqliteTable(
  'expense_group_members',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    groupId: integer('group_id')
      .notNull()
      .references(() => expenseGroups.id, { onDelete: 'restrict' }),
    personId: integer('person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),
    createdAt: timestamps.createdAt,
  },
  (table) => [
    uniqueIndex('expense_group_members_unique').on(table.groupId, table.personId),
    // Lookups by person (their groups) and the person_id foreign-key check.
    index('expense_group_members_person_idx').on(table.personId),
  ],
);

/**
 * Phase 2: expenses. Every amount is INTEGER paise (CHECK typeof = 'integer'), never REAL.
 * Contributions (payers) and shares each sum to the expense amount; the repository verifies
 * that inside the same transaction that writes them. Balances are never stored.
 * Payer and share rows belong to their expense (ON DELETE CASCADE); people and groups are
 * RESTRICT, so history can never lose who was involved.
 */
export const sharedExpenses = sqliteTable(
  'shared_expenses',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    groupId: integer('group_id')
      .notNull()
      .references(() => expenseGroups.id, { onDelete: 'restrict' }),
    description: text('description').notNull(),
    amountPaise: integer('amount_paise').notNull(),
    /** "YYYY-MM-DD" day it was spent. */
    expenseDate: text('expense_date').notNull(),
    notes: text('notes'),
    splitMethod: text('split_method', { enum: ['equal', 'exact', 'percent', 'shares'] }).notNull(),
    ...timestamps,
  },
  (table) => [
    // Group history, newest first.
    index('shared_expenses_group_date_idx').on(table.groupId, table.expenseDate, table.id),
    check('shared_expenses_description_not_blank', sql`length(trim(${table.description})) > 0`),
    check(
      'shared_expenses_amount_valid',
      sql`typeof(${table.amountPaise}) = 'integer' AND ${table.amountPaise} > 0`,
    ),
    check('shared_expenses_date_valid', sql`date(${table.expenseDate}) IS ${table.expenseDate}`),
    check(
      'shared_expenses_notes_not_blank',
      sql`${table.notes} IS NULL OR length(trim(${table.notes})) > 0`,
    ),
    check(
      'shared_expenses_split_method_valid',
      sql`${table.splitMethod} IN ('equal', 'exact', 'percent', 'shares')`,
    ),
  ],
);

/** Who paid, and how much each contributed. */
export const sharedExpensePayers = sqliteTable(
  'shared_expense_payers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    expenseId: integer('expense_id')
      .notNull()
      .references(() => sharedExpenses.id, { onDelete: 'cascade' }),
    personId: integer('person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),
    amountPaise: integer('amount_paise').notNull(),
  },
  (table) => [
    uniqueIndex('shared_expense_payers_unique').on(table.expenseId, table.personId),
    index('shared_expense_payers_person_idx').on(table.personId),
    check(
      'shared_expense_payers_amount_valid',
      sql`typeof(${table.amountPaise}) = 'integer' AND ${table.amountPaise} > 0`,
    ),
  ],
);

/** Who shared the cost, and the exact paise each owes. */
export const sharedExpenseShares = sqliteTable(
  'shared_expense_shares',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    expenseId: integer('expense_id')
      .notNull()
      .references(() => sharedExpenses.id, { onDelete: 'cascade' }),
    personId: integer('person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),
    /** Can be 0: splitting 1 paise equally between 3 people leaves two with nothing. */
    amountPaise: integer('amount_paise').notNull(),
    /** What was entered: paise (exact), basis points (percent), shares (shares), NULL (equal). */
    splitValue: integer('split_value'),
  },
  (table) => [
    uniqueIndex('shared_expense_shares_unique').on(table.expenseId, table.personId),
    index('shared_expense_shares_person_idx').on(table.personId),
    check(
      'shared_expense_shares_amount_valid',
      sql`typeof(${table.amountPaise}) = 'integer' AND ${table.amountPaise} >= 0`,
    ),
    check(
      'shared_expense_shares_split_value_valid',
      sql`${table.splitValue} IS NULL OR (typeof(${table.splitValue}) = 'integer' AND ${table.splitValue} > 0)`,
    ),
  ],
);

/**
 * Phase 4: recorded payments between two members of a group. Amounts are INTEGER paise.
 * People and groups are RESTRICT so history is never orphaned. Balances stay derived.
 */
export const sharedSettlements = sqliteTable(
  'shared_settlements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    groupId: integer('group_id')
      .notNull()
      .references(() => expenseGroups.id, { onDelete: 'restrict' }),
    fromPersonId: integer('from_person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),
    toPersonId: integer('to_person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),
    amountPaise: integer('amount_paise').notNull(),
    /** "YYYY-MM-DD" day the payment was made. */
    settlementDate: text('settlement_date').notNull(),
    notes: text('notes'),
    ...timestamps,
  },
  (table) => [
    index('shared_settlements_group_date_idx').on(table.groupId, table.settlementDate, table.id),
    index('shared_settlements_from_idx').on(table.fromPersonId),
    index('shared_settlements_to_idx').on(table.toPersonId),
    check(
      'shared_settlements_amount_valid',
      sql`typeof(${table.amountPaise}) = 'integer' AND ${table.amountPaise} > 0`,
    ),
    check('shared_settlements_distinct_people', sql`${table.fromPersonId} <> ${table.toPersonId}`),
    check(
      'shared_settlements_date_valid',
      sql`date(${table.settlementDate}) IS ${table.settlementDate}`,
    ),
    check(
      'shared_settlements_notes_not_blank',
      sql`${table.notes} IS NULL OR length(trim(${table.notes})) > 0`,
    ),
  ],
);

export type PersonRow = typeof people.$inferSelect;
export type GroupRow = typeof expenseGroups.$inferSelect;
export type ExpenseRow = typeof sharedExpenses.$inferSelect;
export type SettlementRow = typeof sharedSettlements.$inferSelect;

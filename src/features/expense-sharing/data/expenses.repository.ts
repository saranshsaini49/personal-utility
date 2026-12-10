import { and, asc, count, desc, eq, inArray, sum } from 'drizzle-orm';

import type { AppDatabase } from '@/core/database';

import { buildGroupBalances, type GroupBalances } from '../domain/balances';
import { SharingError } from '../domain/errors';
import type {
  Expense,
  ExpenseDetails,
  ExpenseInput,
  ExpenseSummary,
} from '../domain/models/expense';
import { compareForDisplay, type PersonSummary } from '../domain/models/person';
import { sumPaise } from '../domain/money';

import { withDbRules } from './dbErrors';
import {
  expenseGroupMembers,
  expenseGroups,
  people,
  sharedExpensePayers,
  sharedExpenses,
  sharedExpenseShares,
  sharedSettlements,
  type ExpenseRow,
} from './sharing.schema';

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    groupId: row.groupId,
    description: row.description,
    amountPaise: row.amountPaise,
    date: row.expenseDate,
    notes: row.notes,
    splitMethod: row.splitMethod,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const personColumns = {
  id: people.id,
  name: people.name,
  isSelf: people.isSelf,
  isArchived: people.isArchived,
};

/**
 * Expenses with their payer and share rows. Every write that touches an expense runs in one
 * transaction and re-checks, before committing, that contributions and shares each add up to
 * the amount. Triggers additionally enforce membership and archived-group rules.
 */
export function createExpensesRepository(db: AppDatabase) {
  type Executor = Pick<AppDatabase, 'select' | 'insert' | 'update' | 'delete'>;

  function requireEditableGroup(executor: Executor, groupId: number) {
    const group = executor
      .select({ isArchived: expenseGroups.isArchived })
      .from(expenseGroups)
      .where(eq(expenseGroups.id, groupId))
      .get();
    if (!group) {
      throw new SharingError('not-found');
    }
    if (group.isArchived) {
      throw new SharingError('group-archived');
    }
  }

  /**
   * Everyone on the expense must be a current member. Archived people may only appear if they
   * were already on this expense (editing an old expense must not force them off it).
   */
  function checkPeople(
    executor: Executor,
    groupId: number,
    personIds: readonly number[],
    alreadyOnExpense: ReadonlySet<number>,
  ) {
    const ids = [...new Set(personIds)];
    const rows = executor
      .select({ id: people.id, isArchived: people.isArchived })
      .from(expenseGroupMembers)
      .innerJoin(people, eq(people.id, expenseGroupMembers.personId))
      .where(
        and(eq(expenseGroupMembers.groupId, groupId), inArray(expenseGroupMembers.personId, ids)),
      )
      .all();
    if (rows.length !== ids.length) {
      throw new SharingError('not-a-member');
    }
    if (rows.some((row) => row.isArchived && !alreadyOnExpense.has(row.id))) {
      throw new SharingError('person-archived');
    }
  }

  function checkBalanced(input: ExpenseInput) {
    const paid = sumPaise(input.payers.map((payer) => payer.amountPaise));
    const shared = sumPaise(input.participants.map((share) => share.amountPaise));
    if (
      paid !== input.amountPaise ||
      shared !== input.amountPaise ||
      input.payers.length === 0 ||
      input.participants.length === 0
    ) {
      throw new SharingError('unbalanced');
    }
  }

  function writeRows(executor: Executor, expenseId: number, input: ExpenseInput) {
    executor
      .insert(sharedExpensePayers)
      .values(
        input.payers.map((payer) => ({
          expenseId,
          personId: payer.personId,
          amountPaise: payer.amountPaise,
        })),
      )
      .run();
    executor
      .insert(sharedExpenseShares)
      .values(
        input.participants.map((share) => ({
          expenseId,
          personId: share.personId,
          amountPaise: share.amountPaise,
          splitValue: share.splitValue,
        })),
      )
      .run();
  }

  /** Re-reads the stored rows so a bug elsewhere can never commit unbalanced money. */
  function assertStoredBalanced(executor: Executor, expenseId: number, amount: number) {
    const paid = executor
      .select({ amount: sharedExpensePayers.amountPaise })
      .from(sharedExpensePayers)
      .where(eq(sharedExpensePayers.expenseId, expenseId))
      .all();
    const shared = executor
      .select({ amount: sharedExpenseShares.amountPaise })
      .from(sharedExpenseShares)
      .where(eq(sharedExpenseShares.expenseId, expenseId))
      .all();
    if (
      sumPaise(paid.map((r) => r.amount)) !== amount ||
      sumPaise(shared.map((r) => r.amount)) !== amount
    ) {
      throw new SharingError('unbalanced');
    }
  }

  const fields = (input: ExpenseInput) => ({
    description: input.description,
    amountPaise: input.amountPaise,
    expenseDate: input.date,
    notes: input.notes,
    splitMethod: input.splitMethod,
  });

  return {
    /**
     * Per-person paid / owed / net for a group, derived from payer, share and settlement rows, plus
     * settlement suggestions. Includes current members and anyone on an expense, archived or not.
     * Sums are computed in SQLite over INTEGER columns, so they stay exact integers.
     */
    async balancesForGroup(groupId: number): Promise<GroupBalances> {
      const paid = db
        .select({
          personId: sharedExpensePayers.personId,
          total: sum(sharedExpensePayers.amountPaise).mapWith(Number),
        })
        .from(sharedExpensePayers)
        .innerJoin(sharedExpenses, eq(sharedExpenses.id, sharedExpensePayers.expenseId))
        .where(eq(sharedExpenses.groupId, groupId))
        .groupBy(sharedExpensePayers.personId)
        .all();
      const owed = db
        .select({
          personId: sharedExpenseShares.personId,
          total: sum(sharedExpenseShares.amountPaise).mapWith(Number),
        })
        .from(sharedExpenseShares)
        .innerJoin(sharedExpenses, eq(sharedExpenses.id, sharedExpenseShares.expenseId))
        .where(eq(sharedExpenses.groupId, groupId))
        .groupBy(sharedExpenseShares.personId)
        .all();
      const expenseCount =
        db
          .select({ value: count() })
          .from(sharedExpenses)
          .where(eq(sharedExpenses.groupId, groupId))
          .get()?.value ?? 0;

      const sent = db
        .select({
          personId: sharedSettlements.fromPersonId,
          total: sum(sharedSettlements.amountPaise).mapWith(Number),
        })
        .from(sharedSettlements)
        .where(eq(sharedSettlements.groupId, groupId))
        .groupBy(sharedSettlements.fromPersonId)
        .all();
      const received = db
        .select({
          personId: sharedSettlements.toPersonId,
          total: sum(sharedSettlements.amountPaise).mapWith(Number),
        })
        .from(sharedSettlements)
        .where(eq(sharedSettlements.groupId, groupId))
        .groupBy(sharedSettlements.toPersonId)
        .all();
      const settlementCount =
        db
          .select({ value: count() })
          .from(sharedSettlements)
          .where(eq(sharedSettlements.groupId, groupId))
          .get()?.value ?? 0;

      const memberIds = db
        .select({ id: expenseGroupMembers.personId })
        .from(expenseGroupMembers)
        .where(eq(expenseGroupMembers.groupId, groupId))
        .all()
        .map((row) => row.id);
      const ids = [
        ...new Set([...memberIds, ...paid.map((r) => r.personId), ...owed.map((r) => r.personId)]),
      ];
      const involved =
        ids.length === 0
          ? []
          : db.select(personColumns).from(people).where(inArray(people.id, ids)).all();

      const amounts = (rows: { personId: number; total: number }[]) =>
        rows.map((r) => ({ personId: r.personId, amountPaise: r.total }));
      return buildGroupBalances(involved, {
        paid: amounts(paid),
        owed: amounts(owed),
        sent: amounts(sent),
        received: amounts(received),
        expenseCount,
        settlementCount,
      });
    },

    /** Newest first: by expense date, then most recently added. */
    async listForGroup(groupId: number): Promise<ExpenseSummary[]> {
      const rows = db
        .select({
          id: sharedExpenses.id,
          description: sharedExpenses.description,
          amountPaise: sharedExpenses.amountPaise,
          date: sharedExpenses.expenseDate,
        })
        .from(sharedExpenses)
        .where(eq(sharedExpenses.groupId, groupId))
        .orderBy(desc(sharedExpenses.expenseDate), desc(sharedExpenses.id))
        .all();
      if (rows.length === 0) {
        return [];
      }
      const payerRows = db
        .select({ expenseId: sharedExpensePayers.expenseId, ...personColumns })
        .from(sharedExpensePayers)
        .innerJoin(people, eq(people.id, sharedExpensePayers.personId))
        .where(
          inArray(
            sharedExpensePayers.expenseId,
            rows.map((row) => row.id),
          ),
        )
        .orderBy(asc(sharedExpensePayers.id))
        .all();

      const payersByExpense = new Map<number, PersonSummary[]>();
      for (const { expenseId, ...person } of payerRows) {
        payersByExpense.set(expenseId, [...(payersByExpense.get(expenseId) ?? []), person]);
      }
      return rows.map((row) => ({
        ...row,
        payers: (payersByExpense.get(row.id) ?? [])
          .sort(compareForDisplay)
          .map(({ id, name, isSelf }) => ({ id, name, isSelf })),
      }));
    },

    async findDetails(id: number): Promise<ExpenseDetails | null> {
      const row = db.select().from(sharedExpenses).where(eq(sharedExpenses.id, id)).get();
      if (!row) {
        return null;
      }
      const group = db
        .select({
          id: expenseGroups.id,
          name: expenseGroups.name,
          isArchived: expenseGroups.isArchived,
        })
        .from(expenseGroups)
        .where(eq(expenseGroups.id, row.groupId))
        .get()!;
      const payers = db
        .select({ ...personColumns, amountPaise: sharedExpensePayers.amountPaise })
        .from(sharedExpensePayers)
        .innerJoin(people, eq(people.id, sharedExpensePayers.personId))
        .where(eq(sharedExpensePayers.expenseId, id))
        .all()
        .sort(compareForDisplay)
        .map(({ amountPaise, ...person }) => ({ person, amountPaise }));
      const participants = db
        .select({
          ...personColumns,
          amountPaise: sharedExpenseShares.amountPaise,
          splitValue: sharedExpenseShares.splitValue,
        })
        .from(sharedExpenseShares)
        .innerJoin(people, eq(people.id, sharedExpenseShares.personId))
        .where(eq(sharedExpenseShares.expenseId, id))
        .all()
        .sort(compareForDisplay)
        .map(({ amountPaise, splitValue, ...person }) => ({ person, amountPaise, splitValue }));
      return { ...toExpense(row), group, payers, participants };
    },

    /** Inserts the expense, its payers and its shares in one transaction. */
    async create(groupId: number, input: ExpenseInput): Promise<Expense> {
      checkBalanced(input);
      return withDbRules(() =>
        db.transaction((tx) => {
          requireEditableGroup(tx, groupId);
          checkPeople(
            tx,
            groupId,
            [...input.payers, ...input.participants].map((row) => row.personId),
            new Set(),
          );
          const row = tx
            .insert(sharedExpenses)
            .values({ groupId, ...fields(input) })
            .returning()
            .get();
          writeRows(tx, row.id, input);
          assertStoredBalanced(tx, row.id, input.amountPaise);
          return toExpense(row);
        }),
      );
    },

    /**
     * Replaces the expense's fields, payers and shares in one transaction. If anything fails,
     * the previous version stays exactly as it was.
     */
    async update(id: number, input: ExpenseInput): Promise<Expense> {
      checkBalanced(input);
      return withDbRules(() =>
        db.transaction((tx) => {
          const existing = tx.select().from(sharedExpenses).where(eq(sharedExpenses.id, id)).get();
          if (!existing) {
            throw new SharingError('not-found');
          }
          requireEditableGroup(tx, existing.groupId);
          const previousPeople = new Set([
            ...tx
              .select({ id: sharedExpensePayers.personId })
              .from(sharedExpensePayers)
              .where(eq(sharedExpensePayers.expenseId, id))
              .all()
              .map((r) => r.id),
            ...tx
              .select({ id: sharedExpenseShares.personId })
              .from(sharedExpenseShares)
              .where(eq(sharedExpenseShares.expenseId, id))
              .all()
              .map((r) => r.id),
          ]);
          checkPeople(
            tx,
            existing.groupId,
            [...input.payers, ...input.participants].map((row) => row.personId),
            previousPeople,
          );
          tx.delete(sharedExpensePayers).where(eq(sharedExpensePayers.expenseId, id)).run();
          tx.delete(sharedExpenseShares).where(eq(sharedExpenseShares.expenseId, id)).run();
          const row = tx
            .update(sharedExpenses)
            .set(fields(input))
            .where(eq(sharedExpenses.id, id))
            .returning()
            .get()!;
          writeRows(tx, id, input);
          assertStoredBalanced(tx, id, input.amountPaise);
          return toExpense(row);
        }),
      );
    },

    /** Deletes the expense; its payer and share rows go with it (ON DELETE CASCADE). */
    async remove(id: number): Promise<void> {
      withDbRules(() =>
        db.transaction((tx) => {
          const existing = tx
            .select({ groupId: sharedExpenses.groupId })
            .from(sharedExpenses)
            .where(eq(sharedExpenses.id, id))
            .get();
          if (!existing) {
            throw new SharingError('not-found');
          }
          requireEditableGroup(tx, existing.groupId);
          tx.delete(sharedExpenses).where(eq(sharedExpenses.id, id)).run();
        }),
      );
    },
  };
}

export type ExpensesRepository = ReturnType<typeof createExpensesRepository>;

import { and, desc, eq, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';

import type { AppDatabase } from '@/core/database';

import { SharingError } from '../domain/errors';
import type {
  Settlement,
  SettlementDetails,
  SettlementInput,
  SettlementSummary,
} from '../domain/models/settlement';

import { withDbRules } from './dbErrors';
import {
  expenseGroupMembers,
  expenseGroups,
  people,
  sharedSettlements,
  type SettlementRow,
} from './sharing.schema';

const payer = alias(people, 'payer');
const recipient = alias(people, 'recipient');

const columns = {
  id: sharedSettlements.id,
  groupId: sharedSettlements.groupId,
  amountPaise: sharedSettlements.amountPaise,
  date: sharedSettlements.settlementDate,
  notes: sharedSettlements.notes,
  createdAt: sharedSettlements.createdAt,
  updatedAt: sharedSettlements.updatedAt,
  fromId: payer.id,
  fromName: payer.name,
  fromSelf: payer.isSelf,
  fromArchived: payer.isArchived,
  toId: recipient.id,
  toName: recipient.name,
  toSelf: recipient.isSelf,
  toArchived: recipient.isArchived,
};

type Joined = {
  id: number;
  groupId: number;
  amountPaise: number;
  date: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  fromId: number;
  fromName: string;
  fromSelf: boolean;
  fromArchived: boolean;
  toId: number;
  toName: string;
  toSelf: boolean;
  toArchived: boolean;
};

function toSummary(row: Joined): SettlementSummary {
  return {
    id: row.id,
    amountPaise: row.amountPaise,
    date: row.date,
    notes: row.notes,
    from: {
      id: row.fromId,
      name: row.fromName,
      isSelf: row.fromSelf,
      isArchived: row.fromArchived,
    },
    to: { id: row.toId, name: row.toName, isSelf: row.toSelf, isArchived: row.toArchived },
  };
}

function toSettlement(row: SettlementRow): Settlement {
  return {
    id: row.id,
    groupId: row.groupId,
    fromPersonId: row.fromPersonId,
    toPersonId: row.toPersonId,
    amountPaise: row.amountPaise,
    date: row.settlementDate,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Recorded payments between members of a group. Each write is one statement inside a
 * transaction with its rule checks; triggers enforce membership and archived-group rules.
 */
export function createSettlementsRepository(db: AppDatabase) {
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

  /** Both must be members; archived people only if already on this settlement. */
  function checkPeople(
    executor: Executor,
    groupId: number,
    input: SettlementInput,
    existing: ReadonlySet<number>,
  ) {
    if (input.fromPersonId === input.toPersonId) {
      throw new SharingError('same-person');
    }
    const ids = [input.fromPersonId, input.toPersonId];
    const rows = executor
      .select({ id: people.id, isArchived: people.isArchived })
      .from(expenseGroupMembers)
      .innerJoin(people, eq(people.id, expenseGroupMembers.personId))
      .where(
        and(eq(expenseGroupMembers.groupId, groupId), inArray(expenseGroupMembers.personId, ids)),
      )
      .all();
    if (rows.length !== 2) {
      throw new SharingError('not-a-member');
    }
    if (rows.some((row) => row.isArchived && !existing.has(row.id))) {
      throw new SharingError('person-archived');
    }
  }

  const fields = (input: SettlementInput) => ({
    fromPersonId: input.fromPersonId,
    toPersonId: input.toPersonId,
    amountPaise: input.amountPaise,
    settlementDate: input.date,
    notes: input.notes,
  });

  const joined = () =>
    db
      .select(columns)
      .from(sharedSettlements)
      .innerJoin(payer, eq(payer.id, sharedSettlements.fromPersonId))
      .innerJoin(recipient, eq(recipient.id, sharedSettlements.toPersonId));

  return {
    /** Newest first: by payment date, then most recently recorded. */
    async listForGroup(groupId: number): Promise<SettlementSummary[]> {
      return joined()
        .where(eq(sharedSettlements.groupId, groupId))
        .orderBy(desc(sharedSettlements.settlementDate), desc(sharedSettlements.id))
        .all()
        .map(toSummary);
    },

    async findDetails(id: number): Promise<SettlementDetails | null> {
      const row = joined().where(eq(sharedSettlements.id, id)).get();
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
      return {
        ...toSummary(row),
        groupId: row.groupId,
        group,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      };
    },

    async create(groupId: number, input: SettlementInput): Promise<Settlement> {
      return withDbRules(() =>
        db.transaction((tx) => {
          requireEditableGroup(tx, groupId);
          checkPeople(tx, groupId, input, new Set());
          return toSettlement(
            tx
              .insert(sharedSettlements)
              .values({ groupId, ...fields(input) })
              .returning()
              .get(),
          );
        }),
      );
    },

    /** Changes people, amount, date or notes. The group never changes. */
    async update(id: number, input: SettlementInput): Promise<Settlement> {
      return withDbRules(() =>
        db.transaction((tx) => {
          const existing = tx
            .select()
            .from(sharedSettlements)
            .where(eq(sharedSettlements.id, id))
            .get();
          if (!existing) {
            throw new SharingError('not-found');
          }
          requireEditableGroup(tx, existing.groupId);
          checkPeople(
            tx,
            existing.groupId,
            input,
            new Set([existing.fromPersonId, existing.toPersonId]),
          );
          return toSettlement(
            tx
              .update(sharedSettlements)
              .set(fields(input))
              .where(eq(sharedSettlements.id, id))
              .returning()
              .get()!,
          );
        }),
      );
    },

    async remove(id: number): Promise<void> {
      withDbRules(() =>
        db.transaction((tx) => {
          const existing = tx
            .select({ groupId: sharedSettlements.groupId })
            .from(sharedSettlements)
            .where(eq(sharedSettlements.id, id))
            .get();
          if (!existing) {
            throw new SharingError('not-found');
          }
          requireEditableGroup(tx, existing.groupId);
          tx.delete(sharedSettlements).where(eq(sharedSettlements.id, id)).run();
        }),
      );
    },
  };
}

export type SettlementsRepository = ReturnType<typeof createSettlementsRepository>;

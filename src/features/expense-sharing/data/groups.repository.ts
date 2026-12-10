import { and, count, desc, eq, inArray } from 'drizzle-orm';

import type { AppDatabase } from '@/core/database';

import { SharingError } from '../domain/errors';
import type { Group, GroupDetails, GroupInput, GroupSummary } from '../domain/models/group';
import { compareForDisplay } from '../domain/models/person';

import { withDbRules } from './dbErrors';
import { expenseGroupMembers, expenseGroups, people, type GroupRow } from './sharing.schema';

function toGroup(row: GroupRow): Group {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    startDate: row.startDate,
    endDate: row.endDate,
    isArchived: row.isArchived,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export interface ListGroupsOptions {
  archived?: boolean;
  /** Most recently changed first. Omit for all. */
  limit?: number;
}

/**
 * Groups and their memberships. Writes that touch several rows run in one transaction,
 * so a group never exists without its members, and a failed member change leaves the
 * previous membership intact. The self participant is always a member.
 */
export function createGroupsRepository(db: AppDatabase) {
  type Executor = Pick<AppDatabase, 'select' | 'insert' | 'update' | 'delete'>;

  function selfId(executor: Executor): number {
    const self = executor
      .select({ id: people.id })
      .from(people)
      .where(eq(people.isSelf, true))
      .get();
    if (!self) {
      throw new SharingError('self-missing');
    }
    return self.id;
  }

  function requireEditable(executor: Executor, groupId: number): GroupRow {
    const group = executor.select().from(expenseGroups).where(eq(expenseGroups.id, groupId)).get();
    if (!group) {
      throw new SharingError('not-found');
    }
    if (group.isArchived) {
      throw new SharingError('group-archived');
    }
    return group;
  }

  function memberIds(executor: Executor, groupId: number): Set<number> {
    return new Set(
      executor
        .select({ personId: expenseGroupMembers.personId })
        .from(expenseGroupMembers)
        .where(eq(expenseGroupMembers.groupId, groupId))
        .all()
        .map((row) => row.personId),
    );
  }

  return {
    async list({ archived = false, limit }: ListGroupsOptions = {}): Promise<GroupSummary[]> {
      const query = db
        .select({
          id: expenseGroups.id,
          name: expenseGroups.name,
          startDate: expenseGroups.startDate,
          endDate: expenseGroups.endDate,
          isArchived: expenseGroups.isArchived,
          memberCount: count(expenseGroupMembers.id),
        })
        .from(expenseGroups)
        .leftJoin(expenseGroupMembers, eq(expenseGroupMembers.groupId, expenseGroups.id))
        .where(eq(expenseGroups.isArchived, archived))
        .groupBy(expenseGroups.id)
        .orderBy(desc(expenseGroups.updatedAt), desc(expenseGroups.id));
      return limit === undefined ? query.all() : query.limit(limit).all();
    },

    async findDetails(id: number): Promise<GroupDetails | null> {
      const row = db.select().from(expenseGroups).where(eq(expenseGroups.id, id)).get();
      if (!row) {
        return null;
      }
      const members = db
        .select({
          id: people.id,
          name: people.name,
          isSelf: people.isSelf,
          isArchived: people.isArchived,
        })
        .from(expenseGroupMembers)
        .innerJoin(people, eq(people.id, expenseGroupMembers.personId))
        .where(eq(expenseGroupMembers.groupId, id))
        .all()
        .sort(compareForDisplay);
      return { ...toGroup(row), members };
    },

    /**
     * Creates the group and its initial memberships in one transaction. The self participant
     * is added automatically. If any member cannot be added (archived, missing), nothing is saved.
     */
    async create(input: GroupInput, personIds: readonly number[]): Promise<Group> {
      return withDbRules(() =>
        db.transaction((tx) => {
          const self = selfId(tx);
          const group = tx.insert(expenseGroups).values(input).returning().get();
          const members = [...new Set([self, ...personIds])];
          tx.insert(expenseGroupMembers)
            .values(members.map((personId) => ({ groupId: group.id, personId })))
            .run();
          return toGroup(group);
        }),
      );
    },

    /** Updates details only. The id and memberships are untouched. Archived groups are read-only. */
    async update(id: number, input: GroupInput): Promise<Group> {
      return withDbRules(() =>
        db.transaction((tx) => {
          requireEditable(tx, id);
          return toGroup(
            tx.update(expenseGroups).set(input).where(eq(expenseGroups.id, id)).returning().get()!,
          );
        }),
      );
    },

    /**
     * Replaces the member list with `personIds`, adding and removing only what changed.
     * Removing someone deletes their membership, never the person. Self must stay.
     * Returns the number of members afterwards.
     */
    async setMembers(groupId: number, personIds: readonly number[]): Promise<number> {
      return withDbRules(() =>
        db.transaction((tx) => {
          requireEditable(tx, groupId);
          const desired = new Set(personIds);
          if (!desired.has(selfId(tx))) {
            throw new SharingError('self-protected');
          }
          const current = memberIds(tx, groupId);
          const toAdd = [...desired].filter((id) => !current.has(id));
          const toRemove = [...current].filter((id) => !desired.has(id));

          if (toRemove.length > 0) {
            tx.delete(expenseGroupMembers)
              .where(
                and(
                  eq(expenseGroupMembers.groupId, groupId),
                  inArray(expenseGroupMembers.personId, toRemove),
                ),
              )
              .run();
          }
          if (toAdd.length > 0) {
            tx.insert(expenseGroupMembers)
              .values(toAdd.map((personId) => ({ groupId, personId })))
              .run();
          }
          if (toAdd.length > 0 || toRemove.length > 0) {
            // Membership changes count as activity, so the group moves to the top of lists.
            tx.update(expenseGroups)
              .set({ updatedAt: new Date() })
              .where(eq(expenseGroups.id, groupId))
              .run();
          }
          return desired.size;
        }),
      );
    },

    /** Archives (read-only, hidden from the active list) or restores a group. Members are kept. */
    async setArchived(id: number, archived: boolean): Promise<Group> {
      const row = db
        .update(expenseGroups)
        .set({ isArchived: archived })
        .where(eq(expenseGroups.id, id))
        .returning()
        .get();
      if (!row) {
        throw new SharingError('not-found');
      }
      return toGroup(row);
    },
  };
}

export type GroupsRepository = ReturnType<typeof createGroupsRepository>;

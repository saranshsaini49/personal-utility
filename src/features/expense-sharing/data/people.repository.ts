import { and, asc, count, desc, eq, sql } from 'drizzle-orm';

import type { AppDatabase } from '@/core/database';

import { SharingError } from '../domain/errors';
import { nameKey, normalizeName, type Person, type PersonSummary } from '../domain/models/person';

import { containsPattern, withDbRules } from './dbErrors';
import { expenseGroupMembers, expenseGroups, people, type PersonRow } from './sharing.schema';

const summaryColumns = {
  id: people.id,
  name: people.name,
  isSelf: people.isSelf,
  isArchived: people.isArchived,
};

function toPerson(row: PersonRow): Person {
  return {
    id: row.id,
    name: row.name,
    isSelf: row.isSelf,
    isArchived: row.isArchived,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export interface ListPeopleOptions {
  archived?: boolean;
  search?: string;
}

/**
 * People across the app. Names are unique by `nameKey` (case- and space-insensitive), so
 * the same person is reused rather than duplicated. People are archived, never deleted.
 * Inputs are expected to be validated by the domain layer.
 */
export function createPeopleRepository(db: AppDatabase) {
  function requirePerson(id: number): PersonRow {
    const row = db.select().from(people).where(eq(people.id, id)).get();
    if (!row) {
      throw new SharingError('not-found');
    }
    return row;
  }

  return {
    /** The device owner, or null before first-use setup. */
    async getSelf(): Promise<PersonSummary | null> {
      return db.select(summaryColumns).from(people).where(eq(people.isSelf, true)).get() ?? null;
    },

    /** First-use setup. Fails with `self-exists` if setup already happened. */
    async createSelf(name: string): Promise<Person> {
      return withDbRules(() => {
        const row = db
          .insert(people)
          .values({ name: normalizeName(name), nameKey: nameKey(name), isSelf: true })
          .returning()
          .get();
        return toPerson(row);
      });
    },

    /** Self first, then alphabetical. Active people by default. */
    async list({ archived = false, search = '' }: ListPeopleOptions = {}): Promise<
      PersonSummary[]
    > {
      const term = nameKey(search);
      const conditions = [eq(people.isArchived, archived)];
      if (term) {
        conditions.push(sql`${people.nameKey} LIKE ${containsPattern(term)} ESCAPE '\\'`);
      }
      return db
        .select(summaryColumns)
        .from(people)
        .where(and(...conditions))
        .orderBy(desc(people.isSelf), asc(people.nameKey))
        .all();
    },

    async findById(id: number): Promise<Person | null> {
      const row = db.select().from(people).where(eq(people.id, id)).get();
      return row ? toPerson(row) : null;
    },

    /** Fails with `duplicate-name` if anyone, active or archived, already has this name. */
    async create(name: string): Promise<Person> {
      return withDbRules(() =>
        toPerson(
          db
            .insert(people)
            .values({ name: normalizeName(name), nameKey: nameKey(name) })
            .returning()
            .get(),
        ),
      );
    },

    /** Renames without changing the id, so memberships and history stay attached. */
    async rename(id: number, name: string): Promise<Person> {
      return withDbRules(() => {
        const row = db
          .update(people)
          .set({ name: normalizeName(name), nameKey: nameKey(name) })
          .where(eq(people.id, id))
          .returning()
          .get();
        if (!row) {
          throw new SharingError('not-found');
        }
        return toPerson(row);
      });
    },

    /**
     * Archives or restores a person. Memberships are kept: an archived person still
     * appears in their groups, but cannot be added to new ones. Self cannot be archived.
     */
    async setArchived(id: number, archived: boolean): Promise<Person> {
      return withDbRules(() => {
        const current = requirePerson(id);
        if (archived && current.isSelf) {
          throw new SharingError('self-protected');
        }
        const row = db
          .update(people)
          .set({ isArchived: archived })
          .where(eq(people.id, id))
          .returning()
          .get();
        return toPerson(row!);
      });
    },

    /** Number of active groups the person belongs to. Shown before archiving them. */
    async activeGroupCount(id: number): Promise<number> {
      const row = db
        .select({ value: count() })
        .from(expenseGroupMembers)
        .innerJoin(expenseGroups, eq(expenseGroups.id, expenseGroupMembers.groupId))
        .where(and(eq(expenseGroupMembers.personId, id), eq(expenseGroups.isArchived, false)))
        .get();
      return row?.value ?? 0;
    },
  };
}

export type PeopleRepository = ReturnType<typeof createPeopleRepository>;

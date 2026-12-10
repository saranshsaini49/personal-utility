/**
 * REAL SQLite (better-sqlite3) with every committed migration applied by Drizzle's real expo
 * migrator. Exercises the Expense Sharing repositories, constraints and triggers.
 * It does not exercise native expo-sqlite.
 */
import { isSharingError, type SharingErrorCode } from '@/features/expense-sharing/domain/errors';
import {
  createGroupsRepository,
  type GroupsRepository,
} from '@/features/expense-sharing/data/groups.repository';
import {
  createPeopleRepository,
  type PeopleRepository,
} from '@/features/expense-sharing/data/people.repository';

import { openMigratedProjectDatabase, tableNames, type TestDatabase } from './helpers/sqlite';

const trip = {
  name: 'Goa trip',
  description: null,
  startDate: '2026-03-01',
  endDate: '2026-03-08',
};

async function expectSharingError(promise: Promise<unknown>, code: SharingErrorCode) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(isSharingError(error, code)).toBe(true);
}

describe('Expense Sharing (real SQLite)', () => {
  let database: TestDatabase;
  let peopleRepo: PeopleRepository;
  let groupsRepo: GroupsRepository;

  beforeEach(async () => {
    database = await openMigratedProjectDatabase();
    peopleRepo = createPeopleRepository(database.db);
    groupsRepo = createGroupsRepository(database.db);
  });

  afterEach(() => database.close());

  const memberIdsOf = async (groupId: number) =>
    (await groupsRepo.findDetails(groupId))!.members.map((member) => member.id);
  const membershipRows = () =>
    database.connection.getAllSync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM expense_group_members',
    )[0]!.n;

  it('creates the tables alongside Books without touching it', () => {
    expect(tableNames(database)).toEqual(
      expect.arrayContaining(['books', 'people', 'expense_groups', 'expense_group_members']),
    );
  });

  describe('self identity', () => {
    it('starts without a self participant, then has exactly one after setup', async () => {
      expect(await peopleRepo.getSelf()).toBeNull();

      const self = await peopleRepo.createSelf('  Asha  ');

      expect(self).toMatchObject({ name: 'Asha', isSelf: true, isArchived: false });
      expect(await peopleRepo.getSelf()).toMatchObject({ id: self.id, isSelf: true });
    });

    it('refuses a second self participant', async () => {
      await peopleRepo.createSelf('Asha');

      await expectSharingError(peopleRepo.createSelf('Someone else'), 'self-exists');
    });

    it('renames self without changing the id', async () => {
      const self = await peopleRepo.createSelf('Asha');

      const renamed = await peopleRepo.rename(self.id, 'Asha R');

      expect(renamed).toMatchObject({ id: self.id, name: 'Asha R', isSelf: true });
    });

    it('refuses to archive self, in the repository and in the database', async () => {
      const self = await peopleRepo.createSelf('Asha');

      await expectSharingError(peopleRepo.setArchived(self.id, true), 'self-protected');
      expect(() =>
        database.sqlite.prepare('UPDATE people SET is_archived = 1 WHERE id = ?').run(self.id),
      ).toThrow(/people_self_not_archived/);
      expect(() =>
        database.sqlite.prepare('UPDATE people SET is_self = 0 WHERE id = ?').run(self.id),
      ).toThrow(/sharing:self-protected/);
    });
  });

  describe('people', () => {
    it('normalizes names and rejects duplicates regardless of case and spacing', async () => {
      const rahul = await peopleRepo.create('  Rahul   Kumar ');

      expect(rahul.name).toBe('Rahul Kumar');
      await expectSharingError(peopleRepo.create('rahul kumar'), 'duplicate-name');
      await expectSharingError(peopleRepo.create('RAHUL  KUMAR'), 'duplicate-name');
    });

    it("treats an archived person's name as taken, so they are restored rather than duplicated", async () => {
      const old = await peopleRepo.create('Meera');
      await peopleRepo.setArchived(old.id, true);

      await expectSharingError(peopleRepo.create('meera'), 'duplicate-name');
    });

    it("renames, and rejects renaming onto another person's name", async () => {
      const a = await peopleRepo.create('Rahul');
      await peopleRepo.create('Meera');

      expect((await peopleRepo.rename(a.id, 'Rahul K')).name).toBe('Rahul K');
      await expectSharingError(peopleRepo.rename(a.id, 'MEERA'), 'duplicate-name');
      await expectSharingError(peopleRepo.rename(999, 'Nobody'), 'not-found');
    });

    it('lists self first then alphabetically, separating archived people', async () => {
      await peopleRepo.createSelf('Zoe');
      await peopleRepo.create('Meera');
      const archived = await peopleRepo.create('Arjun');
      await peopleRepo.create('Bala');
      await peopleRepo.setArchived(archived.id, true);

      expect((await peopleRepo.list()).map((p) => p.name)).toEqual(['Zoe', 'Bala', 'Meera']);
      expect((await peopleRepo.list({ archived: true })).map((p) => p.name)).toEqual(['Arjun']);
    });

    it('searches by name, case-insensitively, with wildcards treated literally', async () => {
      await peopleRepo.create('Rahul Kumar');
      await peopleRepo.create('Meera');
      await peopleRepo.create('50% Off');

      expect((await peopleRepo.list({ search: 'KUM' })).map((p) => p.name)).toEqual([
        'Rahul Kumar',
      ]);
      expect((await peopleRepo.list({ search: '%' })).map((p) => p.name)).toEqual(['50% Off']);
      expect(await peopleRepo.list({ search: "' OR 1=1 --" })).toEqual([]);
    });

    it('restores an archived person', async () => {
      const person = await peopleRepo.create('Meera');
      await peopleRepo.setArchived(person.id, true);

      expect((await peopleRepo.setArchived(person.id, false)).isArchived).toBe(false);
    });
  });

  describe('groups and memberships', () => {
    let self: { id: number };
    let rahul: { id: number };
    let meera: { id: number };

    beforeEach(async () => {
      self = await peopleRepo.createSelf('Asha');
      rahul = await peopleRepo.create('Rahul');
      meera = await peopleRepo.create('Meera');
    });

    it('requires a self participant before any group can be created', async () => {
      const fresh = await openMigratedProjectDatabase();
      await expectSharingError(createGroupsRepository(fresh.db).create(trip, []), 'self-missing');
      fresh.close();
    });

    it('creates a group with self added automatically, without duplicates', async () => {
      const group = await groupsRepo.create(trip, [rahul.id, self.id, rahul.id]);

      expect(group).toMatchObject({ name: 'Goa trip', startDate: '2026-03-01', isArchived: false });
      expect((await memberIdsOf(group.id)).sort()).toEqual([self.id, rahul.id].sort());
    });

    it('rolls back the whole group when any initial member is invalid', async () => {
      const archived = await peopleRepo.create('Old friend');
      await peopleRepo.setArchived(archived.id, true);

      await expectSharingError(groupsRepo.create(trip, [rahul.id, archived.id]), 'person-archived');
      await expect(groupsRepo.create(trip, [rahul.id, 9999])).rejects.toThrow(/FOREIGN KEY/);

      expect(await groupsRepo.list()).toEqual([]);
      expect(membershipRows()).toBe(0);
    });

    it('lets one person belong to several groups', async () => {
      const a = await groupsRepo.create(trip, [rahul.id]);
      const b = await groupsRepo.create({ ...trip, name: 'Flat' }, [rahul.id, meera.id]);

      expect(await memberIdsOf(a.id)).toContain(rahul.id);
      expect(await memberIdsOf(b.id)).toContain(rahul.id);
      expect(await peopleRepo.activeGroupCount(rahul.id)).toBe(2);
    });

    it('lists active groups with member counts, most recently changed first', async () => {
      const first = await groupsRepo.create(trip, [rahul.id]);
      await new Promise((resolve) => setTimeout(resolve, 5));
      const second = await groupsRepo.create({ ...trip, name: 'Flat' }, [rahul.id, meera.id]);

      expect(await groupsRepo.list()).toEqual([
        expect.objectContaining({ id: second.id, name: 'Flat', memberCount: 3 }),
        expect.objectContaining({ id: first.id, name: 'Goa trip', memberCount: 2 }),
      ]);
      expect(await groupsRepo.list({ limit: 1 })).toHaveLength(1);
    });

    it('updates details while keeping the id and memberships', async () => {
      const group = await groupsRepo.create(trip, [rahul.id]);

      const updated = await groupsRepo.update(group.id, {
        name: 'Goa 2026',
        description: 'Beach week',
        startDate: null,
        endDate: null,
      });

      expect(updated).toMatchObject({ id: group.id, name: 'Goa 2026', description: 'Beach week' });
      expect((await memberIdsOf(group.id)).sort()).toEqual([self.id, rahul.id].sort());
    });

    it('rejects invalid dates and reversed ranges at the database level', () => {
      const insert = (start: string | null, end: string | null) =>
        database.sqlite
          .prepare(
            'INSERT INTO expense_groups (name, start_date, end_date, created_at, updated_at) VALUES (?, ?, ?, 0, 0)',
          )
          .run('G', start, end);

      expect(() => insert('2026-02-30', null)).toThrow(/expense_groups_start_date_valid/);
      expect(() => insert('03/01/2026', null)).toThrow(/expense_groups_start_date_valid/);
      expect(() => insert('2026-03-08', '2026-03-01')).toThrow(/expense_groups_date_range/);
      expect(() => insert('2026-03-01', '2026-03-01')).not.toThrow();
    });

    it('adds and removes members, removing only the membership, never the person', async () => {
      const group = await groupsRepo.create(trip, [rahul.id]);

      expect(await groupsRepo.setMembers(group.id, [self.id, meera.id])).toBe(2);

      expect((await memberIdsOf(group.id)).sort()).toEqual([self.id, meera.id].sort());
      expect(await peopleRepo.findById(rahul.id)).toMatchObject({
        name: 'Rahul',
        isArchived: false,
      });
    });

    it('prevents duplicate memberships at the database level', async () => {
      const group = await groupsRepo.create(trip, [rahul.id]);

      expect(() =>
        database.sqlite
          .prepare(
            'INSERT INTO expense_group_members (group_id, person_id, created_at) VALUES (?, ?, 0)',
          )
          .run(group.id, rahul.id),
      ).toThrow(/UNIQUE constraint failed/);
    });

    it('enforces foreign keys and never deletes a person who has memberships', async () => {
      const group = await groupsRepo.create(trip, [rahul.id]);

      expect(() =>
        database.sqlite
          .prepare(
            'INSERT INTO expense_group_members (group_id, person_id, created_at) VALUES (?, ?, 0)',
          )
          .run(9999, rahul.id),
      ).toThrow(/FOREIGN KEY constraint failed/);
      expect(() =>
        database.sqlite.prepare('DELETE FROM people WHERE id = ?').run(rahul.id),
      ).toThrow(/FOREIGN KEY constraint failed/);
      expect(() =>
        database.sqlite.prepare('DELETE FROM expense_groups WHERE id = ?').run(group.id),
      ).toThrow(/FOREIGN KEY constraint failed/);
    });

    it('never removes self from a group', async () => {
      const group = await groupsRepo.create(trip, [rahul.id]);

      await expectSharingError(groupsRepo.setMembers(group.id, [rahul.id]), 'self-protected');
      expect(() =>
        database.sqlite
          .prepare('DELETE FROM expense_group_members WHERE group_id = ? AND person_id = ?')
          .run(group.id, self.id),
      ).toThrow(/sharing:self-protected/);
      expect(await memberIdsOf(group.id)).toContain(self.id);
    });

    it('rolls back a member change that includes an archived person', async () => {
      const group = await groupsRepo.create(trip, [rahul.id]);
      await peopleRepo.setArchived(meera.id, true);

      await expectSharingError(
        groupsRepo.setMembers(group.id, [self.id, meera.id]), // also tries to remove Rahul
        'person-archived',
      );

      expect((await memberIdsOf(group.id)).sort()).toEqual([self.id, rahul.id].sort());
    });

    it('keeps an archived person in existing groups, shown as archived', async () => {
      const group = await groupsRepo.create(trip, [rahul.id]);
      await peopleRepo.setArchived(rahul.id, true);

      const members = (await groupsRepo.findDetails(group.id))!.members;
      expect(members).toEqual([
        expect.objectContaining({ id: self.id, isSelf: true }),
        expect.objectContaining({ id: rahul.id, isArchived: true }),
      ]);
      // ...and they are excluded from new participant selection.
      expect((await peopleRepo.list()).map((p) => p.id)).not.toContain(rahul.id);
    });

    it('makes archived groups read-only but keeps their members, until restored', async () => {
      const group = await groupsRepo.create(trip, [rahul.id]);
      await groupsRepo.setArchived(group.id, true);

      expect(await groupsRepo.list()).toEqual([]);
      expect((await groupsRepo.list({ archived: true }))[0]).toMatchObject({
        id: group.id,
        memberCount: 2,
      });
      await expectSharingError(
        groupsRepo.setMembers(group.id, [self.id, rahul.id, meera.id]),
        'group-archived',
      );
      await expectSharingError(
        groupsRepo.update(group.id, { ...trip, name: 'X' }),
        'group-archived',
      );
      expect(() =>
        database.sqlite
          .prepare(
            'INSERT INTO expense_group_members (group_id, person_id, created_at) VALUES (?, ?, 0)',
          )
          .run(group.id, meera.id),
      ).toThrow(/sharing:group-archived/);

      await groupsRepo.setArchived(group.id, false);
      expect(await groupsRepo.setMembers(group.id, [self.id, rahul.id, meera.id])).toBe(3);
    });

    it('reports a missing group', async () => {
      expect(await groupsRepo.findDetails(9999)).toBeNull();
      await expectSharingError(groupsRepo.setArchived(9999, true), 'not-found');
      await expectSharingError(groupsRepo.setMembers(9999, [self.id]), 'not-found');
    });
  });
});

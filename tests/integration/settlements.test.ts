/**
 * REAL SQLite with all committed migrations (0000-0006). Settlement repository, triggers,
 * and exact reconciliation of expense and settlement balances.
 */
import {
  createExpensesRepository,
  type ExpensesRepository,
} from '@/features/expense-sharing/data/expenses.repository';
import {
  createGroupsRepository,
  type GroupsRepository,
} from '@/features/expense-sharing/data/groups.repository';
import {
  createPeopleRepository,
  type PeopleRepository,
} from '@/features/expense-sharing/data/people.repository';
import {
  createSettlementsRepository,
  type SettlementsRepository,
} from '@/features/expense-sharing/data/settlements.repository';
import { isSharingError, type SharingErrorCode } from '@/features/expense-sharing/domain/errors';

import { openMigratedProjectDatabase, type TestDatabase } from './helpers/sqlite';

async function expectSharingError(promise: Promise<unknown>, code: SharingErrorCode) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(isSharingError(error, code)).toBe(true);
}

describe('settlements (real SQLite)', () => {
  let database: TestDatabase;
  let peopleRepo: PeopleRepository;
  let groupsRepo: GroupsRepository;
  let expensesRepo: ExpensesRepository;
  let repo: SettlementsRepository;
  let me: number;
  let rahul: number;
  let meera: number;
  let outsider: number;
  let groupId: number;

  const pay = (from: number, to: number, amountPaise: number, date = '2026-03-05') =>
    repo.create(groupId, { fromPersonId: from, toPersonId: to, amountPaise, date, notes: null });
  const nets = async () =>
    Object.fromEntries(
      (await expensesRepo.balancesForGroup(groupId)).balances.map((b) => [
        b.person.name,
        b.netPaise,
      ]),
    );

  beforeEach(async () => {
    database = await openMigratedProjectDatabase();
    peopleRepo = createPeopleRepository(database.db);
    groupsRepo = createGroupsRepository(database.db);
    expensesRepo = createExpensesRepository(database.db);
    repo = createSettlementsRepository(database.db);
    me = (await peopleRepo.createSelf('Asha')).id;
    rahul = (await peopleRepo.create('Rahul')).id;
    meera = (await peopleRepo.create('Meera')).id;
    outsider = (await peopleRepo.create('Outsider')).id;
    groupId = (
      await groupsRepo.create({ name: 'Goa', description: null, startDate: null, endDate: null }, [
        rahul,
        meera,
      ])
    ).id;
    // Asha paid ₹1,000.01 for everyone, split equally: 33334 / 33334 / 33333.
    await expensesRepo.create(groupId, {
      description: 'Villa',
      amountPaise: 100001,
      date: '2026-03-01',
      notes: null,
      splitMethod: 'equal',
      payers: [{ personId: me, amountPaise: 100001 }],
      participants: [
        { personId: me, amountPaise: 33334, splitValue: null },
        { personId: rahul, amountPaise: 33334, splitValue: null },
        { personId: meera, amountPaise: 33333, splitValue: null },
      ],
    });
  });

  afterEach(() => database.close());

  it('partial then full settlement reconciles to exactly zero', async () => {
    expect(await nets()).toEqual({ Asha: 66667, Rahul: -33334, Meera: -33333 });

    await pay(rahul, me, 10000);
    expect(await nets()).toEqual({ Asha: 56667, Rahul: -23334, Meera: -33333 });

    await pay(rahul, me, 23334);
    await pay(meera, me, 33333);
    const result = await expensesRepo.balancesForGroup(groupId);
    expect(result.balances.every((b) => b.netPaise === 0)).toBe(true);
    expect(result.suggestions).toEqual([]);
    expect(result.settlementCount).toBe(3);
  });

  it('records an arbitrary payment and an overpayment, keeping the total at zero', async () => {
    await pay(meera, rahul, 5000); // between two debtors
    await pay(rahul, me, 100000); // far more than Rahul owed

    const balances = await nets();
    expect(balances).toEqual({ Asha: -33333, Rahul: 61666, Meera: -28333 });
    expect(Object.values(balances).reduce((a, b) => a + b, 0)).toBe(0);
    const { suggestions } = await expensesRepo.balancesForGroup(groupId);
    expect(suggestions).toEqual([
      { fromPersonId: me, toPersonId: rahul, amountPaise: 33333 },
      { fromPersonId: meera, toPersonId: rahul, amountPaise: 28333 },
    ]);
  });

  it('edits and deletes settlements, updating balances; history is newest first', async () => {
    const first = await pay(rahul, me, 10000, '2026-03-02');
    const second = await pay(meera, me, 5000, '2026-03-04');
    expect((await repo.listForGroup(groupId)).map((s) => s.id)).toEqual([second.id, first.id]);

    await repo.update(first.id, {
      fromPersonId: rahul,
      toPersonId: me,
      amountPaise: 33334,
      date: '2026-03-02',
      notes: 'UPI',
    });
    expect(await nets()).toEqual({ Asha: 28333, Rahul: 0, Meera: -28333 });
    expect(await repo.findDetails(first.id)).toMatchObject({
      groupId,
      amountPaise: 33334,
      notes: 'UPI',
    });

    await repo.remove(second.id);
    expect(await nets()).toEqual({ Asha: 33333, Rahul: 0, Meera: -33333 });
    await expectSharingError(repo.remove(second.id), 'not-found');
  });

  it('enforces distinct people, membership and positive integer amounts', async () => {
    await expectSharingError(pay(me, me, 100), 'same-person');
    await expectSharingError(pay(outsider, me, 100), 'not-a-member');
    const insert = (from: number, to: number, amount: unknown) =>
      database.sqlite
        .prepare(
          'INSERT INTO shared_settlements (group_id, from_person_id, to_person_id, amount_paise, settlement_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, 0)',
        )
        .run(groupId, from, to, amount, '2026-03-05');
    expect(() => insert(me, me, 100)).toThrow(/shared_settlements_distinct_people/);
    expect(() => insert(rahul, me, 0)).toThrow(/shared_settlements_amount_valid/);
    expect(() => insert(rahul, me, 1.5)).toThrow(/shared_settlements_amount_valid/);
    expect(() => insert(outsider, me, 100)).toThrow(/sharing:not-a-member/);
  });

  it('keeps archived people on existing settlements but refuses new ones', async () => {
    const existing = await pay(meera, me, 1000);
    await peopleRepo.setArchived(meera, true);

    await expect(
      repo.update(existing.id, {
        fromPersonId: meera,
        toPersonId: me,
        amountPaise: 2000,
        date: '2026-03-05',
        notes: null,
      }),
    ).resolves.toBeDefined();
    await expectSharingError(pay(meera, rahul, 100), 'person-archived');
    expect((await repo.listForGroup(groupId))[0]!.from).toMatchObject({
      name: 'Meera',
      isArchived: true,
    });
  });

  it('makes settlements read-only in archived groups and blocks removing a payment party', async () => {
    const existing = await pay(rahul, me, 1000);
    // Meera has an expense share; add a non-expense member who only has a settlement.
    const kiran = (await peopleRepo.create('Kiran')).id;
    await groupsRepo.setMembers(groupId, [me, rahul, meera, kiran]);
    await pay(kiran, me, 500);
    await expectSharingError(
      groupsRepo.setMembers(groupId, [me, rahul, meera]),
      'member-has-expenses',
    );

    await groupsRepo.setArchived(groupId, true);
    await expectSharingError(pay(rahul, me, 100), 'group-archived');
    await expectSharingError(repo.remove(existing.id), 'group-archived');
    expect(() =>
      database.sqlite
        .prepare('UPDATE shared_settlements SET amount_paise = 1 WHERE id = ?')
        .run(existing.id),
    ).toThrow(/sharing:group-archived/);
  });
});

/**
 * REAL SQLite (better-sqlite3) with every committed migration (0000-0004) applied by Drizzle's
 * real expo migrator. Exercises the expenses repository, constraints and triggers.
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
import { isSharingError, type SharingErrorCode } from '@/features/expense-sharing/domain/errors';
import type { ExpenseInput } from '@/features/expense-sharing/domain/models/expense';

import { openMigratedProjectDatabase, type TestDatabase } from './helpers/sqlite';

async function expectSharingError(promise: Promise<unknown>, code: SharingErrorCode) {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(isSharingError(error, code)).toBe(true);
}

describe('shared expenses (real SQLite)', () => {
  let database: TestDatabase;
  let peopleRepo: PeopleRepository;
  let groupsRepo: GroupsRepository;
  let expensesRepo: ExpensesRepository;
  let me: number;
  let rahul: number;
  let meera: number;
  let outsider: number;
  let groupId: number;

  const dinner = (overrides: Partial<ExpenseInput> = {}): ExpenseInput => ({
    description: 'Dinner',
    amountPaise: 90000,
    date: '2026-03-02',
    notes: null,
    splitMethod: 'equal',
    payers: [
      { personId: me, amountPaise: 60000 },
      { personId: rahul, amountPaise: 30000 },
    ],
    participants: [
      { personId: me, amountPaise: 30000, splitValue: null },
      { personId: rahul, amountPaise: 30000, splitValue: null },
      { personId: meera, amountPaise: 30000, splitValue: null },
    ],
    ...overrides,
  });

  const count = (table: string) =>
    database.connection.getAllSync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)[0]!.n;

  beforeEach(async () => {
    database = await openMigratedProjectDatabase();
    peopleRepo = createPeopleRepository(database.db);
    groupsRepo = createGroupsRepository(database.db);
    expensesRepo = createExpensesRepository(database.db);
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
  });

  afterEach(() => database.close());

  it('creates an expense with multiple payers and participants, all in paise', async () => {
    const expense = await expensesRepo.create(groupId, dinner({ notes: 'Beach shack' }));
    const details = (await expensesRepo.findDetails(expense.id))!;

    expect(details).toMatchObject({
      groupId,
      amountPaise: 90000,
      date: '2026-03-02',
      notes: 'Beach shack',
    });
    expect(details.payers.map((p) => [p.person.name, p.amountPaise])).toEqual([
      ['Asha', 60000],
      ['Rahul', 30000],
    ]);
    expect(details.participants.map((p) => p.amountPaise)).toEqual([30000, 30000, 30000]);
    expect(
      database.connection.getAllSync<{ t: string }>(
        'SELECT typeof(amount_paise) AS t FROM shared_expense_shares',
      ),
    ).toEqual([{ t: 'integer' }, { t: 'integer' }, { t: 'integer' }]);
  });

  it('lists group expenses newest first, with payers self-first', async () => {
    const older = await expensesRepo.create(
      groupId,
      dinner({ description: 'Older', date: '2026-03-01' }),
    );
    const newer = await expensesRepo.create(
      groupId,
      dinner({ description: 'Newer', date: '2026-03-05' }),
    );
    const sameDayLater = await expensesRepo.create(
      groupId,
      dinner({ description: 'Same day, later', date: '2026-03-05' }),
    );

    const list = await expensesRepo.listForGroup(groupId);
    expect(list.map((e) => e.id)).toEqual([sameDayLater.id, newer.id, older.id]);
    expect(list[0]!.payers).toEqual([
      { id: me, name: 'Asha', isSelf: true },
      { id: rahul, name: 'Rahul', isSelf: false },
    ]);
  });

  it('rejects unbalanced payers or shares before writing anything', async () => {
    await expectSharingError(
      expensesRepo.create(groupId, dinner({ payers: [{ personId: me, amountPaise: 89999 }] })),
      'unbalanced',
    );
    await expectSharingError(
      expensesRepo.create(
        groupId,
        dinner({ participants: [{ personId: me, amountPaise: 1, splitValue: null }] }),
      ),
      'unbalanced',
    );
    expect(count('shared_expenses')).toBe(0);
  });

  it('rolls back the whole expense when a row fails partway through', async () => {
    // The payer rows are valid; the share row for a non-member fails the trigger afterwards.
    await expectSharingError(
      expensesRepo.create(
        groupId,
        dinner({
          participants: [
            { personId: me, amountPaise: 45000, splitValue: null },
            { personId: outsider, amountPaise: 45000, splitValue: null },
          ],
        }),
      ),
      'not-a-member',
    );
    expect([
      count('shared_expenses'),
      count('shared_expense_payers'),
      count('shared_expense_shares'),
    ]).toEqual([0, 0, 0]);
  });

  it('requires payers and participants to be group members, also at the database level', async () => {
    await expectSharingError(
      expensesRepo.create(
        groupId,
        dinner({ payers: [{ personId: outsider, amountPaise: 90000 }] }),
      ),
      'not-a-member',
    );
    const expense = await expensesRepo.create(groupId, dinner());
    expect(() =>
      database.sqlite
        .prepare(
          'INSERT INTO shared_expense_payers (expense_id, person_id, amount_paise) VALUES (?, ?, 1)',
        )
        .run(expense.id, outsider),
    ).toThrow(/sharing:not-a-member/);
  });

  it('enforces integer, positive amounts and valid dates and methods in SQLite', async () => {
    const insert = (amount: unknown, date = '2026-03-02', method = 'equal') =>
      database.sqlite
        .prepare(
          'INSERT INTO shared_expenses (group_id, description, amount_paise, expense_date, split_method, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, 0)',
        )
        .run(groupId, 'X', amount, date, method);

    expect(() => insert(0)).toThrow(/shared_expenses_amount_valid/);
    expect(() => insert(-5)).toThrow(/shared_expenses_amount_valid/);
    expect(() => insert(10.5)).toThrow(/shared_expenses_amount_valid/);
    expect(() => insert(100, '2026-02-30')).toThrow(/shared_expenses_date_valid/);
    expect(() => insert(100, '2026-03-02', 'thirds')).toThrow(/shared_expenses_split_method_valid/);
    expect(() => insert(100)).not.toThrow();
    expect(() =>
      database.sqlite
        .prepare(
          'INSERT INTO shared_expenses (group_id, description, amount_paise, expense_date, split_method, created_at, updated_at) VALUES (9999, ?, 1, ?, ?, 0, 0)',
        )
        .run('X', '2026-03-02', 'equal'),
    ).toThrow(/FOREIGN KEY/);
  });

  it('prevents a person appearing twice as a payer on one expense', async () => {
    await expect(
      expensesRepo.create(
        groupId,
        dinner({
          payers: [
            { personId: me, amountPaise: 45000 },
            { personId: me, amountPaise: 45000 },
          ],
        }),
      ),
    ).rejects.toThrow(/UNIQUE constraint failed: shared_expense_payers/);
    expect(count('shared_expenses')).toBe(0);
  });

  it('edits atomically: replaces payers and shares, keeps group, id and order', async () => {
    const first = await expensesRepo.create(groupId, dinner({ date: '2026-03-01' }));
    const second = await expensesRepo.create(groupId, dinner({ date: '2026-03-01' }));

    await expensesRepo.update(first.id, {
      description: 'Dinner (fixed)',
      amountPaise: 1000,
      date: '2026-03-01',
      notes: null,
      splitMethod: 'shares',
      payers: [{ personId: meera, amountPaise: 1000 }],
      participants: [
        { personId: rahul, amountPaise: 667, splitValue: 2 },
        { personId: meera, amountPaise: 333, splitValue: 1 },
      ],
    });

    const details = (await expensesRepo.findDetails(first.id))!;
    expect(details).toMatchObject({
      id: first.id,
      groupId,
      description: 'Dinner (fixed)',
      amountPaise: 1000,
      splitMethod: 'shares',
    });
    expect(details.payers.map((p) => p.person.id)).toEqual([meera]);
    expect(details.participants.map((p) => [p.person.id, p.amountPaise, p.splitValue])).toEqual([
      [meera, 333, 1],
      [rahul, 667, 2],
    ]);
    expect(count('shared_expense_payers')).toBe(3); // 1 for the edited + 2 for the other
    // Same date, so order is by id: editing does not move it.
    expect((await expensesRepo.listForGroup(groupId)).map((e) => e.id)).toEqual([
      second.id,
      first.id,
    ]);
  });

  it('keeps the previous version when an edit fails', async () => {
    const expense = await expensesRepo.create(groupId, dinner());

    await expectSharingError(
      expensesRepo.update(
        expense.id,
        dinner({ payers: [{ personId: outsider, amountPaise: 90000 }] }),
      ),
      'not-a-member',
    );

    const details = (await expensesRepo.findDetails(expense.id))!;
    expect(details.payers.map((p) => p.amountPaise)).toEqual([60000, 30000]);
    expect(details.participants).toHaveLength(3);
  });

  it('never moves an expense to another group', async () => {
    const other = await groupsRepo.create(
      { name: 'Flat', description: null, startDate: null, endDate: null },
      [rahul],
    );
    const expense = await expensesRepo.create(groupId, dinner());

    expect(() =>
      database.sqlite
        .prepare('UPDATE shared_expenses SET group_id = ? WHERE id = ?')
        .run(other.id, expense.id),
    ).toThrow(/sharing:expense-group-fixed/);
  });

  it('deletes an expense with its payer and share rows', async () => {
    const expense = await expensesRepo.create(groupId, dinner());

    await expensesRepo.remove(expense.id);

    expect([
      count('shared_expenses'),
      count('shared_expense_payers'),
      count('shared_expense_shares'),
    ]).toEqual([0, 0, 0]);
    await expectSharingError(expensesRepo.remove(expense.id), 'not-found');
  });

  it('makes expenses in archived groups read-only, in the repository and in SQLite', async () => {
    const expense = await expensesRepo.create(groupId, dinner());
    await groupsRepo.setArchived(groupId, true);

    await expectSharingError(expensesRepo.create(groupId, dinner()), 'group-archived');
    await expectSharingError(
      expensesRepo.update(expense.id, dinner({ description: 'X' })),
      'group-archived',
    );
    await expectSharingError(expensesRepo.remove(expense.id), 'group-archived');
    expect(() =>
      database.sqlite.prepare('DELETE FROM shared_expenses WHERE id = ?').run(expense.id),
    ).toThrow(/sharing:group-archived/);
    expect(() =>
      database.sqlite
        .prepare("UPDATE shared_expenses SET description = 'Y' WHERE id = ?")
        .run(expense.id),
    ).toThrow(/sharing:group-archived/);
    expect((await expensesRepo.findDetails(expense.id))!.description).toBe('Dinner');
  });

  it('keeps archived people already on an expense when editing, but refuses to add them anew', async () => {
    const expense = await expensesRepo.create(groupId, dinner());
    await peopleRepo.setArchived(meera, true);

    // Meera was already a participant: editing other fields keeps her.
    await expect(
      expensesRepo.update(expense.id, dinner({ description: 'Dinner, edited' })),
    ).resolves.toBeDefined();

    // A new expense cannot include her.
    await expectSharingError(expensesRepo.create(groupId, dinner()), 'person-archived');
    // Nor can an edit add her as a payer when she was not one before... she was a participant,
    // so she is "already on" this expense; a different expense without her must refuse her.
    const withoutMeera = await expensesRepo.create(
      groupId,
      dinner({
        participants: [
          { personId: me, amountPaise: 45000, splitValue: null },
          { personId: rahul, amountPaise: 45000, splitValue: null },
        ],
      }),
    );
    await expectSharingError(expensesRepo.update(withoutMeera.id, dinner()), 'person-archived');
  });

  it("blocks removing a member who is on any of the group's expenses", async () => {
    await expensesRepo.create(
      groupId,
      dinner({
        payers: [{ personId: me, amountPaise: 90000 }],
        participants: [
          { personId: me, amountPaise: 45000, splitValue: null },
          { personId: rahul, amountPaise: 45000, splitValue: null },
        ],
      }),
    );

    await expectSharingError(groupsRepo.setMembers(groupId, [me, meera]), 'member-has-expenses');
    // Meera is on no expense, so she can still be removed.
    await expect(groupsRepo.setMembers(groupId, [me, rahul])).resolves.toBe(2);
  });

  it('derives balances and exact settlement suggestions from stored rows, including archived people', async () => {
    await expensesRepo.create(groupId, dinner()); // me paid 600, Rahul 300; each owes 300
    await expensesRepo.create(
      groupId,
      dinner({
        description: 'Taxi',
        amountPaise: 100,
        splitMethod: 'equal',
        payers: [{ personId: meera, amountPaise: 100 }],
        participants: [
          { personId: me, amountPaise: 34, splitValue: null },
          { personId: rahul, amountPaise: 33, splitValue: null },
          { personId: meera, amountPaise: 33, splitValue: null },
        ],
      }),
    );
    await peopleRepo.setArchived(meera, true);

    const result = await expensesRepo.balancesForGroup(groupId);

    expect(result.expenseCount).toBe(2);
    expect(
      result.balances.map((b) => [
        b.person.name,
        b.person.isArchived,
        b.paidPaise,
        b.owedPaise,
        b.netPaise,
      ]),
    ).toEqual([
      ['Asha', false, 60000, 30034, 29966],
      ['Meera', true, 100, 30033, -29933],
      ['Rahul', false, 30000, 30033, -33],
    ]);
    expect(result.balances.reduce((sum, b) => sum + b.netPaise, 0)).toBe(0);
    expect(result.suggestions).toEqual([
      { fromPersonId: meera, toPersonId: me, amountPaise: 29933 },
      { fromPersonId: rahul, toPersonId: me, amountPaise: 33 },
    ]);
  });

  it('reports a group with no expenses as having nothing to settle', async () => {
    const result = await expensesRepo.balancesForGroup(groupId);
    expect(result).toMatchObject({ expenseCount: 0, suggestions: [] });
    expect(result.balances.every((b) => b.netPaise === 0)).toBe(true);
  });
});
